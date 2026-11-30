/* Crate Push – Sokoban for Kenney Arcade */
(function () {
  "use strict";
  let W = 720, H = 1280;
  const store = Arcade.store("sokoban");
  const LEVELS = window.SOKO_LEVELS;
  const PER_WORLD = 9;
  const WORLDS = [
    { name: "Warehouse", ground: "ground_06", wall: "block_05", crate: "crate_02", crateOn: "crate_07", goal: "environment_02", bg: 0x2d3446 },
    { name: "Garden", ground: "ground_05", wall: "block_07", crate: "crate_01", crateOn: "crate_11", goal: "environment_14", bg: 0x274233 },
    { name: "Harbor", ground: "ground_03", wall: "block_06", crate: "crate_04", crateOn: "crate_09", goal: "environment_08", bg: 0x213650 },
    { name: "Foundry", ground: "ground_04", wall: "block_02", crate: "crate_03", crateOn: "crate_08", goal: "environment_05", bg: 0x45302a },
    { name: "Vault", ground: "ground_01", wall: "block_04", crate: "crate_05", crateOn: "crate_10", goal: "environment_10", bg: 0x33291d },
  ];
  const DIR = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };
  const POSE = {
    down: { idle: "player_01", walk: ["player_23", "player_24"] },
    up: { idle: "player_02", walk: ["player_03", "player_04"] },
    right: { idle: "player_11", walk: ["player_12", "player_13"] },
    left: { idle: "player_14", walk: ["player_15", "player_16"] },
  };
  const P = (n) => n + ".png";
  const STEP_MS = 115;

  const progress = () => store.get("stars", {});
  const starsFor = (i) => progress()[i] || 0;
  const unlocked = (i) => i === 0 || starsFor(i - 1) > 0;
  const totalStars = () => Object.values(progress()).reduce((a, b) => a + b, 0);
  const rate = (pushes, par) => (pushes <= par ? 3 : pushes <= Math.ceil(par * 1.5) ? 2 : 1);

  // ------------------------------------------------------------------
  class Preload extends Phaser.Scene {
    constructor() { super("Preload"); }
    preload() {
      Kit.preloadShared(this);
      this.load.atlasXML("sk", "assets/sokoban.png", "assets/sokoban.xml");
      // floors as standalone textures so neighbouring tiles never bleed seams
      for (let i = 1; i <= 6; i++) this.load.image(`ground_0${i}`, `assets/ground_0${i}.png`);
      ["north", "south", "east", "west"].forEach((d) => {
        this.load.image("dp-" + d, `${Arcade.root}shared/mc/dpad_${d}.png`);
        this.load.image("dph-" + d, `${Arcade.root}shared/mc/dpad_${d}_hi.png`);
      });
      ["step1", "step2", "push", "bump", "goal", "undo", "win", "music"].forEach((k) => this.load.audio(k, `assets/${k}.mp3`));
    }
    create() { this.scene.start("Menu"); }
  }

  // ------------------------------------------------------------------
  class Menu extends Phaser.Scene {
    constructor() { super("Menu"); }
    init(data) {
      const last = store.get("last", 0);
      this.world = data && data.world != null ? data.world : Math.floor(last / PER_WORLD);
    }
    create() {
      W = this.scale.width; H = this.scale.height;
      this._leaving = false;
      this.cameras.main.setBackgroundColor(WORLDS[this.world].bg);
      Kit.music(this, "music", 0.35);
      Kit.fadeIn(this);
      // decorative tiled floor
      this.floor = this.add.tileSprite(0, 0, W, H, WORLDS[this.world].ground).setOrigin(0).setAlpha(0.12);
      Kit.onResize(this, (w, h) => { W = w; H = h; this.floor.setSize(w, h); });

      Kit.iconButton(this, 56, 56, "home", { size: 72, color: "grey", sfx: "ui-back", onClick: () => Arcade.home() });
      Kit.anchor(this, Kit.settingToggle(this, 0, 56, "sound", { size: 72, color: "grey" }), 1, -140);
      Kit.anchor(this, Kit.settingToggle(this, 0, 56, "music", { size: 72, color: "grey" }), 1, -56);

      const C = Kit.anchor(this, this.add.container(W / 2, 0), 0.5, 0);
      // Title made from crates
      const title = Kit.text(this, 0, 180, "CRATE PUSH", 72, "#ffffff").setShadow(0, 7, "#000000", 0, false, true);
      const crate = this.add.image(0, 290, "sk", P(WORLDS[this.world].crate)).setScale(1.2);
      this.tweens.add({ targets: crate, angle: { from: -4, to: 4 }, yoyo: true, repeat: -1, duration: 900, ease: "Sine.InOut" });
      C.add([title, crate]);
      C.add(Kit.text(this, 0, 372, `STARS  ${totalStars()} / ${LEVELS.length * 3}`, 26, "#ffcf4a"));

      // World tabs
      const tabY = 470, tabW = 128;
      WORLDS.forEach((w, i) => {
        const x = (i - (WORLDS.length - 1) / 2) * (tabW + 10);
        const open = unlocked(i * PER_WORLD);
        const sel = i === this.world;
        const b = Kit.button(this, x, tabY, { label: open ? w.name : "", icon: open ? null : "locked", color: sel ? "yellow" : "grey", w: tabW, h: 70, size: 15, sfx: "ui-select",
          onClick: () => { if (open && !sel) this.scene.restart({ world: i }); } });
        if (!open) b.setAlpha(0.6);
        C.add(b);
      });

      // Level grid 3x3
      const gx = 190, gy = 190, top = 640;
      for (let k = 0; k < PER_WORLD; k++) {
        const idx = this.world * PER_WORLD + k;
        if (idx >= LEVELS.length) break;
        const x = ((k % 3) - 1) * gx, y = top + Math.floor(k / 3) * gy;
        const open = unlocked(idx);
        const cell = this.add.container(x, y);
        const box = this.add.image(0, 0, "sk", P(open ? WORLDS[this.world].crate : "crate_01")).setScale(2.2);
        cell.add(box);
        if (open) {
          const num = Kit.text(this, 0, -4, String(k + 1), 56, "#ffffff").setStroke("#3a2410", 10).setShadow(0, 4, "#000000", 0, true, true);
          cell.add(num);
          const st = starsFor(idx);
          for (let s = 0; s < 3; s++) cell.add(this.add.image((s - 1) * 38, 84, "icon-star").setScale(0.34).setTint(s < st ? 0xffcf4a : 0x1c2033));
          Kit.tappable(this, box, cell, () => { store.set("last", idx); Kit.go(this, "Play", { index: idx }); }, "ui-confirm");
        } else {
          box.setAlpha(0.55);
          cell.add(this.add.image(0, 0, "icon-locked").setScale(0.6).setTint(0x2b2f44));
        }
        C.add(cell);
        Kit.popIn(this, cell, 40 * k);
      }
      const hint = Kit.text(this, 0, 0, "Push every crate onto a marker", 24, "#c9cff5");
      Kit.anchor(this, hint, 0.5, 0, 1, -70);
    }
  }

  // ------------------------------------------------------------------
  class Play extends Phaser.Scene {
    constructor() { super("Play"); }
    init(data) { this.index = data.index || 0; }

    create() {
      W = this.scale.width; H = this.scale.height;
      this._leaving = false;
      this.world = Math.floor(this.index / PER_WORLD);
      this.theme = WORLDS[this.world];
      this.level = LEVELS[this.index];
      this.cameras.main.setBackgroundColor(this.theme.bg);
      this.busy = false; this.queue = []; this.won = false;
      this.history = []; this.moves = 0; this.pushes = 0; this.stepFlip = 0;
      this.facing = "down";

      this.parse();
      this.board = this.add.container(0, 0);
      this.buildBoard();
      this.buildHud();
      this.layout();
      Kit.onResize(this, (w, h) => { W = w; H = h; this.layout(); });

      this.bindInput();
      Kit.music(this, "music", 0.35);
      Kit.fadeIn(this);
    }

    parse() {
      const rows = this.level.map;
      this.rows = rows.length; this.cols = Math.max(...rows.map((r) => r.length));
      this.walls = new Set(); this.goals = []; this.crates = []; this.player = null;
      for (let y = 0; y < this.rows; y++) for (let x = 0; x < this.cols; x++) {
        const ch = rows[y][x] || "#";
        if (ch === "#") this.walls.add(x + "," + y);
        if (ch === "." || ch === "*" || ch === "+") this.goals.push([x, y]);
        if (ch === "$" || ch === "*") this.crates.push({ x, y });
        if (ch === "@" || ch === "+") this.player = { x, y };
      }
      // interior = cells reachable from the player without crossing walls
      this.inside = new Set();
      const q = [[this.player.x, this.player.y]];
      this.inside.add(this.player.x + "," + this.player.y);
      while (q.length) {
        const [x, y] = q.shift();
        for (const [dx, dy] of Object.values(DIR)) {
          const k = (x + dx) + "," + (y + dy);
          if (x + dx < 0 || y + dy < 0 || x + dx >= this.cols || y + dy >= this.rows) continue;
          if (!this.walls.has(k) && !this.inside.has(k)) { this.inside.add(k); q.push([x + dx, y + dy]); }
        }
      }
      this.goalSet = new Set(this.goals.map(([x, y]) => x + "," + y));
    }

    isFloor(x, y) { return this.inside.has(x + "," + y); }
    crateAt(x, y) { return this.crates.find((c) => c.x === x && c.y === y); }

    buildBoard() {
      const b = this.board, t = this.theme;
      const near = (x, y) => {
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (this.isFloor(x + dx, y + dy)) return true;
        return false;
      };
      // shadow under the board
      for (let y = 0; y < this.rows; y++) for (let x = 0; x < this.cols; x++) {
        if (this.isFloor(x, y)) b.add(this.add.image(x * 64 + 32, y * 64 + 32, t.ground).setScale(1.02));
      }
      this.goals.forEach(([x, y]) => b.add(this.add.image(x * 64 + 32, y * 64 + 32, "sk", P(t.goal))));
      for (let y = 0; y < this.rows; y++) for (let x = 0; x < this.cols; x++) {
        if (this.walls.has(x + "," + y) && near(x, y)) b.add(this.add.image(x * 64 + 32, y * 64 + 32, "sk", P(t.wall)));
      }
      this.crates.forEach((c) => {
        c.spr = this.add.image(c.x * 64 + 32, c.y * 64 + 32, "sk", P(this.goalSet.has(c.x + "," + c.y) ? t.crateOn : t.crate));
        b.add(c.spr);
      });
      this.pSpr = this.add.image(this.player.x * 64 + 32, this.player.y * 64 + 30, "sk", P(POSE.down.idle));
      b.add(this.pSpr);
      this.boardW = this.cols * 64; this.boardH = this.rows * 64;
    }

    buildHud() {
      this.hudL = this.add.container(0, 0).setDepth(10);
      this.hudL.add(Kit.iconButton(this, 56, 56, "menuGrid", { size: 72, color: "grey", sfx: "ui-back", onClick: () => Kit.go(this, "Menu", { world: this.world }) }));
      this.title = Kit.text(this, 0, 50, `${this.theme.name}  ·  ${this.index % PER_WORLD + 1}`, 32, "#ffffff");
      this.counter = Kit.text(this, 0, 96, "", 22, "#c9cff5");
      this.pauseBtn = Kit.pauseControls(this, [1, -56], 56, { restart: () => this.scene.restart({ index: this.index }) });
      this.hintBtn = Kit.iconButton(this, 0, 0, "target", { size: 72, color: "yellow", onClick: () => this.hint() });
      this.hintBtn.setDepth(10);
      Kit.anchor(this, this.hintBtn, 1, -142, 0, 56);
      this.hints = 0;
      this.refreshCounter();

      // Controls: undo · d-pad · restart
      this.ctrl = this.add.container(0, 0).setDepth(10);
      const pad = this.add.container(0, 0);
      const mk = (dir, key, dx, dy) => {
        const s = this.add.image(dx, dy, "dp-" + key).setScale(0.62).setInteractive({ useHandCursor: true });
        const hi = this.add.image(dx, dy, "dph-" + key).setScale(0.62).setVisible(false).setTint(0xffcf4a);
        let timer = null;
        const stop = () => { hi.setVisible(false); if (timer) { timer.remove(); timer = null; } };
        s.on("pointerdown", () => {
          hi.setVisible(true);
          this.input_(dir);
          timer = this.time.addEvent({ delay: 260, callback: () => { timer = this.time.addEvent({ delay: 135, loop: true, callback: () => this.input_(dir) }); } });
        });
        s.on("pointerup", stop); s.on("pointerout", stop);
        this.events.once("shutdown", stop);
        pad.add([s, hi]);
      };
      const o = 58;
      mk("up", "north", 0, -o); mk("down", "south", 0, o); mk("left", "west", -o, 0); mk("right", "east", o, 0);
      this.ctrl.add(pad);
      this.undoBtn = Kit.button(this, -220, 0, { label: "Undo", icon: "return", color: "blue", w: 170, h: 80, size: 24, sfx: false, onClick: () => this.undo() });
      this.resetBtn = Kit.button(this, 220, 0, { label: "Reset", icon: "previous", color: "red", w: 170, h: 80, size: 24, sfx: "ui-back", onClick: () => this.restartLevel() });
      this.ctrl.add([this.undoBtn, this.resetBtn]);
    }

    layout() {
      this.title.x = W / 2; this.counter.x = W / 2;
      const ctrlH = 260;
      this.ctrl.setPosition(W / 2, H - ctrlH / 2 - 20);
      const top = 140, bottom = H - ctrlH - 20;
      const availW = W - 40, availH = bottom - top - 20;
      const scale = Math.min(availW / this.boardW, availH / this.boardH, 1.35);
      this.board.setScale(scale);
      this.board.setPosition(W / 2 - (this.boardW * scale) / 2, top + (availH - this.boardH * scale) / 2 + 10);
      this.tileScale = scale;
    }

    refreshCounter() {
      this.counter.setText(`Moves ${this.moves}   Pushes ${this.pushes}   Par ${this.level.pushes}`);
    }

    bindInput() {
      const kb = this.input.keyboard;
      if (kb) {
        const map = { UP: "up", W: "up", DOWN: "down", S: "down", LEFT: "left", A: "left", RIGHT: "right", D: "right" };
        Object.entries(map).forEach(([k, d]) => kb.on("keydown-" + k, () => this.input_(d)));
        ["Z", "U", "BACKSPACE"].forEach((k) => kb.on("keydown-" + k, () => this.undo()));
        kb.on("keydown-R", () => this.restartLevel());
      }
      // swipe on the board, or tap a tile to walk there
      this.input.on("pointerdown", (p, over) => { this.swipe = over.length ? null : { x: p.x, y: p.y, t: p.downTime }; });
      this.input.on("pointerup", (p) => {
        const s = this.swipe; this.swipe = null;
        if (!s || this.won) return;
        const dx = p.x - s.x, dy = p.y - s.y;
        if (Math.hypot(dx, dy) > 34) {
          this.input_(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up"));
          return;
        }
        const lx = (p.x - this.board.x) / this.tileScale, ly = (p.y - this.board.y) / this.tileScale;
        const cx = Math.floor(lx / 64), cy = Math.floor(ly / 64);
        this.tapTile(cx, cy);
      });
    }

    tapTile(cx, cy) {
      if (!this.isFloor(cx, cy)) return;
      const px = this.player.x, py = this.player.y;
      const md = Math.abs(cx - px) + Math.abs(cy - py);
      if (md === 1) { this.input_(cx > px ? "right" : cx < px ? "left" : cy > py ? "down" : "up"); return; }
      if (this.crateAt(cx, cy)) return;
      const path = this.findPath(cx, cy);
      if (path) { this.queue = path; if (!this.busy) this.next(); }
    }

    findPath(tx, ty) {
      const start = this.player.x + "," + this.player.y, goal = tx + "," + ty;
      const prev = { [start]: null }; const q = [[this.player.x, this.player.y]];
      while (q.length) {
        const [x, y] = q.shift();
        if (x + "," + y === goal) break;
        for (const [d, [dx, dy]] of Object.entries(DIR)) {
          const nx = x + dx, ny = y + dy, k = nx + "," + ny;
          if (k in prev || !this.isFloor(nx, ny) || this.crateAt(nx, ny)) continue;
          prev[k] = [x + "," + y, d]; q.push([nx, ny]);
        }
      }
      if (!(goal in prev)) return null;
      const out = []; let k = goal;
      while (prev[k]) { out.unshift(prev[k][1]); k = prev[k][0]; }
      return out;
    }

    input_(dir) {
      if (this.won || this._leaving) return;
      if (this.busy) { this.queue = [dir]; return; }
      this.queue = [dir];
      this.next();
    }

    next() {
      if (!this.queue.length || this.won) return;
      this.step(this.queue.shift());
    }

    face(dir, walking) {
      this.facing = dir;
      const pose = POSE[dir];
      this.pSpr.setFrame(P(walking ? pose.walk[this.stepFlip++ % 2] : pose.idle));
    }

    step(dir) {
      this.clearHint();
      const [dx, dy] = DIR[dir];
      const nx = this.player.x + dx, ny = this.player.y + dy;
      this.face(dir, false);
      if (!this.isFloor(nx, ny)) return this.bump(dx, dy);
      const crate = this.crateAt(nx, ny);
      if (crate) {
        const bx = nx + dx, by = ny + dy;
        if (!this.isFloor(bx, by) || this.crateAt(bx, by)) return this.bump(dx, dy);
        this.history.push({ px: this.player.x, py: this.player.y, crate, cx: crate.x, cy: crate.y, dir });
        crate.x = bx; crate.y = by;
        this.pushes++;
        Kit.sfx(this, "push", { volume: 0.5, detune: Phaser.Math.Between(-120, 120) });
        this.tweens.add({ targets: crate.spr, x: bx * 64 + 32, y: by * 64 + 32, duration: STEP_MS, ease: "Sine.Out",
          onComplete: () => this.crateLanded(crate) });
      } else {
        this.history.push({ px: this.player.x, py: this.player.y, crate: null, dir });
      }
      this.player.x = nx; this.player.y = ny; this.moves++;
      this.refreshCounter();
      this.busy = true;
      this.face(dir, true);
      Kit.sfx(this, this.moves % 2 ? "step1" : "step2", { volume: 0.35 });
      this.tweens.add({ targets: this.pSpr, x: nx * 64 + 32, y: ny * 64 + 30, duration: STEP_MS, ease: "Linear",
        onComplete: () => {
          this.busy = false;
          if (this.won) return;
          if (this.queue.length) this.next(); else this.face(this.facing, false);
        } });
    }

    bump(dx, dy) {
      if (this.busy) return;
      this.busy = true;
      Kit.sfx(this, "bump", { volume: 0.4 });
      this.queue = [];
      const x0 = this.pSpr.x, y0 = this.pSpr.y;
      this.tweens.add({ targets: this.pSpr, x: x0 + dx * 8, y: y0 + dy * 8, duration: 60, yoyo: true, onComplete: () => { this.busy = false; } });
    }

    crateLanded(crate) {
      const on = this.goalSet.has(crate.x + "," + crate.y);
      const was = crate.spr.frame.name === P(this.theme.crateOn);
      crate.spr.setFrame(P(on ? this.theme.crateOn : this.theme.crate));
      if (on && !was) {
        Kit.sfx(this, "goal", { volume: 0.6 });
        Arcade.vibrate(12);
        this.tweens.add({ targets: crate.spr, scale: { from: 1.15, to: 1 }, duration: 200, ease: "Back.Out" });
      }
      if (this.crates.every((c) => this.goalSet.has(c.x + "," + c.y))) this.win();
    }

    undo() {
      if (this.won || this.busy || !this.history.length) return;
      this.clearHint();
      const h = this.history.pop();
      Kit.sfx(this, "undo", { volume: 0.5 });
      this.player.x = h.px; this.player.y = h.py;
      this.moves = Math.max(0, this.moves - 1);
      this.pSpr.setPosition(h.px * 64 + 32, h.py * 64 + 30);
      this.face(h.dir, false);
      if (h.crate) {
        h.crate.x = h.cx; h.crate.y = h.cy; this.pushes--;
        h.crate.spr.setPosition(h.cx * 64 + 32, h.cy * 64 + 32);
        h.crate.spr.setFrame(P(this.goalSet.has(h.cx + "," + h.cy) ? this.theme.crateOn : this.theme.crate));
      }
      this.queue = [];
      this.refreshCounter();
    }

    // ---------------- Hint: push-optimal solver from the current position ----------------
    solve() {
      const cols = this.cols, idx = (x, y) => y * cols + x;
      const N = this.rows * cols;
      const floor = new Uint8Array(N), goal = new Uint8Array(N), dead = new Uint8Array(N);
      this.inside.forEach((k) => { const [x, y] = k.split(",").map(Number); floor[idx(x, y)] = 1; });
      this.goals.forEach(([x, y]) => { goal[idx(x, y)] = 1; });
      const F = (x, y) => x >= 0 && y >= 0 && x < cols && y < this.rows && floor[idx(x, y)];
      for (let y = 0; y < this.rows; y++) for (let x = 0; x < cols; x++) {
        if (!F(x, y) || goal[idx(x, y)]) continue;
        const u = !F(x, y - 1), d = !F(x, y + 1), l = !F(x - 1, y), r = !F(x + 1, y);
        if ((u || d) && (l || r)) dead[idx(x, y)] = 1;
      }
      const D = [[0, -1, "up"], [0, 1, "down"], [-1, 0, "left"], [1, 0, "right"]];
      const reach = (p, boxes) => {
        const seen = new Uint8Array(N); seen[p] = 1; const q = [p]; let min = p;
        while (q.length) { const c = q.pop(); if (c < min) min = c; const x = c % cols, y = (c / cols) | 0;
          for (const [dx, dy] of D) { const n = idx(x + dx, y + dy); if (F(x + dx, y + dy) && !seen[n] && !boxes.has(n)) { seen[n] = 1; q.push(n); } } }
        return { seen, min };
      };
      const start = this.crates.map((c) => idx(c.x, c.y)).sort((a, b) => a - b);
      const p0 = idx(this.player.x, this.player.y);
      const key = (b, m) => b.join(",") + "|" + m;
      const r0 = reach(p0, new Set(start));
      const seen = new Set([key(start, r0.min)]);
      let frontier = [{ boxes: start, p: p0, first: null }];
      let nodes = 0;
      if (start.every((b) => goal[b])) return "done";
      while (frontier.length && nodes < 250000) {
        const next = [];
        for (const st of frontier) {
          const bs = new Set(st.boxes); const { seen: rs } = reach(st.p, bs);
          for (let i = 0; i < st.boxes.length; i++) {
            const b = st.boxes[i], bx = b % cols, by = (b / cols) | 0;
            for (const [dx, dy, name] of D) {
              const from = idx(bx - dx, by - dy), to = idx(bx + dx, by + dy);
              if (!F(bx - dx, by - dy) || !rs[from] || !F(bx + dx, by + dy) || bs.has(to) || dead[to]) continue;
              const nb = st.boxes.slice(); nb[i] = to; nb.sort((a, c) => a - c);
              const nbs = new Set(nb); const m = reach(b, nbs).min;
              const k = key(nb, m); if (seen.has(k)) continue; seen.add(k); nodes++;
              const first = st.first || { x: bx, y: by, dir: name, sx: bx - dx, sy: by - dy };
              if (nb.every((c) => goal[c])) return first;
              next.push({ boxes: nb, p: b, first });
            }
          }
        }
        frontier = next;
      }
      return null;
    }

    clearHint() { if (this.hintFx) { this.hintFx.forEach((o) => o.destroy()); this.hintFx = null; } }

    hint() {
      if (this.won || this.busy) return;
      this.clearHint();
      const h = this.solve();
      if (!h || h === "done") {
        Kit.sfx(this, "bump", { volume: 0.5 });
        const t = Kit.text(this, W / 2, H * 0.5, "Stuck! Undo or reset", 34, "#ffcf4a").setDepth(30).setShadow(0, 3, "#000", 0, false, true);
        this.tweens.add({ targets: t, alpha: 0, y: t.y - 40, delay: 1100, duration: 400, onComplete: () => t.destroy() });
        return;
      }
      this.hints++;
      Kit.sfx(this, "goal", { volume: 0.4, rate: 1.3 });
      const ring = this.add.rectangle(h.x * 64 + 32, h.y * 64 + 32, 70, 70).setStrokeStyle(6, 0xffcf4a);
      const [dx, dy] = DIR[h.dir];
      const arrow = this.add.image(h.x * 64 + 32 + dx * 52, h.y * 64 + 32 + dy * 52, "icon-" + h.dir).setTint(0xffcf4a).setScale(0.7);
      const foot = this.add.circle(h.sx * 64 + 32, h.sy * 64 + 32, 14, 0xffcf4a, 0.75);
      this.board.add([foot, ring, arrow]);
      this.hintFx = [foot, ring, arrow];
      this.tweens.add({ targets: [ring, arrow, foot], alpha: { from: 1, to: 0.35 }, yoyo: true, repeat: -1, duration: 420 });
      this.tweens.add({ targets: arrow, x: arrow.x + dx * 10, y: arrow.y + dy * 10, yoyo: true, repeat: -1, duration: 420 });
    }

    restartLevel() { if (!this.won) this.scene.restart({ index: this.index }); }

    win() {
      this.won = true; this.queue = [];
      const stars = rate(this.pushes, this.level.pushes);
      const all = progress();
      const prevStars = all[this.index] || 0;
      if (stars > prevStars) { all[this.index] = stars; store.set("stars", all); }
      const next = this.index + 1;
      store.set("last", Math.min(next, LEVELS.length - 1));
      store.set("solved", Object.keys(progress()).length);
      Arcade.trophies.report("sokoban", { type: "solve", stars, index: this.index, hints: this.hints });
      Kit.sfx(this, "win", { volume: 0.8 });
      Arcade.vibrate([20, 40, 20]);
      this.crates.forEach((c, i) => this.tweens.add({ targets: c.spr, y: c.spr.y - 14, duration: 160, yoyo: true, delay: i * 70, ease: "Sine.Out" }));
      this.face("down", false);
      this.time.delayedCall(650, () => {
        const last = next >= LEVELS.length;
        const worldDone = next % PER_WORLD === 0;
        Kit.results(this, {
          title: last ? "All Clear!" : "Level Complete",
          stars,
          badge: stars === 3 ? "Perfect – par reached!" : null,
          lines: [["Moves", this.moves], ["Pushes", this.pushes], ["Par pushes", this.level.pushes]],
          buttons: [
            last ? { label: "Levels", color: "green", icon: "menuGrid", onClick: () => Kit.go(this, "Menu", { world: this.world }) }
              : { label: worldDone ? `To ${WORLDS[Math.min(WORLDS.length - 1, this.world + 1)].name}` : "Next level", color: "green", icon: "right", sfx: "ui-confirm", onClick: () => Kit.go(this, "Play", { index: next }) },
            { label: "Replay", color: "blue", icon: "return", onClick: () => this.scene.restart({ index: this.index }) },
          ],
        });
      });
    }
  }

  Kit.boot({ id: "sokoban", orientation: "portrait", width: W, height: H, backgroundColor: "#2d3446", scenes: [Preload, Menu, Play] });
})();
