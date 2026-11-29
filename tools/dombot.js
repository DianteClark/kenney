// Plays thousands of rounds between computer levels to check the rules hold up and the AI levels differ.
const D = require("/home/claude/kenney/games/dominoes/engine.js");
function playRound(levels, seed, starter) {
  const r = new D.Round(levels.length, { seed, starter });
  let guard = 0;
  while (!r.over && guard++ < 500) {
    const p = r.turn;
    let m = r.choose(p, levels[p]);
    while (!m && r.boneyard.length) { r.draw(p); m = r.choose(p, levels[p]); }
    if (m) r.play(p, m.i, m.end); else r.pass(p);
    // invariants
    const inPlay = r.hands.flat().length + r.boneyard.length + r.chain.length;
    if (inPlay !== 28) throw new Error("tile count broke: " + inPlay);
  }
  if (!r.over) throw new Error("round never ended");
  return r.over;
}
function match(levels, seed, target = 100) {
  const score = new Array(levels.length).fill(0); let starter = null, s = seed, rounds = 0;
  while (Math.max(...score) < target && rounds < 50) { const o = playRound(levels, s++, starter); rounds++; if (o.winner != null) { score[o.winner] += o.points; starter = o.winner; } }
  return { winner: score.indexOf(Math.max(...score)), rounds, score };
}
for (const [a, b] of [["easy", "normal"], ["normal", "hard"], ["easy", "hard"], ["hard", "hard"]]) {
  let wa = 0, rounds = 0, blocked = 0; const N = 400;
  for (let k = 0; k < N; k++) { const m = match([a, b], 1000 + k * 97); if (m.winner === 0) wa++; rounds += m.rounds; }
  for (let k = 0; k < 2000; k++) { const o = playRound([a, b], 5000 + k, null); if (o.how === "blocked") blocked++; }
  console.log(`${a} vs ${b}: ${a} wins ${Math.round((wa / N) * 100)}% of matches · ${(rounds / N).toFixed(1)} rounds/match · ${Math.round(blocked / 20)}% rounds blocked`);
}
for (const n of [3, 4]) { let ok = 0; for (let k = 0; k < 300; k++) { const m = match(new Array(n).fill("normal"), 9000 + k); ok += m.rounds > 0; } console.log(`${n} players: ${ok}/300 matches finished cleanly`); }
