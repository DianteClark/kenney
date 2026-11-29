import asyncio, json, sys
from playwright.async_api import async_playwright
IDX = int(sys.argv[1]) if len(sys.argv) > 1 else 0
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
        ctx = await b.new_context(viewport={"width":390,"height":844}, device_scale_factor=2, has_touch=True, is_mobile=True)
        page = await ctx.new_page(); errs=[]; page.on("pageerror", lambda e: errs.append(str(e)))
        await page.goto("http://localhost:8123/games/marble/"); await page.wait_for_timeout(5000)
        await page.evaluate(f"__marble.startLevel({IDX})"); await page.wait_for_timeout(1200)
        plan = await page.evaluate("""(()=>{const L=__marble.L; const out=[];
          L.path.forEach(([r,c])=>{const g=L.grid[r][c]; if(g.fixed||g.locked) return; let k=(g.solved-g.rot+4)%4; if(g.type==='straight') k=k%2; for(let i=0;i<k;i++) out.push([r,c]);});
          return out;})()""")
        taps = 0
        for (r, c) in plan:
            xy = await page.evaluate(f"""(()=>{{const L=__marble.L; const T=window.__marble; const v={{x:{c}-(L.C-1)/2, y:0.25, z:{r}-(L.R-1)/2}};
              const cam=document.getElementById('view'); return null;}})()""")
            # project with the game's own camera
            xy = await page.evaluate(f"""(()=>{{const L=__marble.L; const THREE_V = window.__proj({r},{c}); return THREE_V;}})()""") if await page.evaluate("!!window.__proj") else None
            if xy is None:
                await page.evaluate("""window.__proj = (r,c) => { const L=__marble.L; const cam=__marble.cam; const v=new cam.position.constructor(c-(L.C-1)/2, 0.25, r-(L.R-1)/2).project(cam); return [(v.x*.5+.5)*innerWidth, (-v.y*.5+.5)*innerHeight]; }""")
                xy = await page.evaluate(f"window.__proj({r},{c})")
            await page.touchscreen.tap(xy[0], xy[1]); taps += 1
            await page.wait_for_timeout(220)
        await page.wait_for_timeout(300)
        st = await page.evaluate("__marble.state")
        await page.screenshot(path=f"/tmp/shots/mb_roll{IDX}.png")
        await page.wait_for_timeout(16000)
        res = await page.evaluate("JSON.stringify({state:__marble.state, results: !!document.querySelector('.dk-modal'), stars: Arcade.store('marble').get('levels',{})})")
        await page.screenshot(path=f"/tmp/shots/mb_done{IDX}.png")
        print("level", IDX + 1, "planned taps", len(plan), "state after taps", st, res, "errors", errs[:3])
        await b.close()
asyncio.run(main())
