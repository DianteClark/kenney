/* Dominoes – draw dominoes against 1-3 computer players (Kenney Domino Pack). Landscape. */
(function () {
  "use strict";
  let W = 1560, H = 720;
  const store = Arcade.store("dominoes");
  const D = window.Dominoes;
  const TARGET = 50, TARGET_FIVES = 100;
  const THEMES = [
    { key: "light", name: "Classic", need: 0 },
    { key: "dark", name: "Midnight", need: 1 },
    { key: "stars", name: "Starlight", need: 3 },
    { key: "hearts", name: "Sweetheart", need: 6 },
    { key: "gingerbread", name: "Gingerbread", need: 10 },
  ];
  const LEVELS = [["easy", "Easy"], ["normal", "Normal"], ["hard", "Hard"]];
  const NAMES = ["You", "Ruby", "Moss", "Sky"];
  const frameOf = (t) => `tile_${Math.min(t[0], t[1])}_${Math.max(t[0], t[1])}`;
  const wait = (scene, ms) => new Promise((r) => scene.time.delayedCall(ms, r));
  const tween = (scene, cfg) => new Promise((r) => scene.tweens.add(Object.assign({}, cfg, { onComplete: r })));

  // ------------------------------------------------------------------
  class Preload extends Phaser.Scene {
    constructor() { super("Preload"); }
    preload() {
      Kit.preloadShared(this);
      THEMES.forEach((t) => this.load.atlas(t.key, `assets/${t.key}.png`, `assets/${t.key}.json`));
      ["clack", "place", "shuffle", "draw", "pass", "tick", "roundwin", "roundlose", "matchwin", "music"].forEach((k) => this.load.audio(k, `assets/${k}.mp3`));
    }
    create() { this.scene.start("Menu"); }
  }

  function felt(scene) {
    const g = scene.add.graphics().setDepth(-100);
    const paint = () => {
      const w = scene.scale.width, h = scene.scale.height;
      g.clear().fillGradientStyle(0x1f6b45, 0x1f6b45, 0x14492f, 0x14492f, 1).fillRect(0, 0, w, h);
      g.lineStyle(10, 0x0e3522, 0.6).strokeRoundedRect(16, 16, w - 32, h - 32, 28);
    };
    paint(); Kit.onResize(scene, paint);
  }

  // ------------------------------------------------------------------
  class Menu extends Phaser.Scene {
    constructor() { super("Menu"); }
    create() {
      W = this.scale.width; H = this.scale.height;
      felt(this);
      const wins = store.get("won", 0);
      const opts = this.opts = { opp: store.get("opp", 1), level: store.get("level", 1), theme: store.get("theme", 0), rules: store.get("rules", 0) };
      if (wins < THEMES[opts.theme].need) opts.theme = 0;
      const C = this.add.container(0, 0); Kit.anchor(this, C, 0.5, 0, 0.5, 0);
      const title = Kit.text(this, 0, -270, "DOMINOES", 84, "#ffffff").setShadow(0, 6, "#0e3522", 0, false, true);
      C.add(title); Kit.popIn(this, title);
      // a little fan of tiles under the title
      this.fan = this.add.container(0, -172); C.add(this.fan);
      this.paintFan();
      const row = (y, label, values, get, set) => {
        C.add(Kit.text(this, -330, y, label, 26, "#cfe8d8").setOrigin(0, 0.5));
        const btns = values.map((v, i) => {
          const b = Kit.button(this, -60 + i * 175, y, { label: v, color: "yellow", w: 165, h: 70, size: 22, sfx: "ui-select", onClick: () => { set(i); paint(); } });
          C.add(b); return b;
        });
        const paint = () => btns.forEach((b, i) => { const on = get() === i; b.setAlpha(on ? 1 : 0.45); b.setScale(on ? 1.04 : 0.96); });
        paint();
      };
      row(-55, "Opponents", ["1", "2", "3"], () => opts.opp - 1, (i) => { opts.opp = i + 1; store.set("opp", opts.opp); });
      row(22, "Difficulty", LEVELS.map((l) => l[1]), () => opts.level, (i) => { opts.level = i; store.set("level", i); });
      row(99, "Rules", ["Draw", "All Fives"], () => opts.rules, (i) => { opts.rules = i; store.set("rules", i); sub.setText(subText()); });
      // theme picker
      C.add(Kit.text(this, -330, 174, "Tiles", 26, "#cfe8d8").setOrigin(0, 0.5));
      const prev = Kit.iconButton(this, -60, 174, "left", { size: 62, color: "grey", sfx: "ui-select", onClick: () => this.pickTheme(-1) });
      const next = Kit.iconButton(this, 290, 174, "right", { size: 62, color: "grey", sfx: "ui-select", onClick: () => this.pickTheme(1) });
      this.themeText = Kit.text(this, 115, 174, "", 26, "#ffffff");
      C.add([prev, next, this.themeText]);
      this.playBtn = Kit.button(this, 0, 258, { label: "Deal", color: "green", icon: "right", w: 320, h: 82, size: 32, sfx: "ui-confirm", onClick: () => Kit.go(this, "Table", { opp: opts.opp, level: LEVELS[opts.level][0], theme: THEMES[opts.theme].key, fives: opts.rules === 1 }) });
      C.add(this.playBtn);
      const subText = () => opts.rules === 1 ? `All Fives: score when the ends add up to 5, 10, 15… · First to ${TARGET_FIVES}` : `First to ${TARGET} points · Matches won: ${wins}`;
      const sub = Kit.text(this, 0, 0, subText(), 22, "#cfe8d8");
      Kit.anchor(this, sub, 0.5, 0, 1, -40);
      const fit = () => C.setScale(Math.min(1, this.scale.height / 720));
      fit(); Kit.onResize(this, fit);
      Kit.iconButton(this, 56, 56, "home", { size: 72, color: "grey", sfx: "ui-back", onClick: () => Arcade.home() });
      Kit.anchor(this, Kit.settingToggle(this, 0, 56, "sound", { size: 72, color: "grey" }), 1, -140);
      Kit.anchor(this, Kit.settingToggle(this, 0, 56, "music", { size: 72, color: "grey" }), 1, -56);
      this.pickTheme(0);
      Kit.music(this, "music", 0.35);
      Kit.fadeIn(this);
    }

    paintFan() {
      this.fan.removeAll(true);
      const key = THEMES[this.opts.theme].key;
      [[6, 6], [3, 5], [1, 4], [2, 2], [0, 5]].forEach((t, i) => {
        const im = this.add.image((i - 2) * 70, Math.abs(i - 2) * 8, key, frameOf(t)).setScale(0.42).setAngle((i - 2) * 9);
        this.fan.add(im);
      });
    }

    pickTheme(d) {
      const wins = store.get("won", 0);
      this.opts.theme = (this.opts.theme + d + THEMES.length) % THEMES.length;
      const th = THEMES[this.opts.theme], locked = wins < th.need;
      this.themeText.setText(locked ? `${th.name} · win ${th.need}` : th.name).setColor(locked ? "#9fb8a8" : "#ffffff");
      this.paintFan();
      this.fan.list.forEach((im) => im.setTint(locked ? 0x445a4c : 0xffffff));
      this.playBtn.setEnabled(!locked);
      if (!locked) store.set("theme", this.opts.theme);
    }
  }

  // ------------------------------------------------------------------
  class Table extends Phaser.Scene {
    constructor() { super("Table"); }
    init(data) { this.cfg = data; }

    create() {
      W = this.scale.width; H = this.scale.height;
      felt(this);
      this.n = this.cfg.opp + 1;
      this.key = this.cfg.theme;
      this.scores = new Array(this.n).fill(0);
      this.target = this.cfg.fives ? TARGET_FIVES : TARGET;
      this.starter = null;
      this.roundNo = 0;
      this.matchOver = false;
      this.board = this.add.container(W / 2, H * 0.43);
      this.handC = this.add.container(0, 0).setDepth(50);
      this.markers = this.add.container(0, 0).setDepth(60);
      this.board.add(this.markers);
      this.buildSeats();
      this.buildHud();
      Kit.onResize(this, () => this.relayout());
      Kit.music(this, "music", 0.35);
      Kit.fadeIn(this);
      this.newRound();
    }

    // ---------------- seats & HUD ----------------
    buildSeats() {
      this.seats = [];
      for (let p = 0; p < this.n; p++) {
        const seat = this.add.container(0, 0).setDepth(40);
        const name = Kit.text(this, 0, 0, NAMES[p], 22, "#ffffff");
        const score = Kit.text(this, 0, 0, "0", 22, "#ffcf4a");
        const bubble = Kit.text(this, 0, 0, "", 22, "#14492f").setBackgroundColor("#ffffff").setPadding(10, 6, 10, 6).setVisible(false);
        const backs = this.add.container(0, 0);
        seat.add([backs, name, score, bubble]);
        this.seats.push({ seat, name, score, bubble, backs });
      }
      this.placeSeats();
    }

    seatPos(p) {
      // you at the bottom; rivals across the top / sides
      if (p === 0) return { x: W / 2, y: H - 60, dir: "h" };
      if (this.n === 2) return { x: W / 2, y: 70, dir: "h" };
      if (this.n === 3) return p === 1 ? { x: W * 0.3, y: 70, dir: "h" } : { x: W * 0.7, y: 70, dir: "h" };
      return p === 1 ? { x: 70, y: H * 0.42, dir: "v" } : p === 2 ? { x: W / 2, y: 70, dir: "h" } : { x: W - 70, y: H * 0.42, dir: "v" };
    }

    placeSeats() {
      this.seats.forEach((s, p) => {
        const pos = this.seatPos(p);
        s.seat.setPosition(pos.x, pos.y);
        if (p === 0) { s.name.setPosition(-W / 2 + 110, -12).setOrigin(0.5); s.score.setPosition(-W / 2 + 110, 18); }
        else if (pos.dir === "h") { s.name.setPosition(0, -46); s.score.setPosition(0, 44); }
        else { s.name.setPosition(0, -150); s.score.setPosition(0, 150); }
        s.bubble.setPosition(p === 0 ? 0 : pos.dir === "h" ? 0 : (pos.x < W / 2 ? 80 : -80), p === 0 ? -150 : pos.dir === "h" ? 90 : 0);
      });
    }

    buildHud() {
      this.boneText = Kit.text(this, 0, 0, "", 22, "#cfe8d8");
      Kit.anchor(this, this.boneText, 1, -130, 1, -40);
      this.boneIcon = this.add.image(0, 0, this.key, "tile_empty").setScale(0.2).setTint(0x8a9a90).setAngle(90);
      Kit.anchor(this, this.boneIcon, 1, -230, 1, -40);
      this.roundText = Kit.text(this, 0, 0, "", 22, "#cfe8d8").setOrigin(0, 0.5);
      Kit.anchor(this, this.roundText, 0, 28, 0, 52);
      this.pauseBtn = Kit.pauseControls(this, [1, -52], 52, { restart: () => this.scene.restart(this.cfg) });
    }

    relayout() {
      W = this.scale.width; H = this.scale.height;
      this.placeSeats();
      this.board.setPosition(W / 2, H * 0.43);
      this.fitBoard(true);
      if (this.R) { this.layoutHand(true); this.drawBacks(); }
    }

    refreshScores() {
      this.seats.forEach((s, p) => s.score.setText(`${this.scores[p]} pts`));
      this.roundText.setText(`${this.cfg.fives ? "All Fives · " : ""}Round ${this.roundNo} · to ${this.target}`);
      if (this.R) this.boneText.setText(`${this.R.boneyard.length} left`);
    }

    say(p, text, color) {
      const b = this.seats[p].bubble;
      b.setText(text).setColor(color || "#14492f").setVisible(true).setScale(0);
      this.tweens.killTweensOf(b);
      this.tweens.add({ targets: b, scale: 1, duration: 180, ease: "Back.Out" });
      this.tweens.add({ targets: b, alpha: { from: 1, to: 0 }, delay: 1000, duration: 300, onComplete: () => { b.setVisible(false).setAlpha(1); } });
    }

    // ---------------- round flow ----------------
    async newRound() {
      this.roundNo++;
      this.R = new D.Round(this.n, { starter: this.starter, fives: !!this.cfg.fives });
      this.placed = [];
      this.board.removeAll(true);
      this.markers = this.add.container(0, 0); this.board.add(this.markers);
      this.arms = null;
      this.busy = true;
      this.refreshScores();
      Kit.sfx(this, "shuffle", { volume: 0.7 });
      this.handSprites = [];
      this.layoutHand(false);
      this.drawBacks();
      await wait(this, 600);
      if (this.R.forced) {
        const p = this.R.turn;
        this.say(p, p === 0 ? `You lead with ${this.R.forced[0]}|${this.R.forced[1]}` : `${NAMES[p]} leads`, "#14492f");
      }
      this.nextTurn();
    }

    async nextTurn() {
      const R = this.R;
      if (R.over) return this.roundOver();
      const p = R.turn;
      this.highlightSeat(p);
      if (p === 0) return this.humanTurn();
      await wait(this, 650 + Math.random() * 350);
      let m = R.choose(p, this.cfg.level);
      while (!m && R.boneyard.length) {
        R.draw(p); Kit.sfx(this, "draw", { volume: 0.5 }); this.drawBacks(); this.refreshScores();
        await wait(this, 280);
        m = R.choose(p, this.cfg.level);
      }
      if (!m) { R.pass(p); this.say(p, "Pass", "#c0392b"); Kit.sfx(this, "pass", { volume: 0.5 }); await wait(this, 600); return this.nextTurn(); }
      const tile = R.hands[p][m.i];
      const from = this.seats[p].seat;
      const rec = R.play(p, m.i, m.end);
      this.drawBacks();
      await this.placeTile(rec, { x: from.x, y: from.y }, tile);
      this.scoreFives(rec);
      this.nextTurn();
    }

    async humanTurn() {
      const R = this.R;
      let ms = R.moves(0);
      if (!ms.length) {
        this.busy = true;
        while (!ms.length && R.boneyard.length) {
          const t = R.draw(0);
          Kit.sfx(this, "draw", { volume: 0.6 });
          this.layoutHand(true, t);
          this.refreshScores();
          await wait(this, 380);
          ms = R.moves(0);
        }
        if (!ms.length) {
          this.say(0, "No moves – pass", "#c0392b");
          Kit.sfx(this, "pass", { volume: 0.5 });
          R.pass(0);
          await wait(this, 900);
          return this.nextTurn();
        }
      }
      this.busy = false;
      this.validMoves = ms;
      this.layoutHand(true);
    }

    highlightSeat(p) {
      this.seats.forEach((s, i) => s.name.setColor(i === p ? "#ffcf4a" : "#ffffff").setScale(i === p ? 1.12 : 1));
    }

    // ---------------- your hand ----------------
    layoutHand(animate, newTile) {
      const R = this.R, hand = R.hands[0];
      this.handC.removeAll(true);
      this.handSprites = [];
      const valid = new Set((this.validMoves && R.turn === 0 && !this.busy) ? this.validMoves.map((m) => m.i) : []);
      const maxW = W - 360, n = hand.length;
      const scale = Math.min(0.62, (maxW / Math.max(n, 1)) / 140);
      const step = 128 * scale + 12, x0 = W / 2 - ((n - 1) * step) / 2, y = H - 60 - 26;
      hand.forEach((t, i) => {
        const up = valid.has(i);
        const im = this.add.image(x0 + i * step, y - (up ? 18 : 0), this.key, frameOf(t)).setScale(scale).setOrigin(0.5, 0.8);
        if (t[0] > t[1]) im.setAngle(180);
        if (R.turn === 0 && !this.busy && !up) im.setTint(0x9aa3a0);
        im.setInteractive({ useHandCursor: true });
        Kit.tappable(this, im, im, () => this.tapTile(i), false);
        this.handC.add(im);
        this.handSprites.push(im);
        if (animate && newTile && t === newTile) { im.y -= 120; im.alpha = 0; this.tweens.add({ targets: im, y: y, alpha: 1, duration: 260, ease: "Back.Out" }); }
      });
    }

    tapTile(i) {
      if (this.busy || this.R.turn !== 0 || this.matchOver) return;
      const ms = (this.validMoves || []).filter((m) => m.i === i);
      this.clearMarkers();
      if (!ms.length) { Kit.sfx(this, "ui-error", { volume: 0.5 }); this.tweens.add({ targets: this.handSprites[i], x: this.handSprites[i].x + 8, yoyo: true, repeat: 2, duration: 50 }); return; }
      if (ms.length === 1) return this.humanPlay(ms[0]);
      // fits both ends: show where it can go
      this.pending = i;
      ms.forEach((m) => {
        const at = this.endPoint(m.end);
        const ring = this.add.circle(at.x, at.y, 58, 0xffcf4a, 0.35).setStrokeStyle(6, 0xffcf4a);
        const arrow = this.add.image(at.x, at.y, "icon-down").setScale(0.6).setTint(0x14492f);
        ring.setInteractive({ useHandCursor: true });
        Kit.tappable(this, ring, ring, () => { this.clearMarkers(); this.humanPlay(m); }, "ui-select");
        this.tweens.add({ targets: ring, scale: 1.15, yoyo: true, repeat: -1, duration: 400 });
        this.markers.add([ring, arrow]);
      });
      this.board.bringToTop(this.markers);
      Kit.sfx(this, "ui-tap", { volume: 0.5 });
    }

    clearMarkers() { this.markers.removeAll(true); }

    async humanPlay(m) {
      this.busy = true;
      this.validMoves = null;
      const R = this.R;
      const tile = R.hands[0][m.i];
      const from = { x: this.handSprites[m.i].x, y: this.handSprites[m.i].y };
      const rec = R.play(0, m.i, m.end);
      this.layoutHand(false);
      await this.placeTile(rec, from, tile);
      this.scoreFives(rec);
      this.nextTurn();
    }

    scoreFives(rec) {
      if (!rec.fives) return;
      this.scores[rec.by] += rec.fives;
      this.refreshScores();
      this.say(rec.by, `+${rec.fives}!`, "#ffcf4a");
      Kit.sfx(this, "roundwin", { volume: 0.45, rate: 1.4 });
      if (rec.by === 0) { Arcade.vibrate(15); Arcade.trophies.report("dominoes", { type: "fives", points: rec.fives }); }
    }

    drawBacks() {
      for (let p = 1; p < this.n; p++) {
        const s = this.seats[p], count = this.R.hands[p].length, v = this.seatPos(p).dir === "v";
        s.backs.removeAll(true);
        const step = v ? 34 : 38;
        for (let k = 0; k < count; k++) {
          const off = (k - (count - 1) / 2) * step;
          const im = this.add.image(v ? 0 : off, v ? off : 0, this.key, "tile_empty").setScale(0.24).setTint(0xb8c4bd);
          if (v) im.setAngle(90);
          s.backs.add(im);
        }
      }
    }

    // ---------------- the chain (a snake that turns at the table edge) ----------------
    tileSize() { return { s: 64, L: 128 }; }        // board units; the board container scales to fit

    endPoint(end) {
      const a = this.arms && this.arms[end];
      if (!a) return { x: 0, y: 0 };
      const { s } = this.tileSize();
      const d = { E: [1, 0], W: [-1, 0], S: [0, 1], N: [0, -1] }[a.dir];
      return { x: a.x + d[0] * s * 0.9, y: a.y + d[1] * s * 0.9 };
    }

    slot(rec) {
      const { s, L } = this.tileSize();
      const dbl = rec.tile[0] === rec.tile[1];
      if (!this.arms) {
        // opening tile: doubles stand across the line
        this.arms = { L: { x: dbl ? -s / 2 : -L / 2, y: 0, dir: "W", turns: 0 }, R: { x: dbl ? s / 2 : L / 2, y: 0, dir: "E", turns: 0 } };
        return { x: 0, y: 0, angle: dbl ? 0 : (rec.tile[0] <= rec.tile[1] ? -90 : 90) };
      }
      const a = this.arms[rec.end];
      const limit = 4.6 * L;
      const horiz = a.dir === "E" || a.dir === "W";
      const along = horiz && dbl ? s : L;
      // turn at the edge: one tile going vertical, then back the other way
      if (horiz && Math.abs(a.x + (a.dir === "E" ? along : -along)) > limit) {
        const down = rec.end === "R" ? 1 : -1;
        a.x += a.dir === "E" ? -s / 2 : s / 2;
        a.y += down * s / 2;
        a.next = a.dir === "E" ? "W" : "E";
        a.dir = down > 0 ? "S" : "N";
      }
      const dir = a.dir;
      let x, y, angle;
      const nearTop = (rec.near === Math.min(rec.tile[0], rec.tile[1]));   // frames are drawn low-number on top
      if (dir === "E" || dir === "W") {
        const len = dbl ? s : L;
        x = a.x + (dir === "E" ? len / 2 : -len / 2); y = a.y;
        angle = dbl ? 0 : dir === "E" ? (nearTop ? -90 : 90) : (nearTop ? 90 : -90);
        a.x += dir === "E" ? len : -len;
      } else {
        x = a.x; y = a.y + (dir === "S" ? L / 2 : -L / 2);
        angle = dir === "S" ? (nearTop ? 0 : 180) : (nearTop ? 180 : 0);
        a.y += dir === "S" ? L : -L;
        // after the vertical tile, head back across
        const nd = a.next;
        a.x += nd === "W" ? -s / 2 : s / 2;
        a.y += dir === "S" ? -s / 2 : s / 2;
        a.dir = nd;
      }
      return { x, y, angle };
    }

    async placeTile(rec, fromScreen, tile) {
      const pos = this.slot(rec);
      const im = this.add.image(0, 0, this.key, frameOf(tile)).setScale(0.5);
      this.board.add(im);
      this.placed.push({ im, pos, rec });
      // fly in from the player's seat
      const k = this.board.scale;
      im.setPosition((fromScreen.x - this.board.x) / k, (fromScreen.y - this.board.y) / k).setAngle(pos.angle + 30);
      Kit.sfx(this, "place", { volume: 0.5 });
      this.fitBoard(false);
      await tween(this, { targets: im, x: pos.x, y: pos.y, angle: pos.angle, duration: 300, ease: "Cubic.Out" });
      Kit.sfx(this, "clack", { volume: 0.7, rate: 0.9 + Math.random() * 0.2 });
      Arcade.vibrate(8);
      this.board.bringToTop(this.markers);
      this.refreshScores();
    }

    fitBoard(instant) {
      if (!this.placed || !this.placed.length) { this.board.setScale(1); return; }
      const { L } = this.tileSize();
      let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
      this.placed.forEach(({ pos }) => { minX = Math.min(minX, pos.x - L / 2); maxX = Math.max(maxX, pos.x + L / 2); minY = Math.min(minY, pos.y - L / 2); maxY = Math.max(maxY, pos.y + L / 2); });
      const availW = W - (this.n === 4 ? 340 : 120), availH = H - 330;
      const k = Math.min(1, availW / Math.max(maxX - minX, 1), availH / Math.max(maxY - minY, 1));
      const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
      const tx = W / 2 - cx * k, ty = H * 0.45 - cy * k;
      if (instant) this.board.setScale(k).setPosition(tx, ty);
      else this.tweens.add({ targets: this.board, scale: k, x: tx, y: ty, duration: 300, ease: "Sine.Out" });
    }

    // ---------------- scoring ----------------
    async roundOver() {
      const o = this.R.over;
      this.busy = true;
      // reveal everyone's tiles
      for (let p = 1; p < this.n; p++) {
        const s = this.seats[p]; s.backs.removeAll(true);
        const v = this.seatPos(p).dir === "v";
        this.R.hands[p].forEach((t, k) => {
          const off = (k - (this.R.hands[p].length - 1) / 2) * (v ? 34 : 40);
          const im = this.add.image(v ? 0 : off, v ? off : 0, this.key, frameOf(t)).setScale(0.24);
          if (v) im.setAngle(90);
          s.backs.add(im);
        });
      }
      await wait(this, 500);
      if (o.winner != null) this.scores[o.winner] += o.points;
      this.starter = o.winner;
      this.refreshScores();
      const youWon = o.winner === 0;
      Kit.sfx(this, youWon ? "roundwin" : "roundlose", { volume: 0.7 });
      if (youWon) Arcade.vibrate([20, 40, 20]);
      const champ = this.scores.findIndex((v) => v >= this.target);
      Arcade.trophies.report("dominoes", { type: "round", won: youWon, how: o.how, points: youWon ? o.points : 0 });
      const lines = this.scores.map((v, p) => [NAMES[p] + (p === o.winner ? " ★" : ""), p !== o.winner && o.totals[p] ? `${v}  (−${o.totals[p]})` : String(v)]);
      if (champ >= 0) return this.matchEnd(champ, lines);
      const title = o.winner == null ? "Blocked – tie!" : o.how === "blocked" ? `${NAMES[o.winner]} ${youWon ? "win" : "wins"} the block` : youWon ? "Domino!" : `${NAMES[o.winner]} dominoes`;
      Kit.results(this, {
        title,
        badge: o.winner != null ? `+${o.points} points` : null,
        lines,
        buttons: [{ label: "Next round", color: "green", icon: "right", sfx: "ui-confirm", onClick: () => this.newRound() }],
      });
    }

    matchEnd(champ, lines) {
      this.matchOver = true;
      const youWon = champ === 0;
      if (youWon) {
        store.set("won", store.get("won", 0) + 1);
        Kit.stopMusic();
        Kit.sfx(this, "matchwin", { volume: 0.8 });
      }
      store.set("played", store.get("played", 0) + 1);
      const rivalsBest = Math.max(...this.scores.filter((_, p) => p !== 0));
      Arcade.trophies.report("dominoes", { type: "match", won: youWon, level: this.cfg.level, opponents: this.n - 1, rivalsBest, wins: store.get("won", 0), fives: !!this.cfg.fives });
      const wins = store.get("won", 0);
      const unlocked = THEMES.find((t) => t.need === wins && youWon);
      if (this.pauseBtn) this.pauseBtn.setVisible(false);
      Kit.results(this, {
        title: youWon ? "You win the match!" : `${NAMES[champ]} wins the match`,
        badge: unlocked ? `New tiles unlocked: ${unlocked.name}!` : null,
        lines,
        buttons: [
          { label: "Rematch", color: "green", icon: "return", sfx: "ui-confirm", onClick: () => { Kit.music(this, "music", 0.35); this.scene.restart(this.cfg); } },
          { label: "Menu", color: "blue", icon: "menuGrid", onClick: () => { Kit.music(this, "music", 0.35); Kit.go(this, "Menu"); } },
        ],
      });
    }
  }

  window.__dom = { TARGET };
  Kit.boot({ id: "dominoes", orientation: "landscape", width: W, height: H, backgroundColor: "#1f6b45", scenes: [Preload, Menu, Table] });
})();
