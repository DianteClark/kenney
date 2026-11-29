import asyncio
from playwright.async_api import async_playwright
from PIL import Image
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
        ctx = await b.new_context(viewport={"width":800,"height":500}, device_scale_factor=2, has_touch=True, is_mobile=True)
        page = await ctx.new_page()
        await page.goto("http://localhost:8123/games/dominoes/"); await page.wait_for_timeout(3500)
        await page.evaluate("Kit.game.scene.stop('Menu'); Kit.game.scene.start('Table',{opp:2,level:'normal',theme:'light'})")
        await page.wait_for_timeout(1200)
        await page.evaluate("""(()=>{const s=Kit.game.scene.getScene('Table'); s.time.timeScale=6; s.tweens.timeScale=6;
          s.humanTurn = async function(){ if (this.placed.length >= 12) { window.__stop=true; this.busy=false; this.validMoves=this.R.moves(0); this.layoutHand(false); return; }
            const R=this.R; let m=R.choose(0,'normal'); while(!m && R.boneyard.length){R.draw(0); m=R.choose(0,'normal');}
            if(!m){R.pass(0); return this.nextTurn();} const t=R.hands[0][m.i]; const rec=R.play(0,m.i,m.end); this.layoutHand(false); await this.placeTile(rec,{x:this.scale.width/2,y:this.scale.height},t); this.nextTurn(); };
          s.roundOver = function(){ window.__stop=true; }; })()""")
        for _ in range(200):
            await page.wait_for_timeout(250)
            if await page.evaluate("!!window.__stop"): break
        await page.wait_for_timeout(600)
        await page.evaluate("(()=>{const s=Kit.game.scene.getScene('Table'); s.pauseBtn.setVisible(false);})()")
        bb = await page.evaluate("(()=>{const s=Kit.game.scene.getScene('Table'); const r=s.board.getBounds(); const k=Kit.game.canvas.getBoundingClientRect().width/s.scale.width; return [r.x*k,r.y*k,r.width*k,r.height*k]})()")
        await page.screenshot(path="/tmp/shots/dm_thumbsrc.png")
        await b.close()
    im = Image.open("/tmp/shots/dm_thumbsrc.png"); w, h = im.size
    bx, by, bw, bh = [v * 2 for v in bb]
    cw = int(max(bw * 1.12, bh * 1.12 * 1.6)); ch = int(cw / 1.6)
    x0 = int(bx + bw / 2 - cw / 2); y0 = int(by + bh / 2 - ch / 2)
    im.crop((x0, y0, x0 + cw, y0 + ch)).resize((640, 400), Image.LANCZOS).convert("RGB").save("/home/claude/kenney/games/dominoes/thumb.jpg", quality=88)
asyncio.run(main())
