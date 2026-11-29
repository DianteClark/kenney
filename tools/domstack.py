import asyncio
from playwright.async_api import async_playwright
# every visible DOM button: what element is hit at 3px inside each edge & centre? must be the button itself
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
        ctx = await b.new_context(viewport={"width":844,"height":390}, device_scale_factor=1, has_touch=True, is_mobile=True)
        for g in ["minigolf","towerdefense","racer"]:
            page = await ctx.new_page()
            await page.goto(f"http://localhost:8123/games/{g}/"); await page.wait_for_timeout(4500)
            for label, prep in [("title", None), ("pause", "DK && document.querySelector('.dk-btn') && 1")]:
                pass
            r = await page.evaluate("""(()=>{const bad=[];let n=0;
              for(const b of document.querySelectorAll('.dk-btn')){ if(!b.offsetParent) continue; const r=b.getBoundingClientRect(); n++;
                for(const [x,y] of [[r.x+r.width/2,r.y+3],[r.x+r.width/2,r.bottom-3],[r.x+3,r.y+r.height/2],[r.right-3,r.y+r.height/2],[r.x+r.width/2,r.y+r.height/2]]){
                  const e=document.elementFromPoint(x,y); if(!e || !(e===b || b.contains(e))) bad.push((b.textContent||b.getAttribute('aria-label')).trim()+'→'+(e?e.tagName+'.'+e.className:'none')); }}
              return {n,bad}})()""")
            print(g, r)
            await page.close()
        await b.close()
asyncio.run(main())
