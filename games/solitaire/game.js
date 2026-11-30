/* Solitaire (Klondike) – Kenney Arcade */
(function () {
  "use strict";
  let W = 720, H = 1280;
  const store = Arcade.store("solitaire");
  const SUITS = ["Hearts", "Diamonds", "Clubs", "Spades"];
  const RANKS = ["", "A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
  const BACKS = ["cardBack_blue2", "cardBack_red2", "cardBack_green2"];
  const isRed = (c) => c.suit < 2;
  const frameOf = (c) => `card${SUITS[c.suit]}${RANKS[c.rank]}.png`;
  const fmtTime = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

  // ------------------------------------------------------------------
  class Preload extends Phaser.Scene {
    constructor() { super("Preload"); }
    preload() {
      Kit.preloadShared(this);
      this.load.atlasXML("cards", "assets/cards.png", "assets/cards.xml");
      this.load.atlasXML("backs", "assets/backs.png", "assets/backs.xml");
      ["slide1", "slide2", "place1", "place2", "shuffle", "fan", "flip", "found", "win", "nope", "music"].forEach((k) => this.load.audio(k, `assets/${k}.mp3`));
    }
    create() {
      // soft felt texture with a vignette
      const tex = this.textures.createCanvas("felt", 512, 512);
      const ctx = tex.getContext();
      const g = ctx.createRadialGradient(256, 200, 40, 256, 256, 420);
      g.addColorStop(0, "#2f8a5b"); g.addColorStop(1, "#14492f");
      ctx.fillStyle = g; ctx.fillRect(0, 0, 512, 512);
      tex.refresh();
      this.scene.start("Title");
    }
  }

  function feltBg(scene) {
    const bg = scene.add.image(0, 0, "felt").setOrigin(0).setDisplaySize(W, H);
    Kit.onResize(scene, (w, h) => bg.setDisplaySize(w, h));
    return bg;
  }

  // ------------------------------------------------------------------
  // ---------- Daily Deal: the same shuffle for everyone, every day ----------
  const dayKey = (d) => { d = d || new Date(); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
  const yesterdayKey = () => { const d = new Date(); d.setDate(d.getDate() - 1); return dayKey(d); };
  function dailyDeal(key) {
    let a = key >>> 0;
    const rnd = () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const d = [...Array(52).keys()];
    for (let i = 51; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; }
    return d;
  }
  const dailyStreak = () => { const last = store.get("dailyWon", 0); return last === dayKey() || last === yesterdayKey() ? store.get("dailyStreak", 0) : 0; };

  class Title extends Phaser.Scene {
    constructor() { super("Title"); }
    create() {
      W = this.scale.width; H = this.scale.height;
      this._leaving = false;
      feltBg(this);
      Kit.music(this, "music", 0.3);
      Kit.fadeIn(this);
      Kit.iconButton(this, 56, 56, "home", { size: 72, color: "grey", sfx: "ui-back", onClick: () => Arcade.home() });
      Kit.anchor(this, Kit.settingToggle(this, 0, 56, "sound", { size: 72, color: "grey" }), 1, -140);
      Kit.anchor(this, Kit.settingToggle(this, 0, 56, "music", { size: 72, color: "grey" }), 1, -56);

      const C = Kit.anchor(this, this.add.container(W / 2, 0), 0.5, 0);
      C.add(Kit.text(this, 0, 190, "SOLITAIRE", 76, "#ffffff").setShadow(0, 7, "#0d3320", 0, false, true));
      C.add(Kit.text(this, 0, 262, "Klondike", 28, "#bfe8cf"));
      // fanned aces
      [0, 2, 1, 3].forEach((s, i) => {
        const c = this.add.image((i - 1.5) * 70, 450, "cards", `card${SUITS[s]}A.png`).setScale(0.95).setAngle((i - 1.5) * 12);
        c.y += Math.abs(i - 1.5) * 14;
        C.add(c);
        Kit.popIn(this, c, 80 * i);
      });

      // Options
      this.draw = store.get("draw", 1);
      this.back = store.get("back", 0);
      C.add(Kit.text(this, 0, 640, "Draw", 24, "#bfe8cf"));
      this.drawBtns = [1, 3].map((n, i) => {
        const b = Kit.button(this, (i - 0.5) * 200, 700, { label: `${n} card${n > 1 ? "s" : ""}`, color: this.draw === n ? "yellow" : "grey", w: 180, h: 72, size: 22, sfx: "ui-select",
          onClick: () => { store.set("draw", n); this.scene.restart(); } });
        C.add(b); return b;
      });
      C.add(Kit.text(this, 0, 790, "Card back", 24, "#bfe8cf"));
      BACKS.forEach((k, i) => {
        const b = this.add.image((i - 1) * 110, 880, "backs", k + ".png").setScale(0.5);
        if (i === this.back) {
          const ring = this.add.graphics();
          ring.lineStyle(6, 0xffcf4a).strokeRoundedRect((i - 1) * 110 - 40, 880 - 52, 80, 104, 10);
          C.add(ring);
        }
        C.add(b);
        Kit.tappable(this, b, b, () => { store.set("back", i); this.scene.restart(); }, "ui-select");
      });

      const save = store.get("save", null);
      const bottom = this.add.container(0, 0);
      Kit.anchor(this, bottom, 0.5, 0, 1, 0);
      const doneToday = store.get("dailyWon", 0) === dayKey();
      const dailyOpts = { label: doneToday ? "Daily done" : "Daily Deal", color: "yellow", icon: doneToday ? "checkmark" : "star", sfx: "ui-confirm",
        onClick: () => Kit.go(this, "Table", { daily: dayKey() }) };
      if (save) {
        bottom.add(Kit.button(this, 0, -300, { label: save.daily ? "Continue daily" : "Continue", color: "green", icon: "right", w: 380, h: 96, size: 32, sfx: "ui-confirm", onClick: () => Kit.go(this, "Table", { resume: true }) }));
        bottom.add(Kit.button(this, -105, -192, { label: "New game", color: "blue", icon: "plus", w: 200, h: 80, size: 20, onClick: () => Kit.go(this, "Table", {}) }));
        bottom.add(Kit.button(this, 105, -192, Object.assign(dailyOpts, { w: 200, h: 80, size: 20 })));
      } else {
        bottom.add(Kit.button(this, 0, -300, { label: "Deal", color: "green", icon: "right", w: 380, h: 100, size: 38, sfx: "ui-confirm", onClick: () => Kit.go(this, "Table", {}) }));
        bottom.add(Kit.button(this, 0, -192, Object.assign(dailyOpts, { w: 380, h: 80, size: 26 })));
      }
      const won = store.get("won", 0), played = store.get("played", 0), bestT = store.get("bestTime", null);
      const streak = dailyStreak();
      bottom.add(Kit.text(this, 0, -100, played ? `Won ${won} of ${played} (${Math.round((won / played) * 100)}%)${bestT ? "  ·  Best " + fmtTime(bestT) : ""}` : "Tap a card to auto-move · drag to place", 22, "#bfe8cf"));
      if (streak) bottom.add(Kit.text(this, 0, -66, `Daily streak: ${streak} day${streak > 1 ? "s" : ""}`, 20, "#ffcf4a"));
    }
  }

  // ------------------------------------------------------------------
  class Table extends Phaser.Scene {
    constructor() { super("Table"); }
    init(data) { this.resume = !!data.resume; this.replay = data.replay || null; this.daily = data.daily || null; }

    create() {
      W = this.scale.width; H = this.scale.height;
      this._leaving = false;
      this.drawN = store.get("draw", 1);
      this.backKey = BACKS[store.get("back", 0)] + ".png";
      feltBg(this);
      this.history = [];
      this.won = false; this.dragging = null; this.busyUntil = 0;

      const save = this.resume ? store.get("save", null) : null;
      if (save) {
        this.drawN = save.draw;
        this.deal = save.deal; this.daily = save.daily || null;
        this.score = save.score; this.moves = save.moves; this.elapsed = save.time; this.started = save.moves > 0;
        this.st = this.unpack(save.state);
      } else {
        if (this.daily) { this.drawN = 1; this.replay = dailyDeal(this.daily); }
        this.deal = this.replay || Phaser.Utils.Array.Shuffle([...Array(52).keys()]);
        this.score = 0; this.moves = 0; this.elapsed = 0; this.started = false;
        this.st = this.freshDeal(this.deal);
        store.set("played", store.get("played", 0) + 1);
      }

      // slots (empty pile markers)
      this.slots = this.add.graphics();
      this.stockHit = this.add.zone(0, 0, 10, 10).setInteractive({ useHandCursor: true });
      this.stockHit.on("pointerup", () => this.tapStock());
      this.recycleIcon = this.add.image(0, 0, "icon-return").setAlpha(0.6);
      this.foundIcons = SUITS.map(() => this.add.text(0, 0, "A", Kit.style(40, "#ffffff")).setOrigin(0.5).setAlpha(0.22));

      // card sprites
      this.spr = [];
      for (let id = 0; id < 52; id++) {
        const s = this.add.image(W / 2, -200, "backs", this.backKey).setInteractive({ useHandCursor: true, draggable: false });
        s.cardId = id;
        this.spr[id] = s;
      }
      this.input.on("gameobjectdown", (p, obj) => this.onDown(p, obj));
      this.input.on("pointermove", (p) => this.onMove(p));
      this.input.on("pointerup", (p) => this.onUp(p));
      this.input.on("pointerupoutside", (p) => this.onUp(p));

      this.buildHud();
      this.layout();
      Kit.onResize(this, (w, h) => { W = w; H = h; this.layout(); this.render(false); });
      this.render(false, !save);
      if (!save) this.dealAnimation();
      Kit.music(this, "music", 0.3);
      Kit.fadeIn(this);
    }

    // ---------- model ----------
    freshDeal(order) {
      const cards = order.map((id) => ({ id, suit: Math.floor(id / 13), rank: (id % 13) + 1, up: false }));
      const st = { stock: [], waste: [], found: [[], [], [], []], tab: [[], [], [], [], [], [], []] };
      let k = 0;
      for (let i = 0; i < 7; i++) for (let j = i; j < 7; j++) { const c = cards[k++]; c.up = i === j; st.tab[j].push(c); }
      st.stock = cards.slice(k).reverse();
      return st;
    }
    pack() {
      const p = (arr) => arr.map((c) => (c.up ? c.id + 100 : c.id));
      return { stock: p(this.st.stock), waste: p(this.st.waste), found: this.st.found.map(p), tab: this.st.tab.map(p) };
    }
    unpack(s) {
      const u = (arr) => arr.map((v) => { const id = v % 100; return { id, suit: Math.floor(id / 13), rank: (id % 13) + 1, up: v >= 100 }; });
      return { stock: u(s.stock), waste: u(s.waste), found: s.found.map(u), tab: s.tab.map(u) };
    }
    cardById(id) {
      const all = [this.st.stock, this.st.waste, ...this.st.found, ...this.st.tab];
      for (const p of all) for (const c of p) if (c.id === id) return c;
      return null;
    }
    locate(id) {
      const st = this.st;
      const check = (arr, type, i) => { const k = arr.findIndex((c) => c.id === id); return k >= 0 ? { type, i, k, pile: arr } : null; };
      return check(st.stock, "stock", 0) || check(st.waste, "waste", 0) ||
        st.found.map((f, i) => check(f, "found", i)).find(Boolean) || st.tab.map((t, i) => check(t, "tab", i)).find(Boolean);
    }
    snapshot() { this.history.push({ s: this.pack(), score: this.score, moves: this.moves }); if (this.history.length > 300) this.history.shift(); }
    save() {
      if (this.won) { store.set("save", null); return; }
      store.set("save", { draw: this.drawN, deal: this.deal, daily: this.daily, state: this.pack(), score: this.score, moves: this.moves, time: Math.floor(this.elapsed) });
    }

    canFound(card, fi) {
      const f = this.st.found[fi];
      return f.length === 0 ? card.rank === 1 : f[f.length - 1].suit === card.suit && f[f.length - 1].rank === card.rank - 1;
    }
    canTab(card, ti) {
      const t = this.st.tab[ti];
      if (!t.length) return card.rank === 13;
      const top = t[t.length - 1];
      return top.up && isRed(top) !== isRed(card) && top.rank === card.rank + 1;
    }

    // ---------- layout ----------
    layout() {
      const gap = Math.max(8, Math.round(W * 0.012));
      this.cw = Math.min(Math.floor((W - gap * 8) / 7), 130);
      this.cs = this.cw / 140;
      this.ch = 190 * this.cs;
      const left = (W - (this.cw * 7 + gap * 6)) / 2;
      this.colX = (i) => left + this.cw / 2 + i * (this.cw + gap);
      this.rowY = 150 + this.ch / 2;
      this.tabY = this.rowY + this.ch / 2 + 26 + this.ch / 2;
      this.tabBottom = H - 150;
      // hud
      this.hudScore.setPosition(W / 2, 40); this.hudInfo.setPosition(W / 2, 84);
      this.toolbar.setPosition(W / 2, H - 70);
      // slots
      const g = this.slots.clear();
      const slot = (x, y) => { g.fillStyle(0x000000, 0.16).fillRoundedRect(x - this.cw / 2, y - this.ch / 2, this.cw, this.ch, 10 * this.cs + 4); g.lineStyle(3, 0xffffff, 0.22).strokeRoundedRect(x - this.cw / 2, y - this.ch / 2, this.cw, this.ch, 10 * this.cs + 4); };
      slot(this.colX(0), this.rowY);
      for (let i = 0; i < 4; i++) { slot(this.colX(3 + i), this.rowY); this.foundIcons[i].setPosition(this.colX(3 + i), this.rowY).setFontSize(Math.round(40 * this.cs / 0.68)); }
      for (let i = 0; i < 7; i++) slot(this.colX(i), this.tabY);
      this.stockHit.setPosition(this.colX(0), this.rowY).setSize(this.cw, this.ch);
      this.stockHit.input.hitArea.setTo(0, 0, this.cw, this.ch);
      this.recycleIcon.setPosition(this.colX(0), this.rowY).setDisplaySize(this.cw * 0.45, this.cw * 0.45);
      for (const s of this.spr) s.setScale(this.cs);
    }

    pos(loc) {
      const { type, i, k, pile } = loc;
      if (type === "stock") return [this.colX(0), this.rowY];
      if (type === "found") return [this.colX(3 + i), this.rowY];
      if (type === "waste") {
        const n = pile.length, show = this.drawN === 3 ? Math.min(3, n) : 1;
        const firstShown = n - show;
        const off = k >= firstShown ? k - firstShown : 0;
        return [this.colX(1) + off * this.cw * 0.32, this.rowY];
      }
      // tableau with compression
      const down = pile.filter((c) => !c.up).length, up = pile.length - down;
      let fd = this.ch * 0.14, fu = this.ch * 0.3;
      const avail = this.tabBottom - this.tabY - this.ch / 2 - 10;
      if (down * fd + Math.max(0, up - 1) * fu > avail) fu = Math.max(this.ch * 0.16, (avail - down * fd) / Math.max(1, up - 1));
      let y = this.tabY;
      for (let j = 0; j < k; j++) y += pile[j].up ? fu : fd;
      return [this.colX(i), y];
    }

    render(animate, hidden) {
      const st = this.st;
      const piles = [["stock", 0, st.stock], ["waste", 0, st.waste], ...st.found.map((f, i) => ["found", i, f]), ...st.tab.map((t, i) => ["tab", i, t])];
      const base = { stock: 0, waste: 100, found: 200, tab: 300 };
      for (const [type, i, pile] of piles) {
        pile.forEach((c, k) => {
          const s = this.spr[c.id];
          const [x, y] = this.pos({ type, i, k, pile });
          s.setDepth(base[type] + i * 30 + k);
          const face = c.up ? ["cards", frameOf(c)] : ["backs", this.backKey];
          if (s.texture.key !== face[0] || s.frame.name !== face[1]) s.setTexture(face[0], face[1]);
          s.clearTint();
          if (hidden) return;
          this.tweens.killTweensOf(s);
          if (animate && (Math.abs(s.x - x) > 1 || Math.abs(s.y - y) > 1)) this.tweens.add({ targets: s, x, y, duration: 180, ease: "Cubic.Out" });
          else s.setPosition(x, y);
        });
      }
      this.recycleIcon.setVisible(st.stock.length === 0 && st.waste.length > 0);
      st.found.forEach((f, i) => this.foundIcons[i].setVisible(f.length === 0));
      this.refreshHud();
    }

    dealAnimation() {
      Kit.sfx(this, "shuffle", { volume: 0.7 });
      const st = this.st;
      let n = 0;
      st.stock.forEach((c, k) => { const s = this.spr[c.id]; const [x, y] = this.pos({ type: "stock", i: 0, k, pile: st.stock }); s.setPosition(x, y); });
      this.busyUntil = this.time.now + 1300;
      for (let row = 0; row < 7; row++) for (let col = row; col < 7; col++) {
        const pile = st.tab[col], c = pile[row], s = this.spr[c.id];
        const [x, y] = this.pos({ type: "tab", i: col, k: row, pile });
        s.setPosition(this.colX(0), this.rowY);
        const wasUp = c.up;
        if (wasUp) s.setTexture("backs", this.backKey);
        this.tweens.add({ targets: s, x, y, delay: n * 38, duration: 260, ease: "Cubic.Out",
          onStart: () => { if (n % 3 === 0) Kit.sfx(this, "slide1", { volume: 0.3 }); },
          onComplete: () => { if (wasUp) this.flipAnim(c); } });
        n++;
      }
    }

    flipAnim(c) {
      const s = this.spr[c.id];
      const sx = this.cs;
      this.tweens.add({ targets: s, scaleX: 0, duration: 90, ease: "Sine.In", onComplete: () => {
        s.setTexture(c.up ? "cards" : "backs", c.up ? frameOf(c) : this.backKey);
        this.tweens.add({ targets: s, scaleX: sx, duration: 90, ease: "Sine.Out" });
      } });
    }

    // ---------- HUD ----------
    buildHud() {
      Kit.iconButton(this, 56, 56, "menuGrid", { size: 72, color: "grey", sfx: "ui-back", onClick: () => { this.save(); Kit.go(this, "Title"); } }).setDepth(2000);
      Kit.pauseControls(this, [1, -56], 56, { restart: () => this.scene.restart({ replay: this.deal }) });
      this.hudScore = Kit.text(this, W / 2, 40, "", 34, "#ffffff").setDepth(2000);
      this.hudInfo = Kit.text(this, W / 2, 84, "", 22, "#bfe8cf").setDepth(2000);
      const tb = this.toolbar = this.add.container(W / 2, H - 70).setDepth(2000);
      const bw = 150;
      tb.add(Kit.button(this, -1.5 * (bw + 14), 0, { label: "New", icon: "plus", color: "blue", w: bw, h: 80, size: 22, onClick: () => this.newGame() }));
      tb.add(Kit.button(this, -0.5 * (bw + 14), 0, { label: "Undo", icon: "return", color: "grey", w: bw, h: 80, size: 22, sfx: false, onClick: () => this.undo() }));
      tb.add(Kit.button(this, 0.5 * (bw + 14), 0, { label: "Hint", icon: "question", color: "yellow", w: bw, h: 80, size: 22, onClick: () => this.hint() }));
      this.autoBtn = Kit.button(this, 1.5 * (bw + 14), 0, { label: "Auto", icon: "fastForward", color: "green", w: bw, h: 80, size: 22, onClick: () => this.autoFinish() });
      this.autoBtn.setEnabled(false);
      tb.add(this.autoBtn);
      this.time.addEvent({ delay: 1000, loop: true, callback: () => { if (this.started && !this.won) { this.elapsed += 1; this.refreshHud(); } } });
    }
    refreshHud() {
      this.hudScore.setText(`Score ${this.score}`);
      this.hudInfo.setText(`${fmtTime(this.elapsed)}   ·   Moves ${this.moves}   ·   Draw ${this.drawN}`);
      const canAuto = !this.won && this.st.stock.length === 0 && this.st.waste.length === 0 && this.st.tab.every((t) => t.every((c) => c.up));
      this.autoBtn.setEnabled(canAuto);
      if (canAuto && !this.autoPulse) this.autoPulse = this.tweens.add({ targets: this.autoBtn, scale: 1.08, yoyo: true, repeat: -1, duration: 420 });
      if (!canAuto && this.autoPulse) { this.autoPulse.stop(); this.autoPulse = null; this.autoBtn.setScale(1); }
    }

    // ---------- actions ----------
    touch() { if (!this.started) this.started = true; }
    addScore(n) { this.score = Math.max(0, this.score + n); }

    tapStock() {
      // a tap is seen by both the top stock card (down) and the empty-stock zone (up): only act once
      if (this.won || this.time.now < this.busyUntil || this.time.now - (this.lastStockTap || 0) < 300) return;
      this.lastStockTap = this.time.now;
      const st = this.st;
      if (!st.stock.length && !st.waste.length) return;
      this.touch();
      this.snapshot();
      if (st.stock.length) {
        const n = Math.min(this.drawN, st.stock.length);
        for (let i = 0; i < n; i++) { const c = st.stock.pop(); c.up = true; st.waste.push(c); }
        Kit.sfx(this, "fan", { volume: 0.6 });
      } else {
        st.stock = st.waste.reverse().map((c) => ((c.up = false), c));
        st.waste = [];
        if (this.drawN === 1) this.addScore(-100);
        Kit.sfx(this, "shuffle", { volume: 0.5 });
      }
      this.moves++;
      this.render(true);
      this.save();
    }

    onDown(p, obj) {
      if (this.won || obj.cardId === undefined || this.time.now < this.busyUntil) return;
      const loc = this.locate(obj.cardId);
      if (!loc) return;
      if (loc.type === "stock") { this.tapStock(); return; }
      const card = loc.pile[loc.k];
      if (!card.up) return;
      if ((loc.type === "waste" || loc.type === "found") && loc.k !== loc.pile.length - 1) return;
      const run = loc.pile.slice(loc.k);
      this.dragging = { loc, run, sx: p.x, sy: p.y, t0: this.time.now, moved: false, offs: run.map((c) => [this.spr[c.id].x - p.x, this.spr[c.id].y - p.y]) };
    }

    onMove(p) {
      const d = this.dragging;
      if (!d || !p.isDown) return;
      // a finger always wobbles a little: only treat it as a drag once it travels a real distance
      if (!d.moved && Math.hypot(p.x - d.sx, p.y - d.sy) < 26) return;
      if (!d.moved) { d.moved = true; Kit.sfx(this, "slide2", { volume: 0.4 }); }
      d.run.forEach((c, i) => {
        const s = this.spr[c.id];
        this.tweens.killTweensOf(s);
        s.setPosition(p.x + d.offs[i][0], p.y + d.offs[i][1]).setDepth(5000 + i);
      });
    }

    onUp(p) {
      const d = this.dragging;
      if (!d) return;
      this.dragging = null;
      if (!d.moved) { this.autoMove(d.loc); return; }
      const lead = this.spr[d.run[0].id];
      // best overlapping valid target
      let best = null, bestA = 0;
      const area = (x, y, h) => {
        const ox = Math.max(0, this.cw - Math.abs(lead.x - x));
        const oy = Math.max(0, h - Math.abs(lead.y - y));
        return ox * oy;
      };
      if (d.run.length === 1) for (let f = 0; f < 4; f++) {
        if (d.loc.type === "found" && d.loc.i === f) continue;
        const a = area(this.colX(3 + f), this.rowY, this.ch);
        if (a > bestA && this.canFound(d.run[0], f)) { best = { type: "found", i: f }; bestA = a; }
      }
      for (let t = 0; t < 7; t++) {
        if (d.loc.type === "tab" && d.loc.i === t) continue;
        const pile = this.st.tab[t];
        const [x, y] = pile.length ? this.pos({ type: "tab", i: t, k: pile.length - 1, pile }) : [this.colX(t), this.tabY];
        const a = area(x, y, this.ch * 1.2);
        if (a > bestA && this.canTab(d.run[0], t)) { best = { type: "tab", i: t }; bestA = a; }
      }
      if (best) this.doMove(d.loc, best);
      else if (Math.hypot(p.x - d.sx, p.y - d.sy) < 60 && this.time.now - d.t0 < 450) { this.render(false); this.autoMove(d.loc); } // a quick, sloppy tap
      else { Kit.sfx(this, "slide1", { volume: 0.3 }); this.render(true); }
    }

    autoMove(loc) {
      const pile = loc.pile, card = pile[loc.k], single = loc.k === pile.length - 1;
      if (single && loc.type !== "found") for (let f = 0; f < 4; f++) if (this.canFound(card, f)) return this.doMove(loc, { type: "found", i: f });
      const targets = [];
      for (let t = 0; t < 7; t++) {
        if (loc.type === "tab" && loc.i === t) continue;
        if (this.canTab(card, t)) targets.push(t);
      }
      // prefer building on cards, then empty columns (but don't shuffle a king between empty columns)
      targets.sort((a, b) => (this.st.tab[a].length ? 0 : 1) - (this.st.tab[b].length ? 0 : 1));
      const t = targets.find((ti) => !(this.st.tab[ti].length === 0 && loc.type === "tab" && loc.k === 0));
      if (t !== undefined) return this.doMove(loc, { type: "tab", i: t });
      // nothing: little shake
      Kit.sfx(this, "nope", { volume: 0.4 });
      pile.slice(loc.k).forEach((c) => { const s = this.spr[c.id]; this.tweens.add({ targets: s, x: s.x + 8, duration: 50, yoyo: true, repeat: 2 }); });
    }

    doMove(from, to) {
      this.touch();
      this.snapshot();
      const run = from.pile.splice(from.k);
      const dest = to.type === "found" ? this.st.found[to.i] : this.st.tab[to.i];
      dest.push(...run);
      if (to.type === "found") { this.addScore(from.type === "found" ? 0 : 10); Kit.sfx(this, "found", { volume: 0.5, rate: 0.9 + this.st.found[to.i].length * 0.03 }); }
      else { if (from.type === "waste") this.addScore(5); if (from.type === "found") this.addScore(-15); Kit.sfx(this, Math.random() < 0.5 ? "place1" : "place2", { volume: 0.6 }); }
      let flipped = null;
      if (from.type === "tab" && from.pile.length && !from.pile[from.pile.length - 1].up) {
        flipped = from.pile[from.pile.length - 1];
        flipped.up = true; this.addScore(5);
      }
      this.moves++;
      this.render(true);
      if (flipped) { this.spr[flipped.id].setTexture("backs", this.backKey); this.time.delayedCall(120, () => { this.flipAnim(flipped); Kit.sfx(this, "flip", { volume: 0.4 }); }); }
      if (to.type === "found") {
        const s = this.spr[run[0].id];
        this.time.delayedCall(180, () => this.tweens.add({ targets: s, scale: { from: this.cs * 1.12, to: this.cs }, duration: 180 }));
      }
      Arcade.vibrate(6);
      this.save();
      if (this.st.found.every((f) => f.length === 13)) this.win();
    }

    undo() {
      if (this.won || !this.history.length || this.time.now < this.busyUntil) { if (!this.history.length) Kit.sfx(this, "nope", { volume: 0.3 }); return; }
      const h = this.history.pop();
      this.st = this.unpack(h.s); this.score = h.score; this.moves = h.moves;
      Kit.sfx(this, "slide2", { volume: 0.4 });
      this.render(true);
      this.save();
    }

    newGame() {
      store.set("save", null);
      Kit.go(this, "Table", {});
    }

    findMoves() {
      const st = this.st, moves = [];
      const tops = [];
      st.tab.forEach((t, i) => { if (t.length) tops.push({ type: "tab", i, k: t.length - 1, pile: t }); });
      if (st.waste.length) tops.push({ type: "waste", i: 0, k: st.waste.length - 1, pile: st.waste });
      for (const loc of tops) for (let f = 0; f < 4; f++) if (this.canFound(loc.pile[loc.k], f)) { moves.push({ from: loc, to: { type: "found", i: f }, w: 3 }); break; }
      if (st.waste.length) { const loc = tops[tops.length - 1]; for (let t = 0; t < 7; t++) if (this.canTab(loc.pile[loc.k], t)) moves.push({ from: loc, to: { type: "tab", i: t }, w: 2 }); }
      st.tab.forEach((pile, i) => {
        const k = pile.findIndex((c) => c.up);
        if (k < 0) return;
        for (let t = 0; t < 7; t++) {
          if (t === i || !this.canTab(pile[k], t)) continue;
          if (k === 0 && !st.tab[t].length) continue; // pointless king shuffle
          moves.push({ from: { type: "tab", i, k, pile }, to: { type: "tab", i: t }, w: k > 0 ? 2.5 : 1 });
        }
      });
      return moves.sort((a, b) => b.w - a.w);
    }

    hint() {
      if (this.won) return;
      const m = this.findMoves()[0];
      const pulse = (sprs) => sprs.forEach((s) => { s.setTint(0xfff3a0); this.tweens.add({ targets: s, y: s.y - 14, yoyo: true, duration: 180, repeat: 1, onComplete: () => s.clearTint() }); });
      if (m) pulse(m.from.pile.slice(m.from.k).map((c) => this.spr[c.id]));
      else if (this.st.stock.length || this.st.waste.length) {
        const top = this.st.stock.length ? this.spr[this.st.stock[this.st.stock.length - 1].id] : this.recycleIcon;
        this.tweens.add({ targets: top, scale: (top.scale || 1) * 1.1, yoyo: true, duration: 180, repeat: 1 });
        Kit.floatText(this, this.colX(0), this.rowY - this.ch / 2 - 10, "Draw", "#ffffff", 22);
      } else Kit.floatText(this, W / 2, H / 2, "No moves left", "#ffcf4a", 34);
    }

    autoFinish() {
      if (this.won) return;
      const stepOnce = () => {
        if (this.won) return;
        for (let i = 0; i < 7; i++) {
          const t = this.st.tab[i]; if (!t.length) continue;
          const c = t[t.length - 1];
          for (let f = 0; f < 4; f++) if (this.canFound(c, f)) { this.doMove({ type: "tab", i, k: t.length - 1, pile: t }, { type: "found", i: f }); this.time.delayedCall(90, stepOnce); return; }
        }
      };
      this.busyUntil = this.time.now + 10000;
      stepOnce();
    }

    win() {
      this.won = true;
      this.busyUntil = Infinity;
      store.set("save", null);
      const bonus = this.elapsed > 30 ? Math.round(70000 / this.elapsed) : 2000;
      this.addScore(bonus);
      store.set("won", store.get("won", 0) + 1);
      const fastest = store.best("bestTime", Math.floor(this.elapsed), true);
      const bestScore = store.best("best", this.score);
      let streak = 0;
      if (this.daily && store.get("dailyWon", 0) !== this.daily && this.daily === dayKey()) {
        streak = store.get("dailyWon", 0) === yesterdayKey() ? store.get("dailyStreak", 0) + 1 : 1;
        store.set("dailyWon", this.daily); store.set("dailyStreak", streak);
      }
      Arcade.trophies.report("solitaire", { type: "win", draw: this.drawN, time: Math.floor(this.elapsed), score: this.score, daily: !!this.daily, streak });
      Kit.sfx(this, "win", { volume: 0.8 });
      Arcade.vibrate([30, 50, 30]);
      this.refreshHud();
      // the classic bouncing-card finale
      let n = 0;
      for (let r = 13; r >= 1; r--) for (let f = 0; f < 4; f++) {
        const c = this.st.found[f][r - 1]; if (!c) continue;
        const s = this.spr[c.id];
        const delay = n++ * 70;
        this.time.delayedCall(delay, () => {
          s.setDepth(3000 + n);
          let vx = Phaser.Math.Between(-320, 320) || 150, vy = Phaser.Math.Between(-500, -150), x = s.x, y = s.y;
          const floor = H - this.ch / 2 - 10;
          const ev = this.time.addEvent({ delay: 16, loop: true, callback: () => {
            vy += 1400 * 0.016; x += vx * 0.016; y += vy * 0.016;
            if (y > floor) { y = floor; vy *= -0.7; }
            s.setPosition(x, y);
            if (x < -this.cw || x > W + this.cw) { ev.remove(); s.setVisible(false); }
          } });
        });
      }
      this.time.delayedCall(Math.min(n * 70 + 900, 4200), () => {
        Kit.results(this, {
          title: this.daily ? "Daily Deal won!" : "You Win!",
          badge: streak > 1 ? `${streak}-day streak!` : fastest ? "Fastest time!" : bestScore ? "New best score!" : null,
          lines: [["Time", fmtTime(this.elapsed)], ["Moves", this.moves], ["Score", this.score], ["Games won", store.get("won", 0)]],
          buttons: [
            { label: "New deal", color: "green", icon: "right", sfx: "ui-confirm", onClick: () => Kit.go(this, "Table", {}) },
            { label: "Menu", color: "blue", icon: "menuGrid", onClick: () => Kit.go(this, "Title") },
          ],
        });
      });
    }
  }

  Kit.boot({ id: "solitaire", orientation: "portrait", width: W, height: H, backgroundColor: "#1f6b45", scenes: [Preload, Title, Table] });
})();
