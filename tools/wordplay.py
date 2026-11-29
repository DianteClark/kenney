"""Word Crate: solve a level with real taps (answers, a bonus word, a wrong word, shuffle, hint) and check the state."""
import asyncio, json, sys
from playwright.async_api import async_playwright
IDX = int(sys.argv[1]) if len(sys.argv) > 1 else 0
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
        ctx = await b.new_context(viewport={"width":390,"height":844}, device_scale_factor=2, has_touch=True, is_mobile=True)
        page = await ctx.new_page(); errs=[]; page.on("pageerror", lambda e: errs.append(str(e)))
        await page.goto("http://localhost:8123/games/words/"); await page.evaluate("localStorage.clear()"); await page.reload(); await page.wait_for_timeout(3500)
        await page.evaluate(f"Kit.game.scene.stop('Title'); Kit.game.scene.start('Play',{{index:{IDX}}})"); await page.wait_for_timeout(2500)
        k = await page.evaluate("Kit.game.canvas.getBoundingClientRect().width/Kit.game.scale.width")
        async def spell(word):
            for ch in word.upper():
                xy = await page.evaluate(f"""(()=>{{const s=Kit.game.scene.getScene('Play'); const i=s.letters.findIndex((c,j)=>c==='{ch}' && !s.picked.includes(j)); const t=s.rack[i]; return [t.x,t.y]}})()""")
                await page.touchscreen.tap(xy[0]*k, xy[1]*k); await page.wait_for_timeout(180)
            xy = await page.evaluate("(()=>{const s=Kit.game.scene.getScene('Play'); const r=s.enterBtn.bg.getBounds(); return [r.centerX, r.y+5]})()")
            await page.touchscreen.tap(xy[0]*k, xy[1]*k); await page.wait_for_timeout(900)
        L = await page.evaluate("Kit.game.scene.getScene('Play').L")
        # shuffle once mid-way to make sure tiles still map to the right letters
        shuf = await page.evaluate("(()=>{const s=Kit.game.scene.getScene('Play'); const b=s.children.list.find(o=>o.name==='shuffle'); const r=b.bg.getBounds(); return [r.centerX,r.centerY]})()")
        await spell("zzz"[:0] or L["answers"][0][::-1] if L["answers"][0][::-1] not in L["answers"] + L["bonus"] else "")
        st = lambda: page.evaluate("(()=>{const s=Kit.game.scene.getScene('Play'); return {found:s.found.size, of:s.L.answers.length, bonus:s.bonusFound.size, coins:s.coins, picked:s.picked.length}})()")
        print("after wrong word", await st())
        for i, w in enumerate(L["answers"][:-1]):
            if i == 2: await page.touchscreen.tap(shuf[0]*k, shuf[1]*k); await page.wait_for_timeout(400)
            before = (await st())["found"]
            await spell(w)
            after = (await st())["found"]
            if after != before + 1: print("  FAILED", w, "shuffle" if i == 2 else "")
        if L["bonus"]: await spell(L["bonus"][0])
        print("before last", await st())
        await page.screenshot(path=f"/tmp/shots/wd_mid{IDX}.png")
        await spell(L["answers"][-1])
        await page.wait_for_timeout(1500)
        print("missing", await page.evaluate("(()=>{const s=Kit.game.scene.getScene('Play'); return s.L.answers.filter(w=>!s.found.has(w))})()"), "letters", L["letters"])
        print("after last", await st(), "level saved", await page.evaluate("Arcade.store('words').get('level',0)"))
        await page.screenshot(path=f"/tmp/shots/wd_done{IDX}.png")
        print("errors", errs[:3])
        await b.close()
asyncio.run(main())
