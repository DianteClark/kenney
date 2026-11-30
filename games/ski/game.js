/* Slope Rush – endless downhill skier with a yeti on your tail (Kenney Tiny Ski). Portrait. */
(function () {
  "use strict";
  let W = 720, H = 1280;
  const store = Arcade.store("ski");
  const rand = Phaser.Math.FloatBetween, irand = Phaser.Math.Between, clamp = Phaser.Math.Clamp, pick = Phaser.Utils.Array.GetRandom;
  const S = 4;                 // pixel-art scale: 16px tiles → 64px
  const PX_PER_M = 32;         // half a tile per metre
  // Tiny Ski tile ids (mapped from the numbered sheet)
  const T = {
    snow: 5, tracks: [58, 59],
    trees: [6, 18, 30], rock: 81, snowman: 69, deer: [19, 7],
    flagRed: 20, flagBlue: 21, ramp: [62, 63], boost: [22, 23], fenceRed: 10, fenceBlue: 11,
    pylon: 42, cable: [43, 44, 45, 46], chair: 66,
    skiers: [[70, 71], [82, 83]], yeti: [78, 79, 80],
  };
  const SKIERS = [{ name: "Juniper", need: 0 }, { name: "Frost", need: 1500 }];
  const YETI_AT = 2000;
  const SLALOM_GATES = 30, MISS_PENALTY = 3;        // metres before the yeti joins in

  // pixel font from the sheet: digits 84-93, ":" 94, A-Z 96-121, "!" 122, "." 131
  function glyph(ch) {
    if (ch >= "0" && ch <= "9") return 84 + (ch.charCodeAt(0) - 48);
    if (ch >= "A" && ch <= "Z") return 96 + (ch.charCodeAt(0) - 65);
    return { ":": 94, "!": 122, "#": 123, "$": 124, "%": 125, "+": 126, "-": 127, "=": 130, ".": 131 }[ch];
  }
  function pixText(scene, str, x, y, scale, origin) {
    const c = scene.add.container(x, y);
    c.setText = (s) => {
      c.removeAll(true);
      const chars = String(s).toUpperCase().split("");
      const adv = 14 * scale;
      const w = chars.length * adv;
      const ox = origin === "left" ? 0 : origin === "right" ? -w : -w / 2;
      chars.forEach((ch, i) => {
        const f = glyph(ch);
        if (f == null) return;
        c.add(scene.add.image(ox + i * adv + adv / 2, 0, "ski", f).setScale(scale));
      });
      c.textWidth = w;
      return c;
    };
    return c.setText(str);
  }

  // ------------------------------------------------------------------
  class Preload extends Phaser.Scene {
    constructor() { super("Preload"); }
    preload() {
      Kit.preloadShared(this);
      this.load.spritesheet("ski", "assets/ski.png", { frameWidth: 16, frameHeight: 16, spacing: 1 }); // spaced sheet: no edge bleeding
      ["gate", "jump", "crash", "roar", "caught", "trick", "land", "boost", "swoosh", "record", "gameover", "music"].forEach((k) => this.load.audio(k, `assets/${k}.mp3`));
    }
    create() {
      this.textures.get("ski").setFilter(Phaser.Textures.FilterMode.NEAREST);
      this.anims.create({ key: "yeti-run", frames: [78, 79].map((f) => ({ key: "ski", frame: f })), frameRate: 6, repeat: -1 });
      this.scene.start("Game");
    }
  }

  // ------------------------------------------------------------------
  class Game extends Phaser.Scene {
    constructor() { super("Game"); }
    init(data) { this.skipTitle = !!(data && data.skipTitle); }

    create() {
      W = this.scale.width; H = this.scale.height;
      this.state = "title";
      this.best = store.get("best", 0);
      this.skierIdx = Math.min(store.get("skier", 0), SKIERS.length - 1);
      if (this.best < SKIERS[this.skierIdx].need) this.skierIdx = 0;
      this.objs = []; this.trail = []; this.gates = [];
      this.dist = 0; this.score = 0; this.lives = 3; this.combo = 0;
      this.mode = store.get("mode", "endless");
      this.slalom = { spawned: 0, passed: 0, missed: 0, t: 0, done: false }; this.finishY = null;
      this.stats = { gates: 0, bestCombo: 0, jumps: 0, spins: 0, crashes: 0, crashFreeTo: 0, yetiSince: null };
      this.v = 0; this.heading = 0; this.air = 0; this.inv = 0; this.boost = 0; this.fallen = 0; this.spin = 0; this.lanes = [];
      this.corridor = W / 2; this.row = 0;

      this.cameras.main.setBackgroundColor(0xf3f8ff);
      this.ground = this.add.tileSprite(0, 0, W, H, "ski", 5).setOrigin(0).setTileScale(S, S).setDepth(-20);
      this.trailG = this.add.graphics().setDepth(-5);
      this.layer = this.add.layer().setDepth(0);
      this.skierY = Math.round(H * 0.3);
      this.shadow = this.add.ellipse(W / 2, this.skierY + 26, 44, 14, 0x9ab4d6, 0.6).setDepth(9).setVisible(false);
      this.skier = this.add.image(W / 2, this.skierY, "ski", T.skiers[this.skierIdx][0]).setScale(S).setDepth(10);
      this.yeti = this.add.sprite(W / 2, -200, "ski", 78).setScale(S * 1.15).setDepth(11).setVisible(false);
      this.yetiGap = null;

      // pre-fill the slope below the skier
      this.spawnY = this.skierY + 260;
      while (this.spawnY < H + 300) this.spawnRow(true);

      Kit.onResize(this, (w, h) => {
        W = w; H = h;
        this.ground.setSize(w, h);
        this.skierY = Math.round(h * 0.3);
        this.skier.y = this.skierY;
      });
      this.keys = this.input.keyboard ? this.input.keyboard.addKeys("LEFT,RIGHT,A,D") : null;
      Kit.music(this, "music", 0.4);
      Kit.fadeIn(this);
      if (this.skipTitle) this.startRun(); else this.buildTitle();
    }

    // ---------------- Title ----------------
    buildTitle() {
      const ui = this.titleUI = this.add.container(0, 0).setDepth(100);
      const C = this.add.container(W / 2, 0); Kit.anchor(this, C, 0.5, 0); ui.add(C);
      const t1 = pixText(this, "SLOPE", 0, 380, 7);
      const t2 = pixText(this, "RUSH", 0, 500, 7);
      t2.list.forEach((im) => im.setTint(0xff7b5c));
      C.add([t1, t2]); Kit.popIn(this, t1); Kit.popIn(this, t2, 120);
      this.titleSkier = this.add.image(0, 700, "ski", T.skiers[this.skierIdx][0]).setScale(S * 1.6);
      this.tweens.add({ targets: this.titleSkier, angle: { from: -10, to: 10 }, yoyo: true, repeat: -1, duration: 700, ease: "Sine.InOut" });
      const left = Kit.iconButton(this, -200, 700, "left", { size: 76, color: "blue", sfx: "ui-select", onClick: () => this.pickSkier(-1) });
      const right = Kit.iconButton(this, 200, 700, "right", { size: 76, color: "blue", sfx: "ui-select", onClick: () => this.pickSkier(1) });
      this.sName = Kit.text(this, 0, 820, "", 38, "#2b3a66");
      this.sPerk = Kit.text(this, 0, 866, "", 22, "#5a6e9e");
      this.lock = this.add.image(0, 700, "icon-locked").setScale(1.1).setVisible(false);
      C.add([this.titleSkier, left, right, this.sName, this.sPerk, this.lock]);
      this.playBtn = Kit.button(this, 0, 0, { label: "Drop in", color: "green", icon: "right", w: 360, h: 100, size: 38, sfx: "ui-confirm", onClick: () => this.startRun() });
      Kit.anchor(this, this.playBtn, 0.5, 0, 1, -250);
      const help = Kit.text(this, 0, 0, this.best ? `Best  ${this.best.toLocaleString()} m` : "Hold left or right to carve. Watch for the yeti!", 24, "#2b3a66", { wordWrap: { width: W - 80 } });
      Kit.anchor(this, help, 0.5, 0, 1, -160);
      ui.add([this.playBtn, help]);
      const modeBtns = ["endless", "slalom"].map((m, i) => {
        const b = Kit.button(this, 0, 0, { label: m === "endless" ? "Endless" : "Slalom", color: this.mode === m ? "yellow" : "grey", w: 200, h: 66, size: 22, sfx: "ui-select",
          onClick: () => { this.mode = m; store.set("mode", m); modeBtns.forEach((q, k) => q.bg.setTexture(`ui-rectangle-${["endless", "slalom"][k] === m ? "yellow" : "grey"}`)); help.setText(this.modeHelp()); } });
        Kit.anchor(this, b, 0.5, (i - 0.5) * 214, 1, -352);
        ui.add(b); return b;
      });
      help.setText(this.modeHelp());
      ui.add(Kit.iconButton(this, 56, 56, "home", { size: 72, color: "grey", sfx: "ui-back", onClick: () => Arcade.home() }));
      ui.add(Kit.anchor(this, Kit.settingToggle(this, 0, 56, "sound", { size: 72, color: "grey" }), 1, -140));
      ui.add(Kit.anchor(this, Kit.settingToggle(this, 0, 56, "music", { size: 72, color: "grey" }), 1, -56));
      this.skier.setVisible(false);
      this.refreshSkier();
    }

    modeHelp() {
      if (this.mode === "slalom") { const b = store.get("slalomBest", null); return b ? `Best slalom  ${b.toFixed(1)} s` : `${SLALOM_GATES} gates against the clock. Missed gate +${MISS_PENALTY} s`; }
      return this.best ? `Best  ${this.best.toLocaleString()} m` : "Hold left or right to carve. Watch for the yeti!";
    }

    pickSkier(d) {
      this.skierIdx = (this.skierIdx + d + SKIERS.length) % SKIERS.length;
      this.refreshSkier();
    }

    refreshSkier() {
      const s = SKIERS[this.skierIdx], locked = this.best < s.need;
      this.titleSkier.setFrame(T.skiers[this.skierIdx][0]).setTint(locked ? 0x2b3a66 : 0xffffff);
      this.skier.setFrame(T.skiers[this.skierIdx][0]);
      this.lock.setVisible(locked);
      this.sName.setText(s.name);
      this.sPerk.setText(locked ? `Ski ${s.need.toLocaleString()} m to unlock` : "Ready to shred");
      this.playBtn.setEnabled(!locked);
      if (!locked) store.set("skier", this.skierIdx);
    }

    startRun() {
      if (this.state === "play") return;
      if (this.titleUI) { const ui = this.titleUI; this.titleUI = null; this.tweens.add({ targets: ui, alpha: 0, duration: 200, onComplete: () => ui.destroy(true) }); }
      this.state = "play";
      this.skier.setVisible(true).setFrame(T.skiers[this.skierIdx][0]);
      this.v = 160;
      this.buildHud();
      if (this.mode === "slalom") this.lifeIcons.forEach((l) => l.setVisible(false));
      Kit.sfx(this, "swoosh", { volume: 0.6 });
    }

    buildHud() {
      const hud = this.hud = this.add.container(0, 0).setDepth(1000);
      this.distText = pixText(this, "0M", 0, 64, 3.2);
      Kit.anchor(this, this.distText, 0.5, 0, 0, 64);
      this.scoreText = pixText(this, "0", 0, 0, 1.8);
      Kit.anchor(this, this.scoreText, 0.5, 0, 0, 112);
      this.lifeIcons = [0, 1, 2].map((i) => this.add.image(46 + i * 52, 56, "ski", T.skiers[this.skierIdx][0]).setScale(2.6));
      this.comboText = Kit.text(this, 0, 0, "", 26, "#e5534b");
      Kit.anchor(this, this.comboText, 0.5, 0, 0, 160);
      this.yetiWarn = this.add.container(0, 0).setVisible(false);
      this.yetiIcon = this.add.image(0, 0, "ski", 80).setScale(3);
      this.yetiBar = this.add.rectangle(36, 0, 120, 12, 0xe5534b).setOrigin(0, 0.5);
      this.yetiWarn.add([this.add.rectangle(36, 0, 120, 12, 0x2b3a66, 0.2).setOrigin(0, 0.5), this.yetiBar, this.yetiIcon]);
      Kit.anchor(this, this.yetiWarn, 1, -230, 0, 56);
      hud.add([this.distText, this.scoreText, ...this.lifeIcons, this.comboText, this.yetiWarn]);
      Kit.fixToScreen(hud);
      this.pauseBtn = Kit.pauseControls(this, [1, -52], 52, { restart: () => this.scene.restart({ skipTitle: true }) });
    }

    // ---------------- Slope generation ----------------
    density() { return clamp(this.dist / (5000 * PX_PER_M) * 1, 0, 1); }

    addObj(frame, x, y, type, o) {
      o = o || {};
      const spr = this.add.image(x, y, "ski", frame).setScale(S * (o.scale || 1));
      if (o.flip) spr.setFlipX(true);
      this.layer.add(spr);
      const ob = Object.assign({ spr, type, r: 22, dy: 0, alive: true }, o);
      this.objs.push(ob);
      return ob;
    }

    spawnRow(safe) {
      const y = this.spawnY, d = this.density();
      this.row++;
      // a clear lane wanders down the slope so there is always a way through
      const prevLane = this.corridor;
      this.corridor = clamp(this.corridor + rand(-65, 65), 130, W - 130);
      const lane = this.corridor, half = 125 - 35 * d;
      this.lanes.push({ y, x: lane });
      // decoration first
      if (Math.random() < 0.06) { const tr = this.addObj(pick(T.tracks), rand(60, W - 60), y, "decor", { r: 0, dec: true }); tr.spr.setDepth(-10); }
      const sl = this.mode === "slalom" && this.state === "play";
      if (sl && !safe && this.slalom.spawned >= SLALOM_GATES) {
        // finish line: a row of flags with a clear lane, then open snow
        if (!this.slalom.finishRow) { this.slalom.finishRow = true; this.finishY = y; for (let fx = 40; fx < W; fx += 80) if (Math.abs(fx - lane) > 120) this.addObj(fx % 160 < 80 ? T.flagRed : T.flagBlue, fx, y, "decor", { r: 0, dec: true }); }
        this.spawnY += rand(120, 165); return;
      }
      if (!sl && !safe && this.row % 34 === 0) { this.liftRow(y); this.spawnY += 150; return; }
      if (sl && !safe && this.row % 3 === 1) { this.gateAt(lane, y, half + 20, true); this.slalom.spawned++; this.spawnY += rand(130, 160); return; }
      if (!sl && !safe && this.row % 11 === 5) this.gateAt(lane, y, half + 40);
      else if (!safe && this.row % 19 === 9) {
        this.addObj(T.ramp[0], lane - 32, y, "ramp", { r: 0, w: 128, h: 40 });
        this.addObj(T.ramp[1], lane + 32, y, "ramp-part", { r: 0, dec: true });
      } else if (!safe && this.row % 23 === 14) {
        this.addObj(T.boost[0], lane - 32, y, "boost", { r: 0, w: 128, h: 50 });
        this.addObj(T.boost[1], lane + 32, y, "boost-part", { r: 0, dec: true });
      }
      // obstacles, kept out of the lane
      const n = safe || sl ? irand(0, 1) : irand(1, 2 + Math.round(d * 2));
      for (let i = 0; i < n; i++) {
        let x, tries = 0;
        // keep clear of this row's lane AND the previous one, so the diagonal between them stays open
        const placed = this.rowPlaced || (this.rowPlaced = []);
        if (i === 0) placed.length = 0;
        const blocked = (px) => Math.abs(px - lane) < half || Math.abs(px - prevLane) < half || placed.some((q) => Math.abs(q - px) < 70);
        do { x = rand(30, W - 30); tries++; } while (blocked(x) && tries < 24);
        if (blocked(x)) continue;
        placed.push(x);
        const roll = Math.random(), oy = y + rand(-35, 35);
        if (roll < 0.62) this.addObj(pick(T.trees), x, oy, "tree", { r: 20, dy: 18 });
        else if (roll < 0.76) this.addObj(T.rock, x, oy, "rock", { r: 24, dy: 6 });
        else if (roll < 0.86) this.addObj(T.snowman, x, oy, "snowman", { r: 22, dy: 10 });
        else if (roll < 0.94 && !safe) {
          // fence: two net tiles side by side
          const f = Math.random() < 0.5 ? T.fenceRed : T.fenceBlue;
          if (!blocked(x + 64)) { this.addObj(f, x, oy, "fence", { r: 26, dy: 4 }); this.addObj(f, x + 64, oy, "fence", { r: 26, dy: 4 }); }
        } else if (!safe && this.dist > 300 * PX_PER_M) {
          const dir = Math.random() < 0.5 ? -1 : 1;
          this.addObj(T.deer[0], x, oy, "deer", { r: 22, dy: 8, vx: dir * rand(30, 55), flip: dir < 0 });
        }
      }
      this.spawnY += rand(120, 165);
    }

    gateAt(x, y, halfGap, sl) {
      const a = this.addObj(T.flagRed, x - halfGap, y, "flag", { r: 10, dy: 20 });
      const b = this.addObj(T.flagBlue, x + halfGap, y, "flag", { r: 10, dy: 20 });
      this.gates.push({ a, b, y, done: false, sl: !!sl });
    }

    liftRow(y) {
      // a chairlift crossing: cable overhead (harmless), pylons at the edges (solid)
      const deco = (f, x) => { const o = this.addObj(f, x, y, "decor", { r: 0, dec: true }); o.spr.setDepth(20).setAlpha(0.95); return o; };
      for (let x = 32; x < W + 64; x += 64) deco(T.cable[(x / 64) % 4 | 0], x);
      for (let x = 120; x < W - 60; x += 260) deco(T.chair, x + rand(-30, 30)).spr.setDepth(21);
      this.addObj(T.pylon, 40, y, "pylon", { r: 26 });
      this.addObj(T.pylon, W - 40, y, "pylon", { r: 26 });
    }

    // ---------------- Update ----------------
    steerInput() {
      if (this.__steer) return this.__steer; // test autopilot hook
      let dir = 0;
      const k = this.keys;
      if (k && (k.LEFT.isDown || k.A.isDown)) dir -= 1;
      if (k && (k.RIGHT.isDown || k.D.isDown)) dir += 1;
      for (const p of this.input.manager.pointers) {
        if (!p || !p.isDown) continue;
        if (p.y < 120 && p.x > W - 150) continue;
        dir += p.x < W / 2 ? -1 : 1;
      }
      return clamp(dir, -1, 1);
    }

    update(time, deltaMs) {
      const dt = Math.min(deltaMs, 50) / 1000;
      if (this.state !== "play" && this.state !== "dying") return;
      const vmax = 360 + Math.min(520, (this.dist / PX_PER_M) * 0.11);
      const dir = this.state === "play" && !this.fallen ? this.steerInput() : 0;

      // steering: hold to lean, let go to straighten
      const maxH = 1.15;
      if (this.air <= 0) {
        if (dir) this.heading = clamp(this.heading + dir * 3.4 * dt, -maxH, maxH);
        else this.heading *= Math.exp(-dt * 4.5);
      } else if (dir) this.spin += dir * 9 * dt;
      // speed: straight downhill is fast, carving hard bleeds speed
      const carve = Math.pow(Math.abs(Math.sin(this.heading)), 1.4);
      let target = (this.boost > 0 ? vmax * 1.35 : vmax) * (1 - 0.62 * carve);
      if (this.fallen > 0) target = 0;
      this.v += (target > this.v ? 240 : -520) * dt;
      if (Math.abs(this.v - target) < 10) this.v = target;
      this.v = Math.max(0, this.v);
      const vy = this.v * Math.cos(this.heading), vx = this.v * Math.sin(this.heading);
      this.skier.x = clamp(this.skier.x + vx * dt, 34, W - 34);
      this.dist += vy * dt;
      this.boost -= dt; this.inv -= dt;
      if (this.fallen > 0) { this.fallen -= dt; if (this.fallen <= 0) this.getUp(); }

      // scroll the world up
      this.ground.tilePositionY += (vy * dt) / S;
      for (const o of this.objs) {
        o.spr.y -= vy * dt;
        if (o.vx) {
          // deer bolt away from an approaching skier instead of wandering into them
          if (o.type === "deer" && !o.fled && o.spr.y > this.skierY && o.spr.y - this.skierY < 300 && Math.abs(o.spr.x - this.skier.x) < 160) {
            o.fled = true; o.vx = (o.spr.x >= this.skier.x ? 1 : -1) * 150; o.spr.setFlipX(o.vx < 0);
          }
          o.spr.x += o.vx * dt;
          if (o.spr.x < 20 || o.spr.x > W - 20) { if (o.fled) o.spr.x = clamp(o.spr.x, 20, W - 20); else { o.vx *= -1; o.spr.setFlipX(o.vx < 0); } }
        }
      }
      this.gates.forEach((g) => { g.y -= vy * dt; });
      this.lanes.forEach((l) => { l.y -= vy * dt; });
      while (this.lanes.length && this.lanes[0].y < -200) this.lanes.shift();
      this.spawnY -= vy * dt;
      while (this.spawnY < H + 300) this.spawnRow(false);
      this.objs = this.objs.filter((o) => { if (o.spr.y > -160) return true; o.spr.destroy(); return false; });

      this.updateAir(dt);
      this.checkHits();
      this.checkGates();
      this.updateTrail(dt, vy);
      this.updateSkierPose(dir);
      if (this.mode === "slalom") {
        if (this.state === "play") this.slalom.t += dt;
        if (this.finishY != null) this.finishY -= vy * dt;
        if (!this.slalom.done && this.slalom.passed >= SLALOM_GATES && this.finishY != null && this.finishY < this.skierY) { this.slalom.done = true; this.finishSlalom(); }
      } else this.updateYeti(dt, vy, vmax);
      this.updateHud();
    }

    updateSkierPose(dir) {
      const s = this.skier;
      if (this.fallen > 0) return;
      if (this.air > 0) { s.setRotation(this.spin); return; }
      s.setRotation(-this.heading * 0.55);
      // alternate the two frames while pushing, like poling
      const fr = T.skiers[this.skierIdx];
      s.setFrame(fr[(Math.floor(this.time.now / 160) % 2 === 0 || this.v < 150) && !dir ? 0 : 1]);
      s.setAlpha(this.inv > 0 ? (Math.floor(this.time.now / 90) % 2 ? 0.35 : 1) : 1);
    }

    updateAir(dt) {
      if (this.air <= 0) return;
      this.air -= dt;
      const t = 1 - this.air / this.airTotal;
      const lift = Math.sin(t * Math.PI);
      this.skier.setScale(S * (1 + 0.45 * lift));
      this.shadow.setVisible(true).setPosition(this.skier.x, this.skierY + 26 + lift * 26).setScale(1 - lift * 0.4);
      if (this.air <= 0) this.land();
    }

    land() {
      this.skier.setScale(S); this.shadow.setVisible(false);
      const turns = Math.abs(this.spin) / (Math.PI * 2);
      Kit.sfx(this, "land", { volume: 0.6 });
      let pts = 150, label = "BIG AIR!";
      if (turns >= 0.85) { pts += 400 * Math.round(turns); label = turns >= 1.8 ? "DOUBLE SPIN!" : "SPIN!"; this.stats.spins++; Kit.sfx(this, "trick", { volume: 0.7 }); }
      else if (turns > 0.25) { // landed sideways: wobble but keep going
        label = "SKETCHY!"; pts = 50;
      }
      this.spin = 0; this.skier.setRotation(0);
      this.addScore(pts, label);
    }

    hitbox(o) { return { x: o.spr.x, y: o.spr.y + o.dy, r: o.r }; }

    checkHits() {
      const sx = this.skier.x, sy = this.skierY + 10;
      for (const o of this.objs) {
        if (!o.alive || o.dec) continue;
        if (o.type === "ramp" || o.type === "boost") {
          if (Math.abs(o.spr.x + 32 - sx) < o.w / 2 && Math.abs(o.spr.y - sy) < o.h / 2) {
            if (o.type === "ramp" && this.air <= 0 && this.fallen <= 0) this.jump();
            if (o.type === "boost" && this.boost < 0.8) { this.boost = 1.6; this.v += 200; Kit.sfx(this, "boost", { volume: 0.6 }); Kit.floatText(this, sx, this.skierY - 60, "BOOST!", "#3aa8f0", 30); }
          }
          continue;
        }
        if (this.air > 0 || this.inv > 0 || this.fallen > 0 || o.type === "flag") continue;
        const h = this.hitbox(o);
        if ((h.x - sx) ** 2 + (h.y - sy) ** 2 < (h.r + 14) ** 2) { this.crash(o); return; }
      }
    }

    jump() {
      this.airTotal = this.air = 0.75 + Math.min(0.55, this.v / 1400);
      this.spin = 0;
      this.stats.jumps++;
      Kit.sfx(this, "jump", { volume: 0.7 });
      Arcade.vibrate(15);
    }

    checkGates() {
      for (const g of this.gates) {
        if (g.done || g.y > this.skierY) continue;
        g.done = true;
        const x0 = g.a.spr.x, x1 = g.b.spr.x, x = this.skier.x;
        if (x > x0 && x < x1) {
          this.combo++; this.stats.gates++; this.stats.bestCombo = Math.max(this.stats.bestCombo, this.combo);
          Kit.sfx(this, "gate", { volume: 0.6, rate: 1 + Math.min(this.combo, 10) * 0.04 });
          this.addScore(100 * Math.min(this.combo, 10), this.combo > 1 ? `GATE x${Math.min(this.combo, 10)}` : "GATE!");
          [g.a, g.b].forEach((f) => this.tweens.add({ targets: f.spr, scaleY: S * 1.2, yoyo: true, duration: 120 }));
        } else {
          if (this.combo) this.combo = 0;
          Kit.floatText(this, x, this.skierY - 60, g.sl ? `MISSED +${MISS_PENALTY}S` : "MISSED", "#e5534b", 26);
          if (g.sl) { this.slalom.missed++; Kit.sfx(this, "crash", { volume: 0.35, rate: 1.6 }); }
        }
        if (g.sl) this.slalom.passed++;
      }
      this.gates = this.gates.filter((g) => g.y > -100);
    }

    crash(o) {
      if (this.mode !== "slalom") this.lives--;
      this.stats.crashes++; this.combo = 0;
      this.fallen = 1.1; this.heading = 0;
      this.stats.crashFreeTo = Math.max(this.stats.crashFreeTo, this.dist);
      Kit.sfx(this, "crash", { volume: 0.8 });
      if (this.yetiGap != null) { this.yeti.stop(); this.time.delayedCall(150, () => Kit.sfx(this, "roar", { volume: 0.7, rate: 0.7 })); }
      Arcade.vibrate([40, 30, 60]);
      this.cameras.main.shake(180, 0.008);
      this.tweens.add({ targets: this.skier, angle: this.skier.angle + 360, duration: 600 });
      this.tweens.add({ targets: o.spr, angle: { from: -8, to: 8 }, yoyo: true, repeat: 2, duration: 60, onComplete: () => o.spr.setAngle(0) });
      if (o.type === "deer") { o.vx = (o.vx || 60) * 3; }
      if (this.lifeIcons[this.lives]) this.tweens.add({ targets: this.lifeIcons[this.lives], alpha: 0.2, scale: 2, duration: 250 });
      if (this.lives <= 0) { this.state = "dying"; this.time.delayedCall(900, () => this.gameOver("crash")); }
    }

    getUp() {
      this.skier.setAngle(0);
      this.inv = 1.4;
      const vmax = 360 + Math.min(520, (this.dist / PX_PER_M) * 0.11);
      this.v = this.yetiGap != null ? vmax * 0.75 : 120; // adrenaline when the yeti is near
    }

    updateTrail(dt, vy) {
      for (const p of this.trail) p.y -= vy * dt;
      if (this.air <= 0 && this.fallen <= 0 && this.v > 40) this.trail.push({ x: this.skier.x, y: this.skierY + 26, a: this.heading });
      while (this.trail.length > 70 || (this.trail.length && this.trail[0].y < -20)) this.trail.shift();
      const g = this.trailG.clear();
      for (const side of [-7, 7]) {
        g.lineStyle(3, 0xc2d6f0, 0.9).beginPath();
        let started = false;
        for (const p of this.trail) {
          const x = p.x + side * Math.cos(p.a), y = p.y + side * Math.sin(p.a) * 0.3;
          if (!started) { g.moveTo(x, y); started = true; } else g.lineTo(x, y);
        }
        g.strokePath();
      }
    }

    // ---------------- Yeti ----------------
    updateYeti(dt, vy, vmax) {
      const m = this.dist / PX_PER_M;
      if (this.yetiGap == null) {
        if (m < YETI_AT || this.state !== "play") return;
        this.yetiGap = this.skierY + 260;
        this.stats.yetiSince = m;
        Kit.sfx(this, "roar", { volume: 0.9, rate: 0.6 });
        Arcade.vibrate([60, 40, 60]);
        const t = Kit.text(this, W / 2, H * 0.48, "THE YETI IS AWAKE!", 44, "#e5534b").setStroke("#ffffff", 10).setDepth(1200).setScrollFactor(0);
        this.tweens.add({ targets: t, alpha: 0, delay: 1800, duration: 400, onComplete: () => t.destroy() });
        this.yeti.setVisible(true).play("yeti-run");
        this.yetiWarn.setVisible(true);
      }
      // the yeti runs just under your top speed: carve too hard or crash and he closes in
      // while you're down he stops to roar; afterwards you get an adrenaline burst (see getUp)
      const yetiSpeed = this.fallen > 0 ? vy : vmax * 0.9;
      if (this.fallen > 0) this.yeti.setFrame(80); else if (!this.yeti.anims.isPlaying) this.yeti.play("yeti-run");
      this.yetiGap = Math.min(this.skierY + 420, this.yetiGap + (vy - yetiSpeed) * dt);
      this.yeti.y = this.skierY - this.yetiGap;
      this.yeti.x += clamp(this.skier.x - this.yeti.x, -280 * dt, 280 * dt);
      this.yeti.setFlipX(this.skier.x < this.yeti.x);
      const near = clamp(1 - (this.yetiGap - 40) / (this.skierY + 380), 0, 1);
      this.yetiBar.width = 120 * near;
      this.yetiIcon.setScale(3 + near * 0.8 * Math.abs(Math.sin(this.time.now / 120)));
      if (this.yetiGap <= 40 && this.state === "play") this.caught();
    }

    caught() {
      this.state = "dying";
      this.yeti.stop().setFrame(80);
      Kit.sfx(this, "roar", { volume: 1, rate: 0.5 });
      Kit.sfx(this, "caught", { volume: 0.8 });
      Arcade.vibrate([80, 40, 120]);
      this.cameras.main.shake(400, 0.015);
      this.tweens.add({ targets: this.yeti, x: this.skier.x, y: this.skierY - 10, duration: 200 });
      this.tweens.add({ targets: this.skier, scale: 0, angle: 540, delay: 200, duration: 400 });
      this.time.delayedCall(1100, () => this.gameOver("yeti"));
    }

    addScore(n, label) {
      this.score += n;
      if (label) Kit.floatText(this, this.skier.x, this.skierY - 70, `${label} +${n}`, "#2b3a66", 28);
    }

    updateHud() {
      if (this.mode === "slalom") {
        const t = this.slalom.t + this.slalom.missed * MISS_PENALTY, str = t.toFixed(1);
        if (str !== this.lastM) { this.lastM = str; this.distText.setText(str); }
        const g = `GATE ${Math.min(SLALOM_GATES, this.slalom.passed + 1)}:${SLALOM_GATES}`;
        if (g !== this.lastSc) { this.lastSc = g; this.scoreText.setText(g); }
        this.comboText.setText(this.slalom.missed ? `Missed ${this.slalom.missed}  (+${this.slalom.missed * MISS_PENALTY} s)` : "");
        return;
      }
      const m = Math.floor(this.dist / PX_PER_M);
      if (m !== this.lastM) { this.lastM = m; this.distText.setText(m + "M"); }
      const sc = this.score + m;
      if (sc !== this.lastSc) { this.lastSc = sc; this.scoreText.setText(sc + " PTS"); }
      this.comboText.setText(this.combo > 1 ? `Gate streak x${this.combo}` : "");
    }

    finishSlalom() {
      this.state = "over";
      if (this.pauseBtn) this.pauseBtn.setVisible(false);
      const raw = this.slalom.t, total = raw + this.slalom.missed * MISS_PENALTY;
      const newBest = store.best("slalomBest", +total.toFixed(1), true);
      Arcade.trophies.report("ski", { type: "slalom", time: total, missed: this.slalom.missed, crashes: this.stats.crashes });
      this.tweens.add({ targets: this, v: 0, duration: 900 });
      Kit.stopMusic();
      Kit.sfx(this, newBest ? "record" : "gate", { volume: 0.8 });
      this.time.delayedCall(700, () => Kit.results(this, {
        title: "Finish!",
        stars: total < 50 ? 3 : total < 62 ? 2 : 1,
        badge: newBest ? "New slalom record!" : this.slalom.missed === 0 ? "Clean run!" : null,
        lines: [["Time", `${raw.toFixed(1)} s`], ["Missed gates", `${this.slalom.missed}  (+${this.slalom.missed * MISS_PENALTY} s)`], ["Total", `${total.toFixed(1)} s`], ["Record", `${store.get("slalomBest", total).toFixed(1)} s`]],
        buttons: [
          { label: "Ski again", color: "green", icon: "return", sfx: "ui-confirm", onClick: () => { Kit.music(this, "music", 0.4); this.scene.restart({ skipTitle: true }); } },
          { label: "Menu", color: "blue", icon: "menuGrid", onClick: () => { Kit.music(this, "music", 0.4); this.scene.restart({ skipTitle: false }); } },
        ],
      }));
    }

    // ---------------- End ----------------
    gameOver(how) {
      if (this.state === "over") return;
      this.state = "over";
      if (this.pauseBtn) this.pauseBtn.setVisible(false);
      const m = Math.floor(this.dist / PX_PER_M), total = this.score + m;
      const before = SKIERS.filter((s) => this.best >= s.need).length;
      const newBest = m > 0 && store.best("best", m);
      if (newBest) this.best = m;
      store.best("bestScore", total);
      const unlocked = SKIERS.filter((s) => this.best >= s.need).length > before;
      const crashFree = this.stats.crashes ? this.stats.crashFreeTo / PX_PER_M : m;
      Arcade.trophies.report("ski", { type: "over", meters: m, score: total, gates: this.stats.gates, streak: this.stats.bestCombo, jumps: this.stats.jumps, spins: this.stats.spins,
        crashFree: Math.floor(crashFree), yetiEscape: this.stats.yetiSince == null ? 0 : Math.floor(m - this.stats.yetiSince) });
      Kit.stopMusic();
      Kit.sfx(this, newBest ? "record" : "gameover", { volume: 0.7 });
      Kit.results(this, {
        title: how === "yeti" ? "Yeti snack!" : "Wipeout!",
        topImage: { key: "ski", frame: how === "yeti" ? 80 : T.skiers[this.skierIdx][0], scale: 5, space: 70 },
        badge: unlocked ? "New skier unlocked!" : newBest ? "New best distance!" : null,
        lines: [["Distance", `${m.toLocaleString()} m`], ["Score", total.toLocaleString()], ["Gates", `${this.stats.gates}  (best streak ${this.stats.bestCombo})`], ["Best", `${this.best.toLocaleString()} m`]],
        buttons: [
          { label: "Ski again", color: "green", icon: "return", sfx: "ui-confirm", onClick: () => { Kit.music(this, "music", 0.4); this.scene.restart({ skipTitle: true }); } },
          { label: "Menu", color: "blue", icon: "menuGrid", onClick: () => { Kit.music(this, "music", 0.4); this.scene.restart({ skipTitle: false }); } },
        ],
      });
    }
  }

  window.__ski = { PX_PER_M, YETI_AT };
  Kit.boot({ id: "ski", orientation: "portrait", width: W, height: H, backgroundColor: "#f3f8ff", scenes: [Preload, Game] });
})();
