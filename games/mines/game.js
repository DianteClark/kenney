/* Mine Field – minesweeper with three sizes, a flag mode toggle and a safe first tap (Kenney Tank Pack + Board Game Icons). Portrait. */
(function () {
  "use strict";
  let W = 720, H = 1280;
  const store = Arcade.store("mines");
  const SIZES = { easy: { c: 8, r: 10, m: 10, name: "Easy" }, medium: { c: 10, r: 14, m: 22, name: "Medium" }, hard: { c: 12, r: 18, m: 40, name: "Hard" } };
  const NUM = ["", "#3a7bd5", "#3c9a4a", "#d9503f", "#6a3fb0", "#a3402c", "#2a9a9a", "#333333", "#777777"];

  class Preload extends Phaser.Scene {
    constructor() { super("Preload"); }
    preload() {
      Kit.preloadShared(this);
      this.load.image("mine", "assets/mine.png"); this.load.image("flag", "assets/flag.png");
      ["dig", "flag", "boom", "open", "win", "music"].forEach((k) => this.load.audio(k, `assets/${k}.mp3`));
    }
    create() { this.scene.start("Game"); }
  }

  class Game extends Phaser.Scene {
    constructor() { super("Game"); }
    init(d) { this.diff = (d && d.diff) || store.get("diff", "easy"); this.skipTitle = !!(d && d.skipTitle); }
    create() {
      W = this.scale.width; H = this.scale.height;
      const g0 = this.add.graphics(); g0.fillGradientStyle(0x5a7a3a, 0x5a7a3a, 0x3a5226, 0x3a5226, 1).fillRect(0, 0, W, H);
      const S = this.S = SIZES[this.diff];
      this.cs = Math.floor(Math.min((W - 40) / S.c, (H - 330) / S.r));
      this.ox = Math.round((W - S.c * this.cs) / 2); this.oy = Math.round(170 + (H - 290 - S.r * this.cs) / 2);
      this.state = "title"; this.first = true; this.flagMode = false; this.t = 0; this.revealed = 0;
      this.cells = [];
      for (let r = 0; r < S.r; r++) for (let c = 0; c < S.c; c++) this.cells.push({ r, c, mine: false, n: 0, open: false, flag: false });
      this.tileG = this.add.graphics(); this.layer = this.add.layer();
      this.drawAll();
      // HUD
      this.mineText = this.add.text(28, 30, "", Kit.style(34, "#ffffff", { align: "left" })).setOrigin(0, 0);
      this.timeText = Kit.text(this, 0, 0, "0:00", 34, "#ffffff"); Kit.anchor(this, this.timeText, 0.5, 0, 0, 50);
      this.modeBtn = Kit.button(this, 0, 0, { label: "Dig", icon: "target", color: "blue", w: 240, h: 84, size: 28, sfx: "ui-toggle", onClick: () => this.toggleMode() });
      Kit.anchor(this, this.modeBtn, 0.5, 0, 1, -70);
      this.refreshHud();
      this.input.on("pointerdown", (p, over) => { if (!over.length) this.press = { x: p.x, y: p.y, t: p.downTime, done: false }; });
      this.input.on("pointerup", (p) => { const pr = this.press; this.press = null; if (!pr || pr.done || this.state !== "play") return; if (Math.hypot(p.x - pr.x, p.y - pr.y) > 20) return; this.tap(p.x, p.y, this.flagMode); });
      Kit.music(this, "music", 0.3); Kit.fadeIn(this);
      if (this.skipTitle) this.start(); else this.buildTitle();
    }
    update(time, deltaMs) {
      // long press flags too
      if (this.press && !this.press.done && this.state === "play" && time - this.press.t > 380) { this.press.done = true; this.tap(this.press.x, this.press.y, !this.flagMode); }
      if (this.state === "play" && !this.first) { this.t += deltaMs / 1000; const s = Math.floor(this.t); if (s !== this.lastS) { this.lastS = s; this.timeText.setText(`${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`); } }
    }

    buildTitle() {
      const ui = this.titleUI = this.add.container(0, 0).setDepth(100);
      ui.add(this.add.rectangle(W / 2, H / 2, W, H, 0x0b1a10, 0.6));
      const t = Kit.text(this, W / 2, H * 0.3, "MINE FIELD", 82, "#ffffff").setShadow(0, 6, "#1a2a10", 0, false, true);
      ui.add([t, Kit.text(this, W / 2, H * 0.3 + 70, "Clear the field. Don't step on a mine!", 24, "#ffcf4a")]);
      Object.entries(SIZES).forEach(([k, s], i) => {
        const best = store.get("best_" + k, null);
        ui.add(Kit.button(this, W / 2, H * 0.3 + 190 + i * 110, { label: `${s.name}${best ? "  ·  " + best + "s" : ""}`, color: ["green", "yellow", "red"][i], w: 420, h: 90, size: 28, sfx: "ui-confirm",
          onClick: () => { store.set("diff", k); this.scene.restart({ diff: k, skipTitle: true }); } }));
      });
      ui.add(Kit.text(this, W / 2, H * 0.3 + 540, "Tap to dig · long-press or Flag mode to flag", 22, "#d6f5c0"));
      ui.add(Kit.iconButton(this, 56, 56, "home", { size: 72, color: "grey", sfx: "ui-back", onClick: () => Arcade.home() }));
      Kit.popIn(this, t);
    }
    start() { this.state = "play"; this.pauseBtn = Kit.pauseControls(this, [1, -52], 52, { restart: () => this.scene.restart({ diff: this.diff, skipTitle: true }) }); }
    toggleMode() { this.flagMode = !this.flagMode; this.modeBtn.label.setText(this.flagMode ? "Flag" : "Dig"); this.modeBtn.bg.setTexture(`ui-rectangle-${this.flagMode ? "red" : "blue"}`); }

    at(r, c) { return r >= 0 && c >= 0 && r < this.S.r && c < this.S.c ? this.cells[r * this.S.c + c] : null; }
    around(cell) { const out = []; for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { if (!dr && !dc) continue; const n = this.at(cell.r + dr, cell.c + dc); if (n) out.push(n); } return out; }
    layMines(safe) {
      const banned = new Set([safe, ...this.around(safe)]);
      const pool = Phaser.Utils.Array.Shuffle(this.cells.filter((x) => !banned.has(x)));
      pool.slice(0, this.S.m).forEach((x) => { x.mine = true; });
      this.cells.forEach((x) => { x.n = this.around(x).filter((y) => y.mine).length; });
    }

    tap(x, y, flag) {
      const c = Math.floor((x - this.ox) / this.cs), r = Math.floor((y - this.oy) / this.cs);
      const cell = this.at(r, c); if (!cell) return;
      if (flag) {
        if (cell.open) return;
        cell.flag = !cell.flag; Kit.sfx(this, "flag", { volume: 0.6 }); Arcade.vibrate(12);
        this.drawAll(); this.refreshHud(); return;
      }
      if (cell.flag) return;
      if (this.first) { this.first = false; this.layMines(cell); }
      if (cell.open) { // chord: tapping a number with all its flags placed opens the rest
        const ar = this.around(cell);
        if (cell.n && ar.filter((n) => n.flag).length === cell.n) ar.filter((n) => !n.flag && !n.open).forEach((n) => this.open(n));
        this.drawAll(); this.checkWin(); return;
      }
      this.open(cell);
      this.drawAll(); this.checkWin();
    }
    open(cell) {
      if (cell.open || cell.flag || this.state !== "play") return;
      if (cell.mine) return this.explode(cell);
      const stack = [cell]; let n = 0;
      while (stack.length) {
        const x = stack.pop(); if (x.open || x.flag) continue;
        x.open = true; this.revealed++; n++;
        if (x.n === 0) this.around(x).forEach((y) => { if (!y.open && !y.mine) stack.push(y); });
      }
      Kit.sfx(this, n > 6 ? "open" : "dig", { volume: 0.55, rate: 0.9 + Math.random() * 0.2 });
    }
    checkWin() {
      if (this.state !== "play" || this.revealed < this.cells.length - this.S.m) return;
      this.state = "won";
      if (this.pauseBtn) this.pauseBtn.setVisible(false);
      this.cells.forEach((x) => { if (x.mine) x.flag = true; }); this.drawAll();
      const secs = Math.max(1, Math.round(this.t));
      const newBest = store.best("best_" + this.diff, secs, true);
      store.set("won", store.get("won", 0) + 1);
      Arcade.trophies.report("mines", { type: "win", diff: this.diff, secs });
      Kit.sfx(this, "win", { volume: 0.8 }); Arcade.vibrate([20, 40, 20]);
      this.time.delayedCall(600, () => Kit.results(this, {
        title: "Field cleared!", stars: this.diff === "hard" ? 3 : this.diff === "medium" ? 2 : 1,
        badge: newBest ? "New best time!" : null,
        lines: [["Difficulty", this.S.name], ["Time", secs + " s"], ["Best", store.get("best_" + this.diff, secs) + " s"]],
        buttons: [
          { label: "Play again", color: "green", icon: "return", sfx: "ui-confirm", onClick: () => this.scene.restart({ diff: this.diff, skipTitle: true }) },
          { label: "Menu", color: "blue", icon: "menuGrid", onClick: () => this.scene.restart({ diff: this.diff }) },
        ],
      }));
    }
    explode(cell) {
      this.state = "lost"; cell.open = true; cell.hit = true;
      if (this.pauseBtn) this.pauseBtn.setVisible(false);
      Kit.sfx(this, "boom", { volume: 0.9 }); Arcade.vibrate([60, 40, 80]); this.cameras.main.shake(400, 0.015); this.cameras.main.flash(200, 255, 160, 80);
      Arcade.trophies.report("mines", { type: "lose", diff: this.diff });
      this.cells.filter((x) => x.mine).forEach((x, i) => this.time.delayedCall(80 * i, () => { x.open = true; this.drawAll(); }));
      this.time.delayedCall(1300, () => Kit.results(this, {
        title: "Kaboom!",
        lines: [["Difficulty", this.S.name], ["Cleared", Math.round((this.revealed / (this.cells.length - this.S.m)) * 100) + "%"]],
        buttons: [
          { label: "Try again", color: "green", icon: "return", sfx: "ui-confirm", onClick: () => this.scene.restart({ diff: this.diff, skipTitle: true }) },
          { label: "Menu", color: "blue", icon: "menuGrid", onClick: () => this.scene.restart({ diff: this.diff }) },
        ],
      }));
    }

    drawAll() {
      const g = this.tileG, cs = this.cs; g.clear(); this.layer.removeAll(true);
      for (const x of this.cells) {
        const px = this.ox + x.c * cs, py = this.oy + x.r * cs;
        if (x.open) {
          g.fillStyle(x.hit ? 0xe5534b : (x.r + x.c) % 2 ? 0xe9d6a8 : 0xdfca98, 1).fillRect(px, py, cs, cs);
          if (x.mine) this.layer.add(this.add.image(px + cs / 2, py + cs / 2, "mine").setDisplaySize(cs * 0.8, cs * 0.8));
          else if (x.n) this.layer.add(this.add.text(px + cs / 2, py + cs / 2 + 1, String(x.n), Kit.style(Math.round(cs * 0.55), NUM[x.n])).setOrigin(0.5));
        } else {
          g.fillStyle((x.r + x.c) % 2 ? 0x8fcf5a : 0x9ad965, 1).fillRect(px, py, cs, cs);
          g.fillStyle(0xffffff, 0.18).fillRect(px, py, cs, 3); g.fillStyle(0x000000, 0.12).fillRect(px, py + cs - 3, cs, 3);
          if (x.flag) this.layer.add(this.add.image(px + cs / 2, py + cs / 2, "flag").setDisplaySize(cs * 0.7, cs * 0.7).setTint(0xe5534b));
        }
      }
    }
    refreshHud() { this.mineText.setText(`MINES ${this.S.m - this.cells.filter((x) => x.flag).length}`); }
  }

  Kit.boot({ id: "mines", orientation: "portrait", width: W, height: H, backgroundColor: "#3a5226", scenes: [Preload, Game] });
})();
