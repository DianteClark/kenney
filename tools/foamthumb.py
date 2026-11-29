import asyncio
from playwright.async_api import async_playwright
from PIL import Image
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
        ctx = await b.new_context(viewport={"width":800,"height":500}, device_scale_factor=2, has_touch=True, is_mobile=True)
        page = await ctx.new_page()
        await page.goto("http://localhost:8123/games/foam/"); await page.wait_for_timeout(5000)
        await page.evaluate("""(()=>{const F=__foam; F.G.blaster=4; F.startRound(); F.G.spawnT=999;
          F.makeTarget('large',-2.2,-6); F.makeTarget('small',2.4,-8.5); F.makeTarget('gold',0.4,-10,{vx:0.2,life:99}); F.makeTarget('dummy',0.9,-5.2); F.makeTarget('large',-3.6,-11);
          document.querySelectorAll('.dk-layer > *').forEach(e=>e.style.visibility='hidden');})()""")
        await page.wait_for_timeout(700)
        pt = await page.evaluate("(()=>{const F=__foam; const t=F.targets[0]; const v=t.g.position.clone(); v.y=t.h; v.project(F.camera); return [(v.x*.5+.5)*innerWidth,(-v.y*.5+.5)*innerHeight]})()")
        await page.evaluate(f"__foam.fire({pt[0]},{pt[1]})")
        await page.wait_for_timeout(90)
        await page.screenshot(path="/tmp/shots/ff_thumbsrc.png")
        await b.close()
    im = Image.open("/tmp/shots/ff_thumbsrc.png"); w, h = im.size
    cw = int(w * 0.72); ch = int(cw * 10 / 16); x0 = int(w * 0.16); y0 = int(h * 0.12)
    im.crop((x0, y0, x0 + cw, y0 + ch)).resize((640, 400), Image.LANCZOS).convert("RGB").save("/home/claude/kenney/games/foam/thumb.jpg", quality=88)
asyncio.run(main())
