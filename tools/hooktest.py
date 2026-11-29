import asyncio, json
from playwright.async_api import async_playwright
CASES = [
 ("tappy-plane", 844, 390, "Play", "(()=>{const s=Kit.game.scene.getScene('Play'); s.state='play'; s.score=12; s.starsGot=3; s.crash(); setTimeout(()=>s.showResults(), 300); return 1})()", 1500),
 ("tanks", 844, 390, "Battle", "(()=>{const s=Kit.game.scene.getScene('Battle'); s.startGame(); setTimeout(()=>{s.wave=3; s.score=100; s.playerDies();}, 2500); return 1})()", 4500),
 ("minigolf", 844, 390, None, "(()=>{__golf.game.state='play'; return 1})()", 300),
 ("towerdefense", 844, 390, None, "(()=>{__td.startMap(0); __td.buildTower && __td.buildTower('turret', 1, 1); return __td.G.towers.size})()", 1500),
]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
        for g, w, h, scene, js, wait in CASES:
            ctx = await b.new_context(viewport={"width":w,"height":h}, has_touch=True, is_mobile=True)
            page = await ctx.new_page(); errs=[]; page.on("pageerror", lambda e: errs.append(str(e)))
            await page.goto(f"http://localhost:8123/games/{g}/"); await page.wait_for_timeout(4000)
            try:
                await page.evaluate(js); await page.wait_for_timeout(wait)
                got = await page.evaluate(f"JSON.stringify(Arcade.trophies.earned('{g}'))")
                toast = await page.evaluate("!!document.querySelector('.trophy-toast')")
            except Exception as e:
                got, toast = "EXC " + str(e)[:150], None
            print(g, got, "toast:", toast, errs[:2])
            await ctx.close()
        await b.close()
asyncio.run(main())
