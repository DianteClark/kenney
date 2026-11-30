/* Brick Blitz – breakout with power-ups (Kenney Puzzle Pack 1). Portrait. */
(function () {
  "use strict";
  let W = 720, H = 1280;
  const store = Arcade.store("bricks");
  const F = (n) => n + ".png";
  const clamp = Phaser.Math.Clamp, rand = Phaser.Math.FloatBetween;
  const COLS = 9, BW = 72, BH = 36, TOP = 210;
  // level maps: one char per brick. r y g b p = colours (1 hit), s = steel (2 hits), x = unbreakable, . = empty
  const LEVELS = [
    ["rrrrrrrrr", "yyyyyyyyy", "ggggggggg", "bbbbbbbbb"],
    [".rrrrrrr.", "ryyyyyyyr", "rygggggyr", "ryyyyyyyr", ".rrrrrrr."],
    ["b.b.b.b.b", ".g.g.g.g.", "y.y.y.y.y", ".r.r.r.r.", "p.p.p.p.p"],
    ["sssssssss", "r.r.r.r.r", "yyyyyyyyy", "g.g.g.g.g", "bbbbbbbbb"],
    ["....p....", "...ppp...", "..ppppp..", ".rrrrrrr.", "yyyyyyyyy", ".ggggggg."],
    ["xrrrrrrrx", "x.......x", "xyyyyyyyx", "x.......x", "xgggggggx", "xsssssssx"],
    ["rrr...bbb", "rrr...bbb", "...ggg...", "...ggg...", "yyy...ppp", "yyy...ppp"],
    ["sbsbsbsbs", "bsbsbsbsb", "sbsbsbsbs", "rrrrrrrrr", "yyyyyyyyy"],
    ["x.x.x.x.x", "rrrrrrrrr", "sssssssss", "ggggggggg", "x.x.x.x.x", "bbbbbbbbb"],
    ["ppppppppp", "psssssssp", "psrrrrrsp", "psryyyrsp", "psrrrrrsp", "psssssssp", "ppppppppp"],
    ["rygbprygb", "ygbprygbp", "gbprygbpr", "bprygbpry", "sssssssss", "x...x...x"],
    ["sssssssss", "sxxxsxxxs", "srrrsyyys", "sgggsbbbs", "sssssssss", "ppppppppp"],
  ];
  const COLOR = { r: "red", y: "yellow", g: "green", b: "blue", p: "purple", s: "grey", x: "purple" };
  const POWERS = [["wide", "W", 0x4cc26a], ["multi", "M", 0x3aa8f0], ["slow", "S", 0xffcf4a], ["life", "+", 0xe5534b], ["laser", "L", 0xb06bff]];

  class Preload extends Phaser.Scene {
    constructor() { super("Preload"); }
    preload() {
      Kit.preloadShared(this);
      this.load.atlasXML("pp", "assets/pp.png", "assets/pp.xml");
      ["brick", "bounce", "steel", "power", "lose", "clear", "gameover", "music"].forEach((k) => this.load.audio(k, `assets/${k}.mp3`));
    }
    create() { this.scene.start("Game"); }
  }

  class Game extends Phaser.Scene {
    constructor() { super("Game"); }
    init(d) { this.level = (d && d.level) || 0; this.carry = d && d.carry; }

    create() {
      W = this.scale.width; H = this.scale.height;
      this.cameras.main.setBackgroundColor(0x1d2550);
      const g = this.add.graphics();
      g.fillGradientStyle(0x2a3a8a, 0x2a3a8a, 0x141a3a, 0x141a3a, 1).fillRect(0, 0, W, H);
      for (let i = 0; i < 40; i++) this.add.image(rand(0, W), rand(0, H), "pp", F("particleSmallStar")).setAlpha(rand(0.15, 0.5)).setScale(rand(0.5, 1));
      this.best = store.get("best", 0);
      this.score = this.carry ? this.carry.score : 0;
      this.lives = this.carry ? this.carry.lives : 3;
      this.state = "title";
      this.balls = []; this.drops = []; this.lasers = [];
      this.wideT = 0; this.slowT = 0; this.laserT = 0; this.laserCd = 0;
      this.ox = (W - COLS * BW) / 2;
      this.buildBricks();
      this.paddle = this.add.image(W / 2, H - 170, "pp", F("paddleBlu")).setScale(0.8);
      this.pw = this.paddle.displayWidth;
      this.newBall(true);
      this.buildHud();
      this.input.on("pointermove", (p) => { if (this.state === "play" || this.state === "serve") this.targetX = p.x; });
      this.input.on("pointerdown", (p, over) => { if (over.length) return; this.targetX = p.x; if (this.state === "serve") this.launch(); });
      this.keys = this.input.keyboard ? this.input.keyboard.addKeys("LEFT,RIGHT,SPACE,A,D") : null;
      this.targetX = W / 2;
      Kit.music(this, "music", 0.35);
      Kit.fadeIn(this);
      if (this.carry) this.serve(); else this.buildTitle();
    }

    buildBricks() {
      this.bricks = [];
      const map = LEVELS[this.level % LEVELS.length], loop = Math.floor(this.level / LEVELS.length);
      map.forEach((row, r) => [...row].forEach((ch, c) => {
        if (ch === ".") return;
        const x = this.ox + c * BW + BW / 2, y = TOP + r * BH + BH / 2;
        const hard = ch === "s" || (loop > 0 && ch !== "x" && (r + c) % 3 === 0);
        const im = this.add.image(x, y, "pp", F(`element_${COLOR[ch]}_rectangle${ch === "x" ? "_glossy" : hard ? "_glossy" : ""}`)).setDisplaySize(BW - 2, BH - 2);
        if (ch === "x") im.setTint(0x777799);
        this.bricks.push({ im, x, y, hp: ch === "x" ? 999 : hard ? 2 : 1, solid: ch === "x", ch });
      }));
    }

    buildHud() {
      this.scoreText = this.add.text(28, 26, "0", Kit.style(44, "#ffffff", { align: "left" })).setOrigin(0, 0).setDepth(50);
      this.levelText = Kit.text(this, 0, 0, "", 26, "#c9cff5").setDepth(50);
      Kit.anchor(this, this.levelText, 0.5, 0, 0, 52);
      this.lifeIcons = this.add.container(30, 112).setDepth(50);
      this.refreshHud();
      this.pauseBtn = Kit.pauseControls(this, [1, -52], 52, { restart: () => this.scene.restart({ level: 0 }) });
    }
    refreshHud() {
      this.scoreText.setText(this.score.toLocaleString());
      this.levelText.setText(`LEVEL ${this.level + 1}`);
      this.lifeIcons.removeAll(true);
      for (let i = 0; i < this.lives; i++) this.lifeIcons.add(this.add.image(i * 34, 0, "pp", F("ballBlue")).setScale(0.55).setOrigin(0, 0.5));
    }

    buildTitle() {
      const ui = this.titleUI = this.add.container(0, 0).setDepth(100);
      const t = Kit.text(this, W / 2, H * 0.47, "BRICK BLITZ", 80, "#ffffff").setShadow(0, 6, "#0b1030", 0, false, true);
      const sub = Kit.text(this, W / 2, H * 0.47 + 70, this.best ? `Best ${this.best.toLocaleString()}` : "Smash every brick", 28, "#ffcf4a");
      const play = Kit.button(this, W / 2, H * 0.47 + 180, { label: "Play", color: "green", icon: "right", w: 320, h: 96, size: 36, sfx: "ui-confirm", onClick: () => { ui.destroy(true); this.titleUI = null; this.serve(); } });
      ui.add([t, sub, play]);
      ui.add(Kit.iconButton(this, 56, 56, "home", { size: 72, color: "grey", sfx: "ui-back", onClick: () => Arcade.home() }));
      Kit.popIn(this, t);
    }

    newBall(stuck) {
      const b = this.add.image(this.paddle.x, this.paddle.y - 34, "pp", F("ballBlue")).setScale(0.75);
      b.vx = 0; b.vy = 0; b.stuck = !!stuck; b.r = 15;
      this.balls.push(b);
      return b;
    }
    serve() { this.state = "serve"; this.hint = this.hint || Kit.text(this, W / 2, H - 260, "Tap to launch", 28, "#ffffff").setDepth(50); this.hint.setVisible(true); }
    launch() {
      this.state = "play"; if (this.hint) this.hint.setVisible(false);
      const sp = this.speed();
      this.balls.forEach((b) => { if (b.stuck) { b.stuck = false; const a = -Math.PI / 2 + rand(-0.35, 0.35); b.vx = Math.cos(a) * sp; b.vy = Math.sin(a) * sp; } });
    }
    speed() { return Math.min(1100, 640 + this.level * 30) * (this.slowT > 0 ? 0.68 : 1); }

    update(time, deltaMs) {
      const dt = Math.min(deltaMs, 40) / 1000;
      if (this.state === "title" || this.state === "over" || this.state === "clear") return;
      // paddle
      if (this.keys) { if (this.keys.LEFT.isDown || this.keys.A.isDown) this.targetX -= 900 * dt; if (this.keys.RIGHT.isDown || this.keys.D.isDown) this.targetX += 900 * dt; if (Phaser.Input.Keyboard.JustDown(this.keys.SPACE) && this.state === "serve") this.launch(); }
      const pwTarget = (this.wideT > 0 ? 1.45 : 1) * 208 * 0.8;
      this.pw += (pwTarget - this.pw) * Math.min(1, dt * 8);
      this.paddle.setDisplaySize(this.pw, 38);
      this.targetX = clamp(this.targetX, this.pw / 2, W - this.pw / 2);
      this.paddle.x += (this.targetX - this.paddle.x) * Math.min(1, dt * 20);
      this.wideT -= dt; this.laserT -= dt; this.laserCd -= dt;
      if (this.slowT > 0) { this.slowT -= dt; if (this.slowT <= 0) this.balls.forEach((b) => { const s = Math.hypot(b.vx, b.vy); if (s) { b.vx *= this.speed() / s; b.vy *= this.speed() / s; } }); }
      this.paddle.setTint(this.laserT > 0 ? 0xd9b3ff : 0xffffff);
      if (this.laserT > 0 && this.laserCd <= 0 && this.state === "play") this.fireLaser();
      // balls (sub-stepped so fast balls never tunnel through bricks)
      for (const b of this.balls.slice()) {
        if (b.stuck) { b.x = this.paddle.x; b.y = this.paddle.y - 34; continue; }
        const steps = Math.ceil(Math.hypot(b.vx, b.vy) * dt / 10);
        for (let k = 0; k < steps; k++) { if (this.moveBall(b, dt / steps)) break; }
      }
      this.updateDrops(dt);
      this.updateLasers(dt);
    }

    moveBall(b, dt) {
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx); this.blip(); }
      if (b.x > W - b.r) { b.x = W - b.r; b.vx = -Math.abs(b.vx); this.blip(); }
      if (b.y < 150 + b.r) { b.y = 150 + b.r; b.vy = Math.abs(b.vy); this.blip(); }
      // paddle: bounce angle depends on where it hits
      const p = this.paddle;
      if (b.vy > 0 && b.y + b.r > p.y - 19 && b.y < p.y + 10 && Math.abs(b.x - p.x) < this.pw / 2 + b.r * 0.6) {
        const off = clamp((b.x - p.x) / (this.pw / 2), -1, 1), sp = this.speed();
        const a = -Math.PI / 2 + off * 1.05;
        b.vx = Math.cos(a) * sp; b.vy = Math.sin(a) * sp; b.y = p.y - 19 - b.r;
        Kit.sfx(this, "bounce", { volume: 0.5 }); this.combo = 0;
      }
      if (b.y > H + 40) { this.loseBall(b); return true; }
      // bricks
      for (const br of this.bricks) {
        if (!br.im.active) continue;
        const dx = b.x - br.x, dy = b.y - br.y, ox = BW / 2 + b.r - Math.abs(dx), oy = BH / 2 + b.r - Math.abs(dy);
        if (ox <= 0 || oy <= 0) continue;
        if (ox < oy) { b.vx = Math.sign(dx) * Math.abs(b.vx); b.x += Math.sign(dx) * ox; } else { b.vy = Math.sign(dy) * Math.abs(b.vy); b.y += Math.sign(dy) * oy; }
        this.hitBrick(br);
        return false;
      }
      return false;
    }
    blip() { Kit.sfx(this, "bounce", { volume: 0.25, rate: 1.4 }); }

    hitBrick(br) {
      if (br.solid) { Kit.sfx(this, "steel", { volume: 0.4 }); return; }
      br.hp--;
      if (br.hp > 0) { br.im.setFrame(F(`element_${COLOR[br.ch]}_rectangle`)).setDisplaySize(BW - 2, BH - 2).setAlpha(0.8); Kit.sfx(this, "steel", { volume: 0.4, rate: 1.3 }); return; }
      this.combo = (this.combo || 0) + 1;
      const pts = 10 * Math.min(10, this.combo) + this.level * 2;
      this.score += pts; this.refreshHud();
      Kit.sfx(this, "brick", { volume: 0.5, rate: 0.9 + Math.min(this.combo, 10) * 0.05 });
      Arcade.vibrate(6);
      const im = br.im; br.im = { active: false };
      this.tweens.add({ targets: im, scale: im.scale * 1.3, alpha: 0, duration: 160, onComplete: () => im.destroy() });
      const burst = this.add.particles(br.x, br.y, "pp", { frame: F("particleStar"), lifespan: 400, speed: { min: 80, max: 220 }, scale: { start: 0.5, end: 0 }, emitting: false });
      burst.explode(6); this.time.delayedCall(450, () => burst.destroy());
      if (Math.random() < 0.13) this.dropPower(br.x, br.y);
      if (!this.bricks.some((q) => q.im.active && !q.solid)) this.levelClear();
    }

    dropPower(x, y) {
      const [kind, letter, color] = POWERS[Math.floor(Math.random() * POWERS.length)];
      const c = this.add.container(x, y);
      c.add([this.add.rectangle(0, 0, 64, 30, color).setStrokeStyle(3, 0xffffff), Kit.text(this, 0, -1, letter, 22, "#ffffff")]);
      c.kind = kind; this.drops.push(c);
    }
    updateDrops(dt) {
      for (let i = this.drops.length - 1; i >= 0; i--) {
        const d = this.drops[i]; d.y += 260 * dt;
        if (Math.abs(d.y - this.paddle.y) < 30 && Math.abs(d.x - this.paddle.x) < this.pw / 2 + 30) { this.takePower(d.kind); d.destroy(); this.drops.splice(i, 1); continue; }
        if (d.y > H + 40) { d.destroy(); this.drops.splice(i, 1); }
      }
    }
    takePower(kind) {
      Kit.sfx(this, "power", { volume: 0.7 }); Arcade.vibrate(15);
      this.powers = (this.powers || 0) + 1;
      const label = { wide: "WIDE PADDLE", multi: "MULTI-BALL", slow: "SLOW BALL", life: "EXTRA LIFE", laser: "LASERS" }[kind];
      Kit.floatText(this, this.paddle.x, this.paddle.y - 60, label, "#ffcf4a", 28);
      if (kind === "wide") this.wideT = 12;
      if (kind === "slow") { this.slowT = 10; this.balls.forEach((b) => { b.vx *= 0.68; b.vy *= 0.68; }); }
      if (kind === "life") { this.lives = Math.min(6, this.lives + 1); this.refreshHud(); }
      if (kind === "laser") this.laserT = 8;
      if (kind === "multi") {
        const src = this.balls.find((b) => !b.stuck) || this.balls[0];
        for (const a of [-0.5, 0.5]) { const nb = this.newBall(false); nb.x = src.x; nb.y = src.y; const sp = this.speed(), ang = Math.atan2(src.vy || -1, src.vx || 0) + a; nb.vx = Math.cos(ang) * sp; nb.vy = Math.sin(ang) * sp; if (nb.vy > -100) nb.vy = -Math.abs(nb.vy) - 200; }
        Arcade.trophies.report("bricks", { type: "multi", balls: this.balls.length });
      }
    }
    fireLaser() {
      this.laserCd = 0.35;
      for (const s of [-1, 1]) { const l = this.add.rectangle(this.paddle.x + s * (this.pw / 2 - 12), this.paddle.y - 26, 6, 26, 0xd9b3ff); this.lasers.push(l); }
      Kit.sfx(this, "bounce", { volume: 0.3, rate: 2 });
    }
    updateLasers(dt) {
      for (let i = this.lasers.length - 1; i >= 0; i--) {
        const l = this.lasers[i]; l.y -= 900 * dt;
        const br = this.bricks.find((q) => q.im.active && Math.abs(q.x - l.x) < BW / 2 && Math.abs(q.y - l.y) < BH / 2 + 10);
        if (br || l.y < 150) { if (br) this.hitBrick(br); l.destroy(); this.lasers.splice(i, 1); }
      }
    }

    loseBall(b) {
      b.destroy(); this.balls = this.balls.filter((q) => q !== b);
      if (this.balls.length) return;
      this.lives--; this.refreshHud();
      Kit.sfx(this, "lose", { volume: 0.7 }); Arcade.vibrate([30, 30, 50]); this.cameras.main.shake(200, 0.008);
      this.drops.forEach((d) => d.destroy()); this.drops = []; this.wideT = 0; this.slowT = 0; this.laserT = 0;
      if (this.lives <= 0) return this.gameOver();
      this.newBall(true); this.serve();
    }

    levelClear() {
      this.state = "clear";
      Kit.sfx(this, "clear", { volume: 0.8 });
      const bonus = 200 + this.lives * 100;
      this.score += bonus; this.refreshHud();
      store.best("level", this.level + 1);
      Arcade.trophies.report("bricks", { type: "clear", level: this.level + 1, lives: this.lives });
      this.balls.forEach((b) => { b.vx = 0; b.vy = 0; });
      const t = Kit.text(this, W / 2, H * 0.45, `LEVEL ${this.level + 1} CLEAR!`, 54, "#ffcf4a").setDepth(60);
      Kit.text(this, W / 2, H * 0.45 + 60, `+${bonus} bonus`, 30, "#ffffff").setDepth(60);
      Kit.popIn(this, t);
      this.time.delayedCall(1800, () => this.scene.restart({ level: this.level + 1, carry: { score: this.score, lives: this.lives } }));
    }

    gameOver() {
      this.state = "over";
      if (this.pauseBtn) this.pauseBtn.setVisible(false);
      const newBest = this.score > 0 && store.best("best", this.score);
      Arcade.trophies.report("bricks", { type: "over", score: this.score, level: this.level + 1, powers: this.powers || 0 });
      Kit.stopMusic(); Kit.sfx(this, "gameover", { volume: 0.7 });
      Kit.results(this, {
        title: newBest ? "New Best!" : "Game Over",
        lines: [["Score", this.score.toLocaleString()], ["Reached level", String(this.level + 1)], ["Best", store.get("best", 0).toLocaleString()]],
        buttons: [
          { label: "Play again", color: "green", icon: "return", sfx: "ui-confirm", onClick: () => { Kit.music(this, "music", 0.35); this.scene.restart({ level: 0, carry: { score: 0, lives: 3 } }); } },
          { label: "Menu", color: "blue", icon: "menuGrid", onClick: () => { Kit.music(this, "music", 0.35); this.scene.restart({ level: 0 }); } },
        ],
      });
    }
  }

  Kit.boot({ id: "bricks", orientation: "portrait", width: W, height: H, backgroundColor: "#1d2550", scenes: [Preload, Game] });
})();
