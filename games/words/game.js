/* Word Crate – find every word hidden in a crate of letters (Kenney Letter Tiles Redux). Portrait. */
(function () {
  "use strict";
  let W = 720, H = 1280;
  const store = Arcade.store("words");
  const HINT_COST = 3;
  let LEVELS = [], DAILY = [];
  const dayKey = (d) => { d = d || new Date(); return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); };
  const yesterdayKey = () => { const d = new Date(); d.setDate(d.getDate() - 1); return dayKey(d); };
  const dailyIndex = () => { const d = new Date(); return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5) % Math.max(1, DAILY.length); };
  const dailyStreak = () => { const last = store.get("dailyDone", 0); return last === dayKey() || last === yesterdayKey() ? store.get("dailyStreak", 0) : 0; };

  // ------------------------------------------------------------------
  class Preload extends Phaser.Scene {
    constructor() { super("Preload"); }
    preload() {
      Kit.preloadShared(this);
      this.load.atlas("lt", "assets/tiles.png", "assets/tiles.json");
      this.load.json("levels", "levels.json");
      this.load.json("daily", "daily.json");
      ["pick", "unpick", "word", "bonus", "wrong", "already", "shuffle", "hint", "complete", "music"].forEach((k) => this.load.audio(k, `assets/${k}.mp3`));
    }
    create() { LEVELS = this.cache.json.get("levels"); DAILY = this.cache.json.get("daily") || []; this.scene.start("Title"); }
  }

  function backdrop(scene) {
    const g = scene.add.graphics().setDepth(-100);
    const paint = () => {
      const w = scene.scale.width, h = scene.scale.height;
      g.clear().fillGradientStyle(0x2f6f8f, 0x2f6f8f, 0x1d3f5c, 0x1d3f5c, 1).fillRect(0, 0, w, h);
      g.fillStyle(0xffffff, 0.035);
      for (let i = 0; i < 14; i++) g.fillRoundedRect((i * 211) % w - 30, (i * 347) % h, 120, 120, 18);
    };
    paint(); Kit.onResize(scene, paint);
  }

  // ------------------------------------------------------------------
  class Title extends Phaser.Scene {
    constructor() { super("Title"); }
    create() {
      W = this.scale.width; H = this.scale.height;
      backdrop(this);
      const C = this.add.container(0, 0); Kit.anchor(this, C, 0.5, 0);
      "WORD".split("").forEach((ch, i) => { const t = this.add.image((i - 1.5) * 118, 230, "lt", "w" + ch).setScale(0.9).setAngle((i - 1.5) * 4); C.add(t); Kit.popIn(this, t, i * 70); });
      "CRATE".split("").forEach((ch, i) => { const t = this.add.image((i - 2) * 112, 360, "lt", "g" + ch).setScale(0.84).setAngle((2 - i) * 3); C.add(t); Kit.popIn(this, t, 300 + i * 70); });
      const level = store.get("level", 0), done = level >= LEVELS.length;
      C.add(Kit.text(this, 0, 470, done ? "Every crate cracked!" : `Level ${level + 1} of ${LEVELS.length}`, 30, "#ffffff"));
      const play = Kit.button(this, 0, 0, { label: done ? "Play again" : level ? "Continue" : "Play", color: "green", icon: "right", w: 360, h: 100, size: 38, sfx: "ui-confirm",
        onClick: () => { if (done) store.set("level", 0); Kit.go(this, "Play", { index: Math.min(store.get("level", 0), LEVELS.length - 1) }); } });
      Kit.anchor(this, play, 0.5, 0, 0.5, 120);
      const pick = Kit.button(this, 0, 0, { label: "Levels", color: "blue", icon: "menuGrid", w: 300, h: 84, size: 30, onClick: () => Kit.go(this, "Levels", { page: Math.floor(Math.min(level, LEVELS.length - 1) / 30) }) });
      Kit.anchor(this, pick, 0.5, 0, 0.5, 240);
      const doneToday = store.get("dailyDone", 0) === dayKey(), streak = dailyStreak();
      const daily = Kit.button(this, 0, 0, { label: doneToday ? "Daily done" : "Daily Crate", color: "yellow", icon: doneToday ? "checkmark" : "star", w: 300, h: 84, size: 28, sfx: "ui-confirm",
        onClick: () => Kit.go(this, "Play", { daily: dayKey() }) });
      Kit.anchor(this, daily, 0.5, 0, 0.5, 350);
      if (streak) Kit.anchor(this, Kit.text(this, 0, 0, `Daily streak: ${streak} day${streak > 1 ? "s" : ""}`, 22, "#ffcf4a"), 0.5, 0, 0.5, 418);
      const coins = Kit.text(this, 0, 0, `Coins ${store.get("coins", 10)}  ·  Bonus words ${store.get("bonusTotal", 0)}`, 24, "#cfe6f5");
      Kit.anchor(this, coins, 0.5, 0, 1, -60);
      Kit.iconButton(this, 56, 56, "home", { size: 72, color: "grey", sfx: "ui-back", onClick: () => Arcade.home() });
      Kit.anchor(this, Kit.settingToggle(this, 0, 56, "sound", { size: 72, color: "grey" }), 1, -140);
      Kit.anchor(this, Kit.settingToggle(this, 0, 56, "music", { size: 72, color: "grey" }), 1, -56);
      Kit.music(this, "music", 0.3);
      Kit.fadeIn(this);
    }
  }

  // ------------------------------------------------------------------
  class Levels extends Phaser.Scene {
    constructor() { super("Levels"); }
    init(d) { this.page = d.page || 0; }
    create() {
      W = this.scale.width; H = this.scale.height;
      backdrop(this);
      const reached = store.get("level", 0), per = 30, pages = Math.ceil(LEVELS.length / per);
      const head = Kit.text(this, 0, 0, `Levels ${this.page * per + 1}–${Math.min(LEVELS.length, (this.page + 1) * per)}`, 36, "#ffffff");
      Kit.anchor(this, head, 0.5, 0, 0, 150);
      const grid = this.add.container(0, 0); Kit.anchor(this, grid, 0.5, 0, 0, 230);
      for (let k = 0; k < per; k++) {
        const i = this.page * per + k; if (i >= LEVELS.length) break;
        const x = ((k % 5) - 2) * 128, y = Math.floor(k / 5) * 128 + 60;
        const open = i <= reached;
        const tile = this.add.image(x, y, "lt", i < reached ? "g_" : open ? "w_" : "d_").setScale(0.92);
        const c = this.add.container(0, 0, [tile, Kit.text(this, x, y - 4, String(i + 1), 34, open ? "#ffffff" : "#6b7383").setStroke("#00000055", 4)]);
        grid.add(c);
        if (open) Kit.tappable(this, tile, tile, () => Kit.go(this, "Play", { index: i }), "ui-confirm");
      }
      const fit = () => grid.setScale(Math.min(1, (this.scale.height - 330) / (6 * 128 + 40), (this.scale.width - 20) / 660));
      fit(); Kit.onResize(this, fit);
      if (this.page > 0) Kit.anchor(this, Kit.iconButton(this, 0, 0, "left", { size: 80, color: "blue", sfx: "ui-select", onClick: () => this.scene.restart({ page: this.page - 1 }) }), 0, 90, 1, -80);
      if (this.page < pages - 1) Kit.anchor(this, Kit.iconButton(this, 0, 0, "right", { size: 80, color: "blue", sfx: "ui-select", onClick: () => this.scene.restart({ page: this.page + 1 }) }), 1, -90, 1, -80);
      Kit.iconButton(this, 56, 56, "return", { size: 72, color: "grey", sfx: "ui-back", onClick: () => Kit.go(this, "Title") });
      Kit.fadeIn(this);
    }
  }

  // ------------------------------------------------------------------
  class Play extends Phaser.Scene {
    constructor() { super("Play"); }
    init(d) { this.index = d.index || 0; this.daily = d.daily || null; this.done = false; }

    create() {
      W = this.scale.width; H = this.scale.height;
      backdrop(this);
      this.L = this.daily ? DAILY[dailyIndex()] : LEVELS[this.index];
      const saved = store.get(this.daily ? "dailyProgress" : "progress", null);
      const resume = saved && (this.daily ? saved.key === this.daily : saved.index === this.index);
      this.found = new Set(resume ? saved.found : []);
      this.revealed = resume ? saved.revealed || {} : {};      // word -> number of letters shown by hints
      this.bonusFound = new Set(resume ? saved.bonus || [] : []);
      this.hintsUsed = resume ? saved.hints || 0 : 0;
      this.coins = store.get("coins", 10);
      this.letters = this.L.letters.toUpperCase().split("");
      Phaser.Utils.Array.Shuffle(this.letters);
      this.picked = [];          // indices into this.letters
      this.busy = false;
      this.buildTop();
      this.buildBoard();
      this.buildRack();
      Kit.onResize(this, () => this.scene.restart({ index: this.index, daily: this.daily }));
      Kit.music(this, "music", 0.3);
      Kit.fadeIn(this);
      if (this.found.size === this.L.answers.length) this.time.delayedCall(300, () => this.complete());
    }

    save() {
      store.set(this.daily ? "dailyProgress" : "progress", { key: this.daily, index: this.index, found: [...this.found], revealed: this.revealed, bonus: [...this.bonusFound], hints: this.hintsUsed });
    }

    buildTop() {
      Kit.iconButton(this, 56, 52, "menuGrid", { size: 72, color: "grey", sfx: "ui-back", onClick: () => (this.daily ? Kit.go(this, "Title") : Kit.go(this, "Levels", { page: Math.floor(this.index / 30) })) });
      const lv = Kit.text(this, 0, 0, this.daily ? "Daily Crate" : `Level ${this.index + 1}`, 34, this.daily ? "#ffcf4a" : "#ffffff");
      Kit.anchor(this, lv, 0.5, 0, 0, 52);
      this.coinIcon = this.add.image(0, 0, "lt", "coin").setScale(0.42);
      Kit.anchor(this, this.coinIcon, 1, -110, 0, 118);
      this.coinText = this.add.text(0, 0, String(this.coins), Kit.style(32, "#ffcf4a", { align: "left" })).setOrigin(0, 0.5);
      Kit.anchor(this, this.coinText, 1, -82, 0, 118);
      this.pauseBtn = Kit.pauseControls(this, [1, -52], 52, { restart: () => this.scene.restart({ index: this.index, daily: this.daily }) });
      this.bonusText = Kit.text(this, 0, 0, "", 22, "#cfe6f5");
      Kit.anchor(this, this.bonusText, 0.5, 0, 0, 100);
      this.refreshBonus();
    }

    refreshBonus() {
      const n = this.L.bonus.length;
      this.bonusText.setText(n ? `Bonus words ${this.bonusFound.size}/${n}` : "");
      this.coinText.setText(String(this.coins));
    }

    // answer slots: grouped by length, filled into columns
    buildBoard() {
      const ans = this.L.answers;
      const top = 140, bottom = H * 0.6;
      const availW = W - 40, availH = bottom - top;
      let best = null;
      for (let t = 64; t >= 22; t -= 2) {
        const gap = Math.max(4, t * 0.1), rowH = t + gap, colGap = t * 0.6;
        const perCol = Math.max(1, Math.floor(availH / rowH));
        const cols = Math.ceil(ans.length / perCol);
        const colWs = [];
        for (let c = 0; c < cols; c++) { const words = ans.slice(c * perCol, (c + 1) * perCol); colWs.push(Math.max(...words.map((w) => w.length)) * (t + 2)); }
        const totalW = colWs.reduce((a, b) => a + b, 0) + colGap * (cols - 1);
        if (totalW <= availW) { best = { t, rowH, perCol, cols, colWs, colGap, totalW }; break; }
      }
      const b = best;
      this.slotT = b.t;                 // paintWord needs the size while the slots are being built
      this.slots = {};
      const rows = Math.min(b.perCol, ans.length);
      const y0 = top + (availH - rows * b.rowH) / 2 + b.rowH / 2;
      let x = (W - b.totalW) / 2;
      for (let c = 0; c < b.cols; c++) {
        ans.slice(c * b.perCol, (c + 1) * b.perCol).forEach((w, r) => {
          this.slots[w] = w.split("").map((ch, k) => {
            const im = this.add.image(x + k * (b.t + 2) + b.t / 2, y0 + r * b.rowH, "lt", "d_").setDisplaySize(b.t, b.t);
            return im;
          });
          this.paintWord(w, false);
        });
        x += b.colWs[c] + b.colGap;
      }
    }

    paintWord(w, animate) {
      const found = this.found.has(w), shown = this.revealed[w] || 0;
      this.slots[w].forEach((im, k) => {
        const ch = w[k].toUpperCase();
        const frame = found ? "g" + ch : k < shown ? "w" + ch : "d_";
        im.setFrame(frame).setDisplaySize(this.slotT, this.slotT);
        if (animate && found) { const s = im.scaleX; im.setScale(0); this.tweens.add({ targets: im, scaleX: s, scaleY: s, delay: k * 50, duration: 220, ease: "Back.Out" }); }
      });
    }

    buildRack() {
      const n = this.letters.length;
      this.rackSize = Math.min(104, (W - 40) / n - 8);
      this.rackY = H * 0.8;
      this.wordY = H * 0.68;
      this.wordBar = this.add.graphics();
      this.wordBar.fillStyle(0x000000, 0.18).fillRoundedRect(30, this.wordY - this.rackSize * 0.55, W - 60, this.rackSize * 1.1, 18);
      this.wordZone = this.add.zone(W / 2, this.wordY, W - 60, this.rackSize * 1.1);
      Kit.tappable(this, this.wordZone, this.add.container(0, 0), () => this.backspace(), false);
      this.rack = this.letters.map((ch, i) => {
        const t = this.add.image(0, 0, "lt", "w" + ch).setDisplaySize(this.rackSize, this.rackSize);
        t.idx = i;                                    // current slot: shuffling only renumbers this
        Kit.tappable(this, t, t, () => this.pick(t.idx), false);
        return t;
      });
      this.layoutRack(false);
      const by = Math.min(H - 70, this.rackY + this.rackSize / 2 + 80);
      const mk = (label, icon, color, x, w, fn) => Kit.button(this, W / 2 + x, by, { label, icon, color, w, h: 84, size: 22, sfx: false, onClick: fn });
      mk("", "return", "blue", -270, 96, () => this.shuffle()).setName("shuffle");
      mk("Clear", null, "grey", -125, 160, () => this.clear());
      this.enterBtn = mk("Enter", "checkmark", "green", 70, 210, () => this.submit());
      this.hintBtn = mk(String(HINT_COST), "question", "yellow", 255, 110, () => this.hint());
    }

    layoutRack(animate) {
      const n = this.letters.length, s = this.rackSize, gap = 8;
      const free = this.letters.map((_, i) => i).filter((i) => !this.picked.includes(i));
      const x0 = W / 2 - ((n - 1) * (s + gap)) / 2;
      // rack keeps every letter's home spot; picked letters jump up into the word bar
      this.letters.forEach((ch, i) => {
        const t = this.rack[i];
        const pi = this.picked.indexOf(i);
        let x, y;
        if (pi >= 0) { const m = this.picked.length; x = W / 2 + (pi - (m - 1) / 2) * (s * 0.9 + 6); y = this.wordY; }
        else { x = x0 + i * (s + gap); y = this.rackY; }
        if (animate) this.tweens.add({ targets: t, x, y, duration: 140, ease: "Quad.Out" }); else t.setPosition(x, y);
        t.setAlpha(1);
      });
      void free;
    }

    pick(i) {
      if (this.busy || this.picked.includes(i)) { if (this.picked.includes(i)) this.unpickFrom(i); return; }
      this.picked.push(i);
      Kit.sfx(this, "pick", { volume: 0.5, rate: 1 + this.picked.length * 0.05 });
      this.layoutRack(true);
    }

    unpickFrom(i) {
      // tapping a letter in the word sends it (and everything after it) back
      const k = this.picked.indexOf(i);
      this.picked.splice(k);
      Kit.sfx(this, "unpick", { volume: 0.5 });
      this.layoutRack(true);
    }

    backspace() { if (this.busy || !this.picked.length) return; this.picked.pop(); Kit.sfx(this, "unpick", { volume: 0.5 }); this.layoutRack(true); }
    clear() { if (this.busy || !this.picked.length) return; this.picked = []; Kit.sfx(this, "unpick", { volume: 0.5 }); this.layoutRack(true); }

    shuffle() {
      if (this.busy) return;
      Kit.sfx(this, "shuffle", { volume: 0.6 });
      const pickedLetters = this.picked.map((i) => this.letters[i]);
      // shuffle the letters and their tiles together, then re-point the picked indices
      const pairs = this.letters.map((ch, i) => ({ ch, t: this.rack[i], was: i }));
      Phaser.Utils.Array.Shuffle(pairs);
      this.letters = pairs.map((p) => p.ch); this.rack = pairs.map((p) => p.t);
      this.picked = this.picked.map((old) => pairs.findIndex((p) => p.was === old));
      this.rack.forEach((t, i) => { t.idx = i; });
      void pickedLetters;
      this.layoutRack(true);
    }

    current() { return this.picked.map((i) => this.letters[i]).join("").toLowerCase(); }

    async submit() {
      if (this.busy) return;
      const w = this.current();
      if (w.length < 3) { this.shake(); return; }
      if (this.slots[w]) {
        if (this.found.has(w)) { Kit.sfx(this, "already", { volume: 0.6 }); this.flashWord(w); this.clear(); return; }
        this.found.add(w);   // the rack stays live while copies of the tiles fly to the board
        Kit.sfx(this, "word", { volume: 0.7, rate: 0.9 + w.length * 0.05 });
        Arcade.vibrate(12);
        // fly the tiles into their slots
        const flights = this.picked.map((ri, k) => {
          const from = this.rack[ri], to = this.slots[w][k];
          const ghost = this.add.image(from.x, from.y, "lt", "w" + this.letters[ri]).setDisplaySize(this.rackSize, this.rackSize).setDepth(50);
          return new Promise((res) => this.tweens.add({ targets: ghost, x: to.x, y: to.y, displayWidth: this.slotT, displayHeight: this.slotT, delay: k * 40, duration: 260, ease: "Cubic.In", onComplete: () => { ghost.destroy(); res(); } }));
        });
        this.picked = []; this.layoutRack(true);
        await Promise.all(flights);
        this.paintWord(w, true);
        Arcade.trophies.report("words", { type: "word", len: w.length });
        this.save();
        if (this.found.size === this.L.answers.length) this.complete();
        return;
      }
      if (this.L.bonus.includes(w)) {
        if (this.bonusFound.has(w)) { Kit.sfx(this, "already", { volume: 0.6 }); this.clear(); return; }
        this.bonusFound.add(w);
        this.coins++; store.set("coins", this.coins);
        store.set("bonusTotal", store.get("bonusTotal", 0) + 1);
        Kit.sfx(this, "bonus", { volume: 0.6 });
        Kit.floatText(this, W / 2, this.wordY - 70, `Bonus word! +1`, "#ffcf4a", 30);
        this.tweens.add({ targets: this.coinIcon, scale: 0.55, yoyo: true, duration: 140 });
        this.refreshBonus(); this.save();
        Arcade.trophies.report("words", { type: "bonus", total: store.get("bonusTotal", 0) });
        this.clear();
        return;
      }
      this.shake();
    }

    shake() {
      Kit.sfx(this, "wrong", { volume: 0.5 });
      this.picked.forEach((i) => this.tweens.add({ targets: this.rack[i], x: this.rack[i].x + 10, yoyo: true, repeat: 2, duration: 45 }));
      this.time.delayedCall(320, () => this.clear());
    }

    flashWord(w) { this.slots[w].forEach((im) => this.tweens.add({ targets: im, alpha: 0.3, yoyo: true, repeat: 1, duration: 120 })); }

    hint() {
      if (this.busy) return;
      if (this.coins < HINT_COST) { Kit.sfx(this, "ui-error"); Kit.floatText(this, W / 2, this.wordY - 70, "Find bonus words for coins", "#ffcf4a", 26); return; }
      // reveal the next letter of the shortest unsolved word
      const w = this.L.answers.find((a) => !this.found.has(a) && (this.revealed[a] || 0) < a.length - 1) || this.L.answers.find((a) => !this.found.has(a));
      if (!w) return;
      this.coins -= HINT_COST; store.set("coins", this.coins); this.hintsUsed++;
      this.revealed[w] = Math.min(w.length, (this.revealed[w] || 0) + 1);
      if (this.revealed[w] >= w.length) this.found.add(w);
      Kit.sfx(this, "hint", { volume: 0.6 });
      this.paintWord(w, false);
      const im = this.slots[w][this.revealed[w] - 1];
      this.tweens.add({ targets: im, angle: 360, duration: 300 });
      this.refreshBonus(); this.save();
      if (this.found.size === this.L.answers.length) this.complete();
    }

    complete() {
      if (this.done) return;
      if (this.daily) return this.completeDaily();
      this.done = true; this.busy = true;
      const reward = 2 + Math.floor(this.index / 10);
      this.coins += reward; store.set("coins", this.coins);
      const next = this.index + 1;
      store.set("level", Math.max(store.get("level", 0), next));
      store.set("cleared", Math.max(store.get("cleared", 0), next));
      store.set("progress", null);
      Arcade.trophies.report("words", { type: "level", cleared: store.get("cleared", 0), letters: this.L.letters.length, hints: this.hintsUsed });
      Kit.sfx(this, "complete", { volume: 0.8 });
      Arcade.vibrate([20, 40, 20]);
      this.rack.forEach((t, i) => this.tweens.add({ targets: t, y: t.y - 40, yoyo: true, delay: i * 60, duration: 220, ease: "Sine.Out" }));
      if (this.pauseBtn) this.pauseBtn.setVisible(false);
      this.time.delayedCall(800, () => Kit.results(this, {
        title: "Crate cracked!",
        badge: `+${reward} coins`,
        lines: [["Words", `${this.L.answers.length}`], ["Bonus words", `${this.bonusFound.size}/${this.L.bonus.length}`], ["Hints used", String(this.hintsUsed)]],
        buttons: [
          ...(next < LEVELS.length ? [{ label: "Next level", color: "green", icon: "right", sfx: "ui-confirm", onClick: () => this.scene.restart({ index: next }) }] : []),
          { label: "Menu", color: "blue", icon: "menuGrid", onClick: () => Kit.go(this, "Title") },
        ],
      }));
    }
  }

  Play.prototype.completeDaily = function () {
    this.done = true; this.busy = true;
    const first = store.get("dailyDone", 0) !== this.daily;
    let streak = dailyStreak();
    const reward = first ? 10 : 0;
    if (first) {
      streak = store.get("dailyDone", 0) === yesterdayKey() ? store.get("dailyStreak", 0) + 1 : 1;
      store.set("dailyDone", this.daily); store.set("dailyStreak", streak);
      this.coins += reward; store.set("coins", this.coins);
    }
    store.set("dailyProgress", null);
    Arcade.trophies.report("words", { type: "daily", streak, hints: this.hintsUsed });
    Kit.sfx(this, "complete", { volume: 0.8 });
    Arcade.vibrate([20, 40, 20]);
    this.rack.forEach((t, i) => this.tweens.add({ targets: t, y: t.y - 40, yoyo: true, delay: i * 60, duration: 220, ease: "Sine.Out" }));
    if (this.pauseBtn) this.pauseBtn.setVisible(false);
    this.time.delayedCall(800, () => Kit.results(this, {
      title: "Daily Crate cracked!",
      badge: reward ? `+${reward} coins` : null,
      lines: [["Words", `${this.L.answers.length}`], ["Bonus words", `${this.bonusFound.size}/${this.L.bonus.length}`], ["Daily streak", `${streak} day${streak === 1 ? "" : "s"}`]],
      buttons: [{ label: "Menu", color: "blue", icon: "menuGrid", onClick: () => Kit.go(this, "Title") }],
    }));
  };

  window.__words = { get LEVELS() { return LEVELS; } };
  Kit.boot({ id: "words", orientation: "portrait", width: W, height: H, backgroundColor: "#2f6f8f", scenes: [Preload, Title, Levels, Play] });
})();
