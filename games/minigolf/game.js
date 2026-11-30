/* Putt Putt – 3D mini golf for Kenney Arcade (three.js) */
import * as THREE from "../../lib/three-bundle.js";
import { GLTFLoader } from "../../lib/three-bundle.js";

const A = window.Arcade, DK = window.DomKit;
const store = A.store("minigolf");
A.requireOrientation("landscape");

// ---------------------------------------------------------------- holes
// [x, z, tile, rotation(0-3)]  rotation r turns a tile r*90° (S->E->N->W)
const HOLES = [
  { par: 2, tiles: [[0, 4, "end", 0], [0, 3, "straight", 0], [0, 2, "straight", 0], [0, 1, "straight", 0], [0, 0, "hole-round", 2]] },
  { par: 2, tiles: [[0, 0, "end", 3], [1, 0, "straight", 1], [2, 0, "straight", 1], [3, 0, "corner", 1], [3, 1, "straight", 0], [3, 2, "hole-round", 0]] },
  { par: 3, tiles: [[0, 5, "end", 0], [0, 4, "obstacle-block", 0], [0, 3, "straight", 0], [0, 2, "narrow-block", 0], [0, 1, "straight", 0], [0, 0, "hole-round", 2]] },
  { par: 3, tiles: [[0, 0, "end", 3], [1, 0, "straight", 1], [2, 0, "round-corner-a", 1], [2, 1, "straight", 0], [2, 2, "round-corner-a", 3], [3, 2, "straight", 1], [4, 2, "obstacle-block", 1], [5, 2, "hole-round", 1]] },
  { par: 3, tiles: [[0, 4, "end", 0], [0, 3, "straight", 0], [0, 2, "gap", 0], [0, 1, "straight", 0], [0, 0, "hole-round", 2]] },
  { par: 3, tiles: [[0, 5, "end", 0], [0, 4, "split", 0], [0, 3, "split", 0], [0, 2, "castle", 0], [0, 1, "narrow-round", 0], [0, 0, "hole-round", 2]] },
  { par: 4, tiles: [[0, 3, "end", 0], [0, 2, "straight", 0], [0, 1, "straight", 0], [0, 0, "corner", 2], [1, 0, "straight", 1], [2, 0, "corner", 1], [2, 1, "straight", 0], [2, 2, "obstacle-block", 0], [2, 3, "hole-round", 0]] },
  { par: 3, tiles: [[0, 0, "end", 3], [1, 0, "straight", 1], [2, 0, "obstacle-block", 1], [3, 0, "straight", 1], [4, 0, "narrow-block", 1], [5, 0, "gap", 1], [6, 0, "hole-round", 1]] },
  { par: 4, tiles: [[0, 5, "end", 0], [0, 4, "straight", 0], [0, 3, "round-corner-a", 2], [1, 3, "straight", 1], [2, 3, "gap", 1], [3, 3, "round-corner-a", 0], [3, 2, "straight", 0], [3, 1, "obstacle-block", 0], [3, 0, "hole-round", 2]] },
  // ---- back nine ----
  {par: 3, tiles: [[0, 3, "end", 3], [1, 3, "straight", 1], [2, 3, "obstacle-diamond", 1], [3, 3, "round-corner-a", 0], [3, 2, "straight", 0], [3, 1, "narrow-round", 0], [3, 0, "hole-round", 2]]},
  {par: 4, tiles: [[3, 4, "end", 0], [3, 3, "gap", 0], [3, 2, "corner", 1], [2, 2, "obstacle-block", 1], [1, 2, "straight", 1], [0, 2, "corner", 3], [0, 1, "narrow-block", 0], [0, 0, "hole-round", 2]]},
  {par: 3, tiles: [[0, 7, "end", 0], [0, 6, "narrow-block", 0], [0, 5, "straight", 0], [0, 4, "obstacle-diamond", 0], [0, 3, "straight", 0], [0, 2, "castle", 0], [0, 1, "straight", 0], [0, 0, "hole-square", 2]]},
  {par: 4, tiles: [[0, 0, "end", 3], [1, 0, "obstacle-block", 1], [2, 0, "round-corner-a", 1], [2, 1, "straight", 0], [2, 2, "round-corner-a", 3], [3, 2, "straight", 1], [4, 2, "round-corner-a", 0], [4, 1, "narrow-round", 0], [4, 0, "hole-round", 2]]},
  {par: 5, tiles: [[0, 6, "end", 0], [0, 5, "obstacle-diamond", 0], [0, 4, "corner", 2], [1, 4, "straight", 1], [2, 4, "corner", 0], [2, 3, "straight", 0], [2, 2, "corner", 1], [1, 2, "obstacle-block", 1], [0, 2, "corner", 3], [0, 1, "straight", 0], [0, 0, "hole-round", 2]]},
  {par: 2, tiles: [[0, 0, "end", 3], [1, 0, "straight", 1], [2, 0, "split", 1], [3, 0, "straight", 1], [4, 0, "narrow-round", 1], [5, 0, "hole-square", 1]]},
  {par: 4, tiles: [[2, 3, "end", 0], [2, 2, "straight", 0], [2, 1, "obstacle-diamond", 0], [2, 0, "round-corner-a", 1], [1, 0, "straight", 1], [0, 0, "round-corner-a", 2], [0, 1, "gap", 0], [0, 2, "straight", 0], [0, 3, "hole-round", 0]]},
  {par: 5, tiles: [[0, 2, "end", 3], [1, 2, "narrow-block", 1], [2, 2, "corner", 0], [2, 1, "straight", 0], [2, 0, "corner", 2], [3, 0, "obstacle-diamond", 1], [4, 0, "corner", 1], [4, 1, "straight", 0], [4, 2, "corner", 3], [5, 2, "straight", 1], [6, 2, "hole-round", 1]]},
  {par: 5, tiles: [[0, 4, "end", 0], [0, 3, "straight", 0], [0, 2, "gap", 0], [0, 1, "straight", 0], [0, 0, "round-corner-a", 2], [1, 0, "obstacle-block", 1], [2, 0, "split", 1], [3, 0, "straight", 1], [4, 0, "round-corner-a", 1], [4, 1, "straight", 0], [4, 2, "obstacle-diamond", 0], [4, 3, "straight", 0], [4, 4, "hole-square", 0]]},
];
const COURSES = {
  front: { name: "Front Nine", holes: [0, 1, 2, 3, 4, 5, 6, 7, 8], best: "best" },
  back: { name: "Back Nine", holes: [9, 10, 11, 12, 13, 14, 15, 16, 17], best: "bestBack" },
  full: { name: "Full 18", holes: [...Array(18).keys()], best: "bestFull" },
};
const TILE_TYPES = [...new Set(HOLES.flatMap((h) => h.tiles.map((t) => t[2])))];
const DECOR = ["tree_default", "tree_oak", "tree_pineRoundA", "tree_fat", "plant_bush", "plant_bushLarge", "flower_redA", "flower_yellowA", "flower_purpleA", "rock_smallA", "rock_largeA", "mushroom_red"];
const BALLS = ["ball-red", "ball-blue", "ball-green"];
const N = 40, FLOOR_Y = 0.063, R = 0.032, MAX_SPEED = 3.4;

// ---------------------------------------------------------------- three setup
const canvas = document.getElementById("view");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xbfe6ff);
scene.fog = new THREE.Fog(0xbfe6ff, 12, 30);
const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 80);
scene.add(new THREE.HemisphereLight(0xffffff, 0x88aa66, 1.6));
const sun = new THREE.DirectionalLight(0xffffff, 2.2);
sun.position.set(4, 8, 3);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 0.5, far: 25 });
sun.shadow.bias = -0.0005;
scene.add(sun, sun.target);
const ground = new THREE.Mesh(new THREE.CircleGeometry(40, 48), new THREE.MeshLambertMaterial({ color: 0x86c96b }));
ground.rotation.x = -Math.PI / 2; ground.position.y = -0.005; ground.receiveShadow = true;
scene.add(ground);

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  canvas.style.width = w + "px"; canvas.style.height = h + "px";
  camera.aspect = w / h; camera.updateProjectionMatrix();
  if (game.hole) frameCamera(true);
}
window.addEventListener("resize", resize);

// ---------------------------------------------------------------- loading
const models = {};
let collision = null;
async function loadAll() {
  const loader = new GLTFLoader();
  const files = [...TILE_TYPES.map((t) => [t, `assets/${t}.glb`]), ...BALLS.map((b) => [b, `assets/${b}.glb`]), ["flag", "assets/flag-red.glb"],
    ["windmill", "assets/windmill.glb"], ["flagBlue", "assets/flag-large-blue.glb"], ["flagRed", "assets/flag-large-red.glb"], ["flagGreen", "assets/flag-large-green.glb"],
    ...DECOR.map((d) => [d, `assets/nature/${d}.glb`])];
  const sounds = { putt: "assets/putt.mp3", wall: "assets/wall.mp3", cup: "assets/cup.mp3", pit: "assets/pit.mp3", sink: "assets/sink.mp3", round: "assets/round.mp3", music: "assets/music.mp3" };
  let done = 0; const total = files.length + 2;
  const tick = () => DK.progress(++done / total);
  await Promise.all([
    ...files.map(([k, url]) => new Promise((res) => loader.load(url, (g) => {
      g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      models[k] = g.scene; tick(); res();
    }, undefined, () => { tick(); res(); }))),
    fetch("collision.json").then((r) => r.json()).then((j) => { collision = j; tick(); }),
    DK.load(sounds).then(tick), DK.loadUiSounds(),
  ]);
}

// ---------------------------------------------------------------- game state
const game = { hole: null, course: null, k: 0, index: 0, strokes: 0, scores: [], state: "title", ball: null, vel: new THREE.Vector2(), pos: new THREE.Vector2(), lastRest: new THREE.Vector2() };
let holeGroup = null, flag = null, windmills = [];

function tileAt(ix, iz) { return game.tileMap.get(ix + "," + iz); }

function sample(wx, wz) {
  // returns 0 floor, 1 wall, 2 pit
  const ix = Math.round(wx), iz = Math.round(wz);
  const t = tileAt(ix, iz);
  if (!t) return 1;
  const th = -t.rot * Math.PI / 2;
  const x0 = wx - ix, z0 = wz - iz;
  // undo the tile's rotation (three.js rotation.y)
  const c = Math.cos(th), s = Math.sin(th);
  const lx = x0 * c + z0 * s, lz = -x0 * s + z0 * c;
  const gx = Math.min(N - 1, Math.max(0, Math.floor((lx + 0.5) * N)));
  const gz = Math.min(N - 1, Math.max(0, Math.floor((lz + 0.5) * N)));
  const d = collision[t.type];
  if (d.w[gz][gx] === "1") return 1;
  if (d.p[gz][gx] === "1") return 2;
  return 0;
}

function localToWorld(t, lx, lz) {
  const th = t.rot * Math.PI / 2, c = Math.cos(th), s = Math.sin(th);
  return new THREE.Vector2(t.x + lx * c + lz * s, t.z - lx * s + lz * c);
}

function buildHole(i) {
  if (holeGroup) scene.remove(holeGroup);
  holeGroup = new THREE.Group();
  scene.add(holeGroup);
  windmills = [];
  const h = HOLES[i];
  game.hole = h; game.index = i; game.strokes = 0;
  game.tileMap = new Map();
  let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
  for (const [x, z, type, rot] of h.tiles) {
    const t = { x, z, type, rot };
    game.tileMap.set(x + "," + z, t);
    const m = models[type].clone();
    m.position.set(x, 0, z); m.rotation.y = rot * Math.PI / 2;
    holeGroup.add(m);
    if (collision[type].cup) { const [cx, cz, cr] = collision[type].cup; game.cup = localToWorld(t, cx, cz); game.cupR = cr; }
    if (type === "end") game.tee = localToWorld(t, 0, 0.22);
    minX = Math.min(minX, x); maxX = Math.max(maxX, x); minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
  }
  game.bounds = { minX: minX - 0.5, maxX: maxX + 0.5, minZ: minZ - 0.5, maxZ: maxZ + 0.5 };
  // flag in the cup
  flag = models.flag.clone();
  flag.position.set(game.cup.x, FLOOR_Y - 0.02, game.cup.y);
  holeGroup.add(flag);
  // scenery around (deterministic per hole)
  let seed = i * 9973 + 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const cx = (game.bounds.minX + game.bounds.maxX) / 2, cz = (game.bounds.minZ + game.bounds.maxZ) / 2;
  const spanX = game.bounds.maxX - game.bounds.minX, spanZ = game.bounds.maxZ - game.bounds.minZ;
  for (let k = 0; k < 46; k++) {
    const x = cx + (rnd() - 0.5) * (spanX + 7), z = cz + (rnd() - 0.5) * (spanZ + 7);
    if (x > game.bounds.minX - 0.6 && x < game.bounds.maxX + 0.6 && z > game.bounds.minZ - 0.6 && z < game.bounds.maxZ + 0.6) continue;
    if ([...game.tileMap.values()].some((t) => Math.abs(t.x - x) < 0.9 && Math.abs(t.z - z) < 0.9)) continue;
    const name = DECOR[Math.floor(rnd() * DECOR.length)];
    if (!models[name]) continue;
    const d = models[name].clone();
    const big = name.startsWith("tree");
    d.scale.setScalar(big ? 0.55 + rnd() * 0.3 : 0.6 + rnd() * 0.5);
    d.position.set(x, 0, z); d.rotation.y = rnd() * Math.PI * 2;
    holeGroup.add(d);
  }
  // a windmill and some pennants for character
  const wm = models.windmill.clone();
  wm.position.set(game.bounds.maxX + 2.2, 0.36, game.bounds.minZ - 0.4); wm.rotation.y = -Math.PI / 4; wm.scale.setScalar(0.6);
  holeGroup.add(wm);
  const blades = wm.getObjectByName("blades"); if (blades) windmills.push(blades);
  ["flagBlue", "flagRed", "flagGreen"].forEach((f, k) => {
    const p = models[f].clone(); p.position.set(game.bounds.minX - 0.9 - k * 0.35, 0, game.bounds.maxZ - 0.2 - k * 0.2); p.scale.setScalar(0.8); holeGroup.add(p);
  });
  // ball
  if (!game.ball) {
    const color = store.get("ball", 0);
    game.ball = models[BALLS[color]].clone();
    game.ball.scale.setScalar(1.4);
    scene.add(game.ball);
  }
  placeBall(game.tee);
  sun.target.position.set(cx, 0, cz); sun.position.set(cx + 4, 8, cz + 3);
  frameCamera(true);
  aimMesh.visible = false;
  updateHud();
}

function placeBall(p) {
  game.pos.copy(p); game.vel.set(0, 0); game.lastRest.copy(p);
  game.ball.position.set(p.x, FLOOR_Y + R, p.y);
  game.ball.visible = true; game.ball.scale.setScalar(1.4);
  game.moving = false; game.sinking = false;
}

// ---------------------------------------------------------------- camera
const camState = { pos: new THREE.Vector3(), look: new THREE.Vector3() };
function frameCamera(snap) {
  const b = game.bounds; if (!b) return;
  const spanX = b.maxX - b.minX, spanZ = b.maxZ - b.minZ;
  // look along the short axis so the long axis runs across the (landscape) screen
  const yaw = spanZ > spanX ? Math.PI / 2 : 0;
  const long = Math.max(spanX, spanZ) + 0.8, short = Math.min(spanX, spanZ) + 0.8;
  const pitch = 0.82;
  const vfov = THREE.MathUtils.degToRad(camera.fov);
  const hfov = 2 * Math.atan(Math.tan(vfov / 2) * camera.aspect);
  // fit the long axis across the screen and the (foreshortened) short axis vertically, leaving room for the HUD
  const dist = Math.max(long / 2 / Math.tan(hfov / 2), (short * Math.sin(pitch)) / 1.3 / Math.tan(vfov / 2)) * 1.16 + 0.2;
  const cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;
  const look = new THREE.Vector3(cx, 0, cz);
  // gently lean toward the ball so it never leaves the frame
  if (game.ball) { look.x += (game.pos.x - cx) * 0.25; look.z += (game.pos.y - cz) * 0.25; }
  const off = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(dist);
  const pos = look.clone().add(off);
  if (snap) { camState.pos.copy(pos); camState.look.copy(look); }
  else { camState.pos.lerp(pos, 0.05); camState.look.lerp(look, 0.05); }
  camera.position.copy(camState.pos); camera.lookAt(camState.look);
}

// ---------------------------------------------------------------- aiming
const aimMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false });
const aimMesh = new THREE.Group();
const dots = [];
for (let i = 0; i < 12; i++) { const d = new THREE.Mesh(new THREE.CircleGeometry(0.022, 12), aimMat.clone()); d.rotation.x = -Math.PI / 2; dots.push(d); aimMesh.add(d); }
const arrowHead = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.1, 3), new THREE.MeshBasicMaterial({ color: 0xffcf4a }));
aimMesh.add(arrowHead);
scene.add(aimMesh);
const ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -FLOOR_Y), ndc = new THREE.Vector2();
function groundPoint(cx, cy) {
  ndc.set((cx / window.innerWidth) * 2 - 1, -(cy / window.innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const p = new THREE.Vector3();
  return ray.ray.intersectPlane(plane, p) ? new THREE.Vector2(p.x, p.z) : null;
}
let aim = null;
canvas.addEventListener("pointerdown", (e) => {
  if (game.state !== "play" || game.moving || game.sinking || DK.isPaused()) return;
  aim = { id: e.pointerId, sx: e.clientX, sy: e.clientY, dir: new THREE.Vector2(), power: 0 };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener("pointermove", (e) => {
  if (!aim || e.pointerId !== aim.id) return;
  const a = groundPoint(aim.sx, aim.sy), b = groundPoint(e.clientX, e.clientY);
  if (!a || !b) return;
  const d = a.clone().sub(b);
  const px = Math.hypot(e.clientX - aim.sx, e.clientY - aim.sy);
  aim.power = Math.min(1, px / (Math.min(window.innerWidth, window.innerHeight) * 0.42));
  if (d.length() > 1e-4) aim.dir.copy(d.normalize());
  showAim();
});
const endAim = (e) => {
  if (!aim || e.pointerId !== aim.id) return;
  const a = aim; aim = null; aimMesh.visible = false;
  if (a.power > 0.06 && game.state === "play") shoot(a.dir, a.power);
};
canvas.addEventListener("pointerup", endAim);
canvas.addEventListener("pointercancel", () => { aim = null; aimMesh.visible = false; });

function showAim() {
  if (!aim || aim.power < 0.02) { aimMesh.visible = false; return; }
  aimMesh.visible = true;
  const len = 0.15 + aim.power * 1.1;
  const col = new THREE.Color().setHSL(0.33 - aim.power * 0.33, 0.85, 0.55);
  dots.forEach((d, i) => {
    const t = (i + 1) / dots.length * len;
    d.position.set(game.pos.x + aim.dir.x * t, FLOOR_Y + 0.004, game.pos.y + aim.dir.y * t);
    d.material.color.copy(col); d.material.opacity = 0.95 - i * 0.04;
  });
  arrowHead.position.set(game.pos.x + aim.dir.x * (len + 0.06), FLOOR_Y + 0.02, game.pos.y + aim.dir.y * (len + 0.06));
  arrowHead.rotation.set(Math.PI / 2, 0, 0);
  arrowHead.rotation.z = -Math.atan2(aim.dir.x, aim.dir.y) + Math.PI;
  arrowHead.material.color.copy(col);
  powerBar.style.setProperty("--p", aim.power);
}

function shoot(dir, power) {
  game.vel.copy(dir).multiplyScalar(MAX_SPEED * Math.pow(power, 1.25));
  game.lastRest.copy(game.pos);
  game.moving = true;
  game.strokes++;
  DK.sfx("putt", { volume: 0.4 + power * 0.6, rate: 0.9 + power * 0.2 });
  A.vibrate(10 + power * 20);
  updateHud();
}

// ---------------------------------------------------------------- physics
const SAMPLES = Array.from({ length: 12 }, (_, i) => [Math.cos(i / 12 * Math.PI * 2), Math.sin(i / 12 * Math.PI * 2)]);
function step(dt) {
  const p = game.pos, v = game.vel;
  p.x += v.x * dt; p.y += v.y * dt;
  // walls
  for (let iter = 0; iter < 6; iter++) {
    let nx = 0, nz = 0, hits = 0;
    for (const [sx, sz] of SAMPLES) if (sample(p.x + sx * R, p.y + sz * R) === 1) { nx -= sx; nz -= sz; hits++; }
    if (!hits) break;
    const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
    const vn = v.x * nx + v.y * nz;
    if (vn < 0 && iter === 0) {
      if (-vn > 0.35) DK.sfx("wall", { volume: Math.min(1, -vn / 2.5), rate: 0.9 + Math.random() * 0.2 });
      v.x -= 1.7 * vn * nx; v.y -= 1.7 * vn * nz;
    }
    p.x += nx * 0.006; p.y += nz * 0.006;
  }
  // rolling resistance
  const sp = v.length();
  if (sp > 0) {
    const ns = Math.max(0, sp - (0.55 + sp * 0.55) * dt);
    v.multiplyScalar(ns / sp);
  }
  // cup
  const dx = game.cup.x - p.x, dz = game.cup.y - p.y, dist = Math.hypot(dx, dz);
  if (dist < game.cupR * 1.6) {
    v.x += dx / (dist + 1e-4) * 1.2 * dt; v.y += dz / (dist + 1e-4) * 1.2 * dt; // gentle slope into the cup
    if (dist < game.cupR * 0.85 && v.length() < 2.4) return sink();
  }
  // pits
  if (sample(p.x, p.y) === 2) return fallInPit();
  if (v.length() < 0.035) { v.set(0, 0); rest(); }
}

function rest() {
  game.moving = false;
  game.lastRest.copy(game.pos);
  if (game.strokes >= game.hole.par + 4) { // pick up after too many strokes
    DK.toast("Picked up", `+${game.strokes - game.hole.par + 1} over par`);
    game.strokes++;
    finishHole(true);
  }
}

function fallInPit() {
  game.moving = false; game.state = "busy";
  DK.sfx("pit", { volume: 0.9 });
  const start = performance.now();
  const y0 = game.ball.position.y;
  const anim = () => {
    const t = (performance.now() - start) / 400;
    game.ball.position.y = y0 - t * 0.3; game.ball.scale.setScalar(1.4 * Math.max(0, 1 - t));
    if (t < 1) requestAnimationFrame(anim);
    else { game.strokes++; DK.toast("Out of bounds", "+1 stroke"); placeBall(game.lastRest); game.state = "play"; updateHud(); }
  };
  anim();
}

function sink() {
  game.moving = false; game.sinking = true; game.state = "busy";
  DK.sfx("cup");
  A.vibrate([20, 30, 40]);
  const start = performance.now(), from = game.pos.clone();
  const anim = () => {
    const t = Math.min(1, (performance.now() - start) / 320);
    game.ball.position.set(from.x + (game.cup.x - from.x) * t, FLOOR_Y + R - t * 0.08, from.y + (game.cup.y - from.y) * t);
    flag.position.y = FLOOR_Y - 0.02 + t * 0.25;
    if (t < 1) requestAnimationFrame(anim); else { game.ball.visible = false; finishHole(false); }
  };
  anim();
}

function scoreName(diff, strokes) {
  if (strokes === 1) return "Hole in one!";
  return { "-3": "Albatross!", "-2": "Eagle!", "-1": "Birdie!", "0": "Par", "1": "Bogey", "2": "Double bogey" }[diff] || (diff > 0 ? `+${diff}` : `${diff}`);
}

function finishHole(pickedUp) {
  game.state = "busy";
  const diff = game.strokes - game.hole.par;
  game.scores[game.k] = game.strokes;
  if (!pickedUp) A.trophies.report("minigolf", { type: "hole", strokes: game.strokes, par: game.hole.par });
  if (!pickedUp) {
    DK.sfx("sink", { volume: 0.8 });
    DK.toast(scoreName(diff, game.strokes), `${game.strokes} stroke${game.strokes > 1 ? "s" : ""} · par ${game.hole.par}`, 1900);
  }
  updateHud();
  setTimeout(() => {
    if (game.k + 1 < game.course.holes.length) { game.k++; game.state = "play"; buildHole(game.course.holes[game.k]); DK.toast(`Hole ${game.index + 1}`, `Par ${game.hole.par}`); }
    else endRound();
  }, 2100);
}

function totals() {
  const strokes = game.scores.reduce((a, b) => a + (b || 0), 0);
  const par = (game.course || COURSES.front).holes.slice(0, game.scores.length).reduce((a, i) => a + HOLES[i].par, 0);
  return { strokes, par, diff: strokes - par };
}

function endRound() {
  game.state = "over";
  const { strokes, diff } = totals();
  const c = game.course;
  const newBest = store.best(c.best, strokes, true);
  store.set("rounds", store.get("rounds", 0) + 1);
  A.trophies.report("minigolf", { type: "round", strokes: c.id === "front" ? strokes : 999, diff, course: c.id });
  DK.sfx("round", { volume: 0.8 });
  const stars = diff <= -3 ? 3 : diff <= 0 ? 2 : diff <= 4 ? 1 : 0;
  const best = store.get(c.best, strokes);
  DK.results({
    title: c.name + " Complete",
    stars,
    badge: newBest ? "New best round!" : null,
    lines: [["Strokes", strokes], ["Par", c.holes.reduce((a, i) => a + HOLES[i].par, 0)], ["Score", diff === 0 ? "Even" : diff > 0 ? `+${diff}` : `${diff}`], ["Best round", best]],
    buttons: [
      { label: "Play again", color: "green", icon: "return", sfx: "ui-confirm", onClick: () => startRound(c.id) },
      { label: "Courses", color: "blue", icon: "menuGrid", onClick: () => { DK.layer.querySelectorAll(".dk-hud").forEach((e) => e.remove()); powerBar.remove(); hint.remove(); showTitle(); } },
    ],
  });
}

// ---------------------------------------------------------------- HUD
const hud = DK.el("div", "dk-hud");
const chipHole = DK.el("div", "dk-chip"), chipStrokes = DK.el("div", "dk-chip"), chipTotal = DK.el("div", "dk-chip");
const left = DK.el("div"); left.style.cssText = "display:flex;gap:10px;flex-wrap:wrap";
left.append(chipHole, chipStrokes, chipTotal);
hud.appendChild(left);
const powerBar = DK.el("div");
powerBar.style.cssText = "position:fixed;left:50%;bottom:max(18px,env(safe-area-inset-bottom));transform:translateX(-50%);width:min(50vw,320px);height:14px;border-radius:10px;background:rgba(11,13,28,.45);overflow:hidden;z-index:21;opacity:0;transition:opacity .2s";
powerBar.innerHTML = '<i style="display:block;height:100%;width:calc(var(--p,0)*100%);background:linear-gradient(90deg,#4cc26a,#ffcf4a,#e5534b);border-radius:10px"></i>';
const hint = DK.el("div", "dk-chip");
hint.style.cssText = "position:fixed;left:50%;bottom:max(40px,env(safe-area-inset-bottom));transform:translateX(-50%);z-index:21;font-size:16px;white-space:nowrap;transition:opacity .4s";
hint.textContent = "Drag back from anywhere, then release to putt";
function updateHud() {
  if (!game.hole) return;
  const c = game.course || Object.assign({ id: "front" }, COURSES.front);
  chipHole.innerHTML = `HOLE <b>${game.index + 1}</b>${c.id === "back" ? "" : "/" + c.holes.length} · PAR ${game.hole.par}`;
  chipStrokes.innerHTML = `STROKES <b>${game.strokes}</b>`;
  const t = totals();
  chipTotal.innerHTML = `TOTAL <b>${t.diff === 0 ? "E" : t.diff > 0 ? "+" + t.diff : t.diff}</b>`;
}

// ---------------------------------------------------------------- title & flow
let titleEl = null;
function showTitle() {
  game.state = "title";
  titleEl = DK.el("div", "dk-title");
  titleEl.innerHTML = `<h1>PUTT PUTT</h1><p>Eighteen holes of mini golf</p>`;
  const balls = DK.el("div"); balls.style.cssText = "display:flex;gap:10px;margin:6px 0";
  ["Red", "Blue", "Green"].forEach((n, i) => {
    const b = DK.button(n + " ball", { color: store.get("ball", 0) === i ? "yellow" : "grey", sfx: "ui-select", onClick: () => {
      store.set("ball", i); scene.remove(game.ball); game.ball = null; buildHole(0); [...balls.children].forEach((c, k) => c.className = "dk-btn " + (k === i ? "yellow" : "grey"));
    } });
    b.style.fontSize = "15px";
    balls.appendChild(b);
  });
  titleEl.appendChild(balls);
  const courses = DK.el("div"); courses.style.cssText = "display:flex;gap:10px;flex-wrap:wrap;justify-content:center";
  Object.entries(COURSES).forEach(([id, c], k) => {
    const best = store.get(c.best, null);
    const par = c.holes.reduce((a, i) => a + HOLES[i].par, 0);
    const b = DK.button(c.name, { color: ["green", "blue", "yellow"][k], sfx: "ui-confirm", onClick: () => startRound(id) });
    b.style.flexDirection = "column"; b.style.lineHeight = "1.1";
    const sub = DK.el("small"); sub.style.cssText = "display:block;font-size:12px;opacity:.85;margin-top:3px;letter-spacing:.5px";
    sub.textContent = best ? `Par ${par} · Best ${best}` : `Par ${par}`;
    b.appendChild(sub);
    courses.appendChild(b);
  });
  titleEl.appendChild(courses);
  const howto = DK.el("p"); howto.textContent = "Drag back to aim · release to putt"; howto.style.fontSize = "15px"; titleEl.appendChild(howto);
  const cl = DK.el("div", "dk-corner l"); cl.appendChild(DK.button("", { square: true, icon: "home", sfx: "ui-back", onClick: () => A.home() }));
  const cr = DK.el("div", "dk-corner r"); cr.append(DK.toggle("sound"), DK.toggle("music"));
  titleEl.append(cl, cr);
  document.body.appendChild(titleEl);
}

function startRound(courseId) {
  if (titleEl) { titleEl.remove(); titleEl = null; }
  courseId = courseId || (game.course && game.course.id) || "front";
  game.course = Object.assign({ id: courseId }, COURSES[courseId]);
  game.scores = []; game.k = 0;
  game.state = "play";
  DK.layer.append(hud, powerBar, hint);
  buildHole(game.course.holes[0]);
  DK.toast(`Hole ${game.index + 1}`, "Par " + game.hole.par);
  setTimeout(() => { hint.style.opacity = 0; }, 6000);
}

window.__golf = { game, shoot, THREE, step, buildHole, sample };
DK.pauseControls({
  active: () => game.state === "play" || game.state === "busy",
  onRestart: () => startRound(),
});

// ---------------------------------------------------------------- loop
let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!DK.isPaused()) {
    if (game.moving && game.state === "play") { const sub = 8; for (let i = 0; i < sub && game.moving; i++) step(dt / sub); }
    if (game.ball && game.ball.visible && !game.sinking && game.state !== "busy") {
      game.ball.position.set(game.pos.x, FLOOR_Y + R, game.pos.y);
      const sp = game.vel.length();
      if (sp > 0) { game.ball.rotation.x += game.vel.y * dt / R; game.ball.rotation.z -= game.vel.x * dt / R; }
    }
    windmills.forEach((b) => { b.rotation.z += dt * 1.2; });
    frameCamera(false);
    powerBar.style.opacity = aim && aim.power > 0.02 ? 1 : 0;
  }
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}

(async function main() {
  await document.fonts.load('32px "KFuture"').catch(() => {});
  await loadAll();
  resize();
  buildHole(0);
  DK.loaded();
  DK.music("music", 0.3);
  showTitle();
  requestAnimationFrame(loop);
})();
