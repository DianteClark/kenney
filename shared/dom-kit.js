/* Kenney Arcade – DOM UI + audio kit for the three.js games (mirrors phaser-kit). */
(function () {
  "use strict";
  const A = window.Arcade;
  const U = A.root + "shared/";
  const DK = {};
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  DK.el = el;

  // ---------------- Audio (WebAudio) ----------------
  let ctx = null, master = null, musicGain = null, musicSrc = null, musicKey = null;
  const buffers = {};
  function ac() {
    if (!ctx) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return null;
      ctx = new C(); master = ctx.createGain(); master.connect(ctx.destination);
      musicGain = ctx.createGain(); musicGain.connect(master);
    }
    return ctx;
  }
  const unlock = () => { const c = ac(); if (c && c.state === "suspended") c.resume(); };
  ["pointerdown", "touchend", "keydown"].forEach((e) => window.addEventListener(e, unlock, { passive: true }));

  DK.load = async function (map, onProgress) {
    const c = ac();
    const entries = Object.entries(map);
    let done = 0;
    await Promise.all(entries.map(async ([k, url]) => {
      try {
        const r = await fetch(url);
        const ab = await r.arrayBuffer();
        buffers[k] = await new Promise((res, rej) => c.decodeAudioData(ab, res, rej));
      } catch (e) { /* missing sound is not fatal */ }
      done++; if (onProgress) onProgress(done / entries.length);
    }));
  };
  DK.loadUiSounds = () => DK.load(Object.fromEntries(["click", "tap", "confirm", "back", "select", "error", "open", "close", "toggle"].map((k) => ["ui-" + k, `${U}sfx/${k}.mp3`])));

  DK.sfx = function (key, o) {
    o = o || {};
    if (!A.settings.get("sound") || !buffers[key] || !ctx) return null;
    const s = ctx.createBufferSource(); s.buffer = buffers[key];
    if (o.rate) s.playbackRate.value = o.rate;
    if (o.detune) s.detune.value = o.detune;
    const g = ctx.createGain(); g.gain.value = o.volume == null ? 1 : o.volume;
    s.connect(g); g.connect(master);
    if (o.loop) s.loop = true;
    s.start();
    return { src: s, gain: g, stop: () => { try { s.stop(); } catch (e) { /* already stopped */ } } };
  };

  DK.music = function (key, volume) {
    if (musicKey === key && musicSrc) return;
    DK.stopMusic();
    musicKey = key;
    if (!buffers[key] || !ac()) return;
    musicGain.gain.value = volume == null ? 0.35 : volume;
    if (!A.settings.get("music")) return;
    musicSrc = ctx.createBufferSource(); musicSrc.buffer = buffers[key]; musicSrc.loop = true;
    musicSrc.connect(musicGain); musicSrc.start();
  };
  DK.stopMusic = function () { if (musicSrc) { try { musicSrc.stop(); } catch (e) { /* ignore */ } } musicSrc = null; };
  window.addEventListener("arcade:settings", (e) => {
    if (e.detail.key !== "music") return;
    if (e.detail.value) { const k = musicKey; musicKey = null; if (k) DK.music(k, musicGain ? musicGain.gain.value : 0.35); }
    else DK.stopMusic();
  });
  document.addEventListener("visibilitychange", () => { if (!ctx) return; if (document.hidden) ctx.suspend(); else ctx.resume(); });

  // ---------------- Widgets ----------------
  DK.layer = el("div", "dk-layer");
  document.addEventListener("DOMContentLoaded", () => document.body.appendChild(DK.layer));
  if (document.body) document.body.appendChild(DK.layer);

  DK.button = function (label, o) {
    o = o || {};
    const b = el("button", "dk-btn " + (o.color || "blue") + (o.square ? " square" : "") + (o.small ? " small" : ""));
    if (o.icon) { const i = el("img"); i.src = `${U}ui/i_${o.icon}.png`; i.alt = ""; b.appendChild(i); }
    if (label) b.appendChild(document.createTextNode(label));
    if (o.title) b.setAttribute("aria-label", o.title);
    b.addEventListener("click", (e) => {
      e.stopPropagation();
      if (o.sfx !== false) DK.sfx(o.sfx || "ui-click", { volume: 0.8 });
      A.vibrate(8);
      if (o.onClick) o.onClick();
    });
    ["pointerdown", "touchstart"].forEach((ev) => b.addEventListener(ev, (e) => e.stopPropagation(), { passive: true }));
    return b;
  };

  DK.toggle = function (key) {
    const icons = key === "sound" ? ["audioOn", "audioOff"] : ["musicOn", "musicOff"];
    const b = DK.button("", { square: true, icon: icons[A.settings.get(key) ? 0 : 1], sfx: false, title: key,
      onClick: () => { const v = A.settings.toggle(key); b.querySelector("img").src = `${U}ui/i_${icons[v ? 0 : 1]}.png`; if (v) DK.sfx("ui-toggle"); } });
    return b;
  };

  DK.toast = function (text, sub, ms) {
    const t = el("div", "dk-toast");
    t.textContent = text;
    if (sub) { const s = el("small"); s.textContent = sub; t.appendChild(s); }
    document.body.appendChild(t);
    requestAnimationFrame(() => t.classList.add("show"));
    setTimeout(() => { t.classList.remove("show"); setTimeout(() => t.remove(), 300); }, ms || 1600);
  };

  DK.modal = function (build) {
    const m = el("div", "dk-modal");
    const card = el("div", "dk-card");
    m.appendChild(card);
    build(card, () => close());
    document.body.appendChild(m);
    requestAnimationFrame(() => m.classList.add("show"));
    function close() { m.classList.remove("show"); setTimeout(() => m.remove(), 220); }
    m.close = close;
    ["pointerdown", "touchstart", "mousedown"].forEach((ev) => m.addEventListener(ev, (e) => e.stopPropagation(), { passive: true }));
    return m;
  };

  /** results({ title, stars, badge, lines: [[k,v]], buttons: [{label,color,icon,onClick}] }) */
  DK.results = function (o) {
    return DK.modal((card, close) => {
      card.appendChild(el("h2", null, o.title || "Game Over"));
      if (o.stars != null) {
        const s = el("div", "dk-stars");
        for (let i = 0; i < 3; i++) { const im = el("img"); im.src = `${U}ui/i_star.png`; if (i < o.stars) im.classList.add("on"); s.appendChild(im);
          setTimeout(() => { im.classList.add("pop"); if (i < o.stars) DK.sfx("ui-select", { rate: 1 + i * 0.15 }); }, 350 + i * 220); }
        card.appendChild(s);
      }
      if (o.badge) { const b = el("div", "badge"); b.textContent = o.badge; card.appendChild(b); }
      (o.lines || []).forEach(([k, v]) => { const r = el("div", "row"); const a = el("span"); a.textContent = k; const b = el("span"); b.textContent = v; r.append(a, b); card.appendChild(r); });
      const btns = el("div", "btns");
      (o.buttons || []).forEach((b) => btns.appendChild(DK.button(b.label, Object.assign({}, b, { onClick: () => { close(); b.onClick && b.onClick(); } }))));
      card.appendChild(btns);
    });
  };

  // ---------------- Pause ----------------
  let pauseModal = null;
  DK.isPaused = () => !!pauseModal;
  DK.pause = function (o) {
    if (pauseModal) return;
    DK.sfx("ui-open");
    if (o.onPause) o.onPause();
    pauseModal = DK.modal((card, close) => {
      card.appendChild(el("h2", null, "Paused"));
      const btns = el("div", "btns");
      btns.appendChild(DK.button("Resume", { color: "green", icon: "right", sfx: "ui-close", onClick: () => resume() }));
      if (o.onRestart) btns.appendChild(DK.button("Restart", { color: "blue", icon: "return", onClick: () => { close(); pauseModal = null; o.onRestart(); } }));
      btns.appendChild(DK.button("Arcade", { color: "red", icon: "home", sfx: "ui-back", onClick: () => A.home() }));
      card.appendChild(btns);
      const tg = el("div", "toggles"); tg.append(DK.toggle("sound"), DK.toggle("music"), DK.button("", { square: true, icon: "question", title: "How to play", onClick: () => A.howto() })); card.appendChild(tg);
      function resume() { if (A.blocked || A.howtoOpen) return; close(); pauseModal = null; if (o.onResume) o.onResume(); }
    });
  };
  /** Adds the top-right pause button and auto-pauses when the tab hides or the phone is rotated. */
  DK.pauseControls = function (o) {
    const b = DK.button("", { square: true, icon: "pause", sfx: false, title: "Pause", onClick: () => DK.pause(o) });
    b.style.cssText = "position:fixed;top:max(12px,env(safe-area-inset-top));right:14px;z-index:22";
    DK.layer.appendChild(b);
    window.addEventListener("arcade:orientation", (e) => { if (e.detail.blocked && o.active()) DK.pause(o); });
    document.addEventListener("visibilitychange", () => { if (document.hidden && o.active()) DK.pause(o); });
    window.addEventListener("keydown", (e) => { if ((e.key === "Escape" || e.key === "p") && o.active() && !pauseModal) DK.pause(o); });
    return b;
  };

  // ---------------- Loader ----------------
  DK.progress = function (p) { const bar = document.querySelector(".boot-loader .bar i"); if (bar) bar.style.width = Math.round(p * 100) + "%"; };
  DK.loaded = function () { const l = document.querySelector(".boot-loader"); if (l) { l.classList.add("done"); setTimeout(() => l.remove(), 400); } };

  // Rotations: tell the 3D games to re-fit a few times (iOS reports the new size late).
  const refit = () => [80, 300, 700].forEach((t) => setTimeout(() => window.dispatchEvent(new Event("resize")), t));
  window.addEventListener("orientationchange", refit);
  window.addEventListener("arcade:orientation", (e) => { if (!e.detail.blocked) refit(); });

  window.DomKit = DK;
})();
