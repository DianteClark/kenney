/* Tiny Delve – a turn-based dungeon crawler for Kenney Arcade */
(function () {
  "use strict";
  let W = 1280, H = 720;
  const store = Arcade.store("dungeon");
  const TS = 64;           // on-screen tile size (16px art x4)
  const MW = 44, MH = 30;  // map size in tiles
  const rnd = Phaser.Math.Between, pick = Phaser.Utils.Array.GetRandom, chance = (p) => Math.random() < p;
  const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

  const HEROES = [
    { frame: 96, name: "Knight", hp: 14, atk: 2, def: 1, need: 0, perk: "Sturdy armour" },
    { frame: 98, name: "Rogue", hp: 11, atk: 3, def: 0, dodge: 0.2, need: 3, perk: "20% chance to dodge" },
    { frame: 84, name: "Wizard", hp: 9, atk: 4, def: 0, need: 5, perk: "Hits hard, fragile" },
  ];
  const MONSTERS = {
    rat: { frame: 123, name: "Rat", hp: 3, atk: 1, xp: 2, depth: 1 },
    bat: { frame: 120, name: "Bat", hp: 2, atk: 1, xp: 2, depth: 1, erratic: true },
    slime: { frame: 108, name: "Slime", hp: 6, atk: 2, xp: 3, depth: 2, slow: true },
    spider: { frame: 122, name: "Spider", hp: 5, atk: 3, xp: 4, depth: 3 },
    ghost: { frame: 121, name: "Ghost", hp: 7, atk: 3, xp: 5, depth: 4 },
    crab: { frame: 110, name: "Fiend", hp: 10, atk: 4, def: 1, xp: 7, depth: 5 },
    mimic: { frame: 92, name: "Mimic", hp: 8, atk: 4, xp: 6, depth: 99 },
    cyclops: { frame: 109, name: "Cyclops", hp: 24, atk: 5, def: 1, xp: 25, depth: 99, boss: true },
  };
  // Tiny Dungeon sheet: 48 plain sand floor, 49 speckled sand (50-53 are path EDGE pieces, never random fill)
  const FLOOR = [48, 48, 48, 48, 48, 48, 49];
  const STAIRS = 39;          // single-tile stone staircase (41 is a spike plate, not stairs)
  const RUBBLE = 42;          // loose stones, floor decoration
  const FACE_DECOR = [28, 29]; // barred window, red banner on a wall face
  const SHIELDS = [101, 102];  // wooden and iron shields
  const WEAPONS = [103, 104, 105, 106, 107, 118, 119, 117];

  // ------------------------------------------------------------------
  /** The sheet has no coin, so draw one in the same 16px style (dark outline, flat shading). */
  function makeCoin(scene) {
    if (scene.textures.exists("coin16")) return;
    const tex = scene.textures.createCanvas("coin16", 16, 16), ctx = tex.getContext();
    const px = (x, y, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, 1, 1); };
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const dx = x - 7.5, dy = y - 8.5, d = Math.hypot(dx / 0.82, dy);
      if (d > 6.2) continue;
      if (d > 5.1) px(x, y, "#3f2832");
      else if (d > 3.9 && dx + dy > 1.5) px(x, y, "#c98a2b");
      else if (Math.abs(dx) < 1 && Math.abs(dy) < 2.6) px(x, y, "#c98a2b");
      else if (dx + dy < -3.2) px(x, y, "#fff3a0");
      else px(x, y, "#f2c14e");
    }
    tex.refresh();
    tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
  }

  class Preload extends Phaser.Scene {
    constructor() { super("Preload"); }
    preload() {
      Kit.preloadShared(this);
      this.load.spritesheet("td", "assets/tiny.png", { frameWidth: 16, frameHeight: 16 });
      this.load.image("tdtiles", "assets/tiny.png");
      ["north", "south", "east", "west"].forEach((d) => {
        this.load.image("dp-" + d, `${Arcade.root}shared/mc/dpad_${d}.png`);
        this.load.image("dph-" + d, `${Arcade.root}shared/mc/dpad_${d}_hi.png`);
      });
      ["step1", "step2", "hit", "hurt", "swing", "coin", "item", "chest", "die", "levelup", "drink", "stairs", "death", "bump", "descend", "music"]
        .forEach((k) => this.load.audio(k, `assets/${k}.mp3`));
    }
    create() {
      this.textures.get("td").setFilter(Phaser.Textures.FilterMode.NEAREST);
      this.textures.get("tdtiles").setFilter(Phaser.Textures.FilterMode.NEAREST);
      makeCoin(this);
      this.scene.start("Title");
    }
  }

  // ------------------------------------------------------------------
  class Title extends Phaser.Scene {
    constructor() { super("Title"); }
    create() {
      W = this.scale.width; H = this.scale.height;
      this._leaving = false;
      this.cameras.main.setBackgroundColor(0x1a1320);
      Kit.music(this, "music", 0.4);
      Kit.fadeIn(this);
      // tiled floor backdrop
      const bg = this.add.tileSprite(0, 0, W, H, "td", 48).setOrigin(0).setTileScale(4).setAlpha(0.12);
      Kit.onResize(this, (w, h) => { W = w; H = h; bg.setSize(w, h); });
      Kit.iconButton(this, 56, 56, "home", { size: 72, color: "grey", sfx: "ui-back", onClick: () => Arcade.home() });
      Kit.anchor(this, Kit.settingToggle(this, 0, 56, "sound", { size: 72, color: "grey" }), 1, -140);
      Kit.anchor(this, Kit.settingToggle(this, 0, 56, "music", { size: 72, color: "grey" }), 1, -56);

      const C = Kit.anchor(this, this.add.container(W / 2, 0), 0.5, 0);
      C.add(Kit.text(this, 0, 110, "TINY DELVE", 80, "#ffd9a0").setShadow(0, 7, "#5b2a1a", 0, false, true));
      const deepest = store.get("best", 0);
      C.add(Kit.text(this, 0, 175, deepest ? `Deepest floor reached: ${deepest}` : "How deep can you go?", 24, "#c9a98a"));
      this.hero = Math.min(store.get("hero", 0), HEROES.length - 1);
      if (deepest < HEROES[this.hero].need) this.hero = 0;
      this.cards = [];
      HEROES.forEach((h, i) => {
        const locked = deepest < h.need;
        const x = (i - 1) * 250, y = 360;
        const card = this.add.container(x, y);
        const panel = Kit.panel(this, 0, 0, 220, 250, { fill: 0x2a1f2e, stroke: i === this.hero ? 0xffcf4a : 0x4a3a52 });
        const spr = this.add.image(0, -40, "td", h.frame).setScale(6);
        if (locked) spr.setTint(0x000000).setAlpha(0.6);
        card.add([panel, spr, Kit.text(this, 0, 50, h.name, 28, locked ? "#776a7a" : "#ffffff"),
          Kit.text(this, 0, 88, locked ? `Reach floor ${h.need}` : h.perk, 16, locked ? "#776a7a" : "#c9a98a")]);
        if (locked) card.add(this.add.image(0, -40, "icon-locked").setScale(0.6));
        const hit = this.add.zone(0, 0, 220, 250);
        card.add(hit);
        Kit.tappable(this, hit, panel, () => { if (locked) { Kit.sfx(this, "ui-error"); return; } store.set("hero", i); Kit.sfx(this, "ui-select"); this.scene.restart(); }, false);
        C.add(card);
        Kit.popIn(this, card, i * 90);
        if (i === this.hero) this.tweens.add({ targets: spr, y: -50, yoyo: true, repeat: -1, duration: 500, ease: "Sine.InOut" });
      });
      const go = Kit.button(this, 0, 0, { label: "Descend", color: "green", icon: "down", w: 340, h: 96, size: 34, sfx: "ui-confirm", onClick: () => Kit.go(this, "Dungeon", { hero: this.hero }) });
      Kit.anchor(this, go, 0.5, 0, 1, -150);
      const how = Arcade.isTouch ? "Swipe, use the pad or tap a tile to move · bump monsters to attack" : "Arrow keys / WASD to move · bump monsters to attack · Space to wait";
      Kit.anchor(this, Kit.text(this, 0, 0, how, 20, "#c9a98a"), 0.5, 0, 1, -72);
    }
  }

  // ------------------------------------------------------------------
  class Dungeon extends Phaser.Scene {
    constructor() { super("Dungeon"); }
    init(data) {
      this.heroIdx = data.hero || 0;
      this.carry = data.carry || null;
    }

    create() {
      W = this.scale.width; H = this.scale.height;
      this._leaving = false;
      this.cameras.main.setBackgroundColor(0x120d16);
      this.busy = false; this.queue = []; this.dead = false; this.autoWalk = false; this.marker = null; this.markerAt = null; this.swipe = null;
      const hero = HEROES[this.heroIdx];
      // run state carried between floors
      this.run = this.carry || { depth: 1, hp: hero.hp, maxHp: hero.hp, atk: hero.atk, def: hero.def, dodge: hero.dodge || 0,
        lvl: 1, xp: 0, gold: 0, potions: 1, kills: 0 };
      this.generate();
      this.drawMap();
      this.spawnEntities();
      this.buildHud();
      this.bindInput();
      this.computeFov();
      this.cameras.main.startFollow(this.player.spr, true, 0.15, 0.15);
      this.cameras.main.setRoundPixels(true);
      this.cameras.main.setBounds(-W, -H, MW * TS + W * 2, MH * TS + H * 2);
      Kit.music(this, "music", 0.4);
      Kit.fadeIn(this, 400);
      this.toast(this.run.depth % 5 === 0 ? `Floor ${this.run.depth} – a guardian lurks…` : `Floor ${this.run.depth}`);
      this.shopUI = null;
      if (this.run.depth > 1 && this.run.depth % 3 === 1) this.time.delayedCall(700, () => this.openShop());
    }

    // ---------------- Generation ----------------
    generate() {
      const g = this.grid = [];
      for (let y = 0; y < MH; y++) { g.push(new Array(MW).fill(1)); } // 1 wall, 0 floor
      const rooms = this.rooms = [];
      let tries = 0;
      const want = 6 + Math.min(4, Math.floor(this.run.depth / 2));
      while (rooms.length < want && tries++ < 400) {
        const w = rnd(5, 9), h = rnd(4, 7), x = rnd(2, MW - w - 2), y = rnd(2, MH - h - 2);
        if (rooms.some((r) => x < r.x + r.w + 2 && x + w + 2 > r.x && y < r.y + r.h + 2 && y + h + 2 > r.y)) continue;
        rooms.push({ x, y, w, h, cx: x + Math.floor(w / 2), cy: y + Math.floor(h / 2) });
      }
      rooms.forEach((r) => { for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) g[y][x] = 0; });
      rooms.sort((a, b) => a.cx - b.cx);
      const carve = (x1, y1, x2, y2) => {
        let x = x1, y = y1;
        const horizFirst = chance(0.5);
        const stepX = () => { while (x !== x2) { g[y][x] = 0; x += Math.sign(x2 - x); } };
        const stepY = () => { while (y !== y2) { g[y][x] = 0; y += Math.sign(y2 - y); } };
        if (horizFirst) { stepX(); stepY(); } else { stepY(); stepX(); }
        g[y][x] = 0;
      };
      for (let i = 1; i < rooms.length; i++) carve(rooms[i - 1].cx, rooms[i - 1].cy, rooms[i].cx, rooms[i].cy);
      if (rooms.length > 3) carve(rooms[0].cx, rooms[0].cy, rooms[2].cx, rooms[2].cy);
      // start = first room, exit = farthest room by path
      this.start = { x: rooms[0].cx, y: rooms[0].cy };
      const dist = this.flood(this.start.x, this.start.y);
      let far = rooms[1], fd = -1;
      rooms.forEach((r) => { const d = dist[r.cy][r.cx]; if (d > fd && r !== rooms[0]) { fd = d; far = r; } });
      this.exit = { x: far.cx, y: far.cy };
      this.exitRoom = far;
    }

    floor(x, y) { return x >= 0 && y >= 0 && x < MW && y < MH && this.grid[y][x] === 0; }

    flood(sx, sy, maxD) {
      const d = []; for (let y = 0; y < MH; y++) d.push(new Array(MW).fill(Infinity));
      d[sy][sx] = 0; const q = [[sx, sy]];
      while (q.length) {
        const [x, y] = q.shift();
        if (maxD && d[y][x] >= maxD) continue;
        for (const [dx, dy] of Object.values(DIRS)) {
          const nx = x + dx, ny = y + dy;
          if (this.floor(nx, ny) && d[ny][nx] === Infinity) { d[ny][nx] = d[y][x] + 1; q.push([nx, ny]); }
        }
      }
      return d;
    }

    drawMap() {
      const map = this.map = this.make.tilemap({ tileWidth: 16, tileHeight: 16, width: MW, height: MH });
      const ts = map.addTilesetImage("tdtiles", "tdtiles", 16, 16, 0, 0);
      this.ground = map.createBlankLayer("ground", ts).setScale(4);
      this.walls = map.createBlankLayer("walls", ts).setScale(4);
      const fl = (x, y) => this.floor(x, y);
      const face = (x, y) => !fl(x, y) && fl(x, y + 1);
      for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
        if (fl(x, y)) { this.ground.putTileAt(pick(FLOOR), x, y); continue; }
        let near = false;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (fl(x + dx, y + dy)) near = true;
        if (face(x, y)) { this.walls.putTileAt(chance(0.06) ? pick(FACE_DECOR) : 40, x, y); continue; }
        if (!near && !face(x, y + 1)) continue;
        // wall-top with stone rims toward open space
        const down = face(x, y + 1), left = fl(x - 1, y) || face(x - 1, y), right = fl(x + 1, y) || face(x + 1, y);
        let t = 0;
        if (down && left) t = 16; else if (down && right) t = 17; else if (down) t = 2;
        else if (right) t = 13; else if (left) t = 15;
        this.walls.putTileAt(t, x, y);
      }
      // decorations in rooms (non-blocking), never on the start or the stairs
      this.rooms.forEach((r) => {
        if (!chance(0.5)) return;
        const x = rnd(r.x, r.x + r.w - 1), y = rnd(r.y, r.y + r.h - 1);
        if ((x === this.exit.x && y === this.exit.y) || (x === this.start.x && y === this.start.y)) return;
        this.ground.putTileAt(RUBBLE, x, y);
      });
      // stairs down, painted last so nothing can cover them
      this.ground.putTileAt(STAIRS, this.exit.x, this.exit.y);
      this.seen = []; for (let y = 0; y < MH; y++) this.seen.push(new Array(MW).fill(false));
      [this.ground, this.walls].forEach((l) => l.forEachTile((t) => { t.alpha = 0; }));
    }

    // ---------------- Entities ----------------
    spawnEntities() {
      this.mobs = []; this.items = [];
      const used = new Set([this.start.x + "," + this.start.y, this.exit.x + "," + this.exit.y]);
      const freeCell = (room) => {
        for (let i = 0; i < 40; i++) {
          const x = rnd(room.x, room.x + room.w - 1), y = rnd(room.y, room.y + room.h - 1);
          if (!used.has(x + "," + y)) { used.add(x + "," + y); return [x, y]; }
        }
        return null;
      };
      const hero = HEROES[this.heroIdx];
      this.player = this.makeEnt(hero.frame, this.start.x, this.start.y, 20);
      this.player.isPlayer = true;
      const d = this.run.depth;
      const pool = Object.entries(MONSTERS).filter(([, m]) => m.depth <= d).map(([k]) => k);
      const count = Math.min(4 + Math.floor(d * 1.4), 16);
      const rooms = this.rooms.filter((r) => r !== this.rooms[0]);
      for (let i = 0; i < count; i++) {
        const c = freeCell(pick(rooms)); if (!c) continue;
        this.addMob(pick(pool), c[0], c[1]);
      }
      if (d % 5 === 0) { const c = freeCell(this.exitRoom); if (c) this.addMob("cyclops", c[0], c[1]); }
      // loot
      const loot = 4 + rnd(0, 3);
      for (let i = 0; i < loot; i++) {
        const c = freeCell(pick(this.rooms)); if (!c) continue;
        const r = Math.random();
        if (r < 0.45) this.addItem("gold", c[0], c[1]);
        else if (r < 0.65) this.addItem("potion", c[0], c[1]);
        else if (r < 0.88) this.addItem("chest", c[0], c[1]);
        else if (r < 0.95) this.addItem("weapon", c[0], c[1]);
        else this.addItem("shield", c[0], c[1]);
      }
      if (chance(0.25)) { const c = freeCell(pick(rooms)); if (c) this.addItem("elixir", c[0], c[1]); }
    }

    makeEnt(frame, x, y, depth) {
      const spr = (typeof frame === "string" ? this.add.image(x * TS + TS / 2, y * TS + TS / 2, frame) : this.add.image(x * TS + TS / 2, y * TS + TS / 2, "td", frame))
        .setScale(4).setDepth(depth);
      return { spr, x, y, frame };
    }

    addMob(kind, x, y) {
      const m = MONSTERS[kind], d = this.run.depth;
      const e = this.makeEnt(m.frame, x, y, 15);
      Object.assign(e, { kind, def: m, hp: m.hp + Math.floor(d * 0.8), maxHp: m.hp + Math.floor(d * 0.8), atk: m.atk + Math.floor(d / 3), armor: m.def || 0, awake: false, skip: false });
      e.spr.setVisible(false);
      this.mobs.push(e);
      return e;
    }

    addItem(kind, x, y) {
      const frame = { gold: "coin16", potion: 115, elixir: 116, chest: 89, weapon: pick(WEAPONS), shield: pick(SHIELDS) }[kind];
      const it = this.makeEnt(frame, x, y, 10);
      it.kind = kind;
      it.mimic = kind === "chest" && this.run.depth > 1 && chance(0.15);
      it.spr.setVisible(false);
      this.items.push(it);
    }

    mobAt(x, y) { return this.mobs.find((m) => m.x === x && m.y === y && m.hp > 0); }

    // ---------------- FOV ----------------
    los(x0, y0, x1, y1) {
      let dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, err = dx + dy;
      let x = x0, y = y0;
      while (!(x === x1 && y === y1)) {
        if (!(x === x0 && y === y0) && !this.floor(x, y)) return false;
        const e2 = 2 * err;
        if (e2 >= dy) { err += dy; x += sx; }
        if (e2 <= dx) { err += dx; y += sy; }
      }
      return true;
    }

    computeFov() {
      const R = 7, px = this.player.x, py = this.player.y;
      this.visible = new Set();
      for (let y = py - R; y <= py + R; y++) for (let x = px - R; x <= px + R; x++) {
        if (x < 0 || y < 0 || x >= MW || y >= MH) continue;
        if ((x - px) ** 2 + (y - py) ** 2 > R * R + 1) continue;
        if (this.los(px, py, x, y)) { this.visible.add(x + "," + y); this.seen[y][x] = true; }
      }
      for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
        const vis = this.visible.has(x + "," + y);
        const a = vis || this.seen[y][x] ? 1 : 0;
        const tint = vis ? 0xffffff : 0x4a4058; // remembered tiles are drawn dim
        const g = this.ground.getTileAt(x, y), w = this.walls.getTileAt(x, y);
        if (g) { g.alpha = a; g.tint = tint; }
        if (w) { w.alpha = a; w.tint = tint; }
      }
      // walls bordering visible floor also light up
      this.visible.forEach((k) => {
        const [x, y] = k.split(",").map(Number);
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const w = this.walls.getTileAt(x + dx, y + dy);
          if (w) { w.alpha = 1; w.tint = 0xffffff; this.seen[y + dy][x + dx] = true; }
        }
      });
      this.mobs.forEach((m) => { const v = this.visible.has(m.x + "," + m.y); m.spr.setVisible(v && m.hp > 0); if (v) m.awake = true; });
      this.items.forEach((it) => { const v = this.visible.has(it.x + "," + it.y); it.spr.setVisible(this.seen[it.y][it.x]).setTint(v ? 0xffffff : 0x6a6078); });
      this.refreshMinimap();
    }

    // ---------------- HUD ----------------
    buildHud() {
      const hud = this.hud = this.add.container(0, 0).setScrollFactor(0).setDepth(1000);
      this.hpBg = this.add.rectangle(30, 34, 260, 24, 0x0b0d1c, 0.75).setOrigin(0, 0.5).setStrokeStyle(3, 0xffffff, 0.5);
      this.hpBar = this.add.rectangle(33, 34, 254, 18, 0xe5534b).setOrigin(0, 0.5);
      this.hpText = Kit.text(this, 160, 34, "", 18, "#ffffff");
      this.statText = this.add.text(30, 70, "", Kit.style(18, "#ffd9a0", { align: "left" })).setOrigin(0, 0.5).setShadow(0, 2, "#000", 0, false, true);
      this.depthText = Kit.text(this, W / 2, 34, "", 28, "#ffffff").setShadow(0, 3, "#000", 0, false, true);
      this.goldText = Kit.text(this, W / 2, 70, "", 20, "#ffcf4a").setShadow(0, 2, "#000", 0, false, true);
      Kit.anchor(this, this.depthText, 0.5, 0); Kit.anchor(this, this.goldText, 0.5, 0);
      hud.add([this.hpBg, this.hpBar, this.hpText, this.statText, this.depthText, this.goldText]);
      this.pauseBtn = Kit.pauseControls(this, [1, -52], 52, { restart: () => this.scene.start("Title") });

      // minimap
      this.mini = this.add.graphics().setScrollFactor(0).setDepth(1000);
      Kit.anchor(this, this.mini, 1, -MW * 4 - 110, 0, 18);

      // touch controls
      const pad = this.pad = this.add.container(0, 0).setScrollFactor(0).setDepth(1000);
      const mk = (dir, key, dx, dy) => {
        const s = this.add.image(dx, dy, "dp-" + key).setScale(0.55).setAlpha(0.85).setInteractive();
        const hi = this.add.image(dx, dy, "dph-" + key).setScale(0.55).setVisible(false).setTint(0xffcf4a);
        let timer = null;
        const stop = () => { hi.setVisible(false); if (timer) { timer.remove(); timer = null; } };
        s.on("pointerdown", () => {
          hi.setVisible(true); this.request(dir);
          timer = this.time.addEvent({ delay: 280, callback: () => { timer = this.time.addEvent({ delay: 150, loop: true, callback: () => this.request(dir) }); } });
        });
        s.on("pointerup", stop); s.on("pointerout", stop);
        this.input.on("pointerup", stop); this.input.on("pointerupoutside", stop);
        this.events.on("pause", stop);
        this.events.once("shutdown", () => { stop(); this.events.off("pause", stop); });
        pad.add([s, hi]);
      };
      const o = 52;
      mk("up", "north", 0, -o); mk("down", "south", 0, o); mk("left", "west", -o, 0); mk("right", "east", o, 0);
      Kit.anchor(this, pad, 0, 150, 1, -150);
      this.potionBtn = Kit.button(this, 0, 0, { label: "1", color: "red", w: 130, h: 80, size: 26, sfx: false, onClick: () => this.drinkPotion() });
      this.potionBtn.setScrollFactor(0).setDepth(1000);
      Kit.anchor(this, this.potionBtn, 1, -110, 1, -160);
      this.potionIcon = this.add.image(0, 0, "td", 115).setScale(3).setScrollFactor(0).setDepth(1001);
      Kit.anchor(this, this.potionIcon, 1, -140, 1, -164);
      this.waitBtn = Kit.button(this, 0, 0, { label: "Wait", color: "grey", w: 130, h: 70, size: 20, sfx: false, onClick: () => this.request("wait") });
      this.waitBtn.setScrollFactor(0).setDepth(1000);
      Kit.anchor(this, this.waitBtn, 1, -110, 1, -70);
      [hud, this.mini, pad, this.potionBtn, this.potionIcon, this.waitBtn].forEach((o) => Kit.fixToScreen(o));
      this.refreshHud();
    }

    refreshHud() {
      const r = this.run;
      this.hpBar.width = 254 * Math.max(0, r.hp / r.maxHp);
      this.hpBar.fillColor = r.hp / r.maxHp > 0.5 ? 0x4cc26a : r.hp / r.maxHp > 0.25 ? 0xffcf4a : 0xe5534b;
      this.hpText.setText(`${r.hp} / ${r.maxHp}`);
      this.statText.setText(`LV ${r.lvl}   ATK ${r.atk}   DEF ${r.def}`);
      this.depthText.setText(`FLOOR ${r.depth}`);
      this.goldText.setText(`GOLD ${r.gold - (r.spent || 0)}`);
      this.potionBtn.label.setText(String(r.potions));
      this.potionBtn.label.x = 22;
      this.potionBtn.setAlpha(r.potions ? 1 : 0.5);
    }

    refreshMinimap() {
      const g = this.mini.clear();
      const s = 4;
      g.fillStyle(0x000000, 0.45).fillRoundedRect(-6, -6, MW * s + 12, MH * s + 12, 6);
      for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
        if (!this.seen[y][x] || !this.floor(x, y)) continue;
        g.fillStyle(this.visible.has(x + "," + y) ? 0xd9b58c : 0x7a6250, 1).fillRect(x * s, y * s, s, s);
      }
      if (this.seen[this.exit.y][this.exit.x]) g.fillStyle(0x4cc26a, 1).fillRect(this.exit.x * s - 1, this.exit.y * s - 1, s + 2, s + 2);
      g.fillStyle(0xffffff, 1).fillRect(this.player.x * s - 1, this.player.y * s - 1, s + 2, s + 2);
    }

    toast(msg, color) {
      const t = Kit.text(this, W / 2, H * 0.24, msg, 36, color || "#ffffff").setScrollFactor(0).setDepth(1100).setShadow(0, 4, "#000", 0, false, true).setAlpha(0);
      this.tweens.add({ targets: t, alpha: 1, y: H * 0.22, duration: 250, yoyo: true, hold: 1100, onComplete: () => t.destroy() });
    }

    floatAt(x, y, msg, color) {
      Kit.floatText(this, x * TS + TS / 2, y * TS + 6, msg, color, 24);
    }

    // ---------------- Input ----------------
    bindInput() {
      const kb = this.input.keyboard;
      if (kb) {
        const map = { UP: "up", W: "up", DOWN: "down", S: "down", LEFT: "left", A: "left", RIGHT: "right", D: "right", SPACE: "wait", PERIOD: "wait" };
        Object.entries(map).forEach(([k, d]) => kb.on("keydown-" + k, () => this.request(d)));
        kb.on("keydown-Q", () => this.drinkPotion()); kb.on("keydown-E", () => this.drinkPotion());
      }
      this.input.on("pointerdown", (p, over) => {
        // any new touch stops an auto-walk in progress (tap again to pick a new spot)
        if (this.autoWalk && this.queue.length) { this.queue = []; this.autoWalk = false; this.hideMarker(); }
        this.swipe = (over.length || this.inHud(p.x, p.y) || p.rightButtonDown()) ? null : { x: p.x, y: p.y, t: p.downTime };
      });
      this.input.on("pointerup", (p) => {
        const s = this.swipe; this.swipe = null;
        if (!s || this.dead || this._leaving || this.shopUI) return;
        if (p.upTime - s.t > 700) return; // a long press is not a tap
        const dx = p.x - s.x, dy = p.y - s.y;
        if (Math.hypot(dx, dy) > 36) { this.request(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up")); return; }
        const tx = Math.floor(p.worldX / TS), ty = Math.floor(p.worldY / TS);
        this.tapTo(tx, ty);
      });
    }

    /** True if a screen point sits on the HUD (bars, minimap, D-pad, side buttons) so it must never move the hero. */
    inHud(x, y) {
      const W = this.scale.width, H = this.scale.height;
      if (y < 100) return true;                                             // top bar: HP, stats, floor, gold
      if (x > W - MW * 4 - 130 && y < MH * 4 + 40) return true;             // minimap + pause
      if (this.pad && Math.hypot(x - this.pad.x, y - this.pad.y) < 125) return true; // whole D-pad incl. centre
      if (x > W - 200 && y > H - 230) return true;                          // potion + wait column
      return false;
    }

    showMarker(x, y) {
      if (!this.marker) {
        this.marker = this.add.rectangle(0, 0, TS - 8, TS - 8).setStrokeStyle(4, 0xffcf4a, 0.9).setDepth(15);
        this.tweens.add({ targets: this.marker, alpha: 0.35, yoyo: true, repeat: -1, duration: 380 });
      }
      this.marker.setPosition(x * TS + TS / 2, y * TS + TS / 2).setVisible(true);
      this.markerAt = { x, y };
    }

    hideMarker() { if (this.marker) this.marker.setVisible(false); this.markerAt = null; }

    tapTo(tx, ty) {
      if (!this.floor(tx, ty) || !this.seen[ty][tx]) return;
      const px = this.player.x, py = this.player.y;
      if (Math.abs(tx - px) + Math.abs(ty - py) === 1) { this.request(tx > px ? "right" : tx < px ? "left" : ty > py ? "down" : "up"); return; }
      if (tx === px && ty === py) { this.request("wait"); return; }
      // BFS through seen tiles
      const prev = {}; const key = (x, y) => x + "," + y;
      prev[key(px, py)] = null; const q = [[px, py]];
      while (q.length) {
        const [x, y] = q.shift();
        if (x === tx && y === ty) break;
        for (const [d, [dx, dy]] of Object.entries(DIRS)) {
          const nx = x + dx, ny = y + dy, k = key(nx, ny);
          if (k in prev || !this.floor(nx, ny) || !this.seen[ny][nx]) continue;
          if (nx === this.exit.x && ny === this.exit.y && !(nx === tx && ny === ty)) continue; // never descend by accident
          prev[k] = [key(x, y), d]; q.push([nx, ny]);
        }
      }
      if (!(key(tx, ty) in prev)) return;
      const path = []; let k = key(tx, ty);
      while (prev[k]) { path.unshift(prev[k][1]); k = prev[k][0]; }
      this.queue = path; this.autoWalk = true;
      this.showMarker(tx, ty);
      if (!this.busy) this.nextAction();
    }

    request(dir) {
      if (this.dead || this._leaving || this.shopUI) return;
      this.autoWalk = false; this.hideMarker();
      if (this.busy) { this.queue = [dir]; return; }
      this.queue = [dir];
      this.nextAction();
    }

    nextAction() {
      if (!this.queue.length || this.dead) { this.hideMarker(); return; }
      this.act(this.queue.shift());
      if (!this.queue.length && this.autoWalk) { this.autoWalk = false; this.hideMarker(); }
    }

    // ---------------- Turn ----------------
    act(dir) {
      const p = this.player;
      if (dir === "wait") { this.endTurn(150); return; }
      const [dx, dy] = DIRS[dir];
      const nx = p.x + dx, ny = p.y + dy;
      if (dx) p.spr.setFlipX(dx < 0);
      const mob = this.mobAt(nx, ny);
      if (mob) { this.queue = []; this.attack(p, mob); this.endTurn(170); return; }
      const chest = this.items.find((it) => it.x === nx && it.y === ny && it.kind === "chest");
      if (chest) { this.queue = []; this.openChest(chest); this.endTurn(170); return; }
      if (!this.floor(nx, ny)) { Kit.sfx(this, "bump", { volume: 0.4 }); this.queue = []; this.nudge(p, dx, dy); return; }
      p.x = nx; p.y = ny;
      this.busy = true;
      Kit.sfx(this, chance(0.5) ? "step1" : "step2", { volume: 0.4 });
      this.hop(p);
      this.pickupAt(nx, ny);
      if (nx === this.exit.x && ny === this.exit.y) { this.queue = []; this.time.delayedCall(140, () => this.descend()); return; }
      this.endTurn(120);
    }

    hop(e) {
      const tx = e.x * TS + TS / 2, ty = e.y * TS + TS / 2;
      this.tweens.add({ targets: e.spr, x: tx, duration: 110, ease: "Linear" });
      this.tweens.add({ targets: e.spr, y: { from: e.spr.y, to: ty }, duration: 110, ease: "Linear" });
      this.tweens.add({ targets: e.spr, scaleY: 3.6, yoyo: true, duration: 55 });
    }

    nudge(e, dx, dy) {
      if (this.busy) return;
      this.busy = true;
      const x0 = e.x * TS + TS / 2, y0 = e.y * TS + TS / 2;
      this.tweens.add({ targets: e.spr, x: x0 + dx * 10, y: y0 + dy * 10, yoyo: true, duration: 60, onComplete: () => { e.spr.setPosition(x0, y0); this.busy = false; } });
    }

    endTurn(ms) {
      this.busy = true;
      this.monstersAct();
      this.computeFov();
      this.refreshHud();
      // stop auto-walking when a monster comes into view
      if (this.autoWalk && this.mobs.some((m) => m.hp > 0 && this.visible.has(m.x + "," + m.y) && !m.seenBefore)) {
        this.queue = []; this.autoWalk = false; this.hideMarker();
      }
      this.mobs.forEach((m) => { if (this.visible.has(m.x + "," + m.y)) m.seenBefore = true; });
      this.time.delayedCall(ms, () => {
        this.busy = false;
        if (!this.dead && this.queue.length) this.nextAction();
      });
    }

    attack(a, b) {
      const atk = a.isPlayer ? this.run.atk : a.atk;
      const def = b.isPlayer ? this.run.def : b.armor;
      // little lunge
      const ax = a.x * TS + TS / 2, ay = a.y * TS + TS / 2;
      this.tweens.add({ targets: a.spr, x: ax + (b.x - a.x) * 16, y: ay + (b.y - a.y) * 16, yoyo: true, duration: 70, onComplete: () => a.spr.setPosition(a.x * TS + TS / 2, a.y * TS + TS / 2) });
      if (b.isPlayer && this.run.dodge && chance(this.run.dodge)) { this.floatAt(b.x, b.y, "DODGE", "#9be7ff"); Kit.sfx(this, "swing", { volume: 0.5 }); return; }
      const crit = a.isPlayer && chance(0.12);
      const dmg = Math.max(1, atk - def + rnd(0, 1)) * (crit ? 2 : 1);
      Kit.sfx(this, b.isPlayer ? "hurt" : "hit", { volume: 0.6, detune: rnd(-100, 100) });
      b.spr.setTintFill(0xffffff);
      this.time.delayedCall(70, () => b.spr.active && b.spr.clearTint());
      if (b.isPlayer) {
        this.run.hp -= dmg;
        this.floatAt(b.x, b.y, "-" + dmg, "#ff6b6b");
        this.cameras.main.shake(120, 0.006);
        Arcade.vibrate(30);
        if (this.run.hp <= 0) { this.run.hp = 0; this.die(a); }
      } else {
        b.hp -= dmg;
        this.floatAt(b.x, b.y, (crit ? "CRIT " : "") + dmg, crit ? "#ffcf4a" : "#ffffff");
        b.awake = true;
        if (b.hp <= 0) this.killMob(b);
      }
    }

    killMob(m) {
      Kit.sfx(this, "die", { volume: 0.5 });
      this.run.kills++;
      Arcade.trophies.report("dungeon", { type: "kill", kind: m.kind, depth: this.run.depth, kills: this.run.kills, gold: this.run.gold });
      const burst = this.add.particles(m.spr.x, m.spr.y, "td", { frame: 62, lifespan: 300, speed: { min: 60, max: 160 }, scale: { start: 1.5, end: 0 }, quantity: 6, emitting: false }).setDepth(30);
      burst.explode(6); this.time.delayedCall(400, () => burst.destroy());
      this.tweens.add({ targets: m.spr, alpha: 0, scale: 5, duration: 220, onComplete: () => m.spr.destroy() });
      this.gainXp(m.def.xp);
      if (m.def.boss) { this.addItem("elixir", m.x, m.y); this.toast("Guardian slain!", "#4cc26a"); }
      else if (chance(0.25)) this.addItem(chance(0.6) ? "gold" : "potion", m.x, m.y);
      this.mobs = this.mobs.filter((q) => q !== m);
    }

    gainXp(n) {
      const r = this.run;
      r.xp += n;
      const need = 6 + r.lvl * 5;
      if (r.xp >= need) {
        r.xp -= need; r.lvl++;
        r.maxHp += 3; r.atk += 1; if (r.lvl % 2 === 0) r.def += 1;
        r.hp = Math.min(r.maxHp, r.hp + Math.ceil(r.maxHp * 0.5));
        Kit.sfx(this, "levelup", { volume: 0.7 });
        this.toast(`Level ${r.lvl}!`, "#ffcf4a");
        this.floatAt(this.player.x, this.player.y - 1, "LEVEL UP", "#ffcf4a");
      }
    }

    monstersAct() {
      const dist = this.flood(this.player.x, this.player.y, 14);
      const occupied = (x, y) => (x === this.player.x && y === this.player.y) || this.mobAt(x, y);
      for (const m of this.mobs) {
        if (m.hp <= 0 || this.dead) continue;
        if (!m.awake) continue;
        if (m.def.slow) { m.skip = !m.skip; if (m.skip) continue; }
        const adj = Math.abs(m.x - this.player.x) + Math.abs(m.y - this.player.y) === 1;
        if (adj && !(m.def.erratic && chance(0.35))) { if (m.def.erratic) m.spr.setFlipX(this.player.x < m.x); this.attack(m, this.player); continue; }
        let best = null, bd = dist[m.y][m.x];
        const opts = Object.values(DIRS).map(([dx, dy]) => [m.x + dx, m.y + dy]).filter(([x, y]) => this.floor(x, y) && !occupied(x, y));
        if (m.def.erratic && chance(0.5)) best = opts.length ? pick(opts) : null;
        else for (const [x, y] of opts) if (dist[y][x] < bd) { bd = dist[y][x]; best = [x, y]; }
        if (best && bd !== Infinity) {
          m.spr.setFlipX(best[0] < m.x);
          m.x = best[0]; m.y = best[1];
          this.hop(m);
        }
      }
    }

    // ---------------- Items ----------------
    pickupAt(x, y) {
      const it = this.items.find((i) => i.x === x && i.y === y && i.kind !== "chest");
      if (!it) return;
      const r = this.run;
      if (it.kind === "gold") { const g = rnd(2, 5) * r.depth; r.gold += g; Kit.sfx(this, "coin", { volume: 0.6 }); this.floatAt(x, y, "+" + g + " gold", "#ffcf4a"); }
      if (it.kind === "potion") { if (r.potions >= 5) return; r.potions++; Kit.sfx(this, "item", { volume: 0.6 }); this.floatAt(x, y, "Potion", "#ff6b6b"); }
      if (it.kind === "elixir") { r.maxHp += 4; r.hp = r.maxHp; Kit.sfx(this, "levelup", { volume: 0.6 }); this.floatAt(x, y, "+4 MAX HP", "#5ec7ff"); }
      if (it.kind === "weapon") { r.atk += 1; Kit.sfx(this, "swing", { volume: 0.7 }); this.floatAt(x, y, "+1 ATK", "#ffffff"); }
      if (it.kind === "shield") { r.def += 1; Kit.sfx(this, "item", { volume: 0.7, rate: 0.8 }); this.floatAt(x, y, "+1 DEF", "#9fd4ff"); }
      Arcade.vibrate(10);
      this.tweens.add({ targets: it.spr, y: it.spr.y - 30, alpha: 0, duration: 250, onComplete: () => it.spr.destroy() });
      this.items = this.items.filter((q) => q !== it);
    }

    openChest(ch) {
      this.items = this.items.filter((q) => q !== ch);
      if (ch.mimic) {
        ch.spr.destroy();
        const m = this.addMob("mimic", ch.x, ch.y);
        m.awake = true; m.spr.setVisible(true);
        Kit.sfx(this, "hurt", { volume: 0.6, rate: 0.7 });
        this.floatAt(ch.x, ch.y, "MIMIC!", "#ff6b6b");
        this.cameras.main.shake(150, 0.006);
        return;
      }
      Kit.sfx(this, "chest", { volume: 0.7 });
      ch.spr.setFrame(90);
      const g = rnd(6, 12) * this.run.depth;
      this.run.gold += g;
      this.floatAt(ch.x, ch.y, "+" + g + " gold", "#ffcf4a");
      if (chance(0.5)) this.addItem(chance(0.5) ? "potion" : "weapon", ch.x, ch.y);
      this.tweens.add({ targets: ch.spr, alpha: 0, delay: 600, duration: 400, onComplete: () => ch.spr.destroy() });
      this.computeFov();
    }

    drinkPotion() {
      const r = this.run;
      if (this.dead || this.busy || !r.potions || r.hp >= r.maxHp) { if (r.hp >= r.maxHp && r.potions) this.floatAt(this.player.x, this.player.y, "Full health", "#ffffff"); return; }
      r.potions--;
      const heal = Math.min(r.maxHp - r.hp, 6 + r.depth);
      r.hp += heal;
      Kit.sfx(this, "drink", { volume: 0.8 });
      this.floatAt(this.player.x, this.player.y, "+" + heal, "#4cc26a");
      this.endTurn(150);
    }

    // ---------------- Wandering merchant (floors 4, 7, 10 …) ----------------
    openShop() {
      if (this.dead || this.shopUI) return;
      const r = this.run, d = r.depth;
      const price = (base) => base + Math.floor(d * 1.5);
      const items = [
        { id: "potion", name: "Potion", desc: "+1 potion", cost: price(8), max: 2, icon: 115 },
        { id: "atk", name: "Whetstone", desc: "+1 attack", cost: price(18), max: 1, icon: 104 },
        { id: "def", name: "Iron plates", desc: "+1 defence", cost: price(18), max: 1, icon: 102 },
        { id: "hp", name: "Stew", desc: "+5 max HP, heal", cost: price(22), max: 1, icon: 114 },
      ];
      const bought = {};
      Kit.sfx(this, "chest", { volume: 0.6 });
      const ui = this.shopUI = this.add.container(0, 0).setDepth(2000);
      Kit.fixToScreen(ui);
      ui.add(this.add.rectangle(W / 2, H / 2, W * 2, H * 2, 0x07050a, 0.75).setInteractive());
      const pw = Math.min(W - 60, 900), ph = Math.min(H - 60, 560);
      const card = this.add.container(W / 2, H / 2);
      card.add(Kit.panel(this, 0, 0, pw, ph));
      card.add(this.add.image(-pw / 2 + 70, -ph / 2 + 66, "td", 111).setScale(5));
      card.add(Kit.text(this, 0, -ph / 2 + 50, "Wandering Merchant", 36, "#ffcf4a"));
      const goldT = Kit.text(this, 0, -ph / 2 + 96, "", 22, "#c9a98a");
      card.add(goldT);
      const cols = 2, cw = (pw - 80) / cols, rh = Math.min(120, (ph - 260) / 2);
      const rows = items.map((it, i) => {
        const x = -pw / 2 + 40 + cw * (i % cols) + cw / 2, y = -ph / 2 + 170 + Math.floor(i / cols) * (rh + 14) + rh / 2;
        const row = this.add.container(x, y);
        row.add(this.add.rectangle(0, 0, cw - 16, rh, 0x000000, 0.25).setStrokeStyle(2, 0xffffff, 0.08));
        row.add(this.add.image(-cw / 2 + 50, 0, "td", it.icon).setScale(3.5));
        row.add(Kit.text(this, -cw / 2 + 92, -16, it.name, 22, "#ffffff").setOrigin(0, 0.5));
        row.add(Kit.text(this, -cw / 2 + 92, 16, it.desc, 16, "#c9a98a").setOrigin(0, 0.5));
        const btn = Kit.button(this, cw / 2 - 62, 0, { label: String(it.cost), color: "yellow", w: 100, h: 60, size: 22, sfx: false, onClick: () => buy(it) });
        row.add(btn); row.btn = btn; row.it = it;
        card.add(row);
        return row;
      });
      const leave = Kit.button(this, 0, ph / 2 - 60, { label: "Continue", color: "green", icon: "right", w: 300, h: 80, size: 26, onClick: () => this.closeShop() });
      card.add(leave);
      ui.add(card);
      Kit.popIn(this, card);
      const paint = () => {
        const have = r.gold - (r.spent || 0);
        goldT.setText(`You have ${have} gold`);
        rows.forEach((row) => { const sold = (bought[row.it.id] || 0) >= row.it.max; row.btn.setAlpha(sold || have < row.it.cost ? 0.4 : 1); row.btn.label.setText(sold ? "Sold" : String(row.it.cost)); });
      };
      const buy = (it) => {
        const have = r.gold - (r.spent || 0);
        if ((bought[it.id] || 0) >= it.max || have < it.cost) { Kit.sfx(this, "ui-error"); return; }
        bought[it.id] = (bought[it.id] || 0) + 1;
        r.spent = (r.spent || 0) + it.cost;
        if (it.id === "potion") r.potions++;
        if (it.id === "atk") r.atk++;
        if (it.id === "def") r.def++;
        if (it.id === "hp") { r.maxHp += 5; r.hp = r.maxHp; }
        r.bought = (r.bought || 0) + 1;
        Kit.sfx(this, "coin", { volume: 0.7 });
        Arcade.trophies.report("dungeon", { type: "shop", bought: r.bought, depth: d });
        this.refreshHud(); paint();
      };
      paint();
    }

    closeShop() {
      const ui = this.shopUI; if (!ui) return;
      this.tweens.add({ targets: ui, alpha: 0, duration: 180, onComplete: () => { ui.destroy(); this.shopUI = null; } });
    }

    descend() {
      if (this._leaving) return;
      Kit.sfx(this, "descend", { volume: 0.7 });
      this.run.depth++;
      store.best("best", this.run.depth);
      Arcade.trophies.report("dungeon", { type: "descend", depth: this.run.depth, kills: this.run.kills, gold: this.run.gold });
      this.run.hp = Math.min(this.run.maxHp, this.run.hp + 2);
      this._leaving = true;
      this.cameras.main.fadeOut(400, 18, 13, 22);
      this.cameras.main.once("camerafadeoutcomplete", () => this.scene.restart({ hero: this.heroIdx, carry: this.run }));
    }

    die(killer) {
      this.dead = true; this.queue = [];
      Kit.sfx(this, "death", { volume: 0.8 });
      Arcade.vibrate([60, 40, 100]);
      this.player.spr.setTint(0x880000);
      this.tweens.add({ targets: this.player.spr, angle: 90, alpha: 0.6, duration: 500 });
      const r = this.run;
      const score = r.gold + r.depth * 100 + r.kills * 10;
      store.best("best", r.depth);
      store.best("bestScore", score);
      Arcade.trophies.report("dungeon", { type: "death", depth: r.depth, kills: r.kills, gold: r.gold });
      if (this.pauseBtn) this.pauseBtn.setVisible(false);
      this.time.delayedCall(900, () => {
        Kit.stopMusic();
        Kit.results(this, {
          title: "You Died",
          badge: `Slain by a ${killer.def ? killer.def.name : "monster"}`,
          lines: [["Floor reached", r.depth], ["Level", r.lvl], ["Monsters slain", r.kills], ["Gold", r.gold], ["Score", score]],
          buttons: [
            { label: "Delve again", color: "green", icon: "return", sfx: "ui-confirm", onClick: () => { Kit.music(this, "music", 0.4); this.scene.start("Dungeon", { hero: this.heroIdx }); } },
            { label: "Heroes", color: "blue", icon: "menuGrid", onClick: () => { Kit.music(this, "music", 0.4); this.scene.start("Title"); } },
          ],
        });
      });
    }
  }

  Kit.boot({ id: "dungeon", orientation: "landscape", width: W, height: H, backgroundColor: "#120d16", scenes: [Preload, Title, Dungeon] });
})();
