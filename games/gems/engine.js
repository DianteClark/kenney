/* global module */
/* Gem Drop – match-3 rules engine. Pure logic (no drawing), shared by the game and the Node test bot.
 * A swap returns a list of steps for the renderer to animate:
 *   { t: "swap", a, b } · { t: "unswap", a, b } · { t: "clear", cells, made, fired, score, combo }
 *   { t: "fall", moves: [{ id, r, c }], spawns: [{ id, r, c, color, special, from }] } · { t: "shuffle", gems }
 * Gems: { id, color (0..5, 6 = rainbow), special: null | "h" | "v" | "bomb" | "rainbow" }
 */
(function (root) {
  "use strict";
  const N = 8;

  function mulberry(seed) {
    let a = seed >>> 0;
    return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  class Engine {
    constructor(level, seed) {
      this.L = level;
      this.rng = mulberry(seed == null ? (Math.random() * 1e9) | 0 : seed);
      this.colors = level.colors || 5;
      this.nextId = 1;
      this.mask = []; this.jelly = []; this.ice = [];
      const rows = level.mask || [];
      for (let r = 0; r < N; r++) {
        this.mask.push([]); this.jelly.push([]); this.ice.push([]);
        for (let c = 0; c < N; c++) {
          const ch = (rows[r] || "........")[c] || ".";
          this.mask[r].push(ch !== "#");
          this.jelly[r].push(ch === "j" ? 1 : ch === "J" ? 2 : 0);
          this.ice[r].push(ch === "i" ? 1 : ch === "I" ? 2 : 0);
        }
      }
      this.moves = level.moves;
      this.score = 0;
      this.collected = new Array(7).fill(0);
      this.stats = { rainbows: 0, bombs: 0, lines: 0, maxCombo: 0 };
      this.fill();
    }

    locked(r, c) { return this.ice[r] && this.ice[r][c] > 0; }
    open(r, c) { return r >= 0 && c >= 0 && r < N && c < N && this.mask[r][c]; }
    gem(color, special) { return { id: this.nextId++, color, special: special || null }; }
    randColor() { return Math.floor(this.rng() * this.colors); }

    fill() {
      // random board with no ready-made matches and at least one move
      for (let tries = 0; tries < 200; tries++) {
        this.grid = [];
        for (let r = 0; r < N; r++) {
          this.grid.push([]);
          for (let c = 0; c < N; c++) {
            if (!this.open(r, c)) { this.grid[r].push(null); continue; }
            let col, guard = 0;
            do { col = this.randColor(); guard++; } while (guard < 20 && (
              (c >= 2 && this.colorAt(r, c - 1) === col && this.colorAt(r, c - 2) === col) ||
              (r >= 2 && this.colorAt(r - 1, c) === col && this.colorAt(r - 2, c) === col)));
            this.grid[r].push(this.gem(col));
          }
        }
        if (!this.findRuns().length && this.findMove()) return;
      }
    }

    colorAt(r, c) { const g = this.open(r, c) && this.grid[r] && this.grid[r][c]; return g ? g.color : -1; }

    // ---- matching ----
    findRuns() {
      const runs = [];
      for (let r = 0; r < N; r++) {
        let c = 0;
        while (c < N) {
          const col = this.colorAt(r, c);
          let e = c + 1;
          while (col >= 0 && col < 6 && e < N && this.colorAt(r, e) === col) e++;
          if (col >= 0 && col < 6 && e - c >= 3) runs.push({ dir: "h", color: col, cells: Array.from({ length: e - c }, (_, i) => [r, c + i]) });
          c = e;
        }
      }
      for (let c = 0; c < N; c++) {
        let r = 0;
        while (r < N) {
          const col = this.colorAt(r, c);
          let e = r + 1;
          while (col >= 0 && col < 6 && e < N && this.colorAt(e, c) === col) e++;
          if (col >= 0 && col < 6 && e - r >= 3) runs.push({ dir: "v", color: col, cells: Array.from({ length: e - r }, (_, i) => [r + i, c]) });
          r = e;
        }
      }
      return runs;
    }

    wouldMatch(r1, c1, r2, c2) {
      const a = this.grid[r1][c1], b = this.grid[r2][c2];
      if (!a || !b) return false;
      if (a.special === "rainbow" || b.special === "rainbow") return true;
      if (a.special && b.special) return true; // two specials always combine
      this.grid[r1][c1] = b; this.grid[r2][c2] = a;
      const ok = this.findRuns().length > 0;
      this.grid[r1][c1] = a; this.grid[r2][c2] = b;
      return ok;
    }

    findMove() {
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
        if (!this.grid[r] || !this.grid[r][c] || this.locked(r, c)) continue;
        if (c + 1 < N && this.grid[r][c + 1] && !this.locked(r, c + 1) && this.wouldMatch(r, c, r, c + 1)) return [[r, c], [r, c + 1]];
        if (r + 1 < N && this.grid[r + 1] && this.grid[r + 1][c] && !this.locked(r + 1, c) && this.wouldMatch(r, c, r + 1, c)) return [[r, c], [r + 1, c]];
      }
      return null;
    }

    allMoves() {
      const out = [];
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
        if (!this.grid[r][c] || this.locked(r, c)) continue;
        if (c + 1 < N && this.grid[r][c + 1] && !this.locked(r, c + 1) && this.wouldMatch(r, c, r, c + 1)) out.push([[r, c], [r, c + 1]]);
        if (r + 1 < N && this.grid[r + 1][c] && !this.locked(r + 1, c) && this.wouldMatch(r, c, r + 1, c)) out.push([[r, c], [r + 1, c]]);
      }
      return out;
    }

    // ---- a player move ----
    swap(r1, c1, r2, c2) {
      const steps = [];
      if (this.moves <= 0 || Math.abs(r1 - r2) + Math.abs(c1 - c2) !== 1) return { valid: false, steps };
      const a = this.grid[r1][c1], b = this.grid[r2][c2];
      if (!a || !b) return { valid: false, steps };
      if (this.locked(r1, c1) || this.locked(r2, c2)) return { valid: false, frozen: true, steps };
      if (!this.wouldMatch(r1, c1, r2, c2)) return { valid: false, steps: [{ t: "swap", a: [r1, c1], b: [r2, c2] }, { t: "unswap", a: [r1, c1], b: [r2, c2] }] };
      this.grid[r1][c1] = b; this.grid[r2][c2] = a;
      this.moves--;
      steps.push({ t: "swap", a: [r1, c1], b: [r2, c2] });
      let combo = 1;
      // special + special or rainbow swaps resolve straight away
      const first = this.comboSwap(r1, c1, r2, c2, a, b);
      if (first) { steps.push(this.applyClear(first.cells, [], first.fired, combo)); steps.push(this.gravity()); combo++; }
      const moved = [[r2, c2], [r1, c1]];
      for (let guard = 0; guard < 60; guard++) {
        const runs = this.findRuns();
        if (!runs.length) break;
        steps.push(this.resolveRuns(runs, guard === 0 && !first ? moved : null, combo));
        steps.push(this.gravity());
        combo++;
      }
      this.stats.maxCombo = Math.max(this.stats.maxCombo, combo - 1);
      if (!this.findMove() && this.moves > 0) steps.push(this.shuffle());
      return { valid: true, steps };
    }

    comboSwap(r1, c1, r2, c2, a, b) {
      // a moved to (r2,c2), b moved to (r1,c1)
      const cells = new Map(), fired = [];
      const add = (r, c) => { if (this.open(r, c) && this.grid[r][c]) cells.set(r + "," + c, [r, c]); };
      const all = (fn) => { for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (this.grid[r][c] && fn(this.grid[r][c])) add(r, c); };
      const isR = (g) => g.special === "rainbow";
      if (isR(a) && isR(b)) { a.special = null; b.special = null; all(() => true); fired.push({ kind: "rainbow", r: r2, c: c2 }); return { cells: [...cells.values()], fired }; }
      if (isR(a) || isR(b)) {
        const rb = isR(a) ? [r2, c2] : [r1, c1], other = isR(a) ? b : a;
        (isR(a) ? a : b).special = null; // the rainbow is spent by this swap
        add(rb[0], rb[1]);
        fired.push({ kind: "rainbow", r: rb[0], c: rb[1], color: other.color });
        if (other.special) {
          // every gem of that colour becomes the other special and goes off
          all((g) => g.color === other.color);
          for (const [r, c] of [...cells.values()]) { const g = this.grid[r][c]; if (g && g.color === other.color && !g.special) g.special = other.special === "bomb" ? "bomb" : (this.rng() < 0.5 ? "h" : "v"); }
        } else all((g) => g.color === other.color);
        return { cells: [...cells.values()], fired };
      }
      if (a.special && b.special) {
        const big = a.special === "bomb" && b.special === "bomb";
        const mixed = (a.special === "bomb") !== (b.special === "bomb");
        const [cr, cc] = [r2, c2];
        if (big) { for (let r = cr - 2; r <= cr + 2; r++) for (let c = cc - 2; c <= cc + 2; c++) add(r, c); fired.push({ kind: "bomb", r: cr, c: cc, size: 2 }); }
        else if (mixed) { for (let d = -1; d <= 1; d++) { for (let i = 0; i < N; i++) { add(cr + d, i); add(i, cc + d); } } fired.push({ kind: "cross3", r: cr, c: cc }); }
        else { for (let i = 0; i < N; i++) { add(cr, i); add(i, cc); } fired.push({ kind: "cross", r: cr, c: cc }); }
        a.special = null; b.special = null; // their effect is the combo above
        return { cells: [...cells.values()], fired };
      }
      return null;
    }

    resolveRuns(runs, moved, combo) {
      const cells = new Map();
      runs.forEach((run) => run.cells.forEach(([r, c]) => cells.set(r + "," + c, [r, c])));
      // which specials do these runs create?
      const made = [];
      const used = new Set();
      const key = (r, c) => r + "," + c;
      // L / T shapes: a horizontal and a vertical run of the same colour that cross
      for (const h of runs) {
        if (h.dir !== "h") continue;
        for (const v of runs) {
          if (v.dir !== "v" || v.color !== h.color) continue;
          const x = h.cells.find(([r, c]) => v.cells.some(([r2, c2]) => r2 === r && c2 === c));
          if (x && !used.has(h) && !used.has(v)) { used.add(h); used.add(v); made.push({ r: x[0], c: x[1], color: h.color, special: "bomb" }); }
        }
      }
      for (const run of runs) {
        if (used.has(run) || run.cells.length < 4) continue;
        const pick = (moved && run.cells.find(([r, c]) => moved.some(([mr, mc]) => mr === r && mc === c))) || run.cells[Math.floor(run.cells.length / 2)];
        made.push({ r: pick[0], c: pick[1], color: run.color, special: run.cells.length >= 5 ? "rainbow" : run.dir });
      }
      const madeAt = new Set(made.map((m) => key(m.r, m.c)));
      const step = this.applyClear([...cells.values()], made, [], combo, madeAt);
      return step;
    }

    // Clear cells (setting off any specials inside), then place newly made specials.
    applyClear(list, made, fired, combo, keepSet) {
      const cells = new Map(list.map(([r, c]) => [r + "," + c, [r, c]]));
      const keep = keepSet || new Set();
      const queue = [...cells.values()];
      const firedSet = new Set();
      const add = (r, c) => { const k = r + "," + c; if (this.open(r, c) && this.grid[r][c] && !cells.has(k)) { cells.set(k, [r, c]); queue.push([r, c]); } };
      while (queue.length) {
        const [r, c] = queue.shift();
        const g = this.grid[r][c];
        if (!g || !g.special || keep.has(r + "," + c) || firedSet.has(g.id)) continue;
        firedSet.add(g.id);
        if (g.special === "h") { for (let i = 0; i < N; i++) add(r, i); fired.push({ kind: "h", r, c }); this.stats.lines++; }
        else if (g.special === "v") { for (let i = 0; i < N; i++) add(i, c); fired.push({ kind: "v", r, c }); this.stats.lines++; }
        else if (g.special === "bomb") { for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) add(r + dr, c + dc); fired.push({ kind: "bomb", r, c, size: 1 }); this.stats.bombs++; }
        else if (g.special === "rainbow") {
          // a rainbow caught in a blast takes out the most common colour
          const counts = new Array(6).fill(0);
          for (let rr = 0; rr < N; rr++) for (let cc = 0; cc < N; cc++) { const q = this.grid[rr][cc]; if (q && q.color < 6) counts[q.color]++; }
          const col = counts.indexOf(Math.max(...counts));
          for (let rr = 0; rr < N; rr++) for (let cc = 0; cc < N; cc++) { const q = this.grid[rr][cc]; if (q && q.color === col) add(rr, cc); }
          fired.push({ kind: "rainbow", r, c, color: col });
        }
      }
      // score + collection + jelly
      let removed = 0;
      const out = [];
      for (const [k, [r, c]] of cells) {
        const g = this.grid[r][c];
        if (!g) continue;
        if (this.jelly[r][c] > 0) this.jelly[r][c]--;
        if (this.ice[r][c] > 0) this.ice[r][c]--;
        if (keep.has(k)) continue;
        out.push({ r, c, id: g.id, color: g.color, special: g.special });
        if (g.color >= 0 && g.color < 7) this.collected[g.color]++;
        this.grid[r][c] = null;
        removed++;
      }
      const madeOut = [];
      for (const m of made) {
        const g = this.grid[m.r][m.c];
        if (g) {
          if (m.special === "rainbow") { g.color = 6; this.stats.rainbows++; }
          g.special = m.special;
          madeOut.push({ id: g.id, r: m.r, c: m.c, special: m.special, color: g.color });
        }
      }
      const pts = (removed * 60 + madeOut.length * 120 + fired.length * 200) * combo;
      this.score += pts;
      return { t: "clear", cells: out, made: madeOut, fired, score: pts, combo, jelly: this.jelly.map((row) => row.slice()), ice: this.ice.map((row) => row.slice()) };
    }

    gravity() {
      const moves = [], spawns = [];
      for (let c = 0; c < N; c++) {
        // walk up the column, dropping gems into the lowest free open cell
        let write = N - 1;
        while (write >= 0 && !this.open(write, c)) write--;
        for (let r = N - 1; r >= 0; r--) {
          if (!this.open(r, c)) continue;
          const g = this.grid[r][c];
          if (g) {
            if (r !== write) { this.grid[write][c] = g; this.grid[r][c] = null; moves.push({ id: g.id, r: write, c }); }
            write--;
            while (write >= 0 && !this.open(write, c)) write--;
          }
        }
        let k = 0;
        for (let r = N - 1; r >= 0; r--) {
          if (!this.open(r, c) || this.grid[r][c]) continue;
          const g = this.gem(this.randColor());
          this.grid[r][c] = g;
          spawns.push({ id: g.id, r, c, color: g.color, special: null, from: -1 - k });
          k++;
        }
      }
      return { t: "fall", moves, spawns };
    }

    shuffle() {
      const list = [];
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (this.grid[r][c]) list.push(this.grid[r][c]);
      for (let tries = 0; tries < 100; tries++) {
        for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(this.rng() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
        let k = 0;
        for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (this.open(r, c)) this.grid[r][c] = list[k++];
        if (!this.findRuns().length && this.findMove()) break;
      }
      const gems = [];
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (this.grid[r][c]) gems.push({ id: this.grid[r][c].id, r, c });
      return { t: "shuffle", gems };
    }

    // ---- goals ----
    iceLeft() { let n = 0; for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) n += this.ice[r][c]; return n; }
    jellyLeft() { let n = 0; for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) n += this.jelly[r][c]; return n; }
    goalProgress() {
      const g = this.L.goal;
      if (g.type === "score") return { done: this.score >= g.target, parts: [{ have: this.score, need: g.target }] };
      if (g.type === "collect") {
        const parts = g.items.map(([col, n]) => ({ color: col, have: Math.min(n, this.collected[col]), need: n }));
        return { done: parts.every((p) => p.have >= p.need), parts };
      }
      if (g.type === "ice") { const il = this.iceLeft(); return { done: il === 0, parts: [{ have: this.iceTotal - il, need: this.iceTotal }] }; }
      const left = this.jellyLeft();
      return { done: left === 0, parts: [{ have: this.jellyTotal - left, need: this.jellyTotal }] };
    }
  }

  // jelly total is fixed per level: count it once
  const orig = Engine.prototype.constructor;
  void orig;
  function create(level, seed) {
    const e = new Engine(level, seed);
    e.jellyTotal = e.jellyLeft();
    e.iceTotal = e.iceLeft();
    return e;
  }

  const api = { create, N };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.GemEngine = api;
})(typeof window !== "undefined" ? window : globalThis);
