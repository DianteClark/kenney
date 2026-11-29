import asyncio
from playwright.async_api import async_playwright
async def run(b, url, vw, vh, scene, startjs, fingers, readjs, pausejs=None):
    ctx = await b.new_context(viewport={"width":vw,"height":vh}, device_scale_factor=1, has_touch=True, is_mobile=True)
    page = await ctx.new_page(); errs=[]; page.on("pageerror", lambda e: errs.append(str(e)))
    cdp = await ctx.new_cdp_session(page)
    await page.goto(url); await page.wait_for_timeout(3500)
    await page.evaluate(startjs); await page.wait_for_timeout(2500)
    T = lambda typ, pts: cdp.send("Input.dispatchTouchEvent", {"type": typ, "touchPoints": pts})
    out=[]
    async def drag(path):
        await T("touchStart", [{"x":path[0][0],"y":path[0][1],"id":7}])
        for x,y in path[1:]:
            await T("touchMove", [{"x":x,"y":y,"id":7}]); await page.wait_for_timeout(25)
        return
    before = await page.evaluate(readjs)
    await drag(fingers)
    mid = await page.evaluate(readjs)
    await T("touchEnd", []); await page.wait_for_timeout(200)
    out.append(("drag", before, mid))
    if pausejs:
        # finger down, pause by script, lift while paused, resume, then drag again
        await T("touchStart", [{"x":fingers[0][0],"y":fingers[0][1],"id":8}]); await page.wait_for_timeout(80)
        await page.evaluate(pausejs[0]); await page.wait_for_timeout(300)
        await T("touchEnd", []); await page.wait_for_timeout(300)
        await page.evaluate(pausejs[1]); await page.wait_for_timeout(500)
        b2 = await page.evaluate(readjs)
        await drag(fingers); m2 = await page.evaluate(readjs)
        await T("touchEnd", []); await page.wait_for_timeout(200)
        out.append(("after pause", b2, m2))
    await ctx.close()
    return out, errs
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
        path = [(195, 600)] + [(195 - i*12, 600 - i*6) for i in range(1, 12)]
        print("nova", await run(b, "http://localhost:8123/games/space-shooter/", 390, 844, "Game",
            "(()=>{const s=Kit.game.scene.getScene('Game'); if(s.startRun) s.startRun(); else if (s.begin) s.begin(); return s.state})()", path,
            "(()=>{const s=Kit.game.scene.getScene('Game'); return [Math.round(s.player.x), Math.round(s.player.y), s.state]})()",
            ["Kit.game.scene.pause('Game')", "Kit.game.scene.resume('Game')"]))
        tpath = [(150, 280)] + [(150 + i*8, 280 - i*4) for i in range(1, 10)]
        print("tanks", await run(b, "http://localhost:8123/games/tanks/", 844, 390, "Battle",
            "Kit.game.scene.getScene('Battle').startGame()", tpath,
            "(()=>{const s=Kit.game.scene.getScene('Battle'); return [s.state, s.moveStick.active, +s.moveStick.mag.toFixed(2), Math.round(s.player? s.player.x: -1)]})()",
            ["Kit.game.scene.pause('Battle')", "Kit.game.scene.resume('Battle')"]))
        await b.close()
asyncio.run(main())
