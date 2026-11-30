/* Pair Up – memory matching with Kenney's animal faces (Animal Pack Remastered). Portrait. */
(function () {
  "use strict";
  let W = 720, H = 1280;
  const store = Arcade.store("memory");
  const ANIMALS = ["bear", "buffalo", "chick", "chicken", "cow", "crocodile", "dog", "duck", "elephant", "frog", "giraffe", "goat", "gorilla", "hippo", "horse", "monkey", "moose", "narwhal", "owl", "panda", "parrot", "penguin", "pig", "rabbit", "rhino", "sloth", "snake", "walrus", "whale", "zebra"];
  const STAGES = [
    { name: "Petting Zoo", c: 3, r: 4 }, { name: "Farm", c: 4, r: 4 }, { name: "Safari", c: 4, r: 5 },
    { name: "Jungle", c: 4, r: 6 }, { name: "Wild Kingdom", c: 5, r: 6 }, { name: "Grand Zoo", c: 6, r: 6 },
  ];

  class Preload extends Phaser.Scene {
    constructor() { super("Preload"); }
    preload() {
      Kit.preloadShared(this);
      ANIMALS.forEach((a) => this.load.image(a, `assets/${a}.png`));
      ["flip", "match", "miss", "win", "music"].forEach((k) => this.load.audio(k, `assets/${k}.mp3`));
    }
    create() { this.scene.start("Game"); }
  }

  class Game extends Phaser.Scene {
    constructor() { super("Game"); }
    init(d) { this.stage = d && d.stage != null ? d.stage : null; }
    create() {
      W = this.scale.width; H = this.scale.height;
      const g0 = this.add.graphics(); g0.fillGradientStyle(0xffe7b0, 0xffe7b0, 0xf7c26b, 0xf7c26b, 1).fillRect(0, 0, W, H);
      for (let i = 0; i < 18; i++) this.add.circle(Phaser.Math.Between(0, W), Phaser.Math.Between(0, H), Phaser.Math.Between(20, 70), 0xffffff, 0.12);
      Kit.music(this, "music", 0.3); Kit.fadeIn(this);
      if (this.stage == null) this.buildTitle(); else this.startStage();
    }

    buildTitle() {
      const stars = store.get("stars", {});
      const t = Kit.text(this, W / 2, 170, "PAIR UP", 96, "#ffffff").setShadow(0, 6, "#b56a10", 0, false, true);
      Kit.popIn(this, t);
      this.add.text(W / 2, 250, "Flip two cards. Find every pair.", Kit.style(26, "#7a4a10")).setOrigin(0.5);
      STAGES.forEach((s, i) => {
        const open = i === 0 || stars[i - 1];
        const y = 360 + i * 120;
        const b = Kit.button(this, W / 2 - 40, y, { label: open ? `${s.name}  ·  ${s.c * s.r / 2} pairs` : "", icon: open ? null : "locked", color: open ? "green" : "grey", w: 470, h: 92, size: 24, sfx: open ? "ui-confirm" : "ui-error",
          onClick: () => { if (open) this.scene.restart({ stage: i }); } });
        if (!open) b.setAlpha(0.6);
        for (let k = 0; k < 3; k++) this.add.image(W / 2 + 240 + k * 34, y, "icon-star").setScale(0.36).setTint(k < (stars[i] || 0) ? 0xffcf4a : 0xc9a46a);
      });
      Kit.iconButton(this, 56, 56, "home", { size: 72, color: "grey", sfx: "ui-back", onClick: () => Arcade.home() });
    }

    startStage() {
      const S = this.S = STAGES[this.stage];
      const n = S.c * S.r / 2;
      const picks = Phaser.Utils.Array.Shuffle(ANIMALS.slice()).slice(0, n);
      const deck = Phaser.Utils.Array.Shuffle(picks.concat(picks));
      const cw = Math.min((W - 40) / S.c, (H - 360) / S.r / 1.0) - 12;
      const ox = (W - S.c * (cw + 12)) / 2 + (cw + 12) / 2, oy = 220 + ((H - 300) - S.r * (cw + 12)) / 2 + (cw + 12) / 2;
      this.cards = deck.map((a, i) => {
        const x = ox + (i % S.c) * (cw + 12), y = oy + Math.floor(i / S.c) * (cw + 12);
        const c = this.add.container(x, y);
        const back = this.add.graphics();
        back.fillStyle(0x000000, 0.18).fillRoundedRect(-cw / 2 + 3, -cw / 2 + 6, cw, cw, 16);
        back.fillStyle(0x3a8fd6, 1).fillRoundedRect(-cw / 2, -cw / 2, cw, cw, 16);
        back.lineStyle(5, 0xffffff, 0.9).strokeRoundedRect(-cw / 2 + 6, -cw / 2 + 6, cw - 12, cw - 12, 12);
        back.fillStyle(0xffffff, 0.85).fillCircle(0, 0, cw * 0.16);
        const face = this.add.container(0, 0);
        const fbg = this.add.graphics(); fbg.fillStyle(0xffffff, 1).fillRoundedRect(-cw / 2, -cw / 2, cw, cw, 16);
        face.add([fbg, this.add.image(0, 0, a).setDisplaySize(cw * 0.78, cw * 0.78 * 128 / 178)]);
        face.setVisible(false);
        c.add([back, face]);
        c.setSize(cw, cw).setInteractive();
        c.on("pointerup", () => this.flip(card));
        const card = { c, back, face, a, open: false, done: false };
        c.setScale(0); this.tweens.add({ targets: c, scale: 1, delay: i * 25, duration: 260, ease: "Back.Out" });
        return card;
      });
      this.moves = 0; this.found = 0; this.picked = []; this.t = 0; this.streak = 0; this.bestStreak = 0; this.busy = false; this.over = false;
      this.par = Math.round(n * 1.6);
      this.hud = Kit.text(this, W / 2, 80, "", 28, "#7a4a10");
      this.stageText = Kit.text(this, W / 2, 130, S.name, 24, "#b56a10");
      this.refresh();
      this.pauseBtn = Kit.pauseControls(this, [1, -52], 52, { restart: () => this.scene.restart({ stage: this.stage }) });
      Kit.iconButton(this, 56, 52, "menuGrid", { size: 72, color: "grey", sfx: "ui-back", onClick: () => this.scene.restart({}) });
    }
    update(t, d) { if (this.cards && !this.over) { this.t += d / 1000; if (Math.floor(this.t) !== this.lastS) { this.lastS = Math.floor(this.t); this.refresh(); } } }
    refresh() { this.hud.setText(`MOVES ${this.moves}   ·   PAIRS ${this.found}/${this.cards.length / 2}   ·   ${Math.floor(this.t / 60)}:${String(Math.floor(this.t) % 60).padStart(2, "0")}`); }

    turn(card, up) {
      return new Promise((res) => this.tweens.add({ targets: card.c, scaleX: 0, duration: 90, onComplete: () => {
        card.face.setVisible(up); card.back.setVisible(!up);
        this.tweens.add({ targets: card.c, scaleX: 1, duration: 90, onComplete: res });
      } }));
    }
    async flip(card) {
      if (this.busy || card.open || card.done || this.over) return;
      card.open = true; Kit.sfx(this, "flip", { volume: 0.5 });
      this.picked.push(card);
      await this.turn(card, true);
      if (this.picked.length < 2) return;
      this.busy = true; this.moves++;
      const [a, b] = this.picked; this.picked = [];
      if (a.a === b.a) {
        a.done = b.done = true; this.found++; this.streak++; this.bestStreak = Math.max(this.bestStreak, this.streak);
        Kit.sfx(this, "match", { volume: 0.6, rate: 1 + Math.min(this.streak, 6) * 0.06 }); Arcade.vibrate(12);
        [a, b].forEach((x) => this.tweens.add({ targets: x.c, scale: 1.12, yoyo: true, duration: 140 }));
        if (this.streak >= 2) Kit.floatText(this, (a.c.x + b.c.x) / 2, (a.c.y + b.c.y) / 2 - 40, `Streak x${this.streak}!`, "#3a8fd6", 30);
        this.busy = false;
        if (this.found === this.cards.length / 2) this.win();
      } else {
        this.streak = 0;
        await new Promise((r) => this.time.delayedCall(550, r));
        Kit.sfx(this, "miss", { volume: 0.3 });
        await Promise.all([this.turn(a, false), this.turn(b, false)]);
        a.open = b.open = false; this.busy = false;
      }
      this.refresh();
    }
    win() {
      this.over = true;
      if (this.pauseBtn) this.pauseBtn.setVisible(false);
      const stars = this.moves <= this.par ? 3 : this.moves <= this.par * 1.4 ? 2 : 1;
      const all = store.get("stars", {}); const prev = all[this.stage] || 0;
      if (stars > prev) { all[this.stage] = stars; store.set("stars", all); }
      store.set("cleared", Object.keys(all).length);
      Arcade.trophies.report("memory", { type: "win", stage: this.stage, stars, moves: this.moves, streak: this.bestStreak, secs: this.t });
      Kit.sfx(this, "win", { volume: 0.8 });
      this.time.delayedCall(500, () => Kit.results(this, {
        title: "All paired up!", stars,
        lines: [["Moves", `${this.moves}  (3★ at ${this.par})`], ["Time", `${Math.floor(this.t)} s`], ["Best streak", String(this.bestStreak)]],
        buttons: [
          ...(this.stage < STAGES.length - 1 ? [{ label: "Next zoo", color: "green", icon: "right", sfx: "ui-confirm", onClick: () => this.scene.restart({ stage: this.stage + 1 }) }] : []),
          { label: "Replay", color: "blue", icon: "return", onClick: () => this.scene.restart({ stage: this.stage }) },
        ],
      }));
    }
  }

  Kit.boot({ id: "memory", orientation: "portrait", width: W, height: H, backgroundColor: "#f7c26b", scenes: [Preload, Game] });
})();
