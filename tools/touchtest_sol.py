import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
        ctx = await b.new_context(viewport={"width":390,"height":844}, device_scale_factor=1, has_touch=True, is_mobile=True)
        page = await ctx.new_page(); errs=[]; page.on("pageerror", lambda e: errs.append(str(e)))
        await page.goto("http://localhost:8123/games/solitaire/"); await page.evaluate("localStorage.clear()"); await page.reload(); await page.wait_for_timeout(3500)
        names = await page.evaluate("Kit.game.scene.getScenes(true).map(s=>s.scene.key)")
        print("scenes", names)
        key = "Table"
        await page.evaluate("Kit.game.scene.start('Table', {}); Kit.game.scene.stop('Title')"); await page.wait_for_timeout(2500)
        cdp = await ctx.new_cdp_session(page)
        info = f"(()=>{{const s=Kit.game.scene.getScene('{key}');const r=Kit.game.canvas.getBoundingClientRect();const k=r.width/s.scale.width;return {{k, moves:s.moves, waste:s.st.waste.length, stock:s.st.stock.length, found:s.st.found.map(f=>f.length), tabs:s.st.tab.map(t=>t.length)}}}})()"
        i = await page.evaluate(info); k=i["k"]; print("start", i)
        # find a tableau top card that has an auto-move
        cand = await page.evaluate(f"""(()=>{{const s=Kit.game.scene.getScene('{key}'); const out=[];
          for(let t=0;t<7;t++){{const pile=s.st.tab[t]; const c=pile[pile.length-1]; const sp=s.spr[c.id];
           let ok=false; for(let f=0;f<4;f++) if(s.canFound(c,f)) ok=true; for(let u=0;u<7;u++) if(u!==t&&s.canTab(c,u)) ok=true; out.push([t,ok,sp.x,sp.y]);}} return out}})()""")
        print("cand", cand)
        pick = next((c for c in cand if c[1]), cand[0])
        x, y = pick[2]*k, pick[3]*k
        async def touch(pts):
            for typ, px, py in pts:
                await cdp.send("Input.dispatchTouchEvent", {"type": typ, "touchPoints": [] if typ=="touchEnd" else [{"x":px,"y":py,"id":1}]})
                await page.wait_for_timeout(25)
        # wobbly tap: 9 css px of movement (~17 game px)
        await touch([("touchStart",x,y),("touchMove",x+4,y+3),("touchMove",x+9,y+2),("touchEnd",0,0)])
        await page.wait_for_timeout(700); print("after wobbly tap on col", pick[0], await page.evaluate(info))
        # stock tap
        sx = await page.evaluate(f"(()=>{{const s=Kit.game.scene.getScene('{key}'); return [s.colX(0), s.rowY]}})()")
        await page.touchscreen.tap(sx[0]*k, sx[1]*k); await page.wait_for_timeout(600)
        print("after stock tap", await page.evaluate(info))
        await page.screenshot(path="/tmp/shots/sol_touch.png")
        print("errors", errs)
        await b.close()
asyncio.run(main())
