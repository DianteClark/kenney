"""Gem Drop: play real moves with touch (swipe + tap-tap) and check engine/sprite consistency after each."""
import asyncio, json
from playwright.async_api import async_playwright
CHECK = """(()=>{const s=Kit.game.scene.getScene('Play'); const e=s.eng; let bad=0, n=0;
  for(let r=0;r<8;r++)for(let c=0;c<8;c++){const g=e.grid[r][c]; if(!g) continue; n++; const sp=s.sprites.get(g.id);
    if(!sp){bad++; continue;} if(Math.abs(sp.x-s.cx(c))>2||Math.abs(sp.y-s.cy(r))>2) bad++; }
  return {gems:n, sprites:s.sprites.size, misplaced:bad, moves:e.moves, score:e.score, busy:s.busy, ended:s.ended}; })()"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
        ctx = await b.new_context(viewport={"width":390,"height":844}, has_touch=True, is_mobile=True)
        page = await ctx.new_page(); errs=[]; page.on("pageerror", lambda e: errs.append(str(e)))
        cdp = await ctx.new_cdp_session(page)
        await page.goto("http://localhost:8123/games/gems/"); await page.wait_for_timeout(3500)
        await page.evaluate("Kit.game.scene.stop('Menu'); Kit.game.scene.start('Play',{index:0})"); await page.wait_for_timeout(3500)
        k = await page.evaluate("Kit.game.canvas.getBoundingClientRect().width/Kit.game.scale.width")
        T = lambda typ, pts: cdp.send("Input.dispatchTouchEvent", {"type": typ, "touchPoints": pts})
        for i in range(8):
            mv = await page.evaluate("(()=>{const s=Kit.game.scene.getScene('Play'); const m=s.eng.findMove(); return m && m.map(([r,c])=>[s.bx+s.cx(c), s.by+s.cy(r)])})()")
            if not mv: break
            (x1, y1), (x2, y2) = mv
            if i % 2 == 0:   # swipe
                await T("touchStart", [{"x": x1*k, "y": y1*k, "id": 1}])
                for t in range(1, 6):
                    await T("touchMove", [{"x": (x1 + (x2-x1)*t/5)*k, "y": (y1 + (y2-y1)*t/5)*k, "id": 1}]); await page.wait_for_timeout(16)
                await T("touchEnd", [])
            else:            # tap, tap
                await page.touchscreen.tap(x1*k, y1*k); await page.wait_for_timeout(150)
                await page.touchscreen.tap(x2*k, y2*k)
            for _ in range(40):
                await page.wait_for_timeout(250)
                if not await page.evaluate("Kit.game.scene.getScene('Play').busy"): break
            print(i, "swipe" if i % 2 == 0 else "tap-tap", json.dumps(await page.evaluate(CHECK)))
        # invalid swap: two cells that don't match
        await page.screenshot(path="/tmp/shots/gm_after.png")
        print("errors", errs[:3])
        await b.close()
asyncio.run(main())
