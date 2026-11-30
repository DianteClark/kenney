/* global module */
/* Dominoes (draw game) – rules + computer players. Pure logic, shared by the game and the test bot.
 * Tiles are [lo, hi] with lo <= hi. The chain's open ends are this.ends = { L, R } (null before the first tile). */
(function (root) {
  "use strict";

  function mulberry(seed) {
    let a = seed >>> 0;
    return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const pips = (t) => t[0] + t[1];
  const isDouble = (t) => t[0] === t[1];

  class Round {
    constructor(players, opts) {
      opts = opts || {};
      this.rng = mulberry(opts.seed == null ? (Math.random() * 1e9) | 0 : opts.seed);
      this.n = players;
      const all = [];
      for (let a = 0; a <= 6; a++) for (let b = a; b <= 6; b++) all.push([a, b]);
      for (let i = all.length - 1; i > 0; i--) { const j = Math.floor(this.rng() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
      const per = players === 2 ? 7 : 5;
      this.hands = [];
      for (let p = 0; p < players; p++) this.hands.push(all.splice(0, per));
      this.boneyard = all;
      this.ends = { L: null, R: null };
      this.chain = [];            // { tile, end: "L"|"R"|null, near, far, by }
      this.passes = 0;
      this.missing = Array.from({ length: players }, () => new Set()); // numbers each player showed they lack
      this.over = null;
      this.fives = !!opts.fives;
      this.endRec = { L: null, R: null };
      // who opens: the forced opener (highest double, else highest tile) unless a previous winner starts
      if (opts.starter != null) { this.turn = opts.starter; this.forced = null; }
      else {
        let best = null;
        for (let p = 0; p < players; p++) for (const t of this.hands[p]) {
          const key = (isDouble(t) ? 100 : 0) + pips(t) * 2 + t[1] / 10;
          if (!best || key > best.key) best = { p, t, key };
        }
        this.turn = best.p; this.forced = best.t;
      }
    }

    moves(p) {
      const h = this.hands[p], out = [];
      if (!this.chain.length) {
        h.forEach((t, i) => { if (!this.forced || (t[0] === this.forced[0] && t[1] === this.forced[1])) out.push({ i, end: "R" }); });
        return out;
      }
      const { L, R } = this.ends;
      h.forEach((t, i) => {
        const fitsL = t[0] === L || t[1] === L, fitsR = t[0] === R || t[1] === R;
        if (fitsL) out.push({ i, end: "L" });
        if (fitsR && !(fitsL && L === R)) out.push({ i, end: "R" });
      });
      return out;
    }

    play(p, i, end) {
      const t = this.hands[p][i];
      let near, far, side = end;
      if (!this.chain.length) { near = t[0]; far = t[1]; this.ends = { L: t[0], R: t[1] }; side = null; this.forced = null; }
      else {
        const open = this.ends[end];
        if (t[0] === open) { near = t[0]; far = t[1]; } else if (t[1] === open) { near = t[1]; far = t[0]; } else throw new Error("tile does not fit");
        this.ends[end] = far;
      }
      this.hands[p].splice(i, 1);
      const rec = { tile: t, end: side, near, far, by: p };
      this.chain.push(rec);
      if (side == null) this.endRec = { L: rec, R: rec }; else this.endRec[side] = rec;
      if (this.fives) { const sum = this.endSum(); rec.fives = sum > 0 && sum % 5 === 0 ? sum : 0; }
      this.passes = 0;
      if (!this.hands[p].length) this.finish(p, "domino");
      else this.turn = (p + 1) % this.n;
      return rec;
    }

    // All Fives: the open ends added up (a double at an end counts both halves)
    endSum() {
      if (this.chain.length === 1) { const t = this.chain[0].tile; return t[0] + t[1]; }
      let sum = 0;
      for (const e of ["L", "R"]) { const rec = this.endRec[e]; sum += this.ends[e] * (isDouble(rec.tile) ? 2 : 1); }
      return sum;
    }
    // what a move would score in All Fives, without playing it
    fivesFor(p, m) {
      const t = this.hands[p][m.i];
      if (!this.chain.length) { const v = t[0] + t[1]; return v % 5 === 0 ? v : 0; }
      const open = this.ends[m.end], far = t[0] === open ? t[1] : t[0];
      const other = m.end === "L" ? "R" : "L", oRec = this.endRec[other];
      const sum = far * (isDouble(t) ? 2 : 1) + this.ends[other] * (isDouble(oRec.tile) ? 2 : 1);
      return sum > 0 && sum % 5 === 0 ? sum : 0;
    }

    draw(p) {
      if (!this.boneyard.length) return null;
      if (this.ends.L != null) { this.missing[p].add(this.ends.L); this.missing[p].add(this.ends.R); }
      const t = this.boneyard.pop();
      this.hands[p].push(t);
      return t;
    }

    pass(p) {
      if (this.ends.L != null) { this.missing[p].add(this.ends.L); this.missing[p].add(this.ends.R); }
      this.passes++;
      if (this.passes >= this.n) {
        // blocked: lowest hand wins
        const totals = this.hands.map((h) => h.reduce((a, t) => a + pips(t), 0));
        const low = Math.min(...totals);
        const winners = totals.map((v, i) => (v === low ? i : -1)).filter((i) => i >= 0);
        this.finish(winners.length === 1 ? winners[0] : null, "blocked");
      } else this.turn = (p + 1) % this.n;
    }

    finish(winner, how) {
      const totals = this.hands.map((h) => h.reduce((a, t) => a + pips(t), 0));
      const points = winner == null ? 0 : totals.reduce((a, v, i) => a + (i === winner ? 0 : v), 0);
      this.over = { winner, how, points, totals };
    }

    // ---- computer players ----
    choose(p, level) {
      const ms = this.moves(p);
      if (!ms.length) return null;
      if (level === "easy") return ms[Math.floor(this.rng() * ms.length)];
      const h = this.hands[p];
      const count = new Array(7).fill(0);
      h.forEach((t) => { count[t[0]]++; if (!isDouble(t)) count[t[1]]++; });
      let best = null, bs = -1e9;
      for (const m of ms) {
        const t = h[m.i];
        let s = pips(t) + (isDouble(t) ? 4 : 0);                       // dump heavy tiles and awkward doubles
        if (this.fives) s += this.fivesFor(p, m) * (level === "hard" ? 2 : 1.2);
        if (level === "hard" && this.chain.length) {
          const open = this.ends[m.end];
          const far = t[0] === open ? t[1] : t[0];
          const otherEnd = this.ends[m.end === "L" ? "R" : "L"];
          s += (count[far] - 1) * 2.5;                                   // keep ends we can follow
          for (let q = 0; q < this.n; q++) {
            if (q === p) continue;
            if (this.missing[q].has(far)) s += 6;                        // leave numbers rivals have shown they lack
            if (this.missing[q].has(otherEnd) && far === otherEnd) s += 4;
            if (this.hands[q].length <= 2) s += pips(t) * 0.5;           // someone is about to go out: shed points
          }
        }
        s += this.rng() * 0.5;
        if (s > bs) { bs = s; best = m; }
      }
      return best;
    }
  }

  const api = { Round, pips, isDouble };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Dominoes = api;
})(typeof window !== "undefined" ? window : globalThis);
