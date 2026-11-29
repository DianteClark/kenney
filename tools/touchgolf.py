import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
        ctx = await b.new_context(viewport={"width":844,"height":390}, device_scale_factor=1, has_touch=True, is_mobile=True)
        page = await ctx.new_page(); errs=[]; page.on("pageerror", lambda e: errs.append(str(e)))
        cdp = await ctx.new_cdp_session(page)
        await page.goto("http://localhost:8123/games/minigolf/"); await page.wait_for_timeout(4500)
        print("state", await page.evaluate("__golf.game.state"))
        btns = await page.evaluate("[...document.querySelectorAll('.dk-btn')].filter(e=>e.offsetParent).map(e=>e.textContent.trim())")
        print("buttons", btns)
        bb = await page.evaluate("(()=>{const r=[...document.querySelectorAll('.dk-btn')].find(e=>/Tee off/.test(e.textContent)).getBoundingClientRect(); return [r.x+r.width/2, r.y+4]})()")
        print("hit at edge:", await page.evaluate(f"(()=>{{const e=document.elementFromPoint({bb[0]},{bb[1]}); return e.tagName+'.'+e.className+' '+(e.textContent||'').slice(0,20)}})()"))
        await page.touchscreen.tap(bb[0], bb[1]); await page.wait_for_timeout(2500)
        print("after edge tap", await page.evaluate("__golf.game.state"))
        bb2 = await page.evaluate("(()=>{const b=[...document.querySelectorAll('.dk-btn')].find(e=>/Tee off/.test(e.textContent)); if(!b) return null; const r=b.getBoundingClientRect(); return [r.x+r.width/2, r.y+r.height/2]})()")
        if bb2:
            await page.touchscreen.tap(bb2[0], bb2[1]); await page.wait_for_timeout(2500)
        print("state", await page.evaluate("__golf.game.state"), await page.evaluate("JSON.stringify(__golf.game.pos)"))
        T = lambda typ, pts: cdp.send("Input.dispatchTouchEvent", {"type": typ, "touchPoints": pts})
        await T("touchStart", [{"x":422,"y":200,"id":1}])
        for d in range(0, 150, 15):
            await T("touchMove", [{"x":422,"y":200+d,"id":1}]); await page.wait_for_timeout(20)
        await T("touchEnd", []); await page.wait_for_timeout(200)
        print("moving", await page.evaluate("__golf.game.moving"), "strokes", await page.evaluate("__golf.game.strokes"), errs)
        await b.close()
asyncio.run(main())
