/* Bunny Bounce – endless vertical jumper (Kenney Jumper Pack). Portrait. */
(function () {
  "use strict";
  let W = 720, H = 1280;
  const store = Arcade.store("bunny");
  const F = (n) => n + ".png";
  const rand = Phaser.Math.FloatBetween, pick = Phaser.Utils.Array.GetRandom;
  const clamp = Phaser.Math.Clamp, lerp = Phaser.Math.Linear;

  // physics (px, seconds)
  const GRAV = 2500, JUMP = 1320, SPRING = 2150, RUN = 640;   // a normal jump peaks ~350px up
  const THEMES = ["grass", "sand", "wood", "stone", "snow", "cake"];
  const THEME_EVERY = 3200;                                      // px climbed per theme
  const BUNNIES = [
    { key: "bunny1", name: "Biscuit", need: 0, perk: "The original hopper" },
    { key: "bunny2", name: "Lilac", need: 1500, perk: "Reach 1,500 to unlock" },
  ];
  const HEADSTART = 25; // carrots for a jetpack launch
  const POWER = {
    jetpack: { icon: "powerup_jetpack", time: 2.4, lift: 1650 },
    wings: { icon: "powerup_wings", time: 3.0, lift: 1150 },
    bubble: { icon: "powerup_bubble", time: 14 },
  };
  // sky colours by height (px climbed)
  const SKY = [[0, 0xaee6ff], [9000, 0x9fd3ff], [16000, 0xffc7a6], [22000, 0xb486c9], [30000, 0x2b2d5e], [42000, 0x110f2a]];

  function skyAt(h) {
    for (let i = 1; i < SKY.length; i++) {
      if (h < SKY[i][0]) {
        const [h0, c0] = SKY[i - 1], [h1, c1] = SKY[i], t = (h - h0) / (h1 - h0);
        const a = Phaser.Display.Color.IntegerToColor(c0), b = Phaser.Display.Color.IntegerToColor(c1);
        const c = Phaser.Display.Color.Interpolate.ColorWithColor(a, b, 100, t * 100);
        return Phaser.Display.Color.GetColor(c.r, c.g, c.b);
      }
    }
    return SKY[SKY.length - 1][1];
  }

  // ------------------------------------------------------------------
  class Preload extends Phaser.Scene {
    constructor() { super("Preload"); }
    preload() {
      Kit.preloadShared(this);
      this.load.atlasXML("j", "assets/jumper.png", "assets/jumper.xml");
      this.load.image("hills", "assets/hills.png");
      ["jump", "spring", "coin", "powerup", "stomp", "crumble", "fall", "hurt", "pop", "record", "gameover", "music"]
        .forEach((k) => this.load.audio(k, `assets/${k}.mp3`));
    }
    create() {
      const A = this.anims, fr = (names) => names.map((n) => ({ key: "j", frame: F(n) }));
      ["bronze", "silver", "gold"].forEach((m) => A.create({ key: "coin-" + m, frames: fr([1, 2, 3, 4].map((i) => `${m}_${i}`)), frameRate: 10, yoyo: true, repeat: -1 }));
      A.create({ key: "flyMan", frames: fr(["flyMan_fly", "flyMan_stand"]), frameRate: 10, repeat: -1 });
      A.create({ key: "wingMan", frames: fr(["wingMan1", "wingMan2", "wingMan3", "wingMan4", "wingMan5"]), frameRate: 12, yoyo: true, repeat: -1 });
      A.create({ key: "spikeMan", frames: fr(["spikeMan_walk1", "spikeMan_walk2"]), frameRate: 6, repeat: -1 });
      A.create({ key: "sun", frames: fr(["sun1", "sun2"]), frameRate: 6, repeat: -1 });
      A.create({ key: "spikeBall", frames: fr(["spikeBall1", "spikeBall_2"]), frameRate: 6, repeat: -1 });
      A.create({ key: "flame", frames: fr(["flame"]), frameRate: 1 });
      this.scene.start("Game");
    }
  }

  // ------------------------------------------------------------------
  class Game extends Phaser.Scene {
    constructor() { super("Game"); }
    init(data) { this.skipTitle = !!(data && data.skipTitle); }

    create() {
      W = this.scale.width; H = this.scale.height;
      this.state = "title";
      this.best = store.get("best", 0);
      this.bunnyIdx = Math.min(store.get("bunny", 0), BUNNIES.length - 1);
      if (this.best < BUNNIES[this.bunnyIdx].need) this.bunnyIdx = 0;
      this.control = store.get("control", "touch");
      this.platforms = []; this.items = []; this.enemies = []; this.decor = [];
      this.power = null; this.shield = false;
      this.stats = { coins: 0, coinPts: 0, stomps: 0, springs: 0, used: {} };
      this.cam = this.cameras.main;
      this.cam.setBackgroundColor(SKY[0][1]);
      this.groundY = H - 110;
      this.maxClimb = 0; this.theme = 0;

      // night stars (screen-fixed) and parallax hills
      this.starField = this.add.graphics().setScrollFactor(0).setDepth(-20).setAlpha(0);
      this.drawStars();
      this.hills = this.add.image(W / 2, this.groundY + 120, "hills").setOrigin(0.5, 1).setScrollFactor(1, 0.35).setDepth(-10);
      this.fitHills();

      this.layerFloor = this.add.layer().setDepth(0);
      this.layerDecor = this.add.layer().setDepth(-5);
      this.layerPlat = this.add.layer().setDepth(0);
      this.layerItems = this.add.layer().setDepth(5);
      this.layerEnemy = this.add.layer().setDepth(8);

      // starting floor: a row of wide platforms across the screen
      this.topY = this.groundY;
      for (let x = -40; x < W + 200; x += 330) this.addPlatform(x + 160, this.groundY, { wide: true, floor: true });
      // the climb fades in when the run starts so the title screen stays clean
      if (!this.skipTitle) [this.layerPlat, this.layerItems, this.layerEnemy, this.layerDecor].forEach((l) => l.setAlpha(0));
      this.nextY = this.groundY - 200;
      this.fillAhead();

      // player
      const bk = BUNNIES[this.bunnyIdx].key;
      this.bk = bk;
      this.jet = this.add.image(0, 0, "j", F("jetpack")).setScale(0.42).setVisible(false).setDepth(19);
      this.flames = [0, 1].map(() => this.add.image(0, 0, "j", F("flame")).setScale(0.6).setVisible(false).setDepth(18));
      this.wingL = this.add.image(0, 0, "j", F("wing_left")).setScale(0.6).setVisible(false).setDepth(19);
      this.wingR = this.add.image(0, 0, "j", F("wing_right")).setScale(0.6).setVisible(false).setDepth(19);
      this.player = this.add.image(W / 2, this.groundY, "j", F(bk + "_stand")).setOrigin(0.5, 1).setScale(0.5).setDepth(20);
      this.bubble = this.add.image(0, 0, "j", F("bubble")).setScale(0.62).setAlpha(0.75).setVisible(false).setDepth(21);
      this.vx = 0; this.vy = 0; this.dead = false;

      Kit.onResize(this, (w, h) => {
        W = w; H = h;
        this.fitHills();
        this.drawStars();
      });

      this.bindInput();
      Kit.music(this, "music", 0.4);
      Kit.fadeIn(this);
      if (this.skipTitle) this.startRun(); else this.buildTitle();
    }

    fitHills() {
      const k = Math.max(W / this.hills.width, 0.9);
      this.hills.setScale(k).setX(W / 2);
    }

    drawStars() {
      const g = this.starField.clear();
      const n = Math.round((W * H) / 9000);
      for (let i = 0; i < n; i++) {
        g.fillStyle(0xffffff, rand(0.3, 1)).fillCircle(rand(0, W), rand(0, H), rand(1, 2.6));
      }
    }

    // ---------------- Title ----------------
    buildTitle() {
      const ui = this.titleUI = this.add.container(0, 0).setDepth(100);
      const C = this.add.container(W / 2, 0); Kit.anchor(this, C, 0.5, 0); ui.add(C);
      const t1 = Kit.text(this, 0, 220, "BUNNY", 104, "#ffffff").setShadow(0, 8, "#c0763b", 0, false, true);
      const t2 = Kit.text(this, 0, 320, "BOUNCE", 76, "#ffcf4a").setShadow(0, 6, "#a2561a", 0, false, true);
      C.add([t1, t2]); Kit.popIn(this, t1); Kit.popIn(this, t2, 120);
      this.titleBunny = this.add.image(0, 640, "j", F(this.bk + "_stand")).setScale(0.95);
      this.tweens.add({ targets: this.titleBunny, y: 600, yoyo: true, repeat: -1, duration: 520, ease: "Quad.Out" });
      const left = Kit.iconButton(this, -220, 620, "left", { size: 76, color: "yellow", sfx: "ui-select", onClick: () => this.pickBunny(-1) });
      const right = Kit.iconButton(this, 220, 620, "right", { size: 76, color: "yellow", sfx: "ui-select", onClick: () => this.pickBunny(1) });
      this.bName = Kit.text(this, 0, 790, "", 40, "#2b3a66");
      this.bPerk = Kit.text(this, 0, 838, "", 24, "#4b6a9e");
      this.lock = this.add.image(0, 620, "icon-locked").setScale(1.1).setVisible(false);
      C.add([this.titleBunny, left, right, this.bName, this.bPerk, this.lock]);

      this.playBtn = Kit.button(this, 0, 0, { label: "Hop in", color: "green", icon: "right", w: 360, h: 100, size: 38, sfx: "ui-confirm", onClick: () => this.startRun() });
      Kit.anchor(this, this.playBtn, 0.5, 0, 1, -380);
      ui.add(this.playBtn);
      // control scheme toggle (tilt only offered where the phone can report it)
      if (Arcade.isTouch && "DeviceOrientationEvent" in window) {
        this.ctrlBtn = Kit.button(this, 0, 0, { label: "", color: "blue", w: 360, h: 76, size: 24, sfx: "ui-toggle", onClick: () => this.toggleControl() });
        Kit.anchor(this, this.ctrlBtn, 0.5, 0, 1, -278);
        ui.add(this.ctrlBtn);
        this.paintControl();
      } else this.control = "touch";
      // carrot bank + jetpack head start
      const bank = store.get("carrots", 0);
      const on = store.get("headstart", false) && bank >= HEADSTART;
      this.hsBtn = Kit.button(this, 0, 0, { label: `Jetpack start: ${on ? "ON" : "OFF"}`, color: on ? "yellow" : "grey", w: 360, h: 70, size: 20, sfx: "ui-toggle",
        onClick: () => {
          const b = store.get("carrots", 0);
          if (b < HEADSTART) { Kit.sfx(this, "ui-error"); this.toastMsg(`Collect ${HEADSTART - b} more carrots`); return; }
          const v = !store.get("headstart", false); store.set("headstart", v);
          this.hsBtn.label.setText(`Jetpack start: ${v ? "ON" : "OFF"}`);
          this.hsBtn.bg.setTexture(`ui-rectangle-${v ? "yellow" : "grey"}`);
        } });
      Kit.anchor(this, this.hsBtn, 0.5, 0, 1, -122);
      const bankT = Kit.text(this, 0, 0, `${bank} carrots  ·  ${HEADSTART} per jetpack start`, 20, "#2b3a66");
      Kit.anchor(this, bankT, 0.5, 0, 1, -58);
      ui.add([this.hsBtn, bankT]);
      const help = Kit.text(this, 0, 0, this.best ? `Best  ${this.best.toLocaleString()}` : "Bounce up. Don't fall!", 26, "#2b3a66");
      Kit.anchor(this, help, 0.5, 0, 1, -200);
      ui.add(help);
      ui.add(Kit.iconButton(this, 56, 56, "home", { size: 72, color: "grey", sfx: "ui-back", onClick: () => Arcade.home() }));
      ui.add(Kit.anchor(this, Kit.settingToggle(this, 0, 56, "sound", { size: 72, color: "grey" }), 1, -140));
      ui.add(Kit.anchor(this, Kit.settingToggle(this, 0, 56, "music", { size: 72, color: "grey" }), 1, -56));
      this.player.setVisible(false);
      Kit.fixToScreen(ui);
      this.refreshBunny();
    }

    paintControl() {
      if (!this.ctrlBtn) return;
      this.ctrlBtn.label.setText(this.control === "tilt" ? "Controls: Tilt phone" : "Controls: Hold sides");
    }

    toggleControl() {
      if (this.control === "tilt") { this.control = "touch"; store.set("control", "touch"); this.paintControl(); return; }
      const ok = () => { this.control = "tilt"; store.set("control", "tilt"); this.paintControl(); };
      const DOE = window.DeviceOrientationEvent;
      if (DOE && typeof DOE.requestPermission === "function") {
        // iOS: must be asked from inside a tap
        DOE.requestPermission().then((r) => { if (r === "granted") ok(); else this.toastMsg("Motion access was denied"); })
          .catch(() => this.toastMsg("Motion access isn't available"));
      } else ok();
    }

    pickBunny(d) {
      this.bunnyIdx = (this.bunnyIdx + d + BUNNIES.length) % BUNNIES.length;
      this.refreshBunny();
      this.tweens.add({ targets: this.titleBunny, scale: { from: 1.15, to: 0.95 }, duration: 260, ease: "Back.Out" });
    }

    refreshBunny() {
      const b = BUNNIES[this.bunnyIdx], locked = this.best < b.need;
      this.bk = b.key;
      this.titleBunny.setFrame(F(b.key + "_stand")).setTint(locked ? 0x1d2a4a : 0xffffff);
      this.player.setFrame(F(b.key + "_stand"));
      this.lock.setVisible(locked);
      this.bName.setText(b.name);
      this.bPerk.setText(locked ? `Score ${b.need.toLocaleString()} to unlock` : b.perk);
      this.playBtn.setEnabled(!locked);
      if (!locked) store.set("bunny", this.bunnyIdx);
    }

    toastMsg(msg) {
      const t = Kit.text(this, W / 2, H * 0.3, msg, 30, "#ffffff").setScrollFactor(0).setDepth(3000).setShadow(0, 3, "#000", 0, false, true);
      this.tweens.add({ targets: t, alpha: 0, delay: 1400, duration: 400, onComplete: () => t.destroy() });
    }

    // ---------------- Run ----------------
    startRun() {
      if (this.state === "play") return;
      if (this.titleUI) {
        const ui = this.titleUI; this.titleUI = null;
        this.tweens.add({ targets: ui, alpha: 0, duration: 200, onComplete: () => ui.destroy(true) });
      }
      this.state = "play";
      [this.layerPlat, this.layerItems, this.layerEnemy, this.layerDecor].forEach((l) => { if (l.alpha < 1) this.tweens.add({ targets: l, alpha: 1, duration: 350 }); });
      this.player.setVisible(true).setFrame(F(this.bk + "_jump"));
      this.vy = -JUMP; Kit.sfx(this, "jump", { volume: 0.5 });
      this.buildHud();
      const bank = store.get("carrots", 0);
      if (store.get("headstart", false) && bank >= HEADSTART) {
        store.set("carrots", bank - HEADSTART);
        this.stats.headstart = true;
        this.time.delayedCall(150, () => { this.startPower("jetpack"); this.power.t = 4.2; });
      }
      if (!store.get("tutorialSeen", false)) this.showTutorial();
    }

    buildHud() {
      const hud = this.hud = this.add.container(0, 0).setDepth(1000);
      this.scoreText = Kit.text(this, W / 2, 70, "0", 56, "#ffffff").setStroke("#2b3a66", 10).setShadow(0, 4, "#2b3a66", 0, true, true);
      Kit.anchor(this, this.scoreText, 0.5, 0);
      const ci = this.add.image(46, 56, "j", F("coin_gold")).setScale(0.6);
      this.coinText = this.add.text(76, 56, "0", Kit.style(30, "#ffffff", { align: "left" })).setOrigin(0, 0.5).setStroke("#2b3a66", 8);
      this.powIcon = this.add.image(46, 124, "j", F("powerup_empty")).setScale(0.6).setVisible(false);
      this.powBarBg = this.add.rectangle(76, 124, 110, 14, 0x000000, 0.25).setOrigin(0, 0.5).setVisible(false);
      this.powBar = this.add.rectangle(76, 124, 110, 14, 0xffcf4a).setOrigin(0, 0.5).setVisible(false);
      const cr = this.add.image(170, 56, "j", F("carrot")).setScale(0.42).setAngle(-20);
      this.carrotText = this.add.text(196, 56, "0", Kit.style(30, "#ffffff", { align: "left" })).setOrigin(0, 0.5).setStroke("#2b3a66", 8);
      hud.add([this.scoreText, ci, this.coinText, cr, this.carrotText, this.powIcon, this.powBarBg, this.powBar]);
      Kit.fixToScreen(hud);
      this.pauseBtn = Kit.pauseControls(this, [1, -52], 52, { restart: () => this.scene.restart({ skipTitle: true }) });
    }

    showTutorial() {
      store.set("tutorialSeen", true);
      const tilt = this.control === "tilt";
      const msg = tilt ? "Tilt your phone to steer" : "Hold left or right to steer";
      const t = Kit.text(this, W / 2, H * 0.36, msg, 32, "#ffffff", { wordWrap: { width: W - 80 } }).setScrollFactor(0).setDepth(1100).setStroke("#2b3a66", 10);
      const parts = [t];
      if (!tilt) {
        const l = this.add.image(W * 0.2, H * 0.62, "icon-left").setScale(1.4).setScrollFactor(0).setDepth(1100).setAlpha(0.8);
        const r = this.add.image(W * 0.8, H * 0.62, "icon-right").setScale(1.4).setScrollFactor(0).setDepth(1100).setAlpha(0.8);
        parts.push(l, r);
        this.tweens.add({ targets: [l, r], scale: 1.6, yoyo: true, repeat: 3, duration: 400 });
      }
      this.tweens.add({ targets: parts, alpha: 0, delay: 2600, duration: 500, onComplete: () => parts.forEach((p) => p.destroy()) });
    }

    // ---------------- World generation ----------------
    difficulty() { return clamp(this.maxClimb / 24000, 0, 1); }
    themeAt(y) { return THEMES[Math.floor(Math.max(0, this.groundY - y) / THEME_EVERY) % THEMES.length]; }

    addPlatform(x, y, o) {
      o = o || {};
      const theme = this.themeAt(y);
      const frame = o.wide ? `ground_${theme}` : `ground_${theme}_small${o.crumble ? "_broken" : ""}`;
      const s = this.add.image(x, y, "j", F(frame)).setOrigin(0.5, 0);
      const sc = o.wide ? 0.9 : 0.62;
      s.setScale(sc);
      (o.floor ? this.layerFloor : this.layerPlat).add(s);
      const p = { s, x, y, w: s.displayWidth * 0.92, top: y + 8 * sc, crumble: !!o.crumble, move: o.move || 0, phase: rand(0, 6.28), baseX: x, floor: !!o.floor, gone: false };
      if (o.wide && o.crumble) s.setFrame(F(`ground_${theme}_broken`));
      if (o.spring) {
        p.spring = this.add.image(x + rand(-p.w * 0.25, p.w * 0.25), p.top, "j", F("spring")).setOrigin(0.5, 1).setScale(0.42);
        p.springOff = p.spring.x - x;
        this.layerPlat.add(p.spring);
      }
      this.platforms.push(p);
      return p;
    }

    fillAhead() {
      const camTop = this.cam.scrollY;
      while (this.nextY > camTop - H * 0.6) this.spawnRow();
    }

    spawnRow() {
      const d = this.difficulty();
      const y = this.nextY;
      const margin = 80;
      // keep every main-path hop makeable: never more than ~260px sideways from the last one
      const prevX = this.lastX == null ? W / 2 : this.lastX;
      let x = prevX + rand(-260, 260);
      if (x < margin) x = margin + (margin - x) * 0.5;
      if (x > W - margin) x = W - margin - (x - (W - margin)) * 0.5;
      x = clamp(x, margin, W - margin);
      this.lastX = x;
      const moving = y < this.groundY - 1800 && Math.random() < 0.08 + 0.32 * d;
      const p = this.addPlatform(x, y, {
        move: moving ? rand(70, 110 + 150 * d) * (Math.random() < 0.5 ? -1 : 1) : 0,
        spring: !moving && y < this.groundY - 600 && Math.random() < 0.07,
      });
      // extras on top of the main path: crumbly decoys, coins, power-ups, enemies
      if (y < this.groundY - 900 && Math.random() < 0.1 + 0.12 * d) {
        const cx = (x + W / 2 + rand(-120, 120)) % W;
        this.addPlatform(clamp(cx, margin, W - margin), y - rand(60, 120), { crumble: true });
      }
      const climbed = this.groundY - y;
      if (!p.spring && Math.random() < 0.45) this.addCoin(p);
      else if (!p.spring && climbed > 500 && Math.random() < 0.16) this.addCarrot(p);
      if (climbed > 900 && Math.random() < 0.035) this.addPower(p);
      if (climbed > 1400 && Math.random() < 0.06 + 0.16 * d) this.addEnemy(y - rand(110, 160), d);
      // every theme change gets a little cloud for decoration
      if (Math.random() < 0.18) {
        const c = this.add.image(rand(0, W), y - rand(0, 200), "j", F("cloud")).setScale(rand(0.4, 0.75)).setAlpha(0.5);
        c.vx = rand(-18, 18);
        this.layerDecor.add(c); this.decor.push(c);
      }
      const gapMin = 110 + 70 * d, gapMax = 190 + 120 * d;
      this.nextY = y - rand(gapMin, gapMax);
    }

    addCoin(p) {
      const r = Math.random(), kind = r < 0.06 ? "gold" : r < 0.3 ? "silver" : "bronze";
      const c = this.add.sprite(p.x, p.top - 58, "j", F(kind + "_1")).setScale(0.5).play("coin-" + kind);
      c.anims.setProgress(Math.random());
      this.layerItems.add(c);
      this.items.push({ s: c, kind: "coin", metal: kind, plat: p, off: 0, value: kind === "gold" ? 10 : kind === "silver" ? 5 : 1, r: 28 });
    }

    addCarrot(p) {
      const gold = Math.random() < 0.12;
      const c = this.add.image(p.x, p.top - 54, "j", F(gold ? "carrot_gold" : "carrot")).setScale(0.55);
      this.tweens.add({ targets: c, angle: { from: -10, to: 10 }, yoyo: true, repeat: -1, duration: 600, ease: "Sine.InOut" });
      this.layerItems.add(c);
      this.items.push({ s: c, kind: "carrot", value: gold ? 5 : 1, plat: p, off: 0, r: 30 });
    }

    addPower(p) {
      const kind = pick(["jetpack", "wings", "wings", "bubble", "bubble"]);
      const s = this.add.image(p.x, p.top - 62, "j", F(POWER[kind].icon)).setScale(0.8);
      this.tweens.add({ targets: s, scale: 0.9, yoyo: true, repeat: -1, duration: 500 });
      this.layerItems.add(s);
      this.items.push({ s, kind: "power", power: kind, plat: p, off: 0, r: 34 });
    }

    addEnemy(y, d) {
      const roll = Math.random();
      let e;
      if (roll < 0.35) e = { type: "flyMan", stomp: true, r: 34, scale: 0.5 };
      else if (roll < 0.55 && d > 0.15) e = { type: "wingMan", stomp: true, r: 40, scale: 0.42 };
      else if (roll < 0.75 && d > 0.25) e = { type: "spikeMan", stomp: false, r: 32, scale: 0.42, onPlat: true };
      else if (d > 0.35) e = { type: Math.random() < 0.5 ? "sun" : "spikeBall", stomp: false, r: 36, scale: 0.5 };
      else e = { type: "flyMan", stomp: true, r: 34, scale: 0.5 };
      if (e.onPlat) {
        const p = this.addPlatform(rand(120, W - 120), y, {});
        e.plat = p;
        e.s = this.add.sprite(p.x, p.top, "j", F("spikeMan_walk1")).setOrigin(0.5, 1).setScale(e.scale).play("spikeMan");
        e.dir = Math.random() < 0.5 ? -1 : 1; e.px = 0;
      } else {
        e.s = this.add.sprite(rand(80, W - 80), y, "j", F(e.type === "wingMan" ? "wingMan1" : e.type === "flyMan" ? "flyMan_fly" : e.type === "sun" ? "sun1" : "spikeBall1"))
          .setScale(e.scale).play(e.type);
        e.baseX = e.s.x; e.baseY = y; e.t = rand(0, 6); e.amp = rand(60, Math.min(220, W / 2 - 80)); e.spd = rand(0.8, 1.4);
      }
      e.alive = true;
      this.layerEnemy.add(e.s);
      this.enemies.push(e);
    }

    // ---------------- Input ----------------
    bindInput() {
      this.keys = this.input.keyboard ? this.input.keyboard.addKeys("LEFT,RIGHT,A,D") : null;
      this.tilt = 0;
      const onTilt = (e) => { if (e.gamma != null) this.tilt = e.gamma; };
      window.addEventListener("deviceorientation", onTilt);
      this.events.once("shutdown", () => window.removeEventListener("deviceorientation", onTilt));
    }

    steer() {
      if (this.state !== "play") return 0;
      let dir = 0;
      const k = this.keys;
      if (k && (k.LEFT.isDown || k.A.isDown)) dir -= 1;
      if (k && (k.RIGHT.isDown || k.D.isDown)) dir += 1;
      if (this.control === "tilt") {
        // portrait phone: gamma is left/right tilt; 22 degrees = full speed, small dead zone
        const g = this.tilt;
        if (Math.abs(g) > 2.5) dir += clamp(g / 22, -1, 1);
      } else {
        for (const p of this.input.manager.pointers) {
          if (!p || !p.isDown) continue;
          if (p.y < 120 && p.x > W - 140) continue; // pause button corner
          dir += p.x < W / 2 ? -1 : 1;
        }
      }
      return clamp(dir, -1, 1);
    }

    // ---------------- Update ----------------
    update(time, deltaMs) {
      const dt = Math.min(deltaMs, 50) / 1000;
      this.updateWorld(dt, time);
      if (this.state !== "play" && this.state !== "dying") return;
      this.updatePlayer(dt);
      this.updateCamera(dt);
      this.recycle();
    }

    updateWorld(dt, time) {
      const t = time / 1000;
      this.platforms.forEach((p) => {
        if (p.move && !p.gone) {
          p.x = p.baseX + Math.sin(t * Math.abs(p.move) / 90 + p.phase) * Math.min(W / 2 - 90, 200);
          p.s.x = p.x;
          if (p.spring) p.spring.x = p.x + p.springOff;
        }
      });
      this.items.forEach((it) => { if (it.plat) it.s.x = it.plat.x + it.off; });
      this.enemies.forEach((e) => {
        if (!e.alive) return;
        if (e.plat) {
          e.px += e.dir * 60 * dt;
          const lim = e.plat.w / 2 - 22;
          if (Math.abs(e.px) > lim) { e.px = clamp(e.px, -lim, lim); e.dir *= -1; }
          e.s.x = e.plat.x + e.px; e.s.setFlipX(e.dir > 0);
        } else {
          e.t += dt * e.spd;
          e.s.x = e.baseX + Math.sin(e.t) * e.amp * (e.type === "sun" || e.type === "spikeBall" ? 0.5 : 1);
          e.s.y = e.baseY + Math.sin(e.t * 2.1) * 14;
          if (e.type === "wingMan" || e.type === "flyMan") e.s.setFlipX(Math.cos(e.t) > 0);
          if (e.type === "spikeBall") e.s.angle += 90 * dt;
        }
      });
      this.decor.forEach((c) => { c.x += c.vx * dt; if (c.x < -150) c.x = W + 150; if (c.x > W + 150) c.x = -150; });
    }

    updatePlayer(dt) {
      const p = this.player;
      const dir = this.steer();
      // snappy but not twitchy horizontal control
      const target = dir * RUN;
      this.vx = lerp(this.vx, target, 1 - Math.exp(-dt * (dir ? 12 : 6)));
      p.x += this.vx * dt;
      if (Math.abs(this.vx) > 30) p.setFlipX(this.vx < 0);
      // wrap around the screen edges
      if (p.x < -40) p.x = W + 40; else if (p.x > W + 40) p.x = -40;

      // power-up flight
      if (this.power && this.power.kind !== "bubble") {
        this.power.t -= dt;
        this.vy = -POWER[this.power.kind].lift;
        if (this.power.t <= 0) this.endPower();
      } else {
        this.vy += GRAV * dt;
      }
      if (this.power && this.power.kind === "bubble") { this.power.t -= dt; if (this.power.t <= 0) this.endPower(); }

      const prevFeet = p.y;
      p.y += this.vy * dt;

      if (!this.dead) {
        // one-way landings: only while falling, only when the feet cross the platform top this frame
        if (this.vy > 0) {
          for (const pl of this.platforms) {
            if (pl.gone) continue;
            if (prevFeet <= pl.top + 2 && p.y >= pl.top && Math.abs(p.x - pl.x) < pl.w / 2 + 14) {
              this.land(pl);
              break;
            }
          }
        }
        this.checkItems();
        this.checkEnemies();
        // frame by motion
        if (!this.power || this.power.kind === "bubble") p.setFrame(F(this.bk + (this.vy < -200 ? "_jump" : this.vy > 250 ? "_ready" : "_jump")));
      }

      // attachments
      const flying = this.power && this.power.kind !== "bubble";
      this.jet.setVisible(flying && this.power.kind === "jetpack").setPosition(p.x, p.y - 52).setFlipX(p.flipX);
      this.flames.forEach((f, i) => {
        const on = flying && this.power.kind === "jetpack";
        f.setVisible(on).setPosition(p.x + (i ? 13 : -13), p.y - 10).setScale(0.5 + Math.random() * 0.25, 0.6 + Math.random() * 0.4);
      });
      const wingsOn = flying && this.power.kind === "wings";
      const flap = Math.sin(this.time.now / 60) * 0.35;
      this.wingL.setVisible(wingsOn).setPosition(p.x - 34, p.y - 70).setRotation(-flap);
      this.wingR.setVisible(wingsOn).setPosition(p.x + 34, p.y - 70).setRotation(flap);
      this.bubble.setVisible(this.shield).setPosition(p.x, p.y - 50);
      if (this.shield) this.bubble.setScale(0.62 + Math.sin(this.time.now / 150) * 0.02);

      // HUD
      const climbed = this.groundY - p.y;
      if (climbed > this.maxClimb) this.maxClimb = climbed;
      this.score = Math.floor(this.maxClimb / 10) + this.stats.coinPts;
      if (this.scoreText) this.scoreText.setText(this.score.toLocaleString());
      if (this.power) {
        const k = this.power.kind;
        this.powBar.width = 110 * clamp(this.power.t / POWER[k].time, 0, 1);
      }
      // sky
      this.cam.setBackgroundColor(skyAt(this.maxClimb));
      const night = clamp((this.maxClimb - 20000) / 12000, 0, 1);
      this.starField.setAlpha(night);
      this.decor.forEach((c) => c.setAlpha(0.5 * (1 - night * 0.8)));

      // fell off the bottom
      if (p.y > this.cam.scrollY + H + 160) this.gameOver();
    }

    land(pl) {
      const p = this.player;
      p.y = pl.top;
      if (pl.crumble) {
        // cracked platforms give way – no bounce
        this.breakPlatform(pl);
        return;
      }
      if (pl.spring && Math.abs(p.x - pl.spring.x) < 40) {
        this.vy = -SPRING;
        pl.spring.setFrame(F("spring_out"));
        this.time.delayedCall(180, () => { if (pl.spring && pl.spring.scene) pl.spring.setFrame(F("spring")); });
        Kit.sfx(this, "spring", { volume: 0.7 });
        Arcade.vibrate(15);
        this.stats.springs++;
        this.squash(1.25, 0.8);
        return;
      }
      this.vy = -JUMP;
      Kit.sfx(this, "jump", { volume: 0.45, rate: rand(0.95, 1.08) });
      this.squash(1.15, 0.85);
      this.dust(p.x, pl.top);
    }

    squash(sx, sy) {
      const p = this.player;
      this.tweens.killTweensOf(p);
      p.setScale(0.5 * sx, 0.5 * sy);
      this.tweens.add({ targets: p, scaleX: 0.5, scaleY: 0.5, duration: 180, ease: "Back.Out" });
    }

    dust(x, y) {
      for (let i = 0; i < 3; i++) {
        const d = this.add.image(x + rand(-20, 20), y - 4, "j", F("smoke")).setScale(rand(0.25, 0.4)).setAlpha(0.7).setDepth(15);
        this.tweens.add({ targets: d, x: d.x + rand(-40, 40), y: d.y - rand(10, 30), alpha: 0, scale: 0.1, duration: 380, onComplete: () => d.destroy() });
      }
    }

    breakPlatform(pl) {
      pl.gone = true;
      Kit.sfx(this, "crumble", { volume: 0.6 });
      this.tweens.add({ targets: pl.s, y: pl.s.y + 260, angle: rand(-30, 30), alpha: 0, duration: 600, ease: "Quad.In" });
      for (let i = 0; i < 4; i++) {
        const b = this.add.image(pl.x + rand(-50, 50), pl.top + 10, "j", F("particle_brown")).setScale(0.4).setDepth(4);
        this.tweens.add({ targets: b, y: b.y + rand(120, 260), x: b.x + rand(-60, 60), angle: rand(-180, 180), alpha: 0, duration: 700, onComplete: () => b.destroy() });
      }
    }

    checkItems() {
      const p = this.player, py = p.y - 50;
      for (let i = this.items.length - 1; i >= 0; i--) {
        const it = this.items[i];
        const dx = it.s.x - p.x, dy = it.s.y - py;
        if (dx * dx + dy * dy > (it.r + 34) ** 2) continue;
        this.items.splice(i, 1);
        if (it.kind === "coin") {
          this.stats.coins++; this.stats.coinPts += it.value;
          this.coinText.setText(String(this.stats.coins));
          Kit.sfx(this, "coin", { volume: 0.5, rate: it.metal === "gold" ? 1.3 : it.metal === "silver" ? 1.15 : 1 });
          Kit.floatText(this, it.s.x, it.s.y - 20, "+" + it.value, it.metal === "gold" ? "#ffcf4a" : "#ffffff", 26);
          this.tweens.add({ targets: it.s, y: it.s.y - 40, alpha: 0, scale: 0.7, duration: 220, onComplete: () => it.s.destroy() });
        } else if (it.kind === "carrot") {
          this.stats.carrots = (this.stats.carrots || 0) + it.value;
          this.carrotText.setText(String(this.stats.carrots));
          Kit.sfx(this, "coin", { volume: 0.55, rate: 0.8 });
          Kit.floatText(this, it.s.x, it.s.y - 20, "+" + it.value, "#ff9d3b", 26);
          this.tweens.killTweensOf(it.s);
          this.tweens.add({ targets: it.s, y: it.s.y - 40, alpha: 0, scale: 0.8, duration: 220, onComplete: () => it.s.destroy() });
        } else {
          this.tweens.killTweensOf(it.s);
          it.s.destroy();
          this.startPower(it.power);
        }
      }
    }

    startPower(kind) {
      Kit.sfx(this, "powerup", { volume: 0.7 });
      Arcade.vibrate(20);
      this.stats.used[kind] = true;
      if (this.power && this.power.kind !== "bubble" && kind === "bubble") { this.shield = true; return; }
      if (kind === "bubble") { this.shield = true; this.power = this.power && this.power.kind !== "bubble" ? this.power : { kind, t: POWER.bubble.time }; }
      else this.power = { kind, t: POWER[kind].time };
      this.powIcon.setFrame(F(POWER[this.power.kind].icon)).setVisible(true);
      this.powBar.setVisible(true); this.powBarBg.setVisible(true);
      Kit.floatText(this, this.player.x, this.player.y - 130, kind === "jetpack" ? "JETPACK!" : kind === "wings" ? "WINGS!" : "BUBBLE!", "#ffcf4a", 34);
    }

    endPower() {
      const k = this.power && this.power.kind;
      if (k === "bubble") this.shield = false;
      this.power = null;
      if (this.shield) { this.power = { kind: "bubble", t: 6 }; this.powIcon.setFrame(F(POWER.bubble.icon)); return; }
      this.powIcon.setVisible(false); this.powBar.setVisible(false); this.powBarBg.setVisible(false);
      if (k === "jetpack" || k === "wings") { this.vy = -JUMP * 0.6; if (k === "jetpack") { const j = this.add.image(this.player.x, this.player.y - 50, "j", F("jetpack")).setScale(0.42).setDepth(19); this.tweens.add({ targets: j, y: j.y + 400, angle: 200, alpha: 0, duration: 900, onComplete: () => j.destroy() }); } }
    }

    checkEnemies() {
      const p = this.player, py = p.y - 50;
      const flying = this.power && this.power.kind !== "bubble";
      for (const e of this.enemies) {
        if (!e.alive) continue;
        const ey = e.plat ? e.s.y - 36 : e.s.y;
        const dx = e.s.x - p.x, dy = ey - py;
        if (dx * dx + dy * dy > (e.r + 30) ** 2) continue;
        if (flying) { this.killEnemy(e, true); continue; }
        // stomp: falling and our feet are above its middle
        if (e.stomp && this.vy > 0 && p.y < ey + 10) {
          this.killEnemy(e, false);
          this.vy = -JUMP * 1.08;
          this.stats.stomps++;
          Kit.sfx(this, "stomp", { volume: 0.8 });
          Arcade.vibrate(20);
          this.squash(1.25, 0.8);
          continue;
        }
        if (this.shield) {
          this.shield = false; this.killEnemy(e, true);
          if (this.power && this.power.kind === "bubble") this.endPower();
          Kit.sfx(this, "pop", { volume: 0.7 });
          this.vy = -JUMP * 0.8;
          continue;
        }
        this.hurt();
        return;
      }
    }

    killEnemy(e, knock) {
      e.alive = false;
      e.s.anims.stop();
      if (e.type === "flyMan") e.s.setFrame(F("flyMan_still_stand"));
      if (e.type === "spikeMan") e.s.setFrame(F("spikeMan_jump"));
      this.tweens.add({ targets: e.s, y: e.s.y + 600, angle: knock ? 540 : 180, alpha: 0, duration: 900, ease: "Quad.In" });
      Kit.floatText(this, e.s.x, e.s.y - 40, "BOP!", "#ffffff", 30);
    }

    hurt() {
      this.dead = true; this.state = "dying";
      this.power = null; this.shield = false;
      this.player.setFrame(F(this.bk + "_hurt"));
      this.vy = -500; this.vx *= 0.3;
      Kit.sfx(this, "hurt", { volume: 0.8 });
      Arcade.vibrate([50, 30, 80]);
      this.cam.shake(220, 0.01);
      this.tweens.add({ targets: this.player, angle: 540, duration: 1500 });
    }

    updateCamera() {
      // only ever scroll up, keeping the bunny a bit below the middle
      const target = this.player.y - H * 0.55;
      if (!this.dead && target < this.cam.scrollY) this.cam.scrollY = lerp(this.cam.scrollY, target, 0.25);
      this.fillAhead();
    }

    recycle() {
      const cut = this.cam.scrollY + H + 260;
      const keep = (o) => o.y < cut;
      this.platforms = this.platforms.filter((p) => {
        if (p.y < cut) return true;
        p.s.destroy(); if (p.spring) p.spring.destroy();
        return false;
      });
      this.items = this.items.filter((it) => { if (keep(it.s)) return true; it.s.destroy(); return false; });
      this.enemies = this.enemies.filter((e) => { if (e.s.y < cut + 400) return true; e.s.destroy(); return false; });
      this.decor = this.decor.filter((c) => { if (keep(c)) return true; c.destroy(); return false; });
    }

    // ---------------- End ----------------
    gameOver() {
      if (this.state === "over") return;
      this.state = "over";
      if (this.pauseBtn) this.pauseBtn.setVisible(false);
      Kit.sfx(this, "fall", { volume: 0.7 });
      const score = this.score || 0;
      const before = BUNNIES.filter((b) => this.best >= b.need).length;
      const newBest = score > 0 && store.best("best", score);
      if (newBest) this.best = score;
      const unlocked = BUNNIES.filter((b) => this.best >= b.need).length > before;
      store.set("plays", store.get("plays", 0) + 1);
      const runCarrots = this.stats.carrots || 0;
      store.set("carrots", store.get("carrots", 0) + runCarrots);
      store.set("carrotsTotal", store.get("carrotsTotal", 0) + runCarrots);
      Arcade.trophies.report("bunny", { type: "over", score, carrots: runCarrots, headstart: !!this.stats.headstart, coins: this.stats.coins, stomps: this.stats.stomps, springs: this.stats.springs, used: Object.keys(this.stats.used) });
      this.time.delayedCall(500, () => {
        Kit.stopMusic();
        Kit.sfx(this, newBest ? "record" : "gameover", { volume: 0.7 });
        Kit.results(this, {
          title: newBest ? "New Best!" : "Splat!",
          topImage: { key: "j", frame: F(this.bk + "_hurt"), scale: 0.6, space: 70 },
          badge: unlocked ? "New bunny unlocked!" : null,
          lines: [["Score", score.toLocaleString()], ["Height", Math.floor(this.maxClimb / 10).toLocaleString()], ["Coins", this.stats.coins], ["Carrots", "+" + runCarrots], ["Best", this.best.toLocaleString()]],
          buttons: [
            { label: "Bounce again", color: "green", icon: "return", sfx: "ui-confirm", onClick: () => { Kit.music(this, "music", 0.4); this.scene.restart({ skipTitle: true }); } },
            { label: "Menu", color: "blue", icon: "menuGrid", onClick: () => { Kit.music(this, "music", 0.4); this.scene.restart({ skipTitle: false }); } },
          ],
        });
      });
    }
  }

  Kit.boot({ id: "bunny", orientation: "portrait", width: W, height: H, backgroundColor: "#aee6ff", scenes: [Preload, Game] });
})();
