import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
        ctx = await b.new_context(viewport={"width":844,"height":390}, device_scale_factor=1, has_touch=True, is_mobile=True)
        page = await ctx.new_page(); errs=[]; page.on("pageerror", lambda e: errs.append(str(e)))
        cdp = await ctx.new_cdp_session(page)
        await page.goto("http://localhost:8123/games/topple/"); await page.wait_for_timeout(3500)
        await page.screenshot(path="/tmp/shots/topple_menu.png")
        # tap level 1 tile
        xy = await page.evaluate("(()=>{const s=Kit.game.scene.getScene('Menu'); const z=s.input._list.find(o=>o.type==='Zone'); const r=z.getBounds(); const k=Kit.game.canvas.getBoundingClientRect().width/s.scale.width; return [r.centerX*k, (r.y+6)*k]})()")
        await page.touchscreen.tap(xy[0], xy[1]); await page.wait_for_timeout(3000)
        st = "(()=>{const s=Kit.game.scene.getScene('Level'); return s && s.scene.isActive() ? [s.state, s.ammo.length, s.aliens.filter(a=>a.alive).length] : 'no level'})()"
        print("after tap level 1:", await page.evaluate(st))
        T = lambda typ, pts: cdp.send("Input.dispatchTouchEvent", {"type": typ, "touchPoints": pts})
        await page.wait_for_timeout(1500)
        print("before drag:", await page.evaluate(st))
        await T("touchStart", [{"x":300,"y":220,"id":1}])
        await page.wait_for_timeout(50)
        print("after down:", await page.evaluate("(()=>{const s=Kit.game.scene.getScene('Level'); const p=Kit.game.input.activePointer; return [s.state, !!s.aim, Kit.game.input.pointers.map(q=>q&&[q.id,q.isDown,Math.round(q.x),Math.round(q.y)])]})()"))
        for i in range(1, 12):
            await T("touchMove", [{"x":300 - i*9,"y":220 + i*7,"id":1}]); await page.wait_for_timeout(25)
        await page.wait_for_timeout(200)
        await page.screenshot(path="/tmp/shots/topple_aim.png")
        print("aiming:", await page.evaluate(st), await page.evaluate("Kit.game.scene.getScene('Level').aim && Kit.game.scene.getScene('Level').aim.power.toFixed(2)"))
        await T("touchEnd", []); await page.wait_for_timeout(250)
        print("released:", await page.evaluate(st))
        await page.wait_for_timeout(5000)
        print("later:", await page.evaluate(st))
        await page.screenshot(path="/tmp/shots/topple_after.png")
        print("errors", errs)
        await b.close()
asyncio.run(main())
