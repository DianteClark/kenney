/* Hoop Shot – flick basketballs into a moving hoop before the buzzer (Kenney Sports Pack). Portrait. */
(function () {
  "use strict";
  let W = 720, H = 1280;
  const store = Arcade.store("hoops");
  const ROUND = 60, GRAV = 2300, BALL_R = 34, RIM_R = 9;
  const BALLS = ["ball_basket1", "ball_basket2", "ball_basket3", "ball_basket4"];

  class Preload extends Phaser.Scene {
    constructor() { super("Preload"); }
    preload() {
      Kit.preloadShared(this);
      BALLS.forEach((b) => this.load.image(b, `assets/${b}.png`));
      ["bounce", "rim", "swish", "score", "buzzer", "fire", "music"].forEach((k) => this.load.audio(k, `assets/${k}.mp3`));
    }
    create() { this.scene.start("Court"); }
  }

  class Court extends Phaser.Scene {
    constructor() { super("Court"); }
    init(d) { this.skipTitle = !!(d && d.skipTitle); }
    create() {
      W = this.scale.width; H = this.scale.height;
      // gym wall + wooden floor
      const g = this.add.graphics();
      g.fillGradientStyle(0x3b4a8a, 0x3b4a8a, 0x22295a, 0x22295a, 1).fillRect(0, 0, W, H * 0.78);
      for (let x = 0; x < W; x += 90) g.fillStyle(0xffffff, 0.03).fillRect(x, 0, 45, H * 0.78);
      g.fillStyle(0xd59a5a, 1).fillRect(0, H * 0.78, W, H * 0.22);
      for (let x = 0; x < W; x += 60) g.fillStyle(0x000000, 0.06).fillRect(x, H * 0.78, 2, H * 0.22);
      g.fillStyle(0xffffff, 0.5).fillRect(0, H * 0.78, W, 6);
      this.floorY = H * 0.78 + 40;
      this.hoop = { x: W / 2, y: H * 0.3, vx: 0, w: 128 };
      this.board = this.add.graphics().setDepth(2);
      this.net = this.add.graphics().setDepth(6);
      this.rimFront = this.add.graphics().setDepth(7);
      this.ball = null; this.score = 0; this.made = 0; this.shots = 0; this.streak = 0; this.time0 = 0; this.left = ROUND; this.state = "title";
      this.best = store.get("best", 0);
      this.scoreText = this.add.text(28, 26, "0", Kit.style(52, "#ffffff", { align: "left" })).setOrigin(0, 0).setDepth(20);
      this.timeText = Kit.text(this, 0, 0, String(ROUND), 52, "#ffcf4a").setDepth(20); Kit.anchor(this, this.timeText, 0.5, 0, 0, 56);
      this.fireText = Kit.text(this, 0, 0, "", 28, "#ff7b39").setDepth(20); Kit.anchor(this, this.fireText, 0.5, 0, 0, 108);
      this.drawHoop();
      this.newBall();
      this.input.on("pointerdown", (p) => { if (this.ball && this.ball.ready && (this.state === "play" || this.state === "warmup")) this.drag = { x: p.x, y: p.y, t: p.downTime }; });
      this.input.on("pointerup", (p) => {
        const d = this.drag; this.drag = null;
        if (!d || !this.ball || !this.ball.ready) return;
        const dx = p.x - d.x, dy = p.y - d.y, dt = Math.max(60, p.upTime - d.t);
        if (dy > -40) return;                               // flick upward to shoot
        this.shoot(dx, dy, dt);
      });
      Kit.music(this, "music", 0.3); Kit.fadeIn(this);
      if (this.skipTitle) this.start(); else this.buildTitle();
    }

    buildTitle() {
      const ui = this.titleUI = this.add.container(0, 0).setDepth(100);
      ui.add(this.add.rectangle(W / 2, H / 2, W, H, 0x0b0d1c, 0.5));
      const t = Kit.text(this, W / 2, H * 0.5, "HOOP SHOT", 90, "#ffffff").setShadow(0, 7, "#a34a10", 0, false, true);
      ui.add([t, Kit.text(this, W / 2, H * 0.5 + 76, this.best ? `Best ${this.best}` : "Flick the ball up into the hoop", 26, "#ffcf4a")]);
      ui.add(Kit.button(this, W / 2, H * 0.5 + 190, { label: "Tip off", color: "green", icon: "right", w: 320, h: 96, size: 36, sfx: "ui-confirm", onClick: () => { ui.destroy(true); this.titleUI = null; this.start(); } }));
      ui.add(Kit.iconButton(this, 56, 56, "home", { size: 72, color: "grey", sfx: "ui-back", onClick: () => Arcade.home() }));
      Kit.popIn(this, t);
    }
    start() {
      this.state = "play"; this.left = ROUND;
      this.pauseBtn = Kit.pauseControls(this, [1, -52], 52, { restart: () => this.scene.restart({ skipTitle: true }) });
    }

    // hoop: backboard, rim (two rim points the ball can bounce on) and a swaying net
    drawHoop() {
      const h = this.hoop, b = this.board; b.clear();
      b.fillStyle(0xffffff, 0.95).fillRoundedRect(h.x - 120, h.y - 170, 240, 160, 10);
      b.lineStyle(6, 0xe5534b, 1).strokeRect(h.x - 46, h.y - 100, 92, 70);
      b.fillStyle(0x888888, 1).fillRect(h.x - 8, h.y - 10, 16, 14);
      const n = this.net; n.clear(); n.lineStyle(3, 0xffffff, 0.85);
      const sw = this.netSwing || 0;
      for (let i = 0; i <= 6; i++) { const x0 = h.x - h.w / 2 + (h.w / 6) * i, x1 = h.x - 34 + (68 / 6) * i + sw * 8; n.lineBetween(x0, h.y, x1, h.y + 90); }
      for (let k = 1; k <= 3; k++) { const yy = h.y + k * 30, half = h.w / 2 - k * 10; n.lineBetween(h.x - half + sw * k * 2.5, yy, h.x + half + sw * k * 2.5, yy); }
      const r = this.rimFront; r.clear(); r.lineStyle(10, 0xff7b39, 1).lineBetween(h.x - h.w / 2, h.y, h.x + h.w / 2, h.y);
    }

    newBall() {
      const skin = BALLS[Math.min(BALLS.length - 1, Math.floor(this.streak / 3))];
      const b = this.add.image(W / 2 + Phaser.Math.Between(-140, 140), this.floorY - 120, skin).setDisplaySize(BALL_R * 2, BALL_R * 2).setDepth(5);
      b.ready = true; b.vx = 0; b.vy = 0; b.scored = false; b.below = true; b.s = 1;
      this.ball = b;
      this.tweens.add({ targets: b, y: b.y - 20, yoyo: true, repeat: -1, duration: 500, ease: "Sine.InOut" });
    }
    shoot(dx, dy, dt) {
      const b = this.ball; b.ready = false; this.tweens.killTweensOf(b);
      // flick speed picks the power: the middle of the range drops the ball just under the top of the board
      const speed = Math.hypot(dx, dy) / dt * 1000, k = Phaser.Math.Clamp((speed - 900) / 3000, 0, 1);
      const vMid = Math.sqrt(2 * GRAV * (b.y - this.hoop.y + 85));
      b.vy = -vMid * (0.86 + 0.26 * k);
      b.vx = Phaser.Math.Clamp((dx / dt) * 1000 * 0.35, -900, 900);
      b.spin = dx * 0.02; b.flying = true; this.shots++;
      Kit.sfx(this, "bounce", { volume: 0.4, rate: 1.4 });
    }

    update(time, deltaMs) {
      const dt = Math.min(deltaMs, 40) / 1000;
      if (this.state === "play") {
        this.left -= dt;
        const s = Math.max(0, Math.ceil(this.left)); if (s !== this.lastS) { this.lastS = s; this.timeText.setText(String(s)); if (s <= 5 && s > 0) Kit.sfx(this, "rim", { volume: 0.2, rate: 2 }); }
        if (this.left <= 0) this.end();
      }
      // the hoop starts moving once you're scoring
      const h = this.hoop, level = Math.floor(this.made / 4);
      if (level > 0) { h.t = (h.t || 0) + dt; h.x = W / 2 + Math.sin(h.t * (0.6 + level * 0.15)) * Math.min(W / 2 - 140, 60 + level * 40); }
      this.netSwing = (this.netSwing || 0) * Math.pow(0.02, dt);
      this.drawHoop();
      const b = this.ball; if (!b || !b.flying) return;
      // the ball flies "into" the screen: it shrinks a little as it rises toward the hoop
      for (let k = 0; k < 4; k++) this.stepBall(b, dt / 4);
    }

    stepBall(b, dt) {
      const h = this.hoop;
      b.vy += GRAV * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.angle += b.spin * 60 * dt;
      const sc = Phaser.Math.Clamp(0.78 + (b.y - h.y) / (this.floorY - h.y) * 0.22, 0.72, 1); b.setDisplaySize(BALL_R * 2 * sc, BALL_R * 2 * sc); b.s = sc;
      const r = BALL_R * sc;
      if (b.x < r || b.x > W - r) { b.vx *= -0.7; b.x = Phaser.Math.Clamp(b.x, r, W - r); }
      // backboard (only while the ball is above/behind the rim heading in)
      // rim points
      for (const rx of [h.x - h.w / 2, h.x + h.w / 2]) {
        const dx = b.x - rx, dy = b.y - h.y, d = Math.hypot(dx, dy);
        if (d < r + RIM_R && b.vy > -200) {
          const nx = dx / d, ny = dy / d, vn = b.vx * nx + b.vy * ny;
          if (vn < 0) { b.vx -= 1.6 * vn * nx; b.vy -= 1.6 * vn * ny; b.x = rx + nx * (r + RIM_R); b.y = h.y + ny * (r + RIM_R); Kit.sfx(this, "rim", { volume: 0.5 }); b.touched = true; }
        }
      }
      // too hard: the ball sails over the backboard and can't score
      if (!b.over && b.y < h.y - 175) { b.over = true; b.setAlpha(0.55); }
      // score: falling through the rim line between the rim points
      if (!b.over && !b.scored && b.vy > 0 && b.prevY != null && b.prevY < h.y && b.y >= h.y && Math.abs(b.x - h.x) < h.w / 2 - r * 0.4) this.scored(b);
      b.prevY = b.y;
      b.setDepth(b.vy > 0 && b.y > h.y - 40 && Math.abs(b.x - h.x) < h.w ? 5 : 8);
      if (b.y > this.floorY) {
        b.y = this.floorY; b.vy *= -0.45; b.vx *= 0.7; Kit.sfx(this, "bounce", { volume: 0.5 });
        if (Math.abs(b.vy) < 220) {
          if (!b.scored) { this.streak = 0; this.fireText.setText(""); }
          b.flying = false; const old = b;
          this.tweens.add({ targets: old, alpha: 0, duration: 250, onComplete: () => old.destroy() });
          if (this.state === "play" || this.state === "warmup") this.newBall();
        }
      }
    }

    scored(b) {
      b.scored = true; this.made++; this.streak++;
      const swish = !b.touched, onFire = this.streak >= 3;
      const pts = (swish ? 3 : 2) * (onFire ? 2 : 1);
      if (this.state === "play") { this.score += pts; this.scoreText.setText(String(this.score)); this.left += swish ? 2 : 1; }
      this.netSwing = (b.vx > 0 ? 1 : -1) * 1.5;
      Kit.sfx(this, swish ? "swish" : "score", { volume: 0.8 }); Arcade.vibrate(15);
      Kit.floatText(this, this.hoop.x, this.hoop.y - 200, `${swish ? "SWISH! " : ""}+${pts}`, swish ? "#7dff9a" : "#ffffff", 40);
      if (onFire) { this.fireText.setText(`ON FIRE x2  ·  streak ${this.streak}`); if (this.streak === 3) Kit.sfx(this, "fire", { volume: 0.7 }); }
      Arcade.trophies.report("hoops", { type: "score", swish, streak: this.streak, made: this.made });
    }

    end() {
      this.state = "over"; this.timeText.setText("0");
      if (this.pauseBtn) this.pauseBtn.setVisible(false);
      Kit.sfx(this, "buzzer", { volume: 0.8 });
      const newBest = this.score > 0 && store.best("best", this.score);
      Arcade.trophies.report("hoops", { type: "over", score: this.score, made: this.made, shots: this.shots });
      this.time.delayedCall(900, () => Kit.results(this, {
        title: newBest ? "New Best!" : "Buzzer!",
        lines: [["Points", String(this.score)], ["Baskets", `${this.made} of ${this.shots}`], ["Best", String(store.get("best", 0))]],
        buttons: [
          { label: "Play again", color: "green", icon: "return", sfx: "ui-confirm", onClick: () => this.scene.restart({ skipTitle: true }) },
          { label: "Menu", color: "blue", icon: "menuGrid", onClick: () => this.scene.restart({}) },
        ],
      }));
    }
  }

  window.__hoops = { GRAV };
  Kit.boot({ id: "hoops", orientation: "portrait", width: W, height: H, backgroundColor: "#22295a", scenes: [Preload, Court] });
})();
