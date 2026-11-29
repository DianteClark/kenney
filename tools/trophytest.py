import asyncio, json
from playwright.async_api import async_playwright
JS = r"""(() => {
  localStorage.clear();
  const S = (g, kv) => Object.entries(kv).forEach(([k, v]) => Arcade.store(g).set(k, v));
  S('tappy-plane', {plays: 30}); S('sokoban', {solved: 36, stars: Object.fromEntries([...Array(36)].map((_, i) => [i, 3]))});
  S('solitaire', {won: 60}); S('platformer', {cleared: 8, levels: Object.fromEntries([...Array(8)].map((_, i) => [i, {done: true, gems: [true, true, true]}]))});
  S('minigolf', {rounds: 12}); S('towerdefense', {maps: {0: 3, 1: 3, 2: 3}}); S('racer', {wins: 3, tracks: {track0: {stars: 3}, track1: {stars: 3}, track2: {stars: 3}}});
  const R = Arcade.trophies.report;
  R('tappy-plane', {type: 'over', score: 60, stars: 12});
  R('space-shooter', {type: 'over', score: 60000, wave: 21, kills: 200});
  R('sokoban', {type: 'solve', stars: 3});
  R('solitaire', {type: 'win', draw: 3, time: 80});
  R('tanks', {type: 'over', score: 40000, wave: 16});
  R('dungeon', {type: 'kill', kind: 'cyclops', depth: 11, kills: 40, gold: 400});
  R('platformer', {type: 'clear', gems: 3, coins: 50});
  R('minigolf', {type: 'hole', strokes: 1, par: 3}); R('minigolf', {type: 'round', strokes: 20, diff: -4});
  R('towerdefense', {type: 'build', towers: 9, maps: 3}); R('towerdefense', {type: 'maxed', maps: 3}); R('towerdefense', {type: 'over', win: true, lives: 20, maps: 3});
  R('racer', {type: 'finish', place: 1, tracks: 3, boosts: 16, wasLast: true});
  const out = {};
  for (const g of Object.keys(Arcade.trophies.defs)) { const p = Arcade.trophies.progress(g); out[g] = p.have + '/' + p.total; }
  return out;
})()"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome")
        page = await b.new_page()
        await page.goto("http://localhost:8123/trophies.html"); await page.wait_for_timeout(500)
        print(json.dumps(await page.evaluate(JS)))
        await b.close()
asyncio.run(main())
