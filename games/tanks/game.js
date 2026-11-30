/* Tank Clash – top-down arena tank battles for Kenney Arcade */
(function () {
  "use strict";
  let W = 1280, H = 720;
  const store = Arcade.store("tanks");
  const T = (n) => n + ".png";
  const SC = 0.62;                 // retina art -> world scale
  const TILE = 128 * 0.5;
  const rand = Phaser.Math.FloatBetween, pick = Phaser.Utils.Array.GetRandom;
  const wrap = Phaser.Math.Angle.Wrap;

  const TYPES = {
    green: { body: "tankBody_green", barrel: "tankGreen_barrel1", bullet: "bulletGreen1", hp: 3, speed: 95, fire: 1.9, bspeed: 430, dmg: 1, pts: 100, scale: SC },
    sand: { body: "tankBody_sand", barrel: "tankSand_barrel2", bullet: "bulletSand1", hp: 2, speed: 160, fire: 2.3, bspeed: 460, dmg: 1, pts: 150, scale: SC },
    red: { body: "tankBody_red", barrel: "tankRed_barrel3", bullet: "bulletRed2", hp: 4, speed: 85, fire: 1.0, bspeed: 520, dmg: 1, pts: 200, scale: SC },
    dark: { body: "tankBody_dark", barrel: "tankDark_barrel1", bullet: "bulletDark2", hp: 8, speed: 65, fire: 1.6, bspeed: 420, dmg: 2, pts: 300, scale: SC * 1.05 },
    bigRed: { body: "tankBody_bigRed", barrel: "tankRed_barrel1", bullet: "bulletRed3", hp: 36, speed: 70, fire: 0.75, bspeed: 520, dmg: 2, pts: 2000, scale: SC * 1.1, boss: true },
    huge: { body: "tankBody_huge", barrel: "tankDark_barrel3", bullet: "bulletDark3", hp: 60, speed: 55, fire: 0.6, bspeed: 480, dmg: 2, pts: 4000, scale: SC * 1.05, boss: true, twin: true },
  };
  const PICKUPS = {
    repair: { icon: "wrench", color: 0x4cc26a, label: "REPAIR" },
    rapid: { icon: "fastForward", color: 0xffcf4a, label: "RAPID FIRE" },
    spread: { icon: "share1", color: 0x3c8ce7, label: "TRIPLE SHOT" },
    shield: { icon: "power", color: 0x9b6bff, label: "SHIELD" },
  };

  // ------------------------------------------------------------------
  // Upgrades offered between waves: [id, name, description, max stacks]
  const UPGRADES = [
    ["armor", "Armor Plating", "+3 max health, heal 3", 5],
    ["reload", "Quick Loader", "Fire 15% faster", 4],
    ["shells", "Heavy Shells", "+1 shell damage", 3],
    ["treads", "Turbo Treads", "Drive 12% faster", 3],
    ["velocity", "Rail Barrel", "Shells fly 25% faster", 2],
    ["twin", "Twin Cannon", "Fire two shells side by side", 1],
    ["repair", "Field Repair Kit", "Slowly regain health", 2],
  ];

  class Preload extends Phaser.Scene {
    constructor() { super("Preload"); }
    preload() {
      Kit.preloadShared(this);
      this.load.atlasXML("tk", "assets/tanks.png", "assets/tanks.xml");
      this.load.image("i-share1", `${Arcade.root}shared/ui/i_share1.png`);
      ["fire", "efire", "boom", "bigboom", "hit", "wood", "ping", "pickup", "shield", "wave", "alarm", "gameover", "record", "music"].forEach((k) => this.load.audio(k, `assets/${k}.mp3`));
    }
    create() {
      this.anims.create({ key: "boom", frames: [1, 2, 3, 4, 5].map((i) => ({ key: "tk", frame: T("explosion" + i) })), frameRate: 18, hideOnComplete: true });
      this.anims.create({ key: "smoke", frames: [1, 2, 3, 4, 5].map((i) => ({ key: "tk", frame: T("explosionSmoke" + i) })), frameRate: 14, hideOnComplete: true });
      this.scene.start("Battle");
    }
  }

  // ------------------------------------------------------------------
  class Battle extends Phaser.Scene {
    constructor() { super("Battle"); }
    init(data) { this.skipTitle = !!(data && data.skipTitle); }

    create() {
      W = this.scale.width; H = this.scale.height;
      this.state = "title";
      this.shieldRing = null; this.titleUI = null; this.pauseBtn = null; this.toSpawn = null;
      this.best = store.get("best", 0);
      this.enemies = []; this.pickups = []; this.obstacles = []; this.up = {}; this.upUI = null;
      this.theme = "Grass";
      this.physics.world.setBounds(0, 0, W, H);

      this.ground = this.add.tileSprite(0, 0, W, H, "tk", T("tileGrass1")).setOrigin(0).setTileScale(0.5);
      this.decor = this.add.layer();
      this.tracks = this.add.layer();
      this.layerObs = this.add.layer();
      this.layerTank = this.add.layer();
      this.layerFx = this.add.layer();
      this.layerTop = this.add.layer();

      this.obsGroup = this.physics.add.staticGroup();
      this.tankGroup = this.physics.add.group();
      this.pBullets = this.physics.add.group();
      this.eBullets = this.physics.add.group();

      this.buildArena();

      // player
      this.player = this.makeTank("blue", W * 0.5, H * 0.62, { body: "tankBody_blue", barrel: "tankBlue_barrel1", bullet: "bulletBlue1", hp: 10, speed: 210, scale: SC });
      this.player.isPlayer = true;
      this.player.heading = -Math.PI / 2; this.player.aim = -Math.PI / 2;

      this.physics.add.collider(this.tankGroup, this.obsGroup);
      this.physics.add.collider(this.tankGroup, this.tankGroup);
      this.physics.add.collider(this.pBullets, this.obsGroup, (b, o) => this.bulletHitsObstacle(b, o));
      this.physics.add.collider(this.eBullets, this.obsGroup, (b, o) => this.bulletHitsObstacle(b, o));
      this.physics.add.overlap(this.pBullets, this.tankGroup, (b, t) => this.bulletHitsTank(b, t));
      this.physics.add.overlap(this.eBullets, this.tankGroup, (b, t) => this.bulletHitsTank(b, t));

      // controls
      this.moveStick = Kit.stick(this, { side: "left", radius: 80, enabled: () => this.state === "play" });
      this.aimStick = Kit.stick(this, { side: "right", radius: 80, tint: 0xffd38a, enabled: () => this.state === "play" });
      this.keys = this.input.keyboard ? this.input.keyboard.addKeys("W,A,S,D,UP,DOWN,LEFT,RIGHT,SPACE") : null;
      this.mouseFire = false;
      this.input.on("pointerdown", (p, over) => { if (!Arcade.isTouch && !over.length && p.leftButtonDown()) this.mouseFire = true; });
      this.input.on("pointerup", () => { this.mouseFire = false; });

      Kit.onResize(this, (w, h) => { W = w; H = h; this.ground.setSize(w, h); this.physics.world.setBounds(0, 0, w, h); });
      Kit.music(this, "music", 0.35);
      Kit.fadeIn(this);
      if (this.skipTitle) this.startGame(); else this.buildTitle();
    }

    // ---------------- Arena ----------------
    buildArena(themeIdx) {
      this.obstacles.forEach((o) => o.destroy());
      this.obstacles = [];
      this.decor.removeAll(true);
      this.layerTop.removeAll(true);
      const sand = themeIdx % 2 === 1;
      const base = sand ? "tileSand1" : "tileGrass1";
      const pre = sand ? "tileSand" : "tileGrass";
      this.ground.setFrame(T(base));
      // a crossroad through the middle
      const cols = Math.ceil(W / TILE) + 1, rows = Math.ceil(H / TILE) + 1;
      const rc = Math.floor(cols / 2), rr = Math.floor(rows / 2);
      const ox = W / 2 - (rc + 0.5) * TILE, oy = H / 2 - (rr + 0.5) * TILE;
      for (let c = 0; c < cols; c++) this.decor.add(this.add.image(ox + c * TILE + TILE / 2, oy + rr * TILE + TILE / 2, "tk", T(c === rc ? pre + "_roadCrossing" : pre + "_roadEast")).setScale(0.505));
      for (let r = 0; r < rows; r++) if (r !== rr) this.decor.add(this.add.image(ox + rc * TILE + TILE / 2, oy + r * TILE + TILE / 2, "tk", T(pre + "_roadNorth")).setScale(0.505));
      // scatter grass variation
      for (let i = 0; i < 10; i++) {
        const x = rand(0, W), y = rand(0, H);
        if (Math.abs(x - W / 2) < TILE || Math.abs(y - H / 2) < TILE) continue;
        this.decor.add(this.add.image(x, y, "tk", T(sand ? "tileSand2" : "tileGrass2")).setScale(0.5).setAlpha(0.6));
      }
      // obstacles: mirrored pairs so both halves feel fair
      const kinds = ["sandbagBrown", "sandbagBeige", "crateWood", "crateMetal", "barrelRed_top", "barricadeMetal", "barrelGreen_top", "crateWood"];
      const spots = [];
      const free = (x, y) => spots.every(([a, b]) => Math.hypot(a - x, b - y) > 110) && Math.hypot(x - W / 2, y - H * 0.62) > 170 &&
        Math.abs(x - W / 2) > 50 && Math.abs(y - H / 2) > 50;
      let tries = 0;
      while (spots.length < 14 && tries++ < 400) {
        const x = rand(110, W / 2 - 60), y = rand(90, H - 90);
        if (!free(x, y) || !free(W - x, y)) continue;
        spots.push([x, y], [W - x, y]);
        const k = pick(kinds);
        this.addObstacle(k, x, y); this.addObstacle(k, W - x, y);
      }
      // trees overhang the action (decor only)
      for (let i = 0; i < 6; i++) {
        const corner = [[rand(0, 140), rand(0, 140)], [W - rand(0, 140), rand(0, 140)], [rand(0, 140), H - rand(0, 140)], [W - rand(0, 140), H - rand(0, 140)]][i % 4];
        this.layerTop.add(this.add.image(corner[0], corner[1], "tk", T(sand ? "treeBrown_large" : "treeGreen_large")).setScale(rand(0.55, 0.8)).setAngle(rand(0, 360)).setAlpha(0.95));
      }
    }

    addObstacle(kind, x, y) {
      const o = this.obsGroup.create(x, y, "tk", T(kind));
      o.setScale(kind.startsWith("sandbag") || kind.startsWith("barricade") ? 0.75 : 0.85);
      if (kind.startsWith("sandbag")) o.setAngle(pick([0, 90]));
      o.refreshBody();
      o.kind = kind;
      o.hp = kind === "crateWood" ? 3 : kind.startsWith("barrel") ? 2 : kind.startsWith("sandbag") ? 6 : Infinity;
      if (kind.startsWith("barrel")) o.body.setCircle(o.width * 0.42, o.width * 0.08, o.height * 0.08);
      this.layerObs.add(o);
      this.obstacles.push(o);
      return o;
    }

    // ---------------- Tanks ----------------
    makeTank(type, x, y, def) {
      def = def || TYPES[type];
      const body = this.physics.add.sprite(x, y, "tk", T(def.body)).setScale(def.scale);
      this.tankGroup.add(body); // add first: groups apply their defaults on add
      body.body.setCircle(body.width * 0.42, body.width * 0.08, body.height * 0.5 - body.width * 0.42);
      body.setCollideWorldBounds(true).setMaxVelocity(400);
      body.body.pushable = !def.boss;
      this.layerTank.add(body);
      const barrel = this.add.image(x, y, "tk", T(def.barrel)).setOrigin(0.5, 0.22).setScale(def.scale);
      this.layerTank.add(barrel);
      let barrel2 = null;
      if (def.twin) { barrel2 = this.add.image(x, y, "tk", T(def.barrel)).setOrigin(0.5, 0.22).setScale(def.scale); this.layerTank.add(barrel2); }
      Object.assign(body, { def, type, barrel, barrel2, hp: def.hp, maxHp: def.hp, heading: Math.PI / 2, aim: Math.PI / 2, fireT: rand(0.6, 1.6), trackT: 0, kick: 0 });
      return body;
    }

    syncTank(t, dt) {
      t.rotation = t.heading - Math.PI / 2;
      const kick = t.kick > 0 ? (t.kick -= dt * 6, Math.max(0, t.kick)) : 0;
      const bx = t.x - Math.cos(t.aim) * kick * 8, by = t.y - Math.sin(t.aim) * kick * 8;
      if (t.barrel2) {
        const px = Math.cos(t.aim + Math.PI / 2) * 14, py = Math.sin(t.aim + Math.PI / 2) * 14;
        t.barrel.setPosition(bx + px, by + py).setRotation(t.aim - Math.PI / 2);
        t.barrel2.setPosition(bx - px, by - py).setRotation(t.aim - Math.PI / 2);
      } else t.barrel.setPosition(bx, by).setRotation(t.aim - Math.PI / 2);
      // track marks
      const v = t.body.velocity.length();
      if (v > 20) {
        t.trackT -= v * dt;
        if (t.trackT <= 0) {
          t.trackT = 30;
          const m = this.add.image(t.x, t.y, "tk", T("tracksSmall")).setScale(t.def.scale * 0.95).setRotation(t.heading - Math.PI / 2).setAlpha(0.22);
          this.tracks.add(m);
          this.tweens.add({ targets: m, alpha: 0, duration: 2600, onComplete: () => m.destroy() });
        }
      }
    }

    fire(t, angle, speedOverride) {
      const d = t.def;
      let shots = t.isPlayer && this.spreadT > 0 ? [-0.18, 0, 0.18] : [0];
      const twin = t.isPlayer && this.up && this.up.twin;
      const barrels = t.barrel2 ? [t.barrel, t.barrel2] : [t.barrel];
      for (const br of barrels) for (const off of shots) {
        for (const side of twin ? [-1, 1] : [0]) {
        const a = angle + off;
        const len = 40 * d.scale / SC;
        const x = br.x + Math.cos(angle) * len + Math.cos(angle + Math.PI / 2) * side * 9, y = br.y + Math.sin(angle) * len + Math.sin(angle + Math.PI / 2) * side * 9;
        const grp = t.isPlayer ? this.pBullets : this.eBullets;
        const b = grp.create(x, y, "tk", T(d.bullet)).setScale(0.8).setRotation(a + Math.PI / 2);
        b.body.setSize(b.width * 0.6, b.width * 0.6);
        const sp = (speedOverride || d.bspeed || 700) * (t.isPlayer ? 1 + 0.25 * (this.up.velocity || 0) : 1);
        b.setVelocity(Math.cos(a) * sp, Math.sin(a) * sp);
        b.dmg = (d.dmg || 1) + (t.isPlayer ? this.up.shells || 0 : 0); b.owner = t;
        b.life = 1.6;
        this.layerFx.add(b);
        }
      }
      const fl = this.add.image(t.barrel.x + Math.cos(angle) * 44 * d.scale / SC, t.barrel.y + Math.sin(angle) * 44 * d.scale / SC, "tk", T("shotOrange")).setRotation(angle - Math.PI / 2).setScale(0.7);
      this.layerFx.add(fl);
      this.tweens.add({ targets: fl, alpha: 0, scale: 0.9, duration: 90, onComplete: () => fl.destroy() });
      t.kick = 1;
      Kit.sfx(this, t.isPlayer ? "fire" : "efire", { volume: t.isPlayer ? 0.35 : 0.25, detune: rand(-80, 80) });
    }

    // ---------------- Title ----------------
    buildTitle() {
      const ui = this.titleUI = this.add.container(0, 0).setDepth(100);
      const dim = this.add.rectangle(0, 0, W, H, 0x0b0d1c, 0.45).setOrigin(0);
      Kit.onResize(this, (w, h) => { if (dim.scene) dim.setSize(w, h); });
      ui.add(dim);
      const C = Kit.anchor(this, this.add.container(W / 2, 0), 0.5, 0);
      ui.add(C);
      const t1 = Kit.text(this, 0, 150, "TANK CLASH", 84, "#ffffff").setShadow(0, 8, "#2b3a1a", 0, false, true);
      C.add(t1); Kit.popIn(this, t1);
      C.add(Kit.text(this, 0, 225, "Hold the crossroads against endless waves", 24, "#e8f5d0"));
      const btn = Kit.button(this, 0, 0, { label: "Battle", color: "green", icon: "right", w: 340, h: 100, size: 38, sfx: "ui-confirm", onClick: () => this.startGame() });
      Kit.anchor(this, btn, 0.5, 0, 1, -170);
      this.player.setPosition(W / 2, H / 2);
      ui.add(btn);
      const howto = Arcade.isTouch ? "Left thumb: drive   ·   Right thumb: aim & fire" : "WASD to drive   ·   Mouse to aim, click to fire";
      ui.add(Kit.anchor(this, Kit.text(this, 0, 0, howto, 24, "#e8f5d0"), 0.5, 0, 1, -90));
      ui.add(Kit.anchor(this, Kit.text(this, 0, 0, this.best ? `Best  ${this.best.toLocaleString()}` : "", 26, "#ffcf4a"), 0.5, 0, 1, -50));
      ui.add(Kit.iconButton(this, 56, 56, "home", { size: 72, color: "grey", sfx: "ui-back", onClick: () => Arcade.home() }));
      ui.add(Kit.anchor(this, Kit.settingToggle(this, 0, 56, "sound", { size: 72, color: "grey" }), 1, -140));
      ui.add(Kit.anchor(this, Kit.settingToggle(this, 0, 56, "music", { size: 72, color: "grey" }), 1, -56));
    }

    startGame() {
      if (this.state === "play") return;
      if (this.titleUI) { const ui = this.titleUI; this.titleUI = null; this.tweens.add({ targets: ui, alpha: 0, duration: 250, onComplete: () => ui.destroy() }); }
      this.state = "play";
      if (!this.skipTitle) this.tweens.add({ targets: this.player, y: H * 0.62, duration: 500, ease: "Sine.InOut" });
      this.score = 0; this.wave = 0; this.kills = 0;
      this.rapidT = 0; this.spreadT = 0; this.shieldT = 0;
      this.player.hp = this.player.maxHp = 10;
      this.up = {}; this.regenT = 0;
      this.buildHud();
      this.pauseBtn = Kit.pauseControls(this, [1, -52], 52, { restart: () => this.scene.restart({ skipTitle: true }) });
      this.time.delayedCall(500, () => this.nextWave());
    }

    // ---------------- Upgrades ----------------
    offerUpgrade() {
      if (this.state !== "play" || this.player.hp <= 0) return;
      const avail = UPGRADES.filter((u) => (this.up[u[0]] || 0) < u[3]);
      if (!avail.length) return this.nextWave();
      const picks = Phaser.Utils.Array.Shuffle(avail.slice()).slice(0, 3);
      this.state = "upgrade";
      this.player.setVelocity(0, 0);
      this.moveStick.reset && this.moveStick.reset(); this.aimStick.reset && this.aimStick.reset();
      Kit.sfx(this, "pickup", { volume: 0.6, rate: 0.8 });
      const ui = this.upUI = this.add.container(0, 0).setDepth(1400);
      Kit.fixToScreen(ui);
      const dim = this.add.rectangle(W / 2, H / 2, W * 2, H * 2, 0x0b0d1c, 0.72).setInteractive();
      ui.add(dim);
      ui.add(Kit.text(this, W / 2, H * 0.17, "CHOOSE AN UPGRADE", 40, "#ffcf4a").setShadow(0, 4, "#000", 0, false, true));
      const cw = Math.min(330, (W - 120) / 3), ch = 230;
      picks.forEach((u, i) => {
        const x = W / 2 + (i - 1) * (cw + 26), y = H * 0.52;
        const card = this.add.container(x, y);
        const lv = (this.up[u[0]] || 0) + 1;
        card.add(Kit.panel(this, 0, 0, cw, ch));
        card.add(Kit.text(this, 0, -ch / 2 + 46, u[1], 26, "#ffffff"));
        card.add(this.add.text(0, 4, u[2], Kit.style(20, "#c9cff5", { align: "center", wordWrap: { width: cw - 40 } })).setOrigin(0.5));
        card.add(Kit.text(this, 0, ch / 2 - 34, u[3] > 1 ? `Level ${lv} / ${u[3]}` : "Unique", 18, "#ffcf4a"));
        const hit = this.add.rectangle(0, 0, cw, ch, 0xffffff, 0.001);
        card.add(hit);
        Kit.tappable(this, hit, card, () => this.takeUpgrade(u), "ui-confirm");
        ui.add(card);
        Kit.popIn(this, card, 80 * i);
      });
    }

    takeUpgrade(u) {
      if (this.state !== "upgrade") return;
      const id = u[0], p = this.player;
      this.up[id] = (this.up[id] || 0) + 1;
      if (id === "armor") { p.maxHp += 3; p.hp = Math.min(p.maxHp, p.hp + 3); this.refreshHp(); }
      Arcade.trophies.report("tanks", { type: "upgrade", count: Object.values(this.up).reduce((a, b) => a + b, 0), up: Object.assign({}, this.up) });
      const ui = this.upUI; this.upUI = null;
      this.tweens.add({ targets: ui, alpha: 0, duration: 200, onComplete: () => ui.destroy() });
      Kit.floatText(this, p.x, p.y - 70, u[1], "#ffcf4a", 28);
      this.state = "play";
      this.time.delayedCall(600, () => this.nextWave());
    }

    buildHud() {
      const hud = this.add.container(0, 0).setDepth(90);
      hud.add(this.add.image(36, 40, "tk", T("tankBody_blue")).setScale(0.4));
      this.hpBg = this.add.rectangle(64, 40, 220, 20, 0x0b0d1c, 0.6).setOrigin(0, 0.5).setStrokeStyle(3, 0xffffff, 0.5);
      this.hpBar = this.add.rectangle(67, 40, 214, 14, 0x4cc26a).setOrigin(0, 0.5);
      this.scoreText = Kit.text(this, W / 2, 40, "0", 40, "#ffffff").setShadow(0, 4, "#000000", 0, false, true);
      Kit.anchor(this, this.scoreText, 0.5, 0);
      this.waveText = this.add.text(0, 40, "", Kit.style(24, "#ffffff", { align: "right" })).setOrigin(1, 0.5).setShadow(0, 3, "#000000", 0, false, true);
      Kit.anchor(this, this.waveText, 1, -104);
      this.buffText = this.add.text(30, 78, "", Kit.style(20, "#ffcf4a", { align: "left" })).setOrigin(0, 0.5).setShadow(0, 3, "#000000", 0, false, true);
      hud.add([this.hpBg, this.hpBar, this.scoreText, this.waveText, this.buffText]);
      this.refreshHp();
    }

    refreshHp() {
      const r = Math.max(0, this.player.hp / this.player.maxHp);
      this.hpBar.width = 214 * r;
      this.hpBar.fillColor = r > 0.5 ? 0x4cc26a : r > 0.25 ? 0xffcf4a : 0xe5534b;
    }

    addScore(n, x, y) {
      this.score += n;
      this.scoreText.setText(this.score.toLocaleString());
      if (x !== undefined) Kit.floatText(this, x, y, "+" + n, "#ffcf4a", 26);
    }

    banner(text, sub, color) {
      const c = this.add.container(W / 2, H * 0.4).setDepth(95);
      c.add(Kit.text(this, 0, 0, text, 64, color || "#ffffff").setShadow(0, 6, "#000000", 0, false, true));
      if (sub) c.add(Kit.text(this, 0, 58, sub, 24, "#ffffff").setShadow(0, 3, "#000000", 0, false, true));
      c.setAlpha(0).setScale(0.7);
      this.tweens.add({ targets: c, alpha: 1, scale: 1, duration: 300, ease: "Back.Out", yoyo: true, hold: 1200, onComplete: () => c.destroy() });
    }

    // ---------------- Waves ----------------
    nextWave() {
      if (this.state !== "play") return;
      this.wave++;
      if (this.wave > 1 && (this.wave - 1) % 5 === 0) {
        // new battlefield every 5 waves
        this.cameras.main.flash(300, 255, 255, 255);
        this.buildArena(Math.floor((this.wave - 1) / 5));
        this.player.setPosition(W / 2, H * 0.62);
      }
      this.waveText.setText("WAVE " + this.wave);
      const boss = this.wave % 5 === 0;
      const list = [];
      if (boss) {
        list.push(this.wave % 10 === 0 ? "huge" : "bigRed", "green", "green");
        Kit.sfx(this, "alarm", { volume: 0.8 });
        this.banner("BOSS TANK", "Destroy the heavy armour!", "#e5534b");
      } else {
        const n = Math.min(2 + Math.ceil(this.wave * 0.8), 10);
        const pool = ["green", "green"];
        if (this.wave >= 2) pool.push("sand");
        if (this.wave >= 3) pool.push("red");
        if (this.wave >= 6) pool.push("dark", "red");
        for (let i = 0; i < n; i++) list.push(pick(pool));
        Kit.sfx(this, "wave", { volume: 0.6 });
        this.banner("WAVE " + this.wave, this.wave === 1 ? "Destroy every enemy tank" : null);
      }
      this.toSpawn = list;
      this.spawnT = 1.4;
    }

    spawnEnemy(type) {
      // enter from a random edge, away from the player
      let x, y, tries = 0;
      do {
        const side = Phaser.Math.Between(0, 3);
        x = side === 0 ? -40 : side === 1 ? W + 40 : rand(80, W - 80);
        y = side === 2 ? -40 : side === 3 ? H + 40 : rand(80, H - 80);
      } while (Phaser.Math.Distance.Between(x, y, this.player.x, this.player.y) < 420 && tries++ < 20);
      const e = this.makeTank(type, x, y);
      e.setCollideWorldBounds(false);
      e.entering = true;
      e.heading = Math.atan2(H / 2 - y, W / 2 - x); e.aim = e.heading;
      const hpScale = 1 + Math.max(0, this.wave - 6) * 0.1;
      e.hp = e.maxHp = Math.ceil(e.def.hp * hpScale);
      e.wander = 0; e.strafe = pick([-1, 1]);
      if (e.def.boss) {
        const bar = e.hpBar = this.add.container(0, 0).setDepth(80);
        bar.add(this.add.rectangle(0, 0, 90, 10, 0x0b0d1c, 0.7));
        bar.fill = this.add.rectangle(-44, 0, 88, 6, 0xe5534b).setOrigin(0, 0.5);
        bar.add(bar.fill);
      }
      this.enemies.push(e);
    }

    // ---------------- Update ----------------
    update(time, delta) {
      const dt = Math.min(delta, 50) / 1000;
      this.syncTank(this.player, dt);
      this.enemies.forEach((e) => { if (e.active) this.syncTank(e, dt); });
      if (this.state === "title") {
        this.player.aim += dt * 0.6;
        return;
      }
      if (this.state !== "play" && this.state !== "over") return;
      if (this.state === "play") this.updatePlayer(dt);
      this.updateEnemies(dt);
      this.updateBullets(dt);
      this.updatePickups(dt);
      if (this.state === "play") {
        if (this.toSpawn && this.toSpawn.length) {
          this.spawnT -= dt;
          if (this.spawnT <= 0) { this.spawnEnemy(this.toSpawn.shift()); this.spawnT = Math.max(0.6, 1.5 - this.wave * 0.05); }
        } else if (this.toSpawn && !this.enemies.length) {
          this.toSpawn = null;
          this.addScore(150 * this.wave, W / 2, H * 0.45);
          if (this.wave % 2 === 0 || this.wave % 5 === 0) this.time.delayedCall(1200, () => this.offerUpgrade());
          else this.time.delayedCall(1400, () => this.nextWave());
        }
      }
    }

    updatePlayer(dt) {
      const p = this.player;
      if (p.hp <= 0) { p.setVelocity(0, 0); return; }
      let mx = 0, my = 0;
      if (this.moveStick.active) { mx = this.moveStick.x; my = this.moveStick.y; }
      if (this.keys) {
        const k = this.keys;
        if (k.A.isDown || k.LEFT.isDown) mx -= 1;
        if (k.D.isDown || k.RIGHT.isDown) mx += 1;
        if (k.W.isDown || k.UP.isDown) my -= 1;
        if (k.S.isDown || k.DOWN.isDown) my += 1;
      }
      const mag = Math.min(1, Math.hypot(mx, my));
      if (mag > 0.15) {
        const want = Math.atan2(my, mx);
        p.heading = Phaser.Math.Angle.RotateTo(p.heading, want, 7 * dt);
        const sp = p.def.speed * (1 + 0.12 * (this.up.treads || 0)) * mag * (Math.cos(wrap(want - p.heading)) > 0.3 ? 1 : 0.4);
        p.setVelocity(Math.cos(want) * sp, Math.sin(want) * sp);
      } else p.setVelocity(0, 0);
      // aim
      let firing = false;
      if (this.aimStick.active && this.aimStick.mag > 0.25) { p.aim = Phaser.Math.Angle.RotateTo(p.aim, this.aimStick.angle, 14 * dt); firing = true; }
      else if (!Arcade.isTouch) {
        const ptr = this.input.activePointer;
        p.aim = Math.atan2(ptr.worldY - p.y, ptr.worldX - p.x);
        firing = this.mouseFire || (this.keys && this.keys.SPACE.isDown);
      } else if (mag > 0.15 && !this.aimStick.active) p.aim = Phaser.Math.Angle.RotateTo(p.aim, p.heading, 5 * dt);
      p.fireT -= dt;
      if (firing && p.fireT <= 0) { this.fire(p, p.aim); p.fireT = (this.rapidT > 0 ? 0.16 : 0.34) * Math.pow(0.85, this.up.reload || 0); }
      if (this.up.repair && p.hp < p.maxHp) {
        this.regenT += dt * this.up.repair;
        if (this.regenT >= 7) { this.regenT = 0; p.hp = Math.min(p.maxHp, p.hp + 1); this.refreshHp(); }
      }
      // buffs
      this.rapidT = Math.max(0, this.rapidT - dt); this.spreadT = Math.max(0, this.spreadT - dt); this.shieldT = Math.max(0, this.shieldT - dt);
      const buffs = [];
      if (this.rapidT > 0) buffs.push(`RAPID ${Math.ceil(this.rapidT)}`);
      if (this.spreadT > 0) buffs.push(`TRIPLE ${Math.ceil(this.spreadT)}`);
      if (this.shieldT > 0) buffs.push(`SHIELD ${Math.ceil(this.shieldT)}`);
      this.buffText.setText(buffs.join("   "));
      if (this.shieldT > 0) {
        if (!this.shieldRing) { this.shieldRing = this.add.circle(p.x, p.y, 46, 0x9b6bff, 0.18).setStrokeStyle(4, 0xc9b0ff, 0.9); this.layerFx.add(this.shieldRing); }
        this.shieldRing.setPosition(p.x, p.y).setAlpha(this.shieldT < 1.5 ? (Math.floor(this.shieldT * 8) % 2 ? 0.3 : 1) : 1);
      } else if (this.shieldRing) { this.shieldRing.destroy(); this.shieldRing = null; }
    }

    hasLOS(x1, y1, x2, y2) {
      const line = new Phaser.Geom.Line(x1, y1, x2, y2);
      for (const o of this.obstacles) {
        if (!o.active) continue;
        const r = o.getBounds();
        Phaser.Geom.Rectangle.Inflate(r, -6, -6);
        if (Phaser.Geom.Intersects.LineToRectangle(line, r)) return false;
      }
      return true;
    }

    updateEnemies(dt) {
      const p = this.player;
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i];
        if (!e.active) { this.enemies.splice(i, 1); continue; }
        if (e.hpBar) { e.hpBar.setPosition(e.x, e.y - 62); e.hpBar.fill.width = 88 * Math.max(0, e.hp / e.maxHp); }
        if (e.entering) {
          e.setVelocity(Math.cos(e.heading) * e.def.speed, Math.sin(e.heading) * e.def.speed);
          if (e.x > 40 && e.x < W - 40 && e.y > 40 && e.y < H - 40) { e.entering = false; e.setCollideWorldBounds(true); }
          continue;
        }
        const alive = this.state === "play" && p.hp > 0;
        const dx = p.x - e.x, dy = p.y - e.y, dist = Math.hypot(dx, dy);
        const toP = Math.atan2(dy, dx);
        const los = alive && this.hasLOS(e.x, e.y, p.x, p.y);
        let want = toP, speed = e.def.speed;
        e.wander -= dt;
        if (!alive) { want = e.heading + 0.4; speed *= 0.4; }
        else if (los && dist < 380) { want = toP + e.strafe * Math.PI / 2; speed *= 0.6; if (Math.random() < dt * 0.3) e.strafe *= -1; }
        else if (los && dist < 520) want = toP;
        if (e.wander > 0) want = e.wanderDir;
        // stuck? pick a side-step
        const blocked = e.body.blocked.none === false || (e.body.velocity.length() < speed * 0.25 && e.lastWant !== undefined);
        if (blocked && e.wander <= 0) { e.wander = rand(0.5, 1.0); e.wanderDir = want + pick([-1, 1]) * rand(1.2, 2.0); }
        e.lastWant = want;
        e.heading = Phaser.Math.Angle.RotateTo(e.heading, want, 3 * dt);
        e.setVelocity(Math.cos(e.heading) * speed, Math.sin(e.heading) * speed);
        // turret
        const lead = alive ? toP : e.aim;
        e.aim = Phaser.Math.Angle.RotateTo(e.aim, lead, (e.def.boss ? 2.2 : 2.8) * dt);
        e.fireT -= dt;
        if (alive && los && dist < 650 && Math.abs(wrap(e.aim - toP)) < 0.12 && e.fireT <= 0) {
          this.fire(e, e.aim);
          e.fireT = e.def.fire * rand(0.85, 1.25) / (1 + Math.min(0.6, this.wave * 0.03));
        }
      }
    }

    updateBullets(dt) {
      for (const grp of [this.pBullets, this.eBullets]) {
        grp.getChildren().slice().forEach((b) => {
          b.life -= dt;
          if (b.life <= 0 || b.x < -50 || b.x > W + 50 || b.y < -50 || b.y > H + 50) b.destroy();
        });
      }
    }

    bulletHitsObstacle(b, o) {
      this.puff(b.x, b.y, 0.35);
      b.destroy();
      if (o.hp === Infinity) { Kit.sfx(this, "ping", { volume: 0.3, detune: rand(-200, 200) }); return; }
      o.hp -= 1;
      Kit.sfx(this, o.kind === "crateWood" ? "wood" : "ping", { volume: 0.4 });
      this.tweens.add({ targets: o, scale: o.scale * 0.92, yoyo: true, duration: 60 });
      if (o.hp <= 0) this.destroyObstacle(o);
    }

    destroyObstacle(o) {
      const x = o.x, y = o.y, kind = o.kind;
      this.obstacles = this.obstacles.filter((q) => q !== o);
      o.destroy();
      if (kind.startsWith("barrel")) {
        this.explosion(x, y, 1.1, true);
        // splash damage
        const R = 120;
        [this.player, ...this.enemies].forEach((t) => {
          if (!t.active || t.hp <= 0) return;
          if (Phaser.Math.Distance.Between(x, y, t.x, t.y) < R) this.damageTank(t, 3);
        });
        this.obstacles.slice().forEach((q) => { if (q.hp !== Infinity && Phaser.Math.Distance.Between(x, y, q.x, q.y) < R) { q.hp = 0; this.time.delayedCall(120, () => q.active && this.destroyObstacle(q)); } });
        this.layerTop.add(this.add.image(x, y, "tk", T("oilSpill_large")).setScale(0.6).setAlpha(0.7).setDepth(-1));
      } else {
        this.puff(x, y, 0.8);
        Kit.sfx(this, "wood", { volume: 0.7, rate: 0.8 });
        if (Math.random() < 0.3) this.dropPickup(x, y);
      }
    }

    bulletHitsTank(b, t) {
      if (!b.active || b.owner === t) return;
      if (b.owner && b.owner.isPlayer === t.isPlayer) return;
      const dmg = b.dmg;
      this.puff(b.x, b.y, 0.4);
      b.destroy();
      this.damageTank(t, dmg);
    }

    damageTank(t, dmg) {
      if (t.hp <= 0) return;
      if (t.isPlayer) {
        if (this.state !== "play") return;
        if (this.shieldT > 0) { Kit.sfx(this, "shield", { volume: 0.5 }); return; }
        t.hp -= dmg;
        this.refreshHp();
        Kit.sfx(this, "hit", { volume: 0.7 });
        Arcade.vibrate(40);
        this.cameras.main.shake(160, 0.008);
        t.setTintFill(0xffffff); this.time.delayedCall(70, () => t.clearTint());
        if (t.hp <= 0) this.playerDies();
        return;
      }
      t.hp -= dmg;
      Kit.sfx(this, "ping", { volume: 0.4 });
      t.setTintFill(0xffffff); t.barrel.setTintFill(0xffffff);
      this.time.delayedCall(60, () => { if (t.active) { t.clearTint(); t.barrel.clearTint(); } });
      if (t.hp <= 0) this.killEnemy(t);
    }

    killEnemy(e) {
      this.kills++;
      this.addScore(e.def.pts, e.x, e.y - 40);
      this.explosion(e.x, e.y, e.def.boss ? 1.6 : 1, e.def.boss);
      if (e.def.boss) { this.cameras.main.shake(500, 0.014); this.banner("BOSS DOWN", "+" + e.def.pts, "#4cc26a"); ["repair", "shield", "spread"].forEach((k, i) => this.dropPickup(e.x + (i - 1) * 60, e.y, k)); }
      else if (Math.random() < 0.22) this.dropPickup(e.x, e.y);
      const wreck = this.add.image(e.x, e.y, "tk", T("oilSpill_small")).setScale(0.8).setAlpha(0.6);
      this.decor.add(wreck);
      this.tweens.add({ targets: wreck, alpha: 0, delay: 4000, duration: 1500, onComplete: () => wreck.destroy() });
      e.barrel.destroy(); if (e.barrel2) e.barrel2.destroy(); if (e.hpBar) e.hpBar.destroy();
      this.enemies = this.enemies.filter((q) => q !== e);
      e.destroy();
    }

    explosion(x, y, scale, big) {
      const ex = this.add.sprite(x, y, "tk").setScale(scale * 0.8).play("boom");
      this.layerFx.add(ex);
      ex.once("animationcomplete", () => ex.destroy());
      const sm = this.add.sprite(x + rand(-10, 10), y + rand(-10, 10), "tk").setScale(scale * 0.7).setAlpha(0.8).play("smoke");
      this.layerFx.add(sm);
      sm.once("animationcomplete", () => sm.destroy());
      Kit.sfx(this, big ? "bigboom" : "boom", { volume: big ? 0.9 : 0.6 });
      this.cameras.main.shake(big ? 260 : 120, big ? 0.012 : 0.005);
      Arcade.vibrate(big ? 60 : 20);
    }

    puff(x, y, s) {
      const sm = this.add.sprite(x, y, "tk").setScale(s).setAlpha(0.8).play("smoke");
      this.layerFx.add(sm);
      sm.once("animationcomplete", () => sm.destroy());
    }

    dropPickup(x, y, kind) {
      kind = kind || pick(["repair", "repair", "rapid", "spread", "shield"]);
      const P = PICKUPS[kind];
      const c = this.add.container(x, y);
      c.add(this.add.circle(0, 0, 24, P.color).setStrokeStyle(4, 0xffffff));
      c.add(this.add.image(0, 0, kind === "spread" ? "i-share1" : "icon-" + P.icon).setDisplaySize(28, 28));
      c.kind = kind; c.life = 10;
      this.layerFx.add(c);
      this.tweens.add({ targets: c, scale: { from: 0, to: 1 }, duration: 300, ease: "Back.Out" });
      this.tweens.add({ targets: c, y: y - 6, yoyo: true, repeat: -1, duration: 500, ease: "Sine.InOut" });
      this.pickups.push(c);
    }

    updatePickups(dt) {
      const p = this.player;
      for (let i = this.pickups.length - 1; i >= 0; i--) {
        const c = this.pickups[i];
        c.life -= dt;
        if (c.life < 3) c.setAlpha(Math.floor(c.life * 6) % 2 ? 0.4 : 1);
        if (this.state === "play" && p.hp > 0 && Phaser.Math.Distance.Between(c.x, c.y, p.x, p.y) < 52) {
          const P = PICKUPS[c.kind];
          if (c.kind === "repair") { p.hp = Math.min(p.maxHp, p.hp + 3); this.refreshHp(); }
          if (c.kind === "rapid") this.rapidT = 8;
          if (c.kind === "spread") this.spreadT = 8;
          if (c.kind === "shield") this.shieldT = 6;
          Kit.sfx(this, "pickup", { volume: 0.6 });
          Kit.floatText(this, c.x, c.y - 30, P.label, "#ffffff", 24);
          Arcade.vibrate(15);
          c.destroy(); this.pickups.splice(i, 1); continue;
        }
        if (c.life <= 0) { c.destroy(); this.pickups.splice(i, 1); }
      }
    }

    playerDies() {
      this.state = "over";
      const p = this.player;
      this.explosion(p.x, p.y, 1.5, true);
      p.setVisible(false); p.barrel.setVisible(false); p.body.enable = false;
      if (this.shieldRing) { this.shieldRing.destroy(); this.shieldRing = null; }
      if (this.pauseBtn) this.pauseBtn.setVisible(false);
      this.moveStick.reset(); this.aimStick.reset();
      this.time.delayedCall(1400, () => this.showResults());
    }

    showResults() {
      const newBest = this.score > 0 && store.best("best", this.score);
      if (newBest) this.best = this.score;
      store.best("bestWave", this.wave);
      Arcade.trophies.report("tanks", { type: "over", score: this.score, wave: this.wave, kills: this.kills });
      Kit.stopMusic();
      Kit.sfx(this, newBest ? "record" : "gameover", { volume: 0.8 });
      Kit.results(this, {
        title: "Tank Destroyed",
        badge: newBest ? "New best score!" : null,
        lines: [["Score", this.score.toLocaleString()], ["Wave reached", this.wave], ["Tanks destroyed", this.kills], ["Best", this.best.toLocaleString()]],
        buttons: [
          { label: "Redeploy", color: "green", icon: "return", sfx: "ui-confirm", onClick: () => { Kit.music(this, "music", 0.35); this.scene.restart({ skipTitle: true }); } },
          { label: "Menu", color: "blue", icon: "menuGrid", onClick: () => { Kit.music(this, "music", 0.35); this.scene.restart({ skipTitle: false }); } },
        ],
      });
    }
  }

  Kit.boot({ id: "tanks", orientation: "landscape", width: W, height: H, backgroundColor: "#5a8f3c", scenes: [Preload, Battle],
    physics: { default: "arcade", arcade: { debug: false } } });
})();
