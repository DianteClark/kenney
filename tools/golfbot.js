(async () => {
  const G = __golf, game = G.game, V = G.THREE.Vector2;
  const R = 0.032, MAX = 3.4;
  const SAMPLES = Array.from({ length: 12 }, (_, i) => [Math.cos(i / 12 * Math.PI * 2), Math.sin(i / 12 * Math.PI * 2)]);
  function sim(px, pz, ang, power) {
    const p = { x: px, y: pz }, v = { x: Math.cos(ang) * MAX * Math.pow(power, 1.25), y: Math.sin(ang) * MAX * Math.pow(power, 1.25) };
    const dt = 1 / 480;
    for (let t = 0; t < 480 * 12; t++) {
      p.x += v.x * dt; p.y += v.y * dt;
      for (let it = 0; it < 6; it++) {
        let nx = 0, nz = 0, h = 0;
        for (const [sx, sz] of SAMPLES) if (G.sample(p.x + sx * R, p.y + sz * R) === 1) { nx -= sx; nz -= sz; h++; }
        if (!h) break;
        const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
        const vn = v.x * nx + v.y * nz;
        if (vn < 0 && it === 0) { v.x -= 1.7 * vn * nx; v.y -= 1.7 * vn * nz; }
        p.x += nx * 0.006; p.y += nz * 0.006;
      }
      const sp = Math.hypot(v.x, v.y);
      if (sp > 0) { const ns = Math.max(0, sp - (0.55 + sp * 0.55) * dt); v.x *= ns / sp; v.y *= ns / sp; }
      const dx = game.cup.x - p.x, dz = game.cup.y - p.y, d = Math.hypot(dx, dz);
      if (d < game.cupR * 1.6) { v.x += dx / (d + 1e-4) * 1.2 * dt; v.y += dz / (d + 1e-4) * 1.2 * dt; if (d < game.cupR * 0.85 && Math.hypot(v.x, v.y) < 2.4) return { holed: true, x: p.x, y: p.y }; }
      if (G.sample(p.x, p.y) === 2) return { pit: true, x: px, y: pz };
      if (Math.hypot(v.x, v.y) < 0.035) return { x: p.x, y: p.y };
    }
    return { x: p.x, y: p.y };
  }
  // path distance via BFS over tiles (centre to centre) + local
  function pathDist(x, y) {
    const tiles = [...game.tileMap.values()];
    const key = (t) => t.x + "," + t.z;
    const cupT = game.tileMap.get(Math.round(game.cup.x) + "," + Math.round(game.cup.y));
    const dist = new Map([[key(cupT), 0]]); const q = [cupT];
    while (q.length) { const t = q.shift(); for (const [dx, dz] of [[1,0],[-1,0],[0,1],[0,-1]]) { const n = game.tileMap.get((t.x+dx)+","+(t.z+dz)); if (n && !dist.has(key(n))) { dist.set(key(n), dist.get(key(t)) + 1); q.push(n); } } }
    const tk = Math.round(x) + "," + Math.round(y);
    const td = dist.has(tk) ? dist.get(tk) : 99;
    return td === 0 ? Math.hypot(game.cup.x - x, game.cup.y - y) : td + Math.hypot(Math.round(x) - x, Math.round(y) - y);
  }
  const res = [];
  for (let h = 9; h < 18; h++) {
    G.buildHole(h);
    let x = game.tee.x, y = game.tee.y, strokes = 0, holed = false;
    while (strokes < 10 && !holed) {
      let best = null;
      for (let a = 0; a < 72; a++) for (let pw = 0.12; pw <= 1.0; pw += 0.08) {
        const r = sim(x, y, a / 72 * Math.PI * 2, pw);
        const sc = r.holed ? -1 : r.pit ? 1e3 : pathDist(r.x, r.y);
        if (!best || sc < best.sc) best = { sc, r };
      }
      strokes++;
      if (best.r.holed) holed = true; else { x = best.r.x; y = best.r.y; }
    }
    res.push([h + 1, HOLES_PAR(h), strokes, holed]);
  }
  return res;
  function HOLES_PAR(h) { return game.hole ? null : null; }
})()
