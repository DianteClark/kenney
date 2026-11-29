import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
        ctx = await b.new_context(viewport={"width":390,"height":844}, has_touch=True, is_mobile=True)
        page = await ctx.new_page(); errs=[]; page.on("pageerror", lambda e: errs.append(str(e)))
        cdp = await ctx.new_cdp_session(page)
        await page.goto("http://localhost:8123/games/bunny/"); await page.wait_for_timeout(3500)
        # tap Hop in by its top edge
        bt = await page.evaluate("(()=>{const s=Kit.game.scene.getScene('Game'); const r=s.playBtn.bg.getBounds(); const k=Kit.game.canvas.getBoundingClientRect().width/s.scale.width; return [r.centerX*k, (r.y+4)*k]})()")
        await page.touchscreen.tap(bt[0], bt[1]); await page.wait_for_timeout(800)
        st = "(()=>{const s=Kit.game.scene.getScene('Game'); return [s.state, Math.round(s.vx), Math.round(s.player.x)]})()"
        print("after Hop in", await page.evaluate(st))
        T = lambda typ, pts: cdp.send("Input.dispatchTouchEvent", {"type": typ, "touchPoints": pts})
        await T("touchStart", [{"x":340,"y":600,"id":1}]); await page.wait_for_timeout(300)
        print("hold right", await page.evaluate(st))
        await T("touchMove", [{"x":40,"y":600,"id":1}]); await page.wait_for_timeout(300)
        print("slide to left", await page.evaluate(st))
        await T("touchEnd", []); await page.wait_for_timeout(400)
        print("release", await page.evaluate(st))
        print("errors", errs)
        await b.close()
asyncio.run(main())
