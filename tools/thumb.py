"""usage: thumb.py GAMEID W H SETUP_JS WAIT_MS [CROP_CENTER_Y_FRACTION]  -> games/ID/thumb.jpg (640x400)"""
import sys, asyncio
from playwright.async_api import async_playwright
from PIL import Image
gid, w, h, js, wait = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4], int(sys.argv[5])
cy = float(sys.argv[6]) if len(sys.argv) > 6 else 0.5
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        ctx = await b.new_context(viewport={"width": w, "height": h}, device_scale_factor=2, has_touch=True, is_mobile=True)
        page = await ctx.new_page()
        await page.goto(f"http://localhost:8123/games/{gid}/"); await page.wait_for_timeout(4500)
        await page.evaluate(js); await page.wait_for_timeout(wait)
        await page.evaluate("document.querySelectorAll('.trophy-toast,.howto').forEach(e=>e.remove())")
        await page.screenshot(path="/tmp/_thumb.png"); await b.close()
asyncio.run(main())
im = Image.open("/tmp/_thumb.png").convert("RGB"); W, H = im.size
if W / H > 1.6: nw = int(H * 1.6); im = im.crop(((W - nw) // 2, 0, (W - nw) // 2 + nw, H))
else:
    nh = int(W / 1.6); top = int(min(max(0, H * cy - nh / 2), H - nh)); im = im.crop((0, top, W, top + nh))
im.resize((640, 400), Image.LANCZOS).save(f"/home/claude/kenney/games/{gid}/thumb.jpg", quality=85)
print("thumb ok")
