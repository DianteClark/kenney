/* Catalogue shown in the Arcade hub. `best` = { key, label, lower } for the high-score chip. */
window.ARCADE_GAMES = [
  { id: "tappy-plane", title: "Tappy Plane", tagline: "Tap to fly. Dodge the rocks. Grab the stars.",
    orientation: "landscape", genre: "Arcade", color: "#5ec7ff", best: { key: "best", label: "Best" },
    packs: ["Tappy Plane", "Background Elements", "Digital Audio", "Impact Sounds", "Foley Sounds", "Music Jingles", "Music Loops"] },
  { id: "space-shooter", title: "Nova Patrol", tagline: "Blast through waves of fighters and take down the mothership.",
    orientation: "portrait", genre: "Shooter", color: "#3a2a5e", best: { key: "best", label: "High" },
    packs: ["Space Shooter Remastered", "Space Shooter Extension", "Explosion Pack", "Sci-Fi Sounds", "Digital Audio", "Music Jingles", "Music Loops"] },
  { id: "sokoban", title: "Crate Push", tagline: "Classic box-pushing puzzles across four worlds. Every level is solvable.",
    orientation: "portrait", genre: "Puzzle", color: "#3b4a5e", best: { key: "solved", label: "Solved" },
    packs: ["Sokoban Pack", "Mobile Controls", "Impact Sounds", "Foley Sounds", "Interface Sounds", "Music Jingles", "Music Loops"] },
  { id: "solitaire", title: "Solitaire", tagline: "Klondike with draw 1 or 3, unlimited undo, hints and auto-finish.",
    orientation: "portrait", genre: "Cards", color: "#1f6b45", best: { key: "won", label: "Wins" },
    packs: ["Boardgame Pack", "Casino Audio", "Interface Sounds", "Music Jingles", "Music Loops"] },
  { id: "tanks", title: "Tank Clash", tagline: "Twin-stick tank battles. Hold the crossroads against endless waves.",
    orientation: "landscape", genre: "Action", color: "#5a8f3c", best: { key: "best", label: "Best" },
    packs: ["Topdown Tanks Remastered", "Mobile Controls", "Game Icons", "Sci-Fi Sounds", "Impact Sounds", "Digital Audio", "Music Jingles", "Music Loops"] },
];
