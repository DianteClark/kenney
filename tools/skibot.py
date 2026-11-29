import asyncio, json
from playwright.async_api import async_playwright
BOT = r"""(async (runs) => {
  const out = [];
  for (let k = 0; k < runs; k++) {
    Kit.game.scene.getScene('Game').scene.restart({ skipTitle: true });
    await new Promise((r) => setTimeout(r, 500));
    const s = Kit.game.scene.getScene('Game'); s.scene.pause();
    let ended = null;
    s.gameOver = (how) => { ended = how; s.state = 'over'; };
    s.steerInput = () => {
      const ahead = s.lanes.filter((l) => l.y > s.skierY + 120 && l.y < s.skierY + 420);
      if (!ahead.length) return 0;
      const tx = ahead[0].x;
      const want = Math.atan2(tx - s.skier.x, 260);           // heading that reaches the lane
      return Math.abs(want - s.heading) < 0.08 ? 0 : Math.sign(want - s.heading);
    };
    const hits = []; const oc = s.crash.bind(s);
    s.crash = (o) => { const lane = s.lanes.find((l) => Math.abs(l.y - s.skierY) < 90); hits.push([o.type, Math.round(o.spr.x - s.skier.x), Math.round(o.spr.y - s.skierY), lane && Math.round(lane.x - s.skier.x), Math.round(s.v)]); oc(o); };
    let t = 0, frames = 0;
    while (!ended && frames < 60 * 600 && s.dist / 32 < 7000) { t += 16.7; s.update(t, 16.7); frames++; if (s.state === 'dying') { for (let i = 0; i < 80; i++) { t += 16.7; s.update(t, 16.7); } if (!ended) ended = 'dying'; } }
    out.push({ meters: Math.round(s.dist / 32), ended: ended || 'still going', crashes: s.stats.crashes, gates: s.stats.gates, jumps: s.stats.jumps, yetiGap: s.yetiGap && Math.round(s.yetiGap), secs: Math.round(frames / 60), hits: JSON.stringify(hits) });
  }
  return out;
})"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
        ctx = await b.new_context(viewport={"width":390,"height":844}, has_touch=True, is_mobile=True)
        page = await ctx.new_page(); errs=[]; page.on("pageerror", lambda e: errs.append(str(e)))
        await page.goto("http://localhost:8123/games/ski/"); await page.wait_for_timeout(3500)
        for r in await page.evaluate(BOT + "(4)"): print(r)
        print("errors", errs[:3])
        await b.close()
asyncio.run(main())
