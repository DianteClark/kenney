(function () {
  "use strict";
  const games = window.ARCADE_GAMES || [];
  const grid = document.getElementById("grid");
  const filters = document.querySelector(".filters");
  document.getElementById("game-count").textContent = games.length + (games.length === 1 ? " game" : " games");

  // ---- settings toggles ----
  const ICON = { sound: ["audioOn", "audioOff"], music: ["musicOn", "musicOff"] };
  const click = new Audio("shared/sfx/toggle.mp3");
  function paintToggle(btn) {
    const key = btn.dataset.key, on = Arcade.settings.get(key);
    btn.classList.toggle("off", !on);
    btn.setAttribute("aria-pressed", on ? "true" : "false");
    const img = btn.querySelector("img");
    if (img && ICON[key]) img.src = "shared/ui/i_" + ICON[key][on ? 0 : 1] + ".png";
  }
  document.querySelectorAll(".toggle").forEach((btn) => {
    paintToggle(btn);
    btn.addEventListener("click", () => {
      const v = Arcade.settings.toggle(btn.dataset.key);
      paintToggle(btn);
      if (Arcade.settings.get("sound")) { click.currentTime = 0; click.play().catch(() => {}); }
      if (btn.dataset.key === "haptics" && v) Arcade.vibrate(20);
    });
  });

  // ---- filters ----
  const genres = ["All"].concat([...new Set(games.map((g) => g.genre))]);
  let current = "All";
  if (genres.length > 2) {
    genres.forEach((gname) => {
      const b = document.createElement("button");
      b.className = "chip-btn";
      b.setAttribute("role", "tab");
      b.textContent = gname;
      b.setAttribute("aria-selected", gname === current ? "true" : "false");
      b.addEventListener("click", () => {
        current = gname;
        filters.querySelectorAll(".chip-btn").forEach((x) => x.setAttribute("aria-selected", x === b ? "true" : "false"));
        render();
      });
      filters.appendChild(b);
    });
  } else {
    filters.remove();
  }

  function fmt(v) { return typeof v === "number" ? v.toLocaleString() : v; }

  function trophyTag(id) {
    const T = Arcade.trophies; if (!T || !T.defs[id]) return "";
    const p = T.progress(id); if (!p.have) return "";
    return '<span class="tag troph"><img alt="" src="shared/medals/gold.png">' + p.have + "/" + p.total + "</span>";
  }
  function paintTrophyCount() {
    const el = document.getElementById("trophy-count"); if (!el || !Arcade.trophies) return;
    const p = Arcade.trophies.progress();
    el.textContent = p.have ? p.have + " of " + p.total + " earned" : p.total + " trophies to earn";
    const bar = document.getElementById("trophy-bar"); if (bar) bar.style.width = Math.round((p.have / p.total) * 100) + "%";
  }

  function played(sec) {
    if (sec < 60) return "Just started";
    const m = Math.round(sec / 60);
    return m < 60 ? m + " min played" : (m / 60).toFixed(m < 600 ? 1 : 0).replace(/\.0$/, "") + " h played";
  }
  function renderRecent() {
    const box = document.getElementById("recent"); if (!box) return;
    const list = games.map((g) => ({ g, st: Arcade.stats(g.id) })).filter((x) => x.st.last).sort((a, b) => b.st.last - a.st.last).slice(0, 4);
    box.hidden = !list.length;
    const row = box.querySelector(".recent-row"); row.innerHTML = "";
    list.forEach(({ g, st }) => {
      const a = document.createElement("a");
      a.className = "recent-card"; a.href = "games/" + g.id + "/";
      a.innerHTML = '<span class="rthumb" style="background-image:url(\'games/' + g.id + '/thumb.jpg\')"></span><span class="rtext"><b></b><small></small></span>';
      a.querySelector("b").textContent = g.title;
      a.querySelector("small").textContent = played(st.time);
      row.appendChild(a);
    });
  }

  function render() {
    paintTrophyCount();
    renderRecent();
    grid.innerHTML = "";
    games.filter((g) => current === "All" || g.genre === current).forEach((g, i) => {
      const a = document.createElement("a");
      a.className = "card";
      a.href = "games/" + g.id + "/";
      a.style.animationDelay = i * 50 + "ms";
      const best = g.best ? Arcade.store(g.id).get(g.best.key, null) : null;
      const shown = best !== null && g.best.format ? g.best.format(best) : best;
      a.innerHTML =
        '<div class="thumb" style="--tint:' + g.color + ";background-image:url('games/" + g.id + "/thumb.jpg')\">" +
        '<span class="play" aria-hidden="true"></span></div>' +
        '<div class="body"><h2></h2><p></p><div class="meta">' +
        '<span class="tag"><span class="ori ' + g.orientation + '"></span>' + g.orientation + "</span>" +
        '<span class="tag">' + g.genre + "</span>" +
        (best !== null ? '<span class="tag best">' + g.best.label + ": " + fmt(shown) + "</span>" : "") +
        trophyTag(g.id) +
        "</div></div>";
      a.querySelector("h2").textContent = g.title;
      a.querySelector("p").textContent = g.tagline;
      grid.appendChild(a);
    });
  }
  render();
  // Refresh best scores when coming back via the browser's back button (bfcache).
  window.addEventListener("pageshow", (e) => { if (e.persisted) render(); });
})();
