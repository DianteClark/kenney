/* Four Up – connect four against the computer or a friend (Kenney Animal Pack Remastered). Portrait. */
(function () {
  "use strict";
  let W = 720, H = 1280;
  const store = Arcade.store("four");
  const C = 7, R = 6;
  const LEVELS = [["easy", "Easy", 1], ["normal", "Normal", 3], ["hard", "Hard", 5]];
  const TEAMS = [["panda", "frog"], ["chick", "pig"], ["penguin", "rabbit"]];

  // ---------------- AI: negamax with alpha-beta on a column-major board ----------------
  function winner(b) {
    for (let c = 0; c < C; c++) for (let r = 0; r < R; r++) {
      const p = b[c][r]; if (!p) continue;
      for (const [dc, dr] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
        let k = 1; while (k < 4) { const cc = c + dc * k, rr = r + dr * k; if (cc < 0 || cc >= C || rr < 0 || rr >= R || b[cc][rr] !== p) break; k++; }
        if (k === 4) return { p, cells: [0, 1, 2, 3].map((i) => [c + dc * i, r + dr * i]) };
      }
    }
    return null;
  }
  function scoreLine(cnt, opp) { if (opp) return 0; return cnt === 3 ? 6 : cnt === 2 ? 2 : 0; }
  function evaluate(b, me) {
    let s = 0;
    for (let r = 0; r < R; r++) if (b[3][r] === me) s += 3; else if (b[3][r]) s -= 3;
    for (let c = 0; c < C; c++) for (let r = 0; r < R; r++) for (const [dc, dr] of [[1, 0], [0, 1], [1, 1], [1, -1]]) {
      const ec = c + dc * 3, er = r + dr * 3; if (ec < 0 || ec >= C || er < 0 || er >= R) continue;
      let m = 0, o = 0; for (let k = 0; k < 4; k++) { const v = b[c + dc * k][r + dr * k]; if (v === me) m++; else if (v) o++; }
      s += scoreLine(m, o) - scoreLine(o, m) * 1.1;
    }
    return s;
  }
  const ORDER = [3, 2, 4, 1, 5, 0, 6];
  function negamax(b, depth, alpha, beta, me, other) {
    const w = winner(b); if (w) return w.p === me ? 1000 + depth : -1000 - depth;
    if (depth === 0 || b.every((col) => col.length >= R)) return evaluate(b, me);
    let best = -Infinity;
    for (const c of ORDER) {
      if (b[c].length >= R) continue;
      b[c].push(me);
      const v = -negamax(b, depth - 1, -beta, -alpha, other, me);
      b[c].pop();
      if (v > best) best = v; if (v > alpha) alpha = v; if (alpha >= beta) break;
    }
    return best;
  }
  function aiMove(b, depth, me, other) {
    let best = -Infinity, pick = 3;
    for (const c of ORDER) {
      if (b[c].length >= R) continue;
      b[c].push(me); const v = -negamax(b, depth - 1, -Infinity, Infinity, other, me) + Math.random() * (depth <= 1 ? 6 : 0.5); b[c].pop();
      if (v > best) { best = v; pick = c; }
    }
    return pick;
  }

  class Preload extends Phaser.Scene {
    constructor() { super("Preload"); }
    preload() {
      Kit.preloadShared(this);
      ["panda", "frog", "chick", "pig", "penguin", "rabbit"].forEach((k) => this.load.image(k, `assets/${k}.png`));
      ["drop", "hover", "win", "lose", "music"].forEach((k) => this.load.audio(k, `assets/${k}.mp3`));
    }
    create() { this.scene.start("Game"); }
  }

  class Game extends Phaser.Scene {
    constructor() { super("Game"); }
    init(d) { this.cfg = d && d.mode ? d : null; }
    create() {
      W = this.scale.width; H = this.scale.height;
      const g0 = this.add.graphics(); g0.fillGradientStyle(0xbfe6ff, 0xbfe6ff, 0x7cc4f0, 0x7cc4f0, 1).fillRect(0, 0, W, H);
      this.cs = Math.floor(Math.min((W - 50) / C, (H - 520) / R));
      this.bw = this.cs * C; this.bh = this.cs * R;
      this.ox = (W - this.bw) / 2; this.oy = Math.max(300, (H - this.bh) / 2 + 40);
      this.tokens = this.add.layer();
      // the board: a blue frame with round holes, drawn above the tokens
      const frame = this.add.graphics().setDepth(5);
      frame.fillStyle(0x2f6fd6, 1).fillRoundedRect(this.ox - 16, this.oy - 16, this.bw + 32, this.bh + 32, 26);
      const holes = this.make.graphics({ add: false });
      for (let c = 0; c < C; c++) for (let r = 0; r < R; r++) holes.fillStyle(0xffffff).fillCircle(this.ox + (c + 0.5) * this.cs, this.oy + (R - r - 0.5) * this.cs, this.cs * 0.4);
      const mask = holes.createGeometryMask(); mask.setInvertAlpha(true); frame.setMask(mask);
      const rims = this.add.graphics().setDepth(6);
      for (let c = 0; c < C; c++) for (let r = 0; r < R; r++) rims.lineStyle(4, 0x1c4ea8, 1).strokeCircle(this.ox + (c + 0.5) * this.cs, this.oy + (R - r - 0.5) * this.cs, this.cs * 0.4);
      this.add.rectangle(W / 2, this.oy + this.bh + 16 + 18, this.bw + 70, 36, 0x1c4ea8).setDepth(6);
      this.ghost = this.add.image(0, this.oy - this.cs * 0.7, "panda").setAlpha(0.6).setVisible(false).setDepth(7);
      this.statusText = Kit.text(this, W / 2, this.oy - this.cs * 1.6, "", 34, "#1d3b78").setDepth(8);
      this.tally = store.get("tally", { w: 0, l: 0, d: 0 });
      this.tallyText = Kit.text(this, W / 2, 60, "", 26, "#1d3b78");
      this.refreshTally();
      this.input.on("pointermove", (p) => this.hover(p.x));
      this.input.on("pointerup", (p) => { if (this.state === "human" && p.y > this.oy - this.cs * 2 && p.y < this.oy + this.bh + 40) this.humanDrop(this.colAt(p.x)); });
      Kit.music(this, "music", 0.3); Kit.fadeIn(this);
      if (this.cfg) this.startMatch(); else this.buildTitle();
    }
    refreshTally() { this.tallyText.setText(`WINS ${this.tally.w}   ·   LOSSES ${this.tally.l}   ·   DRAWS ${this.tally.d}`); }

    buildTitle() {
      this.state = "title";
      const ui = this.add.container(0, 0).setDepth(100); this.titleUI = ui;
      ui.add(this.add.rectangle(W / 2, H / 2, W, H, 0x0b1a3a, 0.6));
      const t = Kit.text(this, W / 2, H * 0.22, "FOUR UP", 92, "#ffffff").setShadow(0, 6, "#123070", 0, false, true);
      ui.add([t, Kit.text(this, W / 2, H * 0.22 + 76, "Line up four in a row to win", 26, "#ffcf4a")]);
      LEVELS.forEach(([id, name], i) => ui.add(Kit.button(this, W / 2, H * 0.22 + 200 + i * 104, { label: `vs Computer · ${name}`, color: ["green", "yellow", "red"][i], w: 460, h: 88, size: 26, sfx: "ui-confirm",
        onClick: () => { store.set("level", id); this.scene.restart({ mode: "ai", level: id }); } })));
      ui.add(Kit.button(this, W / 2, H * 0.22 + 520, { label: "Two players", color: "blue", w: 460, h: 88, size: 26, sfx: "ui-confirm", onClick: () => this.scene.restart({ mode: "2p" }) }));
      const team = store.get("team", 0);
      const tb = this.add.container(W / 2, H * 0.22 + 650);
      const paint = () => { tb.removeAll(true); const [a, b] = TEAMS[store.get("team", 0)]; tb.add([this.add.image(-60, 0, a).setScale(0.55), Kit.text(this, 0, 0, "vs", 26, "#ffffff"), this.add.image(60, 0, b).setScale(0.55)]); };
      paint(); ui.add(tb); void team;
      ui.add(Kit.button(this, W / 2, H * 0.22 + 740, { label: "Change team", small: true, color: "grey", w: 260, h: 64, size: 20, sfx: "ui-select", onClick: () => { store.set("team", (store.get("team", 0) + 1) % TEAMS.length); paint(); } }));
      ui.add(Kit.iconButton(this, 56, 56, "home", { size: 72, color: "grey", sfx: "ui-back", onClick: () => Arcade.home() }));
      Kit.popIn(this, t);
    }

    startMatch() {
      this.board = Array.from({ length: C }, () => []);
      this.faces = TEAMS[store.get("team", 0)];
      this.turn = Math.random() < 0.5 || this.cfg.mode === "2p" ? 1 : 2;
      this.depth = (LEVELS.find((l) => l[0] === this.cfg.level) || LEVELS[1])[2];
      this.pauseBtn = Kit.pauseControls(this, [1, -52], 52, { restart: () => this.scene.restart(this.cfg) });
      this.nextTurn();
    }
    colAt(x) { return Phaser.Math.Clamp(Math.floor((x - this.ox) / this.cs), 0, C - 1); }
    hover(x) {
      if (this.state !== "human") return;
      const c = this.colAt(x);
      this.ghost.setVisible(true).setTexture(this.faces[this.turn - 1]).setDisplaySize(this.cs * 0.84, this.cs * 0.84).setX(this.ox + (c + 0.5) * this.cs);
    }
    nextTurn() {
      const w = winner(this.board);
      if (w) return this.finish(w);
      if (this.board.every((col) => col.length >= R)) return this.finish(null);
      const ai = this.cfg.mode === "ai" && this.turn === 2;
      const name = this.cfg.mode === "2p" ? `Player ${this.turn}` : ai ? "Thinking…" : "Your turn";
      this.statusText.setText(name);
      if (ai) {
        this.state = "ai"; this.ghost.setVisible(false);
        this.time.delayedCall(420, () => { const c = aiMove(this.board.map((col) => col.slice()), this.depth, 2, 1); this.drop(c); });
      } else { this.state = "human"; this.hover(this.input.activePointer.x || W / 2); }
    }
    humanDrop(c) { if (this.board[c].length >= R) { Kit.sfx(this, "ui-error"); return; } this.drop(c); }
    drop(c) {
      this.state = "anim"; this.ghost.setVisible(false);
      const r = this.board[c].length, p = this.turn;
      this.board[c].push(p);
      const x = this.ox + (c + 0.5) * this.cs, y = this.oy + (R - r - 0.5) * this.cs;
      const im = this.add.image(x, this.oy - this.cs, this.faces[p - 1]).setDisplaySize(this.cs * 0.84, this.cs * 0.84);
      this.tokens.add(im); im.cell = [c, r];
      this.tweens.add({ targets: im, y, duration: 180 + (R - r) * 55, ease: "Bounce.Out", onComplete: () => {
        Kit.sfx(this, "drop", { volume: 0.6, rate: 0.9 + r * 0.05 }); Arcade.vibrate(10);
        this.turn = 3 - this.turn; this.nextTurn();
      } });
    }
    finish(w) {
      this.state = "over"; this.ghost.setVisible(false);
      if (this.pauseBtn) this.pauseBtn.setVisible(false);
      let title = "Draw!", won = false;
      if (w) {
        this.tokens.list.filter((im) => w.cells.some(([c, r]) => im.cell[0] === c && im.cell[1] === r)).forEach((im) => this.tweens.add({ targets: im, scale: im.scale * 1.18, yoyo: true, repeat: 3, duration: 180 }));
        if (this.cfg.mode === "2p") title = `Player ${w.p} wins!`; else { won = w.p === 1; title = won ? "You win!" : "Computer wins"; }
      }
      if (this.cfg.mode === "ai") { if (!w) this.tally.d++; else if (won) this.tally.w++; else this.tally.l++; store.set("tally", this.tally); store.set("wins", this.tally.w); this.refreshTally(); }
      Kit.sfx(this, w && (won || this.cfg.mode === "2p") ? "win" : w ? "lose" : "drop", { volume: 0.8 });
      Arcade.trophies.report("four", { type: "end", won, mode: this.cfg.mode, level: this.cfg.level, moves: this.board.reduce((a, col) => a + col.length, 0), wins: this.tally.w });
      this.statusText.setText(title);
      this.time.delayedCall(1300, () => Kit.results(this, {
        title, lines: this.cfg.mode === "ai" ? [["Record", `${this.tally.w}-${this.tally.l}-${this.tally.d}`]] : [],
        buttons: [
          { label: "Rematch", color: "green", icon: "return", sfx: "ui-confirm", onClick: () => this.scene.restart(this.cfg) },
          { label: "Menu", color: "blue", icon: "menuGrid", onClick: () => this.scene.restart({}) },
        ],
      }));
    }
  }

  window.__four = { aiMove, winner };
  Kit.boot({ id: "four", orientation: "portrait", width: W, height: H, backgroundColor: "#7cc4f0", scenes: [Preload, Game] });
})();
