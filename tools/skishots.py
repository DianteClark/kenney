import asyncio
from playwright.async_api import async_playwright
from PIL import Image
src = open('/home/claude/tools/skibot.py').read()
steer = src[src.index("    s.steerInput = () => {"):src.index("    const hits = [];")]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
        ctx = await b.new_context(viewport={"width":400,"height":760}, device_scale_factor=2, has_touch=True, is_mobile=True)
        page = await ctx.new_page(); errs=[]; page.on("pageerror", lambda e: errs.append(str(e)))
        await page.goto("http://localhost:8123/games/ski/"); await page.wait_for_timeout(3500)
        await page.evaluate("""(async () => {
          Kit.game.scene.getScene('Game').scene.restart({ skipTitle: true });
          await new Promise((r) => setTimeout(r, 500));
          const s = Kit.game.scene.getScene('Game'); s.scene.pause(); s.crash = () => {};
          """ + steer + """
          let t = 0;
          for (let i = 0; i < 60 * 400 && s.dist / 32 < 2150; i++) { t += 16.7; s.update(t, 16.7); }
          s.yetiGap = 190;
          for (let i = 0; i < 30; i++) { t += 16.7; s.update(t, 16.7); }
          s.hud.setVisible(false); s.pauseBtn.setVisible(false);
          s.children.list.filter((o) => o.type === 'Text').forEach((o) => o.setVisible(false));
          s.air = 0; s.spin = 0; s.skier.setScale(4).setRotation(-0.25).setFrame(70); s.shadow.setVisible(false); s.yeti.setPosition(s.skier.x - 130, s.skierY - 150); s.updateYeti = () => {}; s.updateSkierPose = () => {};
          window.__sy = s.skierY / s.scale.height;
          s.scene.resume();
        })()""")
        await page.wait_for_timeout(150)
        await page.screenshot(path="/tmp/shots/sk_yeti.png")
        sy = await page.evaluate("window.__sy")
        print("errors", errs[:3])
        await b.close()
    im = Image.open("/tmp/shots/sk_yeti.png"); w, h = im.size
    ch = int(w * 10 / 16); y0 = max(0, int(h * sy) - int(ch * 0.62))
    im.crop((0, y0, w, y0 + ch)).resize((640, 400), Image.NEAREST).convert("RGB").save("/home/claude/kenney/games/ski/thumb.jpg", quality=90)
asyncio.run(main())
