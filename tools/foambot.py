import asyncio, json, sys
from playwright.async_api import async_playwright
BLASTER = int(sys.argv[1]) if len(sys.argv) > 1 else 0
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
        ctx = await b.new_context(viewport={"width":844,"height":390}, has_touch=True, is_mobile=True)
        page = await ctx.new_page(); errs=[]; page.on("pageerror", lambda e: errs.append(str(e)))
        await page.goto("http://localhost:8123/games/foam/"); await page.wait_for_timeout(5000)
        await page.evaluate(f"__foam.G.blaster = {BLASTER}; __foam.startRound()")
        taps = 0
        for i in range(140):
            pt = await page.evaluate("""(()=>{const F=__foam; if (F.G.state!=='play') return 'done';
              const live = F.targets.filter(t=>t.alive && t.kind!=='dummy' && t.state==='up');
              if (!live.length) return null;
              live.sort((a,b)=> (b.kind==='gold')-(a.kind==='gold') || a.g.position.z-b.g.position.z);
              const t = live[Math.floor(Math.random()*Math.min(2,live.length))];
              const v = t.g.position.clone(); v.y = t.h; v.x += (Math.random()-0.5)*t.r*1.3; v.y += (Math.random()-0.5)*t.r*1.3;
              v.project(F.camera); return [(v.x*0.5+0.5)*innerWidth, (-v.y*0.5+0.5)*innerHeight];})()""")
            if pt == "done": break
            if pt:
                await page.touchscreen.tap(pt[0], pt[1]); taps += 1
            await page.wait_for_timeout(450)
        await page.wait_for_timeout(1500)
        g = await page.evaluate("JSON.stringify({score:__foam.G.score, hits:__foam.G.hits, shots:__foam.G.shots, combo:__foam.G.bestCombo, golds:__foam.G.golds, state:__foam.G.state, results: !!document.querySelector('.dk-modal')})")
        await page.screenshot(path=f"/tmp/shots/ff_end{BLASTER}.png")
        print("blaster", BLASTER, "taps", taps, g, "errors", errs[:3])
        await b.close()
asyncio.run(main())
