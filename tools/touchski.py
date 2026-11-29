import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
        ctx = await b.new_context(viewport={"width":390,"height":844}, has_touch=True, is_mobile=True)
        page = await ctx.new_page(); errs=[]; page.on("pageerror", lambda e: errs.append(str(e)))
        cdp = await ctx.new_cdp_session(page)
        await page.goto("http://localhost:8123/games/ski/"); await page.wait_for_timeout(3500)
        bt = await page.evaluate("(()=>{const s=Kit.game.scene.getScene('Game'); const r=s.playBtn.bg.getBounds(); const k=Kit.game.canvas.getBoundingClientRect().width/s.scale.width; return [r.centerX*k, (r.y+4)*k]})()")
        await page.touchscreen.tap(bt[0], bt[1]); await page.wait_for_timeout(800)
        st = "(()=>{const s=Kit.game.scene.getScene('Game'); return [s.state, +s.heading.toFixed(2), Math.round(s.skier.x)]})()"
        print("started", await page.evaluate(st))
        T = lambda typ, pts: cdp.send("Input.dispatchTouchEvent", {"type": typ, "touchPoints": pts})
        await T("touchStart", [{"x":330,"y":600,"id":1}]); await page.wait_for_timeout(500)
        print("hold right", await page.evaluate(st))
        await T("touchMove", [{"x":40,"y":600,"id":1}]); await page.wait_for_timeout(700)
        print("slide left", await page.evaluate(st))
        await T("touchEnd", []); await page.wait_for_timeout(900)
        print("released", await page.evaluate(st))
        print("errors", errs)
        await b.close()
asyncio.run(main())
