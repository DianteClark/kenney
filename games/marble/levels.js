/* global module */
/* Marble Run puzzles: generated from a seed. A random path from the start cap to the goal is laid with
 * straights and corners, the rest of the board gets decoys, then every rotatable piece is scrambled.
 * Directions: 0 N, 1 E, 2 S, 3 W (clockwise). A piece's openings rotate with it. */
(function (root) {
  "use strict";
  const BASE = { straight: [0, 2], corner: [3, 0], cross: [0, 1, 2, 3], start: [0], goal: [0], empty: [] };
  const DR = [-1, 0, 1, 0], DC = [0, 1, 0, -1];
  const opens = (type, rot) => BASE[type].map((d) => (d + rot) % 4);

  function mulberry(seed) {
    let a = seed >>> 0;
    return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  // which rotation of `type` opens exactly the two directions a and b?
  function fit(type, a, b) {
    for (let r = 0; r < 4; r++) { const o = opens(type, r); if (o.includes(a) && o.includes(b) && o.length === 2) return r; }
    return -1;
  }

  function generate(index) {
    const rng = mulberry(9001 + index * 7919);
    const size = [[3, 4], [4, 4], [4, 5], [5, 5], [5, 6], [6, 6]][Math.min(5, Math.floor(index / 5))];
    const [R, C] = size;
    const CROSS = index >= 30; // second half: the track loops over itself through fixed crossings
    const minLen = CROSS ? 16 + Math.floor((index - 30) / 3) : Math.min(R * C - 2, 4 + index);
    for (let attempt = 0; attempt < 400; attempt++) {
      // start on the top edge pointing down into the board; walk until we can end at a goal cell
      const sc = Math.floor(rng() * C);
      const path = [[0, sc]];
      const seen = new Set(["0," + sc]);
      let ok = true;
      const crossed = new Set();
      while (path.length < minLen + Math.floor(rng() * 4)) {
        const [r, c] = path[path.length - 1];
        const opts = [0, 1, 2, 3].map((d) => [r + DR[d], c + DC[d]]).filter(([nr, nc]) => nr >= 0 && nc >= 0 && nr < R && nc < C && !seen.has(nr + "," + nc) && !(nr === 0 && path.length === 1 && nc !== c));
        if (CROSS && path.length > 2) {
          // cross straight over an earlier straight piece that runs the other way
          for (let d = 0; d < 4; d++) {
            const nr = r + DR[d], nc = c + DC[d], br = nr + DR[d], bc = nc + DC[d], key = nr + "," + nc;
            if (!seen.has(key) || crossed.has(key) || br < 0 || bc < 0 || br >= R || bc >= C || seen.has(br + "," + bc)) continue;
            const k = path.findIndex(([pr, pc]) => pr === nr && pc === nc);
            if (k <= 0 || k >= path.length - 1) continue;
            const a = path[k - 1], b = path[k + 1];
            const straightV = a[1] === b[1] && a[1] === nc, straightH = a[0] === b[0] && a[0] === nr;
            if ((d % 2 === 0 && straightH) || (d % 2 === 1 && straightV)) opts.push([nr, nc, br, bc]);
          }
        }
        if (!opts.length) { ok = false; break; }
        const nx = opts[Math.floor(rng() * opts.length)];
        if (nx.length === 4) { path.push([nx[0], nx[1]]); crossed.add(nx[0] + "," + nx[1]); path.push([nx[2], nx[3]]); seen.add(nx[2] + "," + nx[3]); }
        else { path.push(nx); seen.add(nx[0] + "," + nx[1]); }
      }
      if (CROSS && !crossed.size) continue;
      if (!ok || path.length < 3) continue;
      // build the solved board
      const grid = Array.from({ length: R }, () => Array.from({ length: C }, () => null));
      const dirTo = (a, b) => [0, 1, 2, 3].find((d) => a[0] + DR[d] === b[0] && a[1] + DC[d] === b[1]);
      let bad = false;
      path.forEach((cell, i) => {
        const [r, c] = cell;
        if (i === 0) { grid[r][c] = { type: "start", rot: dirTo(cell, path[1]), solved: dirTo(cell, path[1]), fixed: true, onPath: true }; return; }
        const inD = dirTo(cell, path[i - 1]);
        if (i === path.length - 1) { grid[r][c] = { type: "goal", rot: inD, solved: inD, fixed: true, onPath: true }; return; }
        if (CROSS && crossed.has(r + "," + c)) { grid[r][c] = { type: "cross", rot: 0, solved: 0, fixed: true, onPath: true, crossing: true }; return; }
        const outD = dirTo(cell, path[i + 1]);
        const type = (inD + 2) % 4 === outD ? "straight" : "corner";
        const rot = fit(type, inD, outD);
        if (rot < 0) bad = true;
        grid[r][c] = { type, rot, solved: rot, fixed: false, onPath: true };
      });
      if (bad) continue;
      // decoys everywhere else
      for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
        if (grid[r][c]) continue;
        const roll = rng();
        const type = roll < 0.12 ? "empty" : roll < 0.2 ? "cross" : roll < 0.6 ? "corner" : "straight";
        grid[r][c] = { type, rot: Math.floor(rng() * 4), solved: null, fixed: type === "empty" || type === "cross", onPath: false };
      }
      // later levels lock a few path pieces in place (already correct) to change the puzzle's shape
      if (index >= 10) path.slice(1, -1).forEach(([r, c]) => { if (rng() < 0.15) grid[r][c].locked = true; });
      // scramble every rotatable piece; count the fewest taps a perfect player needs
      let optimal = 0;
      for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
        const g = grid[r][c];
        if (g.fixed || g.locked) continue;
        g.rot = Math.floor(rng() * 4);
        if (g.onPath) {
          // taps rotate clockwise; a straight looks the same every 180°
          let k = (g.solved - g.rot + 4) % 4;
          if (g.type === "straight") k = k % 2;
          optimal += k;
        }
      }
      if (optimal < 2) continue;
      return { R, C, grid, path, optimal };
    }
    throw new Error("could not generate level " + index);
  }

  // follow the track from the start cap; returns the cells reached and whether the goal was entered
  function trace(L) {
    const { grid, R, C } = L;
    let [r, c] = L.path[0];
    const cells = [[r, c]];
    let d = opens("start", grid[r][c].rot)[0];
    for (let guard = 0; guard < R * C + 2; guard++) {
      const nr = r + DR[d], nc = c + DC[d];
      if (nr < 0 || nc < 0 || nr >= R || nc >= C) return { cells, done: false };
      const g = grid[nr][nc];
      const back = (d + 2) % 4;
      const o = opens(g.type, g.rot);
      if (!o.includes(back)) return { cells, done: false };
      cells.push([nr, nc]);
      if (g.type === "goal") return { cells, done: true, exitDirs: null };
      // cross: go straight through; otherwise take the other opening
      const out = g.type === "cross" ? d : o.find((x) => x !== back);
      if (out == null) return { cells, done: false };
      r = nr; c = nc; d = out;
    }
    return { cells, done: false };
  }

  const api = { generate, trace, opens, DR, DC, COUNT: 60 };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.MarbleLevels = api;
})(typeof window !== "undefined" ? window : globalThis);
