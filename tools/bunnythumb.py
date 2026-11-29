import asyncio
from playwright.async_api import async_playwright
from PIL import Image
src = open('/home/claude/tools/bunnybot.py').read()
steer = src[src.index("    let goal = null;"):src.index("    let t = 0;")]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
        ctx = await b.new_context(viewport={"width":400,"height":760}, device_scale_factor=2, has_touch=True, is_mobile=True)
        page = await ctx.new_page()
        await page.goto("http://localhost:8123/games/bunny/"); await page.evaluate("localStorage.setItem('kenneyArcade:bunny.tutorialSeen','true')")
        await page.reload(); await page.wait_for_timeout(3500)
        await page.evaluate("""(async () => {
          Kit.game.scene.getScene('Game').scene.restart({ skipTitle: true });
          await new Promise((r) => setTimeout(r, 500));
          const s = Kit.game.scene.getScene('Game'); s.scene.pause(); s.hurt = () => {};
          """ + steer + """
          let t = 0;
          for (let i = 0; i < 60 * 300 && s.maxClimb < 5200; i++) { t += 16.7; s.update(t, 16.7); }
          // freeze mid-jump with wings on for a lively shot
          s.startPower('wings'); for (let i = 0; i < 20; i++) { t += 16.7; s.update(t, 16.7); }
          s.hud.setVisible(false); s.pauseBtn.setVisible(false);
          s.scene.resume();
          window.__by = (s.player.y - s.cam.scrollY - 60) / s.scale.height;
        })()""")
        await page.wait_for_timeout(60)
        await page.screenshot(path="/tmp/shots/bb_thumbsrc.png")
        by = await page.evaluate("window.__by")
        await b.close()
    im = Image.open("/tmp/shots/bb_thumbsrc.png")
    w, h = im.size; ch = int(w * 10 / 16); y0 = max(0, min(h - ch, int(h * by) - ch // 2))
    im.crop((0, y0, w, y0 + ch)).resize((640, 400), Image.LANCZOS).convert("RGB").save("/home/claude/kenney/games/bunny/thumb.jpg", quality=86)
asyncio.run(main())
