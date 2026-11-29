import asyncio
from playwright.async_api import async_playwright


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        ctx = await b.new_context(viewport={"width": 844, "height": 390}, device_scale_factor=1, has_touch=True, is_mobile=True)
        page = await ctx.new_page()
        cdp = await ctx.new_cdp_session(page)
        errs = []
        page.on("pageerror", lambda e: errs.append(str(e)))
        await page.goto("http://localhost:8123/games/platformer/"); await page.wait_for_timeout(3500)
        await page.evaluate("Kit.game.scene.start('Level',{index:0}); Kit.game.scene.stop('Map')"); await page.wait_for_timeout(2500)
        st = lambda: page.evaluate("(() => { const s = Kit.game.scene.getScene('Level'); return [Math.round(s.player.x), Math.round(s.player.y), s.touch.left, s.touch.right, s.touch.jump]; })()")
        print("start", await st())
        # thumb on the right-arrow, hold
        await cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": 175, "y": 330, "id": 1}]})
        await page.wait_for_timeout(1200); print("hold right", await st())
        # slide thumb to the left arrow without lifting
        for x in range(175, 60, -15):
            await cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [{"x": x, "y": 335, "id": 1}]})
            await page.wait_for_timeout(30)
        await page.wait_for_timeout(1000); print("slid left", await st())
        # second finger taps the right half to jump while still holding left
        await cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [{"x": 60, "y": 335, "id": 1}, {"x": 700, "y": 250, "id": 2}]})
        await page.wait_for_timeout(120); print("jumping", await st())
        await cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": [{"x": 60, "y": 335, "id": 1}]})
        await page.wait_for_timeout(200)
        await cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
        await page.wait_for_timeout(800); print("released", await st())
        print("errors", errs)
        await b.close()

asyncio.run(main())
