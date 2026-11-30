/* Topple – slingshot physics destruction (Kenney Physics Assets). Landscape. */
(function () {
  "use strict";
  let W = 1600, H = 720;
  const store = Arcade.store("topple");
  const LEVELS = window.TOPPLE_LEVELS, GY = window.TOPPLE_GY;
  const DW = 1920, DH = 1080;                         // design space
  const rand = Phaser.Math.FloatBetween, clamp = Phaser.Math.Clamp;
  const pad3 = (n) => String(n).padStart(3, "0");

  // Frame numbers for [pristine, chipped, cracked], mapped by hand from each material's sheet.
  const STONE_LIKE = { s: [11, 14, 46], h: [12, 15, 47], H: [13, 16, 48], v: [17, 22, 49], b: [18, 23, 50], w: [19, 24, 51], V: [20, 25, 52], t: [21, 26, 53], o: [1, 7, 45] };
  const METAL_LIKE = { s: [11, 14, 49], h: [12, 15, 50], H: [13, 16, 51], v: [17, 22, 52], b: [18, 23, 53], w: [19, 24, 54], V: [20, 25, 55], t: [21, 26, 56], o: [1, 7, 45] };
  const MAT = {
    wood: { atlas: "wood", prefix: "elementWood", fr: { s: [10, 13, 45], h: [11, 14, 46], H: [12, 15, 47], v: [16, 21, 48], b: [17, 22, 49], w: [18, 23, 50], V: [19, 24, 51], t: [20, 25, 52], o: [0, 6, 44] },
      hp: 120, density: 0.0012, friction: 0.7, pts: 200, snd: "wood", brk: "woodbreak", debris: ["debris", "debrisWood_1.png", "debrisWood_2.png", "debrisWood_3.png"] },
    stone: { atlas: "stone", prefix: "elementStone", fr: STONE_LIKE, hp: 380, density: 0.0024, friction: 0.8, pts: 300, snd: "stone", brk: "stonebreak", debris: ["debris", "debrisStone_1.png", "debrisStone_2.png", "debrisStone_3.png"] },
    glass: { atlas: "glass", prefix: "elementGlass", fr: { s: [12, 15, 47], h: [13, 16, 48], H: [14, 17, 49], v: [18, 23, 50], b: [19, 24, 51], w: [20, 25, 52], V: [21, 26, 53], t: [22, 27, 54], o: [2, 8, 46] },
      hp: 40, density: 0.001, friction: 0.35, pts: 100, snd: "glass", brk: "glassbreak", debris: ["debris", "debrisGlass_1.png", "debrisGlass_2.png", "debrisGlass_3.png"] },
    metal: { atlas: "metal", prefix: "elementMetal", fr: METAL_LIKE, hp: 1100, density: 0.0032, friction: 0.6, pts: 500, snd: "metal", brk: "metalbreak", debris: ["metal", "elementMetal046.png", "elementMetal047.png", "elementMetal048.png"] },
    explosive: { atlas: "explosive", prefix: "elementExplosive", fr: METAL_LIKE, hp: 55, density: 0.0012, friction: 0.6, pts: 300, snd: "metal", brk: "boom", debris: ["explosive", "elementExplosive046.png", "elementExplosive047.png", "elementExplosive048.png"], boom: true },
  };
  const SIZE = { s: [70, 70], h: [140, 70], H: [220, 70], v: [70, 140], b: [140, 140], w: [220, 140], V: [70, 220], t: [140, 220], o: [70, 70] };
  const AMMO = {
    wood: { mat: "wood", density: 0.0022, label: "Wood ball" },
    stone: { mat: "stone", density: 0.0055, label: "Stone ball" },
    bomb: { mat: "explosive", density: 0.0024, label: "Bomb · tap to blow" },
  };
  const ALIEN_HP = { round: 30, square: 45, suit: 110 };
  const THEME = { grass: ["bg_grass", "grass", "dirt"], desert: ["bg_desert", "sand", "sand"], shroom: ["bg_shroom", "grass", "dirt"], land: ["bg_land", "snow", "dirt"], dusk: ["bg_dusk", "grass", "dirt"] };
  const VMAX = 25;          // launch speed at full pull (design px per physics step)
  const BALL = 0.8;         // ball scale (70px circle → 56px)

  const frameName = (mat, size, stage) => MAT[mat].prefix + pad3(MAT[mat].fr[size][stage]) + ".png";
  const progress = () => store.get("levels", {});

  // ------------------------------------------------------------------
  class Preload extends Phaser.Scene {
    constructor() { super("Preload"); }
    preload() {
      Kit.preloadShared(this);
      ["wood", "stone", "glass", "metal", "explosive", "aliens", "debris", "tiles"].forEach((k) => this.load.atlasXML(k, `assets/${k}.png`, `assets/${k}.xml`));
      this.load.atlasXML("exr", "assets/ex_regular.png", "assets/ex_regular.xml");
      ["grass", "desert", "shroom", "land", "dusk"].forEach((t) => this.load.image("bg_" + t, `assets/bg_${t}.png`));
      ["wood", "woodbreak", "glass", "glassbreak", "stone", "stonebreak", "metal", "metalbreak", "boom", "bigboom", "alien", "thud", "launch", "stretch", "win", "lose", "music"]
        .forEach((k) => this.load.audio(k, `assets/${k}.mp3`));
    }
    create() {
      this.anims.create({ key: "boom", frames: this.anims.generateFrameNames("exr", { prefix: "regularExplosion0", start: 0, end: 8, suffix: ".png" }), frameRate: 24, hideOnComplete: true });
      this.scene.start("Menu");
    }
  }

  // The background art has its horizon ~60% down a 1024px square: scale it to the screen height,
  // put the horizon a little above the middle and repeat it sideways.
  const SKY = 0xd2f4f8;
  function themedBackground(scene, theme) {
    const [bg] = THEME[theme];
    scene.cameras.main.setBackgroundColor(SKY);
    const ts = scene.add.tileSprite(0, 0, 10, 10, bg).setOrigin(0, 0).setDepth(-100);
    const fit = () => {
      const w = scene.scale.width, h = scene.scale.height;
      const sc = h / 880, imgH = 1024 * sc;
      const y0 = h * 0.5 - 0.6 * imgH;
      ts.setPosition(0, y0).setSize(w, imgH).setTileScale(sc, sc);
    };
    fit();
    Kit.onResize(scene, fit);
    return ts;
  }

  // ------------------------------------------------------------------
  class Menu extends Phaser.Scene {
    constructor() { super("Menu"); }
    create() {
      W = this.scale.width; H = this.scale.height;
      themedBackground(this, "grass");
      this.add.rectangle(0, 0, 4000, 4000, 0x0b0d1c, 0.25).setOrigin(0).setDepth(-50);
      const t = Kit.text(this, 0, 92, "TOPPLE", 84, "#ffffff").setStroke("#3b2a14", 14).setShadow(0, 6, "#3b2a14", 0, true, true);
      Kit.anchor(this, t, 0.5, 0); Kit.popIn(this, t);
      const prog = progress();
      const total = Object.values(prog).reduce((a, b) => a + b, 0);
      const sub = Kit.text(this, 0, 160, `Stars  ${total} / ${LEVELS.length * 3}`, 28, "#ffcf4a").setStroke("#3b2a14", 8);
      Kit.anchor(this, sub, 0.5, 0);
      const grid = this.add.container(0, 0);
      Kit.anchor(this, grid, 0.5, 0, 0.5, 60);
      const cols = 6, gx = 200, gy = 200, rows = Math.ceil(LEVELS.length / cols);
      const fitGrid = () => grid.setScale(Math.min(1, (this.scale.height - 310) / (rows * gy), (this.scale.width - 40) / (cols * gx)));
      fitGrid(); Kit.onResize(this, fitGrid);
      grid.y += 25;
      LEVELS.forEach((L, i) => {
        const x = ((i % cols) - (cols - 1) / 2) * gx, y = (Math.floor(i / cols) - (rows - 1) / 2) * gy;
        const open = i === 0 || prog[i - 1] != null;
        const cell = this.add.container(x, y);
        const panel = Kit.panel(this, 0, 0, 170, 170, { fill: open ? 0xfff3d6 : 0x9aa0b8, stroke: open ? 0x8a5a2b : 0x5a6078 });
        cell.add(panel);
        if (open) {
          cell.add(Kit.text(this, 0, -22, String(i + 1), 60, "#5a3a1a"));
          const st = prog[i] || 0;
          for (let s = 0; s < 3; s++) cell.add(this.add.image((s - 1) * 42, 46, "icon-star").setScale(0.4).setTint(s < st ? 0xffcf4a : 0xc9b79a));
          const hit = this.add.zone(0, 0, 170, 170);
          cell.add(hit);
          Kit.tappable(this, hit, cell, () => Kit.go(this, "Level", { index: i }), "ui-confirm");
        } else {
          cell.add(this.add.image(0, 0, "icon-locked").setScale(0.75).setTint(0x3b3f55));
        }
        grid.add(cell);
        Kit.popIn(this, cell, 30 * i);
      });
      const home = Kit.iconButton(this, 56, 56, "home", { size: 72, color: "grey", sfx: "ui-back", onClick: () => Arcade.home() });
      Kit.anchor(this, Kit.settingToggle(this, 0, 56, "sound", { size: 72, color: "grey" }), 1, -140);
      Kit.anchor(this, Kit.settingToggle(this, 0, 56, "music", { size: 72, color: "grey" }), 1, -56);
      const hint = Kit.text(this, 0, 0, "Pull back, aim, let go. Knock out every alien!", 26, "#ffffff").setStroke("#3b2a14", 8);
      Kit.anchor(this, hint, 0.5, 0, 1, -50);
      void home;
      Kit.music(this, "music", 0.35);
      Kit.fadeIn(this);
    }
  }

  // ------------------------------------------------------------------
  class Level extends Phaser.Scene {
    constructor() { super("Level"); }
    init(data) { this.index = data.index || 0; }

    create() {
      W = this.scale.width; H = this.scale.height;
      const L = this.L = LEVELS[this.index];
      // fit the 1920×1080 design into the screen, bottom-aligned, centred
      this.k = Math.min(W / DW, H / DH);
      this.ox = (W - DW * this.k) / 2;
      this.oy = H - DH * this.k;
      this.blocks = []; this.aliens = []; this.fx = [];
      this.score = 0; this.shotsUsed = 0; this.shotKills = 0; this.shotBlocks = 0;
      this.state = "build";
      this.ammo = L.ammo.slice();
      this.lastPath = []; this.curPath = []; this.lastChance = false;
      this.sndAt = {};
      this.nowT = this.time.now; this.graceUntil = this.nowT + 1300;   // let the structures settle before anything can break

      this.matter.world.setGravity(0, this.k);
      this.matter.world.engine.positionIterations = 10;
      this.matter.world.engine.velocityIterations = 8;
      themedBackground(this, L.theme);
      this.buildGround();
      this.buildSling();
      const builder = {
        block: (mat, size, x, bottom) => { this.addBlock(mat, size, x, bottom); return bottom - SIZE[size][1]; },
        alien: (color, kind, x, bottom) => this.addAlien(color, kind, x, bottom),
      };
      L.build(builder);
      this.totalAliens = this.aliens.length;

      this.gfx = this.add.graphics().setDepth(40);
      this.bandBack = this.add.graphics().setDepth(29);
      this.bandFront = this.add.graphics().setDepth(41);
      this.buildHud();
      this.matter.world.on("collisionstart", (ev) => this.onCollide(ev));
      this.bindInput();
      Kit.music(this, "music", 0.35);
      Kit.fadeIn(this);
      this.time.delayedCall(400, () => this.nextShot());
      this.events.once("shutdown", () => { if (this.matter.world) this.matter.world.off("collisionstart"); });
    }

    // design → screen
    X(x) { return this.ox + x * this.k; }
    Y(y) { return this.oy + y * this.k; }

    buildGround() {
      const [, top, fill] = THEME[this.L.theme];
      const k = this.k, gy = this.Y(GY), t = 70 * k;
      // two repeating strips instead of a hundred tile images: grass/sand/snow edge + earth below
      this.add.tileSprite(-W, gy, W * 3, t, "tiles", top + ".png").setOrigin(0, 0).setTileScale(k, k).setDepth(5);
      this.add.tileSprite(-W, gy + t - 1, W * 3, Math.max(t, H - gy - t + 2) + H, "tiles", fill + ".png").setOrigin(0, 0).setTileScale(k, k).setDepth(5);
      this.ground = this.matter.add.rectangle(W / 2, gy + 500, W * 4, 1000, { isStatic: true, friction: 1, label: "ground" });
    }

    buildSling() {
      const k = this.k;
      this.slingX = this.X(300); this.slingBase = this.Y(GY);
      this.pouch = { x: this.X(300), y: this.Y(GY - 200) };
      // a little catapult made from the wood pieces: post + two prongs
      const post = this.add.image(this.slingX, this.slingBase, "wood", frameName("wood", "V", 0)).setOrigin(0.5, 1).setScale(k * 0.55, k * 0.75).setDepth(30);
      const top = this.slingBase - post.displayHeight;
      this.prongL = this.add.image(this.slingX - 26 * k, top + 8 * k, "wood", frameName("wood", "v", 0)).setOrigin(0.5, 1).setScale(k * 0.42, k * 0.55).setAngle(-14).setDepth(28);
      this.prongR = this.add.image(this.slingX + 26 * k, top + 8 * k, "wood", frameName("wood", "v", 0)).setOrigin(0.5, 1).setScale(k * 0.42, k * 0.55).setAngle(14).setDepth(42);
      const pl = this.prongL.getTopCenter(), pr = this.prongR.getTopCenter();
      this.tipL = { x: pl.x, y: pl.y + 6 * k }; this.tipR = { x: pr.x, y: pr.y + 6 * k };
      this.pouch = { x: (this.tipL.x + this.tipR.x) / 2, y: this.tipL.y + 6 * k };
    }

    addBlock(mat, size, x, bottom) {
      const M = MAT[mat], [w, h] = SIZE[size], k = this.k;
      const cx = this.X(x), cy = this.Y(bottom - h / 2);
      // shapes are given in texture pixels: setScale(k) then scales sprite and body together
      const opts = { density: M.density, friction: M.friction, frictionStatic: 1.2, restitution: 0.02, frictionAir: 0.004, chamfer: { radius: 3 }, label: "block" };
      const img = size === "o"
        ? this.matter.add.image(cx, cy, M.atlas, frameName(mat, size, 0), Object.assign(opts, { shape: { type: "circle", radius: 35 } }))
        : this.matter.add.image(cx, cy, M.atlas, frameName(mat, size, 0), Object.assign(opts, { shape: { type: "rectangle", width: w, height: h } }));
      img.setScale(k).setDepth(20);
      // setScale rebuilt the body at the right size: re-apply our material settings
      img.setDensity(M.density); img.setFriction(M.friction, 0.004, 1.2); img.setBounce(0.02);
      const b = { img, mat, size, hp: M.hp, max: M.hp, stage: 0, alive: true };
      img.body.ref = b; img.body.kind = "block";
      this.blocks.push(b);
      return b;
    }

    addAlien(color, kind, x, bottom) {
      const k = this.k, s = 56;
      const frame = `alien${color[0].toUpperCase() + color.slice(1)}_${kind}.png`;
      const cx = this.X(x), cy = this.Y(bottom - s / 2);
      const opts = { density: 0.0011, friction: 0.8, restitution: 0.1, label: "alien" };
      const img = this.matter.add.image(cx, cy, "aliens", frame, Object.assign(opts, kind === "round" ? { shape: { type: "circle", radius: 34 } } : { shape: { type: "rectangle", width: 66, height: 66 }, chamfer: { radius: 8 } }));
      img.setScale(k * 0.8).setDepth(22);
      img.setFriction(0.8, 0.01, 1);
      const a = { img, hp: ALIEN_HP[kind], alive: true, kind };
      img.body.ref = a; img.body.kind = "alien";
      this.aliens.push(a);
      // idle blink-ish bob so they read as characters
      this.tweens.add({ targets: img, scaleY: img.scaleY * 0.94, yoyo: true, repeat: -1, duration: rand(500, 800), delay: rand(0, 600) });
      return a;
    }

    buildHud() {
      const hud = this.hud = this.add.container(0, 0).setDepth(1000);
      this.levelText = this.add.text(30, 40, `${this.index + 1}. ${this.L.name}`, Kit.style(30, "#ffffff", { align: "left" })).setOrigin(0, 0.5).setStroke("#3b2a14", 8);
      this.scoreText = Kit.text(this, W / 2, 44, "0", 44, "#ffffff").setStroke("#3b2a14", 10);
      Kit.anchor(this, this.scoreText, 0.5, 0);
      this.ammoBar = this.add.container(30, 100);
      this.ammoLabel = this.add.text(30, 150, "", Kit.style(20, "#ffffff", { align: "left" })).setOrigin(0, 0.5).setStroke("#3b2a14", 6);
      this.aliensText = this.add.text(0, 0, "", Kit.style(26, "#ffffff", { align: "right" })).setOrigin(1, 0.5).setStroke("#3b2a14", 8);
      Kit.anchor(this, this.aliensText, 1, -250, 0, 44);
      hud.add([this.levelText, this.scoreText, this.ammoBar, this.ammoLabel, this.aliensText]);
      this.retryBtn = Kit.iconButton(this, 0, 0, "return", { size: 72, color: "yellow", sfx: "ui-back", onClick: () => this.scene.restart({ index: this.index }) });
      Kit.anchor(this, this.retryBtn, 1, -140, 0, 52);
      this.pauseBtn = Kit.pauseControls(this, [1, -52], 52, { restart: () => this.scene.restart({ index: this.index }) });
      this.refreshHud();
    }

    refreshHud() {
      this.scoreText.setText(this.score.toLocaleString());
      const alive = this.aliens.filter((a) => a.alive).length;
      this.aliensText.setText(`Aliens ${alive}`);
      this.ammoBar.removeAll(true);
      this.ammo.forEach((t, i) => {
        const im = this.add.image(i * 58 + 24, 0, MAT[AMMO[t].mat].atlas, frameName(AMMO[t].mat, "o", 0)).setScale(i === 0 && this.state !== "flying" ? 0.62 : 0.5);
        if (i > 0 || this.state === "flying") im.setAlpha(0.75);
        this.ammoBar.add(im);
      });
      this.ammoLabel.setText(this.ammo.length && this.state !== "flying" ? AMMO[this.ammo[0]].label : "");
    }

    // ---------------- Turn flow ----------------
    nextShot() {
      if (this.state === "won" || this.state === "lost") return;
      if (!this.aliens.some((a) => a.alive)) return this.win();
      if (!this.ammo.length) {
        // out of balls: give a wobbling tower a last chance to finish the job
        if (!this.lastChance) { this.lastChance = true; this.time.delayedCall(1600, () => this.nextShot()); return; }
        return this.lose();
      }
      const type = this.ammo[0], A = AMMO[type];
      this.ball = this.add.image(this.pouch.x, this.pouch.y, MAT[A.mat].atlas, frameName(A.mat, "o", 0)).setScale(this.k * BALL).setDepth(35);
      this.ballType = type;
      this.ball.setScale(0);
      this.tweens.add({ targets: this.ball, scale: this.k * BALL, duration: 260, ease: "Back.Out" });
      this.state = "ready";
      this.drawBands();
      this.refreshHud();
    }

    bindInput() {
      this.input.on("pointerdown", (p, over) => {
        if (over.length) return;
        if (this.state === "flying" && this.ballType === "bomb" && this.proj && !this.proj.exploded) { this.detonate(this.proj); return; }
        if (this.state !== "ready" || p.y < 120) return;
        this.aim = { id: p.id, sx: p.x, sy: p.y, power: 0, ang: 0 };
        this.state = "aiming";
        Kit.sfx(this, "stretch", { volume: 0.5 });
      });
      this.input.on("pointermove", (p) => {
        if (this.state !== "aiming" || !this.aim || p.id !== this.aim.id) return;
        // pull back from wherever you touched: the launch goes the opposite way
        const dx = this.aim.sx - p.x, dy = this.aim.sy - p.y;
        const pull = Math.hypot(dx, dy), maxPull = H * 0.3;
        this.aim.power = clamp(pull / maxPull, 0, 1);
        this.aim.ang = Math.atan2(dy, dx);
        const r = 105 * this.k * this.aim.power;
        this.ball.setPosition(this.pouch.x - Math.cos(this.aim.ang) * r, this.pouch.y - Math.sin(this.aim.ang) * r);
        this.drawBands(); this.drawPreview();
      });
      const up = (p) => {
        if (this.state !== "aiming" || !this.aim || p.id !== this.aim.id) return;
        const a = this.aim; this.aim = null;
        if (a.power < 0.12) { this.cancelAim(); return; }
        this.launch(a.ang, a.power);
      };
      this.input.on("pointerup", up);
      this.input.on("pointerupoutside", up);
      const cancel = () => { if (this.state === "aiming") { this.aim = null; this.cancelAim(); } };
      this.events.on("pause", cancel);
      this.events.once("shutdown", () => this.events.off("pause", cancel));
    }

    cancelAim() {
      this.state = "ready";
      this.tweens.add({ targets: this.ball, x: this.pouch.x, y: this.pouch.y, duration: 160, ease: "Back.Out", onUpdate: () => this.drawBands() });
      this.gfx.clear();
      this.drawPath();
    }

    drawBands() {
      const bb = this.bandBack.clear(), bf = this.bandFront.clear();
      const bx = this.ball && (this.state === "ready" || this.state === "aiming") ? this.ball : this.pouch;
      const w = 9 * this.k;
      bb.lineStyle(w, 0x5a3215, 1).lineBetween(this.tipL.x, this.tipL.y, bx.x, bx.y);
      bf.lineStyle(w, 0x6e3d1a, 1).lineBetween(this.tipR.x, this.tipR.y, bx.x, bx.y);
    }

    launchVel(ang, power) {
      const v = VMAX * power * this.k;
      return { x: Math.cos(ang) * v, y: Math.sin(ang) * v };
    }

    drawPreview() {
      const g = this.gfx.clear();
      this.drawPath();
      if (!this.aim || this.aim.power < 0.12) return;
      const v = this.launchVel(this.aim.ang, this.aim.power);
      const grav = this.k * 0.001 * (1000 / 60) * (1000 / 60);
      let x = this.ball.x, y = this.ball.y, vx = v.x, vy = v.y;
      for (let i = 1; i <= 78; i++) {
        vy += grav; x += vx; y += vy;
        if (y > this.Y(GY) || x > W) break;
        if (i % 3 === 0) g.fillStyle(0xffffff, 0.92 - i / 125).fillCircle(x, y, Math.max(2.5, (7 - i / 16) * this.k * 1.3));
      }
    }

    drawPath() {
      // faint dots of the previous shot, to help adjust
      const g = this.gfx;
      this.lastPath.forEach((p, i) => { if (i % 2 === 0) g.fillStyle(0xffffff, 0.35).fillCircle(p.x, p.y, 3 * this.k * 1.5); });
    }

    launch(ang, power) {
      const type = this.ballType, A = AMMO[type], M = MAT[A.mat];
      const x = this.ball.x, y = this.ball.y;
      this.ball.destroy(); this.ball = null;
      const img = this.matter.add.image(x, y, M.atlas, frameName(A.mat, "o", 0),
        { shape: { type: "circle", radius: 35 }, density: A.density, friction: 0.5, restitution: 0.25, frictionAir: 0.001, label: "proj" });
      img.setScale(this.k * BALL).setDepth(36);
      img.setDensity(A.density); img.setBounce(0.25);
      const v = this.launchVel(ang, power);
      img.setVelocity(v.x, v.y);
      img.setAngularVelocity(0.08 * Math.sign(v.x));
      const pr = { img, type, power: type === "stone" ? 2 : 1, hitAt: 0, exploded: false, t0: this.nowT, still: 0 };
      img.body.ref = pr; img.body.kind = "proj";
      this.proj = pr;
      this.ammo.shift();
      this.shotsUsed++;
      this.shotKills = 0; this.shotBlocks = 0;
      this.state = "flying";
      this.curPath = [];
      this.gfx.clear();
      this.drawBands();
      this.tweens.add({ targets: [this.prongL, this.prongR], angle: "*=0.6", yoyo: true, duration: 90 });
      Kit.sfx(this, "launch", { volume: 0.7 });
      Arcade.vibrate(15);
      this.refreshHud();
    }

    // ---------------- Damage ----------------
    onCollide(ev) {
      if (this.nowT < this.graceUntil) return;
      for (const pair of ev.pairs) {
        const A = pair.bodyA.parent, B = pair.bodyB.parent;
        const rel = Math.hypot(A.velocity.x - B.velocity.x, A.velocity.y - B.velocity.y) / this.k;
        if (A.kind === "proj" || B.kind === "proj") {
          const pr = (A.kind === "proj" ? A : B).ref;
          if (pr && !pr.hitAt) pr.hitAt = this.nowT;
        }
        if (rel < 1.6) continue;
        const e = (rel - 1.6) * (rel - 1.6) * 4;
        this.hit(A, B, e);
        this.hit(B, A, e);
      }
    }

    hit(body, other, e) {
      const r = body.ref; if (!r || !r.alive) return;
      const otherMass = other.isStatic ? body.mass : other.mass;
      let ratio = clamp(otherMass / body.mass, 0.3, 3);
      if (other.kind === "proj" && other.ref) ratio *= other.ref.power;
      const dmg = e * ratio;
      if (body.kind === "block") this.damageBlock(r, dmg);
      else if (body.kind === "alien") this.damageAlien(r, dmg);
    }

    damageBlock(b, dmg) {
      if (!b.alive || dmg < 4) return;
      b.hp -= dmg;
      const M = MAT[b.mat];
      if (b.hp <= 0) { this.destroyBlock(b); return; }
      const stage = b.hp < b.max * 0.34 ? 2 : b.hp < b.max * 0.67 ? 1 : 0;
      if (stage !== b.stage) { b.stage = stage; b.img.setFrame(frameName(b.mat, b.size, stage)); }
      this.sfxOnce(M.snd, { volume: clamp(dmg / 200, 0.25, 0.8) });
    }

    destroyBlock(b) {
      if (!b.alive) return;
      b.alive = false;
      const M = MAT[b.mat], x = b.img.x, y = b.img.y;
      this.addScore(M.pts, x, y);
      this.shotBlocks++;
      this.sfxOnce(M.brk, { volume: 0.7 });
      this.debris(M, x, y, b.img.displayWidth);
      this.removeLater(b.img);
      if (M.boom) this.explode(x, y, 1);
    }

    damageAlien(a, dmg) {
      if (!a.alive || dmg < 3) return;
      a.hp -= dmg;
      if (a.hp <= 0) this.killAlien(a);
      else { a.img.setTint(0xffb0b0); this.time.delayedCall(120, () => a.img && a.img.scene && a.img.clearTint()); }
    }

    killAlien(a) {
      if (!a.alive) return;
      a.alive = false;
      const x = a.img.x, y = a.img.y;
      this.addScore(1000, x, y - 30 * this.k, "#ffcf4a");
      this.shotKills++;
      Kit.sfx(this, "alien", { volume: 0.8 });
      Arcade.vibrate(25);
      for (let i = 0; i < 8; i++) {
        const p = this.add.image(x, y, "icon-star").setScale(0.25 * this.k * 1.4).setTint(0xffffff).setDepth(60);
        const ang = (i / 8) * Math.PI * 2;
        this.tweens.add({ targets: p, x: x + Math.cos(ang) * 90 * this.k, y: y + Math.sin(ang) * 90 * this.k, alpha: 0, angle: 180, duration: 500, onComplete: () => p.destroy() });
      }
      this.tweens.killTweensOf(a.img);
      this.removeLater(a.img);
      this.refreshHud();
      if (!this.aliens.some((q) => q.alive)) this.time.delayedCall(900, () => this.maybeWin());
    }

    removeLater(img) {
      img.setVisible(false);
      if (img.body) img.setCollisionCategory(0);
      this.time.delayedCall(0, () => { if (img.scene) img.destroy(); });
    }

    debris(M, x, y, size) {
      const [atlas, ...frames] = M.debris;
      const n = clamp(Math.round(size / (30 * this.k)), 3, 8);
      for (let i = 0; i < n; i++) {
        const d = this.add.image(x + rand(-size / 3, size / 3), y + rand(-10, 10), atlas, Phaser.Utils.Array.GetRandom(frames)).setScale(this.k * rand(0.45, 0.8)).setDepth(50);
        this.tweens.add({ targets: d, x: d.x + rand(-140, 140) * this.k, y: d.y + rand(-160, 60) * this.k, angle: rand(-360, 360), alpha: 0, duration: rand(500, 900), ease: "Cubic.Out", onComplete: () => d.destroy() });
      }
    }

    explode(x, y, scale) {
      const k = this.k, R = 240 * k;
      const fx = this.add.sprite(x, y, "exr", "regularExplosion00.png").setScale(k * 1.9 * scale).setDepth(70).play("boom");
      fx.once("animationcomplete", () => fx.destroy());
      Kit.sfx(this, "bigboom", { volume: 0.8 });
      this.cameras.main.shake(260, 0.012);
      Arcade.vibrate([40, 30, 60]);
      const bodies = this.matter.world.localWorld.bodies.slice();
      {
        for (const body of bodies) {
          if (body.isStatic || !body.gameObject || !body.gameObject.scene) continue;
          const dx = body.position.x - x, dy = body.position.y - y, d = Math.hypot(dx, dy);
          if (d > R) continue;
          const f = 1 - d / R;
          const push = (16 * f * k) / Math.sqrt(Math.max(0.3, body.mass / 0.8));
          const nx = dx / (d || 1), ny = dy / (d || 1) - 0.35;
          this.matter.body.setVelocity(body, { x: body.velocity.x + nx * push, y: body.velocity.y + ny * push });
          Phaser.Physics.Matter.Matter.Sleeping.set(body, false);
          const r = body.ref;
          if (!r || !r.alive) continue;
          if (body.kind === "block") this.damageBlock(r, 900 * f + 60);
          else if (body.kind === "alien" && d < R * 0.85) this.killAlien(r);
        }
      }
    }

    detonate(pr) {
      if (pr.exploded || !pr.img.scene) return;
      pr.exploded = true;
      const x = pr.img.x, y = pr.img.y;
      pr.img.destroy();
      this.explode(x, y, 1.2);
    }

    addScore(n, x, y, color) {
      this.score += n;
      this.scoreText.setText(this.score.toLocaleString());
      Kit.floatText(this, x, y, "+" + n, color || "#ffffff", 26);
    }

    sfxOnce(key, cfg) {
      const now = this.time.now;
      if (this.sndAt[key] && now - this.sndAt[key] < 70) return;
      this.sndAt[key] = now;
      Kit.sfx(this, key, cfg);
    }

    // ---------------- Update ----------------
    update(time) {
      this.nowT = time;
      // clean up anything that left the screen
      const out = (o) => o.y > H + 200 || o.x < -300 || o.x > W + 300;
      this.blocks.forEach((b) => { if (b.alive && out(b.img)) { b.alive = false; this.addScore(MAT[b.mat].pts, clamp(b.img.x, 40, W - 40), H - 60); this.removeLater(b.img); } });
      this.aliens.forEach((a) => { if (a.alive && out(a.img)) { a.img.setPosition(clamp(a.img.x, 40, W - 40), H - 60); this.killAlien(a); } });

      if (this.state !== "flying" || !this.proj) return;
      const pr = this.proj, img = pr.img;
      if (img.scene) {
        if (this.curPath.length < 200 && (this.curPath.length === 0 || Phaser.Math.Distance.Between(img.x, img.y, this.curPath[this.curPath.length - 1].x, this.curPath[this.curPath.length - 1].y) > 14 * this.k)) {
          if (!pr.hitAt) this.curPath.push({ x: img.x, y: img.y });
        }
        // bombs go off shortly after their first impact
        if (pr.type === "bomb" && pr.hitAt && !pr.exploded && time - pr.hitAt > 280) this.detonate(pr);
      }
      const gone = !img.scene || out(img);
      const sp = img.scene ? Math.hypot(img.body.velocity.x, img.body.velocity.y) / this.k : 0;
      if (!gone && sp < 0.35) pr.still += 1; else pr.still = 0;
      const tooLong = time - pr.t0 > 9000;
      if (gone || pr.still > 50 || tooLong) this.endShot();
    }

    endShot() {
      if (this.state !== "flying") return;
      const pr = this.proj; this.proj = null;
      if (pr && pr.img.scene) { const im = pr.img; this.tweens.add({ targets: im, alpha: 0, duration: 400, onComplete: () => im.destroy() }); }
      this.lastPath = this.curPath;
      this.state = "settling";
      this.reportShot();
      // give the structure a moment to finish falling before the next ball
      this.time.delayedCall(1100, () => { if (this.state === "settling") { this.state = "next"; this.nextShot(); } });
    }

    reportShot() {
      Arcade.trophies.report("topple", { type: "shot", blocks: this.shotBlocks, kills: this.shotKills });
    }

    maybeWin() {
      if (this.state === "won" || this.state === "lost") return;
      if (this.aliens.some((a) => a.alive)) return;
      this.win();
    }

    win() {
      if (this.state === "won") return;
      if (this.proj) { this.reportShot(); }
      this.state = "won";
      if (this.ball) { this.ball.destroy(); this.ball = null; this.drawBands(); }
      const left = this.ammo.length;
      const bonus = left * 2000;
      this.score += bonus;
      const stars = left >= 2 ? 3 : left === 1 ? 2 : 1;
      const prog = progress();
      const prev = prog[this.index] || 0;
      prog[this.index] = Math.max(prev, stars);
      store.set("levels", prog);
      store.set("cleared", Object.keys(prog).length);
      const bestKey = "best" + this.index;
      const newBest = store.best(bestKey, this.score);
      Arcade.trophies.report("topple", { type: "win", stars, shots: this.shotsUsed, levels: LEVELS.length, index: this.index });
      if (this.pauseBtn) this.pauseBtn.setVisible(false);
      this.retryBtn.setVisible(false);
      Kit.stopMusic();
      Kit.sfx(this, "win", { volume: 0.8 });
      Arcade.vibrate([20, 40, 20]);
      const last = this.index >= LEVELS.length - 1;
      this.time.delayedCall(400, () => Kit.results(this, {
        title: "Toppled!",
        stars,
        badge: newBest && prev ? "New high score!" : null,
        lines: [["Score", this.score.toLocaleString()], ["Balls left", `${left}  (+${bonus.toLocaleString()})`]],
        buttons: [
          ...(last ? [] : [{ label: "Next level", color: "green", icon: "right", sfx: "ui-confirm", onClick: () => { Kit.music(this, "music", 0.35); this.scene.restart({ index: this.index + 1 }); } }]),
          { label: "Replay", color: "yellow", icon: "return", onClick: () => { Kit.music(this, "music", 0.35); this.scene.restart({ index: this.index }); } },
          { label: "Levels", color: "blue", icon: "menuGrid", onClick: () => { Kit.music(this, "music", 0.35); Kit.go(this, "Menu"); } },
        ],
      }));
    }

    lose() {
      if (this.state === "lost" || this.state === "won") return;
      this.state = "lost";
      if (this.pauseBtn) this.pauseBtn.setVisible(false);
      this.retryBtn.setVisible(false);
      Kit.stopMusic();
      Kit.sfx(this, "lose", { volume: 0.8 });
      const left = this.aliens.filter((a) => a.alive).length;
      Kit.results(this, {
        title: "Out of balls",
        lines: [["Aliens left", left], ["Score", this.score.toLocaleString()]],
        buttons: [
          { label: "Try again", color: "green", icon: "return", sfx: "ui-confirm", onClick: () => { Kit.music(this, "music", 0.35); this.scene.restart({ index: this.index }); } },
          { label: "Levels", color: "blue", icon: "menuGrid", onClick: () => { Kit.music(this, "music", 0.35); Kit.go(this, "Menu"); } },
        ],
      });
    }
  }

  // expose a small hook for automated play-testing
  window.__topple = { LEVELS, AMMO, VMAX };

  Kit.boot({
    id: "topple", orientation: "landscape", width: W, height: H, backgroundColor: "#cfe9ff",
    physics: { default: "matter", matter: { gravity: { y: 1 }, enableSleeping: true, runner: { isFixed: true, fps: 60 }, debug: false } },
    scenes: [Preload, Menu, Level],
  });
})();
