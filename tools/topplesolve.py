"""Greedy auto-solver: for each Topple level, try a grid of shots for every ball and keep the best.
Proves each level can be cleared with the ammo it gives (and how many balls a good player needs)."""
import asyncio, json, sys, time
from playwright.async_api import async_playwright

JS = r"""(() => {
window.__solve = async (i, plan) => {
  const fresh = () => new Promise((res) => {
    const cur = Kit.game.scene.getScene('Level');
    Kit.game.scene.getScenes(true).forEach((s) => { if (s.scene.key !== 'Level') Kit.game.scene.stop(s.scene.key); });
    cur.events.once('create', () => { cur.scene.pause(); res(cur); });
    if (cur.scene.isActive() || cur.scene.isPaused()) cur.scene.restart({ index: i }); else Kit.game.scene.start('Level', { index: i });
  });
  const s = await fresh();
  let T = s.nowT + 1500;
  const step = (n) => { for (let k = 0; k < n; k++) { T += 1000 / 60; s.matter.world.step(1000 / 60); s.update(T); } };
  step(90);                                   // let it settle, as in real play
  for (const [ang, pow] of plan) {
    if (!s.aliens.some((a) => a.alive) || !s.ammo.length) break;
    s.state = 'next'; s.nextShot();
    s.tweens.killTweensOf(s.ball); s.ball.setScale(s.k * 0.8);
    s.launch(ang * Math.PI / 180, pow);
    for (let n = 0; n < 600 && s.state === 'flying'; n++) step(1);
    step(110);                                // settle like the real 1.1s pause
  }
  return { alive: s.aliens.filter((a) => a.alive).length, score: s.score, ammoLeft: s.ammo.length };
};
})()"""

async def main():
    only = [int(a) - 1 for a in sys.argv[1:]] or list(range(12))
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        ctx = await b.new_context(viewport={"width": 844, "height": 390}, has_touch=True, is_mobile=True)
        page = await ctx.new_page(); errs = []; page.on("pageerror", lambda e: errs.append(str(e)))
        await page.goto("http://localhost:8123/games/topple/"); await page.wait_for_timeout(3500)
        await page.evaluate(JS)
        cands = [(a, pw) for a in range(-6, -70, -4) for pw in (0.5, 0.6, 0.7, 0.8, 0.9, 1.0)]
        for i in only:
            t0 = time.time()
            ammo = len(await page.evaluate(f"window.TOPPLE_LEVELS[{i}].ammo"))
            plan = []; res = None
            for shot in range(ammo):
                best = None
                for c in cands:
                    r = await page.evaluate("([i, plan]) => window.__solve(i, plan)", [i, plan + [list(c)]])
                    key = (r["alive"], -r["score"])
                    if best is None or key < best[0]: best = (key, c, r)
                    if r["alive"] == 0 and r["ammoLeft"] >= ammo - shot - 1: break
                plan.append(list(best[1])); res = best[2]
                if res["alive"] == 0: break
            print(json.dumps({"level": i + 1, "cleared": res["alive"] == 0, "alienLeft": res["alive"], "ballsUsed": len(plan), "of": ammo, "score": res["score"], "plan": plan, "secs": round(time.time() - t0)}), flush=True)
        print("errors", errs[:3])
        await b.close()

asyncio.run(main())
