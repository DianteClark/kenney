import asyncio
from playwright.async_api import async_playwright
from PIL import Image
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
        ctx = await b.new_context(viewport={"width":600,"height":340}, has_touch=True, is_mobile=True)
        page = await ctx.new_page()
        await page.goto("http://localhost:8123/games/foam/"); await page.wait_for_timeout(5000)
        shots = []
        for i in range(6):
            await page.evaluate(f"(()=>{{const F=__foam; F.G.blaster={i}; F.startRound(); F.G.spawnT=999; document.querySelectorAll('.dk-layer > *').forEach(e=>e.style.visibility='hidden');}})()")
            await page.wait_for_timeout(600)
            path = f"/tmp/shots/gun{i}.png"; await page.screenshot(path=path); shots.append(path)
        await b.close()
    ims = [Image.open(s).crop((300, 150, 600, 340)) for s in shots]
    o = Image.new("RGB", (300 * 3, 190 * 2))
    for i, im in enumerate(ims): o.paste(im, ((i % 3) * 300, (i // 3) * 190))
    o.save("/tmp/shots/guns.png")
asyncio.run(main())
