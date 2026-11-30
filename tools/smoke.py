"""Load every game in portrait + landscape phone viewports, poke it, and report console errors."""
import asyncio, json, sys
from playwright.async_api import async_playwright

BASE = "http://localhost:8123/"
GAMES = {
    "tappy-plane": "Kit.game.scene.getScene('Play').startFromTitle()",
    "space-shooter": "Kit.game.scene.getScene('Game').startRun()",
    "sokoban": "Kit.go(Kit.game.scene.getScene('Menu'),'Play',{index:0})",
    "solitaire": "Kit.go(Kit.game.scene.getScene('Title'),'Table',{})",
    "tanks": "Kit.game.scene.getScene('Battle').startGame()",
    "dungeon": "Kit.go(Kit.game.scene.getScene('Title'),'Dungeon',{hero:0})",
    "platformer": "Kit.go(Kit.game.scene.getScene('Map'),'Level',{index:0})",
    "minigolf": "document.querySelector('.dk-title .dk-btn.green').click()",
    "towerdefense": "window.__td.startMap(0)",
    "racer": "window.__race.startRace(0)",
    "bunny": "Kit.game.scene.getScene('Game').startRun()",
    "topple": "Kit.go(Kit.game.scene.getScene('Menu'),'Level',{index:0})",
    "gems": "Kit.go(Kit.game.scene.getScene('Menu'),'Play',{index:0})",
    "ski": "Kit.game.scene.getScene('Game').startRun()",
    "foam": "window.__foam.startRound()",
    "dominoes": "Kit.go(Kit.game.scene.getScene('Menu'),'Table',{opp:1,level:'normal',theme:'light'})",
    "words": "Kit.go(Kit.game.scene.getScene('Title'),'Play',{index:0})",
    "marble": "window.__marble.startLevel(0)",
    "fish": "Kit.game.scene.getScene('Sea').startRun()",
    "islands": "1",
    "pets": "__pets.newRun(); __pets.enterShop()",
}
IGNORE = ("GL Driver", "GPU stall", "PCFSoftShadowMap")


async def run():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--autoplay-policy=no-user-gesture-required"])
        report = {}
        only = [a for a in sys.argv[1:]] or list(GAMES)
        for game, start in [(g, GAMES[g]) for g in only]:
            for name, vp in (("portrait", (390, 844)), ("landscape", (844, 390))):
                ctx = await b.new_context(viewport={"width": vp[0], "height": vp[1]}, device_scale_factor=1, has_touch=True, is_mobile=True)
                page = await ctx.new_page()
                errs = []
                page.on("console", lambda m: errs.append(m.text) if m.type == "error" and not any(i in m.text for i in IGNORE) else None)
                page.on("pageerror", lambda e: errs.append("PAGEERROR " + str(e)))
                page.on("requestfailed", lambda r: errs.append("REQFAIL " + r.url))
                await page.goto(BASE + "games/" + game + "/")
                await page.wait_for_timeout(5000)
                overlay = await page.evaluate("(() => { const o = document.querySelector('.rotate-overlay'); return o ? o.classList.contains('show') : null; })()")
                try:
                    await page.evaluate(start)
                except Exception as e:
                    errs.append("START " + str(e)[:200])
                await page.wait_for_timeout(4000)
                # tap around the screen a few times
                for x, y in ((0.5, 0.5), (0.3, 0.7), (0.7, 0.4)):
                    await page.touchscreen.tap(vp[0] * x, vp[1] * y)
                    await page.wait_for_timeout(300)
                await page.wait_for_timeout(1500)
                report[f"{game}/{name}"] = {"rotateOverlay": overlay, "errors": errs[:6]}
                await ctx.close()
        # hub
        ctx = await b.new_context(viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True)
        page = await ctx.new_page(); errs = []
        page.on("pageerror", lambda e: errs.append(str(e)))
        page.on("requestfailed", lambda r: errs.append("REQFAIL " + r.url))
        await page.goto(BASE); await page.wait_for_timeout(1500)
        cards = await page.evaluate("document.querySelectorAll('.card').length")
        report["hub"] = {"cards": cards, "errors": errs}
        await b.close()
        print(json.dumps(report, indent=1))

asyncio.run(run())
