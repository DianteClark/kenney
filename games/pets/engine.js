/* global module */
/* Cube Pets Brawl – rules: pets, shop, merging and the auto-battle. Pure logic (also used by the test bot).
 * Teams are arrays with the FRONT pet first. A battle returns a log of snapshots for the game to animate. */
(function (root) {
  "use strict";

  // ability types: start (start of battle), faint, hurt, buy · targets: behind, all, front-enemy, last-enemy
  const PETS = {
    chick:       { name: "Chick", tier: 1, atk: 1, hp: 2, ab: { on: "faint", do: "buff", to: "behind", a: 1, h: 1 }, desc: "Faint: give the pet behind +1/+1" },
    bunny:       { name: "Bunny", tier: 1, atk: 2, hp: 1, ab: { on: "start", do: "buff", to: "behind", a: 0, h: 2 }, desc: "Start: give the pet behind +2 health" },
    fish:        { name: "Fish", tier: 1, atk: 2, hp: 2, ab: { on: "buy", do: "buff", to: "all", a: 0, h: 1 }, desc: "Buy: give every friend +1 health" },
    bee:         { name: "Bee", tier: 1, atk: 1, hp: 1, ab: { on: "faint", do: "hit", to: "front-enemy", n: 2 }, desc: "Faint: sting the front enemy for 2" },
    crab:        { name: "Crab", tier: 1, atk: 1, hp: 4, ab: { on: "hurt", do: "grow", a: 1, h: 0 }, desc: "Hurt: gain +1 attack" },
    caterpillar: { name: "Caterpillar", tier: 1, atk: 1, hp: 1, ab: { on: "faint", do: "summon", pet: "bee", a: 2, h: 2 }, desc: "Faint: a 2/2 Bee takes its place" },
    cat:         { name: "Cat", tier: 2, atk: 3, hp: 2, ab: { on: "hurt", do: "grow", a: 2, h: 0 }, desc: "Hurt: gain +2 attack" },
    dog:         { name: "Dog", tier: 2, atk: 2, hp: 3, ab: { on: "start", do: "buff", to: "behind", a: 2, h: 0 }, desc: "Start: give the pet behind +2 attack" },
    pig:         { name: "Pig", tier: 2, atk: 2, hp: 5, ab: null, desc: "Sturdy and simple" },
    penguin:     { name: "Penguin", tier: 2, atk: 2, hp: 3, ab: { on: "start", do: "hit", to: "last-enemy", n: 2 }, desc: "Start: hit the last enemy for 2" },
    fox:         { name: "Fox", tier: 2, atk: 3, hp: 3, ab: { on: "faint", do: "buff", to: "behind", a: 2, h: 0 }, desc: "Faint: give the pet behind +2 attack" },
    parrot:      { name: "Parrot", tier: 2, atk: 2, hp: 2, ab: { on: "start", do: "hit", to: "front-enemy", n: 3 }, desc: "Start: hit the front enemy for 3" },
    cow:         { name: "Cow", tier: 3, atk: 3, hp: 6, ab: { on: "buy", do: "buff", to: "all", a: 1, h: 1 }, desc: "Buy: give every friend +1/+1" },
    deer:        { name: "Deer", tier: 3, atk: 4, hp: 3, ab: { on: "faint", do: "summon", pet: "deer", a: 4, h: 4, token: true }, desc: "Faint: a 4/4 spirit deer takes its place" },
    monkey:      { name: "Monkey", tier: 3, atk: 3, hp: 4, ab: { on: "start", do: "buff", to: "front", a: 2, h: 2 }, desc: "Start: give the front friend +2/+2" },
    hog:         { name: "Hog", tier: 3, atk: 5, hp: 4, ab: { on: "armor", n: 1 }, desc: "Armor: takes 1 less damage" },
    beaver:      { name: "Beaver", tier: 3, atk: 3, hp: 5, ab: { on: "faint", do: "buff", to: "all", a: 0, h: 2 }, desc: "Faint: give every friend +2 health" },
    koala:       { name: "Koala", tier: 3, atk: 2, hp: 8, ab: { on: "hurt", do: "grow", a: 0, h: 1 }, desc: "Hurt: gain +1 health" },
    lion:        { name: "Lion", tier: 4, atk: 6, hp: 6, ab: { on: "start", do: "buff", to: "all", a: 2, h: 0 }, desc: "Start: give every friend +2 attack" },
    tiger:       { name: "Tiger", tier: 4, atk: 7, hp: 5, ab: { on: "faint", do: "hit", to: "front-enemy", n: 5 }, desc: "Faint: maul the front enemy for 5" },
    elephant:    { name: "Elephant", tier: 4, atk: 4, hp: 11, ab: { on: "armor", n: 2 }, desc: "Armor: takes 2 less damage" },
    giraffe:     { name: "Giraffe", tier: 4, atk: 5, hp: 6, ab: { on: "start", do: "buff", to: "behind-all", a: 1, h: 3 }, desc: "Start: give every pet behind +1/+3" },
    panda:       { name: "Panda", tier: 4, atk: 4, hp: 9, ab: { on: "hurt", do: "grow", a: 1, h: 1 }, desc: "Hurt: gain +1/+1" },
    polar:       { name: "Polar Bear", tier: 4, atk: 6, hp: 8, ab: { on: "start", do: "hit", to: "all-enemies", n: 1 }, desc: "Start: hit every enemy for 1" },
  };
  const TEAM = 5, PRICE = 3, REROLL = 1, COINS = 10, LIVES = 5, WINS = 10, MAXSTAT = 50;

  function mulberry(seed) {
    let a = seed >>> 0;
    return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  let uid = 1;
  const make = (id, extra) => Object.assign({ uid: uid++, id, atk: PETS[id].atk, hp: PETS[id].hp, lvl: 1, xp: 0 }, extra || {});
  const clone = (p) => Object.assign({}, p);
  const lvlOf = (xp) => (xp >= 3 ? 3 : xp >= 1 ? 2 : 1);
  const maxTier = (round) => Math.min(4, 1 + Math.floor((round - 1) / 2));
  const shopSize = (round) => (round >= 5 ? 5 : round >= 3 ? 4 : 3);

  function rollShop(round, rng) {
    const pool = Object.keys(PETS).filter((k) => PETS[k].tier <= maxTier(round) && !PETS[k].ab?.token);
    return Array.from({ length: shopSize(round) }, () => pool[Math.floor(rng() * pool.length)]);
  }

  /** merge a bought copy into an existing pet: +1/+1 and xp; returns true if it levelled up */
  function merge(p) {
    const before = p.lvl;
    p.atk = Math.min(MAXSTAT, p.atk + 1); p.hp = Math.min(MAXSTAT, p.hp + 1); p.xp++;
    p.lvl = lvlOf(p.xp);
    return p.lvl > before;
  }

  /** "buy" abilities */
  function onBuy(team, p) {
    const ab = PETS[p.id].ab;
    if (!ab || ab.on !== "buy") return false;
    team.forEach((q) => { if (q && q !== p) { q.atk = Math.min(MAXSTAT, q.atk + ab.a * p.lvl); q.hp = Math.min(MAXSTAT, q.hp + ab.h * p.lvl); } });
    return true;
  }

  // ---------------- battle ----------------
  function battle(teamA, teamB, seed) {
    const rng = mulberry(seed == null ? (Math.random() * 1e9) | 0 : seed);
    const T = [teamA.filter(Boolean).map(clone), teamB.filter(Boolean).map(clone)];
    const log = [];
    const snap = (kind, text, extra) => log.push(Object.assign({ kind, text, teams: [T[0].map(clone), T[1].map(clone)] }, extra || {}));
    const armor = (p) => { const ab = PETS[p.id].ab; return ab && ab.on === "armor" ? ab.n * p.lvl : 0; };
    const name = (p) => PETS[p.id].name;
    const pending = []; // [side, pet, index] that just fainted

    function damage(side, p, n, src) {
      if (!p || p.hp <= 0) return;
      const d = Math.max(1, n - armor(p));
      p.hp -= d;
      if (src) src.push({ side, uid: p.uid, n: d });
      if (p.hp > 0) {
        const ab = PETS[p.id].ab;
        if (ab && ab.on === "hurt") { p.atk = Math.min(MAXSTAT, p.atk + ab.a * p.lvl); p.hp = Math.min(MAXSTAT, p.hp + ab.h * p.lvl); }
      }
    }
    function apply(side, p, idx, ab, hits) {
      const L = p.lvl, me = T[side], foe = T[1 - side];
      if (ab.do === "buff") {
        let targets = [];
        if (ab.to === "behind") targets = me[idx + 1] ? [me[idx + 1]] : [];
        else if (ab.to === "behind-all") targets = me.slice(idx + 1);
        else if (ab.to === "front") targets = me[0] && me[0] !== p ? [me[0]] : me[1] ? [me[1]] : [];
        else if (ab.to === "all") targets = me.filter((q) => q !== p && q.hp > 0);
        targets.forEach((q) => { q.atk = Math.min(MAXSTAT, q.atk + ab.a * L); q.hp = Math.min(MAXSTAT, q.hp + ab.h * L); });
        return targets.length > 0;
      }
      if (ab.do === "hit") {
        const alive = foe.filter((q) => q.hp > 0);
        let targets = [];
        if (ab.to === "front-enemy") targets = alive.slice(0, 1);
        else if (ab.to === "last-enemy") targets = alive.slice(-1);
        else if (ab.to === "all-enemies") targets = alive;
        targets.forEach((q) => damage(1 - side, q, ab.n * L, hits));
        return targets.length > 0;
      }
      return false;
    }
    function collectFainted() {
      for (let s = 0; s < 2; s++) T[s].forEach((p, i) => { if (p.hp <= 0 && !p.gone) { p.gone = true; pending.push([s, p, i]); } });
    }
    function resolveFaints() {
      let guard = 0;
      collectFainted();
      while (pending.length && guard++ < 40) {
        const [s, p, i] = pending.shift();
        const ab = PETS[p.id].ab, idx = T[s].indexOf(p);
        if (ab && ab.on === "faint" && !p.token) {
          const hits = [];
          if (ab.do === "summon") {
            const tok = make(ab.pet, { atk: ab.a * p.lvl, hp: ab.h * p.lvl, token: true });
            T[s].splice(idx + 1, 0, tok);
            snap("ability", `${name(p)} fainted: a ${PETS[ab.pet].name} appears!`, { side: s, uid: p.uid });
          } else if (apply(s, p, idx, ab, hits)) snap("ability", `${name(p)} fainted: ${PETS[p.id].desc.split(": ")[1]}`, { side: s, uid: p.uid, hits });
          collectFainted();
        }
        void i;
      }
      for (let s = 0; s < 2; s++) T[s] = T[s].filter((p) => p.hp > 0);
    }

    snap("intro", "Battle!");
    // start-of-battle abilities, strongest attackers first
    const starters = [];
    for (let s = 0; s < 2; s++) T[s].forEach((p, i) => { const ab = PETS[p.id].ab; if (ab && ab.on === "start") starters.push([s, p, i]); });
    starters.sort((x, y) => y[1].atk - x[1].atk || rng() - 0.5);
    for (const [s, p] of starters) {
      if (p.hp <= 0) continue;
      const hits = [];
      if (apply(s, p, T[s].indexOf(p), PETS[p.id].ab, hits)) snap("ability", `${name(p)}: ${PETS[p.id].desc.split(": ")[1]}`, { side: s, uid: p.uid, hits });
      resolveFaints();
      if (hits.length) snap("faint", "");
    }
    let rounds = 0;
    while (T[0].length && T[1].length && rounds++ < 80) {
      const a = T[0][0], b = T[1][0], hits = [];
      damage(1, b, a.atk, hits); damage(0, a, b.atk, hits);
      snap("clash", "", { hits, a: a.uid, b: b.uid });
      resolveFaints();
      snap("faint", "");
    }
    const result = T[0].length && !T[1].length ? "win" : !T[0].length && T[1].length ? "lose" : "draw";
    snap("end", result === "win" ? "Victory!" : result === "lose" ? "Defeat" : "Draw");
    return { result, log };
  }

  // ---------------- opponents ----------------
  /** an AI team for a round: roughly what a decent player has by then */
  function enemyTeam(round, seed) {
    const rng = mulberry(seed);
    const size = Math.min(TEAM, 2 + Math.floor(round / 1.6));
    const pool = Object.keys(PETS).filter((k) => PETS[k].tier <= maxTier(round) && !PETS[k].ab?.token);
    const team = [];
    let budget = Math.floor((round - 1) * 1.7);          // merges / buffs a player would have collected
    for (let i = 0; i < size; i++) team.push(make(pool[Math.floor(rng() * pool.length)]));
    while (budget-- > 0) { const p = team[Math.floor(rng() * team.length)]; if (rng() < 0.5) merge(p); else { p.atk++; p.hp++; } }
    // tanky pets in front, glass cannons behind
    team.sort((x, y) => (y.hp - y.atk * 0.5) - (x.hp - x.atk * 0.5));
    return team;
  }

  const api = { PETS, TEAM, PRICE, REROLL, COINS, LIVES, WINS, make, clone, merge, onBuy, rollShop, battle, enemyTeam, maxTier, shopSize, mulberry };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.PetsEngine = api;
})(typeof window !== "undefined" ? window : globalThis);
