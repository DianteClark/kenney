"""Register a new arcade game everywhere: index.html, games.js, trophies.js, howto.js, smoke.py, rotate.py.
usage: newgame.py spec.json   (spec: id,title,tagline,orientation,genre,color,best:[key,label],packs:[],
       kind:"phaser"|"three", extra:[script files], goal, steps:[], trophies:[js lines], start:"js")"""
import json, sys, os
R = "/home/claude/kenney"
sp = json.load(open(sys.argv[1]))
gid = sp["id"]
os.makedirs(f"{R}/games/{gid}", exist_ok=True)
extra = "".join(f'  <script src="{x}"></script>\n' for x in sp.get("extra", []))
if sp.get("kind", "phaser") == "phaser":
    html = f'''<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no">
  <title>{sp["title"]} · Kenney Arcade</title>
  <meta name="theme-color" content="#14172b">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="mobile-web-app-capable" content="yes">
  <link rel="icon" href="../../shared/icon-192.png">
  <link rel="stylesheet" href="../../shared/core.css">
</head>
<body class="game-page">
  <div id="game"></div>
  <div class="boot-loader"><div class="label">{sp["title"]}</div><div class="bar"><i></i></div></div>
  <script src="../../shared/core.js"></script>
  <script src="../../shared/trophies.js"></script>
  <script src="../../lib/phaser.min.js"></script>
  <script src="../../shared/phaser-kit.js"></script>
{extra}  <script src="game.js"></script>
</body>
</html>
'''
else:
    html = open(f"{R}/games/marble/index.html").read().replace("Marble Run", sp["title"]).replace('  <script src="levels.js"></script>\n', extra)
open(f"{R}/games/{gid}/index.html", "w").write(html)

p = f"{R}/shared/games.js"; s = open(p).read(); i = s.rindex("];")
packs = ", ".join(json.dumps(x) for x in sp["packs"])
s = s[:i] + f'''  {{ id: "{gid}", title: "{sp["title"]}", tagline: {json.dumps(sp["tagline"])},
    orientation: "{sp["orientation"]}", genre: "{sp["genre"]}", color: "{sp["color"]}", best: {{ key: "{sp["best"][0]}", label: "{sp["best"][1]}"{", lower: true" if len(sp["best"]) > 2 else ""} }},
    packs: [{packs}] }},
''' + s[i:]
open(p, "w").write(s)

p = f"{R}/shared/trophies.js"; s = open(p).read(); a = "    marble: ["
lines = "".join(f"      {l.rstrip(',')},\n" for l in sp["trophies"])
if f"    {gid}: [" not in s and f'    "{gid}": [' not in s:
    s = s.replace(a, f'    "{gid}": [\n{lines}    ],\n' + a, 1)
open(p, "w").write(s)

p = f"{R}/shared/howto.js"; s = open(p).read(); i = s.rindex("};")
steps = ",\n".join("    " + json.dumps(x) for x in sp["steps"])
s = s[:i] + f'  "{gid}": {{ goal: {json.dumps(sp["goal"])}, steps: [\n{steps}] }},\n' + s[i:]
open(p, "w").write(s)

for f, line in [("smoke.py", f'    "{gid}": {json.dumps(sp["start"])},\n'), ("rotate.py", f'    "{gid}": ("{sp["orientation"]}", {json.dumps(sp["start"])}),\n')]:
    q = f"/home/claude/tools/{f}"; s = open(q).read(); i = s.index("GAMES = {"); j = s.index("\n}", i)
    s = s[:j + 1] + line + s[j + 1:]; open(q, "w").write(s)
print("registered", gid)
