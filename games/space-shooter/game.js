/* Nova Patrol – a vertical space shooter for Kenney Arcade */
(function () {
  "use strict";
  let W = 720, H = 1280;
  const store = Arcade.store("space-shooter");
  const rand = Phaser.Math.FloatBetween, pick = Phaser.Utils.Array.GetRandom;
  const clamp = Phaser.Math.Clamp;

  const SHIPS = [
    { frame: "playerShip1_blue", life: "playerLife1_blue", dmg: "playerShip1_damage", name: "Falcon", need: 0, perk: "Balanced all-rounder", laser: "laserBlue01", spark: "laserBlue08", level: 1, shield: 0 },
    { frame: "playerShip2_orange", life: "playerLife2_orange", dmg: "playerShip2_damage", name: "Hornet", need: 15000, perk: "Launches with double lasers", laser: "laserGreen11", spark: "laserGreen14", level: 2, shield: 0 },
    { frame: "playerShip3_green", life: "playerLife3_green", dmg: "playerShip3_damage", name: "Warden", need: 40000, perk: "Launches with a full shield", laser: "laserGreen11", spark: "laserGreen14", level: 1, shield: 3 },
  ];
  const BGS = ["bg_darkPurple", "bg_blue", "bg_purple", "bg_black"];

  const ENEMY = {
    scout: { frame: "enemyBlack1", hp: 1, pts: 100, r: 30, scale: 0.72 },
    weaver: { frame: "enemyBlue2", hp: 2, pts: 150, r: 32, scale: 0.72 },
    diver: { frame: "enemyGreen3", hp: 2, pts: 200, r: 32, scale: 0.72 },
    gunner: { frame: "enemyRed4", hp: 6, pts: 350, r: 38, scale: 0.8 },
    elite: { frame: "spaceShips_004.png", atlas: "ssx", hp: 14, pts: 700, r: 48, scale: 0.85 },
    boss: { frame: "spaceShips_007.png", atlas: "ssx", hp: 160, pts: 5000, r: 92, scale: 1.5 },
  };
  const BOSSES = [
    { name: "MOTHERSHIP", frame: "spaceShips_007.png", scale: 1.5 },
    { name: "DREADNOUGHT", frame: "spaceShips_005.png", scale: 1.9, tint: 0xffc2b8 },
    { name: "OVERLORD", frame: "spaceShips_007.png", scale: 1.7, tint: 0xa8d4ff },
  ];
  const METEOR = {
    big: { frames: ["meteorBrown_big1", "meteorBrown_big2", "meteorGrey_big1", "meteorGrey_big3"], hp: 5, pts: 50, r: 44 },
    med: { frames: ["meteorBrown_med1", "meteorGrey_med1", "meteorGrey_med2"], hp: 2, pts: 30, r: 22 },
    small: { frames: ["meteorBrown_small1", "meteorGrey_small1", "meteorGrey_small2"], hp: 1, pts: 20, r: 13 },
  };
  const POWER = {
    bolt: { frame: "powerupBlue_bolt" },
    shield: { frame: "powerupGreen_shield" },
    life: { frame: "pill_red" },
    star: { frame: "star_gold" },
  };

  // ------------------------------------------------------------------
  class Preload extends Phaser.Scene {
    constructor() { super("Preload"); }
    preload() {
      Kit.preloadShared(this);
      this.load.atlasXML("ss", "assets/ss.png", "assets/ss.xml");
      this.load.atlasXML("ssx", "assets/ssx.png", "assets/ssx.xml");
      this.load.atlasXML("exr", "assets/ex_regular.png", "assets/ex_regular.xml");
      this.load.atlasXML("exs", "assets/ex_sonic.png", "assets/ex_sonic.xml");
      BGS.forEach((b) => this.load.image(b, `assets/${b}.png`));
      ["shoot", "eshoot", "boom", "bigboom", "hurt", "shield", "shieldhit", "clink", "powerup", "lifeup", "warning", "wave", "gameover", "record", "music", "boss"]
        .forEach((k) => this.load.audio(k, `assets/${k}.mp3`));
    }
    create() {
      // Remastered atlas frames include ".png" – register friendly aliases-free animations
      this.anims.create({ key: "flame", frames: [1, 2, 3, 4, 5, 6, 7].map((i) => ({ key: "ss", frame: `fire0${i}.png` })), frameRate: 24, repeat: -1 });
      this.anims.create({ key: "exR", frames: this.anims.generateFrameNames("exr", { prefix: "regularExplosion0", start: 0, end: 8, suffix: ".png" }), frameRate: 22, hideOnComplete: true });
      this.anims.create({ key: "exS", frames: this.anims.generateFrameNames("exs", { prefix: "sonicExplosion0", start: 0, end: 8, suffix: ".png" }), frameRate: 20, hideOnComplete: true });
      this.scene.start("Game");
    }
  }

  const F = (n) => n + ".png"; // remastered atlas frame names

  // ------------------------------------------------------------------
  class Game extends Phaser.Scene {
    constructor() { super("Game"); }
    init(data) { this.skipTitle = !!(data && data.skipTitle); }

    create() {
      W = this.scale.width; H = this.scale.height;
      this.state = "title";
      this.best = store.get("best", 0);
      this.shipIndex = Math.min(store.get("ship", 0), SHIPS.length - 1);
      if (this.best < SHIPS[this.shipIndex].need) this.shipIndex = 0;
      this.pools = {};
      this.enemies = []; this.pBullets = []; this.eBullets = []; this.powerups = [];
      this.pauseBtn = null; this.titleUI = null; this.hud = null; this.bossBar = null;

      // Background + parallax stars
      this.bgA = this.add.tileSprite(0, 0, W, H, BGS[0]).setOrigin(0);
      this.bgB = this.add.tileSprite(0, 0, W, H, BGS[1]).setOrigin(0).setAlpha(0);
      this.stars = [];
      for (let i = 0; i < 70; i++) {
        const layer = i % 3;
        const st = this.add.image(rand(0, W), rand(0, H), "ss", F("star" + (layer + 1)));
        st.speed = [40, 90, 170][layer] * rand(0.8, 1.2);
        st.setScale([0.25, 0.38, 0.55][layer]).setAlpha([0.35, 0.6, 0.9][layer]);
        this.stars.push(st);
      }

      this.layerMeteor = this.add.layer();
      this.layerEnemy = this.add.layer();
      this.layerBullet = this.add.layer();
      this.layerPlayer = this.add.layer();
      this.layerFx = this.add.layer();

      // Player
      const ship = SHIPS[this.shipIndex];
      this.flame = this.add.sprite(0, 0, "ss", F("fire01")).play("flame").setScale(1.2, 1.1);
      this.player = this.add.image(W / 2, H * 0.78, "ss", F(ship.frame)).setScale(0.78);
      this.damage = this.add.image(0, 0, "ss", F(ship.dmg + "1")).setScale(0.78).setVisible(false);
      this.shieldSpr = this.add.image(0, 0, "ss", F("shield1")).setScale(0.8).setVisible(false);
      this.layerPlayer.add([this.flame, this.player, this.damage, this.shieldSpr]);

      Kit.onResize(this, (w, h) => {
        W = w; H = h;
        this.bgA.setSize(w, h); this.bgB.setSize(w, h);
        this.player.x = clamp(this.player.x, 40, w - 40);
        this.player.y = clamp(this.player.y, 120, h - 60);
      });

      // Input: relative drag so your finger never hides the ship
      this.dragId = null;
      this.input.on("pointerdown", (p, over) => {
        if (over.length || this.state !== "play") return;
        // a finger we were tracking may have lifted while the game was paused: take the new one
        const cur = this.dragId !== null && this.input.manager.pointers.find((q) => q && q.id === this.dragId);
        if (cur && cur.isDown && cur !== p) return;
        this.dragId = p.id; this.lastX = p.x; this.lastY = p.y;
      });
      this.input.on("pointermove", (p) => {
        if (p.id !== this.dragId) return;
        const dx = p.x - this.lastX, dy = p.y - this.lastY;
        this.lastX = p.x; this.lastY = p.y; // always track, so the ship never jumps after a respawn
        if (this.state !== "play" || !this.alive) return;
        this.player.x = clamp(this.player.x + dx * 1.3, 36, W - 36);
        this.player.y = clamp(this.player.y + dy * 1.3, 140, H - 50);
      });
      const up = (p) => { if (p.id === this.dragId) this.dragId = null; };
      this.input.on("pointerup", up);
      this.input.on("pointerupoutside", up);
      const drop = () => { this.dragId = null; };
      this.events.on("pause", drop); this.events.on("resume", drop);
      this.events.once("shutdown", () => { this.events.off("pause", drop); this.events.off("resume", drop); });
      this.keys = this.input.keyboard ? this.input.keyboard.addKeys("LEFT,RIGHT,UP,DOWN,A,D,W,S") : null;

      Kit.music(this, "music", 0.4);
      Kit.fadeIn(this);
      if (this.skipTitle) this.startRun(); else this.buildTitle();
    }

    // ---------------- Pools ----------------
    spawnImg(atlas, frame, layer) {
      const key = atlas + "|" + frame;
      const pool = this.pools[key] || (this.pools[key] = []);
      let s = pool.pop();
      if (s) { s.setActive(true).setVisible(true).setAlpha(1).setAngle(0).setScale(1).clearTint(); }
      else { s = this.add.image(0, 0, atlas, frame); s.poolKey = key; layer.add(s); }
      return s;
    }
    free(s) { s.setActive(false).setVisible(false); this.pools[s.poolKey].push(s); }

    // ---------------- Title ----------------
    buildTitle() {
      const ui = this.titleUI = this.add.container(0, 0).setDepth(50);
      const C = this.add.container(W / 2, 0);
      Kit.anchor(this, C, 0.5, 0);
      ui.add(C);
      const t1 = Kit.text(this, 0, 210, "NOVA", 96, "#ffffff").setShadow(0, 8, "#3c8ce7", 0, false, true);
      const t2 = Kit.text(this, 0, 300, "PATROL", 64, "#ffcf4a").setShadow(0, 6, "#a2561a", 0, false, true);
      C.add([t1, t2]);
      Kit.popIn(this, t1); Kit.popIn(this, t2, 120);

      this.player.setPosition(W / 2, 600).setScale(1.3);
      this.titleShipY = 600;
      const left = Kit.iconButton(this, -230, 600, "left", { size: 76, color: "yellow", sfx: "ui-select", onClick: () => this.pickShip(-1) });
      const right = Kit.iconButton(this, 230, 600, "right", { size: 76, color: "yellow", sfx: "ui-select", onClick: () => this.pickShip(1) });
      this.shipName = Kit.text(this, 0, 730, "", 40, "#ffffff");
      this.shipPerk = Kit.text(this, 0, 780, "", 24, "#9aa3d6");
      this.lock = this.add.image(0, 600, "icon-locked").setScale(1.1).setVisible(false);
      C.add([left, right, this.shipName, this.shipPerk, this.lock]);
      this.playBtn = Kit.button(this, 0, 0, { label: "Launch", color: "green", icon: "right", w: 360, h: 100, size: 38, sfx: "ui-confirm", onClick: () => this.startRun() });
      Kit.anchor(this, this.playBtn, 0.5, 0, 1, -270);
      const help = Kit.text(this, 0, 0, this.best ? `High score  ${this.best.toLocaleString()}` : "Drag to fly · lasers auto-fire", 24, "#9aa3d6");
      Kit.anchor(this, help, 0.5, 0, 1, -185);
      ui.add([this.playBtn, help]);
      ui.add(Kit.iconButton(this, 56, 56, "home", { size: 72, color: "grey", sfx: "ui-back", onClick: () => Arcade.home() }));
      ui.add(Kit.anchor(this, Kit.settingToggle(this, 0, 56, "sound", { size: 72, color: "grey" }), 1, -140));
      ui.add(Kit.anchor(this, Kit.settingToggle(this, 0, 56, "music", { size: 72, color: "grey" }), 1, -56));
      this.refreshShip();
    }

    pickShip(d) {
      this.shipIndex = (this.shipIndex + d + SHIPS.length) % SHIPS.length;
      this.refreshShip();
      this.tweens.add({ targets: this.player, scale: { from: 1.6, to: 1.3 }, duration: 260, ease: "Back.Out" });
    }

    refreshShip() {
      const s = SHIPS[this.shipIndex], locked = this.best < s.need;
      this.player.setFrame(F(s.frame)).setTint(locked ? 0x222844 : 0xffffff);
      this.lock.setVisible(locked);
      this.shipName.setText(s.name);
      this.shipPerk.setText(locked ? `Reach ${s.need.toLocaleString()} points to unlock` : s.perk);
      this.playBtn.setEnabled(!locked);
      if (!locked) store.set("ship", this.shipIndex);
    }

    // ---------------- Run setup ----------------
    startRun() {
      if (this.state === "play") return;
      const ship = this.ship = SHIPS[this.shipIndex];
      if (this.titleUI) {
        const ui = this.titleUI; this.titleUI = null;
        this.tweens.add({ targets: ui, alpha: 0, duration: 250, onComplete: () => ui.destroy() });
      }
      this.player.setFrame(F(ship.frame)).clearTint();
      this.damage.setFrame(F(ship.dmg + "1"));
      this.player.setScale(0.78);
      this.player.setPosition(W / 2, H + 120);
      this.tweens.add({ targets: this.player, y: H * 0.78, duration: 700, ease: "Cubic.Out" });

      this.state = "play";
      this.score = 0; this.lives = 3; this.level = ship.level; this.shieldLv = ship.shield;
      this.wave = 0; this.combo = 0; this.comboT = 0; this.kills = 0;
      this.fireT = 0.4; this.invuln = 1.5; this.alive = true;
      this.spawnQueue = []; this.waveT = 0; this.waveActive = false; this.bossAlive = false; this.bgIndex = 0;
      this.buildHud();
      this.bombCharge = 0; this.bombs = 0;
      this.buildBomb();
      this.updateShield();
      this.pauseBtn = Kit.pauseControls(this, [1, -52], 52, { restart: () => this.scene.restart({ skipTitle: true }) });
      this.time.delayedCall(700, () => this.nextWave());
    }

    buildHud() {
      const hud = this.hud = this.add.container(0, 0).setDepth(40);
      this.scoreText = this.add.text(28, 26, "0", Kit.style(44, "#ffffff", { align: "left" })).setOrigin(0, 0);
      this.bestText = this.add.text(30, 80, "HI " + this.best.toLocaleString(), Kit.style(20, "#9aa3d6", { align: "left" })).setOrigin(0, 0);
      this.comboText = this.add.text(0, 30, "", Kit.style(34, "#ffcf4a", { align: "left" })).setOrigin(0, 0).setAlpha(0);
      this.livesBox = this.add.container(30, 124);
      hud.add([this.scoreText, this.bestText, this.comboText, this.livesBox]);
      this.refreshLives();
    }

    // ---------------- Nova Bomb ----------------
    buildBomb() {
      const R = 46;
      const c = this.bombBtn = this.add.container(0, 0).setDepth(42);
      const bg = this.add.circle(0, 0, R + 6, 0x0b0d1c, 0.65).setStrokeStyle(3, 0xffffff, 0.25);
      const ring = this.add.graphics();
      const ic = this.add.image(0, 0, "ss", F("powerupRed_star")).setScale(1.25);
      const lbl = Kit.text(this, 0, R + 24, "NOVA", 18, "#ffcf4a").setAlpha(0.8);
      c.add([bg, ring, ic, lbl]);
      c.ring = ring; c.ic = ic; c.R = R;
      Kit.anchor(this, c, 1, -84, 1, -110);
      bg.setInteractive(new Phaser.Geom.Circle(R + 6, R + 6, R + 30), Phaser.Geom.Circle.Contains);
      bg.on("pointerdown", () => this.novaBomb());
      this.paintBomb();
    }

    paintBomb() {
      const c = this.bombBtn; if (!c) return;
      const full = this.bombCharge >= 1;
      c.ring.clear();
      c.ring.lineStyle(7, 0xffffff, 0.15).strokeCircle(0, 0, c.R);
      c.ring.lineStyle(7, full ? 0xffcf4a : 0xe5534b, 1).beginPath();
      c.ring.arc(0, 0, c.R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, this.bombCharge), false); c.ring.strokePath();
      c.ic.setAlpha(full ? 1 : 0.35);
      if (full && !c.pulse) c.pulse = this.tweens.add({ targets: c.ic, scale: { from: 1.25, to: 1.5 }, yoyo: true, repeat: -1, duration: 420 });
      if (!full && c.pulse) { c.pulse.stop(); c.pulse = null; c.ic.setScale(1.25); }
    }

    chargeBomb(n) {
      if (this.bombCharge >= 1) return;
      this.bombCharge = Math.min(1, this.bombCharge + n);
      if (this.bombCharge >= 1) { Kit.sfx(this, "powerup", { volume: 0.6, rate: 1.3 }); Kit.floatText(this, this.bombBtn.x, this.bombBtn.y - 80, "NOVA READY", "#ffcf4a", 26); }
      this.paintBomb();
    }

    novaBomb() {
      if (this.state !== "play" || !this.alive || this.bombCharge < 1) return;
      this.bombCharge = 0; this.bombs++;
      this.paintBomb();
      Kit.sfx(this, "bigboom", { volume: 0.9 });
      Arcade.vibrate([30, 30, 80]);
      this.cameras.main.flash(320, 255, 230, 180);
      this.cameras.main.shake(380, 0.012);
      const ring = this.add.circle(this.player.x, this.player.y, 30, 0xffe9a8, 0.5).setDepth(39).setStrokeStyle(10, 0xffffff, 0.9);
      this.tweens.add({ targets: ring, scale: Math.max(W, H) / 20, alpha: 0, duration: 650, ease: "Cubic.Out", onComplete: () => ring.destroy() });
      this.eBullets.forEach((b) => this.free(b.spr)); this.eBullets = [];
      const k0 = this.kills;
      this.enemies.slice().forEach((e) => {
        if (!this.enemies.includes(e) || e.spr.y < -40) return;
        if (e.type === "boss") { if (e.state !== "enter") this.damageEnemy(e, Math.ceil(e.maxHp * 0.15), -1); }
        else this.damageEnemy(e, 999, -1);
      });
      Arcade.trophies.report("space-shooter", { type: "bomb", hits: this.kills - k0 });
    }

    refreshLives() {
      this.livesBox.removeAll(true);
      for (let i = 0; i < this.lives; i++) this.livesBox.add(this.add.image(i * 40, 0, "ss", F(this.ship.life)).setOrigin(0, 0.5).setScale(0.9));
      const d = this.lives >= 3 ? 0 : this.lives === 2 ? 1 : 3;
      this.damage.setVisible(d > 0).setFrame(F(this.ship.dmg + Math.max(1, d)));
    }

    addScore(n, x, y) {
      const mult = 1 + Math.min(4, Math.floor(this.combo / 6));
      const pts = n * mult;
      this.score += pts;
      this.scoreText.setText(this.score.toLocaleString());
      if (x !== undefined) Kit.floatText(this, x, y, "+" + pts, mult > 1 ? "#ffcf4a" : "#ffffff", 26);
    }

    bumpCombo() {
      this.combo++; this.comboT = 1.6;
      const mult = 1 + Math.min(4, Math.floor(this.combo / 6));
      if (mult > 1) {
        const changed = this.comboText.text !== "x" + mult;
        this.comboText.setText("x" + mult).setAlpha(1);
        this.comboText.x = this.scoreText.x + this.scoreText.width + 16;
        if (changed) this.tweens.add({ targets: this.comboText, scale: { from: 1.6, to: 1 }, duration: 260, ease: "Back.Out" });
      }
    }

    // ---------------- Waves ----------------
    banner(text, sub, color) {
      const c = this.add.container(W / 2, H * 0.36).setDepth(45);
      const a = Kit.text(this, 0, 0, text, 64, color || "#ffffff").setShadow(0, 6, "#000000", 0, false, true);
      c.add(a);
      if (sub) c.add(Kit.text(this, 0, 62, sub, 26, "#9aa3d6"));
      c.setAlpha(0).setScale(0.7);
      this.tweens.add({ targets: c, alpha: 1, scale: 1, duration: 300, ease: "Back.Out", yoyo: true, hold: 1100, onComplete: () => c.destroy() });
    }

    nextWave() {
      if (this.state !== "play") return;
      this.wave++;
      const n = this.wave;
      const boss = n % 5 === 0;
      this.spawnQueue = [];
      this.waveActive = true;
      if (boss) {
        Kit.sfx(this, "warning", { volume: 0.8 });
        Kit.music(this, "boss", 0.45);
        this.banner("WARNING", "Boss approaching", "#e5534b");
        this.spawnQueue.push({ t: 2.2, fn: () => this.spawnBoss() });
      } else {
        Kit.sfx(this, "wave", { volume: 0.6 });
        this.banner("WAVE " + n, n === 1 ? "Drag to fly · collect power-ups" : null);
        const groups = Math.min(3 + Math.floor(n * 0.7), 10);
        let t = 1.6;
        const pool = ["line", "vee", "weave"];
        if (n >= 2) pool.push("divers", "meteors");
        if (n >= 3) pool.push("gunner", "line");
        if (n >= 4) pool.push("elite", "divers");
        if (n >= 7) pool.push("gunner", "elite");
        for (let i = 0; i < groups; i++) {
          const g = pick(pool);
          this.spawnQueue.push({ t, fn: () => this.spawnGroup(g) });
          t += Math.max(1.1, 2.4 - n * 0.08) + rand(0, 0.6);
        }
      }
      this.waveT = 0;
    }

    spawnGroup(g) {
      const n = this.wave;
      const margin = 70;
      if (g === "line") {
        const count = 5, gap = Math.min(120, (W - 2 * margin) / (count - 1));
        const x0 = W / 2 - gap * (count - 1) / 2;
        for (let i = 0; i < count; i++) this.addEnemy("scout", x0 + i * gap, -60 - (i % 2) * 40);
      } else if (g === "vee") {
        const cx = rand(200, W - 200);
        for (let i = 0; i < 5; i++) this.addEnemy("scout", cx + (i - 2) * 80, -60 - Math.abs(i - 2) * 70);
      } else if (g === "weave") {
        const x = rand(160, W - 160);
        for (let i = 0; i < 4; i++) this.addEnemy("weaver", x, -60 - i * 110, { phase: i * 0.6 });
      } else if (g === "divers") {
        for (let i = 0; i < 3; i++) this.addEnemy("diver", rand(margin, W - margin), -60 - i * 90);
      } else if (g === "gunner") {
        const k = n >= 6 ? 2 : 1;
        for (let i = 0; i < k; i++) this.addEnemy("gunner", k === 1 ? rand(180, W - 180) : (i ? W * 0.72 : W * 0.28), -80);
      } else if (g === "elite") {
        this.addEnemy("elite", rand(180, W - 180), -100);
      } else if (g === "meteors") {
        for (let i = 0; i < 2 + (n > 5 ? 1 : 0); i++) this.addMeteor("big", rand(80, W - 80), -100 - i * 160, rand(-60, 60), rand(120, 190));
      }
    }

    addEnemy(type, x, y, extra) {
      const d = ENEMY[type];
      const spr = this.spawnImg(d.atlas || "ss", d.atlas ? d.frame : F(d.frame), this.layerEnemy).setScale(d.scale);
      spr.setPosition(x, y);
      const hpScale = 1 + Math.max(0, this.wave - 5) * 0.08;
      const e = Object.assign({ type, spr, hp: Math.ceil(d.hp * hpScale), r: d.r, pts: d.pts, t: 0, baseX: x, phase: 0, fireT: rand(0.8, 2.2), targetY: rand(170, 380), state: "enter" }, extra || {});
      this.enemies.push(e);
      return e;
    }

    addMeteor(size, x, y, vx, vy) {
      const d = METEOR[size];
      const spr = this.spawnImg("ss", F(pick(d.frames)), this.layerMeteor);
      spr.setPosition(x, y);
      this.enemies.push({ type: "meteor", size, spr, hp: d.hp, r: d.r, pts: d.pts, vx, vy, spin: rand(-2, 2), t: 0 });
    }

    spawnBoss() {
      const b = this.addEnemy("boss", W / 2, -180);
      const tier = Math.floor(this.wave / 5);
      const hull = BOSSES[(tier - 1) % BOSSES.length];
      b.spr.setTexture("ssx", hull.frame).setScale(hull.scale);
      if (hull.tint) b.spr.setTint(hull.tint);
      b.tintBase = hull.tint || null; b.patterns = tier >= 2 ? 4 : 3;
      b.hp = b.maxHp = 160 + (tier - 1) * 90;
      b.targetY = 230; b.pattern = 0; b.fireT = 1.5;
      this.bossAlive = true;
      // HP bar
      const bar = this.bossBar = this.add.container(W / 2, 150).setDepth(41);
      Kit.anchor(this, bar, 0.5, 0);
      const bw = Math.min(W - 160, 460);
      bar.add(this.add.rectangle(0, 0, bw + 8, 22, 0x0b0d1c, 0.8).setStrokeStyle(3, 0xffffff, 0.6));
      bar.fill = this.add.rectangle(-bw / 2, 0, bw, 14, 0xe5534b).setOrigin(0, 0.5);
      bar.bw = bw;
      bar.add([bar.fill, Kit.text(this, 0, -30, hull.name, 20, "#ffffff")]);
      bar.setAlpha(0);
      this.tweens.add({ targets: bar, alpha: 1, duration: 400 });
      this.boss = b;
    }

    // ---------------- Shooting ----------------
    firePlayer() {
      const s = this.ship, x = this.player.x, y = this.player.y - 40;
      const L = this.level;
      const shots = [];
      if (L === 1) shots.push([0, 0]);
      else if (L === 2) shots.push([-14, 0], [14, 0]);
      else if (L === 3) shots.push([0, 0], [-18, -0.16], [18, 0.16]);
      else shots.push([-10, 0], [10, 0], [-22, -0.2], [22, 0.2], [-30, -0.42], [30, 0.42]);
      if (L >= 5) shots.splice(4, 2); // level 5 trades the wide pair for fire-rate
      for (const [ox, ang] of shots) {
        const b = this.spawnImg("ss", F(s.laser), this.layerBullet);
        b.setPosition(x + ox, y).setRotation(ang).setScale(0.9);
        this.pBullets.push({ spr: b, vx: Math.sin(ang) * 1150, vy: -Math.cos(ang) * 1150 });
      }
      Kit.sfx(this, "shoot", { volume: 0.22, detune: rand(-60, 60) });
    }

    enemyShot(x, y, angle, speed, frame) {
      const b = this.spawnImg("ss", F(frame || "laserRed02"), this.layerBullet);
      b.setPosition(x, y).setRotation(angle - Math.PI / 2).setScale(0.85);
      this.eBullets.push({ spr: b, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, r: 9 });
    }

    aimAt(e) { return Math.atan2(this.player.y - e.spr.y, this.player.x - e.spr.x); }

    // ---------------- Update ----------------
    update(time, delta) {
      const dt = Math.min(delta, 50) / 1000;
      // background always drifts
      this.bgA.tilePositionY -= 20 * dt; this.bgB.tilePositionY -= 20 * dt;
      for (const st of this.stars) {
        st.y += st.speed * dt * (this.state === "play" ? 1 : 0.6);
        if (st.y > H + 10) { st.y = -10; st.x = rand(0, W); }
      }
      this.flame.setPosition(this.player.x, this.player.y + 48 * this.player.scaleY / 0.78);
      this.flame.setScale(1.2 * this.player.scaleX / 0.78, (1.1 + Math.sin(time / 40) * 0.12) * this.player.scaleY / 0.78);
      this.damage.setPosition(this.player.x, this.player.y);
      this.shieldSpr.setPosition(this.player.x, this.player.y - 4);
      if (this.state === "title") {
        this.player.y = this.titleShipY + Math.sin(time / 400) * 10;
        this.flame.setVisible(true);
        return;
      }
      if (this.state !== "play" && this.state !== "over") return;
      this.updatePlayer(dt);
      this.updateWave(dt);
      this.updateEnemies(dt);
      this.updateBullets(dt);
      this.updatePowerups(dt);
      if (this.comboT > 0) {
        this.comboT -= dt;
        if (this.comboT <= 0) { this.combo = 0; this.tweens.add({ targets: this.comboText, alpha: 0, duration: 300 }); this.comboText.setText(""); }
      }
    }

    updatePlayer(dt) {
      const p = this.player;
      if (!this.alive) return;
      if (this.keys) {
        const k = this.keys, sp = 560 * dt;
        if (k.LEFT.isDown || k.A.isDown) p.x -= sp;
        if (k.RIGHT.isDown || k.D.isDown) p.x += sp;
        if (k.UP.isDown || k.W.isDown) p.y -= sp;
        if (k.DOWN.isDown || k.S.isDown) p.y += sp;
        p.x = clamp(p.x, 36, W - 36); p.y = clamp(p.y, 140, H - 50);
      }
      if (this.invuln > 0) {
        this.invuln -= dt;
        const a = this.invuln > 0 ? (Math.floor(this.invuln * 12) % 2 ? 0.35 : 1) : 1;
        p.setAlpha(a); this.damage.setAlpha(a);
      }
      this.fireT -= dt;
      if (this.fireT <= 0 && this.state === "play") {
        this.fireT = this.level >= 5 ? 0.12 : 0.17;
        this.firePlayer();
      }
      if (this.shieldLv > 0) this.shieldSpr.setAlpha(0.65 + Math.sin(this.time.now / 160) * 0.2);
    }

    updateWave(dt) {
      if (!this.waveActive) return;
      this.waveT += dt;
      while (this.spawnQueue.length && this.spawnQueue[0].t <= this.waveT) this.spawnQueue.shift().fn();
      if (!this.spawnQueue.length && !this.enemies.length && this.state === "play") {
        this.waveActive = false;
        if (this.alive) this.addScore(100 * this.wave, W / 2, H * 0.45);
        this.time.delayedCall(1300, () => this.nextWave());
      }
    }

    updateEnemies(dt) {
      const px = this.player.x, py = this.player.y;
      const fireScale = 1 + Math.min(1.2, this.wave * 0.06);
      const bulletSpeed = Math.min(300 + this.wave * 12, 470);
      for (let i = this.enemies.length - 1; i >= 0; i--) {
        const e = this.enemies[i], s = e.spr;
        e.t += dt;
        switch (e.type) {
          case "meteor":
            s.x += e.vx * dt; s.y += e.vy * dt; s.rotation += e.spin * dt;
            if (s.x < -60 || s.x > W + 60) e.vx *= -1;
            break;
          case "scout":
            s.y += 250 * dt;
            e.fireT -= dt * fireScale;
            if (e.fireT <= 0 && s.y > 60 && s.y < py - 200) { e.fireT = rand(2.5, 4.5); if (Math.random() < 0.55) this.enemyShot(s.x, s.y + 30, Math.PI / 2, bulletSpeed); }
            break;
          case "weaver":
            s.y += 170 * dt;
            s.x = e.baseX + Math.sin(e.t * 2.4 + e.phase) * 150;
            s.rotation = Math.cos(e.t * 2.4 + e.phase) * -0.35;
            e.fireT -= dt * fireScale;
            if (e.fireT <= 0 && s.y > 60) { e.fireT = rand(2.2, 3.6); this.enemyShot(s.x, s.y + 30, this.aimAt(e), bulletSpeed); }
            break;
          case "diver":
            if (e.state === "enter") {
              s.y += (e.targetY - s.y) * Math.min(1, dt * 2.5);
              if (Math.abs(s.y - e.targetY) < 6) { e.state = "aim"; e.wait = 0.55; }
            } else if (e.state === "aim") {
              e.wait -= dt;
              const a = this.aimAt(e);
              s.rotation = a - Math.PI / 2;
              if (e.wait <= 0) { e.state = "dive"; e.vx = Math.cos(a) * 560; e.vy = Math.sin(a) * 560; Kit.sfx(this, "eshoot", { volume: 0.25, rate: 0.7 }); }
            } else {
              s.x += e.vx * dt; s.y += e.vy * dt;
            }
            break;
          case "gunner":
          case "elite": {
            if (e.state === "enter") {
              s.y += (e.targetY - s.y) * Math.min(1, dt * 2);
              if (Math.abs(s.y - e.targetY) < 6) e.state = "fight";
            } else if (e.state === "fight") {
              s.x = clamp(e.baseX + Math.sin(e.t * 0.9) * 160, 70, W - 70);
              if (e.t > (e.type === "elite" ? 16 : 11)) e.state = "leave";
            } else s.y += 200 * dt;
            e.fireT -= dt * fireScale;
            if (e.fireT <= 0 && e.state === "fight") {
              if (e.type === "gunner") {
                e.fireT = 2.3;
                for (let k = 0; k < 3; k++) this.time.delayedCall(k * 140, () => { if (this.enemies.includes(e) && this.state === "play") this.enemyShot(s.x, s.y + 36, this.aimAt(e), bulletSpeed + 40); });
              } else {
                e.fireT = 2.6;
                const base = this.aimAt(e);
                for (let k = -2; k <= 2; k++) this.enemyShot(s.x, s.y + 40, base + k * 0.22, bulletSpeed, "laserRed08");
              }
              Kit.sfx(this, "eshoot", { volume: 0.3 });
            }
            break;
          }
          case "boss":
            this.updateBoss(e, dt, bulletSpeed);
            break;
        }
        // collide with player
        if (this.alive && this.invuln <= 0) {
          const dx = s.x - px, dy = s.y - py, rr = e.r * 0.8 + 22;
          if (dx * dx + dy * dy < rr * rr) {
            this.hurtPlayer();
            if (e.type !== "boss") this.damageEnemy(e, 99, i);
            continue;
          }
        }
        if (s.y > H + 120 || (e.type === "diver" && (s.x < -100 || s.x > W + 100))) this.removeEnemy(i);
      }
    }

    updateBoss(e, dt, speed) {
      const s = e.spr;
      if (e.state === "enter") {
        s.y += (e.targetY - s.y) * Math.min(1, dt * 1.2);
        if (Math.abs(s.y - e.targetY) < 4) e.state = "fight";
        return;
      }
      s.x = W / 2 + Math.sin(e.t * 0.6) * (W / 2 - 140);
      s.y = e.targetY + Math.sin(e.t * 1.3) * 30;
      const rage = e.hp < e.maxHp * 0.4 ? 1.45 : 1;
      e.fireT -= dt * rage;
      if (e.fireT > 0) return;
      e.pattern = (e.pattern + 1) % (e.patterns || 3);
      Kit.sfx(this, "eshoot", { volume: 0.4, rate: 0.8 });
      if (e.pattern === 0) { // ring
        const n = 14, off = rand(0, 1);
        for (let k = 0; k < n; k++) this.enemyShot(s.x, s.y + 40, (k + off) / n * Math.PI * 2, speed * 0.8, "laserRed08");
        e.fireT = 2.0;
      } else if (e.pattern === 1) { // aimed stream
        for (let k = 0; k < 6; k++) this.time.delayedCall(k * 110, () => { if (this.enemies.includes(e) && this.state === "play") this.enemyShot(s.x + (k % 2 ? 50 : -50), s.y + 60, this.aimAt(e), speed + 80); });
        e.fireT = 1.8;
      } else if (e.pattern === 3) { // twin spiral
        for (let k = 0; k < 16; k++) this.time.delayedCall(k * 70, () => {
          if (!this.enemies.includes(e) || this.state !== "play") return;
          const a = e.t * 2.4 + k * 0.42;
          this.enemyShot(s.x, s.y + 30, a, speed * 0.75, "laserRed08");
          this.enemyShot(s.x, s.y + 30, a + Math.PI, speed * 0.75, "laserRed08");
        });
        e.fireT = 2.2;
      } else { // fan
        const base = Math.PI / 2;
        for (let k = -4; k <= 4; k++) this.enemyShot(s.x, s.y + 60, base + k * 0.16, speed);
        e.fireT = 1.7;
      }
    }

    updateBullets(dt) {
      for (let i = this.pBullets.length - 1; i >= 0; i--) {
        const b = this.pBullets[i], s = b.spr;
        s.x += b.vx * dt; s.y += b.vy * dt;
        let hit = false;
        for (let j = this.enemies.length - 1; j >= 0; j--) {
          const e = this.enemies[j], es = e.spr;
          if (e.state === "enter" && e.type === "boss") continue;
          const dx = es.x - s.x, dy = es.y - s.y;
          if (dx * dx + dy * dy < (e.r + 8) * (e.r + 8)) {
            this.spark(s.x, s.y - 10);
            this.damageEnemy(e, 1, j);
            hit = true; break;
          }
        }
        if (hit || s.y < -60 || s.x < -40 || s.x > W + 40) { this.free(s); this.pBullets.splice(i, 1); }
      }
      const px = this.player.x, py = this.player.y;
      for (let i = this.eBullets.length - 1; i >= 0; i--) {
        const b = this.eBullets[i], s = b.spr;
        s.x += b.vx * dt; s.y += b.vy * dt;
        let gone = s.y > H + 40 || s.y < -60 || s.x < -40 || s.x > W + 40;
        if (!gone && this.alive && this.invuln <= 0) {
          const dx = s.x - px, dy = s.y - py, rr = this.shieldLv > 0 ? 50 : 20;
          if (dx * dx + dy * dy < (rr + b.r) * (rr + b.r)) { this.hurtPlayer(); gone = true; }
        }
        if (gone) { this.free(s); this.eBullets.splice(i, 1); }
      }
    }

    spark(x, y) {
      const sp = this.spawnImg("ss", F(this.ship.spark), this.layerFx).setPosition(x, y).setScale(0.6).setAngle(rand(0, 90));
      this.tweens.add({ targets: sp, scale: 0.9, alpha: 0, duration: 120, onComplete: () => this.free(sp) });
    }

    explode(x, y, size, sonic) {
      const ex = this.add.sprite(x, y, sonic ? "exs" : "exr").setScale(size).setDepth(30);
      this.layerFx.add(ex);
      ex.play(sonic ? "exS" : "exR");
      ex.once("animationcomplete", () => ex.destroy());
    }

    damageEnemy(e, dmg, idx) {
      e.hp -= dmg;
      if (e.hp > 0) {
        e.spr.setTintFill(0xffffff);
        this.time.delayedCall(50, () => { if (e.spr.active) { e.spr.clearTint(); if (e.tintBase) e.spr.setTint(e.tintBase); } });
        if (e.type === "boss") {
          this.bossBar.fill.width = this.bossBar.bw * Math.max(0, e.hp / e.maxHp);
          if (Math.random() < 0.15) Kit.sfx(this, "clink", { volume: 0.3 });
        }
        return;
      }
      const s = e.spr;
      this.kills++;
      if (e.type !== "boss") this.chargeBomb(e.type === "meteor" ? 0.02 : e.type === "elite" || e.type === "gunner" ? 0.08 : 0.04);
      this.bumpCombo();
      this.addScore(e.pts, s.x, s.y - 30);
      if (e.type === "meteor") {
        Kit.sfx(this, "clink", { volume: 0.5, rate: e.size === "big" ? 0.7 : 1.1 });
        this.explode(s.x, s.y, e.size === "big" ? 0.7 : 0.4);
        if (e.size !== "small") {
          const next = e.size === "big" ? "med" : "small";
          for (let k = 0; k < 2; k++) this.addMeteor(next, s.x + (k ? 20 : -20), s.y, (k ? 1 : -1) * rand(60, 140), e.vy * rand(0.9, 1.2));
        }
        if (Math.random() < 0.05) this.dropPower(s.x, s.y);
      } else if (e.type === "boss") {
        this.killBoss(e);
      } else {
        const big = e.type === "elite" || e.type === "gunner";
        Kit.sfx(this, "boom", { volume: big ? 0.8 : 0.55, detune: rand(-100, 100) });
        this.explode(s.x, s.y, big ? 0.9 : 0.6);
        if (big) this.cameras.main.shake(120, 0.006);
        const chance = e.type === "elite" ? 0.6 : e.type === "gunner" ? 0.35 : 0.07;
        if (Math.random() < chance) this.dropPower(s.x, s.y);
      }
      this.removeEnemy(this.enemies.indexOf(e));
    }

    removeEnemy(i) {
      if (i < 0) return;
      const e = this.enemies[i];
      this.free(e.spr);
      this.enemies.splice(i, 1);
    }

    killBoss(e) {
      const s = e.spr;
      this.bossAlive = false;
      Kit.sfx(this, "bigboom");
      Arcade.vibrate([60, 40, 120]);
      this.cameras.main.shake(700, 0.015);
      this.cameras.main.flash(250, 255, 240, 200);
      for (let k = 0; k < 7; k++) this.time.delayedCall(k * 120, () => this.explode(s.x + rand(-90, 90), s.y + rand(-60, 60), rand(0.8, 1.4), k % 2 === 0));
      this.eBullets.forEach((b) => this.free(b.spr)); this.eBullets = [];
      ["bolt", "shield", "life"].forEach((t, k) => this.dropPower(s.x + (k - 1) * 70, s.y, t));
      if (this.bossBar) { const bar = this.bossBar; this.bossBar = null; this.tweens.add({ targets: bar, alpha: 0, duration: 400, onComplete: () => bar.destroy() }); }
      this.banner("SECTOR CLEAR", "+5,000", "#4cc26a");
      Kit.music(this, "music", 0.4);
      // new sector colour
      this.bgIndex = (this.bgIndex + 1) % BGS.length;
      this.bgB.setTexture(BGS[this.bgIndex]).setAlpha(0);
      this.tweens.add({ targets: this.bgB, alpha: 1, duration: 1500, onComplete: () => { this.bgA.setTexture(BGS[this.bgIndex]); this.bgB.setAlpha(0); } });
    }

    dropPower(x, y, type) {
      if (!type) {
        const r = Math.random();
        type = r < 0.42 ? "bolt" : r < 0.68 ? "shield" : r < 0.8 ? "life" : "star";
        if (type === "life" && this.lives >= 5) type = "star";
        if (type === "bolt" && this.level >= 5) type = "star";
      }
      const spr = this.spawnImg("ss", F(POWER[type].frame), this.layerFx).setPosition(x, y).setScale(0.9);
      this.powerups.push({ spr, type, vy: 150, t: 0 });
    }

    updatePowerups(dt) {
      const px = this.player.x, py = this.player.y;
      for (let i = this.powerups.length - 1; i >= 0; i--) {
        const p = this.powerups[i], s = p.spr;
        p.t += dt;
        s.y += p.vy * dt;
        s.setScale(0.9 + Math.sin(p.t * 6) * 0.08);
        const dx = px - s.x, dy = py - s.y, d = Math.hypot(dx, dy);
        if (this.alive && d < 160) { s.x += (dx / d) * 420 * dt; s.y += (dy / d) * 420 * dt; }
        if (this.alive && d < 46) { this.collect(p); this.free(s); this.powerups.splice(i, 1); continue; }
        if (s.y > H + 40) { this.free(s); this.powerups.splice(i, 1); }
      }
    }

    collect(p) {
      const x = p.spr.x, y = p.spr.y;
      Arcade.vibrate(15);
      if (p.type === "bolt") {
        if (this.level < 5) { this.level++; Kit.floatText(this, x, y - 20, this.level === 5 ? "MAX POWER" : "POWER UP", "#5ec7ff", 28); }
        else this.addScore(250, x, y - 20);
        Kit.sfx(this, "powerup", { volume: 0.7 });
      } else if (p.type === "shield") {
        this.shieldLv = 3; this.updateShield();
        Kit.sfx(this, "shield", { volume: 0.7 });
        Kit.floatText(this, x, y - 20, "SHIELD", "#4cc26a", 28);
      } else if (p.type === "life") {
        this.lives = Math.min(5, this.lives + 1); this.refreshLives();
        Kit.sfx(this, "lifeup", { volume: 0.7 });
        Kit.floatText(this, x, y - 20, "1UP", "#e5534b", 30);
      } else {
        this.addScore(500, x, y - 20);
        Kit.sfx(this, "powerup", { volume: 0.6, rate: 1.3 });
      }
    }

    updateShield() {
      this.shieldSpr.setVisible(this.shieldLv > 0);
      if (this.shieldLv > 0) this.shieldSpr.setFrame(F("shield" + this.shieldLv));
    }

    hurtPlayer() {
      if (!this.alive || this.invuln > 0 || this.state !== "play") return;
      if (this.shieldLv > 0) {
        this.shieldLv--; this.updateShield();
        this.invuln = 0.6;
        Kit.sfx(this, "shieldhit", { volume: 0.7 });
        Arcade.vibrate(25);
        this.tweens.add({ targets: this.shieldSpr, scale: { from: 1.05, to: 0.8 }, duration: 200 });
        return;
      }
      this.lives--;
      this.alive = false;
      this.combo = 0; this.comboT = 0; this.comboText.setText("").setAlpha(0);
      Kit.sfx(this, "hurt");
      Kit.sfx(this, "boom", { volume: 0.9, rate: 0.8 });
      Arcade.vibrate([50, 40, 80]);
      this.cameras.main.shake(320, 0.014);
      this.explode(this.player.x, this.player.y, 1.1, true);
      this.player.setVisible(false); this.flame.setVisible(false); this.damage.setVisible(false);
      this.level = Math.max(1, this.level - 1);
      this.refreshLives();
      if (this.lives <= 0) { this.time.delayedCall(1400, () => this.gameOver()); return; }
      this.time.delayedCall(1100, () => {
        if (this.state !== "play") return;
        this.player.setVisible(true).setPosition(W / 2, H + 80); this.flame.setVisible(true);
        this.refreshLives();
        this.tweens.add({ targets: this.player, y: H * 0.78, duration: 600, ease: "Cubic.Out" });
        this.alive = true; this.invuln = 2.6; this.dragId = null;
      });
    }

    gameOver() {
      if (this.state !== "play") return;
      this.state = "over";
      if (this.pauseBtn) this.pauseBtn.setVisible(false);
      const newBest = this.score > 0 && store.best("best", this.score);
      Arcade.trophies.report("space-shooter", { type: "over", score: this.score, wave: this.wave, kills: this.kills });
      const before = SHIPS.filter((s) => this.best >= s.need).length;
      if (newBest) this.best = this.score;
      const unlocked = SHIPS.filter((s) => this.best >= s.need).length > before;
      Kit.stopMusic();
      Kit.sfx(this, newBest ? "record" : "gameover", { volume: 0.8 });
      Kit.results(this, {
        title: "Game Over",
        badge: unlocked ? "New ship unlocked!" : newBest ? "New high score!" : null,
        lines: [["Score", this.score.toLocaleString()], ["Wave", this.wave], ["Kills", this.kills], ["High score", this.best.toLocaleString()]],
        buttons: [
          { label: "Play again", color: "green", icon: "return", sfx: "ui-confirm", onClick: () => { Kit.music(this, "music", 0.4); this.scene.restart({ skipTitle: true }); } },
          { label: "Hangar", color: "blue", icon: "menuGrid", onClick: () => { Kit.music(this, "music", 0.4); this.scene.restart({ skipTitle: false }); } },
        ],
      });
    }
  }

  Kit.boot({ id: "space-shooter", orientation: "portrait", width: W, height: H, backgroundColor: "#1a1030", scenes: [Preload, Game] });
})();
