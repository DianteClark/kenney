import asyncio, json
from playwright.async_api import async_playwright
BOT = r"""(async (runs) => {
  const out = [];
  for (let r = 0; r < runs; r++) {
    Kit.game.scene.getScene('Game').scene.restart({ skipTitle: true });
    await new Promise((res) => setTimeout(res, 400));
    const s = Kit.game.scene.getScene('Game');
    s.scene.pause(); // we drive update() ourselves
    let over = null;
    s.gameOver = () => { over = over || { climb: Math.round(s.maxClimb), dead: s.dead }; s.state = 'over'; };
    let goal = null;
    s.steer = () => {
      const p = s.player;
      const ok = (pl) => !pl.gone && !pl.crumble;
      // re-pick the goal when we have none, or we fell past it
      if (!goal || goal.gone || (s.vy > 0 && p.y > goal.top + 4) || (s.vy < 0 && goal.top >= p.y - 20)) {
        goal = null; let bd = 1e9;
        for (const pl of s.platforms) {
          if (!ok(pl)) continue;
          const dyy = pl.top - p.y;           // negative = above us
          const want = s.vy < 0 ? (dyy < -30 && dyy > -360) : (dyy > -4 && dyy < 600);
          if (!want) continue;
          const d = Math.abs(dyy) * (s.vy < 0 ? 0.5 : 1) + Math.abs(pl.x - p.x) * 0.5;
          if (d < bd) { bd = d; goal = pl; }
        }
      }
      if (!goal) return 0;
      let dx = goal.x - p.x; const Wd = s.scale.width + 80;
      if (dx > Wd / 2) dx -= Wd; else if (dx < -Wd / 2) dx += Wd;
      return Math.abs(dx) < 10 ? 0 : Math.sign(dx);
    };
    let t = 0;
    for (let i = 0; i < 60 * 240 && !over; i++) { t += 16.7; s.update(t, 16.7); }
    if (!over) {
      const p = s.player;
      const near = s.platforms.filter((pl) => Math.abs(pl.top - p.y) < 600).map((pl) => [Math.round(pl.x), Math.round(pl.top - p.y), pl.crumble ? 'C' : pl.move ? 'M' : pl.spring ? 'S' : '', pl.gone ? 'gone' : '']);
      out.push({ climb: Math.round(s.maxClimb), alive: true, px: Math.round(p.x), vy: Math.round(s.vy), W: s.scale.width, near: JSON.stringify(near), goal: goal && [Math.round(goal.x), Math.round(goal.top - p.y)] });
      continue;
    }
    out.push(over);
    out[out.length - 1].stats = JSON.stringify(s.stats);
  }
  return out;
})"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
        ctx = await b.new_context(viewport={"width":390,"height":844}, has_touch=True, is_mobile=True)
        page = await ctx.new_page(); errs=[]; page.on("pageerror", lambda e: errs.append(str(e)))
        await page.goto("http://localhost:8123/games/bunny/"); await page.wait_for_timeout(3500)
        res = await page.evaluate(BOT + "(6)")
        for r in res: print(r)
        print("errors", errs[:3])
        await b.close()
asyncio.run(main())
