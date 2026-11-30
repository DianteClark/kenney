// Plays every Gem Drop level many times with a simple greedy bot and reports win rate and scores.
const E = require("/home/claude/kenney/games/gems/engine.js");
const LEVELS = require("/home/claude/kenney/games/gems/levels.js");
const runs = +process.argv[2] || 40;
const only = process.argv.slice(3).map((n) => +n - 1);
function play(L, seed) {
  const e = E.create(L, seed);
  let guard = 0;
  while (e.moves > 0 && !e.goalProgress().done && guard++ < 200) {
    const moves = e.allMoves();
    if (!moves.length) { e.shuffle(); continue; }
    // greedy-ish: try each move on a throwaway copy is too slow; score by immediate match size + specials + goal colour
    let best = null, bs = -1;
    for (const [a, b] of moves) {
      const ga = e.grid[a[0]][a[1]], gb = e.grid[b[0]][b[1]];
      let s = Math.random() * 2;
      if (ga.special || gb.special) s += 30;
      e.grid[a[0]][a[1]] = gb; e.grid[b[0]][b[1]] = ga;
      for (const run of e.findRuns()) {
        s += run.cells.length * run.cells.length;
        if (L.goal.type === "collect" && L.goal.items.some(([c]) => c === run.color)) s += 10;
        if (L.goal.type === "jelly") s += run.cells.reduce((n, [r, c]) => n + e.jelly[r][c] * 14, 0);
        if (e.ice) s += run.cells.reduce((n, [r, c]) => n + e.ice[r][c] * (L.goal.type === "ice" ? 16 : 5), 0);
        s += (8 - run.cells[0][0]) * 0.3; // prefer lower matches (more cascades)
      }
      e.grid[a[0]][a[1]] = ga; e.grid[b[0]][b[1]] = gb;
      if (s > bs) { bs = s; best = [a, b]; }
    }
    e.swap(best[0][0], best[0][1], best[1][0], best[1][1]);
  }
  return { win: e.goalProgress().done, score: e.score, movesLeft: e.moves, combo: e.stats.maxCombo };
}
const pct = (a, p) => { const s = a.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
LEVELS.forEach((L, i) => {
  if (only.length && !only.includes(i)) return;
  const res = [];
  for (let k = 0; k < runs; k++) res.push(play(L, 1000 + k));
  const wins = res.filter((r) => r.win);
  // final score in the game also adds leftover-move bonus: estimate +400 per move left
  const finals = wins.map((r) => r.score + r.movesLeft * 400);
  console.log(`L${String(i + 1).padStart(2)} ${L.goal.type.padEnd(7)} win ${String(Math.round((wins.length / runs) * 100)).padStart(3)}%  ` +
    `movesLeft p50 ${wins.length ? pct(wins.map((r) => r.movesLeft), 0.5) : "-"}  final p50 ${wins.length ? pct(finals, 0.5) : "-"} p80 ${wins.length ? pct(finals, 0.8) : "-"}  stars ${L.stars}`);
});
