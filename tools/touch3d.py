import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
        ctx = await b.new_context(viewport={"width":844,"height":390}, device_scale_factor=1, has_touch=True, is_mobile=True)
        # ---- racer: hold left button, drift thumb off the circle, still steering?
        page = await ctx.new_page(); errs=[]; page.on("pageerror", lambda e: errs.append(str(e)))
        cdp = await ctx.new_cdp_session(page)
        await page.goto("http://localhost:8123/games/racer/"); await page.wait_for_timeout(4000)
        await page.evaluate("__race.startRace && __race.startRace(0)"); await page.wait_for_timeout(1500)
        steer = "__race.S.steer"
        T = lambda typ, pts: cdp.send("Input.dispatchTouchEvent", {"type": typ, "touchPoints": pts})
        await T("touchStart", [{"x":89,"y":301,"id":1}]); await page.wait_for_timeout(150)
        r1 = await page.evaluate(steer)
        for x in range(89, 260, 20):
            await T("touchMove", [{"x":x,"y":290,"id":1}]); await page.wait_for_timeout(20)
        r2 = await page.evaluate(steer)
        await T("touchStart", [{"x":250,"y":290,"id":1},{"x":755,"y":301,"id":2}]); await page.wait_for_timeout(100)
        r3 = await page.evaluate(steer)
        await T("touchEnd", [{"x":755,"y":301,"id":2}]); await page.wait_for_timeout(100)
        r4 = await page.evaluate(steer)
        await T("touchEnd", []); await page.wait_for_timeout(100)
        r5 = await page.evaluate(steer)
        print("racer steer: hold", r1, "drifted", r2, "both", r3, "lift right", r4, "lift all", r5, errs)
        await page.close()
        # ---- tower defense: finger down on HUD/menu then lift on board must not open a menu
        page = await ctx.new_page(); errs=[]; page.on("pageerror", lambda e: errs.append(str(e)))
        await page.goto("http://localhost:8123/games/towerdefense/"); await page.wait_for_timeout(4500)
        await page.evaluate("__td.startMap(0)"); await page.wait_for_timeout(1500)
        state = await page.evaluate("__td.G.state")
        menu = "!!document.querySelector('.td-menu, .dk-menu, [data-menu]')"
        await page.touchscreen.tap(200, 200); await page.wait_for_timeout(600)
        sel = await page.evaluate("JSON.stringify([...document.querySelectorAll('.dk-layer *')].filter(e=>e.offsetParent && /Build|Upgrade|Sell|gold/i.test(e.textContent||'') && e.children.length===0).map(e=>e.textContent).slice(0,6))")
        await page.screenshot(path="/tmp/shots/td_tap.png")
        btns = await page.evaluate("[...document.querySelectorAll('.dk-btn')].filter(e=>e.offsetParent).map(e=>e.textContent.trim()).join('|')")
        print("td state", state, "buttons after grass tap:", btns, errs)
        # drag from grass and lift elsewhere: no menu change expected
        await page.touchscreen.tap(30, 370); await page.wait_for_timeout(500)
        cdp2 = await ctx.new_cdp_session(page)
        await cdp2.send("Input.dispatchTouchEvent", {"type":"touchStart","touchPoints":[{"x":120,"y":330,"id":3}]})
        for x in range(120, 330, 30):
            await cdp2.send("Input.dispatchTouchEvent", {"type":"touchMove","touchPoints":[{"x":x,"y":330,"id":3}]}); await page.wait_for_timeout(20)
        await cdp2.send("Input.dispatchTouchEvent", {"type":"touchEnd","touchPoints":[]}); await page.wait_for_timeout(500)
        btns2 = await page.evaluate("[...document.querySelectorAll('.dk-btn')].filter(e=>e.offsetParent).map(e=>e.textContent.trim()).join('|')")
        print("after drag:", btns2)
        await b.close()
asyncio.run(main())
