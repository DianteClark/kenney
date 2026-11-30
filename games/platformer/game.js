/* Hop Quest – a side-scrolling platformer for Kenney Arcade */
(function () {
  "use strict";
  let W = 1280, H = 720;
  const store = Arcade.store("platformer");
  const LEVELS = window.PLAT_LEVELS;
  const TILE = 64;
  const GRAVITY = 1800, RUN = 360, ACCEL = 2600, JUMP = 900, SPRING = 1400;
  const COLORS = ["green", "beige", "pink", "purple", "yellow"];
  const THEMES = {
    grass: { sky: 0xc3e3ff, bg: "bg_hills", decor: { t: "bush", r: "rock" }, music: "music1" },
    sand: { sky: 0xffe9c7, bg: "bg_desert", decor: { t: "cactus", r: "rock" }, music: "music2" },
    snow: { sky: 0xd8ecff, bg: "bg_trees", decor: { t: "bush", r: "snow" }, music: "music1" },
    purple: { sky: 0xf3d9ff, bg: "bg_mushrooms", decor: { t: "mushroom_red", r: "mushroom_brown" }, music: "music2" },
    stone: { sky: 0xb9c3d6, bg: "bg_hills", tint: 0x9aa6bd, decor: { t: "rock", r: "rock" }, music: "music2" },
  };
  const ENEMY = {
    s: { walk: ["slime_normal_walk_a", "slime_normal_walk_b"], dead: "slime_normal_flat", speed: 60, stomp: true },
    n: { walk: ["snail_walk_a", "snail_walk_b"], dead: "snail_shell", speed: 40, stomp: true },
    m: { walk: ["mouse_walk_a", "mouse_walk_b"], dead: "mouse_rest", speed: 150, stomp: true },
    x: { walk: ["slime_spike_walk_a", "slime_spike_walk_b"], dead: "slime_spike_flat", speed: 55, stomp: false },
    b: { walk: ["bee_a", "bee_b"], dead: "bee_rest", fly: "h", stomp: true },
    f: { walk: ["fly_a", "fly_b"], dead: "fly_rest", fly: "v", stomp: true },
  };
  const GEMS = ["gem_blue", "gem_green", "gem_red"];
  // Gold-clock target: a brisk run through the level with a little slack for enemies and jumps.
  const parTime = (i) => Math.round((LEVELS[i].map[0].length * TILE) / RUN * 1.45 + 6);
  const fmtT = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s) % 60).padStart(2, "0")}`;
  function clockTexture(scene) {
    if (scene.textures.exists("clock")) return;
    const g = scene.make.graphics({ add: false });
    g.fillStyle(0x7a5a10, 1).fillCircle(24, 26, 21);
    g.fillStyle(0xffcf4a, 1).fillCircle(24, 24, 20);
    g.fillStyle(0xfff6d8, 1).fillCircle(24, 24, 14);
    g.fillStyle(0xffcf4a, 1).fillRect(20, 0, 8, 6);
    g.lineStyle(3, 0x3a2a08, 1).beginPath(); g.moveTo(24, 24); g.lineTo(24, 14); g.moveTo(24, 24); g.lineTo(31, 27); g.strokePath();
    g.generateTexture("clock", 48, 48); g.destroy();
  }

  const prog = () => store.get("levels", {});
  const unlocked = (i) => i === 0 || !!(prog()[i - 1] && prog()[i - 1].done);

  // ------------------------------------------------------------------
  class Preload extends Phaser.Scene {
    constructor() { super("Preload"); }
    preload() {
      Kit.preloadShared(this);
      ["tiles", "characters", "enemies"].forEach((k) => this.load.atlasXML(k, `assets/${k}.png`, `assets/${k}.xml`));
      ["bg_hills", "bg_desert", "bg_trees", "bg_mushrooms", "bg_clouds"].forEach((k) => this.load.image(k, `assets/${k}.png`));
      this.load.image("btn-left", `${Arcade.root}shared/mc/dir_left.png`);
      this.load.image("btn-right", `${Arcade.root}shared/mc/dir_right.png`);
      this.load.image("btn-jump-icon", `${Arcade.root}shared/mc/icon_jump.png`);
      ["bump", "coin", "disappear", "gem", "hurt", "jumphigh", "jump", "magic", "select", "throw", "stomp", "clear", "fail", "checkpoint", "music1", "music2"]
        .forEach((k) => this.load.audio(k, `assets/${k}.mp3`));
    }
    create() {
      COLORS.forEach((c) => {
        this.anims.create({ key: `walk-${c}`, frames: [{ key: "characters", frame: `character_${c}_walk_a` }, { key: "characters", frame: `character_${c}_walk_b` }], frameRate: 10, repeat: -1 });
      });
      Object.entries(ENEMY).forEach(([k, e]) => this.anims.create({ key: "en-" + k, frames: e.walk.map((f) => ({ key: "enemies", frame: f })), frameRate: e.fly ? 12 : 6, repeat: -1 }));
      ["green", "red", "yellow"].forEach((c) => this.anims.create({ key: "flag-" + c, frames: [{ key: "tiles", frame: `flag_${c}_a` }, { key: "tiles", frame: `flag_${c}_b` }], frameRate: 6, repeat: -1 }));
      this.scene.start("Map");
    }
  }

  // ------------------------------------------------------------------
  class MapScene extends Phaser.Scene {
    constructor() { super("Map"); }
    create() {
      W = this.scale.width; H = this.scale.height;
      this._leaving = false;
      this.cameras.main.setBackgroundColor(0xc3e3ff);
      const clouds = this.add.tileSprite(0, 0, W, 512, "bg_clouds").setOrigin(0, 0).setAlpha(0.9);
      const hills = this.add.tileSprite(0, H, W, 512, "bg_hills").setOrigin(0, 1);
      Kit.onResize(this, (w, h) => { W = w; H = h; clouds.setSize(w, 512); hills.setSize(w, 512).setY(h); });
      const drift = (t, d) => { clouds.tilePositionX += d * 0.01; };
      this.events.on("update", drift);
      this.events.once("shutdown", () => this.events.off("update", drift));
      Kit.music(this, "music1", 0.35);
      Kit.fadeIn(this);
      Kit.iconButton(this, 56, 56, "home", { size: 72, color: "grey", sfx: "ui-back", onClick: () => Arcade.home() });
      Kit.anchor(this, Kit.settingToggle(this, 0, 56, "sound", { size: 72, color: "grey" }), 1, -140);
      Kit.anchor(this, Kit.settingToggle(this, 0, 56, "music", { size: 72, color: "grey" }), 1, -56);

      clockTexture(this);
      const C = Kit.anchor(this, this.add.container(W / 2, 0), 0.5, 0);
      C.add(Kit.text(this, 0, 90, "HOP QUEST", 76, "#ffffff").setShadow(0, 7, "#3c8ce7", 0, false, true));
      // character picker
      this.color = store.get("color", 0);
      const hero = this.add.image(-400, 92, "characters", `character_${COLORS[this.color]}_front`).setScale(0.75);
      this.tweens.add({ targets: hero, y: 82, yoyo: true, repeat: -1, duration: 500, ease: "Sine.InOut" });
      const swap = Kit.iconButton(this, -490, 100, "return", { size: 58, color: "yellow", sfx: "ui-select", onClick: () => {
        this.color = (this.color + 1) % COLORS.length; store.set("color", this.color); hero.setFrame(`character_${COLORS[this.color]}_front`);
        this.tweens.add({ targets: hero, scale: { from: 1.1, to: 0.9 }, duration: 200, ease: "Back.Out" });
      } });
      C.add([hero, swap]);

      // level grid: 4 worlds x 2 levels
      const worlds = [];
      LEVELS.forEach((l, i) => { const w = Math.floor(i / 2); (worlds[w] = worlds[w] || { name: l.name, theme: l.theme, levels: [] }).levels.push(i); });
      const p = prog();
      const G = this.add.container(0, 410); C.add(G);
      worlds.forEach((w, wi) => {
        const x = (wi - (worlds.length - 1) / 2) * 244, y = 0;
        const card = this.add.container(x, y);
        card.add(Kit.panel(this, 0, 0, 230, 360, { fill: 0xffffff, alpha: 0.88, stroke: 0x3c8ce7 }));
        card.add(this.add.image(0, -130, "tiles", `terrain_${w.theme}_block_top`).setScale(0.9));
        card.add(Kit.text(this, 0, -76, w.name, 18, "#2b3a66"));
        w.levels.forEach((li, k) => {
          const open = unlocked(li);
          const d = p[li] || {};
          const by = -10 + k * 112;
          const b = Kit.button(this, 0, by, { label: open ? `Level ${li + 1}` : "", icon: open ? null : "locked", color: open ? (d.done ? "green" : "blue") : "grey", w: 190, h: 66, size: 20,
            sfx: open ? "ui-confirm" : "ui-error", onClick: () => { if (open) Kit.go(this, "Level", { index: li }); } });
          card.add(b);
          for (let g = 0; g < 3; g++) card.add(this.add.image(-58 + g * 36, by + 46, "tiles", GEMS[g]).setScale(0.42).setAlpha(d.gems && d.gems[g] ? 1 : 0.25));
          card.add(this.add.image(62, by + 46, "clock").setScale(0.55).setAlpha(d.clock ? 1 : 0.22));
        });
        G.add(card);
        Kit.popIn(this, card, wi * 80);
      });
      const fit = () => G.setScale(Math.min(1, (this.scale.width - 30) / (worlds.length * 244)));
      fit(); Kit.onResize(this, fit);
      const total = Object.values(p).reduce((a, d) => a + (d.gems ? d.gems.filter(Boolean).length : 0), 0);
      const clocks = Object.values(p).filter((d) => d.clock).length;
      Kit.anchor(this, Kit.text(this, 0, 0, `Gems  ${total} / ${LEVELS.length * 3}     Gold clocks  ${clocks} / ${LEVELS.length}`, 26, "#2b3a66"), 0.5, 0, 1, -40);
    }
  }

  // ------------------------------------------------------------------
  class Level extends Phaser.Scene {
    constructor() { super("Level"); }
    init(data) { this.index = data.index || 0; }

    create() {
      W = this.scale.width; H = this.scale.height;
      this._leaving = false;
      clockTexture(this);
      this.lateShown = null;
      const L = this.L = LEVELS[this.index];
      this.theme = THEMES[L.theme];
      this.rows = L.map.length; this.cols = L.map[0].length;
      this.levelW = this.cols * TILE; this.levelH = this.rows * TILE;
      this.physics.world.gravity.y = GRAVITY;
      // generous overlap tolerance so a slow frame on a phone can't push the player through the floor
      this.physics.world.OVERLAP_BIAS = 16;
      this.physics.world.setBounds(0, -400, this.levelW, this.levelH + 800);
      this.cameras.main.setBackgroundColor(this.theme.sky);
      this.state = "play";
      this.coins = 0; this.gems = [false, false, false]; this.deaths = 0; this.hearts = 3; this.invuln = 0;
      this.time0 = this.time.now;
      this.coyote = 0; this.jumpBuffer = 0;

      // parallax background
      this.bgClouds = this.add.tileSprite(0, 0, W, 512, "bg_clouds").setOrigin(0).setScrollFactor(0);
      this.bgHills = this.add.tileSprite(0, H, W, 512, this.theme.bg).setOrigin(0, 1).setScrollFactor(0);
      if (this.theme.tint) this.bgHills.setTint(this.theme.tint);
      Kit.onResize(this, (w, h) => { W = w; H = h; this.bgClouds.setSize(w, 512); this.bgHills.setSize(w, 512).setY(h); });

      this.solids = this.physics.add.staticGroup();
      this.oneway = this.physics.add.staticGroup();
      this.blocks = this.physics.add.staticGroup();
      this.hazards = []; this.pickups = []; this.springs = []; this.flags = [];
      this.enemies = this.physics.add.group();
      this.buildLevel();
      this.fillBelow();

      // player
      const color = COLORS[store.get("color", 0)];
      this.color = color;
      this.player = this.physics.add.sprite(this.spawn.x, 0, "characters", `character_${color}_idle`).setScale(0.8).setDepth(20);
      this.player.body.setSize(56, 88).setOffset(36, 40);
      this.placeOnGround(this.player, this.spawn);
      this.player.body.setMaxVelocity(600, 1500);
      this.physics.add.collider(this.player, this.solids);
      this.physics.add.collider(this.player, this.oneway);
      this.physics.add.collider(this.player, this.blocks, (p, b) => this.hitBlock(p, b));
      this.physics.add.collider(this.enemies, this.solids);
      this.physics.add.collider(this.enemies, this.blocks);
      this.physics.add.collider(this.enemies, this.oneway);
      this.physics.add.overlap(this.player, this.enemies, (p, e) => this.touchEnemy(e));

      const cam = this.cameras.main;
      cam.setBounds(0, 0, this.levelW, this.levelH + 150); // extra earth below keeps touch buttons off the action
      cam.startFollow(this.player, true, 0.12, 0.12, 0, 40);
      cam.setDeadzone(80, 120);
      cam.setRoundPixels(true);

      this.buildHud();
      this.bindControls();
      Kit.music(this, this.theme.music, 0.35);
      Kit.fadeIn(this);
      this.toast(`${L.name}  ·  Level ${this.index + 1}`);
    }

    // ---------------- Build ----------------
    at(x, y) { return y >= 0 && y < this.rows && x >= 0 && x < this.cols ? this.L.map[y][x] : (y >= this.rows ? "#" : " "); }

    buildLevel() {
      const th = this.L.theme, map = this.L.map;
      const ground = (x, y) => this.at(x, y) === "#" || (y >= this.rows && this.at(x, this.rows - 1) === "#");
      const pos = (x, y) => [x * TILE + TILE / 2, y * TILE + TILE / 2];
      for (let y = 0; y < this.rows; y++) {
        let runStart = -1, platStart = -1;
        for (let x = 0; x <= this.cols; x++) {
          const ch = x < this.cols ? map[y][x] : " ";
          const [px, py] = pos(x, y);
          // merged collision runs for ground and one-way platforms
          if (ch === "#" || ch === "B") { if (runStart < 0) runStart = x; }
          else if (runStart >= 0) { this.addRun(this.solids, runStart, x - 1, y, false); runStart = -1; }
          if (ch === "=") { if (platStart < 0) platStart = x; }
          else if (platStart >= 0) { this.addRun(this.oneway, platStart, x - 1, y, true); platStart = -1; }
          if (x >= this.cols) continue;
          switch (ch) {
            case "#": {
              const up = ground(x, y - 1), down = ground(x, y + 1), left = ground(x - 1, y), right = ground(x + 1, y);
              let n;
              if (!up) n = left && right ? "top" : left ? "top_right" : right ? "top_left" : "top";
              else if (!down) n = !left ? "bottom_left" : !right ? "bottom_right" : "bottom";
              else n = !left ? "left" : !right ? "right" : "center";
              this.add.image(px, py, "tiles", `terrain_${th}_block_${n}`).setScale(1.02);
              break;
            }
            case "=": {
              const l = this.at(x - 1, y) === "=", r = this.at(x + 1, y) === "=";
              this.add.image(px, py, "tiles", l && r ? `terrain_${th}_horizontal_middle` : l ? `terrain_${th}_horizontal_right` : r ? `terrain_${th}_horizontal_left` : `terrain_${th}_cloud`);
              break;
            }
            case "B": this.add.image(px, py, "tiles", "bricks_brown"); break;
            case "?": { const b = this.blocks.create(px, py, "tiles", "block_coin"); b.used = false; break; }
            case "c": this.addPickup("coin", px, py, "coin_gold"); break;
            case "g": { const k = this.pickups.filter((p) => p.kind === "gem").length; this.addPickup("gem", px, py, GEMS[k], k); break; }
            case "^": { this.add.image(px, py, "tiles", "spikes"); this.hazards.push(new Phaser.Geom.Rectangle(px - 26, py + 4, 52, 28)); break; }
            case "w": {
              const top = this.at(x, y - 1) !== "w";
              const wt = this.add.image(px, py, "tiles", top ? "water_top" : "water").setAlpha(0.92).setDepth(25);
              if (top) this.tweens.add({ targets: wt, y: py - 3, yoyo: true, repeat: -1, duration: 700 + (x % 3) * 120, ease: "Sine.InOut" });
              this.hazards.push(new Phaser.Geom.Rectangle(px - 32, py + (top ? 14 : -32), 64, top ? 50 : 64));
              break;
            }
            case "S": { const s = this.add.image(px, py, "tiles", "spring").setDepth(5); this.springs.push(s); break; }
            case "K": { const f = this.add.sprite(px, py, "tiles", "flag_off").setDepth(5); f.kind = "check"; f.feetY = (y + 1) * TILE; this.flags.push(f); break; }
            case "E": {
              const f = this.add.sprite(px, py, "tiles", "flag_red_a").play("flag-red").setDepth(5); f.kind = "exit"; this.flags.push(f);
              this.add.image(px - 2 * TILE, py, "tiles", "sign_exit").setDepth(4);
              break;
            }
            case "P": this.spawn = { x: px, feetY: (y + 1) * TILE }; this.checkpoint = { x: px, feetY: (y + 1) * TILE }; break;
            case "t": this.add.image(px, py, "tiles", this.theme.decor.t).setDepth(2); break;
            case "r": this.add.image(px, py, "tiles", this.theme.decor.r).setDepth(2); break;
            case "i": this.add.image(px, py, "tiles", "sign_right").setDepth(2); break;
            default:
              if (ENEMY[ch]) this.addEnemy(ch, px, py);
          }
        }
      }
    }

    fillBelow() {
      // solid earth under the bottom row so the camera can sit a little lower
      const th = this.L.theme, y0 = this.rows;
      for (let x = 0; x < this.cols; x++) {
        if (this.at(x, this.rows - 1) !== "#") continue;
        const left = this.at(x - 1, this.rows - 1) === "#", right = this.at(x + 1, this.rows - 1) === "#";
        for (let y = y0; y < y0 + 3; y++) this.add.image(x * TILE + TILE / 2, y * TILE + TILE / 2, "tiles", `terrain_${th}_block_${!left ? "left" : !right ? "right" : "center"}`);
      }
    }

    addRun(group, x0, x1, y, oneway) {
      const w = (x1 - x0 + 1) * TILE;
      const z = this.add.zone(x0 * TILE + w / 2, y * TILE + TILE / 2, w, TILE);
      this.physics.add.existing(z, true);
      group.add(z);
      if (oneway) { z.body.checkCollision.down = false; z.body.checkCollision.left = false; z.body.checkCollision.right = false; }
    }

    addPickup(kind, x, y, frame, gemIndex) {
      const s = this.add.image(x, y, "tiles", frame).setDepth(6);
      s.kind = kind; s.gemIndex = gemIndex; s.baseY = y;
      if (kind === "gem") {
        this.tweens.add({ targets: s, y: y - 8, yoyo: true, repeat: -1, duration: 700, ease: "Sine.InOut" });
        const glow = this.add.circle(x, y, 26, 0xffffff, 0.35).setDepth(5);
        this.tweens.add({ targets: glow, scale: 1.4, alpha: 0, repeat: -1, duration: 1100 });
        s.glow = glow;
      } else {
        this.tweens.add({ targets: s, scaleX: 0.25, yoyo: true, repeat: -1, duration: 500, delay: (x % 7) * 60, ease: "Sine.InOut" });
      }
      this.pickups.push(s);
    }

    addEnemy(k, x, y) {
      const d = ENEMY[k];
      const e = this.enemies.create(x, y, "enemies", d.walk[0]).setDepth(10);
      e.play("en-" + k);
      e.kind = k; e.def = d; e.alive = true; e.homeX = x; e.homeY = y; e.t = Math.random() * 6;
      e.body.setSize(48, 40).setOffset(8, 24);
      if (d.fly) { e.body.setAllowGravity(false); e.body.setSize(44, 40).setOffset(10, 12); }
      else { e.dir = -1; e.setVelocityX(-d.speed); }
      return e;
    }

    // ---------------- HUD & controls ----------------
    buildHud() {
      const hud = this.hud = this.add.container(0, 0).setDepth(1000);
      this.heartImgs = [0, 1, 2].map((i) => this.add.image(40 + i * 56, 44, "tiles", "hud_heart").setScale(0.8));
      hud.add(this.heartImgs);
      hud.add(this.add.image(40, 104, "tiles", "hud_coin").setScale(0.7));
      this.coinText = this.add.text(70, 104, "0", Kit.style(30, "#ffffff", { align: "left" })).setOrigin(0, 0.5).setShadow(0, 3, "#2b3a66", 0, false, true);
      hud.add(this.coinText);
      this.gemImgs = GEMS.map((g, i) => this.add.image(0, 44, "tiles", g).setScale(0.55).setAlpha(0.25));
      this.gemImgs.forEach((g, i) => { hud.add(g); Kit.anchor(this, g, 0.5, (i - 1) * 50); });
      this.par = parTime(this.index);
      this.timerText = this.add.text(0, 96, "0:00", Kit.style(26, "#ffffff")).setOrigin(0.5).setShadow(0, 3, "#2b3a66", 0, false, true);
      this.timerIcon = this.add.image(0, 96, "clock").setScale(0.55);
      hud.add([this.timerText, this.timerIcon]);
      Kit.anchor(this, this.timerText, 0.5, 18); Kit.anchor(this, this.timerIcon, 0.5, -46);
      Kit.fixToScreen(hud);
      this.pauseBtn = Kit.pauseControls(this, [1, -52], 52, { restart: () => this.scene.restart({ index: this.index }) });

      // touch controls: the whole bottom-left is a run pad (left/right decided by where your thumb is,
      // so sliding between them works), anywhere on the right half jumps.
      this.touch = { left: false, right: false, jump: false };
      if (Arcade.isTouch) {
        const mkImg = (img, fx, ox, size) => {
          const b = this.add.image(0, 0, img).setDisplaySize(size, size).setAlpha(0.5).setDepth(1000);
          Kit.anchor(this, b, fx, ox, 1, -100); Kit.fixToScreen(b);
          return b;
        };
        this.btnL = mkImg("btn-left", 0, 100, 150);
        this.btnR = mkImg("btn-right", 0, 270, 150);
        this.btnJ = mkImg("mc-btn", 1, -130, 170);
        this.btnJi = this.add.image(0, 0, "btn-jump-icon").setDisplaySize(80, 80).setDepth(1001).setAlpha(0.8);
        Kit.anchor(this, this.btnJi, 1, -130, 1, -100); Kit.fixToScreen(this.btnJi);
        this.jumpPointers = new Set();
        this.input.on("pointerdown", (p, over) => {
          if (over.length || this.state !== "play") return;
          if (p.x >= this.scale.width / 2) { this.jumpPointers.add(p.id); this.jumpBuffer = 0.14; }
        });
        const lift = (p) => this.jumpPointers.delete(p.id);
        this.input.on("pointerup", lift); this.input.on("pointerupoutside", lift);
        const clear = () => this.jumpPointers.clear();
        this.events.on("pause", clear);
        this.events.once("shutdown", () => this.events.off("pause", clear));
      }
    }

    readTouch() {
      if (!Arcade.isTouch || !this.btnL) return;
      const W2 = this.scale.width / 2, split = (this.btnL.x + this.btnR.x) / 2;
      let l = false, r = false, j = false;
      for (const p of this.input.manager.pointers) {
        if (!p || !p.isDown) continue;
        if (this.jumpPointers.has(p.id)) { j = true; continue; }
        if (p.x < W2 && p.y > this.scale.height * 0.35) { if (p.x < split) l = true; else r = true; }
      }
      this.touch.left = l; this.touch.right = r; this.touch.jump = j;
      this.btnL.setAlpha(l ? 0.9 : 0.5); this.btnR.setAlpha(r ? 0.9 : 0.5); this.btnJ.setAlpha(j ? 0.9 : 0.5);
    }

    bindControls() {
      this.keys = this.input.keyboard ? this.input.keyboard.addKeys("LEFT,RIGHT,UP,A,D,W,SPACE,Z") : null;
      if (this.keys) ["UP", "W", "SPACE", "Z"].forEach((k) => this.keys[k].on("down", () => { this.jumpBuffer = 0.14; }));
    }

    jumpHeld() {
      const k = this.keys;
      return this.touch.jump || (k && (k.UP.isDown || k.W.isDown || k.SPACE.isDown || k.Z.isDown));
    }

    toast(msg, color) {
      const t = Kit.text(this, W / 2, H * 0.3, msg, 40, color || "#ffffff").setScrollFactor(0).setDepth(1100).setShadow(0, 4, "#2b3a66", 0, false, true).setAlpha(0);
      this.tweens.add({ targets: t, alpha: 1, y: H * 0.27, duration: 300, yoyo: true, hold: 1300, onComplete: () => t.destroy() });
    }

    // ---------------- Update ----------------
    update(time, delta) {
      if (this.timerText && this.state === "play") {
        const t = (this.time.now - this.time0) / 1000;
        this.timerText.setText(fmtT(t));
        const late = t > this.par;
        if (late !== this.lateShown) { this.lateShown = late; this.timerText.setColor(late ? "#c9cff5" : "#ffffff"); this.timerIcon.setAlpha(late ? 0.3 : 1); }
      }
      const dt = Math.min(delta, 50) / 1000;
      const cam = this.cameras.main;
      this.bgClouds.tilePositionX = cam.scrollX * 0.08 + time * 0.005;
      this.bgHills.tilePositionX = cam.scrollX * 0.3;
      this.updateEnemies(dt);
      if (this.state !== "play") return;
      this.updatePlayer(dt);
      this.checkPickups();
      this.checkHazards();
    }

    updatePlayer(dt) {
      this.readTouch();
      const p = this.player, b = p.body, k = this.keys;
      const left = this.touch.left || (k && (k.LEFT.isDown || k.A.isDown));
      const right = this.touch.right || (k && (k.RIGHT.isDown || k.D.isDown));
      const onGround = b.blocked.down || b.touching.down;
      const dir = (right ? 1 : 0) - (left ? 1 : 0);
      const accel = onGround ? ACCEL : ACCEL * 0.65;
      if (dir) {
        const target = dir * RUN;
        const vx = b.velocity.x + Math.sign(target - b.velocity.x) * accel * dt;
        p.setVelocityX(Math.abs(target - b.velocity.x) < accel * dt ? target : vx);
        p.setFlipX(dir < 0);
      } else {
        const dec = (onGround ? ACCEL * 1.2 : ACCEL * 0.4) * dt;
        p.setVelocityX(Math.abs(b.velocity.x) < dec ? 0 : b.velocity.x - Math.sign(b.velocity.x) * dec);
      }
      this.coyote = onGround ? 0.1 : this.coyote - dt;
      this.jumpBuffer -= dt;
      if (this.jumpBuffer > 0 && this.coyote > 0) {
        p.setVelocityY(-JUMP); this.coyote = 0; this.jumpBuffer = 0;
        Kit.sfx(this, "jump", { volume: 0.5 });
        this.squash(0.85, 1.15);
      }
      if (b.velocity.y < -200 && !this.jumpHeld()) p.setVelocityY(b.velocity.y * 0.86); // variable jump height
      // landing squash
      if (onGround && !this.wasOnGround && this.lastVy > 400) { this.squash(1.15, 0.85); this.dust(p.x, p.y + 34); }
      this.wasOnGround = onGround; this.lastVy = b.velocity.y;
      // animation
      const c = this.color;
      if (this.invuln > 0) { this.invuln -= dt; p.setAlpha(Math.floor(this.invuln * 12) % 2 ? 0.4 : 1); } else p.setAlpha(1);
      if (!onGround) { p.anims.stop(); p.setFrame(`character_${c}_jump`); }
      else if (Math.abs(b.velocity.x) > 20) p.anims.play(`walk-${c}`, true);
      else { p.anims.stop(); p.setFrame(`character_${c}_idle`); }
      // springs
      for (const s of this.springs) {
        if (b.velocity.y > 0 && Math.abs(p.x - s.x) < 38 && Math.abs(p.y + 34 - (s.y + 10)) < 26) {
          p.setVelocityY(-SPRING); this.coyote = 0;
          s.setFrame("spring_out"); this.time.delayedCall(250, () => s.setFrame("spring"));
          Kit.sfx(this, "jumphigh", { volume: 0.6 });
          this.squash(0.8, 1.25);
        }
      }
      // flags
      for (const f of this.flags) {
        if (Math.abs(p.x - f.x) < 40 && Math.abs(p.y - f.y) < 70) {
          if (f.kind === "check" && !f.on) {
            f.on = true; f.play("flag-green");
            this.checkpoint = { x: f.x, feetY: f.feetY };
            Kit.sfx(this, "checkpoint", { volume: 0.7 });
            Kit.floatText(this, f.x, f.y - 60, "CHECKPOINT", "#4cc26a", 26);
          } else if (f.kind === "exit") return this.finish(f);
        }
      }
      if (p.y > this.levelH + 80) this.die();
    }

    /** Put a sprite's physics feet exactly on top of the ground (never inside it). */
    placeOnGround(spr, at) {
      spr.setScale(0.8);
      const footFromCentre = (spr.body.offset.y + spr.body.sourceHeight - spr.height / 2) * spr.scaleY;
      const y = at.feetY - footFromCentre - 1;
      spr.setPosition(at.x, y);
      spr.body.reset(at.x, y);
    }

    squash(sx, sy) {
      this.tweens.killTweensOf(this.player);
      this.player.setScale(0.8 * sx, 0.8 * sy);
      this.tweens.add({ targets: this.player, scaleX: 0.8, scaleY: 0.8, duration: 160, ease: "Back.Out" });
    }

    dust(x, y) {
      for (let i = 0; i < 5; i++) {
        const d = this.add.circle(x + Phaser.Math.Between(-20, 20), y, Phaser.Math.Between(4, 8), 0xffffff, 0.8).setDepth(19);
        this.tweens.add({ targets: d, x: d.x + Phaser.Math.Between(-30, 30), y: y - 12, alpha: 0, scale: 0.4, duration: 350, onComplete: () => d.destroy() });
      }
    }

    updateEnemies(dt) {
      this.enemies.getChildren().forEach((e) => {
        if (!e.alive) return;
        const d = e.def;
        e.t += dt;
        if (d.fly === "h") { e.x = e.homeX + Math.sin(e.t * 1.2) * 150; e.y = e.homeY + Math.sin(e.t * 3) * 10; e.setFlipX(Math.cos(e.t * 1.2) > 0); e.body.reset(e.x, e.y); return; }
        if (d.fly === "v") { e.y = e.homeY + Math.sin(e.t * 1.6) * 110; e.body.reset(e.x, e.y); return; }
        const b = e.body;
        if (b.blocked.left) e.dir = 1; else if (b.blocked.right) e.dir = -1;
        // turn around at ledges
        if (b.blocked.down) {
          const aheadX = Math.floor((e.x + e.dir * 30) / TILE), footY = Math.floor((e.y + 34) / TILE);
          const ch = this.at(aheadX, footY);
          if (!(ch === "#" || ch === "=" || ch === "B" || ch === "?")) e.dir *= -1;
        }
        e.setVelocityX(e.dir * d.speed);
        e.setFlipX(e.dir > 0);
      });
    }

    touchEnemy(e) {
      if (!e.alive || this.state !== "play") return;
      const p = this.player;
      const stomping = p.body.velocity.y > 50 && p.body.bottom - e.body.top < 26;
      if (stomping && e.def.stomp) {
        e.alive = false;
        e.anims.stop(); e.setFrame(e.def.dead);
        e.body.enable = false;
        p.setVelocityY(this.jumpHeld() ? -JUMP * 0.95 : -JUMP * 0.6);
        Kit.sfx(this, "stomp", { volume: 0.7 });
        Arcade.vibrate(15);
        this.coins += 0;
        Kit.floatText(this, e.x, e.y - 40, "+100", "#ffffff", 24);
        this.tweens.add({ targets: e, scaleY: 0.4, alpha: 0, y: e.y + 10, delay: 300, duration: 300, onComplete: () => e.destroy() });
        return;
      }
      this.hurt(e.x);
    }

    hitBlock(p, b) {
      if (b.used || !(p.body.blocked.up || p.body.touching.up) || p.y < b.y + 20) return;
      b.used = true;
      b.setFrame("block_coin_active");
      this.tweens.add({ targets: b, y: b.y - 12, yoyo: true, duration: 80 });
      const c = this.add.image(b.x, b.y - 40, "tiles", "coin_gold").setDepth(6);
      this.tweens.add({ targets: c, y: b.y - 130, alpha: 0, duration: 450, ease: "Cubic.Out", onComplete: () => c.destroy() });
      this.addCoin(1);
      Kit.sfx(this, "bump", { volume: 0.5 });
    }

    addCoin(n) {
      this.coins += n;
      this.coinText.setText(String(this.coins));
      Kit.sfx(this, "coin", { volume: 0.5, detune: Phaser.Math.Between(-50, 80) });
    }

    checkPickups() {
      const p = this.player;
      for (let i = this.pickups.length - 1; i >= 0; i--) {
        const s = this.pickups[i];
        if (Math.abs(p.x - s.x) < 42 && Math.abs(p.y - s.y) < 56) {
          if (s.kind === "coin") this.addCoin(1);
          else {
            this.gems[s.gemIndex] = true;
            this.gemImgs[s.gemIndex].setAlpha(1);
            this.tweens.add({ targets: this.gemImgs[s.gemIndex], scale: { from: 1.1, to: 0.55 }, duration: 400, ease: "Back.Out" });
            Kit.sfx(this, "gem", { volume: 0.7 });
            Arcade.vibrate(20);
            Kit.floatText(this, s.x, s.y - 40, "GEM!", "#ffffff", 28);
            if (s.glow) s.glow.destroy();
          }
          this.tweens.killTweensOf(s);
          this.tweens.add({ targets: s, y: s.y - 40, alpha: 0, scale: 1.3, duration: 220, onComplete: () => s.destroy() });
          this.pickups.splice(i, 1);
        }
      }
    }

    checkHazards() {
      const b = this.player.body;
      const r = new Phaser.Geom.Rectangle(b.x + 6, b.y + 6, b.width - 12, b.height - 8);
      for (const h of this.hazards) if (Phaser.Geom.Intersects.RectangleToRectangle(r, h)) { this.hurt(this.player.x + (this.player.flipX ? 30 : -30), true); return; }
    }

    hurt(fromX, hazard) {
      if (this.invuln > 0 || this.state !== "play") return;
      this.hearts--;
      this.refreshHearts();
      Kit.sfx(this, "hurt", { volume: 0.7 });
      Arcade.vibrate(40);
      this.cameras.main.shake(150, 0.006);
      if (this.hearts <= 0) { this.die(); return; }
      this.invuln = 1.3;
      const p = this.player;
      p.setVelocity((p.x < fromX ? -1 : 1) * 320, hazard ? -760 : -480);
      p.setFrame(`character_${this.color}_hit`);
    }

    refreshHearts() { this.heartImgs.forEach((h, i) => h.setFrame(i < this.hearts ? "hud_heart" : "hud_heart_empty")); }

    die() {
      if (this.state !== "play") return;
      this.state = "dead";
      this.deaths++;
      const p = this.player;
      Kit.sfx(this, "fail", { volume: 0.6 });
      p.anims.stop(); p.setFrame(`character_${this.color}_hit`);
      p.body.enable = false;
      this.cameras.main.stopFollow();
      this.tweens.add({ targets: p, y: p.y - 120, duration: 300, ease: "Cubic.Out", onComplete: () => this.tweens.add({ targets: p, y: p.y + 700, angle: 180, duration: 700, ease: "Cubic.In" }) });
      this.time.delayedCall(1200, () => this.respawn());
    }

    respawn() {
      const p = this.player;
      this.cameras.main.fadeOut(160, 255, 255, 255);
      this.cameras.main.once("camerafadeoutcomplete", () => {
        p.setAngle(0).setVelocity(0, 0).setAlpha(1);
        p.body.enable = true;
        this.placeOnGround(p, this.checkpoint);
        this.hearts = 3; this.refreshHearts(); this.invuln = 1;
        this.cameras.main.startFollow(p, true, 0.12, 0.12, 0, 40);
        this.cameras.main.fadeIn(200, 255, 255, 255);
        this.state = "play";
      });
    }

    finish(f) {
      this.state = "done";
      const p = this.player;
      p.setVelocity(0, 0); p.body.enable = false; p.anims.stop(); p.setFrame(`character_${this.color}_front`);
      Kit.sfx(this, "clear", { volume: 0.8 });
      Arcade.vibrate([20, 40, 20]);
      for (let i = 0; i < 24; i++) {
        const c = this.add.image(f.x, f.y, "tiles", Phaser.Utils.Array.GetRandom(["star", "coin_gold", "gem_yellow"])).setScale(0.5).setDepth(30);
        this.tweens.add({ targets: c, x: f.x + Phaser.Math.Between(-260, 260), y: f.y - Phaser.Math.Between(80, 320), angle: 360, alpha: 0, duration: 900, ease: "Cubic.Out", onComplete: () => c.destroy() });
      }
      const secs = Math.round((this.time.now - this.time0) / 1000);
      const all = prog();
      const prev = all[this.index] || { gems: [false, false, false] };
      const gems = prev.gems.map((g, i) => g || this.gems[i]);
      const clock = secs <= parTime(this.index);
      all[this.index] = { done: true, gems, coins: Math.max(prev.coins || 0, this.coins), time: Math.min(prev.time || 1e9, secs), clock: !!(prev.clock || clock) };
      store.set("levels", all);
      store.set("cleared", Object.values(all).filter((d) => d.done).length);
      const got = this.gems.filter(Boolean).length;
      Arcade.trophies.report("platformer", { type: "clear", gems: got, coins: this.coins, index: this.index, clock, clocks: Object.values(all).filter((d) => d.clock).length });
      const last = this.index >= LEVELS.length - 1;
      this.time.delayedCall(900, () => {
        Kit.results(this, {
          title: last ? "You did it!" : "Level Clear!",
          stars: got,
          badge: clock && got === 3 ? "Perfect run!" : clock ? "Gold clock!" : got === 3 ? "All gems found!" : null,
          lines: [["Coins", this.coins], ["Time", `${fmtT(secs)}  (target ${fmtT(parTime(this.index))})`], ["Falls", this.deaths]],
          buttons: [
            last ? { label: "World map", color: "green", icon: "menuGrid", onClick: () => Kit.go(this, "Map") }
              : { label: "Next level", color: "green", icon: "right", sfx: "ui-confirm", onClick: () => Kit.go(this, "Level", { index: this.index + 1 }) },
            { label: "Replay", color: "blue", icon: "return", onClick: () => this.scene.restart({ index: this.index }) },
          ],
        });
      });
    }
  }

  Kit.boot({ id: "platformer", orientation: "landscape", width: W, height: H, backgroundColor: "#c3e3ff", scenes: [Preload, MapScene, Level],
    physics: { default: "arcade", arcade: { gravity: { y: GRAVITY }, debug: false } } });
})();
