/* Kenney Arcade – shared core: settings, saves, haptics, orientation prompt. */
(function () {
  "use strict";
  const NS = "kenneyArcade:";
  const script = document.currentScript;
  // Root of the site (folder that contains /shared). Works on GitHub Pages sub-paths.
  const root = new URL("../", script ? script.src : location.href).href;

  const raw = {
    get(k, d) {
      try { const v = localStorage.getItem(NS + k); return v === null ? d : JSON.parse(v); }
      catch (e) { return d; }
    },
    set(k, v) { try { localStorage.setItem(NS + k, JSON.stringify(v)); } catch (e) { /* private mode */ } },
  };

  const DEFAULTS = { sound: true, music: true, haptics: true };
  const settings = {
    get(k) { return raw.get("settings." + k, DEFAULTS[k]); },
    set(k, v) {
      raw.set("settings." + k, v);
      window.dispatchEvent(new CustomEvent("arcade:settings", { detail: { key: k, value: v } }));
    },
    toggle(k) { const v = !settings.get(k); settings.set(k, v); return v; },
  };

  function store(id) {
    return {
      get: (k, d) => raw.get(id + "." + k, d),
      set: (k, v) => raw.set(id + "." + k, v),
      /** Saves v if it beats the stored best. Returns true when it's a new record. */
      best(k, v, lowerIsBetter) {
        const cur = raw.get(id + "." + k, null);
        const better = cur === null || (lowerIsBetter ? v < cur : v > cur);
        if (better) raw.set(id + "." + k, v);
        return better;
      },
    };
  }

  function vibrate(pattern) {
    if (!settings.get("haptics") || !navigator.vibrate) return;
    try { navigator.vibrate(pattern); } catch (e) { /* ignore */ }
  }

  const isTouch = (window.matchMedia && matchMedia("(pointer: coarse)").matches) || "ontouchstart" in window;

  // ---------- Orientation prompt ----------
  let wanted = null, blocked = false, overlay = null;

  function buildOverlay(o) {
    overlay = document.createElement("div");
    overlay.className = "rotate-overlay" + (o === "portrait" ? " to-portrait" : "");
    overlay.setAttribute("role", "alertdialog");
    overlay.innerHTML =
      '<div class="phone" aria-hidden="true"></div>' +
      "<h2>Rotate your phone</h2>" +
      "<p>This game plays best in <b>" + o + "</b>. Turn your device to continue.</p>" +
      '<a href="' + root + '">&larr; Back to the Arcade</a>';
    document.body.appendChild(overlay);
  }

  function checkOrientation() {
    if (!wanted || !overlay) return;
    const portrait = window.innerHeight >= window.innerWidth;
    const ok = !isTouch || (wanted === "portrait" ? portrait : !portrait);
    const nowBlocked = !ok;
    overlay.classList.toggle("show", nowBlocked);
    if (nowBlocked !== blocked) {
      blocked = nowBlocked;
      window.dispatchEvent(new CustomEvent("arcade:orientation", { detail: { blocked } }));
    }
  }

  function requireOrientation(o) {
    wanted = o;
    const go = () => { if (!overlay) buildOverlay(o); checkOrientation(); };
    if (document.body) go(); else document.addEventListener("DOMContentLoaded", go);
    window.addEventListener("resize", checkOrientation);
    // iOS updates innerWidth/innerHeight late after a rotation: check a few times
    window.addEventListener("orientationchange", () => [120, 400, 900].forEach((t) => setTimeout(checkOrientation, t)));
    if (window.visualViewport) window.visualViewport.addEventListener("resize", checkOrientation);
  }

  function home() { location.href = root; }

  // ---------- Which game is this page? ----------
  const gm = location.pathname.match(/\/games\/([^/]+)\//);
  const gameId = gm ? gm[1] : null;

  // ---------- Play stats (sessions, time played, last played) ----------
  function stats(id) { return raw.get(id + ".__stats", { plays: 0, time: 0, last: 0 }); }
  if (gameId) {
    const k = gameId + ".__stats";
    const st = stats(gameId);
    st.plays++; st.last = Date.now(); raw.set(k, st);
    let lastTick = Date.now();
    const tick = () => {
      const now = Date.now();
      if (!document.hidden && !blocked) { const s = stats(gameId); s.time += Math.min(30, (now - lastTick) / 1000); s.last = now; raw.set(k, s); }
      lastTick = now;
    };
    setInterval(tick, 10000);
    document.addEventListener("visibilitychange", () => { if (document.hidden) tick(); else lastTick = Date.now(); });
    window.addEventListener("pagehide", tick);
  }

  // ---------- "How to play" card ----------
  let howtoEl = null;
  function loadHowto(cb) {
    if (window.ARCADE_HOWTO) return cb();
    const s = document.createElement("script");
    s.src = root + "shared/howto.js"; s.onload = cb; s.onerror = cb;
    document.head.appendChild(s);
  }
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  function showHowto(id, onClose) {
    id = id || gameId;
    loadHowto(() => {
      const h = window.ARCADE_HOWTO && window.ARCADE_HOWTO[id];
      if (!h || howtoEl) return;
      const g = (window.ARCADE_GAMES || []).find((x) => x.id === id);
      howtoEl = document.createElement("div");
      howtoEl.className = "howto";
      howtoEl.setAttribute("role", "dialog");
      howtoEl.innerHTML = '<div class="howto-card"><small>How to play</small><h2>' + esc(h.title || (g && g.title) || document.title.split("·")[0].trim()) + "</h2>" +
        '<p class="goal">' + esc(h.goal) + "</p><ol>" + h.steps.map((t) => "<li>" + esc(t) + "</li>").join("") + "</ol>" +
        '<button type="button" class="howto-ok">Got it</button></div>';
      const close = (e) => {
        if (e) { e.preventDefault(); e.stopPropagation(); }
        if (!howtoEl) return;
        raw.set(id + ".__howto", 1);
        const el = howtoEl; howtoEl = null;
        el.classList.remove("in"); setTimeout(() => el.remove(), 220);
        if (onClose) onClose();
      };
      howtoEl.querySelector(".howto-ok").addEventListener("click", close);
      howtoEl.addEventListener("pointerdown", (e) => { e.stopPropagation(); if (e.target === howtoEl) close(e); });
      ["pointerup", "touchstart", "touchend", "mousedown", "mouseup"].forEach((t) => howtoEl.addEventListener(t, (e) => e.stopPropagation()));
      document.body.appendChild(howtoEl);
      requestAnimationFrame(() => requestAnimationFrame(() => howtoEl && howtoEl.classList.add("in")));
    });
  }
  // First visit to a game: show the card once the loader is gone.
  if (gameId && !raw.get(gameId + ".__howto", 0) && !/[?&]nohowto/.test(location.search) && !(navigator.webdriver && !/[?&]howto/.test(location.search))) {
    let tries = 0;
    const wait = () => {
      if (document.querySelector(".boot-loader") && tries++ < 60) return setTimeout(wait, 250);
      setTimeout(() => showHowto(gameId), 300);
    };
    window.addEventListener("load", wait);
  }

  window.Arcade = {
    root, settings, store, vibrate, isTouch, requireOrientation, home, gameId, stats,
    howto: showHowto,
    get howtoOpen() { return !!howtoEl; },
    get blocked() { return blocked; },
  };
})();
