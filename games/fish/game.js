/* Fish Frenzy – eat smaller fish, grow, dodge the big ones (Kenney Fish Pack). Landscape. */
(function () {
  "use strict";
  let W = 1280, H = 720;
  const store = Arcade.store("fish");
  const F = (n) => n; // the Fish Pack atlas names frames without an extension
  const rand = Phaser.Math.FloatBetween, pick = Phaser.Utils.Array.GetRandom, clamp = Phaser.Math.Clamp;

  // growth: scale of your fish per level and the "mass" eaten to reach the next one
  const SIZES = [0.42, 0.53, 0.66, 0.8, 0.96, 1.16];
  const NEED = [5, 8, 12, 16, 22];
  const NAMES = ["Minnow", "Guppy", "Snapper", "Grouper", "Barracuda", "Ocean King"];
  const COLORS = ["blue", "green", "pink", "red"];
  const SKELETON = { blue: 1, green: 1, pink: 1, red: 1, orange: 1 };
  const SEABED = 96;             // sand height
  const SPEED = 430;             // your top speed (px/s)

  // ------------------------------------------------------------------
  class Preload extends Phaser.Scene {
    constructor() { super("Preload"); }
    preload() {
      Kit.preloadShared(this);
      this.load.atlasXML("f", "assets/fish.png", "assets/fish.xml");
      ["eat", "eat2", "grow", "hurt", "pearl", "splash", "gameover", "record", "music"].forEach((k) => this.load.audio(k, `assets/${k}.mp3`));
    }
    create() { this.scene.start("Sea"); }
  }

  // ------------------------------------------------------------------
  class Sea extends Phaser.Scene {
    constructor() { super("Sea"); }
    init(data) { this.skipTitle = !!(data && data.skipTitle); }

    create() {
      W = this.scale.width; H = this.scale.height;
      this.state = "title";
      this.best = store.get("best", 0);
      this.fish = []; this.pearls = []; this.fx = [];
      this.level = 0; this.mass = 0; this.score = 0; this.lives = 3; this.inv = 0;
      this.combo = 0; this.comboT = 0; this.spawnT = 0.5; this.eelT = 18; this.pearlT = 6;
      this.stats = { eaten: 0, puffers: 0, eels: 0, maxCombo: 0, pearls: 0 };
      this.titleUI = null; this.pauseBtn = null; this.hud = null;

      this.buildSea();
      // you
      this.player = this.add.image(W * 0.35, H * 0.45, "f", F("fish_orange")).setDepth(20).setScale(SIZES[0]);
      this.target = { x: this.player.x, y: this.player.y };
      this.vx = 0; this.vy = 0;
      this.bindInput();
      Kit.onResize(this, (w, h) => { W = w; H = h; this.layoutSea(); });
      Kit.music(this, "music", 0.4);
      Kit.fadeIn(this);
      if (this.skipTitle) this.startRun(); else this.buildTitle();
    }

    // ---------------- Scenery ----------------
    buildSea() {
      const g = this.sky = this.add.graphics().setDepth(-30);
      this.decor = this.add.container(0, 0).setDepth(-20);
      this.front = this.add.container(0, 0).setDepth(30);
      this.layoutSea();
      // ambient bubbles
      this.time.addEvent({ delay: 380, loop: true, callback: () => this.ambientBubble() });
      void g;
    }

    layoutSea() {
      const g = this.sky; g.clear();
      g.fillGradientStyle(0x6fd3f5, 0x6fd3f5, 0x1d5f9e, 0x1d5f9e, 1).fillRect(0, 0, W, H);
      // light rays
      g.fillStyle(0xffffff, 0.06);
      for (let i = 0; i < 5; i++) { const x = (i + 0.3) * W / 5; g.fillTriangle(x - 40, 0, x + 60, 0, x - 160 + i * 30, H); }
      this.decor.removeAll(true); this.front.removeAll(true);
      const by = H - SEABED;
      // far silhouettes
      for (let x = 30; x < W + 100; x += rand(90, 160)) {
        const k = pick(["background_rock_a", "background_rock_b", "background_seaweed_a", "background_seaweed_b", "background_seaweed_c", "background_seaweed_e", "background_seaweed_g"]);
        this.decor.add(this.add.image(x, by + 8, "f", F(k)).setOrigin(0.5, 1).setScale(rand(0.8, 1.3)).setAlpha(0.55));
      }
      // sand floor
      const tile = 64, tops = ["a", "b", "c", "d", "e", "f", "g", "h"];
      for (let x = 0; x < W + tile; x += tile) {
        this.front.add(this.add.image(x, by, "f", F("terrain_sand_top_" + pick(tops))).setOrigin(0, 0).setDisplaySize(tile + 1, tile + 1));
        for (let y = by + tile; y < H + tile; y += tile) this.front.add(this.add.image(x, y, "f", F(pick(["terrain_sand_a", "terrain_sand_b", "terrain_sand_a", "terrain_sand_c", "terrain_sand_d"]))).setOrigin(0, 0).setDisplaySize(tile + 1, tile + 1));
      }
      // seaweed and rocks in front
      for (let x = rand(20, 80); x < W; x += rand(110, 220)) {
        const k = pick(["seaweed_green_a", "seaweed_green_b", "seaweed_pink_a", "seaweed_pink_c", "seaweed_orange_a", "seaweed_grass_a", "rock_a", "rock_b", "seaweed_green_c"]);
        const s = this.add.image(x, by + 14, "f", F(k)).setOrigin(0.5, 1).setScale(rand(0.55, 0.85));
        this.front.add(s);
        if (k.startsWith("seaweed")) this.tweens.add({ targets: s, angle: { from: -4, to: 4 }, yoyo: true, repeat: -1, duration: rand(1400, 2200), ease: "Sine.InOut" });
      }
    }

    ambientBubble() {
      if (this.fx.length > 40) return;
      const b = this.add.image(rand(0, W), H - SEABED + 10, "f", F(pick(["bubble_a", "bubble_b"]))).setScale(rand(0.2, 0.45)).setAlpha(0.7).setDepth(-10);
      this.tweens.add({ targets: b, y: -20, x: b.x + rand(-40, 40), duration: rand(4000, 7000), onComplete: () => b.destroy() });
    }

    // ---------------- Title ----------------
    buildTitle() {
      const ui = this.titleUI = this.add.container(0, 0).setDepth(100);
      const C = this.add.container(W / 2, 0); Kit.anchor(this, C, 0.5, 0); ui.add(C);
      const t1 = Kit.text(this, 0, 120, "FISH", 96, "#ffffff").setShadow(0, 7, "#1d5f9e", 0, false, true);
      const t2 = Kit.text(this, 0, 208, "FRENZY", 76, "#ffcf4a").setShadow(0, 6, "#b3621a", 0, false, true);
      C.add([t1, t2]); Kit.popIn(this, t1); Kit.popIn(this, t2, 120);
      this.player.setPosition(W / 2, H * 0.5);
      this.tweens.add({ targets: this.player, y: H * 0.5 - 14, yoyo: true, repeat: -1, duration: 900, ease: "Sine.InOut" });
      const play = Kit.button(this, 0, 0, { label: "Dive in", color: "green", icon: "right", w: 340, h: 96, size: 36, sfx: "ui-confirm", onClick: () => this.startRun() });
      Kit.anchor(this, play, 0.5, 0, 1, -200);
      const help = Kit.text(this, 0, 0, this.best ? `Best  ${this.best.toLocaleString()}` : "Eat smaller fish to grow. Avoid the big ones!", 24, "#ffffff").setShadow(0, 2, "#1d5f9e", 0, false, true);
      Kit.anchor(this, help, 0.5, 0, 1, -128);
      ui.add([play, help]);
      ui.add(Kit.iconButton(this, 56, 56, "home", { size: 72, color: "grey", sfx: "ui-back", onClick: () => Arcade.home() }));
      ui.add(Kit.anchor(this, Kit.settingToggle(this, 0, 56, "sound", { size: 72, color: "grey" }), 1, -140));
      ui.add(Kit.anchor(this, Kit.settingToggle(this, 0, 56, "music", { size: 72, color: "grey" }), 1, -56));
      // a few harmless fish swim by behind the menu
      for (let i = 0; i < 5; i++) this.spawnFish(true);
    }

    startRun() {
      if (this.state === "play") return;
      if (this.titleUI) { const ui = this.titleUI; this.titleUI = null; this.tweens.add({ targets: ui, alpha: 0, duration: 200, onComplete: () => ui.destroy(true) }); }
      this.tweens.killTweensOf(this.player);
      this.fish.forEach((f) => f.spr.destroy()); this.fish = [];
      this.state = "play";
      this.player.setPosition(W * 0.3, H * 0.45);
      this.target = { x: this.player.x, y: this.player.y };
      this.inv = 1.5;
      this.buildHud();
      Kit.sfx(this, "splash", { volume: 0.6 });
      this.banner("Eat the small fish!", "#ffffff");
    }

    // ---------------- HUD ----------------
    buildHud() {
      const hud = this.hud = this.add.container(0, 0).setDepth(1000);
      this.scoreText = this.add.text(28, 22, "0", Kit.style(44, "#ffffff", { align: "left" })).setOrigin(0, 0).setShadow(0, 3, "#1d5f9e", 0, false, true);
      this.lifeIcons = [0, 1, 2].map((i) => this.add.image(46 + i * 48, 104, "f", F("fish_orange")).setScale(0.3));
      hud.add([this.scoreText, ...this.lifeIcons]);
      const bar = this.growBar = this.add.container(0, 46);
      const bw = 300;
      bar.add(this.add.rectangle(0, 0, bw + 8, 26, 0x0b2a4a, 0.55).setStrokeStyle(3, 0xffffff, 0.7));
      this.growFill = this.add.rectangle(-bw / 2, 0, 0, 18, 0xffcf4a).setOrigin(0, 0.5);
      this.growName = Kit.text(this, 0, 34, "", 20, "#ffffff").setShadow(0, 2, "#1d5f9e", 0, false, true);
      bar.add([this.growFill, this.growName]); bar.bw = bw;
      hud.add(bar);
      Kit.anchor(this, bar, 0.5, 0, 0, 46);
      this.comboText = Kit.text(this, 0, 0, "", 30, "#ffcf4a").setShadow(0, 3, "#b3621a", 0, false, true).setAlpha(0);
      Kit.anchor(this, this.comboText, 0.5, 0, 0, 130);
      hud.add(this.comboText);
      this.pauseBtn = Kit.pauseControls(this, [1, -52], 52, { restart: () => this.scene.restart({ skipTitle: true }) });
      this.refreshHud();
    }

    refreshHud() {
      if (!this.hud) return;
      this.scoreText.setText(this.score.toLocaleString());
      this.lifeIcons.forEach((l, i) => l.setAlpha(i < this.lives ? 1 : 0.2));
      const max = this.level >= SIZES.length - 1;
      this.growFill.width = this.growBar.bw * (max ? 1 : Math.min(1, this.mass / NEED[this.level]));
      this.growFill.fillColor = max ? 0x7dff9a : 0xffcf4a;
      this.growName.setText(`${NAMES[this.level]}${max ? "" : "  ·  size " + (this.level + 1)}`);
    }

    banner(text, color) {
      const t = Kit.text(this, W / 2, H * 0.32, text, 44, color || "#ffffff").setShadow(0, 4, "#1d5f9e", 0, false, true).setDepth(900).setAlpha(0);
      this.tweens.add({ targets: t, alpha: 1, y: t.y - 16, duration: 260, yoyo: true, hold: 1100, onComplete: () => t.destroy() });
    }

    // ---------------- Input ----------------
    bindInput() {
      this.dragId = null;
      this.input.on("pointerdown", (p, over) => {
        if (over.length || this.state !== "play") return;
        this.dragId = p.id; this.lastX = p.x; this.lastY = p.y;
        if (!Arcade.isTouch) this.target = { x: p.x, y: p.y };
      });
      this.input.on("pointermove", (p) => {
        if (this.state !== "play") return;
        if (!Arcade.isTouch && !p.isDown) { this.target = { x: p.x, y: p.y }; return; }
        if (p.id !== this.dragId) return;
        const dx = p.x - this.lastX, dy = p.y - this.lastY;
        this.lastX = p.x; this.lastY = p.y;
        // relative steering: your finger never covers the fish
        this.target.x = clamp(this.target.x + dx * 1.4, 30, W - 30);
        this.target.y = clamp(this.target.y + dy * 1.4, 40, H - SEABED - 10);
      });
      const up = (p) => { if (p.id === this.dragId) this.dragId = null; };
      this.input.on("pointerup", up); this.input.on("pointerupoutside", up);
      this.keys = this.input.keyboard ? this.input.keyboard.addKeys("W,A,S,D,UP,DOWN,LEFT,RIGHT") : null;
      this.events.on("pause", () => { this.dragId = null; });
    }

    // ---------------- Spawning ----------------
    sizeOf(scale) { return scale; }

    spawnFish(ambient) {
      const ps = SIZES[this.level];
      const fromLeft = Math.random() < 0.5;
      let kind = pick(COLORS), scale, speed;
      const roll = Math.random();
      if (ambient) scale = rand(0.3, 0.6);
      else if (this.level >= 1 && roll < 0.08) kind = "brown";
      else if (this.level >= 2 && roll < 0.14 && this.level < SIZES.length - 1) kind = "grey";
      if (!scale) {
        if (kind === "brown") scale = rand(0.45, 0.7);
        else if (kind === "grey") scale = clamp(ps * rand(1.25, 1.6), 0.6, 1.9);
        else {
          // mostly food, sometimes trouble; at the top size almost everything is food
          const bigChance = this.level >= SIZES.length - 1 ? 0.1 : 0.34;
          scale = Math.random() < bigChance ? ps * rand(1.15, 1.7) : ps * rand(0.45, 0.88);
          if (kind === "pink") scale *= 0.8;
          scale = clamp(scale, 0.22, 1.9);
        }
      }
      speed = (kind === "grey" ? rand(180, 250) : kind === "brown" ? rand(50, 80) : kind === "pink" ? rand(150, 230) : rand(80, 170)) * (ambient ? 0.6 : 1);
      const y = rand(90, H - SEABED - 50);
      const x = fromLeft ? -90 * scale - 20 : W + 90 * scale + 20;
      const spr = this.add.image(x, y, "f", F("fish_" + kind)).setScale(scale).setFlipX(!fromLeft).setDepth(ambient ? -5 : 15);
      if (ambient) spr.setAlpha(0.5);
      const f = { spr, kind, scale, vx: fromLeft ? speed : -speed, baseY: y, t: rand(0, 6), wob: rand(10, 28), ambient, alive: true };
      if (kind === "brown") { f.puff = 0; }
      this.fish.push(f);
      return f;
    }

    spawnGiantEel() {
      const fromLeft = Math.random() < 0.5, y = rand(120, H - SEABED - 80);
      const warn = Kit.text(this, fromLeft ? 60 : W - 60, y, "!", 64, "#ff6b6b").setDepth(900);
      this.tweens.add({ targets: warn, alpha: 0.2, yoyo: true, repeat: 3, duration: 160, onComplete: () => warn.destroy() });
      Kit.sfx(this, "hurt", { volume: 0.4, rate: 1.6 });
      this.time.delayedCall(1100, () => {
        if (this.state !== "play") return;
        const s = 1.25, c = this.add.container(fromLeft ? -300 : W + 300, y).setDepth(16);
        const a = this.add.image(-64 * s, 0, "f", F("fish_grey_long_a")).setScale(s);
        const b = this.add.image(64 * s, 0, "f", F("fish_grey_long_b")).setScale(s);
        c.add([a, b]);
        if (!fromLeft) c.setScale(-1, 1);
        this.fish.push({ spr: c, kind: "giant", scale: 2.4, vx: fromLeft ? 360 : -360, baseY: y, t: 0, wob: 18, alive: true, giant: true, len: 128 * s });
      });
    }

    spawnPearl() {
      const p = this.add.image(rand(80, W - 80), H - SEABED + 10, "f", F("bubble_c")).setScale(0.55).setDepth(18);
      const inner = this.add.image(p.x, p.y, "f", F("hud_dot")).setScale(0.35).setDepth(18);
      this.pearls.push({ p, inner, vy: -rand(55, 85), t: 0 });
    }

    // ---------------- Loop ----------------
    update(time, deltaMs) {
      const dt = Math.min(deltaMs, 50) / 1000;
      // fish swim in every state (title has ambient fish)
      for (let i = this.fish.length - 1; i >= 0; i--) {
        const f = this.fish[i];
        f.t += dt;
        f.spr.x += f.vx * dt;
        f.spr.y = f.baseY + Math.sin(f.t * 1.6) * f.wob;
        if (f.kind === "brown" && f.puff > 0) { f.puff -= dt; }
        const margin = f.giant ? 400 : 140 * f.scale + 40;
        if ((f.vx > 0 && f.spr.x > W + margin) || (f.vx < 0 && f.spr.x < -margin)) {
          f.spr.destroy(); this.fish.splice(i, 1);
          if (this.state === "title") this.spawnFish(true);
        }
      }
      if (this.state !== "play") return;
      this.updatePlayer(dt);
      // spawns
      this.spawnT -= dt;
      const live = this.fish.filter((f) => !f.giant).length;
      if (this.spawnT <= 0 && live < 7 + this.level) { this.spawnFish(false); this.spawnT = rand(0.45, 0.95) - this.level * 0.04; }
      this.eelT -= dt;
      if (this.eelT <= 0 && this.level >= 2) { this.spawnGiantEel(); this.eelT = rand(14, 24); }
      this.pearlT -= dt;
      if (this.pearlT <= 0) { this.spawnPearl(); this.pearlT = rand(7, 12); }
      this.updatePearls(dt);
      this.checkFish();
      if (this.comboT > 0) { this.comboT -= dt; if (this.comboT <= 0) { this.combo = 0; this.tweens.add({ targets: this.comboText, alpha: 0, duration: 200 }); } }
      if (this.inv > 0) { this.inv -= dt; this.player.setAlpha(this.inv > 0 && Math.floor(this.inv * 10) % 2 ? 0.45 : 1); }
    }

    updatePlayer(dt) {
      const p = this.player;
      if (this.keys) {
        const k = this.keys; let kx = 0, ky = 0;
        if (k.LEFT.isDown || k.A.isDown) kx -= 1; if (k.RIGHT.isDown || k.D.isDown) kx += 1;
        if (k.UP.isDown || k.W.isDown) ky -= 1; if (k.DOWN.isDown || k.S.isDown) ky += 1;
        if (kx || ky) { this.target.x = clamp(p.x + kx * 120, 30, W - 30); this.target.y = clamp(p.y + ky * 120, 40, H - SEABED - 10); }
      }
      const dx = this.target.x - p.x, dy = this.target.y - p.y, d = Math.hypot(dx, dy);
      const want = Math.min(SPEED, d * 6);
      const tvx = d > 1 ? (dx / d) * want : 0, tvy = d > 1 ? (dy / d) * want : 0;
      const k = Math.min(1, dt * 8);
      this.vx += (tvx - this.vx) * k; this.vy += (tvy - this.vy) * k;
      p.x = clamp(p.x + this.vx * dt, 20, W - 20);
      p.y = clamp(p.y + this.vy * dt, 30, H - SEABED);
      if (Math.abs(this.vx) > 20) p.setFlipX(this.vx < 0);
      p.setAngle(clamp(this.vy / SPEED, -1, 1) * (p.flipX ? -14 : 14));
    }

    updatePearls(dt) {
      for (let i = this.pearls.length - 1; i >= 0; i--) {
        const q = this.pearls[i];
        q.t += dt; q.p.y += q.vy * dt; q.p.x += Math.sin(q.t * 2) * 0.6; q.inner.setPosition(q.p.x + 5, q.p.y - 6);
        if (Phaser.Math.Distance.Between(q.p.x, q.p.y, this.player.x, this.player.y) < 40 * SIZES[this.level] + 30) {
          this.stats.pearls++;
          this.addScore(50 * (this.level + 1), q.p.x, q.p.y, "#ffffff");
          Kit.sfx(this, "pearl", { volume: 0.6 });
          this.feed(0.6);
          this.popOut(q.p); q.inner.destroy(); this.pearls.splice(i, 1); continue;
        }
        if (q.p.y < -30) { q.p.destroy(); q.inner.destroy(); this.pearls.splice(i, 1); }
      }
    }

    popOut(o) { this.tweens.add({ targets: o, scale: o.scale * 1.8, alpha: 0, duration: 200, onComplete: () => o.destroy() }); }

    // body radius of a fish sprite (the art fills ~75% of its 128px frame)
    radius(scale) { return 40 * scale; }

    checkFish() {
      const p = this.player, ps = SIZES[this.level], pr = this.radius(ps);
      const mouthX = p.x + (p.flipX ? -1 : 1) * pr * 0.6;
      for (let i = this.fish.length - 1; i >= 0; i--) {
        const f = this.fish[i];
        if (f.ambient || !f.alive) continue;
        let hit;
        if (f.giant) {
          // capsule along the eel's body
          const x0 = f.spr.x - f.len, x1 = f.spr.x + f.len;
          const cx = clamp(p.x, x0, x1);
          hit = Math.hypot(p.x - cx, p.y - f.spr.y) < pr + 36;
        } else hit = Phaser.Math.Distance.Between(mouthX, p.y, f.spr.x, f.spr.y) < pr * 0.7 + this.radius(f.scale) * 0.85;
        if (!hit) continue;
        if (f.kind === "brown") {
          if (this.level >= 4) { this.eat(f, i); this.stats.puffers++; }
          else if (this.inv <= 0) { f.puff = 1; this.tweens.add({ targets: f.spr, scale: f.scale * 1.5, yoyo: true, duration: 180 }); this.hurt("Ouch! Spiky!"); }
          continue;
        }
        if (f.giant || f.scale > ps * 1.06) { if (this.inv <= 0) this.hurt(f.giant ? "Giant eel!" : "Gulp!"); continue; }
        if (f.scale < ps * 0.97) { this.eat(f, i); continue; }
        // about the same size: bounce off each other
        const ang = Math.atan2(p.y - f.spr.y, p.x - f.spr.x);
        this.vx += Math.cos(ang) * 260; this.vy += Math.sin(ang) * 260;
      }
    }

    eat(f, i) {
      f.alive = false;
      this.fish.splice(i, 1);
      this.stats.eaten++;
      if (f.kind === "grey") this.stats.eels++;
      this.combo++; this.comboT = 1.6;
      this.stats.maxCombo = Math.max(this.stats.maxCombo, this.combo);
      const mult = Math.min(5, 1 + Math.floor(this.combo / 3));
      const pts = Math.round((20 + f.scale * 60) * (this.level + 1) * mult / 2) * 2;
      this.addScore(pts, f.spr.x, f.spr.y - 30, mult > 1 ? "#ffcf4a" : "#ffffff");
      if (mult > 1) { this.comboText.setText(`Feeding frenzy x${mult}`).setAlpha(1); }
      Kit.sfx(this, this.combo % 2 ? "eat" : "eat2", { volume: 0.6, rate: 1 + Math.min(this.combo, 8) * 0.04 });
      Arcade.vibrate(10);
      // chomp: the fish leaves a sinking skeleton (or just bubbles)
      const sx = f.spr.x, sy = f.spr.y, flip = f.spr.flipX;
      f.spr.destroy();
      if (SKELETON[f.kind]) {
        const sk = this.add.image(sx, sy, "f", F(`fish_${f.kind}_skeleton`)).setScale(f.scale).setFlipX(flip).setDepth(14);
        this.tweens.add({ targets: sk, y: sy + 90, alpha: 0, angle: flip ? 30 : -30, duration: 1100, ease: "Quad.In", onComplete: () => sk.destroy() });
      }
      for (let k = 0; k < 4; k++) {
        const b = this.add.image(sx, sy, "f", F("bubble_b")).setScale(rand(0.2, 0.35)).setDepth(14);
        this.tweens.add({ targets: b, x: sx + rand(-30, 30), y: sy - rand(40, 90), alpha: 0, duration: rand(400, 700), onComplete: () => b.destroy() });
      }
      this.tweens.add({ targets: this.player, scaleX: SIZES[this.level] * 1.12 * (1), scaleY: SIZES[this.level] * 0.92, yoyo: true, duration: 90 });
      this.feed(f.scale / SIZES[this.level]);
      Arcade.trophies.report("fish", { type: "eat", kind: f.kind, combo: this.combo, eaten: this.stats.eaten });
    }

    feed(amount) {
      if (this.level >= SIZES.length - 1) { this.refreshHud(); return; }
      this.mass += amount;
      if (this.mass >= NEED[this.level]) {
        this.mass = 0; this.level++;
        Kit.sfx(this, "grow", { volume: 0.7 });
        this.tweens.add({ targets: this.player, scale: SIZES[this.level], duration: 400, ease: "Back.Out" });
        this.banner(this.level >= SIZES.length - 1 ? "OCEAN KING!" : `You grew: ${NAMES[this.level]}!`, "#ffcf4a");
        Arcade.trophies.report("fish", { type: "grow", level: this.level + 1 });
      }
      this.refreshHud();
    }

    addScore(n, x, y, color) {
      this.score += n;
      Kit.floatText(this, x, y, "+" + n, color || "#ffffff", 28);
      this.refreshHud();
    }

    hurt(msg) {
      this.lives--;
      this.combo = 0; this.comboText.setAlpha(0);
      Kit.sfx(this, "hurt", { volume: 0.8 });
      Arcade.vibrate([40, 30, 60]);
      this.cameras.main.shake(220, 0.01);
      this.cameras.main.flash(180, 255, 120, 120);
      Kit.floatText(this, this.player.x, this.player.y - 60, msg, "#ff6b6b", 32);
      this.refreshHud();
      if (this.lives <= 0) return this.gameOver();
      this.inv = 2.2;
      // knocked back toward the middle
      const ang = Math.atan2(H / 2 - this.player.y, W / 2 - this.player.x);
      this.vx = Math.cos(ang) * 500; this.vy = Math.sin(ang) * 500;
    }

    // ---------------- End ----------------
    gameOver() {
      if (this.state === "over") return;
      this.state = "over";
      if (this.pauseBtn) this.pauseBtn.setVisible(false);
      this.player.setFrame(F("fish_orange_skeleton")).setAlpha(1);
      this.tweens.add({ targets: this.player, y: H - SEABED - 20, angle: 160, duration: 1200, ease: "Quad.In" });
      const newBest = this.score > 0 && store.best("best", this.score);
      if (newBest) this.best = this.score;
      store.set("plays", store.get("plays", 0) + 1);
      store.set("totalEaten", store.get("totalEaten", 0) + this.stats.eaten);
      Arcade.trophies.report("fish", { type: "over", score: this.score, level: this.level + 1, eaten: this.stats.eaten, combo: this.stats.maxCombo, puffers: this.stats.puffers, eels: this.stats.eels, pearls: this.stats.pearls });
      this.time.delayedCall(900, () => {
        Kit.stopMusic();
        Kit.sfx(this, newBest ? "record" : "gameover", { volume: 0.7 });
        Kit.results(this, {
          title: newBest ? "New Best!" : "Fish food!",
          badge: this.level >= SIZES.length - 1 ? "You were the Ocean King!" : null,
          lines: [["Score", this.score.toLocaleString()], ["Grew to", NAMES[this.level]], ["Fish eaten", String(this.stats.eaten)], ["Best frenzy", "x" + Math.min(5, 1 + Math.floor(this.stats.maxCombo / 3))], ["Best", this.best.toLocaleString()]],
          buttons: [
            { label: "Swim again", color: "green", icon: "return", sfx: "ui-confirm", onClick: () => { Kit.music(this, "music", 0.4); this.scene.restart({ skipTitle: true }); } },
            { label: "Menu", color: "blue", icon: "menuGrid", onClick: () => { Kit.music(this, "music", 0.4); this.scene.restart({ skipTitle: false }); } },
          ],
        });
      });
    }
  }

  window.__fish = { SIZES, NEED };
  Kit.boot({ id: "fish", orientation: "landscape", width: W, height: H, backgroundColor: "#1d5f9e", scenes: [Preload, Sea] });
})();
