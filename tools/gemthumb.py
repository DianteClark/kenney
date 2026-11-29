import asyncio
from playwright.async_api import async_playwright
from PIL import Image
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
        ctx = await b.new_context(viewport={"width":420,"height":800}, device_scale_factor=2, has_touch=True, is_mobile=True)
        page = await ctx.new_page()
        await page.goto("http://localhost:8123/games/gems/"); await page.wait_for_timeout(3500)
        await page.evaluate("Kit.game.scene.stop('Menu'); Kit.game.scene.start('Play',{index:2})"); await page.wait_for_timeout(3500)
        box = await page.evaluate("""(()=>{const s=Kit.game.scene.getScene('Play'); const e=s.eng;
          const set=(r,c,sp)=>{const g=e.grid[r][c]; g.special=sp; if(sp==='rainbow') g.color=6; s.decorate(s.sprites.get(g.id), sp, g.color);};
          set(3,2,'h'); set(4,5,'bomb'); set(2,5,'rainbow'); set(5,1,'v'); s.setSel([4,3]); s.lastAct = 1e12;
          const k=Kit.game.canvas.getBoundingClientRect().width/s.scale.width;
          return [s.bx*k, (s.by + s.cs*0.6)*k, s.cs*8*k, s.cs*5*k];})()""")
        await page.wait_for_timeout(600)
        await page.screenshot(path="/tmp/shots/gm_thumbsrc.png")
        await b.close()
    x, y, w, h = [v * 2 for v in box]
    im = Image.open("/tmp/shots/gm_thumbsrc.png")
    ch = w * 10 / 16
    im.crop((int(x), int(y), int(x + w), int(y + ch))).resize((640, 400), Image.LANCZOS).convert("RGB").save("/home/claude/kenney/games/gems/thumb.jpg", quality=88)
asyncio.run(main())
