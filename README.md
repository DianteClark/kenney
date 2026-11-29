# Kenney Arcade

**▶ Play now: https://dianteclark.github.io/kenney/**

A collection of polished, phone-friendly browser games built entirely with [Kenney](https://kenney.nl)'s free CC0 game assets. Open the link, pick a game from the menu, and play. No install needed. On a phone, use **Share → Add to Home Screen** to get a full-screen app icon.

## Games

| Game | Play | Orientation | Kenney packs used |
|---|---|---|---|
| Tappy Plane | [play](https://dianteclark.github.io/kenney/games/tappy-plane/) | Landscape | Tappy Plane, Background Elements, Digital Audio, Impact Sounds, Foley Sounds, Music Jingles, Music Loops |
| Nova Patrol | [play](https://dianteclark.github.io/kenney/games/space-shooter/) | Portrait | Space Shooter Remastered, Space Shooter Extension, Explosion Pack, Sci-Fi Sounds, Digital Audio, Music Jingles, Music Loops |
| Crate Push | [play](https://dianteclark.github.io/kenney/games/sokoban/) | Portrait | Sokoban Pack, Mobile Controls, Impact Sounds, Foley Sounds, Interface Sounds, Music Jingles, Music Loops |
| Solitaire | [play](https://dianteclark.github.io/kenney/games/solitaire/) | Portrait | Boardgame Pack, Casino Audio, Interface Sounds, Music Jingles, Music Loops |
| Tank Clash | [play](https://dianteclark.github.io/kenney/games/tanks/) | Landscape | Topdown Tanks Remastered, Mobile Controls, Game Icons, Sci-Fi Sounds, Impact Sounds, Digital Audio, Music Jingles, Music Loops |
| Tiny Delve | [play](https://dianteclark.github.io/kenney/games/dungeon/) | Landscape | Tiny Dungeon, Mobile Controls, RPG Audio, Impact Sounds, Retro Sounds 1, Foley Sounds, Music Jingles, Music Loops |
| Hop Quest | [play](https://dianteclark.github.io/kenney/games/platformer/) | Landscape | New Platformer Pack, Mobile Controls, Impact Sounds, Interface Sounds, Music Jingles, Music Loops |
| Putt Putt | [play](https://dianteclark.github.io/kenney/games/minigolf/) | Landscape | Minigolf Kit, Nature Kit, Impact Sounds, Interface Sounds, Foley Sounds, Music Jingles, Music Loops |
| Crystal Keep | [play](https://dianteclark.github.io/kenney/games/towerdefense/) | Landscape | Tower Defense Kit, Sci-Fi Sounds, Impact Sounds, Foley Sounds, RPG Audio, Digital Audio, Music Jingles, Music Loops |
| Turbo Laps | [play](https://dianteclark.github.io/kenney/games/racer/) | Landscape | Racing Kit (early access), Mobile Controls, Sci-Fi Sounds, Interface Sounds, Digital Audio, Impact Sounds, Music Jingles, Music Loops |

Every game includes a title screen, a pause menu (Resume / Restart / Arcade), sound and music toggles that are shared across the whole arcade, saved high scores, touch + keyboard controls, and a prompt that asks you to rotate your phone if it's held the wrong way.

## How it's built

- Plain HTML + JavaScript with no build step, so it runs straight from GitHub Pages.
- 2D games use [Phaser 3](https://phaser.io) and 3D games use [three.js](https://threejs.org). Both are bundled in `lib/`; the 3D games share a DOM UI kit (`shared/dom-kit.js`) with the same buttons and menus.
- `shared/` holds the arcade's common code: settings and save data (`core.js`), Phaser UI helpers such as buttons, the pause menu and the results card (`phaser-kit.js`), the rotate-your-phone overlay, fonts and UI sounds.
- `games/<name>/` holds each game: `index.html`, `game.js` and only the assets that game uses.
- The full Kenney All-in-1 pack lives in this repo's [Releases](https://github.com/DianteClark/kenney/releases), not in the source tree, which keeps the repo small.

### Run locally

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

## Credits

All art, sound effects and music are by **Kenney** ([kenney.nl](https://kenney.nl)) and released under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).
