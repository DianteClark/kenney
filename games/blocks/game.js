/* Block Drop – falling-block puzzle (Kenney Puzzle Pack 1). Portrait.
 * Drag sideways to move, tap to rotate, flick down to drop. */
(function () {
  "use strict";
  let W = 720, H = 1280;
  const store = Arcade.store("blocks");
  const F = (n) => n + ".png";
  const COLS = 10, ROWS = 20;
  const SHAPES = {
    I: { c: "blue", m: [[0, 1], [1, 1], [2, 1], [3, 1]] }, O: { c: "yellow", m: [[1, 0], [2, 0], [1, 1], [2, 1]] },
    T: { c: "purple", m: [[1, 0], [0, 1], [1, 1], [2, 1]] }, S: { c: "green", m: [[1, 0], [2, 0], [0, 1], [1, 1]] },
    Z: { c: "red", m: [[0, 0], [1, 0], [1, 1], [2, 1]] }, J: { c: "blue", m: [[0, 0], [0, 1], [1, 1], [2, 1]] },
    L: { c: "yellow", m: [[2, 0], [0, 1], [1, 1], [2, 1]] },
  };
  const TINT = { J: 0x9fc7ff, L: 0xffd9a0 };      // J and L share art with I and O, so tint them apart
  const SIZE = { I: 4, O: 4, T: 3, S: 3, Z: 3, J: 3, L: 3 };
  const LINE_PTS = [0, 100, 300, 500, 800];

  class Preload extends Phaser.Scene {
    constructor() { super("Preload"); }
    preload() {
      Kit.preloadShared(this);
      this.load.atlasXML("pp", "assets/pp.png", "assets/pp.xml");
      ["move", "land", "line", "tetris", "level", "gameover", "music"].forEach((k) => this.load.audio(k, `assets/${k}.mp3`));
    }
    create() { this.scene.start("Game"); }
  }

  class Game extends Phaser.Scene {
    constructor() { super("Game"); }
    init(d) { this.skipTitle = !!(d && d.skipTitle); }
    create() {
      W = this.scale.width; H = this.scale.height;
      const g = this.add.graphics();
      g.fillGradientStyle(0x3b2a6e, 0x3b2a6e, 0x16123a, 0x16123a, 1).fillRect(0, 0, W, H);
      this.best = store.get("best", 0);
      this.cs = Math.floor(Math.min((W - 210) / COLS, (H - 330) / ROWS));
      this.bx = Math.round((W - 170 - this.cs * COLS) / 2) + 10; this.by = Math.max(150, Math.round((H - this.cs * ROWS) / 2) + 30);
      const board = this.add.graphics();
      board.fillStyle(0x0b0d1c, 0.6).fillRoundedRect(this.bx - 8, this.by - 8, this.cs * COLS + 16, this.cs * ROWS + 16, 14);
      board.lineStyle(1, 0xffffff, 0.05);
      for (let c = 1; c < COLS; c++) board.lineBetween(this.bx + c * this.cs, this.by, this.bx + c * this.cs, this.by + ROWS * this.cs);
      for (let r = 1; r < ROWS; r++) board.lineBetween(this.bx, this.by + r * this.cs, this.bx + COLS * this.cs, this.by + r * this.cs);
      this.grid = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
      this.cells = this.add.layer();
      this.pieceLayer = this.add.layer();
      this.score = 0; this.lines = 0; this.level = 1; this.state = "title";
      this.bag = []; this.next = this.take(); this.hold = null; this.canHold = true;
      // side panel: next + hold
      const px = this.bx + this.cs * COLS + 24 + 70;
      this.add.text(px, this.by + 6, "NEXT", Kit.style(22, "#c9cff5")).setOrigin(0.5, 0);
      this.nextBox = this.add.container(px, this.by + 90);
      this.add.text(px, this.by + 200, "HOLD", Kit.style(22, "#c9cff5")).setOrigin(0.5, 0);
      this.holdBox = this.add.container(px, this.by + 284);
      const holdHit = this.add.rectangle(px, this.by + 260, 150, 150, 0xffffff, 0.001).setInteractive();
      holdHit.on("pointerdown", () => this.doHold());
      this.statText = this.add.text(px, this.by + 380, "", Kit.style(22, "#ffffff", { align: "center", lineSpacing: 10 })).setOrigin(0.5, 0);
      this.scoreText = this.add.text(28, 26, "0", Kit.style(44, "#ffffff", { align: "left" })).setOrigin(0, 0);
      this.bestText = this.add.text(30, 80, "BEST " + this.best.toLocaleString(), Kit.style(20, "#9aa3d6", { align: "left" })).setOrigin(0, 0);
      this.bindInput();
      Kit.music(this, "music", 0.3);
      Kit.fadeIn(this);
      if (this.skipTitle) this.start(); else this.buildTitle();
    }

    buildTitle() {
      const ui = this.titleUI = this.add.container(0, 0).setDepth(100);
      ui.add(this.add.rectangle(W / 2, H / 2, W, H, 0x0b0d1c, 0.55));
      const t = Kit.text(this, W / 2, H * 0.4, "BLOCK DROP", 80, "#ffffff").setShadow(0, 6, "#0b1030", 0, false, true);
      const sub = Kit.text(this, W / 2, H * 0.4 + 72, this.best ? `Best ${this.best.toLocaleString()}` : "Clear lines. Don't top out.", 26, "#ffcf4a");
      const play = Kit.button(this, W / 2, H * 0.4 + 190, { label: "Play", color: "green", icon: "right", w: 320, h: 96, size: 36, sfx: "ui-confirm", onClick: () => { ui.destroy(true); this.titleUI = null; this.start(); } });
      const help = Kit.text(this, W / 2, H * 0.4 + 300, "Drag to move · tap to rotate · flick down to drop", 22, "#c9cff5");
      ui.add([t, sub, play, help, Kit.iconButton(this, 56, 56, "home", { size: 72, color: "grey", sfx: "ui-back", onClick: () => Arcade.home() })]);
      Kit.popIn(this, t);
    }

    start() {
      this.state = "play";
      this.pauseBtn = Kit.pauseControls(this, [1, -52], 52, { restart: () => this.scene.restart({ skipTitle: true }) });
      this.spawn(); this.refresh();
    }

    take() {
      if (!this.bag.length) this.bag = Phaser.Utils.Array.Shuffle(Object.keys(SHAPES).slice());
      return this.bag.pop();
    }
    cellsOf(p, rot, x, y) {
      const n = SIZE[p.k]; let m = SHAPES[p.k].m.map(([a, b]) => [a, b]);
      for (let i = 0; i < (rot == null ? p.rot : rot); i++) m = m.map(([a, b]) => [n - 1 - b, a]);
      return m.map(([a, b]) => [(x == null ? p.x : x) + a, (y == null ? p.y : y) + b]);
    }
    fits(p, rot, x, y) { return this.cellsOf(p, rot, x, y).every(([c, r]) => c >= 0 && c < COLS && r < ROWS && (r < 0 || !this.grid[r][c])); }
    spawn(k) {
      this.piece = { k: k || this.next, rot: 0, x: 3, y: -1 };
      if (!k) this.next = this.take();
      this.fallT = 0; this.lockT = 0; this.canHold = k ? this.canHold : true;
      if (!this.fits(this.piece)) { this.piece.y = -2; if (!this.fits(this.piece)) return this.gameOver(); }
      this.drawPiece(); this.drawSide();
    }
    frame(k) { return F(`element_${SHAPES[k].c}_square${k === "J" || k === "L" || SHAPES[k].c === "purple" ? "" : "_glossy"}`); }
    block(k, x, y, alpha, layer) {
      const im = this.add.image(x, y, "pp", this.frame(k)).setDisplaySize(this.cs - 1, this.cs - 1).setAlpha(alpha == null ? 1 : alpha);
      if (TINT[k]) im.setTint(TINT[k]);
      (layer || this.cells).add(im); return im;
    }
    drawPiece() {
      this.pieceLayer.removeAll(true);
      const p = this.piece; if (!p) return;
      let gy = p.y; while (this.fits(p, p.rot, p.x, gy + 1)) gy++;
      for (const [c, r] of this.cellsOf(p, p.rot, p.x, gy)) if (r >= 0) this.block(p.k, this.bx + (c + 0.5) * this.cs, this.by + (r + 0.5) * this.cs, 0.22, this.pieceLayer);
      for (const [c, r] of this.cellsOf(p)) if (r >= 0) this.block(p.k, this.bx + (c + 0.5) * this.cs, this.by + (r + 0.5) * this.cs, 1, this.pieceLayer);
    }
    drawSide() {
      const mini = (box, k) => {
        box.removeAll(true); if (!k) return;
        const s = 30, pts = SHAPES[k].m, minX = Math.min(...pts.map((q) => q[0])), maxX = Math.max(...pts.map((q) => q[0])), minY = Math.min(...pts.map((q) => q[1])), maxY = Math.max(...pts.map((q) => q[1]));
        pts.forEach(([a, b]) => { const im = this.add.image((a - (minX + maxX) / 2) * s, (b - (minY + maxY) / 2) * s, "pp", this.frame(k)).setDisplaySize(s - 1, s - 1); if (TINT[k]) im.setTint(TINT[k]); box.add(im); });
      };
      mini(this.nextBox, this.next); mini(this.holdBox, this.hold);
      this.holdBox.setAlpha(this.canHold ? 1 : 0.4);
    }
    redrawGrid() {
      this.cells.removeAll(true);
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (this.grid[r][c]) this.block(this.grid[r][c], this.bx + (c + 0.5) * this.cs, this.by + (r + 0.5) * this.cs);
    }
    refresh() {
      this.scoreText.setText(this.score.toLocaleString());
      this.statText.setText(`LEVEL\n${this.level}\n\nLINES\n${this.lines}`);
    }

    // ---------------- actions ----------------
    move(dx) { const p = this.piece; if (!p || !this.fits(p, p.rot, p.x + dx, p.y)) return false; p.x += dx; this.lockT = 0; Kit.sfx(this, "move", { volume: 0.25 }); this.drawPiece(); return true; }
    rotate() {
      const p = this.piece; if (!p) return;
      const nr = (p.rot + 1) % 4;
      for (const k of [0, -1, 1, -2, 2]) if (this.fits(p, nr, p.x + k, p.y)) { p.rot = nr; p.x += k; this.lockT = 0; Kit.sfx(this, "move", { volume: 0.35, rate: 1.4 }); this.drawPiece(); return; }
    }
    soft() { const p = this.piece; if (p && this.fits(p, p.rot, p.x, p.y + 1)) { p.y++; this.score += 1; this.drawPiece(); return true; } return false; }
    hard() { const p = this.piece; if (!p) return; let n = 0; while (this.fits(p, p.rot, p.x, p.y + 1)) { p.y++; n++; } this.score += n * 2; this.lock(); }
    doHold() {
      if (this.state !== "play" || !this.canHold || !this.piece) return;
      const cur = this.piece.k; this.canHold = false;
      Kit.sfx(this, "move", { volume: 0.4, rate: 0.8 });
      if (this.hold) { const h = this.hold; this.hold = cur; this.spawn(h); } else { this.hold = cur; this.spawn(); }
      this.drawSide();
    }
    lock() {
      const p = this.piece; this.piece = null;
      for (const [c, r] of this.cellsOf(p)) { if (r < 0) return this.gameOver(); this.grid[r][c] = p.k; }
      Kit.sfx(this, "land", { volume: 0.5 }); Arcade.vibrate(8);
      const full = []; for (let r = 0; r < ROWS; r++) if (this.grid[r].every(Boolean)) full.push(r);
      this.redrawGrid(); this.pieceLayer.removeAll(true);
      if (full.length) {
        this.state = "clearing";
        full.forEach((r) => { const fl = this.add.rectangle(this.bx + this.cs * COLS / 2, this.by + (r + 0.5) * this.cs, this.cs * COLS, this.cs, 0xffffff, 0.85); this.tweens.add({ targets: fl, alpha: 0, scaleY: 0.2, duration: 260, onComplete: () => fl.destroy() }); });
        Kit.sfx(this, full.length >= 4 ? "tetris" : "line", { volume: 0.7 });
        Arcade.vibrate(full.length >= 4 ? [20, 30, 40] : 15);
        if (full.length >= 4) { this.cameras.main.shake(200, 0.008); Kit.floatText(this, W / 2, H * 0.4, "BLOCK DROP!", "#ffcf4a", 48); }
        this.time.delayedCall(260, () => {
          this.grid = this.grid.filter((_, r) => !full.includes(r));
          while (this.grid.length < ROWS) this.grid.unshift(Array(COLS).fill(null));
          this.lines += full.length; this.score += LINE_PTS[full.length] * this.level;
          const lv = 1 + Math.floor(this.lines / 10);
          if (lv > this.level) { this.level = lv; Kit.sfx(this, "level", { volume: 0.6 }); Kit.floatText(this, W / 2, H * 0.5, `LEVEL ${lv}`, "#7dff9a", 44); }
          Arcade.trophies.report("blocks", { type: "lines", n: full.length, lines: this.lines, level: this.level });
          this.redrawGrid(); this.refresh();
          if (this.state === "clearing") { this.state = "play"; this.spawn(); }
        });
      } else { this.refresh(); this.spawn(); }
    }

    bindInput() {
      this.drag = null;
      this.input.on("pointerdown", (p, over) => { if (over.length || this.state !== "play") return; this.drag = { x0: p.x, y0: p.y, lx: p.x, ly: p.y, t: p.downTime, moved: false, soft: 0 }; });
      this.input.on("pointermove", (p) => {
        const d = this.drag; if (!d || this.state !== "play") return;
        const step = this.cs * 0.9;
        while (p.x - d.lx > step) { this.move(1); d.lx += step; d.moved = true; }
        while (d.lx - p.x > step) { this.move(-1); d.lx -= step; d.moved = true; }
        while (p.y - d.ly > step) { this.soft(); d.ly += step; d.moved = true; d.soft++; }
      });
      this.input.on("pointerup", (p) => {
        const d = this.drag; this.drag = null; if (!d || this.state !== "play") return;
        const dt = p.upTime - d.t, dy = p.y - d.y0, dx = p.x - d.x0;
        if (dy > 90 && dt < 260 && Math.abs(dy) > Math.abs(dx) * 1.5) return this.hard();   // flick down
        if (dy < -90 && dt < 300) return this.doHold();                                       // flick up
        if (!d.moved && Math.hypot(dx, dy) < 18) this.rotate();
      });
      const kb = this.input.keyboard; if (!kb) return;
      kb.on("keydown-LEFT", () => this.state === "play" && this.move(-1)); kb.on("keydown-RIGHT", () => this.state === "play" && this.move(1));
      kb.on("keydown-UP", () => this.state === "play" && this.rotate()); kb.on("keydown-DOWN", () => this.state === "play" && this.soft());
      kb.on("keydown-SPACE", () => this.state === "play" && this.hard()); kb.on("keydown-C", () => this.doHold());
    }

    update(time, deltaMs) {
      if (this.state !== "play" || !this.piece) return;
      const dt = Math.min(deltaMs, 50) / 1000;
      const interval = Math.max(0.06, 0.9 * Math.pow(0.84, this.level - 1));
      this.fallT += dt;
      if (this.fallT >= interval) {
        this.fallT = 0;
        const p = this.piece;
        if (this.fits(p, p.rot, p.x, p.y + 1)) { p.y++; this.drawPiece(); }
      }
      const p = this.piece;
      if (p && !this.fits(p, p.rot, p.x, p.y + 1)) { this.lockT += dt; if (this.lockT > 0.5) this.lock(); }
    }

    gameOver() {
      if (this.state === "over") return;
      this.state = "over"; this.piece = null;
      if (this.pauseBtn) this.pauseBtn.setVisible(false);
      const newBest = this.score > 0 && store.best("best", this.score);
      store.best("lines", this.lines);
      Arcade.trophies.report("blocks", { type: "over", score: this.score, lines: this.lines, level: this.level });
      Kit.stopMusic(); Kit.sfx(this, "gameover", { volume: 0.7 });
      this.cells.list.forEach((im, i) => this.tweens.add({ targets: im, alpha: 0.25, delay: i * 4, duration: 200 }));
      this.time.delayedCall(700, () => Kit.results(this, {
        title: newBest ? "New Best!" : "Topped out!",
        lines: [["Score", this.score.toLocaleString()], ["Lines", String(this.lines)], ["Level", String(this.level)], ["Best", store.get("best", 0).toLocaleString()]],
        buttons: [
          { label: "Play again", color: "green", icon: "return", sfx: "ui-confirm", onClick: () => { Kit.music(this, "music", 0.3); this.scene.restart({ skipTitle: true }); } },
          { label: "Menu", color: "blue", icon: "menuGrid", onClick: () => { Kit.music(this, "music", 0.3); this.scene.restart({ skipTitle: false }); } },
        ],
      }));
    }
  }

  Kit.boot({ id: "blocks", orientation: "portrait", width: W, height: H, backgroundColor: "#16123a", scenes: [Preload, Game] });
})();
