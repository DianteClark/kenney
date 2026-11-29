import asyncio, json, sys
from playwright.async_api import async_playwright
OPP = int(sys.argv[1]) if len(sys.argv) > 1 else 1
STATE = """(()=>{const s=Kit.game.scene.getScene('Table'); if(!s||!s.scene.isActive()) return {scene:'none'};
  const k=Kit.game.canvas.getBoundingClientRect().width/s.scale.width;
  const top = (o)=>{ let c=o; while(c.parentContainer) c=c.parentContainer; return c; };
  const resBtn = s.input._list.filter(o=>o.type==='NineSlice' && o.input && o.input.enabled && top(o).depth>=2000);
  const btn = resBtn.length ? resBtn[0].getBounds() : null;
  let tap=null;
  if (!btn && s.R && s.R.turn===0 && !s.busy && s.validMoves && s.validMoves.length) {
    if (s.markers.list.length) { const ring=s.markers.list[0]; const m=ring.getWorldTransformMatrix(); tap=[m.tx*k, m.ty*k]; }
    else { const mv=s.R.choose(0,'normal'); const sp=s.handSprites[mv.i]; tap=[sp.x*k, (sp.y-40)*k]; }
  }
  return {scene:'table', btn: btn && [btn.centerX*k, btn.centerY*k], tap, over: s.matchOver, scores: s.scores, round: s.roundNo, chain: s.placed? s.placed.length:0};})()"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
        ctx = await b.new_context(viewport={"width":844,"height":390}, has_touch=True, is_mobile=True)
        page = await ctx.new_page(); errs=[]; page.on("pageerror", lambda e: errs.append(str(e)))
        await page.goto("http://localhost:8123/games/dominoes/"); await page.wait_for_timeout(3500)
        await page.evaluate(f"Kit.game.scene.stop('Menu'); Kit.game.scene.start('Table',{{opp:{OPP},level:'normal',theme:'light'}})")
        await page.wait_for_timeout(1500)
        await page.evaluate("(()=>{const s=Kit.game.scene.getScene('Table'); s.scores=s.scores.map(()=>42); s.refreshScores();})()")
        taps = 0; maxchain = 0; shot = False
        for i in range(500):
            st = await page.evaluate(STATE)
            maxchain = max(maxchain, st.get("chain", 0))
            if st.get("chain", 0) >= 16 and not shot: await page.screenshot(path=f"/tmp/shots/dm_long{OPP}.png"); shot = True
            if st.get("over") and st.get("btn"): break
            if st.get("btn"): await page.wait_for_timeout(500); await page.touchscreen.tap(*st["btn"]); await page.wait_for_timeout(700); continue
            if st.get("tap"): await page.touchscreen.tap(*st["tap"]); taps += 1; await page.wait_for_timeout(500); continue
            await page.wait_for_timeout(250)
        await page.screenshot(path=f"/tmp/shots/dm_end{OPP}.png")
        print("opp", OPP, json.dumps(st), "taps", taps, "longest chain", maxchain, "errors", errs[:3])
        await b.close()
asyncio.run(main())
