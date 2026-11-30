"""Rotation test: load in WRONG orientation, rotate to correct; and play then rotate away and back."""
import asyncio, sys
from playwright.async_api import async_playwright

BASE = "http://localhost:8123/games/"
GAMES = {  # id: (orientation, start-js)
    "tappy-plane": ("landscape", "Kit.game.scene.getScene('Play').startFromTitle()"),
    "space-shooter": ("portrait", "Kit.game.scene.getScene('Game').startRun()"),
    "sokoban": ("portrait", "Kit.go(Kit.game.scene.getScene('Menu'),'Play',{index:0})"),
    "solitaire": ("portrait", "Kit.go(Kit.game.scene.getScene('Title'),'Table',{})"),
    "tanks": ("landscape", "Kit.game.scene.getScene('Battle').startGame()"),
    "dungeon": ("landscape", "Kit.go(Kit.game.scene.getScene('Title'),'Dungeon',{hero:0})"),
    "platformer": ("landscape", "Kit.go(Kit.game.scene.getScene('Map'),'Level',{index:0})"),
    "minigolf": ("landscape", "document.querySelector('.dk-title .dk-btn.green').click()"),
    "towerdefense": ("landscape", "window.__td.startMap(0)"),
    "racer": ("landscape", "window.__race.startRace(0)"),
    "bunny": ("portrait", "Kit.game.scene.getScene('Game').startRun()"),
    "topple": ("landscape", "Kit.go(Kit.game.scene.getScene('Menu'),'Level',{index:0})"),
    "gems": ("portrait", "Kit.go(Kit.game.scene.getScene('Menu'),'Play',{index:0})"),
    "ski": ("portrait", "Kit.game.scene.getScene('Game').startRun()"),
    "foam": ("landscape", "window.__foam.startRound()"),
    "dominoes": ("landscape", "Kit.go(Kit.game.scene.getScene('Menu'),'Table',{opp:1,level:'normal',theme:'light'})"),
    "words": ("portrait", "Kit.go(Kit.game.scene.getScene('Title'),'Play',{index:0})"),
    "marble": ("portrait", "window.__marble.startLevel(0)"),
    "fish": ("landscape", "Kit.game.scene.getScene('Sea').startRun()"),
    "islands": ("portrait", "1"),
    "pets": ("landscape", "__pets.newRun(); __pets.enterShop()"),
}
P, L = (390, 844), (844, 390)
only = sys.argv[1:] or list(GAMES)


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        for g in only:
            ori, start = GAMES[g]
            good, bad = (L, P) if ori == "landscape" else (P, L)
            ctx = await b.new_context(viewport={"width": bad[0], "height": bad[1]}, device_scale_factor=1, has_touch=True, is_mobile=True)
            page = await ctx.new_page()
            errs = []
            page.on("pageerror", lambda e: errs.append(str(e)[:200]))
            await page.goto(BASE + g + "/")
            await page.wait_for_timeout(5000)
            await page.set_viewport_size({"width": good[0], "height": good[1]})
            await page.wait_for_timeout(2500)
            await page.screenshot(path=f"/tmp/shots/rot_{g}_1title.png")
            await page.evaluate(start)
            await page.wait_for_timeout(3000)
            await page.screenshot(path=f"/tmp/shots/rot_{g}_2play.png")
            await page.set_viewport_size({"width": bad[0], "height": bad[1]})
            await page.wait_for_timeout(1500)
            await page.set_viewport_size({"width": good[0], "height": good[1]})
            await page.wait_for_timeout(2500)
            await page.screenshot(path=f"/tmp/shots/rot_{g}_3back.png")
            print(g, "errors:", errs)
            await ctx.close()
        await b.close()

asyncio.run(main())
