/* Marble Run – rotate track pieces to connect the run, then watch the marble roll (Kenney Marble Kit). Portrait. */
import * as THREE from "../../lib/three-bundle.js";
import { GLTFLoader } from "../../lib/three-bundle.js";

const A = window.Arcade, DK = window.DomKit, M = window.MarbleLevels;
const store = A.store("marble");
A.requireOrientation("portrait");

// ---------------------------------------------------------------- three
const canvas = document.getElementById("view");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x2b2350);
const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
scene.add(new THREE.HemisphereLight(0xffffff, 0x5a4a8a, 1.7));
const sun = new THREE.DirectionalLight(0xffffff, 2.2);
sun.position.set(3, 10, 5); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 30 });
scene.add(sun);
let boardW = 4, boardH = 4;
function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false); canvas.style.width = w + "px"; canvas.style.height = h + "px";
  camera.aspect = w / h;
  frameCamera();
}
function frameCamera() {
  // look down at the board from the front, far enough that the whole grid fits the width and height
  const span = Math.max(boardW / camera.aspect, boardH) + 1.6;
  const dist = span / (2 * Math.tan((camera.fov * Math.PI) / 360)) * 1.05;
  camera.position.set(0, dist * 0.86, dist * 0.52 + 0.4);
  camera.lookAt(0, 0, 0.35);
  camera.updateProjectionMatrix();
}
window.addEventListener("resize", resize);

// ---------------------------------------------------------------- assets
const models = {};
async function loadAll() {
  const loader = new GLTFLoader();
  const names = ["straight", "corner", "cross", "end-hole-rounded", "end-rounded", "funnel", "tree", "tree-tall", "banner", "banner-hanging", "support-single-top", "support-single-bottom"];
  const sounds = Object.fromEntries(["rotate", "lock", "roll", "drop", "win", "connect", "music"].map((k) => [k, `assets/${k}.mp3`]));
  let done = 0; const total = names.length + 1;
  await Promise.all([...names.map((n) => new Promise((res) => loader.load(`assets/${n}.glb`, (g) => {
    g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    models[n] = g.scene; DK.progress(++done / total); res();
  }, undefined, () => { DK.progress(++done / total); res(); }))), DK.load(sounds).then(() => DK.progress(++done / total)), DK.loadUiSounds()]);
}
const MODEL = { straight: "straight", corner: "corner", cross: "cross", start: "end-rounded", goal: "end-hole-rounded" };
let SURF = 0.25;   // height of the track surface, measured from the model on load

// ---------------------------------------------------------------- board
const board = new THREE.Group(); scene.add(board);
const deco = new THREE.Group(); scene.add(deco);
let L = null, tiles = [], levelIndex = 0, moves = 0, state = "title";
const marble = new THREE.Mesh(new THREE.SphereGeometry(0.14, 24, 16), new THREE.MeshStandardMaterial({ color: 0x3aa8f0, roughness: 0.15, metalness: 0.3 }));
marble.castShadow = true;
const cellPos = (r, c) => new THREE.Vector3(c - (L.C - 1) / 2, 0, r - (L.R - 1) / 2);

function buildLevel(i) {
  levelIndex = i; moves = 0;
  L = M.generate(i);
  board.clear(); deco.clear(); tiles = [];
  boardW = L.C; boardH = L.R;
  // a tabletop under the grid
  const top = new THREE.Mesh(new THREE.BoxGeometry(L.C + 0.5, 0.3, L.R + 0.5), new THREE.MeshStandardMaterial({ color: 0x4b3c86, roughness: 0.8 }));
  top.position.y = -0.15; top.receiveShadow = true; board.add(top);
  for (let r = 0; r < L.R; r++) for (let c = 0; c < L.C; c++) {
    const g = L.grid[r][c];
    const holder = new THREE.Group();
    holder.position.copy(cellPos(r, c));
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.04, 0.96), new THREE.MeshStandardMaterial({ color: (r + c) % 2 ? 0x5a4a9a : 0x6152a8, roughness: 0.9 }));
    pad.position.y = 0.0; pad.receiveShadow = true; holder.add(pad);
    let piece = null;
    if (g.type !== "empty") {
      piece = models[MODEL[g.type]].clone();
      if (g.locked || g.fixed) piece.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.color.multiplyScalar(g.type === "start" || g.type === "goal" ? 1 : 0.7); } });
      piece.rotation.y = -g.rot * Math.PI / 2;
      holder.add(piece);
      if (g.locked) { const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.12, 10), new THREE.MeshStandardMaterial({ color: 0xffcf4a })); pin.position.set(0.36, 0.5, 0.36); holder.add(pin); }
    } else {
      const t = models[Math.random() < 0.5 ? "tree" : "tree-tall"].clone(); t.scale.setScalar(0.8); holder.add(t);
    }
    board.add(holder);
    tiles.push({ r, c, g, holder, piece, glow: 0 });
  }
  // a funnel above the start, the marble waiting in it
  const [sr, sc] = L.path[0];
  const s = cellPos(sr, sc);
  const fun = models.funnel.clone(); fun.position.set(s.x, 0.9, s.z); fun.rotation.y = -L.grid[sr][sc].rot * Math.PI / 2; fun.scale.setScalar(0.6); deco.add(fun);
  marble.position.set(s.x, 1.25, s.z); scene.add(marble);
  // dress the table
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz], k) => {
    const t = models[k % 2 ? "tree-tall" : "tree"].clone();
    t.position.set(sx * (L.C / 2 + 0.9), -0.3, sz * (L.R / 2 + 0.7)); deco.add(t);
  });
  const ban = models.banner.clone(); ban.position.set(0, -0.3, -(L.R / 2 + 0.6)); ban.scale.setScalar(1.2); deco.add(ban);
  frameCamera();
  refreshGlow(false);
  updateHud();
}

// highlight the part of the track that already connects to the start
let connected = new Set();
function refreshGlow(sound) {
  const tr = M.trace(L);
  const before = connected.size;
  connected = new Set(tr.cells.map(([r, c]) => r + "," + c));
  tiles.forEach((t) => {
    if (!t.piece) return;
    const on = connected.has(t.r + "," + t.c);
    t.piece.traverse((o) => {
      if (!o.isMesh) return;
      if (!o.userData.own) { o.material = o.material.clone(); o.userData.own = true; o.userData.base = o.material.color.clone(); }
      o.material.emissive = new THREE.Color(on ? 0x5a3a00 : 0x000000);
    });
  });
  if (sound && connected.size > before) DK.sfx("connect", { volume: 0.4, rate: 0.9 + connected.size * 0.03 });
  return tr;
}

// ---------------------------------------------------------------- input
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.2);
let tap = null;
canvas.addEventListener("pointerdown", (e) => { tap = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() }; });
canvas.addEventListener("pointercancel", () => { tap = null; });
canvas.addEventListener("pointerup", (e) => {
  const t = tap; tap = null;
  if (!t || t.id !== e.pointerId || Math.hypot(e.clientX - t.x, e.clientY - t.y) > 26 || performance.now() - t.t > 700) return;
  if (state !== "play" || DK.isPaused()) return;
  ndc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const p = new THREE.Vector3();
  if (!ray.ray.intersectPlane(plane, p)) return;
  const c = Math.round(p.x + (L.C - 1) / 2), r = Math.round(p.z + (L.R - 1) / 2);
  if (r < 0 || c < 0 || r >= L.R || c >= L.C) return;
  rotateCell(r, c);
});

const spins = [];
function rotateCell(r, c) {
  const t = tiles.find((q) => q.r === r && q.c === c);
  if (!t || !t.piece) return;
  if (t.g.fixed || t.g.locked) { DK.sfx("lock", { volume: 0.5 }); t.holder.position.y = 0.06; setTimeout(() => { t.holder.position.y = 0; }, 90); return; }
  t.g.rot = (t.g.rot + 1) % 4;
  moves++;
  DK.sfx("rotate", { volume: 0.5, rate: 0.9 + Math.random() * 0.2 });
  A.vibrate(6);
  spins.push({ obj: t.piece, from: t.piece.rotation.y, to: -t.g.rot * Math.PI / 2 - (t.g.rot === 0 ? Math.PI * 2 : 0) * 0, k: 0 });
  // keep angles continuous so the spin always goes the short way clockwise
  const last = spins[spins.length - 1];
  last.to = last.from - Math.PI / 2;
  updateHud();
  const tr = refreshGlow(true);
  if (tr.done) win(tr);
}

// ---------------------------------------------------------------- the marble's run
function buildRunCurve(cells) {
  // a smooth path through the middle of each piece: straight through, quarter arcs at corners
  const pts = [];
  const mid = (r, c) => cellPos(r, c).setY(SURF + 0.14);
  const start = mid(...cells[0]);
  pts.push(start.clone().setY(1.25), start.clone().setY(SURF + 0.3), start);
  for (let i = 1; i < cells.length; i++) {
    const a = mid(...cells[i - 1]), b = mid(...cells[i]);
    const edge = a.clone().lerp(b, 0.5);
    pts.push(edge);
    if (i < cells.length - 1) {
      const n = mid(...cells[i + 1]);
      const straight = Math.abs((b.x - a.x) * (n.z - b.z) - (b.z - a.z) * (n.x - b.x)) < 1e-6;
      if (straight) pts.push(b);
      else { const out = b.clone().lerp(n, 0.5); pts.push(b.clone().lerp(edge.clone().add(out).multiplyScalar(0.5), 0.45)); }
    } else pts.push(b);
  }
  return new THREE.CatmullRomCurve3(pts, false, "centripetal", 0.3);
}

let run = null;
function win(tr) {
  state = "rolling";
  const curve = buildRunCurve(tr.cells);
  run = { curve, t: 0, len: curve.getLength() };
  DK.sfx("roll", { volume: 0.5 });
}
function finishRun() {
  state = "won";
  const goal = L.path[L.path.length - 1];
  const g = cellPos(...goal);
  DK.sfx("drop", { volume: 0.8 });
  A.vibrate([20, 40, 20]);
  let k = 0;
  const sink = () => { k += 0.06; marble.position.y = SURF + 0.14 - k * 0.6; marble.scale.setScalar(Math.max(0.01, 1 - k)); if (k < 1) requestAnimationFrame(sink); };
  marble.position.x = g.x; marble.position.z = g.z;
  sink();
  const stars = moves <= L.optimal + 1 ? 3 : moves <= L.optimal + 6 ? 2 : 1;
  const prog = store.get("levels", {});
  prog[levelIndex] = Math.max(prog[levelIndex] || 0, stars);
  store.set("levels", prog);
  store.set("cleared", Object.keys(prog).length);
  A.trophies.report("marble", { type: "win", stars, moves, optimal: L.optimal, cleared: Object.keys(prog).length, three: Object.values(prog).filter((v) => v >= 3).length, levels: M.COUNT });
  setTimeout(() => {
    DK.sfx("win", { volume: 0.8 });
    const last = levelIndex >= M.COUNT - 1;
    DK.results({
      title: "Marble home!", stars,
      lines: [["Taps", String(moves)], ["Perfect run", `${L.optimal} taps`]],
      buttons: [
        ...(last ? [] : [{ label: "Next run", color: "green", icon: "right", sfx: "ui-confirm", onClick: () => startLevel(levelIndex + 1) }]),
        { label: "Replay", color: "yellow", icon: "return", onClick: () => startLevel(levelIndex) },
        { label: "Levels", color: "blue", icon: "menuGrid", onClick: () => { leave(); showTitle(); } },
      ],
    });
  }, 900);
}

// ---------------------------------------------------------------- HUD & menus
const hud = DK.el("div", "dk-hud");
const chipLevel = DK.el("div", "dk-chip"), chipMoves = DK.el("div", "dk-chip");
const hl = DK.el("div"); hl.style.cssText = "display:flex;gap:8px;flex-wrap:wrap"; hl.append(chipLevel, chipMoves); hud.appendChild(hl);
const bottom = DK.el("div");
bottom.style.cssText = "position:fixed;left:50%;bottom:max(16px,env(safe-area-inset-bottom));transform:translateX(-50%);display:flex;gap:10px;z-index:22";
bottom.append(
  DK.button("Restart", { small: true, color: "blue", icon: "return", onClick: () => startLevel(levelIndex) }),
  DK.button("Levels", { small: true, color: "grey", icon: "menuGrid", onClick: () => { leave(); showTitle(); } }),
);
const tip = DK.el("div", "dk-chip");
tip.style.cssText = "position:fixed;left:50%;top:calc(max(12px,env(safe-area-inset-top)) + 64px);transform:translateX(-50%);z-index:21;font-size:15px;white-space:nowrap;transition:opacity .5s";
function updateHud() {
  chipLevel.innerHTML = `RUN <b>${levelIndex + 1}</b>/${M.COUNT}`;
  chipMoves.innerHTML = `TAPS <b>${moves}</b> · PERFECT ${L ? L.optimal : 0}`;
}

let titleEl = null;
function showTitle() {
  state = "title";
  titleEl = DK.el("div", "dk-title");
  const prog = store.get("levels", {});
  const stars = Object.values(prog).reduce((a, b) => a + b, 0);
  titleEl.innerHTML = `<h1>MARBLE RUN</h1><p>Spin the track · roll the marble home · ★ ${stars}/${M.COUNT * 3}</p>`;
  const grid = DK.el("div");
  grid.style.cssText = "display:grid;grid-template-columns:repeat(5,1fr);gap:8px;max-width:420px;width:92vw;max-height:52vh;overflow:auto;padding:4px";
  for (let i = 0; i < M.COUNT; i++) {
    const open = i === 0 || prog[i - 1] != null;
    const b = DK.button(open ? String(i + 1) : "", { small: true, square: true, color: prog[i] ? "green" : open ? "yellow" : "grey", icon: open ? null : "locked", sfx: "ui-confirm", onClick: () => { if (open) startLevel(i); } });
    b.style.width = "100%"; b.style.height = "54px";
    if (prog[i]) b.title = "★".repeat(prog[i]);
    if (!open) b.disabled = true;
    const wrap = DK.el("div"); wrap.style.cssText = "display:flex;flex-direction:column;align-items:center;gap:2px";
    const st = DK.el("small"); st.style.cssText = "font-size:12px;color:#ffcf4a;min-height:14px"; st.textContent = prog[i] ? "★".repeat(prog[i]) : "";
    wrap.append(b, st); grid.appendChild(wrap);
  }
  const next = Math.min(M.COUNT - 1, Object.keys(prog).length);
  titleEl.append(grid, DK.button(`Play run ${next + 1}`, { color: "green", icon: "right", sfx: "ui-confirm", onClick: () => startLevel(next) }));
  const cl = DK.el("div", "dk-corner l"); cl.appendChild(DK.button("", { square: true, icon: "home", sfx: "ui-back", onClick: () => A.home() }));
  const cr = DK.el("div", "dk-corner r"); cr.append(DK.toggle("sound"), DK.toggle("music"));
  titleEl.append(cl, cr);
  document.body.appendChild(titleEl);
  const cur = grid.children[next];
  if (cur) requestAnimationFrame(() => { grid.scrollTop = Math.max(0, cur.offsetTop - grid.clientHeight / 2); });
  if (!L) buildLevel(Math.min(next, M.COUNT - 1));
}

function startLevel(i) {
  if (titleEl) { titleEl.remove(); titleEl = null; }
  buildLevel(i);
  state = "play";
  marble.scale.setScalar(1);
  DK.layer.append(hud, bottom);
  if (i < 2 || i === 30) { tip.textContent = i === 30 ? "New: crossings! The marble rolls straight over them" : "Tap a piece to spin it · connect the start to the hole"; tip.style.opacity = 1; DK.layer.appendChild(tip); setTimeout(() => { tip.style.opacity = 0; }, 4500); }
  DK.music("music", 0.35);
}
function leave() { hud.remove(); bottom.remove(); tip.remove(); }

DK.pauseControls({ active: () => state === "play", onRestart: () => startLevel(levelIndex) });

// ---------------------------------------------------------------- loop
let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!DK.isPaused()) {
    for (let i = spins.length - 1; i >= 0; i--) {
      const s = spins[i]; s.k = Math.min(1, s.k + dt * 7);
      const e = 1 - Math.pow(1 - s.k, 3);
      s.obj.rotation.y = s.from + (s.to - s.from) * e;
      if (s.k >= 1) spins.splice(i, 1);
    }
    if (state === "rolling" && run) {
      // constant-ish speed in world units, picking up pace as it goes (like rolling downhill)
      run.speed = Math.min(8, (run.speed || 3.2) + dt * 2.2);
      run.t = Math.min(1, run.t + (dt * run.speed) / Math.max(1, run.len));
      const p = run.curve.getPointAt(run.t);
      const prev = marble.position.clone();
      marble.position.copy(p);
      const v = p.clone().sub(prev);
      marble.rotation.x += v.z / 0.14; marble.rotation.z -= v.x / 0.14;
      if (run.t >= 1) { run = null; finishRun(); }
    } else if (state === "play" || state === "title") {
      marble.position.y = 1.25 + Math.sin(now / 400) * 0.04;
    }
  }
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}

window.__marble = { get L() { return L; }, rotateCell, startLevel, get state() { return state; }, M, cam: camera };

(async function main() {
  await document.fonts.load('32px "KFuture"').catch(() => {});
  await loadAll();
  // measure the track surface: drop a ray onto a straight piece
  const probe = models.straight.clone(); probe.updateMatrixWorld(true);
  const hit = new THREE.Raycaster(new THREE.Vector3(0, 5, 0), new THREE.Vector3(0, -1, 0)).intersectObject(probe, true)[0];
  if (hit) SURF = hit.point.y;
  resize();
  DK.loaded();
  showTitle();
  requestAnimationFrame(loop);
})();
