/* Gem Drop – match-3 (Kenney Puzzle Pack 1 + 2). Portrait. Rules live in engine.js. */
(function () {
  "use strict";
  let W = 720, H = 1280;
  const store = Arcade.store("gems");
  const LEVELS = window.GEM_LEVELS, GE = window.GemEngine, N = GE.N;
  const rand = Phaser.Math.FloatBetween;

  // colour index → sheet + shape (dark-outline glossy row; +24 is the white-outline "selected" version)
  const GEMS = [
    { sheet: "tred", name: "Red", frame: 48, hex: 0xe5534b },
    { sheet: "toranges", name: "Orange", frame: 45, hex: 0xff9f43 }, // the orange sheet is laid out one slot earlier
    { sheet: "tyellow", name: "Yellow", frame: 45, hex: 0xffcf4a },
    { sheet: "tgreen", name: "Green", frame: 41, hex: 0x6cc24a },
    { sheet: "tblue", name: "Blue", frame: 40, hex: 0x3aa8f0 },
    { sheet: "tpink", name: "Pink", frame: 47, hex: 0xf07fc0 },
  ];
  const PREFIX = { tred: "tileRed_", toranges: "tileOrange_", tyellow: "tileYellow_", tgreen: "tileGreen_", tblue: "tileBlue_", tpink: "tilePink_", tgrey: "tileGrey_" };
  const gemFrame = (color, sel) => {
    if (color === 6) return ["tgrey", PREFIX.tgrey + (sel ? 68 : 44) + ".png"]; // four-point star: a shape no colour uses
    const g = GEMS[color];
    return [g.sheet, PREFIX[g.sheet] + String(g.frame + (sel ? 24 : 0)) + ".png"];
  };
  const progress = () => store.get("levels", {});
  const wait = (scene, ms) => new Promise((r) => scene.time.delayedCall(ms, r));
  const tween = (scene, cfg) => new Promise((r) => scene.tweens.add(Object.assign({}, cfg, { onComplete: r })));

  // ------------------------------------------------------------------
  class Preload extends Phaser.Scene {
    constructor() { super("Preload"); }
    preload() {
      Kit.preloadShared(this);
      ["tred", "toranges", "tyellow", "tgreen", "tblue", "tpink", "tgrey", "backtiles", "particles", "pp1"].forEach((k) => this.load.atlasXML(k, `assets/${k}.png`, `assets/${k}.xml`));
      ["swap", "nope", "match", "special", "line", "bomb", "rainbow", "shuffle", "tick", "win", "lose", "music"].forEach((k) => this.load.audio(k, `assets/${k}.mp3`));
    }
    create() { this.scene.start("Menu"); }
  }

  function backdrop(scene) {
    const g = scene.add.graphics().setDepth(-100);
    const paint = () => {
      const w = scene.scale.width, h = scene.scale.height;
      g.clear().fillGradientStyle(0x3b2a6e, 0x3b2a6e, 0x1d4f7a, 0x1d4f7a, 1).fillRect(0, 0, w, h);
      g.fillStyle(0xffffff, 0.04);
      for (let i = 0; i < 18; i++) g.fillCircle((i * 197) % w, (i * 331) % h, 30 + (i % 5) * 22);
    };
    paint(); Kit.onResize(scene, paint);
  }

  // ------------------------------------------------------------------
  class Menu extends Phaser.Scene {
    constructor() { super("Menu"); }
    create() {
      W = this.scale.width; H = this.scale.height;
      backdrop(this);
      const head = this.add.container(0, 0); Kit.anchor(this, head, 0.5, 0);
      const t1 = Kit.text(this, 0, 150, "GEM", 96, "#ffffff").setStroke("#2a1d55", 14);
      const t2 = Kit.text(this, 0, 240, "DROP", 76, "#ffcf4a").setStroke("#2a1d55", 12);
      head.add([t1, t2]);
      GEMS.forEach((g, i) => {
        const [sh, fr] = gemFrame(i);
        const im = this.add.image((i - 2.5) * 86, 330, sh, fr).setScale(0.45);
        head.add(im);
        this.tweens.add({ targets: im, y: 318, yoyo: true, repeat: -1, duration: 600, delay: i * 90, ease: "Sine.InOut" });
      });
      Kit.popIn(this, t1); Kit.popIn(this, t2, 100);
      const prog = progress();
      const total = Object.values(prog).reduce((a, b) => a + b, 0);
      head.add(Kit.text(this, 0, 410, `Stars  ${total} / ${LEVELS.length * 3}`, 28, "#c9cff5"));
      const grid = this.add.container(0, 0);
      Kit.anchor(this, grid, 0.5, 0, 0, 470);
      const cols = 4, cell = 150;
      LEVELS.forEach((L, i) => {
        const x = ((i % cols) - (cols - 1) / 2) * (cell + 14), y = Math.floor(i / cols) * (cell + 14) + cell / 2;
        const open = i === 0 || prog[i - 1] != null;
        const c = this.add.container(x, y);
        const panel = Kit.panel(this, 0, 0, cell, cell, { fill: open ? 0x4a3a8e : 0x2a2550, stroke: open ? 0xffcf4a : 0x4a4570 });
        c.add(panel);
        if (open) {
          c.add(Kit.text(this, 0, -18, String(i + 1), 52, "#ffffff"));
          const st = prog[i] || 0;
          for (let s = 0; s < 3; s++) c.add(this.add.image((s - 1) * 36, 42, "icon-star").setScale(0.34).setTint(s < st ? 0xffcf4a : 0x6a6496));
          const icon = { score: "icon-trophy", collect: "icon-target", jelly: "icon-menuGrid", ice: "icon-locked" }[L.goal.type];
          c.add(this.add.image(cell / 2 - 22, -cell / 2 + 22, icon).setScale(0.28).setAlpha(0.6));
          const z = this.add.zone(0, 0, cell, cell); c.add(z);
          Kit.tappable(this, z, c, () => Kit.go(this, "Play", { index: i }), "ui-confirm");
        } else c.add(this.add.image(0, 0, "icon-locked").setScale(0.6).setTint(0x8a84b8));
        grid.add(c);
        Kit.popIn(this, c, 20 * i);
      });
      // if the grid runs past the bottom, let it shrink to fit
      const fit = () => {
        const rows = Math.ceil(LEVELS.length / cols), gh = rows * (cell + 14);
        const avail = this.scale.height - 470 - 30;
        grid.setScale(Math.min(1, avail / gh, (this.scale.width - 30) / (cols * (cell + 14))));
      };
      fit(); Kit.onResize(this, fit);
      Kit.iconButton(this, 56, 56, "home", { size: 72, color: "grey", sfx: "ui-back", onClick: () => Arcade.home() });
      Kit.anchor(this, Kit.settingToggle(this, 0, 56, "sound", { size: 72, color: "grey" }), 1, -140);
      Kit.anchor(this, Kit.settingToggle(this, 0, 56, "music", { size: 72, color: "grey" }), 1, -56);
      Kit.music(this, "music", 0.35);
      Kit.fadeIn(this);
    }
  }

  // ------------------------------------------------------------------
  class Play extends Phaser.Scene {
    constructor() { super("Play"); }
    init(data) { this.index = data.index || 0; }

    create() {
      W = this.scale.width; H = this.scale.height;
      this.L = LEVELS[this.index];
      this.eng = GE.create(this.L);
      this.busy = false; this.sel = null; this.ended = false;
      this.sprites = new Map();
      this.lastAct = this.time.now;
      backdrop(this);
      this.layout();
      this.board = this.add.container(this.bx, this.by);
      this.cellsLayer = this.add.container(0, 0); this.gemsLayer = this.add.container(0, 0); this.fxLayer = this.add.container(0, 0);
      this.iceLayer = this.add.container(0, 0);
      this.board.add([this.cellsLayer, this.gemsLayer, this.iceLayer, this.fxLayer]);
      // mask so new gems slide in from behind the top edge
      const mg = this.make.graphics({}, false).fillStyle(0xffffff).fillRect(this.bx - 6, this.by - 6, this.cs * N + 12, this.cs * N + 12);
      this.gemsLayer.setMask(mg.createGeometryMask());
      this.maskG = mg;
      this.drawCells();
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) { const g = this.eng.grid[r][c]; if (g) this.makeSprite(g, r, c); }
      this.buildHud();
      this.selector = this.add.image(0, 0, "pp1", "selectorA.png").setVisible(false).setDepth(5);
      this.board.add(this.selector);
      this.hand = this.add.image(0, 0, "pp1", "hand.png").setVisible(false).setScale(1.3).setDepth(10);
      this.board.add(this.hand);
      this.bindInput();
      Kit.onResize(this, () => this.relayoutBoard());
      Kit.music(this, "music", 0.35);
      Kit.fadeIn(this);
      this.intro();
    }

    layout() {
      const top = 275, bottomPad = 36;
      this.cs = Math.floor(Math.min((W - 30) / N, (H - top - bottomPad) / N, 104));
      this.bx = Math.round((W - this.cs * N) / 2);
      this.by = Math.round(top + (H - top - bottomPad - this.cs * N) / 2);
    }

    relayoutBoard() {
      W = this.scale.width; H = this.scale.height;
      const oldCs = this.cs;
      this.layout();
      this.board.setPosition(this.bx, this.by).setScale(1);
      if (oldCs !== this.cs) this.scene.restart({ index: this.index }); // rare: only if the phone size really changed
      this.maskG.clear().fillStyle(0xffffff).fillRect(this.bx - 6, this.by - 6, this.cs * N + 12, this.cs * N + 12);
    }

    cx(c) { return c * this.cs + this.cs / 2; }
    cy(r) { return r * this.cs + this.cs / 2; }

    drawCells() {
      this.cellsLayer.removeAll(true);
      const cs = this.cs, e = this.eng;
      const bg = this.add.graphics();
      bg.fillStyle(0x140f30, 0.55);
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (e.mask[r][c]) bg.fillRoundedRect(c * cs - 3, r * cs - 3, cs + 6, cs + 6, 10);
      this.cellsLayer.add(bg);
      this.cellImgs = [];
      for (let r = 0; r < N; r++) {
        this.cellImgs.push([]);
        for (let c = 0; c < N; c++) {
          if (!e.mask[r][c]) { this.cellImgs[r].push(null); continue; }
          const im = this.add.image(this.cx(c), this.cy(r), "backtiles", "BackTile_15.png").setDisplaySize(cs - 4, cs - 4).setAlpha((r + c) % 2 ? 0.16 : 0.24);
          this.cellsLayer.add(im);
          this.cellImgs[r].push(im);
        }
      }
      this.paintJelly(e.jelly);
      this.makeIceTexture();
      this.iceLayer.removeAll(true);
      this.iceImgs = [];
      for (let r = 0; r < N; r++) { this.iceImgs.push([]); for (let c = 0; c < N; c++) {
        if (!e.mask[r][c]) { this.iceImgs[r].push(null); continue; }
        const im = this.add.image(this.cx(c), this.cy(r), "ice").setDisplaySize(this.cs - 2, this.cs - 2).setVisible(false);
        this.iceLayer.add(im); this.iceImgs[r].push(im);
      } }
      this.paintIce(e.ice);
    }

    makeIceTexture() {
      if (this.textures.exists("ice")) return;
      const g = this.make.graphics({ add: false });
      g.fillStyle(0xbfeaff, 0.42).fillRoundedRect(2, 2, 124, 124, 18);
      g.lineStyle(5, 0xffffff, 0.85).strokeRoundedRect(4, 4, 120, 120, 16);
      g.fillStyle(0xffffff, 0.55).fillTriangle(16, 40, 40, 16, 50, 16).fillTriangle(16, 40, 16, 56, 50, 16);
      g.fillStyle(0xffffff, 0.35).fillTriangle(84, 112, 112, 84, 112, 100);
      g.generateTexture("ice", 128, 128);
      g.clear();
      g.fillStyle(0x8fd3ff, 0.55).fillRoundedRect(2, 2, 124, 124, 18);
      g.lineStyle(7, 0xffffff, 0.95).strokeRoundedRect(4, 4, 120, 120, 16);
      g.lineStyle(3, 0xffffff, 0.7).beginPath(); g.moveTo(30, 98); g.lineTo(64, 64); g.lineTo(98, 30); g.moveTo(64, 64); g.lineTo(96, 80); g.strokePath();
      g.fillStyle(0xffffff, 0.6).fillTriangle(16, 40, 40, 16, 50, 16).fillTriangle(16, 40, 16, 56, 50, 16);
      g.generateTexture("ice2", 128, 128);
      g.destroy();
    }

    paintIce(ice) {
      if (!ice || !this.iceImgs) return;
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
        const im = this.iceImgs[r][c]; if (!im) continue;
        const v = ice[r][c], was = im.visible ? (im.texture.key === "ice2" ? 2 : 1) : 0;
        if (v > 0) im.setTexture(v > 1 ? "ice2" : "ice").setDisplaySize(this.cs - 2, this.cs - 2).setVisible(true).setAlpha(1);
        if (v < was) {
          Kit.sfx(this, "nope", { volume: 0.35, rate: 1.8 });
          for (let k = 0; k < 5; k++) {
            const sh = this.add.image(im.x, im.y, "ice").setDisplaySize(this.cs * 0.25, this.cs * 0.25).setAlpha(0.9);
            this.fxLayer.add(sh);
            this.tweens.add({ targets: sh, x: im.x + Phaser.Math.Between(-60, 60), y: im.y + Phaser.Math.Between(-60, 30), angle: Phaser.Math.Between(-180, 180), alpha: 0, duration: 380, onComplete: () => sh.destroy() });
          }
          if (v === 0) im.setVisible(false);
        }
      }
    }

    paintJelly(jelly) {
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
        const im = this.cellImgs[r][c]; if (!im) continue;
        const j = jelly[r][c];
        if (j === 2) im.setFrame("BackTile_09.png").setAlpha(0.8);
        else if (j === 1) im.setFrame("BackTile_13.png").setAlpha(0.6);
        else im.setFrame("BackTile_15.png").setAlpha((r + c) % 2 ? 0.16 : 0.24);
        im.setDisplaySize(this.cs - 4, this.cs - 4);
      }
    }

    makeSprite(g, r, c, fromRow) {
      const [sh, fr] = gemFrame(g.color);
      const cont = this.add.container(this.cx(c), this.cy(fromRow == null ? r : fromRow));
      const img = this.add.image(0, 0, sh, fr);
      img.setScale((this.cs * 0.82) / 148);
      cont.add(img);
      cont.img = img; cont.gem = g; cont.ov = null;
      this.gemsLayer.add(cont);
      this.sprites.set(g.id, cont);
      if (g.special) this.decorate(cont, g.special, g.color);
      return cont;
    }

    decorate(cont, special, color) {
      if (cont.ov) { this.tweens.killTweensOf(cont.ov); cont.ov.destroy(); cont.ov = null; }
      if (cont.rb) { cont.rb.remove(); cont.rb = null; }
      const cs = this.cs;
      if (special === "h" || special === "v") {
        // three bold stripes across the gem, in the blast direction
        const ov = this.add.graphics();
        const L = cs * 0.66, gap = cs * 0.16, th = cs * 0.07;
        ov.fillStyle(0xffffff, 0.95);
        for (let i = -1; i <= 1; i++) {
          if (special === "h") ov.fillRoundedRect(-L / 2, i * gap - th / 2, L, th, th / 2);
          else ov.fillRoundedRect(i * gap - th / 2, -L / 2, th, L, th / 2);
        }
        ov.lineStyle(2, 0x000000, 0.25);
        cont.add(ov); cont.ov = ov;
        this.tweens.add({ targets: ov, alpha: 0.55, yoyo: true, repeat: -1, duration: 420 });
      } else if (special === "bomb") {
        const ov = this.add.image(0, 0, "particles", "particleWhite_6.png").setDisplaySize(cs * 0.72, cs * 0.72);
        cont.add(ov); cont.ov = ov;
        this.tweens.add({ targets: ov, angle: 360, repeat: -1, duration: 2400 });
        this.tweens.add({ targets: ov, scale: ov.scale * 1.18, yoyo: true, repeat: -1, duration: 450 });
      } else if (special === "rainbow") {
        const [sh, fr] = gemFrame(6);
        cont.img.setTexture(sh, fr);
        const ov = this.add.image(0, 0, "particles", "particleWhite_6.png").setDisplaySize(cs * 0.55, cs * 0.55);
        cont.add(ov); cont.ov = ov;
        this.tweens.add({ targets: ov, angle: -360, repeat: -1, duration: 3000 });
        let k = 0;
        cont.rb = this.time.addEvent({ delay: 140, loop: true, callback: () => { if (cont.img.scene) cont.img.setTint(GEMS[k++ % 6].hex); } });
      }
    }

    // ---------------- HUD ----------------
    buildHud() {
      const hud = this.add.container(0, 0).setDepth(100);
      const panel = Kit.panel(this, 0, 0, Math.min(W - 24, 700), 170, { fill: 0x241a52, stroke: 0x6a5ac8 });
      const top = this.add.container(0, 0); Kit.anchor(this, top, 0.5, 0, 0, 180);
      top.add(panel);
      this.movesText = Kit.text(this, -230, -10, String(this.eng.moves), 64, "#ffffff");
      top.add([this.movesText, Kit.text(this, -230, 44, "MOVES", 20, "#b9b3e8")]);
      top.add(Kit.text(this, 0, -60, `Level ${this.index + 1}`, 24, "#ffcf4a"));
      this.goalBox = this.add.container(0, 0);
      top.add(this.goalBox);
      this.scoreText = Kit.text(this, 225, -24, "0", 34, "#ffffff");
      top.add([this.scoreText, Kit.text(this, 225, 14, "SCORE", 18, "#b9b3e8")]);
      // star meter
      this.meterBg = this.add.rectangle(170, 50, 110, 12, 0x000000, 0.35).setOrigin(0, 0.5);
      this.meter = this.add.rectangle(170, 50, 0, 12, 0xffcf4a).setOrigin(0, 0.5);
      top.add([this.meterBg, this.meter]);
      this.meterStars = [0, 1, 2].map((i) => { const st = this.add.image(170 + 110 * [0.33, 0.66, 1][i], 50, "icon-star").setScale(0.2).setTint(0x6a6496); top.add(st); return st; });
      hud.add(top);
      this.topHud = top;
      this.pauseBtn = Kit.pauseControls(this, [1, -52], 52, { restart: () => this.scene.restart({ index: this.index }) });
      Kit.iconButton(this, 56, 52, "menuGrid", { size: 72, color: "grey", sfx: "ui-back", onClick: () => Kit.go(this, "Menu") });
      this.buildGoal();
      this.refreshHud();
    }

    buildGoal() {
      const g = this.L.goal, box = this.goalBox;
      box.removeAll(true);
      this.goalParts = [];
      if (g.type === "score") {
        box.add(this.add.image(0, -6, "icon-trophy").setScale(0.6));
        const t = Kit.text(this, 0, 46, "", 24, "#ffffff"); box.add(t);
        this.goalParts.push({ text: t });
      } else if (g.type === "ice") {
        this.makeIceTexture();
        box.add(this.add.image(0, -8, "ice2").setDisplaySize(62, 62));
        const t = Kit.text(this, 0, 46, "", 24, "#ffffff"); box.add(t);
        this.goalParts.push({ text: t });
      } else if (g.type === "jelly") {
        box.add(this.add.image(0, -8, "backtiles", "BackTile_13.png").setDisplaySize(62, 62));
        const t = Kit.text(this, 0, 46, "", 24, "#ffffff"); box.add(t);
        this.goalParts.push({ text: t });
      } else {
        const n = g.items.length, gap = n > 2 ? 64 : 84;
        g.items.forEach(([col], i) => {
          const x = (i - (n - 1) / 2) * gap;
          const [sh, fr] = gemFrame(col);
          const im = this.add.image(x, -6, sh, fr).setScale(n > 2 ? 0.36 : 0.44);
          const t = Kit.text(this, x, 46, "", 22, "#ffffff");
          const ok = this.add.image(x, 46, "icon-checkmark").setScale(0.32).setTint(0x7dff9a).setVisible(false);
          box.add([im, t, ok]);
          this.goalParts.push({ text: t, icon: im, ok, color: col });
        });
      }
    }

    refreshHud() {
      const e = this.eng, p = e.goalProgress();
      this.movesText.setText(String(e.moves)).setColor(e.moves <= 3 ? "#ff8a80" : "#ffffff");
      this.scoreText.setText(e.score.toLocaleString());
      if (this.L.goal.type === "score") this.goalParts[0].text.setText(`${Math.min(e.score, this.L.goal.target).toLocaleString()} / ${this.L.goal.target.toLocaleString()}`);
      else if (this.L.goal.type === "jelly" || this.L.goal.type === "ice") this.goalParts[0].text.setText(`${p.parts[0].need - p.parts[0].have} left`);
      else p.parts.forEach((part, i) => { const gp = this.goalParts[i], done = part.have >= part.need; gp.text.setText(String(part.need - part.have)).setVisible(!done); gp.ok.setVisible(done); });
      const [s2, s3] = this.L.stars;
      const s1 = this.L.goal.type === "score" ? this.L.goal.target : Math.round(s2 * 0.5);
      const marks = [s1, s2, s3];
      const frac = Math.min(1, e.score / s3);
      this.meter.width = 110 * frac;
      this.meterStars.forEach((st, i) => { st.x = 170 + 110 * Math.min(1, marks[i] / s3); st.setTint(e.score >= marks[i] && (i > 0 || p.done || this.L.goal.type === "score") ? 0xffcf4a : 0x6a6496); });
    }

    // ---------------- Input ----------------
    cellAt(p) {
      const lx = p.x - this.bx, ly = p.y - this.by;
      const c = Math.floor(lx / this.cs), r = Math.floor(ly / this.cs);
      if (r < 0 || c < 0 || r >= N || c >= N || !this.eng.mask[r][c] || !this.eng.grid[r][c]) return null;
      return [r, c];
    }

    bindInput() {
      this.input.on("pointerdown", (p, over) => {
        if (over.length || this.busy || this.ended) return;
        const cell = this.cellAt(p);
        this.press = cell ? { id: p.id, cell, x: p.x, y: p.y, swiped: false } : null;
        this.lastAct = this.time.now; this.hideHint();
      });
      this.input.on("pointermove", (p) => {
        const pr = this.press;
        if (!pr || pr.id !== p.id || pr.swiped || this.busy) return;
        const dx = p.x - pr.x, dy = p.y - pr.y;
        if (Math.hypot(dx, dy) < this.cs * 0.32) return;
        pr.swiped = true;
        const [r, c] = pr.cell;
        const [r2, c2] = Math.abs(dx) > Math.abs(dy) ? [r, c + Math.sign(dx)] : [r + Math.sign(dy), c];
        this.setSel(null);
        this.trySwap(r, c, r2, c2);
      });
      const up = (p) => {
        const pr = this.press; this.press = null;
        if (!pr || pr.id !== p.id || pr.swiped || this.busy || this.ended) return;
        const [r, c] = pr.cell;
        if (this.sel) {
          const [sr, sc] = this.sel;
          if (sr === r && sc === c) { this.setSel(null); return; }
          if (Math.abs(sr - r) + Math.abs(sc - c) === 1) { this.setSel(null); this.trySwap(sr, sc, r, c); return; }
        }
        this.setSel([r, c]);
        Kit.sfx(this, "ui-tap", { volume: 0.5 });
      };
      this.input.on("pointerup", up);
      this.input.on("pointerupoutside", up);
    }

    setSel(cell) {
      if (this.sel) { const s = this.spriteAt(this.sel[0], this.sel[1]); if (s) { s.img.setScale((this.cs * 0.82) / 148); if (!s.gem.special || s.gem.special !== "rainbow") { const [sh, fr] = gemFrame(s.gem.color); s.img.setTexture(sh, fr); } } }
      this.sel = cell;
      if (!cell) { this.selector.setVisible(false); return; }
      const s = this.spriteAt(cell[0], cell[1]);
      if (s && s.gem.color < 6) { const [sh, fr] = gemFrame(s.gem.color, true); s.img.setTexture(sh, fr); }
      this.selector.setVisible(true).setPosition(this.cx(cell[1]), this.cy(cell[0])).setDisplaySize(this.cs * 1.05, this.cs * 1.05);
    }

    spriteAt(r, c) { const g = this.eng.grid[r] && this.eng.grid[r][c]; return g ? this.sprites.get(g.id) : null; }

    // ---------------- Turn ----------------
    async trySwap(r1, c1, r2, c2) {
      if (this.busy || this.ended) return;
      if (r2 < 0 || c2 < 0 || r2 >= N || c2 >= N || !this.eng.grid[r2] || !this.eng.grid[r2][c2]) return;
      this.busy = true;
      const sa = this.spriteAt(r1, c1), sb = this.spriteAt(r2, c2);
      const res = this.eng.swap(r1, c1, r2, c2);
      if (res.frozen) {
        Kit.sfx(this, "nope", { volume: 0.6 });
        const lockedS = this.eng.locked(r1, c1) ? sa : sb;
        await tween(this, { targets: lockedS, x: lockedS.x + 8, duration: 50, yoyo: true, repeat: 2 });
        this.busy = false; this.lastAct = this.time.now;
        return;
      }
      if (!res.valid) {
        Kit.sfx(this, "swap", { volume: 0.5 });
        await Promise.all([tween(this, { targets: sa, x: this.cx(c2), y: this.cy(r2), duration: 130 }), tween(this, { targets: sb, x: this.cx(c1), y: this.cy(r1), duration: 130 })]);
        Kit.sfx(this, "nope", { volume: 0.6 });
        await Promise.all([tween(this, { targets: sa, x: this.cx(c1), y: this.cy(r1), duration: 150 }), tween(this, { targets: sb, x: this.cx(c2), y: this.cy(r2), duration: 150 })]);
        this.busy = false; this.lastAct = this.time.now;
        return;
      }
      this.refreshHud();
      for (const st of res.steps) await this.play(st, sa, sb);
      this.refreshHud();
      this.busy = false; this.lastAct = this.time.now;
      this.afterMove();
    }

    async play(st, sa, sb) {
      if (st.t === "swap") {
        Kit.sfx(this, "swap", { volume: 0.5 });
        const [r1, c1] = st.a, [r2, c2] = st.b;
        await Promise.all([tween(this, { targets: sa, x: this.cx(c2), y: this.cy(r2), duration: 140 }), tween(this, { targets: sb, x: this.cx(c1), y: this.cy(r1), duration: 140 })]);
      } else if (st.t === "clear") await this.playClear(st);
      else if (st.t === "fall") await this.playFall(st);
      else if (st.t === "shuffle") await this.playShuffle(st);
    }

    async playClear(st) {
      // effects first: beams and blasts
      st.fired.forEach((f) => this.fireFx(f));
      if (st.fired.length) await wait(this, 120);
      const n = st.cells.length;
      const pitch = Math.min(1.8, 0.9 + st.combo * 0.12);
      Kit.sfx(this, "match", { volume: 0.6, rate: pitch });
      if (st.combo >= 3) this.comboText(st.combo);
      let sx = 0, sy = 0;
      st.cells.forEach(({ id, r, c, color }) => {
        const s = this.sprites.get(id); if (!s) return;
        this.sprites.delete(id);
        sx += s.x; sy += s.y;
        if (s.rb) s.rb.remove();
        this.sparkle(s.x, s.y, color);
        this.flyToGoal(s, color);
        this.tweens.add({ targets: s, scale: 0, alpha: 0, duration: 200, ease: "Back.In", onComplete: () => s.destroy() });
        void r; void c;
      });
      st.made.forEach((m) => {
        const s = this.sprites.get(m.id); if (!s) return;
        s.gem.special = m.special; s.gem.color = m.color;
        this.decorate(s, m.special, m.color);
        s.setScale(1.4);
        this.tweens.add({ targets: s, scale: 1, duration: 260, ease: "Back.Out" });
        Kit.sfx(this, "special", { volume: 0.6 });
      });
      if (n) Kit.floatText(this, this.bx + sx / n, this.by + sy / n, "+" + st.score, "#ffffff", 30);
      this.paintJelly(st.jelly);
      this.paintIce(st.ice);
      this.refreshHud();
      await wait(this, 210);
    }

    fireFx(f) {
      const cs = this.cs;
      if (f.kind === "h" || f.kind === "v" || f.kind === "cross" || f.kind === "cross3") {
        Kit.sfx(this, "line", { volume: 0.6 });
        const beams = [];
        const w = f.kind === "cross3" ? 3 : 1;
        for (let d = -(w - 1) / 2; d <= (w - 1) / 2; d++) {
          if (f.kind !== "v") beams.push(this.add.rectangle(N * cs / 2, this.cy(f.r + d), N * cs, cs * 0.5, 0xffffff, 0.9));
          if (f.kind !== "h") beams.push(this.add.rectangle(this.cx(f.c + d), N * cs / 2, cs * 0.5, N * cs, 0xffffff, 0.9));
        }
        beams.forEach((b) => { this.fxLayer.add(b); this.tweens.add({ targets: b, alpha: 0, scaleY: b.width > b.height ? 0.1 : 1, scaleX: b.width > b.height ? 1 : 0.1, duration: 380, onComplete: () => b.destroy() }); });
        Arcade.vibrate(15);
      } else if (f.kind === "bomb") {
        Kit.sfx(this, "bomb", { volume: 0.7 });
        const size = (f.size * 2 + 1) * cs;
        const flash = this.add.image(this.cx(f.c), this.cy(f.r), "particles", "particleYellow_4.png").setDisplaySize(size * 0.4, size * 0.4).setAlpha(0.95);
        this.fxLayer.add(flash);
        this.tweens.add({ targets: flash, displayWidth: size * 1.3, displayHeight: size * 1.3, alpha: 0, duration: 380, onComplete: () => flash.destroy() });
        this.cameras.main.shake(160, 0.006);
        Arcade.vibrate(25);
      } else if (f.kind === "rainbow") {
        Kit.sfx(this, "rainbow", { volume: 0.7 });
        const ring = this.add.image(this.cx(f.c), this.cy(f.r), "particles", "particleWhite_4.png").setDisplaySize(cs, cs);
        this.fxLayer.add(ring);
        this.tweens.add({ targets: ring, displayWidth: cs * 9, displayHeight: cs * 9, alpha: 0, duration: 500, onComplete: () => ring.destroy() });
        this.cameras.main.flash(180, 255, 255, 255);
        Arcade.vibrate([20, 30, 20]);
      }
    }

    sparkle(x, y, color) {
      const tint = color < 6 ? GEMS[color].hex : 0xffffff;
      for (let i = 0; i < 4; i++) {
        const p = this.add.image(x, y, "particles", "particleWhite_" + (i % 2 ? 1 : 7) + ".png").setScale(rand(0.25, 0.45) * this.cs / 100).setTint(tint);
        this.fxLayer.add(p);
        const a = rand(0, Math.PI * 2), d = rand(30, 70) * this.cs / 100;
        this.tweens.add({ targets: p, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, alpha: 0, angle: rand(-90, 90), duration: 380, onComplete: () => p.destroy() });
      }
    }

    flyToGoal(s, color) {
      if (this.L.goal.type !== "collect") return;
      const part = this.goalParts.find((p) => p.color === color);
      if (!part || !part.icon) return;
      const target = part.icon.getWorldTransformMatrix();
      const [sh, fr] = gemFrame(color);
      const g = this.add.image(this.bx + s.x, this.by + s.y, sh, fr).setScale(s.img.scale).setDepth(200);
      this.tweens.add({ targets: g, x: target.tx, y: target.ty, scale: 0.2, duration: 420, ease: "Cubic.In", onComplete: () => { g.destroy(); this.tweens.add({ targets: part.icon, scale: part.icon.scale * 1.15, yoyo: true, duration: 90 }); } });
    }

    comboText(combo) {
      const word = combo >= 6 ? "INCREDIBLE!" : combo >= 5 ? "AMAZING!" : combo >= 4 ? "GREAT!" : "NICE!";
      const t = Kit.text(this, W / 2, this.by + this.cs * 3, word, 60, "#ffcf4a").setStroke("#2a1d55", 12).setDepth(300).setScale(0);
      this.tweens.add({ targets: t, scale: 1, duration: 220, ease: "Back.Out" });
      this.tweens.add({ targets: t, alpha: 0, y: t.y - 60, delay: 650, duration: 300, onComplete: () => t.destroy() });
    }

    async playFall(st) {
      const jobs = [];
      st.moves.forEach(({ id, r, c }) => {
        const s = this.sprites.get(id); if (!s) return;
        const dist = Math.abs(this.cy(r) - s.y) / this.cs;
        jobs.push(tween(this, { targets: s, x: this.cx(c), y: this.cy(r), duration: 120 + dist * 55, ease: "Bounce.Out" }));
      });
      st.spawns.forEach((sp) => {
        const s = this.makeSprite({ id: sp.id, color: sp.color, special: sp.special }, sp.r, sp.c, sp.from);
        const dist = Math.abs(sp.r - sp.from);
        jobs.push(tween(this, { targets: s, y: this.cy(sp.r), duration: 140 + dist * 55, ease: "Bounce.Out" }));
      });
      await Promise.all(jobs);
    }

    async playShuffle(st) {
      Kit.sfx(this, "shuffle", { volume: 0.7 });
      const t = Kit.text(this, W / 2, this.by + this.cs * 4, "No moves – shuffle!", 44, "#ffffff").setStroke("#2a1d55", 10).setDepth(300);
      await Promise.all(st.gems.map(({ id, r, c }) => { const s = this.sprites.get(id); return s ? tween(this, { targets: s, x: this.cx(c), y: this.cy(r), duration: 420, ease: "Cubic.InOut" }) : null; }));
      t.destroy();
    }

    // ---------------- Hints ----------------
    update(time) {
      if (this.busy || this.ended || this.hand.visible) return;
      if (time - this.lastAct > 5500) this.showHint();
    }

    showHint() {
      const mv = this.eng.findMove(); if (!mv) return;
      const [[r1, c1], [r2, c2]] = mv;
      this.hand.setVisible(true).setPosition(this.cx(c1) + this.cs * 0.25, this.cy(r1) + this.cs * 0.35).setAlpha(0);
      this.hintTw = this.tweens.add({ targets: this.hand, alpha: 1, x: this.cx(c2) + this.cs * 0.25, y: this.cy(r2) + this.cs * 0.35, duration: 700, yoyo: true, repeat: -1, repeatDelay: 250, ease: "Sine.InOut" });
      const s = this.spriteAt(r1, c1);
      if (s) this.hintPulse = this.tweens.add({ targets: s, scale: 1.12, yoyo: true, repeat: -1, duration: 350 });
    }

    hideHint() {
      if (!this.hand.visible) return;
      this.hand.setVisible(false);
      if (this.hintTw) this.hintTw.stop();
      if (this.hintPulse) { this.hintPulse.stop(); this.hintPulse.targets.forEach((t) => t.setScale(1)); }
    }

    // ---------------- End of level ----------------
    afterMove() {
      const p = this.eng.goalProgress();
      if (p.done) this.win();
      else if (this.eng.moves <= 0) this.lose();
    }

    intro() {
      const g = this.L.goal;
      const msg = g.type === "score" ? `Score ${g.target.toLocaleString()}` : g.type === "jelly" ? "Clear all the jelly!" : g.type === "ice" ? "Break all the ice!" : "Collect the gems!";
      const banner = this.add.container(W / 2, H * 0.45).setDepth(400);
      banner.add(Kit.panel(this, 0, 0, Math.min(W - 60, 560), 170, { fill: 0x241a52, stroke: 0xffcf4a }));
      banner.add(Kit.text(this, 0, -34, `Level ${this.index + 1}`, 30, "#ffcf4a"));
      banner.add(Kit.text(this, 0, 24, msg, 40, "#ffffff"));
      banner.add(Kit.text(this, 0, 62, `in ${this.L.moves} moves`, 22, "#b9b3e8"));
      banner.setScale(0);
      this.busy = true;
      this.tweens.add({ targets: banner, scale: 1, duration: 300, ease: "Back.Out" });
      this.tweens.add({ targets: banner, alpha: 0, scale: 0.9, delay: 1500, duration: 250, onComplete: () => { banner.destroy(); this.busy = false; this.lastAct = this.time.now; } });
    }

    async win() {
      if (this.ended) return;
      this.ended = true; this.busy = true; this.hideHint(); this.setSel(null);
      if (this.pauseBtn) this.pauseBtn.setVisible(false);
      const done = Kit.text(this, W / 2, this.by + this.cs * 4, "Level complete!", 56, "#ffcf4a").setStroke("#2a1d55", 12).setDepth(300).setScale(0);
      Kit.sfx(this, "special", { volume: 0.8 });
      await tween(this, { targets: done, scale: 1, duration: 300, ease: "Back.Out" });
      await wait(this, 500);
      // every leftover move is worth a bonus
      const left = this.eng.moves;
      for (let i = 0; i < left; i++) {
        this.eng.moves--; this.eng.score += 400;
        this.refreshHud();
        Kit.sfx(this, "tick", { volume: 0.5, rate: 1 + Math.min(i, 12) * 0.05 });
        const s = this.randomSprite();
        if (s) this.sparkle(s.x, s.y, s.gem.color);
        await wait(this, Math.max(45, 110 - i * 6));
      }
      done.destroy();
      const score = this.eng.score, [s2, s3] = this.L.stars;
      const stars = score >= s3 ? 3 : score >= s2 ? 2 : 1;
      const prog = progress(), prev = prog[this.index] || 0;
      prog[this.index] = Math.max(prev, stars);
      store.set("levels", prog);
      store.set("cleared", Object.keys(prog).length);
      const newBest = store.best("best" + this.index, score);
      Arcade.trophies.report("gems", { type: "win", stars, score, levels: LEVELS.length, goal: this.L.goal.type, rainbows: this.eng.stats.rainbows, combo: this.eng.stats.maxCombo });
      Kit.stopMusic();
      Kit.sfx(this, "win", { volume: 0.8 });
      Arcade.vibrate([20, 40, 20]);
      const last = this.index >= LEVELS.length - 1;
      Kit.results(this, {
        title: "Brilliant!", stars,
        badge: newBest && prev ? "New high score!" : null,
        lines: [["Score", score.toLocaleString()], ["Moves left", `${left}  (+${(left * 400).toLocaleString()})`]],
        buttons: [
          ...(last ? [] : [{ label: "Next level", color: "green", icon: "right", sfx: "ui-confirm", onClick: () => { Kit.music(this, "music", 0.35); this.scene.restart({ index: this.index + 1 }); } }]),
          { label: "Replay", color: "yellow", icon: "return", onClick: () => { Kit.music(this, "music", 0.35); this.scene.restart({ index: this.index }); } },
          { label: "Levels", color: "blue", icon: "menuGrid", onClick: () => { Kit.music(this, "music", 0.35); Kit.go(this, "Menu"); } },
        ],
      });
    }

    randomSprite() { const all = [...this.sprites.values()]; return all[Math.floor(Math.random() * all.length)]; }

    lose() {
      if (this.ended) return;
      this.ended = true; this.busy = true; this.hideHint(); this.setSel(null);
      if (this.pauseBtn) this.pauseBtn.setVisible(false);
      Arcade.trophies.report("gems", { type: "lose", score: this.eng.score, rainbows: this.eng.stats.rainbows, combo: this.eng.stats.maxCombo });
      Kit.stopMusic();
      Kit.sfx(this, "lose", { volume: 0.8 });
      const p = this.eng.goalProgress();
      const what = this.L.goal.type === "ice" ? `${p.parts[0].need - p.parts[0].have} ice left` : this.L.goal.type === "jelly" ? `${p.parts[0].need - p.parts[0].have} jelly left` :
        this.L.goal.type === "score" ? `${(this.L.goal.target - this.eng.score).toLocaleString()} points short` :
          p.parts.filter((x) => x.have < x.need).map((x) => `${x.need - x.have} ${GEMS[x.color].name.toLowerCase()}`).join(", ") + " to go";
      Kit.results(this, {
        title: "Out of moves",
        lines: [["So close", what], ["Score", this.eng.score.toLocaleString()]],
        buttons: [
          { label: "Try again", color: "green", icon: "return", sfx: "ui-confirm", onClick: () => { Kit.music(this, "music", 0.35); this.scene.restart({ index: this.index }); } },
          { label: "Levels", color: "blue", icon: "menuGrid", onClick: () => { Kit.music(this, "music", 0.35); Kit.go(this, "Menu"); } },
        ],
      });
    }
  }

  window.__gems = { LEVELS };
  Kit.boot({ id: "gems", orientation: "portrait", width: W, height: H, backgroundColor: "#2a1d55", scenes: [Preload, Menu, Play] });
})();
