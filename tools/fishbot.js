(async () => {
  const s = Kit.game.scene.getScene("Sea");
  s.startRun();
  const t0 = performance.now(); const log = [];
  await new Promise((res) => {
    const iv = setInterval(() => {
      if (s.state !== "play" || performance.now() - t0 > 150000) { clearInterval(iv); return res(); }
      const p = s.player, ps = [0.42, 0.53, 0.66, 0.8, 0.96, 1.16][s.level];
      let tx = p.x, ty = p.y, best = 1e9;
      // flee vector from threats
      let fx = 0, fy = 0;
      for (const f of s.fish) {
        if (f.ambient) continue;
        const d = Math.hypot(f.spr.x - p.x, f.spr.y - p.y);
        const threat = f.giant || f.kind === "brown" && s.level < 4 || f.scale > ps * 1.06;
        if (threat && d < 260) { fx += (p.x - f.spr.x) / d * (260 - d); fy += (p.y - f.spr.y) / d * (260 - d); }
        if (!threat && f.scale < ps * 0.97 && d < best) { best = d; tx = f.spr.x + f.vx * 0.3; ty = f.spr.y; }
      }
      if (Math.hypot(fx, fy) > 40) { tx = p.x + fx * 2; ty = p.y + fy * 2; }
      s.target.x = Math.max(30, Math.min(s.scale.width - 30, tx)); s.target.y = Math.max(40, Math.min(s.scale.height - 106, ty));
    }, 50);
  });
  return { state: s.state, level: s.level + 1, score: s.score, lives: s.lives, eaten: s.stats.eaten, secs: Math.round((performance.now() - t0) / 1000) };
})()
