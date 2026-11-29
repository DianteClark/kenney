"""Build every Topple level, let it settle with no shots, report anything that broke/moved, screenshot each."""
import asyncio, json, sys
from playwright.async_api import async_playwright
async def main():
    only = [int(a) for a in sys.argv[1:]] or list(range(12))
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
        ctx = await b.new_context(viewport={"width":844,"height":390}, device_scale_factor=2, has_touch=True, is_mobile=True)
        page = await ctx.new_page(); errs=[]; page.on("pageerror", lambda e: errs.append(str(e)))
        await page.goto("http://localhost:8123/games/topple/"); await page.wait_for_timeout(3500)
        for i in only:
            r = await page.evaluate("""(async (i) => {
              Kit.game.scene.getScenes(true).forEach((s) => { if (s.scene.key !== 'Level') Kit.game.scene.stop(s.scene.key); });
              Kit.game.scene.start('Level', { index: i });
              await new Promise((r) => setTimeout(r, 300));
              const s = Kit.game.scene.getScene('Level');
              const start = s.blocks.map((b) => [b.img.x, b.img.y, b.img.angle]).concat(s.aliens.map((a) => [a.img.x, a.img.y, 0]));
              // step the physics directly for 6 seconds of game time
              s.graceUntil = 0;
              for (let n = 0; n < 360; n++) s.matter.world.step(1000 / 60);
              const all = s.blocks.concat(s.aliens);
              let moved = 0, maxd = 0;
              all.forEach((o, j) => { if (!o.alive) return; const d = Math.hypot(o.img.x - start[j][0], o.img.y - start[j][1]) / s.k; maxd = Math.max(maxd, d); if (d > 6) moved++; });
              return { level: i + 1, blocks: s.blocks.length, aliens: s.aliens.length, brokeBlocks: s.blocks.filter((b) => !b.alive).length, deadAliens: s.aliens.filter((a) => !a.alive).length, moved, maxMove: Math.round(maxd) };
            })(""" + str(i) + ")")
            await page.wait_for_timeout(500)
            await page.screenshot(path=f"/tmp/shots/topple_{i+1}.png")
            print(json.dumps(r))
        print("errors", errs[:3])
        await b.close()
asyncio.run(main())
