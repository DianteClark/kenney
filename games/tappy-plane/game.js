/* Tappy Plane – Kenney Arcade */
(function () {
  "use strict";
  let W = 1280, H = 720;           // live game size (Scale.EXPAND fills any phone)
  const WORLD = 1.5;               // Tappy Plane art is drawn for 800x480; scale it to 720p
  let GROUND_LINE = H - 72;        // where the plane touches the ground
  let ROCK_BASE = H - 30;          // rock bases hide behind the ground strip
  const GRAVITY = 1900, FLAP = -560, MAX_FALL = 900;
  const PLANE_R = 25;              // forgiving collision radius
  const store = Arcade.store("tappy-plane");

  const BIOMES = [
    { name: "Meadow", rock: "rockGrass", ground: "groundGrass", tint: 0xffffff },
    { name: "Canyon", rock: "rock", ground: "groundDirt", tint: 0xfff0db },
    { name: "Highlands", rock: "rock", ground: "groundRock", tint: 0xf2f2f2 },
    { name: "Snowfield", rock: "rockSnow", ground: "groundSnow", tint: 0xe8f3ff },
    { name: "Glacier", rock: "rockIce", ground: "groundIce", tint: 0xd9ecff },
  ];
  const BIOME_EVERY = 12;
  const PLANES = [
    { color: "Yellow", need: 0 }, { color: "Blue", need: 10 },
    { color: "Green", need: 25 }, { color: "Red", need: 50 },
  ];
  const MEDALS = [{ at: 50, frame: "medalGold.png" }, { at: 25, frame: "medalSilver.png" }, { at: 10, frame: "medalBronze.png" }];
  const STARS = [{ frame: "starGold.png", value: 3, w: 0.15 }, { frame: "starSilver.png", value: 2, w: 0.3 }, { frame: "starBronze.png", value: 1, w: 1 }];

  // Collision outlines measured from the art (unscaled pixels, origin top-left, 108x239)
  const POLY_UP = [[63, 0], [70, 0], [107, 236], [0, 236]];
  const POLY_DOWN = [[0, 0], [107, 0], [64, 236], [62, 236]];

  const lerp = (a, b, t) => a + (b - a) * t;
  const rand = Phaser.Math.FloatBetween;

  function circleHitsPoly(cx, cy, r, pts) {
    // inside test
    let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const xi = pts[i][0], yi = pts[i][1], xj = pts[j][0], yj = pts[j][1];
      if ((yi > cy) !== (yj > cy) && cx < ((xj - xi) * (cy - yi)) / (yj - yi) + xi) inside = !inside;
    }
    if (inside) return true;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const ax = pts[j][0], ay = pts[j][1], bx = pts[i][0], by = pts[i][1];
      const dx = bx - ax, dy = by - ay;
      const t = Phaser.Math.Clamp(((cx - ax) * dx + (cy - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
      const px = ax + t * dx - cx, py = ay + t * dy - cy;
      if (px * px + py * py < r * r) return true;
    }
    return false;
  }

  // ------------------------------------------------------------------
  class Preload extends Phaser.Scene {
    constructor() { super("Preload"); }
    preload() {
      Kit.preloadShared(this);
      this.load.atlasXML("tp", "assets/sheet.png", "assets/sheet.xml");
      [1, 3, 4, 6, 8].forEach((i) => this.load.image("cloud" + i, `assets/cloud${i}.png`));
      ["flap", "point", "star", "crash", "thud", "woosh", "gameover", "record", "music"].forEach((k) => this.load.audio(k, `assets/${k}.mp3`));
    }
    create() {
      PLANES.forEach((p) => this.anims.create({
        key: "fly" + p.color,
        frames: [1, 2, 3, 2].map((n) => ({ key: "tp", frame: `plane${p.color}${n}.png` })),
        frameRate: 16, repeat: -1,
      }));
      this.scene.start("Play");
    }
  }

  // ------------------------------------------------------------------
  class Play extends Phaser.Scene {
    constructor() { super("Play"); }
    init(data) { this.skipTitle = !!(data && data.skipTitle); }

    create() {
      W = this.scale.width; H = this.scale.height;
      GROUND_LINE = H - 72; ROCK_BASE = H - 30;
      this.state = "title";
      this.speed = 0;
      this.score = 0; this.starsGot = 0;
      this.biome = 0; this.obstacles = []; this.stars = [];
      this.powerups = []; this.shield = false; this.invuln = 0; this.magnetT = 0; this.saves = 0; this.magnetStars = 0; this.bubble = null;
      this.makePowerTextures();
      this.nextSpawn = 0; this.puffTimer = 0;
      this._leaving = false;
      this.landed = false; this.pauseBtn = null; this.titleUI = null; this.readyUI = null; this.cornerUI = null;
      this.best = store.get("best", 0);
      this.planeIndex = Math.min(store.get("plane", 0), this.unlockedCount() - 1);

      // Background layers
      this.sky = this.add.rectangle(0, 0, W, H, 0xd5edf7).setOrigin(0);
      this.bg = this.add.tileSprite(0, H, W, 720, "tp", "background.png").setOrigin(0, 1).setTileScale(WORLD, WORLD);
      this.clouds = [];
      for (let i = 0; i < 6; i++) {
        const c = this.add.image(rand(0, W), rand(40, 300), "cloud" + Phaser.Utils.Array.GetRandom([1, 3, 4, 6, 8]));
        c.setScale(rand(0.9, 1.6)).setAlpha(rand(0.75, 0.95));
        c.par = rand(0.3, 0.55);
        this.clouds.push(c);
      }
      this.rockLayer = this.add.layer();
      this.starLayer = this.add.layer();
      this.fxLayer = this.add.layer();
      // Ground: two strips that leap-frog; each takes the current biome texture when it wraps.
      this.grounds = [0, 1, 2].map((i) => this.add.image(i * (808 * WORLD - 6), H, "tp", BIOMES[0].ground + ".png").setOrigin(0, 1).setScale(WORLD).setDepth(5));

      // Plane
      this.plane = this.add.sprite(W * 0.3, H * 0.45, "tp", "planeYellow1.png").setScale(1.1).setDepth(6);
      this.setPlane(this.planeIndex);
      this.vy = 0;

      // HUD score (number sprites from the pack)
      this.scoreBox = this.add.container(W / 2, 74).setDepth(20).setVisible(false);
      Kit.anchor(this, this.scoreBox, 0.5, 0);
      this.setScore(0, false);
      Kit.onResize(this, (w, h) => {
        W = w;
        this.sky.setSize(w, h);
        this.bg.setSize(w, 720);
      });

      this.input.on("pointerdown", (p, over) => { if (!over.length) this.onTap(); });
      const kb = this.input.keyboard;
      if (kb) ["SPACE", "UP", "W"].forEach((k) => kb.on("keydown-" + k, () => this.onTap()));

      Kit.music(this, "music", 0.35);
      Kit.fadeIn(this);
      if (this.skipTitle) this.toReady(); else this.buildTitle();
    }

    unlockedCount() { return PLANES.filter((p) => this.best >= p.need).length; }

    setPlane(i) {
      this.planeIndex = i;
      this.plane.play("fly" + PLANES[i].color);
    }

    // ---------------- Title ----------------
    buildTitle() {
      const ui = this.titleUI = this.add.container(W / 2, 0).setDepth(30);
      Kit.anchor(this, ui, 0.5, 0);
      const C = 0; // children are laid out relative to the screen centre
      // Logo out of the pack's letter tiles
      const word = "TAPPY PLANE";
      const letters = this.add.container(C, 112);
      let x = 0; const gap = 6, sc = 0.95, imgs = [];
      for (const ch of word) {
        if (ch === " ") { x += 34; continue; }
        const im = this.add.image(x, 0, "tp", `letter${ch}.png`).setScale(sc).setOrigin(0, 0.5);
        imgs.push(im); letters.add(im);
        x += im.width * sc + gap;
      }
      letters.x = C - (x - gap) / 2;
      imgs.forEach((im, i) => {
        im.y = -200;
        this.tweens.add({ targets: im, y: 0, delay: 60 * i, duration: 600, ease: "Back.Out" });
        this.tweens.add({ targets: im, y: -8, delay: 700 + 90 * i, duration: 700, yoyo: true, repeat: -1, ease: "Sine.InOut" });
      });
      ui.add(letters);

      // Plane picker
      this.plane.setPosition(W / 2, H * 0.47);
      const pickY = H * 0.47;
      const left = Kit.iconButton(this, C - 170, pickY, "left", { size: 68, color: "yellow", sfx: "ui-select", onClick: () => this.pick(-1) });
      const right = Kit.iconButton(this, C + 170, pickY, "right", { size: 68, color: "yellow", sfx: "ui-select", onClick: () => this.pick(1) });
      this.pickLabel = Kit.text(this, C, pickY + 84, "", 26, "#3d4a73");
      this.lockIcon = this.add.image(C, pickY, "icon-locked").setTint(0x3d4a73).setScale(0.8).setVisible(false);
      ui.add([left, right, this.pickLabel, this.lockIcon]);

      this.playBtn = Kit.button(this, C, H - 180, { label: "Play", color: "green", icon: "right", w: 300, h: 92, size: 36, sfx: "ui-confirm", onClick: () => this.startFromTitle() });
      ui.add(this.playBtn);
      ui.add(Kit.text(this, C, H - 112, this.best ? `Best  ${this.best}` : "Tap to flap. Don't touch the rocks!", 24, "#3d4a73"));

      const corner = this.cornerUI = this.add.container(0, 0).setDepth(30);
      corner.add(Kit.iconButton(this, 56, 52, "home", { size: 68, color: "grey", sfx: "ui-back", onClick: () => Arcade.home() }));
      corner.add(Kit.anchor(this, Kit.settingToggle(this, 0, 52, "sound", { size: 68, color: "grey" }), 1, -140));
      corner.add(Kit.anchor(this, Kit.settingToggle(this, 0, 52, "music", { size: 68, color: "grey" }), 1, -56));
      this.refreshPick();
    }

    pick(dir) {
      this.setPlane((this.planeIndex + dir + PLANES.length) % PLANES.length);
      this.refreshPick();
      this.tweens.add({ targets: this.plane, scale: { from: 1.35, to: 1.1 }, duration: 250, ease: "Back.Out" });
    }

    refreshPick() {
      const p = PLANES[this.planeIndex];
      const locked = this.best < p.need;
      this.plane.setTint(locked ? 0x333a55 : 0xffffff).setAlpha(locked ? 0.55 : 1);
      this.lockIcon.setVisible(locked);
      this.pickLabel.setText(locked ? `Score ${p.need} to unlock` : `${p.color} plane`);
      this.playBtn.setEnabled(!locked);
      if (!locked) store.set("plane", this.planeIndex);
    }

    startFromTitle() {
      if (this.state !== "title") return;
      Kit.sfx(this, "woosh");
      this.tweens.add({ targets: [this.titleUI, this.cornerUI], alpha: 0, y: -40, duration: 250, onComplete: () => { this.titleUI.destroy(); this.cornerUI.destroy(); } });
      this.tweens.add({ targets: this.plane, x: W * 0.3, y: H * 0.45, duration: 450, ease: "Sine.InOut" });
      this.toReady();
    }

    // ---------------- Ready ----------------
    toReady() {
      this.state = "ready";
      if (this.skipTitle) this.plane.setPosition(W * 0.3, H * 0.45);
      const ui = this.readyUI = this.add.container(0, 0).setDepth(30);
      const title = Kit.anchor(this, this.add.image(W / 2, 150, "tp", "textGetReady.png"), 0.5, 0);
      const px = W * 0.3, py = H * 0.45;
      const tl = this.add.image(px - 150, py, "tp", "tapRight.png");
      const tr = this.add.image(px + 150, py, "tp", "tapLeft.png");
      const hand = this.add.image(px + 10, py + 105, "tp", "tap.png");
      ui.add([title, tl, tr, hand]);
      Kit.popIn(this, title, 150);
      this.tweens.add({ targets: [tl], x: px - 140, yoyo: true, repeat: -1, duration: 420, ease: "Sine.InOut" });
      this.tweens.add({ targets: [tr], x: px + 140, yoyo: true, repeat: -1, duration: 420, ease: "Sine.InOut" });
      // the pack's two hand frames make a little "tap" animation
      this.time.addEvent({ delay: 420, loop: true, callback: () => {
        if (!hand.scene) return;
        const down = hand.frame.name === "tap.png";
        hand.setFrame(down ? "tapTick.png" : "tap.png").setScale(down ? 0.92 : 1);
      } });
      this.pauseBtn = Kit.pauseControls(this, [1, -56], 52, { restart: () => this.scene.restart({ skipTitle: true }) });
      this.readyAt = this.time.now;
    }

    // ---------------- Input ----------------
    onTap() {
      if (this.state === "title") return;
      if (this.state === "ready") {
        if (this.time.now - this.readyAt < 350) return; // avoid the Play tap leaking through
        this.state = "play";
        this.scoreBox.setVisible(true);
        Kit.popIn(this, this.scoreBox);
        this.speed = 300;
        this.nextSpawn = 200;
        this.tweens.add({ targets: this.readyUI, alpha: 0, duration: 200, onComplete: () => this.readyUI.destroy() });
      }
      if (this.state !== "play") return;
      this.vy = FLAP;
      Kit.sfx(this, "flap", { volume: 0.6, detune: rand(-80, 80) });
      this.puff(true);
    }

    // ---------------- Score ----------------
    setScore(v, pop) {
      this.score = v;
      const box = this.scoreBox;
      box.removeAll(true);
      const digits = String(v).split("");
      let x = 0; const imgs = [];
      digits.forEach((d) => { const im = this.add.image(x, 0, "tp", `number${d}.png`).setOrigin(0, 0.5); imgs.push(im); x += im.width - 4; });
      imgs.forEach((im) => { im.x -= (x + 4) / 2; box.add(im); });
      if (pop) this.tweens.add({ targets: box, scale: { from: 1.25, to: 1 }, duration: 220, ease: "Back.Out" });
    }

    // ---------------- World ----------------
    spawn() {
      const d = Math.min(1, this.score / 60);
      const biome = BIOMES[this.biome];
      const x = W + 60;
      const roll = Math.random();
      const pairChance = 0.25 + 0.35 * d;
      const maxSingle = 330 + 120 * d;
      if (roll < pairChance) {
        const gap = lerp(300, 215, d);
        const c = rand(gap / 2 + 90, GROUND_LINE - gap / 2 - 90);
        this.addRock(x, "down", c - gap / 2, biome);
        this.addRock(x, "up", GROUND_LINE - (c + gap / 2), biome);
      } else if (roll < pairChance + (1 - pairChance) / 2) {
        this.addRock(x, "up", rand(200, maxSingle), biome);
      } else {
        this.addRock(x, "down", rand(200, maxSingle), biome);
      }
      // A star floats between this rock and the next one
      if (Math.random() < 0.55) {
        const total = STARS.reduce((a, s) => a + s.w, 0);
        let r = Math.random() * total, pick = STARS[STARS.length - 1];
        for (const s of STARS) { if ((r -= s.w) <= 0) { pick = s; break; } }
        const st = this.add.image(x + this.spacing() / 2 + 81, rand(140, GROUND_LINE - 140), "tp", pick.frame).setScale(1.3);
        st.value = pick.value;
        st.baseY = st.y;
        st.t = rand(0, 6);
        this.starLayer.add(st);
        this.stars.push(st);
      } else if (this.score >= 4 && Math.random() < 0.22 && !this.powerups.length) {
        this.addPowerup(x + this.spacing() / 2 + 81, rand(160, GROUND_LINE - 160));
      }
    }

    // ---------------- Power-ups ----------------
    makePowerTextures() {
      if (this.textures.exists("pu-shield")) return;
      const g = this.make.graphics({ add: false });
      // shield bubble pickup
      g.fillStyle(0x5ec7ff, 0.35).fillCircle(40, 40, 36);
      g.lineStyle(5, 0xffffff, 0.95).strokeCircle(40, 40, 34);
      g.fillStyle(0x2a7fd4, 1).beginPath();
      g.moveTo(40, 18); g.lineTo(58, 25); g.lineTo(56, 44); g.lineTo(40, 60); g.lineTo(24, 44); g.lineTo(22, 25); g.closePath(); g.fillPath();
      g.fillStyle(0xffffff, 0.85).fillRect(37, 26, 6, 24);
      g.generateTexture("pu-shield", 80, 80); g.clear();
      // magnet pickup
      g.fillStyle(0xffcf4a, 0.35).fillCircle(40, 40, 36);
      g.lineStyle(5, 0xffffff, 0.95).strokeCircle(40, 40, 34);
      g.lineStyle(13, 0xe8403f, 1).beginPath(); g.arc(40, 38, 13, 0, Math.PI, false); g.strokePath();
      g.fillStyle(0xe8403f, 1).fillRect(20.5, 22, 13, 16).fillRect(46.5, 22, 13, 16);
      g.fillStyle(0xf2f2f2, 1).fillRect(20.5, 18, 13, 8).fillRect(46.5, 18, 13, 8);
      g.generateTexture("pu-magnet", 80, 80); g.clear();
      // bubble around the plane
      g.fillStyle(0x8fd8ff, 0.22).fillCircle(64, 64, 60);
      g.lineStyle(4, 0xffffff, 0.8).strokeCircle(64, 64, 58);
      g.fillStyle(0xffffff, 0.7).fillEllipse(44, 34, 26, 12);
      g.generateTexture("pu-bubble", 128, 128);
      g.destroy();
    }

    addPowerup(x, y, force) {
      const kind = force || (this.shield ? "magnet" : Math.random() < 0.55 ? "shield" : "magnet");
      const p = this.add.image(x, y, "pu-" + kind).setScale(0.9);
      p.kind = kind; p.baseY = y; p.t = 0;
      this.starLayer.add(p);
      this.powerups.push(p);
    }

    takePowerup(p) {
      Kit.sfx(this, "woosh", { volume: 0.7, rate: 1.3 });
      Arcade.vibrate(20);
      if (p.kind === "shield") {
        this.shield = true;
        if (!this.bubble) this.bubble = this.add.image(this.plane.x, this.plane.y, "pu-bubble").setDepth(7);
        this.bubble.setVisible(true).setAlpha(1);
        this.tweens.add({ targets: this.bubble, scale: { from: 0.4, to: 1 }, duration: 260, ease: "Back.Out" });
        Kit.floatText(this, p.x, p.y - 40, "Shield!", "#8fd8ff", 32);
      } else {
        this.magnetT = 9;
        Kit.floatText(this, p.x, p.y - 40, "Star magnet!", "#ffcf4a", 32);
      }
      this.tweens.add({ targets: p, scale: 1.8, alpha: 0, duration: 200, onComplete: () => p.destroy() });
    }

    popShield() {
      this.shield = false;
      this.invuln = 1.1;
      this.saves++;
      Arcade.trophies.report("tappy-plane", { type: "save", saves: this.saves });
      Kit.sfx(this, "thud", { volume: 0.7 });
      Arcade.vibrate([20, 20, 20]);
      this.cameras.main.shake(140, 0.006);
      const b = this.bubble;
      if (b) this.tweens.add({ targets: b, scale: 1.7, alpha: 0, duration: 260, onComplete: () => b.setVisible(false).setScale(1) });
    }

    spacing() { return lerp(520, 400, Math.min(1, this.score / 60)); }

    addRock(x, dir, visible, biome) {
      visible = Math.max(90, visible);
      const key = biome.rock + (dir === "down" ? "Down" : "") + ".png";
      let spr;
      if (dir === "up") {
        const len = visible + (ROCK_BASE - GROUND_LINE);
        spr = this.add.image(x, ROCK_BASE, "tp", key).setOrigin(0, 1).setScale(WORLD, len / 239);
      } else {
        const len = visible + 24;
        spr = this.add.image(x, -24, "tp", key).setOrigin(0, 0).setScale(WORLD, len / 239);
      }
      spr.dir = dir;
      this.rockLayer.add(spr);
      this.obstacles.push({ spr, passed: false, primary: !this.obstacles.some((o) => o.spr.x === x) });
    }

    rockPoly(spr) {
      const src = spr.dir === "up" ? POLY_UP : POLY_DOWN;
      const top = spr.dir === "up" ? spr.y - 239 * spr.scaleY : spr.y;
      return src.map(([px, py]) => [spr.x + px * spr.scaleX, top + py * spr.scaleY]);
    }

    puff(big) {
      const p = this.add.image(this.plane.x - 46, this.plane.y + 6, "tp", big ? "puffLarge.png" : "puffSmall.png");
      p.setScale(big ? 0.9 : 0.8).setAlpha(0.9);
      this.fxLayer.add(p);
      this.tweens.add({ targets: p, x: p.x - (big ? 120 : 80) - this.speed * 0.5, scale: big ? 1.6 : 1.2, alpha: 0, duration: big ? 600 : 450, ease: "Cubic.Out", onComplete: () => p.destroy() });
    }

    scroll(dx, dt) {
      this.bg.tilePositionX += (dx * 0.2) / WORLD;
      for (const c of this.clouds) {
        c.x -= dx * c.par + 6 * dt;
        if (c.x < -c.displayWidth) { c.x = W + c.displayWidth + rand(0, 200); c.y = rand(40, 300); }
      }
      const gw = 808 * WORLD - 6;
      for (const g of this.grounds) {
        g.x -= dx;
        if (g.x <= -gw) {
          const last = Math.max(...this.grounds.map((o) => o.x));
          g.x = Math.round(last + gw);
          g.setFrame(BIOMES[this.biome].ground + ".png");
        }
      }
    }

    // ---------------- Loop ----------------
    update(time, delta) {
      const dt = Math.min(delta, 50) / 1000;
      if (this.state === "title" || this.state === "ready") {
        this.scroll(120 * dt, dt);
        this.plane.y += Math.sin(time / 260) * 0.6;
        this.plane.rotation = Math.sin(time / 400) * 0.05;
        return;
      }
      if (this.state === "play") this.updatePlay(dt, time);
      else if (this.state === "dead") this.updateDead(dt);
    }

    updatePlay(dt, time) {
      const dx = this.speed * dt;
      this.scroll(dx, dt);

      // plane physics
      this.vy = Math.min(this.vy + GRAVITY * dt, MAX_FALL);
      this.plane.y += this.vy * dt;
      if (this.plane.y < 34) { this.plane.y = 34; this.vy = Math.max(this.vy, 0); }
      const targetRot = Phaser.Math.Clamp(this.vy / MAX_FALL, -0.45, 1) * 1.1;
      this.plane.rotation += (targetRot - this.plane.rotation) * Math.min(1, dt * 10);

      this.puffTimer -= dt;
      if (this.puffTimer <= 0) { this.puffTimer = 0.09; this.puff(false); }

      // spawn
      this.nextSpawn -= dx;
      if (this.nextSpawn <= 0) { this.spawn(); this.nextSpawn = this.spacing(); }

      const px = this.plane.x, py = this.plane.y;
      // rocks
      for (let i = this.obstacles.length - 1; i >= 0; i--) {
        const o = this.obstacles[i];
        o.spr.x -= dx;
        if (!o.passed && o.spr.x + 54 * WORLD < px) {
          o.passed = true;
          if (o.primary) this.addPoints(1);
        }
        if (this.invuln <= 0 && Math.abs(o.spr.x + 81 - px) < 140 && circleHitsPoly(px, py, PLANE_R, this.rockPoly(o.spr))) {
          if (this.shield) this.popShield(); else return this.crash();
        }
        if (o.spr.x < -200) { o.spr.destroy(); this.obstacles.splice(i, 1); }
      }
      // stars
      for (let i = this.stars.length - 1; i >= 0; i--) {
        const s = this.stars[i];
        s.x -= dx; s.t += dt * 3;
        s.y = s.baseY + Math.sin(s.t) * 10;
        s.angle = Math.sin(s.t * 0.7) * 12;
        if (this.magnetT > 0 && s.x < W - 40) {
          const d = Phaser.Math.Distance.Between(px, py, s.x, s.y);
          if (d < 420) { const k = Math.min(1, dt * 7); s.x += (px - s.x) * k; s.baseY += (py - s.baseY) * k; s.y = s.baseY; s.magneted = true; }
        }
        if (Phaser.Math.Distance.Between(px, py, s.x, s.y) < PLANE_R + 26) {
          if (s.magneted) this.magnetStars++;
          this.collectStar(s); this.stars.splice(i, 1); continue;
        }
        if (s.x < -60) { s.destroy(); this.stars.splice(i, 1); }
      }
      // power-ups
      for (let i = this.powerups.length - 1; i >= 0; i--) {
        const p = this.powerups[i];
        p.x -= dx; p.t += dt * 3; p.y = p.baseY + Math.sin(p.t) * 12; p.setScale(0.9 + Math.sin(p.t * 2) * 0.05);
        if (Phaser.Math.Distance.Between(px, py, p.x, p.y) < PLANE_R + 34) { this.takePowerup(p); this.powerups.splice(i, 1); continue; }
        if (p.x < -60) { p.destroy(); this.powerups.splice(i, 1); }
      }
      if (this.invuln > 0) { this.invuln -= dt; this.plane.setAlpha(this.invuln > 0 && Math.floor(this.invuln * 12) % 2 ? 0.4 : 1); }
      if (this.magnetT > 0) this.magnetT -= dt;
      if (this.bubble && this.bubble.visible && this.shield) this.bubble.setPosition(px, py);
      // ground
      if (py + PLANE_R * 0.8 > GROUND_LINE) {
        if (this.shield || this.invuln > 0) {
          if (this.shield) this.popShield();
          this.plane.y = GROUND_LINE - PLANE_R; this.vy = FLAP * 1.1;
        } else return this.crash();
      }
      // gentle speed ramp
      this.speed = Math.min(300 + this.score * 4, 470);
    }

    addPoints(n, x, y, color) {
      const before = this.score;
      this.setScore(this.score + n, true);
      if (x !== undefined) Kit.floatText(this, x, y, "+" + n, color || "#ffcf4a", 34);
      else Kit.sfx(this, "point", { volume: 0.55 });
      const b = Math.floor(this.score / BIOME_EVERY) % BIOMES.length;
      if (Math.floor(before / BIOME_EVERY) !== Math.floor(this.score / BIOME_EVERY)) this.changeBiome(b);
    }

    collectStar(s) {
      Kit.sfx(this, "star", { volume: 0.6 });
      Arcade.vibrate(12);
      this.starsGot++;
      this.addPoints(s.value, s.x, s.y - 30, s.value === 3 ? "#ffe066" : s.value === 2 ? "#e6ecff" : "#f0b27a");
      const burst = this.add.particles(s.x, s.y, "tp", { frame: s.frame.name, lifespan: 420, speed: { min: 120, max: 260 }, scale: { start: 0.45, end: 0 }, quantity: 8, emitting: false });
      burst.explode(8);
      this.time.delayedCall(500, () => burst.destroy());
      this.tweens.add({ targets: s, scale: 2, alpha: 0, duration: 200, onComplete: () => s.destroy() });
    }

    changeBiome(b) {
      if (b === this.biome) return;
      this.biome = b;
      const name = BIOMES[b].name;
      const t = Kit.text(this, W / 2, 170, name, 40, "#ffffff").setShadow(0, 4, "#3d4a73", 0, false, true).setDepth(25).setAlpha(0);
      this.tweens.add({ targets: t, alpha: 1, y: 160, duration: 300, yoyo: true, hold: 1100, onComplete: () => t.destroy() });
      const from = Phaser.Display.Color.ValueToColor(this.bg.tintTopLeft);
      const to = Phaser.Display.Color.ValueToColor(BIOMES[b].tint);
      this.tweens.addCounter({
        from: 0, to: 100, duration: 1500,
        onUpdate: (tw) => {
          const c = Phaser.Display.Color.Interpolate.ColorWithColor(from, to, 100, tw.getValue());
          this.bg.setTint(Phaser.Display.Color.GetColor(c.r, c.g, c.b));
        },
      });
    }

    crash() {
      if (this.state !== "play") return;
      this.state = "dead";
      this.plane.anims.stop();
      if (this.bubble) this.bubble.setVisible(false);
      Kit.sfx(this, "crash", { volume: 0.8 });
      Arcade.vibrate([40, 30, 60]);
      this.cameras.main.shake(260, 0.012);
      this.cameras.main.flash(160, 255, 255, 255);
      this.vy = Math.min(this.vy, -260);
      this.spin = 6;
      if (this.pauseBtn) this.pauseBtn.setVisible(false);
    }

    updateDead(dt) {
      if (this.landed) return;
      this.vy = Math.min(this.vy + GRAVITY * dt, MAX_FALL);
      this.plane.y += this.vy * dt;
      this.plane.rotation += this.spin * dt;
      if (this.plane.y + 30 > GROUND_LINE + 10) {
        this.plane.y = GROUND_LINE - 20;
        this.landed = true;
        Kit.sfx(this, "thud");
        this.puff(true);
        this.time.delayedCall(550, () => this.showResults());
      }
    }

    showResults() {
      this.tweens.add({ targets: this.scoreBox, alpha: 0, duration: 200 });
      const newBest = store.best("best", this.score);
      const prevUnlocked = this.unlockedCount();
      if (newBest) this.best = this.score;
      const unlocked = this.unlockedCount() > prevUnlocked;
      store.set("plays", store.get("plays", 0) + 1);
      Arcade.trophies.report("tappy-plane", { type: "over", score: this.score, stars: this.starsGot, magnet: this.magnetStars, saves: this.saves });
      const medal = MEDALS.find((m) => this.score >= m.at);
      Kit.sfx(this, newBest && this.score > 0 ? "record" : "gameover", { volume: 0.7 });
      Kit.results(this, {
        title: "Game Over",
        topImage: medal ? { key: "tp", frame: medal.frame, scale: 0.8, space: 70 } : null,
        badge: unlocked ? "New plane unlocked!" : newBest && this.score > 0 ? "New best!" : null,
        lines: [["Score", this.score], ["Stars", this.starsGot], ["Best", this.best]],
        buttons: [
          { label: "Fly again", color: "green", icon: "return", sfx: "ui-confirm", onClick: () => this.scene.restart({ skipTitle: true }) },
          { label: "Menu", color: "blue", icon: "menuGrid", onClick: () => this.scene.restart({ skipTitle: false }) },
        ],
      });
    }
  }

  Kit.boot({
    id: "tappy-plane", orientation: "landscape", width: W, height: H,
    backgroundColor: "#d7eef6", scenes: [Preload, Play],
  });
})();
