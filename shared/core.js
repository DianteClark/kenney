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

  window.Arcade = {
    root, settings, store, vibrate, isTouch, requireOrientation, home,
    get blocked() { return blocked; },
  };
})();
