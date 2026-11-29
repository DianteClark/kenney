import asyncio, json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
        ctx = await b.new_context(viewport={"width":844,"height":390}, device_scale_factor=1, has_touch=True, is_mobile=True)
        page = await ctx.new_page(); errs=[]; page.on("pageerror", lambda e: errs.append(str(e)))
        await page.goto("http://localhost:8123/games/dungeon/"); await page.wait_for_timeout(3500)
        await page.evaluate("Kit.game.scene.start('Dungeon',{hero:0}); Kit.game.scene.stop('Title')"); await page.wait_for_timeout(1500)
        st = "(()=>{const s=Kit.game.scene.getScene('Dungeon');return [s.player.x,s.player.y,s.run.depth,s.queue.length]})()"
        # map game coords to css
        sc = await page.evaluate("(()=>{const s=Kit.game.scene.getScene('Dungeon');const r=Kit.game.canvas.getBoundingClientRect();return {k:r.width/s.scale.width, W:s.scale.width,H:s.scale.height, pad:[s.pad.x,s.pad.y]}})()")
        k=sc["k"]; print("scale",sc)
        async def tap(gx,gy,label):
            await page.touchscreen.tap(gx*k, gy*k); await page.wait_for_timeout(900)
            print(label, await page.evaluate(st))
        print("start", await page.evaluate(st))
        await tap(sc["pad"][0], sc["pad"][1], "dpad centre")
        await tap(sc["W"]-120, 60, "minimap")
        await tap(160, 34, "hp bar")
        await tap(sc["W"]/2, 70, "gold text")
        await tap(sc["pad"][0]+52, sc["pad"][1], "dpad right")
        await page.screenshot(path="/tmp/shots/dun_touch.png")
        print("errors", errs)
        await b.close()
asyncio.run(main())
