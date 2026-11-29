import asyncio, re
from playwright.async_api import async_playwright
src = open('/home/claude/tools/bunnybot.py').read()
steer = src[src.index("    let goal = null;"):src.index("    let t = 0;")]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
        ctx = await b.new_context(viewport={"width":390,"height":844}, device_scale_factor=2, has_touch=True, is_mobile=True)
        page = await ctx.new_page(); errs=[]; page.on("pageerror", lambda e: errs.append(str(e)))
        await page.goto("http://localhost:8123/games/bunny/"); await page.wait_for_timeout(3500)
        for target, name in [(7000, "mid"), (24000, "dusk"), (36000, "night")]:
            ok = await page.evaluate("""(async (target) => {
              Kit.game.scene.getScene('Game').scene.restart({ skipTitle: true });
              await new Promise((r) => setTimeout(r, 500));
              const s = Kit.game.scene.getScene('Game'); s.scene.pause();
              s.hurt = () => {}; s.gameOver = () => { s.player.y = s.cam.scrollY + 300; s.vy = -2000; };
              """ + steer + """
              let t = 0;
              for (let i = 0; i < 60 * 900 && s.maxClimb < target; i++) { t += 16.7; s.update(t, 16.7); }
              s.scene.resume();
              return Math.round(s.maxClimb);
            })(""" + str(target) + ")")
            await page.wait_for_timeout(700)
            await page.screenshot(path=f"/tmp/shots/bb_{name}.png")
            print(name, ok)
        print("errors", errs[:3])
        await b.close()
asyncio.run(main())
