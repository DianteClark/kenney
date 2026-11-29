import asyncio, sys
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
        ctx = await b.new_context(viewport={"width":390,"height":844}, device_scale_factor=2, has_touch=True, is_mobile=True)
        page = await ctx.new_page(); errs=[]; page.on("pageerror", lambda e: errs.append(str(e)))
        await page.goto("http://localhost:8123/"); await page.wait_for_timeout(500)
        await page.evaluate("""localStorage.setItem('kenneyArcade:trophies', JSON.stringify({tanks:{wave3:Date.now(),wave5:Date.now()}, sokoban:{first:Date.now(),perfect:Date.now(),world1:Date.now(),half:Date.now(),all:Date.now(),stars:Date.now(),master:Date.now()}, minigolf:{round:Date.now()}}))""")
        await page.reload(); await page.wait_for_timeout(1200)
        await page.screenshot(path="/tmp/shots/hub_troph.png")
        await page.goto("http://localhost:8123/trophies.html"); await page.wait_for_timeout(1200)
        await page.screenshot(path="/tmp/shots/troom.png")
        await page.screenshot(path="/tmp/shots/troom_full.png", full_page=True)
        # live unlock toast inside a game
        await page.goto("http://localhost:8123/games/sokoban/"); await page.wait_for_timeout(3000)
        await page.evaluate("Arcade.trophies.unlock('tanks','wave10')"); await page.wait_for_timeout(700)
        await page.screenshot(path="/tmp/shots/ttoast.png")
        print("errors", errs)
        await b.close()
asyncio.run(main())
