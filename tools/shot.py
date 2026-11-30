"""Generic headless test driver.
usage: shot.py URL OUTPREFIX WIDTH HEIGHT STEPS_JSON
STEPS: list of ["wait", ms] | ["js", code] | ["shot", name] | ["tap", gx, gy] (game coords)
"""
import json, sys, asyncio
from playwright.async_api import async_playwright

url, out, w, h, steps = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), json.loads(sys.argv[5])


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome",
                                    args=["--autoplay-policy=no-user-gesture-required", "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        ctx = await b.new_context(viewport={"width": w, "height": h}, device_scale_factor=2, has_touch=True, is_mobile=True)
        page = await ctx.new_page()
        errs = []
        page.on("console", lambda m: errs.append(f"[{m.type}] {m.text}") if m.type in ("error", "warning") else None)
        page.on("pageerror", lambda e: errs.append(f"[pageerror] {e}"))
        await page.goto(url)
        for st in steps:
            k = st[0]
            if k == "wait":
                await page.wait_for_timeout(st[1])
            elif k == "js":
                r = await page.evaluate(st[1])
                if r is not None:
                    print("js:", json.dumps(r)[:2000])
            elif k == "shot":
                await page.screenshot(path=f"{out}_{st[1]}.png")
            elif k == "tap":
                box = await page.evaluate("(() => { const c = document.querySelector('canvas').getBoundingClientRect(); const g = Kit.game.scale; return [c.left, c.top, c.width / g.width, c.height / g.height]; })()")
                x = box[0] + st[1] * box[2]; y = box[1] + st[2] * box[3]
                await page.touchscreen.tap(x, y)
            elif k == "click":
                box = await page.evaluate("(() => { const c = document.querySelector('canvas').getBoundingClientRect(); const g = Kit.game.scale; return [c.left, c.top, c.width / g.width, c.height / g.height]; })()")
                x = box[0] + st[1] * box[2]; y = box[1] + st[2] * box[3]
                await page.mouse.click(x, y)
            elif k == "key":
                await page.keyboard.press(st[1])
        for e in errs:
            print(e)
        await b.close()

asyncio.run(main())
