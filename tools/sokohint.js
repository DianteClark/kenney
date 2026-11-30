(async () => {
  const out = [];
  for (const li of [0, 20, 35]) {
    Kit.game.scene.getScenes(true)[0].scene.start("Play", { index: li });
    await new Promise(r => setTimeout(r, 900));
    const sc = Kit.game.scene.getScene("Play");
    const t0 = performance.now(); let pushes = 0, ok = false;
    for (let i = 0; i < 60; i++) {
      const h = sc.solve();
      if (h === "done" || sc.won) { ok = true; break; }
      if (!h) break;
      sc.player.x = h.sx; sc.player.y = h.sy; sc.pSpr.setPosition(h.sx * 64 + 32, h.sy * 64 + 30);
      sc.step(h.dir); pushes++;
      await new Promise(r => setTimeout(r, 180));
    }
    out.push({ li, ok: ok || sc.won, pushes, par: sc.level.pushes, ms: Math.round(performance.now() - t0) });
  }
  return out;
})()
