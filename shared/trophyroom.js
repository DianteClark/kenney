(function () {
  "use strict";
  const A = window.Arcade, TR = A.trophies;
  const games = (window.ARCADE_GAMES || []).filter((g) => TR.defs[g.id]);
  const TIERS = ["platinum", "gold", "silver", "bronze"];
  let filter = "all";

  function fmtDate(ts) {
    try { return new Date(ts).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }); } catch (e) { return ""; }
  }

  function playTime(id) {
    const st = A.stats ? A.stats(id) : null; if (!st || !st.time) return "";
    const m = Math.round(st.time / 60);
    return " · " + (m < 1 ? "<1 min" : m < 60 ? m + " min" : (m / 60).toFixed(1).replace(/\.0$/, "") + " h");
  }
  function render() {
    const all = TR.progress();
    document.getElementById("summary").textContent = `${all.have} of ${all.total} trophies earned`;
    const pct = all.total ? Math.round((all.have / all.total) * 100) : 0;
    document.getElementById("bar").style.width = pct + "%";
    document.getElementById("pct").textContent = pct + "%";

    // tier counts
    const counts = { platinum: [0, 0], gold: [0, 0], silver: [0, 0], bronze: [0, 0] };
    games.forEach((g) => {
      const got = TR.earned(g.id);
      TR.defs[g.id].forEach((t) => { counts[t.tier][1]++; if (got[t.id]) counts[t.tier][0]++; });
    });
    const tiers = document.getElementById("tiers");
    tiers.innerHTML = "";
    TIERS.forEach((k) => {
      const d = document.createElement("div");
      d.className = "tr-tier";
      d.innerHTML = `<img alt="" src="${TR.medal(k)}"><b>${counts[k][0]}</b><small>/ ${counts[k][1]}</small><span>${k}</span>`;
      tiers.appendChild(d);
    });

    const host = document.getElementById("games");
    host.innerHTML = "";
    games.forEach((g) => {
      const got = TR.earned(g.id);
      const defs = TR.defs[g.id];
      const list = defs.filter((t) => filter === "all" || (filter === "earned" ? got[t.id] : !got[t.id]));
      if (!list.length) return;
      const p = TR.progress(g.id);
      const sec = document.createElement("section");
      sec.className = "tr-game" + (got.master ? " mastered" : "");
      sec.innerHTML =
        `<a class="tr-head" href="games/${g.id}/">` +
        `<span class="tr-thumb" style="background-image:url('games/${g.id}/thumb.jpg');--tint:${g.color}"></span>` +
        `<span class="tr-name"><b></b><small>${p.have} / ${p.total}${playTime(g.id)}</small></span>` +
        `<span class="tr-mini"><i style="width:${Math.round((p.have / p.total) * 100)}%"></i></span>` +
        `<span class="tr-play">Play</span></a><ul></ul>`;
      sec.querySelector(".tr-name b").textContent = g.title;
      const ul = sec.querySelector("ul");
      list.forEach((t) => {
        const li = document.createElement("li");
        li.className = "tr-item " + t.tier + (got[t.id] ? " got" : "");
        li.innerHTML = `<img alt="${t.tier}" src="${TR.medal(t.tier)}"><div><b></b><span></span></div><time></time>`;
        li.querySelector("b").textContent = t.name;
        li.querySelector("span").textContent = t.desc;
        li.querySelector("time").textContent = got[t.id] ? fmtDate(got[t.id]) : "";
        ul.appendChild(li);
      });
      host.appendChild(sec);
    });
    if (!host.children.length) {
      host.innerHTML = `<p class="tr-empty">${filter === "earned" ? "No trophies yet. Go play something!" : "You've earned every trophy. Legend."}</p>`;
    }
  }

  document.querySelectorAll(".filters .chip-btn").forEach((b) => b.addEventListener("click", () => {
    filter = b.dataset.f;
    document.querySelectorAll(".filters .chip-btn").forEach((x) => x.setAttribute("aria-selected", x === b ? "true" : "false"));
    render();
  }));
  render();
  window.addEventListener("pageshow", (e) => { if (e.persisted) render(); });
})();
