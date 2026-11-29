"""Bake 2D collision maps for Minigolf Kit tiles (walls, pits, cup) -> JSON."""
import json, struct, sys, numpy as np

SRC = "/home/claude/assets/3D assets/Minigolf Kit/Models/GLB format/"
N = 40  # grid resolution per tile


def load(f):
    b = open(SRC + f, "rb").read()
    ln = struct.unpack("<I", b[12:16])[0]; j = json.loads(b[20:20 + ln])
    off = 20 + ln; bl = struct.unpack("<I", b[off:off + 4])[0]; bin_ = b[off + 8:off + 8 + bl]

    def acc(i):
        a = j["accessors"][i]; bv = j["bufferViews"][a["bufferView"]]
        o = bv.get("byteOffset", 0) + a.get("byteOffset", 0)
        n = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}[a["type"]]
        dt = {5126: np.float32, 5123: np.uint16, 5125: np.uint32, 5121: np.uint8}[a["componentType"]]
        arr = np.frombuffer(bin_, dtype=dt, count=a["count"] * n, offset=o)
        return arr.reshape(-1, n) if n > 1 else arr
    tris = []
    for node in j["nodes"]:
        if "mesh" not in node:
            continue
        t = np.array(node.get("translation", [0, 0, 0]))
        for p in j["meshes"][node["mesh"]]["primitives"]:
            P = acc(p["attributes"]["POSITION"]) + t
            I = acc(p["indices"])
            tris.append(P[I.reshape(-1, 3)])
    return np.concatenate(tris)


def raster(tris, pick):
    g = np.zeros((N, N), dtype=bool)
    cs = (np.arange(N) + 0.5) / N - 0.5
    X, Z = np.meshgrid(cs, cs)
    for t in tris:
        if not pick(t[:, 1]):
            continue
        (x0, _, z0), (x1, _, z1), (x2, _, z2) = t
        d = (z1 - z2) * (x0 - x2) + (x2 - x1) * (z0 - z2)
        if abs(d) < 1e-9:
            # degenerate in XZ (a vertical face): draw it as a thick line
            for s in np.linspace(0, 1, 30):
                for a, b in ((t[0], t[1]), (t[1], t[2]), (t[0], t[2])):
                    px, pz = a[0] + (b[0] - a[0]) * s, a[2] + (b[2] - a[2]) * s
                    ix, iz = int((px + 0.5) * N), int((pz + 0.5) * N)
                    for ox in (-1, 0, 1):
                        for oz in (-1, 0, 1):
                            if 0 <= ix + ox < N and 0 <= iz + oz < N and (ox == 0 or oz == 0):
                                g[iz + oz, ix + ox] = True
            continue
        a = ((z1 - z2) * (X - x2) + (x2 - x1) * (Z - z2)) / d
        b = ((z2 - z0) * (X - x2) + (x0 - x2) * (Z - z2)) / d
        c = 1 - a - b
        g |= (a >= -0.02) & (b >= -0.02) & (c >= -0.02)
    return g


TILES = ["straight", "end", "corner", "round-corner-a", "hole-round", "hole-square", "obstacle-block", "obstacle-diamond",
         "narrow-block", "narrow-round", "gap", "split", "castle", "open", "side", "inner-corner", "bump"]
out = {}
for name in TILES:
    T = load(name + ".glb")
    walls = raster(T, lambda y: y.max() >= 0.12 and y.max() <= 0.16)
    floor = raster(T, lambda y: abs(y.max() - y.min()) < 1e-3 and 0.05 < y.max() < 0.08)
    cup = raster(T, lambda y: abs(y.max() - y.min()) < 1e-3 and 0.02 < y.max() < 0.045)
    pit = ~floor & ~walls & ~cup
    entry = {"w": ["".join("1" if v else "0" for v in row) for row in walls],
             "p": ["".join("1" if v else "0" for v in row) for row in pit]}
    if cup.any():
        zs, xs = np.nonzero(cup)
        entry["cup"] = [round(float((xs.mean() + 0.5) / N - 0.5), 3), round(float((zs.mean() + 0.5) / N - 0.5), 3),
                        round(float(np.sqrt(cup.sum() / np.pi) / N), 3)]
    out[name] = entry
    print(name, "walls", int(walls.sum()), "pit", int(pit.sum()), "cup", entry.get("cup"))
json.dump(out, open(sys.argv[1], "w"), separators=(",", ":"))
