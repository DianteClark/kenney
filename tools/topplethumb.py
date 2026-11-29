import asyncio
from playwright.async_api import async_playwright
from PIL import Image
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
        ctx = await b.new_context(viewport={"width":800,"height":450}, device_scale_factor=2, has_touch=True, is_mobile=True)
        page = await ctx.new_page()
        await page.goto("http://localhost:8123/games/topple/"); await page.wait_for_timeout(3500)
        await page.evaluate("Kit.game.scene.stop('Menu'); Kit.game.scene.start('Level',{index:11})")
        await page.wait_for_timeout(4500)
        await page.evaluate("""(()=>{const s=Kit.game.scene.getScene('Level'); s.hud.setVisible(false); s.pauseBtn.setVisible(false); s.retryBtn.setVisible(false);
          s.state='aiming'; s.aim={id:9, sx:0, sy:0, power:0.92, ang:-0.62}; const r=105*s.k*0.92; s.ball.setPosition(s.pouch.x-Math.cos(-0.62)*r, s.pouch.y-Math.sin(-0.62)*r); s.drawBands(); s.drawPreview(); s.input.enabled=false; })()""")
        await page.wait_for_timeout(300)
        await page.screenshot(path="/tmp/shots/topple_thumbsrc.png")
        await b.close()
    im = Image.open("/tmp/shots/topple_thumbsrc.png"); w, h = im.size
    ch = h; cw = int(ch * 16 / 10); x0 = (w - cw) // 3; y0 = 0
    im.crop((x0, y0, x0 + cw, y0 + ch)).resize((640, 400), Image.LANCZOS).convert("RGB").save("/home/claude/kenney/games/topple/thumb.jpg", quality=86)
asyncio.run(main())
