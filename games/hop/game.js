/* Road Hop – hop across roads and rivers as far as you can (Kenney Car Kit, Nature Kit, Cube Pets). Portrait. */
import * as THREE from "../../lib/three-bundle.js";
import { GLTFLoader } from "../../lib/three-bundle.js";

const A = window.Arcade, DK = window.DomKit;
const store = A.store("hop");
A.requireOrientation("portrait");
const HALF = 4;                 // playable columns: -4..4
const VIEW = 8;                 // decorative columns either side
const CARS = ["sedan", "taxi", "police", "van", "suv", "hatchback-sports", "delivery", "truck"];

// ---------------------------------------------------------------- three
const canvas = document.getElementById("view");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9fd8ff);
const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 80);
scene.add(new THREE.HemisphereLight(0xffffff, 0x88aa77, 1.6));
const sun = new THREE.DirectionalLight(0xffffff, 2.2);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 40 });
scene.add(sun, sun.target);
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false); canvas.style.width = w + "px"; canvas.style.height = h + "px";
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
addEventListener("resize", resize);

// ---------------------------------------------------------------- assets
const models = {};
async function loadAll() {
  const loader = new GLTFLoader();
  const list = [...CARS.map((c) => [c, `assets/${c}.glb`]), ["chick", "assets/pet/animal-chick.glb"],
    ...["tree_default", "tree_fat", "tree_oak", "rock_largeA", "lily_large", "grass_large"].map((n) => [n, `assets/${n}.glb`])];
  const sounds = Object.fromEntries(["hop", "squash", "splash", "coin", "gameover", "music"].map((k) => [k, `assets/${k}.mp3`]));
  let done = 0; const total = list.length + 1;
  await Promise.all([...list.map(([k, url]) => new Promise((res) => loader.load(url, (g) => {
    g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    models[k] = g.scene; DK.progress(++done / total); res();
  }, undefined, () => { DK.progress(++done / total); res(); }))), DK.load(sounds).then(() => DK.progress(++done / total)), DK.loadUiSounds()]);
}
// clone a model scaled so its longest flat side is `len` units and it sits on y=0
function fit(name, len, axis) {
  const m = models[name].clone();
  const box = new THREE.Box3().setFromObject(m), size = box.getSize(new THREE.Vector3());
  const s = len / (axis === "y" ? size.y : Math.max(size.x, size.z));
  m.scale.setScalar(s);
  const b2 = new THREE.Box3().setFromObject(m), c = b2.getCenter(new THREE.Vector3());
  m.position.set(-c.x, -b2.min.y, -c.z);
  const g = new THREE.Group(); g.add(m); g.userData.size = b2.getSize(new THREE.Vector3());
  return g;
}

// floating logs: a bark cylinder with pale cut ends
const barkMat = new THREE.MeshLambertMaterial({ color: 0x8a5a32 }), cutMat = new THREE.MeshLambertMaterial({ color: 0xe8c48c });
function makeLog(len) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, len - 0.08, 12), barkMat); body.rotation.z = Math.PI / 2; body.castShadow = true; g.add(body);
  for (const sx of [-1, 1]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.08, 12), cutMat); c.rotation.z = Math.PI / 2; c.position.x = sx * (len / 2 - 0.04); g.add(c); }
  return g;
}

// ---------------------------------------------------------------- world rows
const world = new THREE.Group(); scene.add(world);
const box = (w, h, d, color) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color })); m.receiveShadow = true; return m; };
const rows = new Map();          // z index -> row
let rng = Math.random;
function rowType(z) {
  if (z <= 2) return "grass";
  const prev = rows.get(z - 1);
  const r = rng(), d = Math.min(1, z / 120);
  if (prev && prev.type === "river" && prev.run >= 1 + Math.floor(d * 3)) return "grass";
  if (prev && prev.type === "road" && prev.run >= 1 + Math.floor(d * 4)) return rng() < 0.6 ? "grass" : "river";
  if (prev && prev.type !== "grass" && r < 0.55) return prev.type;
  return r < 0.42 + d * 0.1 ? "road" : r < 0.62 + d * 0.08 ? "river" : "grass";
}
function makeRow(z) {
  const type = rowType(z), prev = rows.get(z - 1);
  const row = { z, type, run: prev && prev.type === type ? prev.run + 1 : 0, g: new THREE.Group(), movers: [], blocked: new Set() };
  row.g.position.z = -z;
  const W = (HALF + VIEW) * 2 + 1;
  if (type === "grass") {
    const base = box(W, 0.3, 1, z % 2 ? 0x8fd16f : 0x84c765); base.position.y = -0.15; row.g.add(base);
    const n = z <= 2 ? 0 : Math.floor(rng() * 4);
    for (let i = 0; i < n; i++) { const x = Math.floor(rng() * (HALF * 2 + 1)) - HALF; if (z < 4 && x === 0) continue; row.blocked.add(x); }
    for (let x = -HALF - VIEW; x <= HALF + VIEW; x++) {
      if (Math.abs(x) > HALF && rng() < 0.55) row.blocked.add(x);       // the edges are wooded
      if (!row.blocked.has(x)) { if (rng() < 0.1) { const f = fit("grass_large", 0.4); f.position.set(x + (rng() - 0.5) * 0.5, 0, (rng() - 0.5) * 0.4); row.g.add(f); } continue; }
      const kind = rng() < 0.75 ? ["tree_default", "tree_fat", "tree_oak"][Math.floor(rng() * 3)] : "rock_largeA";
      const t = fit(kind, kind === "rock_largeA" ? 0.75 : 1.1 + rng() * 0.5, kind === "rock_largeA" ? null : "y"); t.position.set(x, 0, 0); t.rotation.y = rng() * 6; row.g.add(t);
    }
  } else if (type === "road") {
    const base = box(W, 0.3, 1, 0x4a4f5e); base.position.y = -0.16; row.g.add(base);
    if (prev && prev.type === "road") for (let x = -HALF - VIEW; x <= HALF + VIEW; x += 1) { const d = box(0.5, 0.02, 0.06, 0xffffff); d.position.set(x, 0.0, 0.5); row.g.add(d); }
    const dir = rng() < 0.5 ? 1 : -1, speed = (1.6 + rng() * 1.6 + Math.min(2.5, z / 60)) * dir;
    const truck = rng() < 0.25, len = truck ? 2.2 : 1.4, gap = 4 + rng() * 4;
    for (let x = -HALF - VIEW; x < HALF + VIEW; x += len + gap + rng() * 3) {
      const name = truck ? "truck" : CARS[Math.floor(rng() * (CARS.length - 1))];
      const car = fit(name, len); car.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2; car.position.set(x, 0, 0);
      row.g.add(car); row.movers.push({ obj: car, len, kind: "car" });
    }
    row.speed = speed;
  } else {
    const base = box(W, 0.3, 1, 0x3fa3dc); base.position.y = -0.32; row.g.add(base);
    const dir = prev && prev.type === "river" && prev.speed ? -Math.sign(prev.speed) : rng() < 0.5 ? 1 : -1;
    const speed = (0.9 + rng() * 1.2 + Math.min(1.5, z / 80)) * dir;
    const lily = rng() < 0.25 && Math.abs(speed) < 1.4;
    if (lily) { // still lily pads instead of logs
      for (let x = -HALF; x <= HALF; x++) if (rng() < 0.45 || x === 0) { const l = fit("lily_large", 0.85); l.position.set(x, -0.12, 0); row.g.add(l); row.movers.push({ obj: l, len: 0.9, kind: "pad", fixed: true }); }
      row.speed = 0;
    } else {
      for (let x = -HALF - VIEW; x < HALF + VIEW; x += 0) {
        const len = 2 + Math.floor(rng() * 3);
        const log = makeLog(len); log.position.set(x + len / 2, -0.05, 0);
        row.g.add(log); row.movers.push({ obj: log, len, kind: "log" });
        x += len + 1.5 + rng() * 2.5;
      }
      row.speed = speed;
    }
  }
  // a coin now and then
  if (type !== "river" && z > 3 && rng() < 0.12) {
    const x = Math.floor(rng() * (HALF * 2 + 1)) - HALF;
    if (!row.blocked.has(x)) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.06, 20), new THREE.MeshStandardMaterial({ color: 0xffcf4a, metalness: 0.5, roughness: 0.3 })); c.rotation.x = Math.PI / 2; c.position.set(x, 0.45, 0); c.castShadow = true; row.g.add(c); row.coin = { x, obj: c }; }
  }
  world.add(row.g); rows.set(z, row);
  return row;
}
function ensureRows(upto) { for (let z = Math.max(-6, minRow); z <= upto; z++) if (!rows.has(z)) makeRow(z); }
let minRow = -6;
function dropRows(below) { for (const [z, r] of rows) if (z < below) { world.remove(r.g); rows.delete(z); } minRow = below; }

// ---------------------------------------------------------------- player
const P = { x: 0, z: 0, obj: null, hopT: 0, from: null, to: null, alive: true, queue: [], ride: null, facing: 0 };
let state = "title", score = 0, coins = 0, camZ = 0;
function resetWorld() {
  [...rows.keys()].forEach((z) => { world.remove(rows.get(z).g); rows.delete(z); });
  rng = Math.random; minRow = -6;
  ensureRows(22);
  if (P.obj) scene.remove(P.obj);
  P.obj = fit("chick", 0.75, "y"); scene.add(P.obj);
  Object.assign(P, { x: 0, z: 0, hopT: 0, from: null, alive: true, queue: [], ride: null, facing: 0 });
  P.obj.position.set(0, 0, 0); P.obj.rotation.set(0, Math.PI, 0); P.obj.scale.set(1, 1, 1);
  score = 0; coins = 0; camZ = 0;
}
const DIRS = { up: [0, 1, Math.PI], down: [0, -1, 0], left: [-1, 0, -Math.PI / 2], right: [1, 0, Math.PI / 2] };
function hop(d) {
  if (!P.alive || state !== "play") return;
  if (P.hopT > 0) { if (P.queue.length < 1) P.queue.push(d); return; }
  const [dx, dz, face] = DIRS[d];
  const nx = Math.round(P.x) + dx, nz = P.z + dz;
  P.obj.rotation.y = face;
  if (Math.abs(nx) > HALF || nz < minRow + 1) return;
  const row = rows.get(nz); if (row && row.blocked.has(nx)) { DK.sfx("ui-tap", { volume: 0.3 }); return; }
  P.from = { x: P.x, z: P.z }; P.to = { x: nx, z: nz }; P.hopT = 0.0001; P.ride = null;
  DK.sfx("hop", { volume: 0.5, rate: 0.95 + Math.random() * 0.1 });
}
function landed() {
  P.x = P.to.x; P.z = P.to.z; P.hopT = 0;
  const row = rows.get(P.z);
  if (P.z > score) { score = P.z; hudScore(); if (score % 25 === 0) A.trophies.report("hop", { type: "progress", score }); }
  ensureRows(P.z + 22); dropRows(P.z - 8);
  if (row && row.coin && row.coin.x === Math.round(P.x)) { coins++; row.g.remove(row.coin.obj); row.coin = null; DK.sfx("coin", { volume: 0.6 }); hudScore(); store.set("coins", store.get("coins", 0) + 1); }
  if (row && row.type === "river") {
    const m = row.movers.find((q) => Math.abs(q.obj.position.x - P.x) < q.len / 2 + 0.05);
    if (!m) return die("splash");
    P.ride = m; P.rideOff = P.x - m.obj.position.x;
  }
  if (P.queue.length) hop(P.queue.shift());
}
function die(how) {
  if (!P.alive) return;
  P.alive = false; state = "over";
  if (how === "squash") { P.obj.scale.set(1.3, 0.15, 1.3); DK.sfx("squash", { volume: 0.9 }); A.vibrate([50, 30, 80]); }
  else if (how === "splash") { DK.sfx("splash", { volume: 0.9 }); A.vibrate(60); sinking = 1; }
  else { DK.sfx("squash", { volume: 0.6 }); }
  const newBest = score > 0 && store.best("best", score);
  A.trophies.report("hop", { type: "over", score, coins, how });
  setTimeout(() => { DK.sfx("gameover", { volume: 0.7 }); DK.results({
    title: how === "splash" ? "Splash!" : how === "squash" ? "Squashed!" : "Too slow!",
    badge: newBest ? "New best!" : null,
    lines: [["Distance", String(score)], ["Coins", String(coins)], ["Best", String(store.get("best", 0))]],
    buttons: [
      { label: "Hop again", color: "green", icon: "return", sfx: "ui-confirm", onClick: () => startRun() },
      { label: "Arcade", color: "blue", icon: "home", onClick: () => A.home() },
    ] }); }, 900);
}
let sinking = 0;

// ---------------------------------------------------------------- HUD + input
const hud = DK.el("div", "dk-hud");
const chip = DK.el("div", "dk-chip"); chip.style.cssText = "font-size:30px;padding:8px 16px";
const chipC = DK.el("div", "dk-chip");
const left = DK.el("div"); left.style.cssText = "display:flex;flex-direction:column;gap:8px;align-items:flex-start"; left.append(chip, chipC); hud.appendChild(left);
function hudScore() { chip.innerHTML = `<b>${score}</b>`; chipC.innerHTML = `COINS <b>${coins}</b> · BEST ${store.get("best", 0)}`; }
let sw = null;
canvas.addEventListener("pointerdown", (e) => { sw = { x: e.clientX, y: e.clientY }; });
canvas.addEventListener("pointerup", (e) => {
  if (!sw || state !== "play" || DK.isPaused() || A.howtoOpen) { sw = null; return; }
  const dx = e.clientX - sw.x, dy = e.clientY - sw.y; sw = null;
  if (Math.hypot(dx, dy) < 25) return hop("up");
  hop(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up"));
});
addEventListener("keydown", (e) => { const k = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right", w: "up", s: "down", a: "left", d: "right", " ": "up" }[e.key]; if (k) { e.preventDefault(); hop(k); } });
DK.pauseControls({ active: () => state === "play", onRestart: () => startRun() });

let titleEl = null;
function showTitle() {
  state = "title";
  titleEl = DK.el("div", "dk-title");
  const best = store.get("best", 0);
  titleEl.innerHTML = `<h1>ROAD HOP</h1><p>Cross the roads, ride the logs${best ? ` · Best ${best}` : ""}</p>`;
  titleEl.appendChild(DK.button("Hop!", { color: "green", icon: "right", sfx: "ui-confirm", onClick: () => startRun() }));
  const how = DK.el("p"); how.style.fontSize = "15px"; how.textContent = "Tap to hop forward · swipe to hop sideways or back"; titleEl.appendChild(how);
  const cl = DK.el("div", "dk-corner l"); cl.appendChild(DK.button("", { square: true, icon: "home", sfx: "ui-back", onClick: () => A.home() }));
  const cr = DK.el("div", "dk-corner r"); cr.append(DK.toggle("sound"), DK.toggle("music"));
  titleEl.append(cl, cr); document.body.appendChild(titleEl);
}
function startRun() {
  if (titleEl) { titleEl.remove(); titleEl = null; }
  resetWorld(); sinking = 0; state = "play";
  if (!hud.isConnected) DK.layer.appendChild(hud);
  hudScore();
}

// ---------------------------------------------------------------- loop
let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!DK.isPaused()) {
    // traffic and rivers
    for (const r of rows.values()) {
      if (!r.speed) continue;
      const span = (HALF + VIEW) * 2 + 4;
      for (const m of r.movers) {
        m.obj.position.x += r.speed * dt;
        if (r.speed > 0 && m.obj.position.x - m.len / 2 > HALF + VIEW + 1) m.obj.position.x -= span + m.len;
        if (r.speed < 0 && m.obj.position.x + m.len / 2 < -HALF - VIEW - 1) m.obj.position.x += span + m.len;
      }
    }
    if (state === "play" && P.alive) {
      if (P.hopT > 0) {
        P.hopT += dt / 0.13;
        const k = Math.min(1, P.hopT);
        P.obj.position.x = P.from.x + (P.to.x - P.from.x) * k; P.obj.position.z = -(P.from.z + (P.to.z - P.from.z) * k);
        P.obj.position.y = Math.sin(k * Math.PI) * 0.45;
        P.x = P.obj.position.x;
        if (k >= 1) landed();
      } else if (P.ride) {
        P.x = P.ride.obj.position.x + P.rideOff; P.obj.position.x = P.x;
        if (Math.abs(P.x) > HALF + 0.6) die("splash");
      }
      // cars
      const row = rows.get(P.hopT > 0.5 ? P.to.z : P.z);
      if (row && row.type === "road") for (const m of row.movers) if (Math.abs(m.obj.position.x - P.obj.position.x) < m.len / 2 + 0.28 && P.obj.position.y < 0.3) { die("squash"); break; }
      // dawdling: the camera keeps creeping forward
      camZ = Math.max(camZ + dt * (0.25 + Math.min(0.5, score / 200)), P.z - 3);
      if (camZ > P.z + 2.5) die("slow");
    }
    if (sinking > 0) { sinking -= dt; P.obj.position.y -= dt * 1.2; }
    // camera
    const fz = -(Math.max(camZ, P.z - 2)) - 1;
    const tx = THREE.MathUtils.clamp(P.obj ? P.obj.position.x * 0.4 : 0, -1.5, 1.5);
    camera.position.lerp(new THREE.Vector3(tx + 3.4, 13.5, fz + 10.5), Math.min(1, dt * 4));
    camera.lookAt(camera.position.x - 3.4, 0, camera.position.z - 10.5 - 4.2);
    sun.position.set(camera.position.x + 4, 14, camera.position.z - 2); sun.target.position.set(camera.position.x - 2, 0, camera.position.z - 12);
  }
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}

window.__hop = { P, rows, hop, startRun, get state() { return state; }, get score() { return score; } };
(async function main() {
  await document.fonts.load('32px "KFuture"').catch(() => {});
  await loadAll();
  resize();
  resetWorld();
  camera.position.set(3.2, 11, 8.5); camera.lookAt(0, 0, -4);
  DK.loaded(); DK.music("music", 0.3);
  showTitle();
  requestAnimationFrame(loop);
})();
