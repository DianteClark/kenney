/* Kenney Arcade – shared Phaser helpers: boot, buttons, audio, pause menu, results. */
(function () {
  "use strict";
  const A = window.Arcade;
  const U = A.root + "shared/";
  const COLORS = ["blue", "green", "red", "yellow", "grey"];
  const SHAPES = ["rectangle", "square", "round"];
  const ICONS = ("pause home audioOn audioOff musicOn musicOff return gear trophy star phone right left up down " +
    "checkmark cross locked question information exitLeft next previous menuGrid fastForward medal1 target plus minus zoom wrench power exclamation").split(" ");
  const SFX = ["click", "tap", "confirm", "back", "select", "error", "open", "close", "toggle"];
  const TEXT_ON = { blue: "#ffffff", green: "#ffffff", red: "#ffffff", yellow: "#4a3500", grey: "#2b2f44" };

  const Kit = { scale: 1, font: "KFuture", fontNarrow: "KFutureNarrow", game: null };
  const s = (n) => Math.round(n * Kit.scale);
  Kit.s = s;

  Kit.style = function (size, color, extra) {
    return Object.assign({ fontFamily: Kit.font, fontSize: s(size) + "px", color: color || "#ffffff", align: "center" }, extra || {});
  };

  Kit.text = function (scene, x, y, str, size, color, extra) {
    return scene.add.text(x, y, str, Kit.style(size, color, extra)).setOrigin(0.5);
  };

  // ---------- Loading ----------
  Kit.preloadShared = function (scene) {
    const L = scene.load;
    COLORS.forEach((c) => SHAPES.forEach((sh) => L.image(`ui-${sh}-${c}`, `${U}ui/btn_${sh}_${c}.png`)));
    ICONS.forEach((i) => L.image("icon-" + i, `${U}ui/i_${i}.png`));
    SFX.forEach((k) => L.audio("ui-" + k, `${U}sfx/${k}.mp3`));
    L.image("mc-pad", `${U}mc/stick_pad.png`);
    L.image("mc-nub", `${U}mc/stick_nub.png`);
    L.image("mc-btn", `${U}mc/button_circle.png`);
    const bar = document.querySelector(".boot-loader .bar i");
    L.on("progress", (p) => { if (bar) bar.style.width = Math.round(p * 100) + "%"; });
    L.once("complete", () => {
      const el = document.querySelector(".boot-loader");
      if (el) { el.classList.add("done"); setTimeout(() => el.remove(), 400); }
    });
  };

  // ---------- Audio ----------
  Kit.sfx = function (scene, key, cfg) {
    if (!A.settings.get("sound") || !scene || !scene.sound) return;
    try { if (scene.cache.audio.exists(key)) scene.sound.play(key, cfg); } catch (e) { /* ignore */ }
  };

  let musicObj = null, musicKey = null;
  Kit.music = function (scene, key, volume) {
    if (musicObj && musicKey === key) {
      if (A.settings.get("music") && !musicObj.isPlaying) musicObj.play();
      return;
    }
    Kit.stopMusic();
    if (!scene.cache.audio.exists(key)) return;
    musicKey = key;
    musicObj = scene.sound.add(key, { loop: true, volume: volume == null ? 0.4 : volume });
    if (A.settings.get("music")) musicObj.play();
  };
  Kit.stopMusic = function () {
    if (musicObj) { musicObj.stop(); musicObj.destroy(); }
    musicObj = null; musicKey = null;
  };
  window.addEventListener("arcade:settings", (e) => {
    if (e.detail.key !== "music" || !musicObj) return;
    if (e.detail.value) { if (!musicObj.isPlaying) musicObj.play(); } else musicObj.stop();
  });

  // ---------- Buttons ----------
  /**
   * Make `hit` behave like a phone button: press on it, lift anywhere near it = click.
   * The press animation moves `visual` (which may contain `hit`), so we judge the release against
   * the button's footprint captured at press time, padded for fat fingers, instead of the live
   * hit area (which used to make taps near the top edge silently fail).
   */
  function pressable(scene, hit, visual, onClick, sound) {
    let down = null, baseY = visual.y, baseScale = visual.scaleX;
    const restore = () => { visual.y = baseY; visual.setScale(baseScale); };
    hit.setInteractive({ useHandCursor: true });
    hit.on("pointerdown", (p) => {
      if (down) return;
      const fixed = hit.scrollFactorX === 0;
      const r = hit.getBounds(); const pad = s(26);
      down = { id: p.id, fixed, r: new Phaser.Geom.Rectangle(r.x - pad, r.y - pad, r.width + pad * 2, r.height + pad * 2) };
      baseY = visual.y; baseScale = visual.scaleX; // read now: the button may still have been popping in
      visual.y = baseY + s(4); visual.setScale(baseScale * 0.97);
    });
    const up = (p) => {
      if (!down || p.id !== down.id) return;
      const d = down; down = null; restore();
      const cam = scene.cameras.main;
      const x = d.fixed ? p.x : p.x + cam.scrollX, y = d.fixed ? p.y : p.y + cam.scrollY;
      if (!d.r.contains(x, y) || !hit.input || !hit.input.enabled) return;
      if (sound !== false) Kit.sfx(scene, sound || "ui-click");
      A.vibrate(8);
      if (onClick) onClick();
    };
    const cancel = () => { if (down) { down = null; restore(); } };
    scene.input.on("pointerup", up);
    scene.input.on("pointerupoutside", up);
    scene.events.on("pause", cancel);
    const off = () => { scene.input.off("pointerup", up); scene.input.off("pointerupoutside", up); scene.events.off("pause", cancel); };
    hit.once("destroy", off);
    scene.events.once("shutdown", off);
  }

  Kit.tappable = pressable;

  /** Text button built from the UI Pack depth buttons (nine-sliced). */
  Kit.button = function (scene, x, y, o) {
    const w = o.w ? s(o.w) : s(300), h = o.h ? s(o.h) : s(84);
    const color = o.color || "blue";
    const c = scene.add.container(x, y);
    const face = scene.add.container(0, 0);
    const bg = scene.add.nineslice(0, 0, `ui-rectangle-${color}`, undefined, w, h, 18, 18, 16, 22);
    face.add(bg);
    const label = Kit.text(scene, 0, -s(3), o.label || "", o.size || 30, o.textColor || TEXT_ON[color]);
    if (o.icon) {
      const ic = scene.add.image(0, -s(3), "icon-" + o.icon);
      ic.setDisplaySize(h * 0.5, h * 0.5);
      if (color === "yellow" || color === "grey") ic.setTint(0x3a3a3a);
      const gap = s(10), total = ic.displayWidth + gap + label.width;
      ic.x = -total / 2 + ic.displayWidth / 2;
      label.x = ic.x + ic.displayWidth / 2 + gap + label.width / 2;
      face.add(ic);
      c.icon = ic;
    }
    face.add(label);
    c.add(face);
    c.setSize(w, h);
    pressable(scene, bg, face, o.onClick, o.sfx);
    c.label = label; c.bg = bg;
    c.setEnabled = (on) => { on ? bg.setInteractive() : bg.disableInteractive(); c.setAlpha(on ? 1 : 0.45); };
    return c;
  };

  /** Square/round icon button. */
  Kit.iconButton = function (scene, x, y, icon, o) {
    o = o || {};
    const size = s(o.size || 76), color = o.color || "blue";
    const c = scene.add.container(x, y);
    const face = scene.add.container(0, 0);
    const bg = scene.add.nineslice(0, 0, `ui-${o.round ? "round" : "square"}-${color}`, undefined, size, size, 18, 18, 16, 22);
    const ic = scene.add.image(0, -s(3), "icon-" + icon).setDisplaySize(size * 0.56, size * 0.56);
    if (color === "yellow" || color === "grey") ic.setTint(0x3a3a3a);
    face.add([bg, ic]);
    c.add(face);
    c.setSize(size, size);
    pressable(scene, bg, face, o.onClick, o.sfx);
    c.setIcon = (k) => ic.setTexture("icon-" + k);
    c.icon = ic; c.bg = bg;
    return c;
  };

  /** Sound / music toggles that stay in sync with the shared settings. */
  Kit.settingToggle = function (scene, x, y, key, o) {
    const on = key === "sound" ? "audioOn" : "musicOn", off = key === "sound" ? "audioOff" : "musicOff";
    const btn = Kit.iconButton(scene, x, y, A.settings.get(key) ? on : off, Object.assign({}, o, {
      sfx: false,
      onClick: () => {
        const v = A.settings.toggle(key);
        btn.setIcon(v ? on : off);
        if (v) Kit.sfx(scene, "ui-toggle");
      },
    }));
    return btn;
  };

  // ---------- Responsive layout (Scale.EXPAND) ----------
  function place(scene, a) {
    const [o, fx, ox, fy, oy] = a;
    if (!o.scene) return; // destroyed
    if (fx != null) o.x = fx * scene.scale.width + ox;
    if (fy != null) o.y = fy * scene.scale.height + oy;
  }
  /** Keep obj at (fx * width + ox, fy * height + oy). Pass null to leave an axis alone. */
  Kit.anchor = function (scene, obj, fx, ox, fy, oy) {
    if (!scene._anchors) {
      scene._anchors = [];
      scene.events.once("shutdown", () => { scene._anchors = null; });
    }
    const a = [obj, fx, ox || 0, fy, oy || 0];
    scene._anchors.push(a);
    place(scene, a);
    return obj;
  };
  Kit.relayout = function (scene) { (scene._anchors || []).forEach((a) => place(scene, a)); };
  Kit.onResize = function (scene, fn) {
    const h = (gs) => fn(gs.width, gs.height);
    scene.scale.on("resize", h);
    scene.events.once("shutdown", () => scene.scale.off("resize", h));
    scene.events.once("destroy", () => scene.scale.off("resize", h));
  };

  // ---------- Floating virtual joystick (Mobile Controls pack) ----------
  /**
   * Kit.stick(scene, { side: "left"|"right"|"any", radius, fixed: [x,y] (optional) })
   * Returns { x, y, mag, angle, active } updated live (x/y in -1..1).
   */
  Kit.stick = function (scene, o) {
    o = o || {};
    const R = s(o.radius || 90);
    const st = { x: 0, y: 0, mag: 0, angle: 0, active: false, id: null, justReleased: false };
    const pad = scene.add.image(0, 0, "mc-pad").setDisplaySize(R * 2.2, R * 2.2).setAlpha(0).setScrollFactor(0).setDepth(1400);
    const nub = scene.add.image(0, 0, "mc-nub").setDisplaySize(R * 1.0, R * 1.0).setAlpha(0).setScrollFactor(0).setDepth(1401);
    if (o.tint) { pad.setTint(o.tint); nub.setTint(o.tint); }
    st.pad = pad; st.nub = nub;
    let cx = 0, cy = 0;
    const inZone = (p) => {
      const W = scene.scale.width;
      if (o.side === "left") return p.x < W * 0.5;
      if (o.side === "right") return p.x >= W * 0.5;
      return true;
    };
    const showIdle = () => {
      if (o.fixed) { pad.setPosition(o.fixed[0](), o.fixed[1]()).setAlpha(0.35); nub.setPosition(pad.x, pad.y).setAlpha(0.35); }
      else { pad.setAlpha(0); nub.setAlpha(0); }
    };
    showIdle();
    scene.input.on("pointerdown", (p, over) => {
      if (st.id !== null) {
        // ignore a second thumb, unless the one we were tracking quietly vanished (lifted mid-pause, etc.)
        const cur = scene.input.manager.pointers.find((q) => q && q.id === st.id);
        if (cur && cur.isDown) return;
        st.reset();
      }
      if (over.length || !inZone(p) || (o.enabled && !o.enabled())) return;
      st.id = p.id; st.active = true;
      if (o.fixed) { cx = pad.x; cy = pad.y; } else { cx = p.x; cy = p.y; }
      pad.setPosition(cx, cy).setAlpha(0.75); nub.setPosition(cx, cy).setAlpha(0.95);
      move(p);
    });
    const move = (p) => {
      if (p.id !== st.id) return;
      let dx = p.x - cx, dy = p.y - cy;
      const d = Math.hypot(dx, dy);
      if (d > R) { dx = (dx / d) * R; dy = (dy / d) * R; }
      nub.setPosition(cx + dx, cy + dy);
      st.mag = Math.min(1, d / R);
      st.x = dx / R; st.y = dy / R;
      if (d > 4) st.angle = Math.atan2(dy, dx);
    };
    const up = (p) => {
      if (p.id !== st.id) return;
      st.id = null; st.active = false; st.x = st.y = st.mag = 0; st.justReleased = true;
      showIdle();
    };
    scene.input.on("pointermove", move);
    scene.input.on("pointerup", up);
    scene.input.on("pointerupoutside", up);
    st.reset = () => { st.id = null; st.active = false; st.x = st.y = st.mag = 0; showIdle(); };
    scene.events.on("pause", st.reset); scene.events.on("resume", st.reset);
    scene.events.once("shutdown", () => { scene.events.off("pause", st.reset); scene.events.off("resume", st.reset); });
    return st;
  };

  /** Pin a game object (and everything inside it) to the screen so it ignores camera scroll – input included. */
  Kit.fixToScreen = function (obj) {
    if (!obj) return obj;
    if (obj.setScrollFactor) obj.setScrollFactor(0);
    if (obj.list) obj.list.forEach((c) => Kit.fixToScreen(c));
    return obj;
  };

  // ---------- Panels / feedback ----------
  Kit.panel = function (scene, x, y, w, h, o) {
    o = o || {};
    const g = scene.add.graphics({ x, y });
    const r = s(o.radius || 28);
    g.fillStyle(0x000000, 0.25).fillRoundedRect(-w / 2, -h / 2 + s(8), w, h, r);
    g.fillStyle(o.fill == null ? 0x252a52 : o.fill, o.alpha == null ? 1 : o.alpha).fillRoundedRect(-w / 2, -h / 2, w, h, r);
    g.lineStyle(s(4), o.stroke == null ? 0x3d4482 : o.stroke, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, r);
    return g;
  };

  Kit.popIn = function (scene, target, delay, scale) {
    const to = scale || 1;
    target.setScale(0.6 * to).setAlpha(0);
    scene.tweens.add({ targets: target, scale: to, alpha: 1, duration: 320, delay: delay || 0, ease: "Back.Out" });
  };

  Kit.floatText = function (scene, x, y, str, color, size) {
    const t = Kit.text(scene, x, y, str, size || 34, color || "#ffffff").setShadow(0, s(4), "rgba(0,0,0,0.55)", 0, false, true).setDepth(1000);
    scene.tweens.add({ targets: t, y: y - s(70), alpha: 0, duration: 800, ease: "Cubic.Out", onComplete: () => t.destroy() });
    return t;
  };

  Kit.fadeIn = function (scene, ms) { scene.cameras.main.fadeIn(ms || 260, 20, 23, 43); };
  Kit.go = function (scene, key, data) {
    if (scene._leaving) return;
    scene._leaving = true;
    scene.input.enabled = false;
    scene.cameras.main.fadeOut(220, 20, 23, 43);
    scene.cameras.main.once("camerafadeoutcomplete", () => scene.scene.start(key, data));
  };

  /**
   * Results card: { title, lines: [[label, value]], badge, buttons: [{label,color,icon,onClick}] }
   */
  Kit.results = function (scene, o) {
    const W = scene.scale.width, H = scene.scale.height;
    const layer = scene.add.container(0, 0).setDepth(2000);
    const dim = scene.add.rectangle(W / 2, H / 2, W, H, 0x0b0d1c, 0.6).setInteractive();
    layer.add(dim);
    const lines = o.lines || [];
    const pw = Math.min(W * 0.86, s(560));
    const top = o.topImage ? s(o.topImage.space || 60) : 0;
    const starsH = o.stars != null ? s(90) : 0;
    const ph = s(200) + top + starsH + lines.length * s(58) + (o.buttons || []).length * s(100) + (o.badge ? s(50) : 0);
    const card = scene.add.container(W / 2, H / 2 + top / 4);
    card.add(Kit.panel(scene, 0, 0, pw, ph));
    if (o.topImage) {
      const im = scene.add.image(0, -ph / 2, o.topImage.key, o.topImage.frame).setScale(o.topImage.scale || 1);
      card.add(im);
      scene.tweens.add({ targets: im, angle: { from: -6, to: 6 }, yoyo: true, repeat: -1, duration: 900, ease: "Sine.InOut" });
    }
    let yy = -ph / 2 + s(70) + top;
    card.add(Kit.text(scene, 0, yy, o.title || "Game Over", 46, "#ffcf4a"));
    yy += s(54);
    if (o.stars != null) {
      for (let i = 0; i < 3; i++) {
        const on = i < o.stars;
        const st = scene.add.image((i - 1) * s(84), yy + s(30) - (i === 1 ? s(10) : 0), "icon-star").setScale(i === 1 ? 0.95 : 0.8);
        st.setTint(on ? 0xffcf4a : 0x3d4482);
        card.add(st);
        if (on) {
          st.setScale(0);
          scene.tweens.add({ targets: st, scale: i === 1 ? 0.95 : 0.8, delay: 350 + i * 220, duration: 380, ease: "Back.Out",
            onStart: () => Kit.sfx(scene, "ui-select", { rate: 1 + i * 0.15 }) });
        }
      }
      yy += starsH;
    }
    if (o.badge) {
      const b = Kit.text(scene, 0, yy, o.badge, 26, "#4cc26a");
      card.add(b);
      scene.tweens.add({ targets: b, scale: 1.12, yoyo: true, repeat: -1, duration: 520, ease: "Sine.InOut" });
      yy += s(50);
    }
    yy += s(10);
    lines.forEach(([label, value]) => {
      card.add(scene.add.text(-pw / 2 + s(50), yy, label, Kit.style(26, "#9aa3d6", { align: "left" })).setOrigin(0, 0.5));
      card.add(scene.add.text(pw / 2 - s(50), yy, String(value), Kit.style(30, "#ffffff", { align: "right" })).setOrigin(1, 0.5));
      yy += s(58);
    });
    yy += s(40);
    (o.buttons || []).forEach((b) => {
      card.add(Kit.button(scene, 0, yy, Object.assign({ w: Math.min(380, pw / Kit.scale - 80), h: 84 }, b)));
      yy += s(100);
    });
    layer.add(card);
    // shrink the card if it would not fit (e.g. landscape phones)
    const fit = (w, h) => Math.min(1, (h - s(24)) / (ph + s(12)), (w - s(16)) / pw);
    Kit.popIn(scene, card, 80, fit(W, H));
    dim.setAlpha(0);
    scene.tweens.add({ targets: dim, alpha: 1, duration: 250 });
    Kit.onResize(scene, (w, h) => { if (!layer.scene) return; dim.setPosition(w / 2, h / 2).setSize(w, h); card.setPosition(w / 2, h / 2 + top / 4).setScale(fit(w, h)); });
    Kit.fixToScreen(layer);
    return layer;
  };

  // ---------- Pause menu ----------
  class PauseScene extends Phaser.Scene {
    constructor() { super("ArcadePause"); }
    init(data) { this.from = data.from; this.restart = data.restart; this.extra = data.extra; }
    create() {
      const W = this.scale.width, H = this.scale.height;
      const dim = this.add.rectangle(W / 2, H / 2, W, H, 0x0b0d1c, 0.7).setInteractive();
      const pw = Math.min(W * 0.84, s(520)), ph = s(560);
      const card = this.add.container(W / 2, H / 2);
      card.add(Kit.panel(this, 0, 0, pw, ph));
      card.add(Kit.text(this, 0, -ph / 2 + s(70), "Paused", 50, "#ffcf4a"));
      let y = -ph / 2 + s(170);
      card.add(Kit.button(this, 0, y, { label: "Resume", color: "green", icon: "right", w: 360, onClick: () => this.resume() }));
      y += s(104);
      card.add(Kit.button(this, 0, y, { label: "Restart", color: "blue", icon: "return", w: 360, onClick: () => this.doRestart() }));
      y += s(104);
      card.add(Kit.button(this, 0, y, { label: "Arcade", color: "red", icon: "home", w: 360, sfx: "ui-back", onClick: () => A.home() }));
      y += s(112);
      card.add(Kit.settingToggle(this, -s(112), y, "sound", { color: "grey" }));
      card.add(Kit.settingToggle(this, 0, y, "music", { color: "grey" }));
      card.add(Kit.iconButton(this, s(112), y, "question", { color: "grey", onClick: () => A.howto() }));
      Kit.popIn(this, card);
      dim.setAlpha(0);
      this.tweens.add({ targets: dim, alpha: 1, duration: 180 });
      Kit.onResize(this, (w, h) => { dim.setPosition(w / 2, h / 2).setSize(w, h); card.setPosition(w / 2, h / 2); });
      this.input.keyboard && this.input.keyboard.on("keydown-ESC", () => this.resume());
      this.input.keyboard && this.input.keyboard.on("keydown-P", () => this.resume());
      Kit.sfx(this, "ui-open");
    }
    resume() {
      if (A.blocked || A.howtoOpen) return; // keep paused while the phone is the wrong way round
      Kit.sfx(this, "ui-close");
      this.scene.resume(this.from);
      this.scene.stop();
    }
    doRestart() {
      this.scene.stop();
      if (this.restart) this.restart();
      else this.scene.get(this.from).scene.restart();
    }
  }
  Kit.PauseScene = PauseScene;

  /** Pause `scene` and open the shared pause menu. opts.restart overrides what Restart does. */
  Kit.pause = function (scene, opts) {
    const sm = scene.scene;
    if (sm.isActive("ArcadePause") || sm.isPaused()) return;
    sm.pause();
    sm.launch("ArcadePause", Object.assign({ from: sm.key }, opts || {}));
    sm.bringToTop("ArcadePause");
  };

  /** Standard top-right pause button + ESC/P key + auto-pause when the app is hidden or rotated. */
  Kit.pauseControls = function (scene, x, y, opts) {
    const btn = Kit.iconButton(scene, 0, 0, "pause", { size: 72, color: "grey", sfx: false, onClick: () => Kit.pause(scene, opts) });
    btn.setDepth(1500);
    Kit.fixToScreen(btn);
    // x/y may be numbers (fixed) or [fx, ox] pairs (anchored to the screen size)
    Kit.anchor(scene, btn, Array.isArray(x) ? x[0] : 0, Array.isArray(x) ? x[1] : x, Array.isArray(y) ? y[0] : 0, Array.isArray(y) ? y[1] : y);
    if (scene.input.keyboard) {
      scene.input.keyboard.on("keydown-ESC", () => Kit.pause(scene, opts));
      scene.input.keyboard.on("keydown-P", () => Kit.pause(scene, opts));
    }
    Kit.onInterrupt(scene, () => Kit.pause(scene, opts));
    return btn;
  };

  Kit.onInterrupt = function (scene, fn) {
    const handler = () => { if (scene.scene.isActive()) fn(); };
    scene.game.events.on("arcade-interrupt", handler);
    scene.events.once("shutdown", () => scene.game.events.off("arcade-interrupt", handler));
    scene.events.once("destroy", () => scene.game.events.off("arcade-interrupt", handler));
  };

  // ---------- Boot ----------
  Kit.boot = async function (cfg) {
    Kit.scale = cfg.uiScale || 1;
    A.requireOrientation(cfg.orientation);
    const fonts = ["KFuture", "KFutureNarrow"].concat(cfg.fonts || []);
    try {
      await Promise.race([
        Promise.all(fonts.map((f) => document.fonts.load(`32px "${f}"`))),
        new Promise((r) => setTimeout(r, 2500)),
      ]);
    } catch (e) { /* fonts optional */ }
    // Never build a layout for the wrong screen shape: wait behind the rotate prompt first.
    if (A.blocked) {
      await new Promise((res) => {
        const h = (e) => { if (!e.detail.blocked) { window.removeEventListener("arcade:orientation", h); res(); } };
        window.addEventListener("arcade:orientation", h);
      });
      await new Promise((r) => setTimeout(r, 350)); // let the browser finish rotating
    }
    const game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: "game",
      width: cfg.width,
      height: cfg.height,
      backgroundColor: cfg.backgroundColor || "#14172b",
      pixelArt: !!cfg.pixelArt,
      physics: cfg.physics,
      scale: { mode: cfg.fit ? Phaser.Scale.FIT : Phaser.Scale.EXPAND, autoCenter: Phaser.Scale.CENTER_BOTH },
      input: { activePointers: 3 },
      render: { antialias: !cfg.pixelArt, roundPixels: !!cfg.pixelArt, powerPreference: "high-performance" },
      scene: cfg.scenes.concat([PauseScene]),
      banner: false,
    });
    Kit.game = game;
    game.scale.on("resize", () => game.scene.getScenes(true).forEach((sc) => Kit.relayout(sc)));
    // While the phone is turned the wrong way, freeze the canvas size so scenes keep their layout;
    // when it comes back, re-measure (several times – iOS reports the new size late).
    const freeze = (on) => {
      const sm = game.scale;
      if (on) { sm.resizeInterval = 1e12; if (sm.stopListeners) sm.stopListeners(); }
      else {
        sm.resizeInterval = 500; if (sm.startListeners) sm.startListeners();
        [60, 250, 600, 1200].forEach((t) => setTimeout(() => { sm.getParentBounds(); sm.refresh(); }, t));
      }
    };
    window.addEventListener("arcade:orientation", (e) => {
      if (e.detail.blocked) { game.events.emit("arcade-interrupt"); freeze(true); } else freeze(false);
    });
    document.addEventListener("visibilitychange", () => { if (document.hidden) game.events.emit("arcade-interrupt"); });
    return game;
  };

  window.Kit = Kit;
})();
