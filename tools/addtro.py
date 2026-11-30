"""usage: addtro.py GAMEID < lines   (appends trophy rule lines to that game's list in shared/trophies.js)"""
import sys, re
gid = sys.argv[1]
lines = [l.rstrip() for l in sys.stdin.read().strip().splitlines()]
p = "/home/claude/kenney/shared/trophies.js"
s = open(p).read()
m = re.search(r'^    "?' + re.escape(gid) + r'"?: \[\n', s, re.M)
assert m, gid
end = s.index("\n    ],", m.end())
ins = "".join("\n      " + l.strip() for l in lines)
s = s[:end] + ins + s[end:]
open(p, "w").write(s)
print("added", len(lines), "to", gid)
