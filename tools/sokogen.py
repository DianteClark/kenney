"""Generate solvable Sokoban levels by reverse play, verify with a push-optimal BFS solver.
Output: JSON list of {map:[rows], pushes, moves, boxes} sorted by difficulty.
Legend: # wall, ' ' floor, '.' goal, '$' box, '*' box on goal, '@' player, '+' player on goal, '-' outside
"""
import random, json, sys
from collections import deque

DIRS = [(0, -1), (1, 0), (0, 1), (-1, 0)]


def make_room(w, h, rng):
    g = [["#"] * w for _ in range(h)]
    for _ in range(rng.randint(3, 6)):
        rw, rh = rng.randint(2, max(2, w - 3)), rng.randint(2, max(2, h - 3))
        x0, y0 = rng.randint(1, w - 1 - rw), rng.randint(1, h - 1 - rh)
        for y in range(y0, y0 + rh):
            for x in range(x0, x0 + rw):
                g[y][x] = " "
    # random single pillars
    for _ in range(rng.randint(0, 3)):
        x, y = rng.randint(2, w - 3), rng.randint(2, h - 3)
        g[y][x] = "#"
    floor = [(x, y) for y in range(h) for x in range(w) if g[y][x] == " "]
    if len(floor) < 10:
        return None
    # keep the largest connected region
    seen, best = set(), []
    for c in floor:
        if c in seen:
            continue
        comp, q = [], deque([c]); seen.add(c)
        while q:
            x, y = q.popleft(); comp.append((x, y))
            for dx, dy in DIRS:
                n = (x + dx, y + dy)
                if 0 <= n[0] < w and 0 <= n[1] < h and g[n[1]][n[0]] == " " and n not in seen:
                    seen.add(n); q.append(n)
        if len(comp) > len(best):
            best = comp
    bs = set(best)
    for (x, y) in floor:
        if (x, y) not in bs:
            g[y][x] = "#"
    return g, best


def reachable(floor, boxes, start):
    seen = {start}; q = deque([start])
    while q:
        x, y = q.popleft()
        for dx, dy in DIRS:
            n = (x + dx, y + dy)
            if n in floor and n not in boxes and n not in seen:
                seen.add(n); q.append(n)
    return seen


def dead_squares(floor, goals):
    """Squares from which a box can never reach a goal (via reverse pulls from goals)."""
    alive = set(goals); q = deque(goals)
    while q:
        x, y = q.popleft()
        for dx, dy in DIRS:
            b = (x + dx, y + dy); p = (x + 2 * dx, y + 2 * dy)
            if b in floor and p in floor and b not in alive:
                alive.add(b); q.append(b)
    return floor - alive


def solve(floor, goals, boxes, player, limit=60000):
    goals = frozenset(goals)
    dead = dead_squares(floor, goals)
    start_boxes = frozenset(boxes)

    def norm(bx, p):
        r = reachable(floor, bx, p)
        return min(r), r

    p0, r0 = norm(start_boxes, player)
    start = (start_boxes, p0)
    parent = {start: None}
    q = deque([(start_boxes, r0, 0)])
    expanded = 0
    while q:
        bx, reach, depth = q.popleft()
        expanded += 1
        if expanded > limit:
            return None
        if bx == goals:
            return depth, expanded
        for b in bx:
            for dx, dy in DIRS:
                stand = (b[0] - dx, b[1] - dy); to = (b[0] + dx, b[1] + dy)
                if stand in reach and to in floor and to not in bx and to not in dead:
                    nb = (bx - {b}) | {to}
                    nb = frozenset(nb)
                    np_, nr = norm(nb, b)
                    key = (nb, np_)
                    if key not in parent:
                        parent[key] = 1
                        q.append((nb, nr, depth + 1))
    return None


def generate(rng, w, h, nbox):
    r = make_room(w, h, rng)
    if not r:
        return None
    g, floor_list = r
    floor = set(floor_list)
    # goals away from walls-corners preferable
    cand = [c for c in floor_list if sum((c[0] + dx, c[1] + dy) in floor for dx, dy in DIRS) >= 2]
    if len(cand) < nbox + 3:
        return None
    goals = rng.sample(cand, nbox)
    boxes = set(goals)
    free = [c for c in floor_list if c not in boxes]
    player = rng.choice(free)
    # reverse play: random walk with pulls
    for _ in range(rng.randint(250, 900)):
        dx, dy = rng.choice(DIRS)
        n = (player[0] + dx, player[1] + dy)
        if n not in floor or n in boxes:
            continue
        behind = (player[0] - dx, player[1] - dy)
        if behind in boxes and rng.random() < 0.75:
            boxes.discard(behind); boxes.add(player)
        player = n
    if any(b in goals for b in boxes) and rng.random() < 0.85:
        return None
    sol = solve(floor, goals, boxes, player)
    if not sol:
        return None
    pushes, expanded = sol
    if pushes < nbox * 2:
        return None
    rows = []
    for y in range(h):
        row = ""
        for x in range(w):
            c = (x, y)
            if c not in floor:
                row += "#"
            elif c == player:
                row += "+" if c in goals else "@"
            elif c in boxes:
                row += "*" if c in goals else "$"
            elif c in goals:
                row += "."
            else:
                row += " "
        rows.append(row)
    # trim fully-wall outer rows/cols beyond one border
    def trim(rows):
        while len(rows) > 2 and all(ch == "#" for ch in rows[1]) and all(ch == "#" for ch in rows[0]):
            rows = rows[1:]
        while len(rows) > 2 and all(ch == "#" for ch in rows[-2]) and all(ch == "#" for ch in rows[-1]):
            rows = rows[:-1]
        return rows
    rows = trim(rows)
    cols = list(map("".join, zip(*rows)))
    cols = trim(cols)
    rows = list(map("".join, zip(*cols)))
    return {"map": rows, "pushes": pushes, "boxes": nbox, "expanded": expanded}


if __name__ == "__main__":
    seed = int(sys.argv[1]) if len(sys.argv) > 1 else 1
    rng = random.Random(seed)
    out = []
    specs = [(7, 7, 2), (8, 7, 2), (8, 8, 3), (9, 8, 3), (9, 9, 3), (9, 9, 4), (10, 9, 4), (10, 10, 4), (10, 11, 5)]
    tries = 0
    path = sys.argv[2] if len(sys.argv) > 2 else "/tmp/soko.json"
    while len(out) < 150 and tries < 60000:
        tries += 1
        w, h, n = rng.choice(specs)
        r = generate(rng, w, h, n)
        if r:
            out.append(r)
            json.dump(out, open(path, "w"))
    print(len(out), tries)
