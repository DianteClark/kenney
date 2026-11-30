"""Compose platformer levels from hand-made 12-row chunks.
Legend: # ground  = one-way platform  ? coin block  B brick  c coin  G gem slot  ^ spikes  S spring
P start  K checkpoint  E exit  s slime  n snail  m mouse  x spike-slime  b bee  f fly  w water
t bush  r rock  i sign
"""
import json

C = {}

def chunk(name, rows):
    w = max(len(r) for r in rows)
    assert len(rows) == 12, name
    C[name] = [r.ljust(w) for r in rows]

E = " "
chunk("start", [
    "          ", "          ", "          ", "          ", "          ", "          ",
    "          ", "          ", "          ", "  P   i   ", "##########", "##########"])
chunk("coins", [
    "            ", "            ", "            ", "            ", "            ", "            ",
    "   c c c c  ", "            ", "            ", " t       r  ", "############", "############"])
chunk("gap2", [
    "            ", "            ", "            ", "            ", "            ", "     cc     ",
    "    c  c    ", "            ", "            ", "            ", "#####  #####", "#####  #####"])
chunk("blocks", [
    "              ", "              ", "              ", "              ", "      c       ", "              ",
    "    B?B?B     ", "              ", "              ", "          s   ", "##############", "##############"])
chunk("steps", [
    "              ", "              ", "              ", "              ", "        G     ", "              ",
    "       ###    ", "     #####    ", "   #######    ", "  ########  t ", "##############", "##############"])
chunk("pitplat", [
    "                ", "                ", "                ", "                ", "                ", "                ",
    "      ccc       ", "                ", "     =====      ", "                ", "###          ###", "###          ###"])
chunk("slimes", [
    "              ", "              ", "              ", "              ", "              ", "              ",
    "              ", "     c  c     ", "              ", "   s     s    ", "##############", "##############"])
chunk("spikes", [
    "              ", "              ", "              ", "              ", "              ", "     c   c    ",
    "              ", "              ", "              ", "              ", "####^^##^^####", "##############"])
chunk("spring", [
    "              ", "              ", "      G       ", "     ====     ", "              ", "              ",
    "              ", "              ", "              ", "  S        r ", "##############", "##############"])
chunk("high", [
    "                ", "                ", "                ", "                ", "          cGc   ", "         =====  ",
    "                ", "    ====        ", "                ", "      n         ", "################", "################"])
chunk("bees", [
    "              ", "              ", "              ", "     b        ", "              ", "        G     ",
    "              ", "         b    ", "              ", "              ", "##############", "##############"])
chunk("tower", [
    "                ", "                ", "        G       ", "       ###      ", "                ", "    ===    ===  ",
    "                ", "       ###      ", "                ", "  ===      ===  ", "####        ####", "####        ####"])
chunk("mice", [
    "              ", "              ", "              ", "      G       ", "              ", "   ?    ?     ",
    "              ", "              ", "              ", "    m     m   ", "##############", "##############"])
chunk("spikeslime", [
    "               ", "               ", "               ", "               ", "      cGc      ", "               ",
    "               ", "     =====     ", "               ", "   x       x   ", "###############", "###############"])
chunk("water", [
    "                ", "                ", "                ", "                ", "       G        ", "      c c       ",
    "                ", "                ", "    ==   ==     ", "                ", "###wwwwwwwwww###", "###wwwwwwwwww###"])
chunk("checkpoint", [
    "        ", "        ", "        ", "        ", "        ", "        ",
    "        ", "        ", "        ", "   K    ", "########", "########"])
chunk("flies", [
    "              ", "              ", "              ", "              ", "     f        ", "              ",
    "          f   ", "              ", "   ccc   ccc  ", "              ", "####  ##  ####", "####  ##  ####"])
chunk("gemcave", [
    "                ", "                ", "                ", "                ", "                ", "  BBBBBBBBBBBB  ",
    "  B          B  ", "  B   c G c     ", "                ", "                ", "################", "################"])
chunk("bigjump", [
    "              ", "              ", "              ", "              ", "      G       ", "     c c      ",
    "    c   c     ", "              ", "              ", "  S           ", "####      ####", "####      ####"])
chunk("end", [
    "              ", "              ", "              ", "              ", "              ", "              ",
    "              ", "              ", "              ", "   t   E   r  ", "##############", "##############"])

LEVELS = [
    # world 1 – Green Hills
    ("Green Hills", "grass", ["start", "coins", "gap2", "blocks", "steps", "slimes", "pitplat", "checkpoint", "spring", "coins", "gap2", "gemcave", "end"]),
    ("Green Hills", "grass", ["start", "slimes", "high", "gap2", "spikes", "checkpoint", "bees", "tower", "blocks", "bigjump", "slimes", "end"]),
    # world 2 – Sunny Dunes
    ("Sunny Dunes", "sand", ["start", "mice", "gap2", "spikes", "steps", "water", "checkpoint", "flies", "spring", "blocks", "spikeslime", "end"]),
    ("Sunny Dunes", "sand", ["start", "spikes", "mice", "pitplat", "tower", "checkpoint", "water", "bees", "gemcave", "bigjump", "spikeslime", "gap2", "end"]),
    # world 3 – Frost Peaks
    ("Frost Peaks", "snow", ["start", "slimes", "water", "high", "spikes", "checkpoint", "flies", "steps", "spikeslime", "spring", "bigjump", "end"]),
    ("Frost Peaks", "snow", ["start", "bees", "pitplat", "spikes", "tower", "checkpoint", "mice", "water", "gemcave", "flies", "spikeslime", "bigjump", "end"]),
    # world 4 – Mushroom Woods
    ("Mushroom Woods", "purple", ["start", "spikeslime", "flies", "high", "water", "checkpoint", "tower", "bees", "spikes", "mice", "spring", "bigjump", "end"]),
    ("Mushroom Woods", "purple", ["start", "mice", "bigjump", "spikes", "flies", "checkpoint", "tower", "water", "spikeslime", "gemcave", "bees", "pitplat", "spring", "end"]),
    # world 5 – Stone Keep
    ("Stone Keep", "stone", ["start", "spikeslime", "pitplat", "bees", "high", "spikes", "checkpoint", "water", "tower", "mice", "gemcave", "flies", "bigjump", "spikeslime", "end"]),
    ("Stone Keep", "stone", ["start", "flies", "spikes", "bigjump", "spikeslime", "tower", "checkpoint", "bees", "water", "pitplat", "mice", "gemcave", "spikes", "flies", "bigjump", "spring", "end"]),
]

out = []
for name, theme, seq in LEVELS:
    rows = [""] * 12
    for c in seq:
        for i in range(12):
            rows[i] += C[c][i]
    # keep exactly three gems: the first three G slots, others become coins
    n = 0
    for i in range(12):
        r = list(rows[i])
        for j, ch in enumerate(r):
            pass
        rows[i] = "".join(r)
    flat = []
    for j in range(len(rows[0])):
        for i in range(12):
            if rows[i][j] == "G":
                flat.append((i, j))
    for k, (i, j) in enumerate(flat):
        r = list(rows[i]); r[j] = "g" if k < 3 else "c"; rows[i] = "".join(r)
    gems = min(3, len(flat))
    assert gems == 3, (name, seq, gems)
    assert all(len(r) == len(rows[0]) for r in rows)
    assert sum(r.count("P") for r in rows) == 1 and sum(r.count("E") for r in rows) == 1
    out.append({"name": name, "theme": theme, "map": rows})
    print(name, len(rows[0]), "cols")

js = "/* Built from hand-made chunks by tools/platlevels.py */\nwindow.PLAT_LEVELS = " + json.dumps(out, indent=0) + ";\n"
open("games/platformer/levels.js", "w").write(js)
