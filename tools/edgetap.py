import asyncio, sys
from playwright.async_api import async_playwright
# For each Phaser game: on the title scene, tap every button 3px inside its top edge with a real touch
# and check something happened (scene change, overlay, or state change).
GAMES = {"tappy-plane":(844,390),"space-shooter":(390,844),"sokoban":(390,844),"solitaire":(390,844),"tanks":(844,390),"dungeon":(844,390),"platformer":(844,390)}
JS_BTNS = """(()=>{const k=Kit.game.canvas.getBoundingClientRect().width/Kit.game.scale.width;const out=[];
 for(const sc of Kit.game.scene.getScenes(true)){ for(const o of sc.input._list){ if(!o.input||!o.input.enabled||!o.visible) continue; if(o.type!=='NineSlice') continue;
  const r=o.getBounds(); out.push({scene:sc.scene.key, x:(r.centerX)*k, top:(r.y)*k, bottom:(r.bottom)*k, w:r.width*k});}} return out})()"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
        for g,(w,h) in GAMES.items():
            ctx = await b.new_context(viewport={"width":w,"height":h}, device_scale_factor=1, has_touch=True, is_mobile=True)
            page = await ctx.new_page(); errs=[]; page.on("pageerror", lambda e: errs.append(str(e)))
            await page.goto(f"http://localhost:8123/games/{g}/"); await page.wait_for_timeout(3800)
            btns = await page.evaluate(JS_BTNS)
            res=[]
            for i in range(len(btns)):
                await page.goto(f"http://localhost:8123/games/{g}/"); await page.wait_for_timeout(3300)
                bs = await page.evaluate(JS_BTNS)
                if i >= len(bs): break
                bt = bs[i]
                before = await page.evaluate("JSON.stringify([Kit.game.scene.getScenes(true).map(s=>s.scene.key), Kit.game.scene.getScenes(true).map(s=>s.children.list.length), Object.keys(localStorage).map(k=>localStorage[k])])")
                await page.touchscreen.tap(bt["x"], bt["top"]+3); await page.wait_for_timeout(700)
                if "/games/" not in page.url: res.append("ok(nav)"); continue
                after = await page.evaluate("JSON.stringify([Kit.game.scene.getScenes(true).map(s=>s.scene.key), Kit.game.scene.getScenes(true).map(s=>s.children.list.length), Object.keys(localStorage).map(k=>localStorage[k])])")
                res.append("ok" if before!=after else f"NOOP@{bt['scene']}({int(bt['x'])},{int(bt['top'])})")
            print(g, res, errs[:2]); sys.stdout.flush()
            await ctx.close()
        await b.close()
asyncio.run(main())
