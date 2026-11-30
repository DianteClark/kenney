/* Snack Snake – classic snake with pixel snacks (Kenney Pixel Platformer Food Expansion). Portrait. */
(function () {
  "use strict";
  let W = 720, H = 1280;
  const store = Arcade.store("snake");
  const SNACKS = [13, 15, 25, 43, 58, 87, 88, 90, 91, 92, 103, 104, 105, 106, 107, 108, 9];
  const GOLD = 14;
  const DIRS = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  const MODES = [["classic", "Classic", "Walls end the run"], ["wrap", "Wrap", "Swim through the walls"]];

  class Preload extends Phaser.Scene {
    constructor() { super("Preload"); }
    preload() {
      Kit.preloadShared(this);
      this.load.spritesheet("food", "assets/food.png", { frameWidth: 18, frameHeight: 18 });
      ["eat", "gold", "turn", "crash", "speed", "music"].forEach((k) => this.load.audio(k, `assets/${k}.mp3`));
    }
    create() { this.textures.get("food").setFilter(Phaser.Textures.FilterMode.NEAREST); this.scene.start("Game"); }
  }

  class Game extends Phaser.Scene {
    constructor() { super("Game"); }
    init(d) { this.skipTitle = !!(d && d.skipTitle); }
    create() {
      W = this.scale.width; H = this.scale.height;
      this.cameras.main.setBackgroundColor(0x2f5d3a);
      this.mode = store.get("mode", "classic");
      this.cols = 15; this.cs = Math.floor((W - 40) / this.cols);
      this.rows = Math.floor((H - 250) / this.cs);
      this.ox = Math.round((W - this.cols * this.cs) / 2); this.oy = Math.round(150 + (H - 200 - this.rows * this.cs) / 2);
      const g = this.add.graphics();
      g.fillStyle(0x1f3f27, 1).fillRect(this.ox - 10, this.oy - 10, this.cols * this.cs + 20, this.rows * this.cs + 20);
      for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++) g.fillStyle((r + c) % 2 ? 0x8fcf5a : 0x9ad965, 1).fillRect(this.ox + c * this.cs, this.oy + r * this.cs, this.cs, this.cs);
      this.snakeG = this.add.graphics().setDepth(5);
      this.score = 0; this.eaten = 0; this.state = "title"; this.best = store.get("best", 0);
      this.scoreText = this.add.text(28, 26, "0", Kit.style(44, "#ffffff", { align: "left" })).setOrigin(0, 0);
      this.bestText = this.add.text(30, 80, "BEST " + this.best, Kit.style(20, "#d6f5c0", { align: "left" })).setOrigin(0, 0);
      this.reset();
      this.bindInput();
      Kit.music(this, "music", 0.3);
      Kit.fadeIn(this);
      if (this.skipTitle) this.start(); else this.buildTitle();
    }

    reset() {
      const r = Math.floor(this.rows / 2);
      this.body = [[5, r], [4, r], [3, r]];
      this.dir = "right"; this.queue = [];
      this.stepT = 0; this.interval = 0.16;
      this.food = null; this.gold = null; this.goldT = 0;
      this.placeFood();
      this.draw();
    }

    buildTitle() {
      const ui = this.titleUI = this.add.container(0, 0).setDepth(100);
      ui.add(this.add.rectangle(W / 2, H / 2, W, H, 0x0b1a10, 0.55));
      const t = Kit.text(this, W / 2, H * 0.36, "SNACK SNAKE", 76, "#ffffff").setShadow(0, 6, "#123018", 0, false, true);
      const sub = Kit.text(this, W / 2, H * 0.36 + 70, this.best ? `Best ${this.best}` : "Eat snacks, grow long!", 24, "#ffcf4a");
      ui.add([t, sub]);
      MODES.forEach(([id, name], i) => {
        const b = Kit.button(this, W / 2 + (i - 0.5) * 230, H * 0.36 + 170, { label: name, color: this.mode === id ? "yellow" : "grey", w: 210, h: 76, size: 26, sfx: "ui-select",
          onClick: () => { this.mode = id; store.set("mode", id); ui.destroy(true); this.buildTitle(); } });
        ui.add(b);
      });
      ui.add(Kit.text(this, W / 2, H * 0.36 + 235, MODES.find((m) => m[0] === this.mode)[2], 22, "#d6f5c0"));
      ui.add(Kit.button(this, W / 2, H * 0.36 + 330, { label: "Play", color: "green", icon: "right", w: 320, h: 96, size: 36, sfx: "ui-confirm", onClick: () => { ui.destroy(true); this.titleUI = null; this.start(); } }));
      ui.add(Kit.text(this, W / 2, H * 0.36 + 430, "Swipe to turn", 22, "#d6f5c0"));
      ui.add(Kit.iconButton(this, 56, 56, "home", { size: 72, color: "grey", sfx: "ui-back", onClick: () => Arcade.home() }));
    }
    start() { this.state = "play"; this.pauseBtn = Kit.pauseControls(this, [1, -52], 52, { restart: () => this.scene.restart({ skipTitle: true }) }); }

    bindInput() {
      this.input.on("pointerdown", (p, over) => { if (!over.length) this.sw = { x: p.x, y: p.y }; });
      const turn = (p) => {
        if (!this.sw || this.state !== "play") return;
        const dx = p.x - this.sw.x, dy = p.y - this.sw.y;
        if (Math.hypot(dx, dy) < 30) return;
        this.turn(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up"));
        this.sw = { x: p.x, y: p.y };   // keep swiping without lifting your finger
      };
      this.input.on("pointermove", (p) => { if (p.isDown) turn(p); });
      this.input.on("pointerup", () => { this.sw = null; });
      const kb = this.input.keyboard;
      if (kb) [["UP", "up"], ["DOWN", "down"], ["LEFT", "left"], ["RIGHT", "right"], ["W", "up"], ["S", "down"], ["A", "left"], ["D", "right"]].forEach(([k, d]) => kb.on("keydown-" + k, () => this.state === "play" && this.turn(d)));
    }
    turn(d) {
      const last = this.queue.length ? this.queue[this.queue.length - 1] : this.dir;
      const [ax, ay] = DIRS[last], [bx, by] = DIRS[d];
      if (d === last || (ax + bx === 0 && ay + by === 0) || this.queue.length >= 2) return;
      this.queue.push(d); Kit.sfx(this, "turn", { volume: 0.25 });
    }

    placeFood(gold) {
      const free = [];
      for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++) if (!this.body.some(([x, y]) => x === c && y === r) && !(this.food && this.food.c === c && this.food.r === r) && !(this.gold && this.gold.c === c && this.gold.r === r)) free.push([c, r]);
      if (!free.length) return null;
      const [c, r] = free[Math.floor(Math.random() * free.length)];
      const im = this.add.image(this.ox + (c + 0.5) * this.cs, this.oy + (r + 0.5) * this.cs, "food", gold ? GOLD : SNACKS[Math.floor(Math.random() * SNACKS.length)]).setDisplaySize(this.cs * 1.25, this.cs * 1.25).setDepth(4);
      this.tweens.add({ targets: im, scale: im.scale * 1.12, yoyo: true, repeat: -1, duration: 400 });
      const f = { c, r, im };
      if (gold) { this.gold = f; this.goldT = 6; } else this.food = f;
      return f;
    }

    update(time, deltaMs) {
      if (this.state !== "play") return;
      const dt = Math.min(deltaMs, 50) / 1000;
      if (this.gold) { this.goldT -= dt; this.gold.im.setAlpha(this.goldT < 2 ? (Math.floor(this.goldT * 8) % 2 ? 0.3 : 1) : 1); if (this.goldT <= 0) { this.gold.im.destroy(); this.gold = null; } }
      this.stepT += dt;
      while (this.stepT >= this.interval && this.state === "play") { this.stepT -= this.interval; this.step(); }
    }

    step() {
      if (this.queue.length) this.dir = this.queue.shift();
      const [dx, dy] = DIRS[this.dir];
      let [hx, hy] = this.body[0]; hx += dx; hy += dy;
      if (this.mode === "wrap") { hx = (hx + this.cols) % this.cols; hy = (hy + this.rows) % this.rows; }
      if (hx < 0 || hy < 0 || hx >= this.cols || hy >= this.rows) return this.die();
      const eatF = this.food && this.food.c === hx && this.food.r === hy, eatG = this.gold && this.gold.c === hx && this.gold.r === hy;
      if (this.body.slice(0, eatF ? this.body.length : -1).some(([x, y]) => x === hx && y === hy)) return this.die();
      this.body.unshift([hx, hy]);
      if (eatF || eatG) {
        const f = eatF ? this.food : this.gold, pts = eatG ? 5 : 1;
        this.score += pts; this.eaten++;
        Kit.sfx(this, eatG ? "gold" : "eat", { volume: 0.6, rate: 1 + Math.min(this.eaten, 30) * 0.01 });
        Arcade.vibrate(8);
        Kit.floatText(this, f.im.x, f.im.y - 20, "+" + pts, eatG ? "#ffcf4a" : "#ffffff", 26);
        f.im.destroy();
        if (eatG) { this.gold = null; this.body.push(this.body[this.body.length - 1]); this.body.push(this.body[this.body.length - 1]); }
        else { this.food = null; this.placeFood(); if (!this.gold && Math.random() < 0.18) this.placeFood(true); }
        if (this.eaten % 5 === 0) { this.interval = Math.max(0.065, this.interval * 0.92); Kit.sfx(this, "speed", { volume: 0.4 }); }
        this.scoreText.setText(String(this.score));
        Arcade.trophies.report("snake", { type: "eat", length: this.body.length, gold: eatG, mode: this.mode });
      } else this.body.pop();
      this.draw();
    }

    draw() {
      const g = this.snakeG; g.clear();
      const cs = this.cs, pad = Math.max(2, cs * 0.08);
      this.body.slice().reverse().forEach(([c, r], k) => {
        const i = this.body.length - 1 - k, x = this.ox + c * cs, y = this.oy + r * cs;
        const t = i / Math.max(1, this.body.length - 1);
        const col = Phaser.Display.Color.Interpolate.ColorWithColor(Phaser.Display.Color.ValueToColor(0x2e7dd1), Phaser.Display.Color.ValueToColor(0x6fd0ff), 100, Math.round(t * 100));
        g.fillStyle(0x16365e, 1).fillRoundedRect(x + pad - 2, y + pad - 2, cs - 2 * pad + 4, cs - 2 * pad + 4, cs * 0.3);
        g.fillStyle(Phaser.Display.Color.GetColor(col.r, col.g, col.b), 1).fillRoundedRect(x + pad, y + pad, cs - 2 * pad, cs - 2 * pad, cs * 0.26);
        const nx = this.body[i - 1];                                          // bridge to the segment in front
        if (nx && Math.abs(nx[0] - c) + Math.abs(nx[1] - r) === 1) {
          const mx = x + (nx[0] - c) * cs / 2, my = y + (nx[1] - r) * cs / 2;
          g.fillRect(mx + pad, my + pad + (nx[0] !== c ? cs * 0.12 : 0), cs - 2 * pad, cs - 2 * pad - (nx[0] !== c ? cs * 0.24 : 0));
          if (nx[1] !== r) g.fillRect(mx + pad + cs * 0.12, my + pad, cs - 2 * pad - cs * 0.24, cs - 2 * pad);
        }
      });
      // eyes on the head, looking where it goes
      const [hc, hr] = this.body[0], [dx, dy] = DIRS[this.dir];
      const cx = this.ox + (hc + 0.5) * cs, cy = this.oy + (hr + 0.5) * cs, px = -dy, py = dx;
      for (const s of [-1, 1]) {
        const ex = cx + dx * cs * 0.12 + px * s * cs * 0.2, ey = cy + dy * cs * 0.12 + py * s * cs * 0.2;
        g.fillStyle(0xffffff, 1).fillCircle(ex, ey, cs * 0.14);
        g.fillStyle(0x111111, 1).fillCircle(ex + dx * cs * 0.05, ey + dy * cs * 0.05, cs * 0.07);
      }
    }

    die() {
      this.state = "over";
      if (this.pauseBtn) this.pauseBtn.setVisible(false);
      Kit.sfx(this, "crash", { volume: 0.7 }); Arcade.vibrate([40, 30, 60]); this.cameras.main.shake(250, 0.01);
      const newBest = this.score > 0 && store.best("best", this.score);
      Arcade.trophies.report("snake", { type: "over", score: this.score, length: this.body.length, mode: this.mode });
      this.tweens.add({ targets: this.snakeG, alpha: 0.35, yoyo: true, repeat: 3, duration: 120 });
      this.time.delayedCall(800, () => {
        Kit.stopMusic();
        Kit.results(this, {
          title: newBest ? "New Best!" : "Bonk!",
          lines: [["Score", String(this.score)], ["Length", String(this.body.length)], ["Best", String(store.get("best", 0))]],
          buttons: [
            { label: "Play again", color: "green", icon: "return", sfx: "ui-confirm", onClick: () => { Kit.music(this, "music", 0.3); this.scene.restart({ skipTitle: true }); } },
            { label: "Menu", color: "blue", icon: "menuGrid", onClick: () => { Kit.music(this, "music", 0.3); this.scene.restart({ skipTitle: false }); } },
          ],
        });
      });
    }
  }

  Kit.boot({ id: "snake", orientation: "portrait", width: W, height: H, backgroundColor: "#2f5d3a", scenes: [Preload, Game] });
})();
