"""Play several rounds fast (CPU for everyone) and verify every placed tile touches its neighbour with matching pips."""
import asyncio, json
from playwright.async_api import async_playwright
CHECK = """(()=>{const s=Kit.game.scene.getScene('Table'); const L=128; let bad=0, checked=0;
  const prevOf={L:null,R:null}; let first=null;
  for (const pl of s.placed) {
    const r=pl.rec, t=r.tile, lo=Math.min(t[0],t[1]), hi=Math.max(t[0],t[1]);
    const a=pl.pos.angle*Math.PI/180;
    const top={x:pl.pos.x + Math.sin(a)*L/4, y:pl.pos.y - Math.cos(a)*L/4}, bot={x:pl.pos.x - Math.sin(a)*L/4, y:pl.pos.y + Math.cos(a)*L/4};
    if (!r.end) { first=pl; prevOf.L=pl; prevOf.R=pl; continue; }
    const prev=prevOf[r.end]; prevOf[r.end]=pl;
    if (lo===hi) continue;
    const d=(h)=>Math.hypot(h.x-prev.pos.x,h.y-prev.pos.y);
    const nearVal = d(top) < d(bot) ? lo : hi;
    checked++; if (nearVal!==r.near) bad++;
  }
  return {checked, bad, tiles:s.placed.length};})()"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
        ctx = await b.new_context(viewport={"width":844,"height":390}, has_touch=True, is_mobile=True)
        page = await ctx.new_page(); errs=[]; page.on("pageerror", lambda e: errs.append(str(e)))
        await page.goto("http://localhost:8123/games/dominoes/"); await page.wait_for_timeout(3500)
        total = {"checked": 0, "bad": 0}
        for rnd in range(6):
            await page.evaluate("Kit.game.scene.getScenes(true).forEach(s=>{if(s.scene.key!=='Table') Kit.game.scene.stop(s.scene.key)}); Kit.game.scene.start('Table',{opp:3,level:'normal',theme:'light'})")
            await page.wait_for_timeout(1200)
            # let the computer play your seat too, at speed
            await page.evaluate("""(()=>{const s=Kit.game.scene.getScene('Table'); s.time.timeScale=6; s.tweens.timeScale=6;
              s.humanTurn = async function(){ const R=this.R; let m=R.choose(0,'normal'); while(!m && R.boneyard.length){R.draw(0); m=R.choose(0,'normal');}
                if(!m){R.pass(0); return this.nextTurn();} const t=R.hands[0][m.i]; const rec=R.play(0,m.i,m.end); this.layoutHand(false); await this.placeTile(rec,{x:this.scale.width/2,y:this.scale.height},t); this.nextTurn(); };
              s.roundOver = function(){ window.__roundDone=true; }; window.__roundDone=false; })()""")
            for _ in range(240):
                await page.wait_for_timeout(250)
                if await page.evaluate("window.__roundDone"): break
            r = await page.evaluate(CHECK)
            total["checked"] += r["checked"]; total["bad"] += r["bad"]
            if rnd == 5: await page.screenshot(path="/tmp/shots/dm_check.png")
            print("round", rnd, r)
        print("TOTAL", total, "errors", errs[:3])
        await b.close()
asyncio.run(main())
