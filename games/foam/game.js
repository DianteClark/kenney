/* Foam Fury – 3D foam-blaster shooting gallery (Kenney Blaster Kit + Prototype Kit). Landscape. */
import * as THREE from "../../lib/three-bundle.js";
import { GLTFLoader } from "../../lib/three-bundle.js";

const A = window.Arcade, DK = window.DomKit;
const store = A.store("foam");
A.requireOrientation("landscape");

const ROUND = 60;
const BLASTERS = [
  { model: "blaster-a", name: "Popper", need: 0, mag: 10, rate: 3.2, reload: 0.9, perk: "Trusty foam pistol" },
  { model: "blaster-j", name: "Bolt", need: 2500, mag: 14, rate: 4.5, reload: 0.85, perk: "Faster trigger, bigger clip" },
  { model: "blaster-d", name: "Buzzsaw", need: 5000, mag: 26, rate: 8, reload: 1.2, auto: true, perk: "Hold to spray" },
  { model: "blaster-o", name: "Quad", need: 7500, mag: 6, rate: 1.9, reload: 1.2, spread: true, perk: "Three darts every shot" },
  { model: "blaster-e", name: "Longshot", need: 10000, mag: 6, rate: 1.8, reload: 1.1, pierce: true, perk: "Darts pierce · 2× on small targets" },
  { model: "blaster-b", name: "Big Bertha", need: 13000, mag: 5, rate: 1.6, reload: 1.3, splash: true, perk: "Splash hits everything nearby" },
];

// ---------------------------------------------------------------- three
const canvas = document.getElementById("view");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xd9dcf2);
scene.fog = new THREE.Fog(0xd9dcf2, 14, 30);
const camera = new THREE.PerspectiveCamera(52, 1, 0.05, 60);
camera.position.set(0, 1.15, 2.4);
camera.lookAt(0, 0.55, -6);
scene.add(camera);
scene.add(new THREE.HemisphereLight(0xffffff, 0x8a86b0, 1.6));
const sun = new THREE.DirectionalLight(0xffffff, 2.0);
sun.position.set(4, 9, 4); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 10, bottom: -12, near: 1, far: 30 });
sun.target.position.set(0, 0, -6);
scene.add(sun, sun.target);
function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false); canvas.style.width = w + "px"; canvas.style.height = h + "px";
  camera.aspect = w / h;
  // keep the whole range in view on narrow screens
  camera.fov = THREE.MathUtils.clamp(52 * (1.9 / Math.max(1.3, w / h)), 46, 64);
  camera.updateProjectionMatrix();
}
window.addEventListener("resize", resize);

// ---------------------------------------------------------------- assets
const models = {};
const MODEL_LIST = ["blaster/blaster-a", "blaster/blaster-j", "blaster/blaster-d", "blaster/blaster-o", "blaster/blaster-e", "blaster/blaster-b", "blaster/bullet-foam-tip",
  "blaster/target-large", "blaster/target-small", "blaster/target-fragment-large", "blaster/target-fragment-small", "blaster/crate-medium", "blaster/crate-wide", "blaster/crate-small",
  "blaster/grenade-a", "blaster/clip-small", "blaster/smoke", "proto/floor-thick", "proto/wall", "proto/wall-low", "proto/column", "proto/column-low", "proto/figurine", "proto/figurine-large",
  "proto/number-1", "proto/number-2", "proto/number-3", "proto/number-4", "proto/number-5", "proto/indicator-special-lines", "proto/crate-color", "proto/flag", "proto/button-floor-round"];
async function loadAll() {
  const loader = new GLTFLoader();
  const sounds = Object.fromEntries(["pop", "hit", "break", "miss", "reload", "empty", "bonus", "penalty", "boom", "popup", "tick", "record", "timeup", "music"].map((k) => [k, `assets/${k}.mp3`]));
  let done = 0; const total = MODEL_LIST.length + 1;
  await Promise.all([...MODEL_LIST.map((n) => new Promise((res) => loader.load(`assets/${n}.glb`, (g) => {
    g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    models[n.split("/")[1]] = g.scene; DK.progress(++done / total); res();
  }, undefined, () => { DK.progress(++done / total); res(); }))), DK.load(sounds).then(() => DK.progress(++done / total)), DK.loadUiSounds()]);
}
const clone = (n) => models[n].clone();

// ---------------------------------------------------------------- the range
const solids = [];   // meshes darts can stick into
function place(name, x, y, z, o) {
  o = o || {};
  const m = clone(name);
  m.position.set(x, y, z);
  if (o.ry) m.rotation.y = o.ry;
  if (o.s) Array.isArray(o.s) ? m.scale.set(...o.s) : m.scale.setScalar(o.s);
  scene.add(m);
  if (o.solid !== false) m.traverse((c) => { if (c.isMesh) solids.push(c); });
  return m;
}
function slab(w, h, d, x, y, z, color) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color, roughness: 0.9 }));
  m.position.set(x, y, z); m.receiveShadow = true; m.castShadow = false;
  scene.add(m); solids.push(m);
  return m;
}
function buildRange() {
  // clean, flat-shaded shell (stretched kit tiles moiré on phones); the Prototype Kit pieces dress it
  slab(11, 0.2, 18, 0, -0.1, -6, 0xc9cbe6);
  slab(11, 3.4, 0.4, 0, 1.7, -14.8, 0xb3b5d8);
  slab(0.4, 3.4, 18, -5.7, 1.7, -6, 0xbdbfe0);
  slab(0.4, 3.4, 18, 5.7, 1.7, -6, 0xbdbfe0);
  slab(11, 0.12, 0.3, 0, 3.2, -14.55, 0x8f92c4);
  for (let i = 0; i < 5; i++) {
    const x = -4 + i * 2;
    place("number-" + (i + 1), x, 1.75, -14.45, { s: 2.2, ry: Math.PI / 2, solid: false });
    place("indicator-special-lines", x, 0.005, -3.2, { s: [1.6, 1, 0.6], solid: false });
    slab(0.06, 0.012, 9.5, x + 1, 0.004, -9.2, 0xb0b3d6).receiveShadow = true;    // lane lines
  }
  for (const z of [-3, -7, -11]) { place("column", -5.35, 0, z, { s: [1.6, 3.4, 1.6] }); place("column", 5.35, 0, z, { s: [1.6, 3.4, 1.6] }); }
  // cover: crates the pop-up targets hide behind
  COVER.forEach(([n, x, z, ry]) => place(n, x, 0, z, { ry, s: n === "crate-color" ? 1.6 : 2.2 }));
  place("flag", -4.7, 0, -1.6, { s: 1.4, solid: false }); place("flag", 4.7, 0, -1.6, { s: 1.4, solid: false });
  // the booth counter you shoot over
  slab(6, 0.12, 0.6, 0, 0.66, 1.55, 0x8f92c4);
}
const COVER = [["crate-wide", -2.6, -5.2, 0.15], ["crate-medium", 1.4, -6.4, -0.2], ["crate-wide", 3.2, -9.2, 0.1], ["crate-color", -1.2, -9.8, 0.3], ["crate-medium", -3.4, -11.6, 0], ["crate-color", 0.6, -12.2, 0]];

// ---------------------------------------------------------------- targets
const targets = [];
const hitSpheres = [];
function makeTarget(kind, x, z, opts) {
  opts = opts || {};
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const pivot = new THREE.Group();   // hinge at the floor: pop-ups flip up from lying flat
  g.add(pivot);
  let face, r, h;
  if (kind === "dummy") {
    face = clone(Math.random() < 0.5 ? "figurine" : "figurine-large");
    face.scale.setScalar(1.5);
    pivot.add(face);
    r = 0.55; h = 0.6;
  } else if (kind === "bomb") {
    const post = clone("column-low"); post.scale.set(0.8, 1.3, 0.8); pivot.add(post);
    face = clone("grenade-a"); face.scale.setScalar(3); face.position.y = 0.62; pivot.add(face);
    r = 0.4; h = 0.95;
  } else {
    const small = kind === "small" || kind === "gold";
    const post = clone("column"); post.scale.set(0.35, small ? 1.0 : 0.85, 0.35); pivot.add(post);
    face = clone(small ? "target-small" : "target-large");
    face.rotation.y = Math.PI / 2;               // the model faces sideways: turn it to the booth
    face.scale.setScalar(small ? 3.2 : 3.0);
    h = small ? 1.15 : 1.05;
    face.position.y = h;
    if (kind === "gold") face.traverse((c) => { if (c.isMesh) { c.material = c.material.clone(); c.material.color = new THREE.Color(0xffe680); c.material.emissive = new THREE.Color(0x8a6a00); c.material.metalness = 0.35; c.material.roughness = 0.4; } });
    pivot.add(face);
    r = small ? 0.34 : 0.52;
  }
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), new THREE.MeshBasicMaterial({ visible: false }));
  sphere.position.y = h;
  pivot.add(sphere);
  scene.add(g);
  const t = { kind, g, pivot, face, sphere, r, h, alive: true, state: "rising", t: 0, life: opts.life || 2, vx: opts.vx || 0, popup: !opts.vx };
  sphere.userData.target = t;
  hitSpheres.push(sphere);
  pivot.rotation.x = t.popup ? -Math.PI / 2 : 0;
  if (!t.popup) t.state = "up";
  targets.push(t);
  if (t.popup) DK.sfx("popup", { volume: 0.35, rate: 0.9 + Math.random() * 0.3 });
  return t;
}
function removeTarget(t) {
  t.alive = false;
  scene.remove(t.g);
  const i = hitSpheres.indexOf(t.sphere); if (i >= 0) hitSpheres.splice(i, 1);
}

// ---------------------------------------------------------------- effects
const fx = [];
function shatter(t, at) {
  const n = t.kind === "dummy" ? 0 : 5;
  for (let i = 0; i < n; i++) {
    const f = clone(i % 2 ? "target-fragment-small" : "target-fragment-large");
    f.scale.setScalar(3);
    f.position.copy(at);
    f.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
    scene.add(f);
    fx.push({ obj: f, v: new THREE.Vector3((Math.random() - 0.5) * 4, 2 + Math.random() * 3, 1 + Math.random() * 2), spin: new THREE.Vector3(Math.random() * 10, Math.random() * 10, 0), life: 1.4, grav: true });
  }
}
function puff(at, scale) {
  const p = clone("smoke"); p.position.copy(at); p.scale.setScalar(scale || 2.5);
  scene.add(p);
  fx.push({ obj: p, v: new THREE.Vector3(0, 0.6, 0), spin: new THREE.Vector3(0, 1, 0), life: 0.6, grow: 3 });
}
function stickDart(at, normal) {
  const d = clone("bullet-foam-tip");
  d.scale.setScalar(4);
  d.position.copy(at);
  if (normal) d.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal.clone().negate());
  scene.add(d);
  fx.push({ obj: d, v: new THREE.Vector3(), spin: new THREE.Vector3(), life: 3.5, fade: true });
}
function updateFx(dt) {
  for (let i = fx.length - 1; i >= 0; i--) {
    const f = fx[i];
    f.life -= dt;
    if (f.grav) f.v.y -= 9 * dt;
    f.obj.position.addScaledVector(f.v, dt);
    if (f.grav && f.obj.position.y < 0.02) { f.obj.position.y = 0.02; f.v.multiplyScalar(0.4); f.v.y = Math.abs(f.v.y) * 0.3; }
    f.obj.rotation.x += f.spin.x * dt; f.obj.rotation.y += f.spin.y * dt;
    if (f.grow) f.obj.scale.multiplyScalar(1 + f.grow * dt);
    if (f.life <= 0) { scene.remove(f.obj); fx.splice(i, 1); }
  }
}
// floating score text in screen space
function popText(worldPos, text, color) {
  const v = worldPos.clone().project(camera);
  const el = DK.el("div");
  el.textContent = text;
  el.style.cssText = `position:fixed;left:${(v.x * 0.5 + 0.5) * window.innerWidth}px;top:${(-v.y * 0.5 + 0.5) * window.innerHeight}px;transform:translate(-50%,-50%);font-family:KFuture,sans-serif;font-size:22px;color:${color || "#fff"};text-shadow:0 3px 0 #2b2f44,0 0 6px rgba(0,0,0,.4);pointer-events:none;z-index:30;transition:transform .7s ease-out,opacity .7s`;
  DK.layer.appendChild(el);
  requestAnimationFrame(() => { el.style.transform = "translate(-50%,-160%) scale(1.15)"; el.style.opacity = "0"; });
  setTimeout(() => el.remove(), 750);
}

// ---------------------------------------------------------------- the blaster in your hand
const hand = new THREE.Group();
camera.add(hand);
hand.position.set(0.3, -0.25, -0.6);
let gun = null;
function equip(i) {
  if (gun) hand.remove(gun);
  gun = clone(BLASTERS[i].model);
  gun.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.material = o.material.clone(); o.material.depthTest = true; } });
  // models differ in length and pivot: normalise so each sits centred in the hand at a similar size
  const box = new THREE.Box3().setFromObject(gun), size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
  const k = THREE.MathUtils.clamp(0.56 / size.z, 0.35, 0.95);
  gun.scale.setScalar(k);
  gun.position.set(-mid.x * k, -mid.y * k, -mid.z * k - 0.05);
  // Blaster Kit models already point down -Z (away from the camera)
  hand.add(gun);
}
const recoil = { t: 0 };
const aimDir = new THREE.Vector3(0, 0, -1);

// ---------------------------------------------------------------- game state
const G = { mode: "timed", lives: 3, state: "title", score: 0, time: ROUND, combo: 0, bestCombo: 0, shots: 0, hits: 0, golds: 0, bombChain: 0, ammo: 0, reloading: 0, cooldown: 0, spawnT: 0, elapsed: 0, blaster: 0 };
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();

function spawnLoop(dt) {
  G.spawnT -= dt;
  const d = G.mode === "survival" ? Math.min(1.35, G.elapsed / 90) : Math.min(1, G.elapsed / ROUND); // difficulty ramps over the round
  const live = targets.filter((t) => t.alive && t.state !== "falling").length;
  if (G.spawnT > 0 || live >= 4 + Math.round(d * 3)) return;
  G.spawnT = THREE.MathUtils.lerp(0.85, 0.38, d) * (0.7 + Math.random() * 0.6);
  const roll = Math.random();
  const life = THREE.MathUtils.lerp(2.3, 1.25, d) * (0.85 + Math.random() * 0.3);
  if (roll < 0.22 + d * 0.12) {
    // slider crossing a lane
    const z = -4.5 - Math.random() * 8, dir = Math.random() < 0.5 ? -1 : 1;
    const gold = Math.random() < 0.13;
    makeTarget(gold ? "gold" : Math.random() < 0.5 ? "small" : "large", -dir * 5, z, { vx: dir * (gold ? 4.2 : 2.2 + d * 2), life: 99 });
    return;
  }
  const x = -4 + Math.random() * 8, z = -3.8 - Math.random() * 9.5;
  if (targets.some((t) => t.alive && Math.hypot(t.g.position.x - x, t.g.position.z - z) < 1.1)) return;
  const kind = roll < 0.36 ? "dummy" : roll < 0.43 ? "bomb" : roll < 0.68 ? "small" : "large";
  makeTarget(kind, x, z, { life: kind === "dummy" ? life * 1.2 : life });
}

function updateTargets(dt) {
  for (const t of targets) {
    if (!t.alive) continue;
    t.t += dt;
    if (t.popup) {
      if (t.state === "rising") { t.pivot.rotation.x = Math.min(0, -Math.PI / 2 + (t.t / 0.22) * (Math.PI / 2)); if (t.t >= 0.22) { t.state = "up"; t.t = 0; } }
      else if (t.state === "up" && t.t > t.life) { t.state = "falling"; t.t = 0; if (t.kind !== "dummy" && t.kind !== "bomb") { breakCombo(false); if (G.mode === "survival") loseLife(t.g.position.clone().setY(t.h || 1), "Missed!"); } }
      else if (t.state === "falling") { t.pivot.rotation.x = -Math.min(1, t.t / 0.25) * (Math.PI / 2); if (t.t > 0.3) removeTarget(t); }
    } else {
      t.g.position.x += t.vx * dt;
      if (Math.abs(t.g.position.x) > 5.4) removeTarget(t);
    }
  }
  for (let i = targets.length - 1; i >= 0; i--) if (!targets[i].alive) targets.splice(i, 1);
}

function breakCombo(loud) {
  if (G.combo >= 5 && loud !== false) popText(new THREE.Vector3(0, 1.4, -4), "Combo lost", "#ff8a80");
  G.combo = 0;
}
const mult = () => 1 + Math.min(4, Math.floor(G.combo / 5)) * 0.5;

function scoreTarget(t, at, how) {
  if (!t.alive || t.state === "falling" || G.state !== "play") return 0; // darts landing after the buzzer don't count
  const B = BLASTERS[G.blaster];
  if (t.kind === "dummy") {
    breakCombo(true);
    DK.sfx("penalty", { volume: 0.8 });
    A.vibrate([40, 30, 40]);
    if (G.mode === "survival") loseLife(at, "Dummy!");
    else { G.score = Math.max(0, G.score - 300); G.time = Math.max(0, G.time - 2); popText(at, "-300  -2s", "#ff6b6b"); }
    t.state = "falling"; t.t = 0;
    flash("#ff6b6b");
    return 0;
  }
  G.combo++; G.bestCombo = Math.max(G.bestCombo, G.combo);
  let pts = t.kind === "large" ? 100 : t.kind === "small" ? 200 : t.kind === "gold" ? 500 : 150;
  pts += Math.round(Math.max(0, -t.g.position.z - 4) * 12);          // farther = more
  if (B.pierce && (t.kind === "small" || t.kind === "gold")) pts *= 2;
  pts = Math.round(pts * mult());
  G.score += pts;
  if (t.kind === "gold" && G.mode === "survival") { G.golds++; DK.sfx("bonus", { volume: 0.8 }); if (G.lives < 3) { G.lives++; popText(at, `+${pts}  +1 life`, "#ffd34a"); } else popText(at, "+" + pts, "#ffd34a"); }
  else if (t.kind === "gold") { G.time += 3; G.golds++; DK.sfx("bonus", { volume: 0.8 }); popText(at, `+${pts}  +3s`, "#ffd34a"); }
  else popText(at, "+" + pts, how === "chain" ? "#ffcf4a" : "#ffffff");
  DK.sfx("break", { volume: 0.7, rate: 0.9 + Math.random() * 0.25 });
  shatter(t, at);
  removeTarget(t);
  if (t.kind === "bomb") explode(at);
  return pts;
}

function loseLife(at, why) {
  if (G.state !== "play") return;
  G.lives--;
  popText(at, why, "#ff6b6b");
  flash("#ff6b6b");
  A.vibrate([30, 30, 50]);
  refreshHud();
  if (G.lives <= 0) endRound();
}

function explode(at) {
  DK.sfx("boom", { volume: 0.8 });
  A.vibrate([30, 20, 50]);
  puff(at.clone().setY(0.8), 5);
  shake = 0.35;
  let chain = 0;
  for (const t of targets.slice()) {
    if (!t.alive || t.kind === "dummy") continue;
    const p = t.g.position.clone().setY(t.h);
    if (p.distanceTo(at) < 2.6) { if (scoreTarget(t, p, "chain") > 0) chain++; }
  }
  G.bombChain = Math.max(G.bombChain, chain);
}

let shake = 0;
function flash(color) {
  const f = DK.el("div");
  f.style.cssText = `position:fixed;inset:0;background:${color};opacity:.25;pointer-events:none;z-index:25;transition:opacity .3s`;
  DK.layer.appendChild(f);
  requestAnimationFrame(() => { f.style.opacity = "0"; });
  setTimeout(() => f.remove(), 320);
}

// ---------------------------------------------------------------- shooting
function castAt(sx, sy) {
  ndc.set((sx / window.innerWidth) * 2 - 1, -(sy / window.innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  return ray.ray.clone();
}

function fire(sx, sy) {
  if (G.state !== "play" || DK.isPaused()) return;
  const B = BLASTERS[G.blaster];
  if (G.reloading > 0 || G.cooldown > 0) return;
  if (G.ammo <= 0) { DK.sfx("empty", { volume: 0.6 }); startReload(); return; }
  G.ammo--; G.cooldown = 1 / B.rate;
  DK.sfx("pop", { volume: 0.6, rate: 0.9 + Math.random() * 0.2 });
  recoil.t = 1;
  const offsets = B.spread ? [[0, 0], [-46, 6], [46, 6]] : [[0, 0]];
  let anyHit = false;
  G.shots++;                                   // accuracy counts trigger pulls, not darts
  const pull = { hit: false };
  for (const [ox, oy] of offsets) {
    if (shootRay(castAt(sx + ox, sy + oy), B, pull)) anyHit = true;
  }
  if (!anyHit) breakCombo(true);
  if (G.ammo <= 0) setTimeout(() => startReload(), 220);
  refreshHud();
}

function shootRay(r, B, pull) {
  ray.ray.copy(r);
  const hits = ray.intersectObjects(hitSpheres, false).filter((h) => h.object.userData.target && h.object.userData.target.alive && h.object.userData.target.state !== "falling");
  const wall = ray.intersectObjects(solids, false)[0];
  const muzzle = new THREE.Vector3(); (gun || hand).getWorldPosition(muzzle);
  let end = wall ? wall.point : r.at(25, new THREE.Vector3());
  let victims = [];
  if (hits.length) {
    const first = hits[0];
    if (!wall || first.distance < wall.distance + 0.3) {
      victims = B.pierce ? hits.slice(0, 3).map((h) => h.object.userData.target) : [first.object.userData.target];
      end = first.point;
    }
  }
  // the dart flies, then the hit lands
  const dart = clone("bullet-foam-tip"); dart.scale.setScalar(4);
  dart.position.copy(muzzle);
  dart.lookAt(end); dart.rotateX(Math.PI / 2);
  scene.add(dart);
  const dist = muzzle.distanceTo(end), dur = Math.max(0.07, dist / 38);
  const from = muzzle.clone();
  let t0 = null;
  const step = (now) => {
    if (t0 == null) t0 = now;
    const k = Math.min(1, (now - t0) / 1000 / dur);
    dart.position.lerpVectors(from, end, k);
    dart.position.y += Math.sin(k * Math.PI) * dist * 0.025;
    if (k < 1) { requestAnimationFrame(step); return; }
    scene.remove(dart);
    if (victims.length) {
      let got = 0;
      victims.forEach((t) => { const p = t.g.position.clone().setY(t.h); if (scoreTarget(t, p) > 0 || t.kind === "dummy") got++; });
      if (got) { if (!pull.hit && G.state === "play") { pull.hit = true; G.hits++; } DK.sfx("hit", { volume: 0.5 }); }
      if (B.splash) splash(end, victims);
    } else {
      if (B.splash) splash(end, []);
      if (wall) { stickDart(end, wall.face && wall.face.normal.clone().transformDirection(wall.object.matrixWorld)); DK.sfx("miss", { volume: 0.35 }); }
    }
    refreshHud();
  };
  requestAnimationFrame(step);
  return victims.length > 0;
}

function splash(at, already) {
  puff(at, 3);
  for (const t of targets.slice()) {
    if (!t.alive || already.includes(t) || t.kind === "dummy") continue;
    const p = t.g.position.clone().setY(t.h);
    if (p.distanceTo(at) < 1.7) scoreTarget(t, p, "chain");
  }
}

function startReload() {
  const B = BLASTERS[G.blaster];
  if (G.reloading > 0 || G.ammo >= B.mag || G.state !== "play") return;
  G.reloading = B.reload;
  DK.sfx("reload", { volume: 0.7 });
  refreshHud();
}

// input: tap to shoot where you tap; auto blasters keep firing while held
const held = new Map();
canvas.addEventListener("pointerdown", (e) => {
  if (G.state !== "play" || DK.isPaused()) return;
  held.set(e.pointerId, { x: e.clientX, y: e.clientY });
  try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* gone */ }
  aimAt(e.clientX, e.clientY);
  fire(e.clientX, e.clientY);
});
canvas.addEventListener("pointermove", (e) => { const h = held.get(e.pointerId); if (h) { h.x = e.clientX; h.y = e.clientY; aimAt(e.clientX, e.clientY); } });
const release = (e) => held.delete(e.pointerId);
canvas.addEventListener("pointerup", release); canvas.addEventListener("pointercancel", release); canvas.addEventListener("lostpointercapture", release);
window.addEventListener("keydown", (e) => { if (e.key === "r" || e.key === "R") startReload(); });
function aimAt(x, y) {
  const r = castAt(x, y);
  aimDir.copy(r.direction);
  crosshair.style.left = x + "px"; crosshair.style.top = y + "px"; crosshair.style.opacity = 1;
  clearTimeout(aimAt.t); aimAt.t = setTimeout(() => { crosshair.style.opacity = 0; }, 900);
}

// ---------------------------------------------------------------- HUD
const hud = DK.el("div", "dk-hud");
const chipScore = DK.el("div", "dk-chip"), chipTime = DK.el("div", "dk-chip"), chipCombo = DK.el("div", "dk-chip");
const hl = DK.el("div"); hl.style.cssText = "display:flex;gap:8px;flex-wrap:wrap;align-items:center"; hl.append(chipTime, chipScore, chipCombo); hud.appendChild(hl);
const ammoBox = DK.el("div");
ammoBox.style.cssText = "position:fixed;left:max(14px,env(safe-area-inset-left));bottom:max(14px,env(safe-area-inset-bottom));display:flex;align-items:center;gap:10px;z-index:22";
const darts = DK.el("div"); darts.style.cssText = "display:flex;gap:3px;align-items:flex-end;padding:8px 10px;border-radius:12px;background:rgba(11,13,28,.45)";
const reloadBtn = DK.button("Reload", { small: true, color: "yellow", icon: "return", sfx: false, onClick: () => startReload() });
ammoBox.append(reloadBtn, darts);
const crosshair = DK.el("div");
crosshair.style.cssText = "position:fixed;width:44px;height:44px;margin:-22px 0 0 -22px;border:3px solid rgba(255,255,255,.95);border-radius:50%;box-shadow:0 0 0 2px rgba(43,47,68,.6);pointer-events:none;z-index:21;opacity:0;transition:opacity .25s";
crosshair.innerHTML = '<i style="position:absolute;left:50%;top:50%;width:6px;height:6px;margin:-3px;border-radius:50%;background:#ff7b5c"></i>';
function refreshHud() {
  const B = BLASTERS[G.blaster];
  if (G.mode === "survival") chipTime.innerHTML = `LIVES <b style="color:${G.lives <= 1 ? "#ff8a80" : "inherit"}">${"♥".repeat(Math.max(0, G.lives))}${"♡".repeat(Math.max(0, 3 - G.lives))}</b>`;
  else chipTime.innerHTML = `TIME <b style="color:${G.time <= 10 ? "#ff8a80" : "inherit"}">${Math.ceil(G.time)}</b>`;
  chipScore.innerHTML = `SCORE <b>${G.score.toLocaleString()}</b>`;
  chipCombo.innerHTML = G.combo >= 2 ? `COMBO <b>${G.combo}</b> ×${mult().toFixed(1)}` : `ACCURACY <b>${G.shots ? Math.round((G.hits / G.shots) * 100) : 100}%</b>`;
  if (darts.childElementCount !== B.mag) {
    darts.innerHTML = "";
    for (let i = 0; i < B.mag; i++) { const d = DK.el("i"); d.style.cssText = `display:block;width:${B.mag > 16 ? 5 : 8}px;height:22px;border-radius:4px 4px 2px 2px;background:linear-gradient(#ff7b5c 0 32%,#3aa8f0 32%)`; darts.appendChild(d); }
  }
  [...darts.children].forEach((d, i) => { d.style.opacity = G.reloading > 0 ? 0.25 : i < G.ammo ? 1 : 0.18; });
  reloadBtn.style.opacity = G.ammo < B.mag && G.reloading <= 0 ? 1 : 0.5;
}

// ---------------------------------------------------------------- title & flow
let titleEl = null;
function showTitle() {
  G.state = "title";
  const best = store.get("best", 0);
  titleEl = DK.el("div", "dk-title");
  titleEl.innerHTML = `<h1>FOAM FURY</h1><p>60-second foam blaster range${best ? ` · Best: ${best.toLocaleString()}` : ""}</p>`;
  const row = DK.el("div"); row.style.cssText = "display:flex;align-items:center;gap:12px;margin:4px 0";
  const name = DK.el("div"); name.style.cssText = "min-width:220px;text-align:center";
  const prev = DK.button("", { square: true, small: true, icon: "left", sfx: "ui-select", onClick: () => pick(-1) });
  const next = DK.button("", { square: true, small: true, icon: "right", sfx: "ui-select", onClick: () => pick(1) });
  row.append(prev, name, next);
  const modes = DK.el("div"); modes.style.cssText = "display:flex;gap:8px";
  G.mode = store.get("mode", "timed");
  [["timed", "60 seconds"], ["survival", "Survival"]].forEach(([m, label]) => {
    const b = DK.button(label, { small: true, color: G.mode === m ? "yellow" : "grey", sfx: "ui-select", onClick: () => {
      G.mode = m; store.set("mode", m);
      [...modes.children].forEach((c, k) => { c.className = "dk-btn small " + (["timed", "survival"][k] === m ? "yellow" : "grey"); });
      howto.textContent = modeHow();
    } });
    modes.appendChild(b);
  });
  const modeHow = () => G.mode === "survival" ? `3 lives. Missed targets and dummies cost a life. Best: ${store.get("bestSurvival", 0).toLocaleString()}` : "Tap targets to blast them · don't hit the dummies";
  const go = DK.button("Start", { color: "green", icon: "right", sfx: "ui-confirm", onClick: () => startRound() });
  const howto = DK.el("p"); howto.style.fontSize = "15px"; howto.textContent = modeHow();
  titleEl.append(modes, row, go, howto);
  const cl = DK.el("div", "dk-corner l"); cl.appendChild(DK.button("", { square: true, icon: "home", sfx: "ui-back", onClick: () => A.home() }));
  const cr = DK.el("div", "dk-corner r"); cr.append(DK.toggle("sound"), DK.toggle("music"));
  titleEl.append(cl, cr);
  document.body.appendChild(titleEl);
  let idx = Math.min(store.get("blaster", 0), BLASTERS.length - 1);
  if (best < BLASTERS[idx].need) idx = 0;
  function pick(d) { idx = (idx + d + BLASTERS.length) % BLASTERS.length; paint(); }
  function paint() {
    const B = BLASTERS[idx], locked = best < B.need;
    name.innerHTML = `<b style="font-family:KFuture,sans-serif;font-size:22px">${B.name}</b><br><span style="font-size:14px;opacity:.85">${locked ? `Score ${B.need.toLocaleString()} to unlock` : B.perk}</span>`;
    go.disabled = locked;
    G.blaster = idx; equip(idx);
    if (gun) gun.traverse((o) => { if (o.isMesh) o.material.color = new THREE.Color(locked ? 0x333344 : 0xffffff); });
    if (!locked) store.set("blaster", idx);
  }
  paint();
}

function clearRange() {
  targets.slice().forEach(removeTarget); targets.length = 0;
  fx.forEach((f) => scene.remove(f.obj)); fx.length = 0;
}

function startRound() {
  if (titleEl) { titleEl.remove(); titleEl = null; }
  clearRange();
  const B = BLASTERS[G.blaster];
  Object.assign(G, { lives: 3, state: "play", score: 0, time: G.mode === "survival" ? 1e9 : ROUND, combo: 0, bestCombo: 0, shots: 0, hits: 0, golds: 0, bombChain: 0, ammo: B.mag, reloading: 0, cooldown: 0, spawnT: 0.6, elapsed: 0, lastTick: 11 });
  equip(G.blaster);
  DK.layer.append(hud, ammoBox, crosshair);
  refreshHud();
  DK.toast("GO!", G.mode === "survival" ? "Survival · " + B.name : B.name, 900);
  DK.music("music", 0.35);
}

function endRound() {
  if (G.state !== "play") return;
  G.state = "over";
  held.clear();
  DK.sfx("timeup", { volume: 0.8 });
  if (G.mode === "survival") return endSurvival();
  const best0 = store.get("best", 0);
  const newBest = G.score > 0 && store.best("best", G.score);
  const unlocked = BLASTERS.filter((b) => b.need > best0 && G.score >= b.need).map((b) => b.name);
  store.set("rounds", store.get("rounds", 0) + 1);
  const acc = G.shots ? Math.round((G.hits / G.shots) * 100) : 0;
  A.trophies.report("foam", { type: "over", score: G.score, combo: G.bestCombo, accuracy: acc, shots: G.shots, golds: G.golds, chain: G.bombChain, best: store.get("best", 0) });
  setTimeout(() => {
    if (newBest) DK.sfx("record", { volume: 0.8 });
    DK.results({
      title: "Time!",
      badge: unlocked.length ? `Unlocked: ${unlocked.join(", ")}!` : newBest ? "New high score!" : null,
      lines: [["Score", G.score.toLocaleString()], ["Targets hit", String(G.hits)], ["Accuracy", acc + "%"], ["Best combo", String(G.bestCombo)], ["Best", store.get("best", 0).toLocaleString()]],
      buttons: [
        { label: "Again", color: "green", icon: "return", sfx: "ui-confirm", onClick: () => startRound() },
        { label: "Blasters", color: "blue", icon: "menuGrid", onClick: () => { leaveRound(); showTitle(); } },
      ],
    });
  }, 700);
}
function endSurvival() {
  const newBest = G.score > 0 && store.best("bestSurvival", G.score);
  const acc = G.shots ? Math.round((G.hits / G.shots) * 100) : 0;
  A.trophies.report("foam", { type: "survival", score: G.score, seconds: Math.floor(G.elapsed), combo: G.bestCombo });
  setTimeout(() => {
    if (newBest) DK.sfx("record", { volume: 0.8 });
    DK.results({
      title: "Out of lives!",
      badge: newBest ? "New survival record!" : null,
      lines: [["Score", G.score.toLocaleString()], ["Survived", `${Math.floor(G.elapsed / 60)}:${String(Math.floor(G.elapsed) % 60).padStart(2, "0")}`], ["Accuracy", acc + "%"], ["Best combo", String(G.bestCombo)], ["Record", store.get("bestSurvival", 0).toLocaleString()]],
      buttons: [
        { label: "Again", color: "green", icon: "return", sfx: "ui-confirm", onClick: () => startRound() },
        { label: "Blasters", color: "blue", icon: "menuGrid", onClick: () => { leaveRound(); showTitle(); } },
      ],
    });
  }, 700);
}
function leaveRound() { hud.remove(); ammoBox.remove(); crosshair.remove(); clearRange(); }

DK.pauseControls({ active: () => G.state === "play", onRestart: () => startRound(), onPause: () => held.clear() });

// ---------------------------------------------------------------- loop
let last = performance.now();
const baseCam = camera.position.clone();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!DK.isPaused()) {
    if (G.state === "play") {
      G.elapsed += dt; G.time -= dt;
      G.cooldown -= dt;
      if (G.reloading > 0) { G.reloading -= dt; if (G.reloading <= 0) { G.ammo = BLASTERS[G.blaster].mag; DK.sfx("ui-click", { volume: 0.6 }); refreshHud(); } }
      if (BLASTERS[G.blaster].auto) for (const h of held.values()) fire(h.x, h.y);
      spawnLoop(dt);
      updateTargets(dt);
      if (G.mode !== "survival" && Math.ceil(G.time) < G.lastTick && G.time <= 10 && G.time > 0) { G.lastTick = Math.ceil(G.time); DK.sfx("tick", { volume: 0.5 }); }
      if (Math.floor(now / 250) !== loop.lastHud) { loop.lastHud = Math.floor(now / 250); refreshHud(); }
      if (G.time <= 0) { G.time = 0; refreshHud(); endRound(); }
    } else if (G.state === "title") {
      hand.rotation.y = Math.sin(now / 900) * 0.15;
    }
    updateFx(dt);
    // the blaster leans toward where you aim and kicks on every shot
    recoil.t = Math.max(0, recoil.t - dt * 7);
    if (G.state === "play") {
      const local = aimDir.clone().applyQuaternion(camera.quaternion.clone().invert());
      hand.rotation.y += (Math.atan2(-local.x, -local.z) * 0.9 - hand.rotation.y) * 0.25;
      hand.rotation.x += (Math.atan2(local.y, -local.z) * 0.9 + recoil.t * 0.35 - hand.rotation.x) * 0.35;
    }
    hand.position.z = -0.6 + recoil.t * 0.06;
    if (shake > 0) { shake -= dt; camera.position.set(baseCam.x + (Math.random() - 0.5) * shake * 0.2, baseCam.y + (Math.random() - 0.5) * shake * 0.2, baseCam.z); } else camera.position.copy(baseCam);
  }
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}

window.__foam = { G, targets, makeTarget, fire, startRound, BLASTERS, camera, THREE, scoreTarget };

(async function main() {
  await document.fonts.load('32px "KFuture"').catch(() => {});
  await loadAll();
  resize();
  buildRange();
  DK.loaded();
  showTitle();
  requestAnimationFrame(loop);
})();
