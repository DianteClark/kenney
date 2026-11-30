// Re-derive each level's star thresholds from bot play: ★★ ≈ 85% of the median winning score, ★★★ ≈ 80th percentile.
const fs = require("fs");
const E = require("/home/claude/kenney/games/gems/engine.js");
const path = "/home/claude/kenney/games/gems/levels.js";
const LEVELS = require(path);
const src = fs.readFileSync("/home/claude/tools/gembot.js", "utf8");
const play = new Function("E", "require", src.slice(src.indexOf("function play"), src.indexOf("const pct")) + "return play;")(E, require);
const pct = (a, p) => { const s = a.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
let text = fs.readFileSync(path, "utf8");
const lines = text.split("\n"); const idx = lines.map((l, i) => (l.trim().startsWith("{ moves:") ? i : -1)).filter((i) => i >= 0);
const ONLY = process.argv.slice(2).map((n) => +n - 1);
LEVELS.forEach((L, i) => {
  if (ONLY.length && !ONLY.includes(i)) return;
  const finals = [];
  for (let k = 0; k < 40; k++) { const r = play(L, 5000 + k); if (r.win) finals.push(r.score + r.movesLeft * 400); }
  const two = Math.round((pct(finals, 0.5) * 0.85) / 500) * 500, three = Math.max(two + 2000, Math.round(pct(finals, 0.8) / 500) * 500);
  lines[idx[i]] = lines[idx[i]].replace(/stars: \[\d+, \d+\]/, `stars: [${two}, ${three}]`);
  console.log(`L${i + 1}: wins ${finals.length}/40  stars ${two} / ${three}`);
});
fs.writeFileSync(path, lines.join("\n"));
