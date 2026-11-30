/* Moon Lander – land gently on the pads before the fuel runs out (Kenney Simple Space). Landscape. */
(function () {
  "use strict";
  let W = 1280, H = 720;
  const store = Arcade.store("lander");
  const LEVELS = 12;
  const MAX_VX = 70, MAX_VY = 95, MAX_ANG = 14;

  class Preload extends Phaser.Scene {
    constructor() { super("Preload"); }
    preload() {
      Kit.preloadShared(this);
      ["ship_sidesA", "star_small", "star_tiny", "meteor_large", "effect_yellow", "satellite_A", "station_B"].forEach((k) => this.load.image(k, `assets/${k}.png`));
      ["thrust", "crash", "land", "warn", "win", "music"].forEach((k) => this.load.audio(k, `assets/${k}.mp3`));
    }
    create() { this.scene.start("Moon"); }
  }

  class Moon extends Phaser.Scene {
    constructor() { super("Moon"); }
    init(d) { this.level = (d && d.level) || 0; this.carry = d && d.carry; this.skipTitle = !!(d && d.skipTitle); }
    create() {
      W = this.scale.width; H = this.scale.height;
      this.cameras.main.setBackgroundColor(0x0b0d1c);
      for (let i = 0; i < 70; i++) this.add.image(Phaser.Math.Between(0, W), Phaser.Math.Between(0, H * 0.75), Math.random() < 0.8 ? "star_tiny" : "star_small").setAlpha(Phaser.Math.FloatBetween(0.3, 0.9)).setScale(Phaser.Math.FloatBetween(0.12, 0.3));
      this.add.image(W * 0.82, H * 0.2, "station_B").setScale(0.9).setAlpha(0.7).setAngle(-12);
      this.add.circle(W * 0.42, H * 0.13, 40, 0x4a7bd5).setAlpha(0.9);
      this.score = this.carry ? this.carry.score : 0; this.lives = this.carry ? this.carry.lives : 3;
      this.gravity = 34 + this.level * 4.5;
      this.fuel = 100; this.state = "title";
      this.makeTerrain();
      this.ship = this.add.image(W * 0.2, H * 0.16, "ship_sidesA").setScale(0.7).setDepth(5);
      this.flame = this.add.image(0, 0, "effect_yellow").setScale(0.6, 0.9).setDepth(4).setVisible(false);
      this.vx = 60 + this.level * 4; this.vy = 0; this.ang = 0;
      this.buildHud();
      this.controls();
      Kit.music(this, "music", 0.3); Kit.fadeIn(this);
      if (this.carry || this.skipTitle) this.go(); else this.buildTitle();
    }

    makeTerrain() {
      const rng = new Phaser.Math.RandomDataGenerator([String(this.level * 7919 + 11)]);
      const pts = [], step = 40, base = H * 0.78;
      const padCount = this.level < 4 ? 3 : 2;
      const pads = [];
      const padW = Math.max(70, 150 - this.level * 7);
      for (let i = 0; i < padCount; i++) {
        const x = W * (0.3 + (0.6 / padCount) * i) + rng.between(0, 60);
        pads.push({ x0: x, x1: x + padW * (i === padCount - 1 ? 0.75 : 1), mult: [2, 3, 5][i] || 5 });
      }
      pads.sort((a, b) => a.x0 - b.x0);
      let y = base;
      for (let x = 0; x <= W + step; x += step) {
        const pad = pads.find((p) => x >= p.x0 - step && x <= p.x1 + step);
        if (pad) { if (pad.y == null) pad.y = Phaser.Math.Clamp(y, H * 0.55, H * 0.88); y = pad.y; }
        else y = Phaser.Math.Clamp(y + rng.between(-1, 1) * rng.between(10, 30 + this.level * 6), H * 0.5, H * 0.92);
        pts.push([x, y]);
      }
      this.ground = pts; this.pads = pads;
      const g = this.add.graphics().setDepth(2);
      g.fillStyle(0x8a8fa8, 1).beginPath(); g.moveTo(0, H);
      pts.forEach(([x, yy]) => g.lineTo(x, yy)); g.lineTo(W + step, H); g.closePath(); g.fillPath();
      g.lineStyle(4, 0xc9cfe6, 1).beginPath(); pts.forEach(([x, yy], i) => (i ? g.lineTo(x, yy) : g.moveTo(x, yy))); g.strokePath();
      for (let i = 0; i < 14; i++) { const x = rng.between(0, W), gy = this.groundAt(x); g.fillStyle(0x6f748c, 1).fillCircle(x, gy + rng.between(20, 80), rng.between(6, 18)); }
      pads.forEach((p) => {
        g.fillStyle(0xffcf4a, 1).fillRect(p.x0, p.y - 4, p.x1 - p.x0, 8);
        for (const lx of [p.x0, p.x1]) { const l = this.add.circle(lx, p.y - 10, 5, 0x7dff9a).setDepth(3); this.tweens.add({ targets: l, alpha: 0.2, yoyo: true, repeat: -1, duration: 500 }); }
        Kit.text(this, (p.x0 + p.x1) / 2, p.y + 26, "x" + p.mult, 24, "#ffcf4a").setDepth(3);
      });
    }
    groundAt(x) {
      const pts = this.ground, step = 40, i = Math.max(0, Math.min(pts.length - 2, Math.floor(x / step)));
      const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
      return y0 + (y1 - y0) * ((x - x0) / (x1 - x0));
    }

    buildHud() {
      this.hud = this.add.text(26, 22, "", Kit.style(24, "#ffffff", { align: "left", lineSpacing: 6 })).setOrigin(0, 0).setDepth(20);
      this.fuelBar = this.add.rectangle(28, 132, 220, 14, 0xffcf4a).setOrigin(0, 0.5).setDepth(20);
      this.add.rectangle(28, 132, 220, 14).setStrokeStyle(2, 0xffffff, 0.6).setOrigin(0, 0.5).setDepth(20);
      this.readout = this.add.text(0, 0, "", Kit.style(22, "#ffffff", { align: "right", lineSpacing: 6 })).setOrigin(1, 0).setDepth(20);
      Kit.anchor(this, this.readout, 1, -120, 0, 24);
    }
    refreshHud() {
      this.hud.setText(`LEVEL ${this.level + 1}   SCORE ${this.score}\nLIVES ${"♥".repeat(this.lives)}\nFUEL`);
      this.fuelBar.width = 220 * Math.max(0, this.fuel) / 100; this.fuelBar.fillColor = this.fuel < 25 ? 0xe5534b : 0xffcf4a;
      const ok = (v, m) => (Math.abs(v) <= m ? "#7dff9a" : "#ff8a80");
      this.readout.setText(`H-SPEED ${Math.round(this.vx)}\nV-SPEED ${Math.round(this.vy)}\nANGLE ${Math.round(this.ang)}°`);
      this.readout.setColor(ok(this.vx, MAX_VX) === "#7dff9a" && ok(this.vy, MAX_VY) === "#7dff9a" && Math.abs(this.ang) <= MAX_ANG ? "#7dff9a" : "#ffffff");
    }

    controls() {
      this.act = new Map();
      const mk = (fx, ox, icon, size) => {
        const c = this.add.container(0, 0).setDepth(30);
        c.add([this.add.image(0, 0, "mc-btn").setDisplaySize(size, size).setAlpha(0.45), this.add.image(0, 0, "icon-" + icon).setDisplaySize(size * 0.42, size * 0.42).setAlpha(0.85)]);
        Kit.anchor(this, c, fx, ox, 1, -size / 2 - 24);
        c.r = size / 2; return c;
      };
      this.btnL = mk(0, 100, "left", 140); this.btnR = mk(0, 270, "right", 140); this.btnT = mk(1, -130, "up", 180);
      const which = (p) => [["L", this.btnL], ["R", this.btnR], ["T", this.btnT]].find(([, b]) => Math.hypot(p.x - b.x, p.y - b.y) < b.r + 30);
      this.input.on("pointerdown", (p) => { const w = which(p); if (w) this.act.set(p.id, w[0]); else if (p.x > W / 2) this.act.set(p.id, "T"); });
      this.input.on("pointermove", (p) => { if (!this.act.has(p.id)) return; const w = which(p); if (w) this.act.set(p.id, w[0]); });
      const up = (p) => this.act.delete(p.id);
      this.input.on("pointerup", up); this.input.on("pointerupoutside", up);
      this.events.on("pause", () => this.act.clear());
      this.keys = this.input.keyboard ? this.input.keyboard.addKeys("LEFT,RIGHT,UP,SPACE,A,D,W") : null;
    }
    held(k) {
      const kb = this.keys, any = [...this.act.values()].includes(k);
      if (!kb) return any;
      if (k === "L") return any || kb.LEFT.isDown || kb.A.isDown;
      if (k === "R") return any || kb.RIGHT.isDown || kb.D.isDown;
      return any || kb.UP.isDown || kb.SPACE.isDown || kb.W.isDown;
    }

    buildTitle() {
      const ui = this.titleUI = this.add.container(0, 0).setDepth(100);
      ui.add(this.add.rectangle(W / 2, H / 2, W, H, 0x0b0d1c, 0.55));
      const t = Kit.text(this, W / 2, H * 0.3, "MOON LANDER", 86, "#ffffff").setShadow(0, 6, "#2a2f5a", 0, false, true);
      ui.add([t, Kit.text(this, W / 2, H * 0.3 + 70, store.get("best", 0) ? `Best ${store.get("best", 0)} · reached level ${store.get("level", 1)}` : "Touch down softly on the yellow pads", 26, "#ffcf4a")]);
      ui.add(Kit.button(this, W / 2, H * 0.3 + 180, { label: "Launch", color: "green", icon: "right", w: 320, h: 96, size: 36, sfx: "ui-confirm", onClick: () => { ui.destroy(true); this.titleUI = null; this.go(); } }));
      ui.add(Kit.iconButton(this, 56, 56, "home", { size: 72, color: "grey", sfx: "ui-back", onClick: () => Arcade.home() }));
      Kit.popIn(this, t);
    }
    go() {
      this.state = "fly"; this.refreshHud();
      this.pauseBtn = Kit.pauseControls(this, [1, -52], 52, { restart: () => this.scene.restart({ level: 0, carry: { score: 0, lives: 3 } }) });
      const b = Kit.text(this, W / 2, H * 0.4, `LEVEL ${this.level + 1}`, 56, "#ffffff").setDepth(40);
      this.tweens.add({ targets: b, alpha: 0, delay: 1000, duration: 500, onComplete: () => b.destroy() });
    }

    update(time, deltaMs) {
      if (this.state !== "fly") return;
      const dt = Math.min(deltaMs, 40) / 1000;
      if (this.held("L")) this.ang -= 120 * dt;
      if (this.held("R")) this.ang += 120 * dt;
      this.ang = Phaser.Math.Clamp(this.ang, -90, 90);
      const thrust = this.held("T") && this.fuel > 0;
      if (thrust) {
        const a = Phaser.Math.DegToRad(this.ang);
        this.vx += Math.sin(a) * 105 * dt; this.vy -= Math.cos(a) * 105 * dt;
        this.fuel -= 3 * dt;
        if (!this.engine) this.engine = this.sound.add("thrust", { loop: true, volume: Arcade.settings.get("sound") ? 0.35 : 0 }), this.engine.play();
      } else if (this.engine) { this.engine.stop(); this.engine = null; }
      if (this.fuel <= 0 && !this.warned) { this.warned = true; Kit.sfx(this, "warn", { volume: 0.6 }); Kit.floatText(this, this.ship.x, this.ship.y - 60, "OUT OF FUEL", "#ff8a80", 28); }
      this.vy += this.gravity * dt;
      this.ship.x += this.vx * dt; this.ship.y += this.vy * dt; this.ship.angle = this.ang;
      if (this.ship.x < 0) this.ship.x += W; if (this.ship.x > W) this.ship.x -= W;
      const a = Phaser.Math.DegToRad(this.ang);
      this.flame.setVisible(thrust).setPosition(this.ship.x - Math.sin(a) * 58, this.ship.y + Math.cos(a) * 58).setAngle(this.ang + 180).setScale(0.55, 0.7 + Math.random() * 0.4);
      // touch down: check the ship's feet against the ground
      const foot = this.ship.y + 40;
      if (foot >= this.groundAt(this.ship.x) || this.ship.y < -200) this.touch();
      this.refreshHud();
    }

    touch() {
      if (this.engine) { this.engine.stop(); this.engine = null; }
      this.flame.setVisible(false);
      const pad = this.pads.find((p) => this.ship.x - 16 >= p.x0 && this.ship.x + 16 <= p.x1);
      const soft = Math.abs(this.vx) <= MAX_VX && this.vy <= MAX_VY && Math.abs(this.ang) <= MAX_ANG;
      if (pad && soft) return this.landed(pad);
      this.crash(!pad ? "Missed the pad" : this.vy > MAX_VY ? "Too fast" : Math.abs(this.vx) > MAX_VX ? "Drifting sideways" : "Not level");
    }
    landed(pad) {
      this.state = "landed";
      this.ship.y = pad.y - 40; this.ship.angle = 0;
      const gentle = this.vy < 45 && Math.abs(this.vx) < 30;
      const pts = 50 * pad.mult + Math.round(this.fuel) * 2 + (gentle ? 50 : 0);
      this.score += pts;
      Kit.sfx(this, "land", { volume: 0.7 }); Arcade.vibrate([15, 30, 15]);
      Kit.floatText(this, this.ship.x, this.ship.y - 70, `${gentle ? "FEATHER TOUCH! " : "LANDED! "}+${pts}`, "#7dff9a", 34);
      store.best("level", this.level + 1);
      Arcade.trophies.report("lander", { type: "land", level: this.level + 1, mult: pad.mult, gentle, fuel: this.fuel });
      if (this.level + 1 >= LEVELS) return this.time.delayedCall(1300, () => this.gameOver(true));
      this.time.delayedCall(1700, () => this.scene.restart({ level: this.level + 1, carry: { score: this.score, lives: this.lives } }));
    }
    crash(why) {
      this.state = "crashed";
      Kit.sfx(this, "crash", { volume: 0.9 }); Arcade.vibrate([60, 30, 90]); this.cameras.main.shake(350, 0.015);
      const boom = this.add.image(this.ship.x, this.ship.y, "meteor_large").setScale(0.2).setTint(0xff9a40).setDepth(6);
      this.tweens.add({ targets: boom, scale: 1.1, alpha: 0, angle: 90, duration: 500, onComplete: () => boom.destroy() });
      this.ship.setVisible(false);
      Kit.floatText(this, this.ship.x, Math.min(this.ship.y, H - 80) - 50, why, "#ff8a80", 30);
      this.lives--;
      if (this.lives <= 0) return this.time.delayedCall(1300, () => this.gameOver(false));
      this.time.delayedCall(1500, () => this.scene.restart({ level: this.level, carry: { score: this.score, lives: this.lives } }));
    }
    gameOver(allDone) {
      this.state = "over";
      if (this.pauseBtn) this.pauseBtn.setVisible(false);
      const newBest = this.score > 0 && store.best("best", this.score);
      Arcade.trophies.report("lander", { type: "over", score: this.score, level: this.level + 1, all: allDone });
      Kit.sfx(this, allDone ? "win" : "warn", { volume: 0.8 });
      Kit.results(this, {
        title: allDone ? "Mission complete!" : "Mission over",
        badge: newBest ? "New best!" : null,
        lines: [["Score", String(this.score)], ["Reached level", `${this.level + 1} / ${LEVELS}`], ["Best", String(store.get("best", 0))]],
        buttons: [
          { label: "Fly again", color: "green", icon: "return", sfx: "ui-confirm", onClick: () => this.scene.restart({ level: 0, carry: { score: 0, lives: 3 } }) },
          { label: "Menu", color: "blue", icon: "menuGrid", onClick: () => this.scene.restart({ level: 0 }) },
        ],
      });
    }
  }

  Kit.boot({ id: "lander", orientation: "landscape", width: W, height: H, backgroundColor: "#0b0d1c", scenes: [Preload, Moon] });
})();
