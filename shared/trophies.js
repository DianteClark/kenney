/* Kenney Arcade – trophies (achievements).
 *
 * Every game reports what just happened with one call:
 *     Arcade.trophies.report("tanks", { type: "over", score: 1200, wave: 6 });
 * and the rules below decide what unlocks. Rules get (event, store) where store is the
 * game's own save (Arcade.store(id)), so totals already saved by the game count too.
 * A gold-seal "Master" trophy unlocks by itself once every other trophy of a game is earned.
 *
 * Tiers: bronze · silver · gold · (platinum = master, automatic)
 */
(function () {
  "use strict";
  const A = window.Arcade;
  const ev = (type) => (e) => e.type === type;
  const and = (...fs) => (e, s) => fs.every((f) => f(e, s));

  const T = {
    "tappy-plane": [
      ["liftoff", "Lift Off", "Pass your first rock", "bronze", (e) => e.score >= 1],
      ["ten", "Frequent Flyer", "Score 10 in one flight", "bronze", (e) => e.score >= 10],
      ["twentyfive", "Ace Pilot", "Score 25 in one flight", "silver", (e) => e.score >= 25],
      ["fifty", "Sky Legend", "Score 50 in one flight", "gold", (e) => e.score >= 50],
      ["stars", "Star Catcher", "Grab 10 stars in one flight", "silver", (e) => e.stars >= 10],
      ["regular", "Hangar Regular", "Take off 25 times", "bronze", (e, s) => s.get("plays", 0) >= 25],
      ["bubble", "Saved by the Bubble", "Let a shield take a crash for you", "bronze", (e) => e.saves >= 1],
      ["magnet", "Magnetic Personality", "Pull in 8 stars with magnets in one flight", "silver", (e) => e.magnet >= 8],
      ["double", "Close Calls", "Get saved by 3 shields in one flight", "gold", (e) => e.saves >= 3],
    ],
    "space-shooter": [
      ["first", "First Contact", "Score your first points", "bronze", (e) => e.score > 0],
      ["boss", "Mothership Down", "Survive past the first boss (wave 6)", "silver", (e) => e.wave >= 6],
      ["wave10", "Veteran", "Reach wave 10", "silver", (e) => e.wave >= 10],
      ["wave20", "Nova Legend", "Reach wave 20", "gold", (e) => e.wave >= 20],
      ["nova", "Nova Bomb", "Set off a Nova Bomb", "bronze", (e) => e.type === "bomb"],
      ["overkill", "Overkill", "Destroy 8 enemies with one Nova Bomb", "silver", (e) => e.type === "bomb" && e.hits >= 8],
      ["overlord", "Overlord Down", "Defeat all three bosses (reach wave 16)", "gold", (e) => e.wave >= 16],
      ["kills", "Exterminator", "Destroy 150 enemies in one run", "silver", (e) => e.kills >= 150],
      ["score", "High Roller", "Score 50,000 in one run", "gold", (e) => e.score >= 50000],
    ],
    sokoban: [
      ["first", "Heave Ho", "Solve your first puzzle", "bronze", ev("solve")],
      ["perfect", "Efficient", "Earn 3 stars on a level", "bronze", (e) => e.stars >= 3],
      ["world1", "Warehouse Boss", "Solve 9 puzzles", "silver", (e, s) => s.get("solved", 0) >= 9],
      ["half", "Heavy Lifter", "Solve 18 puzzles", "silver", (e, s) => s.get("solved", 0) >= 18],
      ["all", "Crate Master", "Solve all 36 puzzles", "gold", (e, s) => s.get("solved", 0) >= 36],
      ["stars", "Perfectionist", "Earn 3 stars on 12 levels", "gold", (e, s) => Object.values(s.get("stars", {})).filter((v) => v >= 3).length >= 12],
      ["vault", "Vault Cracker", "Solve all 45 puzzles, Vault included", "gold", (e, s) => s.get("solved", 0) >= 45],
      ["helper", "Second Opinion", "Use a hint and still solve the puzzle", "bronze", (e) => e.type === "solve" && e.hints > 0],
    ],
    solitaire: [
      ["first", "Royal Flush", "Win a game", "bronze", ev("win")],
      ["draw3", "Hard Mode", "Win with draw 3", "silver", and(ev("win"), (e) => e.draw === 3)],
      ["fast", "Speed Dealer", "Win in under 3 minutes", "silver", and(ev("win"), (e) => e.time < 180)],
      ["faster", "Lightning Hands", "Win in under 90 seconds", "gold", and(ev("win"), (e) => e.time < 90)],
      ["ten", "Card Shark", "Win 10 games", "silver", (e, s) => s.get("won", 0) >= 10],
      ["fifty", "Grand Master", "Win 50 games", "gold", (e, s) => s.get("won", 0) >= 50],
      ["daily", "Daily Dealer", "Win a Daily Deal", "bronze", (e) => e.daily],
      ["streak", "On a Roll", "Win the Daily Deal 3 days in a row", "gold", (e) => e.streak >= 3],
    ],
    tanks: [
      ["wave3", "Dug In", "Reach wave 3", "bronze", (e) => e.wave >= 3],
      ["wave5", "Iron Wall", "Reach wave 5", "bronze", (e) => e.wave >= 5],
      ["wave10", "Tank Commander", "Reach wave 10", "silver", (e) => e.wave >= 10],
      ["wave15", "Unbreakable", "Reach wave 15", "gold", (e) => e.wave >= 15],
      ["score", "Heavy Artillery", "Score 10,000 in one battle", "silver", (e) => e.score >= 10000],
      ["score2", "War Hero", "Score 30,000 in one battle", "gold", (e) => e.score >= 30000],
      ["upgrade", "Tinkerer", "Pick your first upgrade", "bronze", (e) => e.type === "upgrade"],
      ["loaded", "Fully Loaded", "Stack 8 upgrades in one battle", "gold", (e) => e.type === "upgrade" && e.count >= 8],
    ],
    dungeon: [
      ["floor3", "Into the Dark", "Reach floor 3", "bronze", (e) => e.depth >= 3],
      ["floor5", "Cyclops Country", "Reach floor 5", "silver", (e) => e.depth >= 5],
      ["floor10", "Deep Delver", "Reach floor 10", "gold", (e) => e.depth >= 10],
      ["kills", "Monster Hunter", "Defeat 30 monsters in one run", "silver", (e) => e.kills >= 30],
      ["gold", "Treasure Hoarder", "Carry 300 gold", "silver", (e) => e.gold >= 300],
      ["cyclops", "Giant Slayer", "Defeat a Cyclops", "gold", (e) => e.type === "kill" && e.kind === "cyclops"],
      ["shop", "Window Shopper", "Buy something from the Wandering Merchant", "bronze", (e) => e.type === "shop"],
      ["shopper", "Big Spender", "Buy 6 items from merchants in one run", "silver", (e) => e.type === "shop" && e.bought >= 6],
    ],
    platformer: [
      ["first", "First Steps", "Clear a level", "bronze", ev("clear")],
      ["gems", "Gem Hunter", "Find all 3 gems in a level", "bronze", (e) => e.gems === 3],
      ["half", "Halfway Hero", "Clear 4 levels", "silver", (e, s) => s.get("cleared", 0) >= 4],
      ["all", "Quest Complete", "Clear every level", "gold", (e, s) => s.get("cleared", 0) >= 10],
      ["allgems", "Treasure Map", "Find every gem in every level", "gold", (e, s) => {
        const L = s.get("levels", {}); return Object.keys(L).length >= 10 && Object.values(L).every((l) => l.gems && l.gems.every(Boolean));
      }],
      ["coins", "Coin Collector", "Grab 40 coins in one level", "silver", (e) => e.coins >= 40],
      ["clock", "Against the Clock", "Beat a level's target time for a gold clock", "bronze", (e) => e.type === "clear" && e.clock],
      ["clocks", "Time Lord", "Earn a gold clock on all 10 levels", "gold", (e) => e.type === "clear" && e.clocks >= 10],
      ["keep", "Keeper of the Keep", "Clear the last level of Stone Keep", "silver", (e) => e.type === "clear" && e.index >= 9],
    ],
    minigolf: [
      ["round", "Tee Time", "Finish a round", "bronze", ev("round")],
      ["par", "On Par", "Finish a round at or under par", "silver", and(ev("round"), (e) => e.diff <= 0)],
      ["under", "Under Par Pro", "Finish 3 under par", "gold", and(ev("round"), (e) => e.diff <= -3)],
      ["ace", "Hole in One!", "Sink a hole in one", "silver", and(ev("hole"), (e) => e.strokes === 1)],
      ["birdie", "Birdie Watcher", "Score a birdie or better", "bronze", and(ev("hole"), (e) => e.strokes < e.par)],
      ["rounds", "Club Member", "Play 10 rounds", "silver", (e, s) => s.get("rounds", 0) >= 10],
      ["back9", "Back Nine", "Finish a round on the Back Nine", "bronze", (e) => e.type === "round" && e.course === "back"],
      ["full18", "The Full Eighteen", "Finish all 18 holes at or under par", "gold", (e) => e.type === "round" && e.course === "full" && e.diff <= 0],
    ],
    towerdefense: [
      ["first", "Holding the Line", "Win a map", "bronze", and(ev("over"), (e) => e.win)],
      ["flawless", "Flawless Keep", "Win a map without losing a life", "silver", and(ev("over"), (e) => e.win && e.lives >= 20)],
      ["all", "Realm Defender", "Win every map", "gold", (e, s) => Object.keys(s.get("maps", {})).length >= e.maps],
      ["stars", "Grand Strategist", "3 stars on every map", "gold", (e, s) => { const m = s.get("maps", {}); return Object.keys(m).length >= e.maps && Object.values(m).every((v) => v >= 3); }],
      ["builder", "Architect", "Have 8 towers at once", "bronze", (e) => e.towers >= 8],
      ["maxed", "Fully Upgraded", "Upgrade a tower to max level", "silver", ev("maxed")],
      ["frostfall", "Thaw Nothing", "Win on Frostfall", "silver", (e) => e.type === "over" && e.win && e.map === 3],
      ["chill", "Cold Snap", "Build a Frost tower", "bronze", (e) => e.type === "build" && e.key === "frost"],
    ],
    racer: [
      ["podium", "Podium Finish", "Finish in the top 3", "bronze", and(ev("finish"), (e) => e.place <= 3)],
      ["win", "Chequered Flag", "Win a race", "silver", and(ev("finish"), (e) => e.place === 1)],
      ["all", "Champion", "Win on every track", "gold", (e, s) => s.get("wins", 0) >= e.tracks],
      ["stars", "Clean Sweep", "3 stars on every track", "gold", (e, s) => { const t = s.get("tracks", {}); return Object.keys(t).length >= e.tracks && Object.values(t).every((v) => v.stars >= 3); }],
      ["boost", "Nitro Junkie", "Hit 15 boost pads in one race", "silver", (e) => e.boosts >= 15],
      ["comeback", "Comeback Kid", "Win after being last on lap 1", "gold", and(ev("finish"), (e) => e.place === 1 && e.wasLast)],
      ["trial", "Against Yourself", "Finish a Time Trial", "bronze", (e) => e.type === "trial"],
      ["ghost", "Ghost Buster", "Beat your own ghost in a Time Trial", "silver", (e) => e.type === "trial" && e.beatGhost],
    ],
    bunny: [
      ["hop", "First Hops", "Score 100", "bronze", (e) => e.score >= 100],
      ["clouds", "Cloud Hopper", "Score 1,000", "bronze", (e) => e.score >= 1000],
      ["sky", "Sky High", "Score 2,000", "silver", (e) => e.score >= 2000],
      ["space", "Star Bunny", "Score 4,000", "gold", (e) => e.score >= 4000],
      ["coins", "Pocket Change", "Collect 40 coins in one run", "silver", (e) => e.coins >= 40],
      ["bop", "Bunny Bop", "Stomp 8 enemies in one run", "silver", (e) => e.stomps >= 8],
      ["boing", "Boing Boing", "Use 6 springs in one run", "bronze", (e) => e.springs >= 6],
      ["loaded", "Fully Loaded", "Use a jetpack, wings and a bubble in one run", "gold", (e) => ["jetpack", "wings", "bubble"].every((k) => (e.used || []).includes(k))],
      ["carrot", "Carrot Top", "Collect 10 carrots in one run", "bronze", (e) => e.type === "over" && e.carrots >= 10],
      ["launch", "Rocket Start", "Begin a run with a jetpack head start", "silver", (e) => e.type === "over" && e.headstart],
    ],
    topple: [
      ["first", "First Topple", "Clear a level", "bronze", ev("win")],
      ["three", "Sharp Shooter", "Earn 3 stars on a level", "bronze", (e) => e.type === "win" && e.stars >= 3],
      ["one", "One and Done", "Clear a level with a single shot", "silver", (e) => e.type === "win" && e.shots === 1],
      ["chain", "Chain Reaction", "Destroy 12 blocks with one shot", "silver", (e) => e.blocks >= 12],
      ["multi", "Triple Knockout", "Knock out 3 aliens with one shot", "silver", (e) => e.kills >= 3],
      ["all", "Demolition Crew", "Clear all 18 levels", "gold", (e, s) => s.get("cleared", 0) >= 18],
      ["stars", "Wrecking Legend", "3 stars on every level", "gold", (e, s) => { const l = s.get("levels", {}); return Object.keys(l).length >= 18 && Object.values(l).every((v) => v >= 3); }],
      ["twilight", "Lights Out", "Clear Midnight Keep, the last Twilight level", "gold", (e) => e.type === "win" && e.index === 17],
    ],
    gems: [
      ["first", "Sparkle", "Clear a level", "bronze", ev("win")],
      ["three", "Polished", "Earn 3 stars on a level", "bronze", (e) => e.type === "win" && e.stars >= 3],
      ["rainbow", "Over the Rainbow", "Make a rainbow gem", "bronze", (e) => e.rainbows >= 1],
      ["combo", "Chain Gang", "Set off a 5-step cascade", "silver", (e) => e.combo >= 5],
      ["big", "Gem Hoard", "Score 30,000 in a level", "silver", (e) => e.type === "win" && e.score >= 30000],
      ["all", "Crown Jewels", "Clear all 36 levels", "gold", (e, s) => s.get("cleared", 0) >= 36],
      ["stars", "Flawless", "3 stars on every level", "gold", (e, s) => { const l = s.get("levels", {}); return Object.keys(l).length >= 36 && Object.values(l).every((v) => v >= 3); }],
      ["ice", "Icebreaker", "Clear an ice level", "bronze", (e) => e.type === "win" && e.goal === "ice"],
      ["frozen", "Deep Freeze", "Clear all 12 Frozen Caves levels", "silver", (e, s) => { const l = s.get("levels", {}); let n = 0; for (let i = 24; i < 36; i++) if (l[i]) n++; return n >= 12; }],
    ],
    ski: [
      ["k1", "Fresh Powder", "Ski 1,000 m", "bronze", (e) => e.meters >= 1000],
      ["k3", "Mountain Goat", "Ski 3,000 m", "silver", (e) => e.meters >= 3000],
      ["k6", "Avalanche", "Ski 6,000 m", "gold", (e) => e.meters >= 6000],
      ["gates", "Slalom Star", "Pass 8 gates in a row", "silver", (e) => e.streak >= 8],
      ["air", "Frequent Flyer", "Hit 5 ramps in one run", "bronze", (e) => e.jumps >= 5],
      ["spin", "Spin Doctor", "Land a spin off a ramp", "bronze", (e) => e.spins >= 1],
      ["clean", "Clean Run", "Ski 1,500 m without crashing", "silver", (e) => e.crashFree >= 1500],
      ["yeti", "Yeti Who?", "Stay ahead of the yeti for 1,000 m", "gold", (e) => e.yetiEscape >= 1000],
      ["slalom", "Gatekeeper", "Finish a Slalom run", "bronze", (e) => e.type === "slalom"],
      ["clean", "Clean Sweep", "Finish a Slalom without missing a gate", "silver", (e) => e.type === "slalom" && e.missed === 0],
      ["fast", "Olympian", "Finish a Slalom in under 50 seconds", "gold", (e) => e.type === "slalom" && e.time < 50],
    ],
    foam: [
      ["s1", "Foam Rookie", "Score 3,000 in a round", "bronze", (e) => e.score >= 3000],
      ["s3", "Sharpshooter", "Score 8,000 in a round", "silver", (e) => e.score >= 8000],
      ["s6", "Foam Legend", "Score 14,000 in a round", "gold", (e) => e.score >= 14000],
      ["combo", "Unstoppable", "Hit a 20-target combo", "silver", (e) => e.combo >= 20],
      ["acc", "Dead Eye", "Finish with 85% accuracy (30+ shots)", "gold", (e) => e.shots >= 30 && e.accuracy >= 85],
      ["gold", "Gold Rush", "Hit 4 golden targets in a round", "silver", (e) => e.golds >= 4],
      ["chain", "Kaboom", "Take out 3 targets with one grenade", "bronze", (e) => e.chain >= 3],
      ["arsenal", "Full Arsenal", "Unlock every blaster", "gold", (e) => e.best >= 13000],
      ["survive", "Survivor", "Last 60 seconds in Survival", "silver", (e) => e.type === "survival" && e.seconds >= 60],
      ["endure", "Iron Nerves", "Score 6,000 in Survival", "gold", (e) => e.type === "survival" && e.score >= 6000],
    ],
    dominoes: [
      ["round", "Domino!", "Win a round", "bronze", (e) => e.type === "round" && e.won],
      ["block", "Roadblock", "Win a blocked round", "bronze", (e) => e.type === "round" && e.won && e.how === "blocked"],
      ["big", "Big Haul", "Score 25+ points in one round", "silver", (e) => e.type === "round" && e.points >= 25],
      ["match", "Table Champ", "Win a match", "bronze", (e) => e.type === "match" && e.won],
      ["hard", "Bone Master", "Win a match on Hard", "silver", (e) => e.type === "match" && e.won && e.level === "hard"],
      ["crowd", "Full Table", "Win a match against 3 rivals", "silver", (e) => e.type === "match" && e.won && e.opponents === 3],
      ["shutout", "Shutout", "Win a match while every rival stays under 15", "gold", (e) => e.type === "match" && e.won && e.rivalsBest < 15],
      ["themes", "Collector", "Unlock every tile set (10 match wins)", "gold", (e) => e.wins >= 10],
      ["fives", "High Five", "Score 15 or more with one tile in All Fives", "silver", (e) => e.type === "fives" && e.points >= 15],
      ["fiveswin", "Count to a Hundred", "Win an All Fives match", "gold", (e) => e.type === "match" && e.won && e.fives],
    ],
    words: [
      ["first", "First Words", "Crack your first crate", "bronze", (e) => e.type === "level" && e.cleared >= 1],
      ["seven", "Big Word", "Find a 7-letter word", "bronze", (e) => e.type === "word" && e.len >= 7],
      ["ten", "Bookworm", "Clear 10 levels", "bronze", (e) => e.type === "level" && e.cleared >= 10],
      ["fifty", "Wordsmith", "Clear 50 levels", "silver", (e) => e.type === "level" && e.cleared >= 50],
      ["bonus", "Bonus Hunter", "Find 25 bonus words", "silver", (e) => e.type === "bonus" && e.total >= 25],
      ["clean", "No Peeking", "Clear a 7-letter level without hints", "silver", (e) => e.type === "level" && e.letters >= 7 && e.hints === 0],
      ["all", "Lexicon", "Clear all 150 levels", "gold", (e) => e.type === "level" && e.cleared >= 150],
      ["daily", "Daily Digger", "Crack a Daily Crate", "bronze", (e) => e.type === "daily"],
      ["habit", "Word Habit", "Crack the Daily Crate 3 days in a row", "silver", (e) => e.type === "daily" && e.streak >= 3],
    ],
    fish: [
      ["first", "First Bite", "Eat your first fish", "bronze", (e) => e.type === "eat"],
      ["grow3", "Growing Up", "Grow to Snapper (size 3)", "bronze", (e) => e.type === "grow" && e.level >= 3],
      ["king", "Ocean King", "Grow to the top size", "gold", (e) => e.type === "grow" && e.level >= 6],
      ["frenzy", "Feeding Frenzy", "Eat 9 fish in one frenzy", "silver", (e) => e.type === "eat" && e.combo >= 9],
      ["puffer", "Spiky Snack", "Eat a pufferfish", "silver", (e) => e.type === "eat" && e.kind === "brown"],
      ["fifty", "Big Appetite", "Eat 50 fish in one swim", "silver", (e) => e.type === "over" && e.eaten >= 50],
      ["score", "Shark Tank", "Score 10,000 in one swim", "gold", (e) => e.type === "over" && e.score >= 10000],
    ],
    islands: [
      ["first", "Settler", "Build your first cottage", "bronze", (e) => e.type === "build"],
      ["ten", "Village", "Have 10 buildings on your island", "bronze", (e) => e.type === "build" && e.buildings >= 10],
      ["clear", "Lumberjack", "Clear a forest", "bronze", (e) => e.type === "clear"],
      ["max", "Master Builder", "Upgrade a building to level 5", "silver", (e) => e.type === "upgrade" && e.level >= 5],
      ["chests", "Treasure Hunter", "Grab 10 treasure coins", "silver", (e) => e.type === "chest" && e.chests >= 10],
      ["away", "Passive Income", "Collect coins earned while you were away", "bronze", (e) => e.type === "offline"],
      ["million", "Millionaire", "Earn 1,000,000 coins on one island", "silver", (e) => e.type === "earned" && e.earned >= 1e6],
      ["castle", "Island Complete", "Finish an island by building its castle", "gold", (e) => e.type === "complete"],
      ["sail", "Set Sail", "Sail to a second island", "silver", (e) => e.type === "sail"],
      ["archipelago", "Archipelago", "Complete all three islands", "gold", (e) => e.type === "complete" && e.all],
    ],
    pets: [
      ["first", "First Win", "Win a battle", "bronze", (e) => e.type === "battle" && e.result === "win"],
      ["full", "Full Squad", "Field a team of 5 pets", "bronze", (e) => e.type === "team" && e.size >= 5],
      ["lvl2", "Growing Pains", "Level a pet up to level 2", "bronze", (e) => e.type === "level" && e.lvl >= 2],
      ["lvl3", "Max Level", "Level a pet up to level 3", "silver", (e) => e.type === "level" && e.lvl >= 3],
      ["five", "On a Roll", "Reach 5 wins in one run", "silver", (e) => e.type === "battle" && e.wins >= 5],
      ["champ", "Champions", "Win 10 battles in one run", "gold", (e) => e.type === "run" && e.champion],
      ["flawless", "Flawless Run", "Become champion without losing a life", "gold", (e) => e.type === "run" && e.flawless],
    ],
    "bricks": [
      ["first", "Brickbreaker", "Clear level 1", "bronze", (e) => e.type === "clear"],
      ["five", "Wrecking Ball", "Clear level 5", "silver", (e) => e.type === "clear" && e.level >= 5],
      ["twelve", "Brick Master", "Clear all 12 levels", "gold", (e) => e.type === "clear" && e.level >= 12],
      ["multi", "Juggler", "Have 3 balls in play", "bronze", (e) => e.type === "multi" && e.balls >= 3],
      ["perfect", "Untouchable", "Clear a level without losing a life", "silver", (e) => e.type === "clear" && e.lives >= 3 && e.level >= 2],
      ["score", "High Roller", "Score 10,000 in one game", "gold", (e) => e.type === "over" && e.score >= 10000],
    ],
    "blocks": [
      ["first", "Line Up", "Clear your first line", "bronze", (e) => e.type === "lines"],
      ["four", "Big Drop", "Clear 4 lines at once", "silver", (e) => e.type === "lines" && e.n >= 4],
      ["fifty", "Line Worker", "Clear 50 lines in one game", "silver", (e) => e.type === "lines" && e.lines >= 50],
      ["level10", "Speed Demon", "Reach level 10", "gold", (e) => e.level >= 10],
      ["score", "Six Figures", "Score 100,000 in one game", "gold", (e) => e.type === "over" && e.score >= 100000],
    ],
    "snake": [
      ["first", "Snack Time", "Eat your first snack", "bronze", (e) => e.type === "eat"],
      ["gold", "Golden Glaze", "Eat a golden donut", "bronze", (e) => e.type === "eat" && e.gold],
      ["twenty", "Long Boi", "Reach a length of 20", "silver", (e) => e.type === "eat" && e.length >= 20],
      ["fifty", "Noodle", "Reach a length of 50", "gold", (e) => e.type === "eat" && e.length >= 50],
      ["classic", "Old School", "Score 30 in Classic mode", "silver", (e) => e.type === "over" && e.mode === "classic" && e.score >= 30],
    ],
    "mines": [
      ["easy", "Sweeper", "Clear an Easy field", "bronze", (e) => e.type === "win"],
      ["medium", "Bomb Squad", "Clear a Medium field", "silver", (e) => e.type === "win" && e.diff !== "easy"],
      ["hard", "Minesweeper General", "Clear a Hard field", "gold", (e) => e.type === "win" && e.diff === "hard"],
      ["fast", "Speed Sweep", "Clear an Easy field in under 30 seconds", "silver", (e) => e.type === "win" && e.diff === "easy" && e.secs < 30],
    ],
    "four": [
      ["first", "Four Sure", "Beat the computer", "bronze", (e) => e.type === "end" && e.won],
      ["normal", "Sharp Thinker", "Beat the computer on Normal", "silver", (e) => e.type === "end" && e.won && e.level !== "easy"],
      ["hard", "Grandmaster", "Beat the computer on Hard", "gold", (e) => e.type === "end" && e.won && e.level === "hard"],
      ["quick", "Quick Draw", "Win in 10 moves or fewer", "silver", (e) => e.type === "end" && e.won && e.moves <= 10],
      ["friends", "Pass and Play", "Finish a two-player game", "bronze", (e) => e.type === "end" && e.mode === "2p"],
    ],
    "memory": [
      ["first", "Matchmaker", "Finish your first zoo", "bronze", (e) => e.type === "win"],
      ["three", "Photographic", "Earn 3 stars on a zoo", "silver", (e) => e.type === "win" && e.stars >= 3],
      ["streak", "On a Streak", "Match 5 pairs in a row", "silver", (e) => e.type === "win" && e.streak >= 5],
      ["grand", "Zookeeper", "Finish the Grand Zoo", "gold", (e) => e.type === "win" && e.stage >= 5],
    ],
    "hoops": [
      ["first", "Nothing but Net", "Score a swish", "bronze", (e) => e.type === "score" && e.swish],
      ["fire", "On Fire", "Make 5 baskets in a row", "silver", (e) => e.type === "score" && e.streak >= 5],
      ["thirty", "Sharpshooter", "Score 30 points in one game", "silver", (e) => e.type === "over" && e.score >= 30],
      ["sixty", "MVP", "Score 60 points in one game", "gold", (e) => e.type === "over" && e.score >= 60],
    ],
    "lander": [
      ["first", "The Eagle Has Landed", "Make your first landing", "bronze", (e) => e.type === "land"],
      ["x5", "Pinpoint", "Land on a x5 pad", "silver", (e) => e.type === "land" && e.mult >= 5],
      ["feather", "Feather Touch", "Make an extra-gentle landing", "bronze", (e) => e.type === "land" && e.gentle],
      ["six", "Veteran Pilot", "Land on level 6", "silver", (e) => e.type === "land" && e.level >= 6],
      ["all", "Mission Complete", "Land on all 12 levels", "gold", (e) => e.type === "over" && e.all],
    ],
    "hop": [
      ["first", "Why Did the Chick...", "Reach a distance of 10", "bronze", (e) => e.type === "over" && e.score >= 10],
      ["fifty", "Road Warrior", "Reach a distance of 50", "silver", (e) => e.score >= 50],
      ["hundred", "Long Haul", "Reach a distance of 100", "gold", (e) => e.score >= 100],
      ["coins", "Pocket Money", "Grab 5 coins in one run", "silver", (e) => e.type === "over" && e.coins >= 5],
      ["splash", "Can't Swim", "Fall in the river", "bronze", (e) => e.type === "over" && e.how === "splash"],
    ],
    marble: [
      ["first", "Rolling", "Finish your first run", "bronze", ev("win")],
      ["perfect", "Perfect Run", "Finish a run in the fewest possible taps", "silver", (e) => e.type === "win" && e.moves <= e.optimal],
      ["ten", "Track Builder", "Finish 10 runs", "bronze", (e) => e.cleared >= 10],
      ["twenty", "Marble Maestro", "Finish 20 runs", "silver", (e) => e.cleared >= 20],
      ["all", "Grand Run", "Finish all 60 runs", "gold", (e) => e.cleared >= 60],
      ["stars10", "Shiny", "3 stars on 10 runs", "silver", (e) => e.three >= 10],
      ["stars", "Flawless Flow", "3 stars on every run", "gold", (e) => e.three >= 60],
      ["cross", "Crossroads", "Finish your first run with a crossing (run 31)", "bronze", (e) => e.type === "win" && e.cleared >= 31],
      ["half", "Halfway Home", "Finish 30 runs", "silver", (e) => e.cleared >= 30],
    ],
  };

  // ---- normalise into objects + add the automatic master trophy per game
  const DEFS = {};
  Object.entries(T).forEach(([g, list]) => {
    DEFS[g] = list.map(([id, name, desc, tier, test]) => ({ id, name, desc, tier, test }));
    DEFS[g].push({ id: "master", name: "Master", desc: "Earn every other trophy in this game", tier: "platinum", test: null });
  });

  const KEY = "kenneyArcade:trophies";
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } };
  const save = (d) => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* private mode */ } };

  // ---- toast (plain DOM so it floats over Phaser canvases and 3D scenes alike)
  const queue = []; let showing = false, sound = null;
  const medal = (tier) => A.root + "shared/medals/" + tier + ".png";
  function toast(game, t) { queue.push([game, t]); if (!showing) next(); }
  function next() {
    const item = queue.shift();
    if (!item) { showing = false; return; }
    showing = true;
    const [, t] = item;
    const el = document.createElement("div");
    el.className = "trophy-toast " + t.tier;
    el.setAttribute("role", "status");
    el.innerHTML = '<img alt="" src="' + medal(t.tier) + '"><div><small>Trophy unlocked</small><b></b><span></span></div>';
    el.querySelector("b").textContent = t.name;
    el.querySelector("span").textContent = t.desc;
    document.body.appendChild(el);
    requestAnimationFrame(() => el.classList.add("in"));
    if (A.settings.get("sound")) {
      try { sound = sound || new Audio(A.root + "shared/sfx/trophy.mp3"); sound.currentTime = 0; sound.volume = 0.7; sound.play().catch(() => {}); } catch (e) { /* no audio */ }
    }
    A.vibrate([15, 40, 15]);
    setTimeout(() => { el.classList.remove("in"); setTimeout(() => { el.remove(); next(); }, 350); }, 3000);
  }

  function unlock(game, id, quiet) {
    const d = load(); d[game] = d[game] || {};
    if (d[game][id]) return false;
    const t = (DEFS[game] || []).find((x) => x.id === id);
    if (!t) return false;
    d[game][id] = Date.now();
    save(d);
    if (!quiet) toast(game, t);
    // master: every other trophy of this game done
    const all = DEFS[game];
    if (id !== "master" && all.every((x) => x.id === "master" || d[game][x.id])) unlock(game, "master", quiet);
    return true;
  }

  function report(game, e) {
    const defs = DEFS[game]; if (!defs) return;
    const got = load()[game] || {}, s = A.store(game);
    defs.forEach((t) => {
      if (!t.test || got[t.id]) return;
      let ok = false;
      try { ok = !!t.test(e || {}, s); } catch (err) { ok = false; }
      if (ok) unlock(game, t.id);
    });
  }

  function progress(game) {
    const d = load();
    const games = game ? [game] : Object.keys(DEFS);
    let have = 0, total = 0;
    games.forEach((g) => { total += (DEFS[g] || []).length; have += Object.keys(d[g] || {}).filter((k) => (DEFS[g] || []).some((t) => t.id === k)).length; });
    return { have, total };
  }

  A.trophies = { defs: DEFS, report, unlock, progress, earned: (g) => load()[g] || {}, medal };
})();
