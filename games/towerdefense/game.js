/* Crystal Keep – 3D tower defense for Kenney Arcade (three.js) */
import * as THREE from "../../lib/three-bundle.js";
import { GLTFLoader } from "../../lib/three-bundle.js";

const A = window.Arcade, DK = window.DomKit;
const store = A.store("towerdefense");
A.requireOrientation("landscape");

const GW = 12, GH = 7;
const MAPS = [
  { name: "Meadow", theme: "", waves: 10, path: [[0, 1], [1, 1], [2, 1], [3, 1], [3, 2], [3, 3], [3, 4], [3, 5], [4, 5], [5, 5], [6, 5], [6, 4], [6, 3], [6, 2], [6, 1], [7, 1], [8, 1], [9, 1], [9, 2], [9, 3], [9, 4], [9, 5], [10, 5], [11, 5]] },
  { name: "Tundra", theme: "snow-", waves: 12, path: [[0, 3], [1, 3], [2, 3], [3, 3], [4, 3], [4, 2], [4, 1], [5, 1], [6, 1], [7, 1], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [9, 5], [10, 5], [10, 4], [10, 3], [11, 3]] },
  { name: "Crystal Valley", theme: "", waves: 15, crystals: true, path: [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2], [2, 3], [2, 4], [2, 5], [3, 5], [4, 5], [4, 4], [4, 3], [4, 2], [4, 1], [5, 1], [6, 1], [7, 1], [7, 2], [7, 3], [7, 4], [7, 5], [8, 5], [9, 5], [9, 4], [9, 3], [10, 3], [11, 3]] },
  { name: "Frostfall", theme: "snow-", waves: 18, path: [[0, 1], [1, 1], [2, 1], [2, 2], [2, 3], [2, 4], [3, 4], [4, 4], [5, 4], [5, 3], [5, 2], [5, 1], [6, 1], [7, 1], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [9, 5], [10, 5], [10, 4], [10, 3], [10, 2], [11, 2]] },
];
const TOWERS = {
  turret: { name: "Turret", cost: 50, range: 2.3, rate: 0.32, dmg: 2, ammo: "weapon-ammo-bullet", weapon: "weapon-turret", stack: ["tower-round-base", "tower-round-bottom-a", "tower-round-middle-a", "tower-round-top-a"], speed: 12, sfx: "turret", desc: "Fast, light shots" },
  ballista: { name: "Ballista", cost: 80, range: 3.3, rate: 1.05, dmg: 9, ammo: "weapon-ammo-arrow", weapon: "weapon-ballista", stack: ["tower-round-base", "tower-square-bottom-a", "tower-square-middle-a", "tower-square-top-a"], speed: 14, sfx: "arrow", desc: "Long range sniper" },
  cannon: { name: "Cannon", cost: 120, range: 2.6, rate: 1.4, dmg: 7, splash: 0.85, ammo: "weapon-ammo-cannonball", weapon: "weapon-cannon", stack: ["tower-round-base", "tower-round-bottom-b", "tower-round-middle-b", "tower-round-top-b"], speed: 6, arc: 1.2, sfx: "cannon", desc: "Splash damage" },
  frost: { name: "Frost", cost: 90, range: 2.4, rate: 0.9, dmg: 1.5, chill: 0.55, ammo: "ice", weapon: "tower-round-crystals", stack: ["tower-round-base", "tower-square-bottom-b", "tower-square-middle-b", "tower-square-top-b"], speed: 9, sfx: "turret", desc: "Slows enemies down" },
  catapult: { name: "Catapult", cost: 170, range: 4.2, rate: 2.4, dmg: 14, splash: 1.1, ammo: "weapon-ammo-boulder", weapon: "weapon-catapult", stack: ["tower-round-base", "tower-round-bottom-c", "tower-round-middle-c", "tower-round-top-c"], speed: 5, arc: 2.2, sfx: "catapult", desc: "Huge range & splash" },
};
const ENEMIES = {
  a: { model: "enemy-ufo-a", hp: 12, speed: 1.0, gold: 5, scale: 0.42 },
  b: { model: "enemy-ufo-b", hp: 9, speed: 1.75, gold: 6, scale: 0.38 },
  c: { model: "enemy-ufo-c", hp: 42, speed: 0.7, gold: 12, scale: 0.5 },
  d: { model: "enemy-ufo-d", hp: 320, speed: 0.5, gold: 80, scale: 0.75, boss: true, leak: 5 },
};

// ---------------------------------------------------------------- three
const canvas = document.getElementById("view");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
const hemi = new THREE.HemisphereLight(0xffffff, 0x667788, 1.5);
const sun = new THREE.DirectionalLight(0xffffff, 2.3);
sun.position.set(GW / 2 + 4, 10, GH / 2 + 6); sun.target.position.set(GW / 2, 0, GH / 2);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 30 });
sun.shadow.bias = -0.0008;
scene.add(hemi, sun, sun.target);

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false); canvas.style.width = w + "px"; canvas.style.height = h + "px";
  camera.aspect = w / h; camera.updateProjectionMatrix();
  // frame the whole board
  const pitch = 0.95, cx = (GW - 1) / 2, cz = (GH - 1) / 2;
  const vfov = THREE.MathUtils.degToRad(camera.fov), hfov = 2 * Math.atan(Math.tan(vfov / 2) * camera.aspect);
  const dist = Math.max((GW + 0.4) / 2 / Math.tan(hfov / 2), (GH * Math.sin(pitch) + 1.2) / 2 / Math.tan(vfov / 2)) + 1.2;
  camera.position.set(cx, Math.sin(pitch) * dist, cz + 0.35 + Math.cos(pitch) * dist);
  camera.lookAt(cx, 0, cz + 0.35);
}
window.addEventListener("resize", resize);

// ---------------------------------------------------------------- assets
const models = {}, heights = {};
async function loadAll() {
  const loader = new GLTFLoader();
  const names = new Set(["tile", "tile-straight", "tile-corner-square", "tile-end", "tile-tree", "tile-tree-double", "tile-rock", "tile-crystal", "tile-hill", "detail-tree", "detail-rocks", "detail-crystal",
    "snow-tile", "snow-tile-straight", "snow-tile-corner-square", "snow-tile-end", "snow-tile-tree", "snow-tile-tree-double", "snow-tile-rock", "snow-tile-crystal", "snow-tile-hill", "snow-detail-tree",
    "tower-round-crystals", "spawn-round", "selection-a", ...Object.values(TOWERS).flatMap((t) => [...t.stack, t.weapon, t.ammo]).filter((k) => k !== "ice"), ...Object.values(ENEMIES).map((e) => e.model)]);
  const sounds = Object.fromEntries(["turret", "arrow", "cannon", "catapult", "boom", "hit", "ufodie", "leak", "build", "coins", "upgrade", "wave", "spawn", "victory", "defeat", "music"].map((k) => [k, `assets/${k}.mp3`]));
  let done = 0; const total = names.size + 1;
  await Promise.all([...[...names].map((n) => new Promise((res) => loader.load(`assets/${n}.glb`, (g) => {
    g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    models[n] = g.scene;
    heights[n] = new THREE.Box3().setFromObject(g.scene).max.y;
    DK.progress(++done / total); res();
  }, undefined, () => { DK.progress(++done / total); res(); }))), DK.load(sounds).then(() => DK.progress(++done / total)), DK.loadUiSounds()]);
}
const clone = (n) => models[n].clone();

// ---------------------------------------------------------------- state
const G = { map: null, mapIdx: 0, gold: 0, lives: 20, wave: 0, state: "title", speed: 1, enemies: [], towers: new Map(), shots: [], fx: [], spawnQueue: [], spawnT: 0, waveActive: false };
let board = null, pathPts = [], pathLen = 0, blocked = new Set(), selection = null, rangeRing = null;

const DIR = { "0,-1": "N", "0,1": "S", "1,0": "E", "-1,0": "W" };
const CORNER_ROT = { "E,S": 0, "N,E": 1, "E,N": 1, "N,W": 2, "W,N": 2, "S,W": 3, "W,S": 3, "S,E": 0 };
const END_ROT = { S: 0, E: 1, N: 2, W: 3 };
const dirTo = (a, b) => DIR[(b[0] - a[0]) + "," + (b[1] - a[1])];

function buildBoard(idx) {
  if (board) scene.remove(board);
  board = new THREE.Group(); scene.add(board);
  const M = G.map = MAPS[idx]; G.mapIdx = idx;
  const th = M.theme;
  scene.background = new THREE.Color(th ? 0xdde9f5 : 0xbfe3f5);
  scene.fog = new THREE.Fog(scene.background, 18, 34);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshLambertMaterial({ color: th ? 0xe9f1fa : 0x7ccf73 }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(GW / 2, -0.02, GH / 2); ground.receiveShadow = true;
  board.add(ground);
  const path = M.path, onPath = new Set(path.map((p) => p.join(",")));
  blocked = new Set(onPath);
  path.forEach((p, i) => {
    const prev = path[i - 1], next = path[i + 1];
    let name, rot = 0;
    if (!prev || !next) { name = "tile-end"; rot = END_ROT[dirTo(p, prev || next)]; }
    else {
      const a = dirTo(p, prev), b = dirTo(p, next);
      if ((a === "N" || a === "S") && (b === "N" || b === "S")) { name = "tile-straight"; rot = 0; }
      else if ((a === "E" || a === "W") && (b === "E" || b === "W")) { name = "tile-straight"; rot = 1; }
      else { name = "tile-corner-square"; rot = CORNER_ROT[a + "," + b]; }
    }
    const m = clone(th + name); m.position.set(p[0], 0, p[1]); m.rotation.y = rot * Math.PI / 2; board.add(m);
  });
  // scenery: deterministic sprinkling of trees/rocks that also block building
  let seed = 1234 + idx * 77;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let z = 0; z < GH; z++) for (let x = 0; x < GW; x++) {
    const k = x + "," + z;
    if (onPath.has(k)) continue;
    let name = "tile";
    const r = rnd();
    const nearPath = path.some((p) => Math.abs(p[0] - x) + Math.abs(p[1] - z) === 1);
    if (!nearPath && r < 0.16) name = "tile-tree";
    else if (!nearPath && r < 0.22) name = "tile-tree-double";
    else if (r < 0.26) name = M.crystals ? "tile-crystal" : "tile-rock";
    else if (!nearPath && r < 0.3) name = "tile-hill";
    if (name !== "tile") blocked.add(k);
    const m = clone(th + name); m.position.set(x, 0, z); m.rotation.y = Math.floor(rnd() * 4) * Math.PI / 2; board.add(m);
  }
  // border dressing outside the board
  for (let i = 0; i < 40; i++) {
    const x = -2 + rnd() * (GW + 3), z = -2 + rnd() * (GH + 3);
    if (x > -0.8 && x < GW - 0.2 && z > -0.8 && z < GH - 0.2) continue;
    const d = clone(rnd() < 0.7 ? (th ? "snow-detail-tree" : "detail-tree") : "detail-rocks");
    d.position.set(x, 0, z); d.scale.setScalar(1.2 + rnd()); board.add(d);
  }
  // spawn portal + crystal keep
  const s = path[0], e = path[path.length - 1];
  const portal = clone("spawn-round"); portal.position.set(s[0], heights[th + "tile-end"] - 0.1, s[1]); board.add(portal);
  G.portal = portal;
  const keep = clone("tower-round-crystals"); keep.position.set(e[0], heights[th + "tile-end"] - 0.1, e[1]); keep.scale.setScalar(0.9); board.add(keep);
  G.keep = keep;
  // path polyline for enemies
  pathPts = path.map((p) => new THREE.Vector3(p[0], 0.42, p[1]));
  pathPts.unshift(new THREE.Vector3(s[0] - (path[1][0] - s[0]) * 0.6, 0.42, s[1] - (path[1][1] - s[1]) * 0.6));
  pathLen = 0; for (let i = 1; i < pathPts.length; i++) pathLen += pathPts[i].distanceTo(pathPts[i - 1]);
  // selection marker & range ring
  selection = clone("selection-a"); selection.visible = false; board.add(selection);
  rangeRing = new THREE.Mesh(new THREE.RingGeometry(0.97, 1, 64), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }));
  rangeRing.rotation.x = -Math.PI / 2; rangeRing.visible = false; board.add(rangeRing);
  const fill = new THREE.Mesh(new THREE.CircleGeometry(1, 64), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.12, depthWrite: false }));
  fill.rotation.x = 0; rangeRing.add(fill);
}

function pointAt(d) {
  let acc = 0;
  for (let i = 1; i < pathPts.length; i++) {
    const seg = pathPts[i].distanceTo(pathPts[i - 1]);
    if (acc + seg >= d) { const t = (d - acc) / seg; return { pos: pathPts[i - 1].clone().lerp(pathPts[i], t), dir: pathPts[i].clone().sub(pathPts[i - 1]).normalize() }; }
    acc += seg;
  }
  return { pos: pathPts[pathPts.length - 1].clone(), dir: new THREE.Vector3(1, 0, 0) };
}

// ---------------------------------------------------------------- towers
function buildTower(key, x, z) {
  const T = TOWERS[key];
  if (G.gold < T.cost) { DK.sfx("ui-error"); flashChip(chipGold); return; }
  G.gold -= T.cost;
  const tw = { key, x, z, level: 1, cooldown: 0.2, spent: T.cost, group: new THREE.Group() };
  tw.group.position.set(x, 0, z);
  board.add(tw.group);
  G.towers.set(x + "," + z, tw);
  rebuildTowerModel(tw, true);
  DK.sfx("build"); A.vibrate(15);
  A.trophies.report("towerdefense", { type: "build", maps: MAPS.length, towers: G.towers.size, key });
  refreshHud();
}

function rebuildTowerModel(tw, pop) {
  const T = TOWERS[tw.key];
  tw.group.clear();
  let y = heights[(G.map.theme || "") + "tile"] - 0.02;
  const pieces = T.stack.slice(0, 1 + tw.level);
  for (const p of pieces) { const m = clone(p); m.position.y = y; tw.group.add(m); y += heights[p] - 0.02; }
  tw.weapon = clone(T.weapon); tw.weapon.position.y = y; tw.group.add(tw.weapon);
  tw.muzzleY = y + 0.25;
  if (pop) { tw.group.scale.set(0.2, 0.2, 0.2); tw.popT = 0; }
}

function stats(tw) {
  const T = TOWERS[tw.key], l = tw.level - 1;
  return { range: T.range + l * 0.45, rate: T.rate * Math.pow(0.85, l), dmg: T.dmg * Math.pow(1.65, l), splash: T.splash ? T.splash + l * 0.15 : 0 };
}
const upgradeCost = (tw) => Math.round(TOWERS[tw.key].cost * (tw.level === 1 ? 0.9 : 1.4));

function updateTowers(dt) {
  for (const tw of G.towers.values()) {
    if (tw.popT !== undefined) { tw.popT += dt * 4; const s = Math.min(1, 0.2 + tw.popT * (1.15 - 0.2)); tw.group.scale.setScalar(tw.popT < 1 ? s * (1 + Math.sin(tw.popT * Math.PI) * 0.2) : 1); if (tw.popT >= 1) delete tw.popT; }
    const st = stats(tw);
    tw.cooldown -= dt;
    // target: furthest along the path within range
    let target = null, best = -1;
    for (const e of G.enemies) {
      if (e.dead) continue;
      const dx = e.obj.position.x - tw.x, dz = e.obj.position.z - tw.z;
      if (dx * dx + dz * dz <= st.range * st.range && e.dist > best) { best = e.dist; target = e; }
    }
    if (!target) continue;
    const want = Math.atan2(target.obj.position.x - tw.x, target.obj.position.z - tw.z);
    let diff = want - tw.weapon.rotation.y; diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    tw.weapon.rotation.y += diff * Math.min(1, dt * 12);
    if (tw.cooldown <= 0 && Math.abs(diff) < 0.35) { tw.cooldown = st.rate; fire(tw, target, st); }
  }
}

function fire(tw, target, st) {
  const T = TOWERS[tw.key];
  const ammo = T.ammo === "ice" ? new THREE.Mesh(iceGeo, iceMat) : clone(T.ammo);
  const from = new THREE.Vector3(tw.x, tw.muzzleY, tw.z);
  ammo.position.copy(from); ammo.scale.setScalar(T.key === "catapult" ? 0.9 : 1);
  board.add(ammo);
  // lead the target a little
  const lead = target.dist + target.def.speed * (from.distanceTo(target.obj.position) / T.speed) * 0.9;
  const aimAt = pointAt(Math.min(pathLen, lead)).pos;
  G.shots.push({ obj: ammo, from, to: aimAt, t: 0, dur: from.distanceTo(aimAt) / T.speed, arc: T.arc || 0, dmg: st.dmg, splash: st.splash, target: T.splash ? null : target, key: tw.key, chill: T.chill ? T.chill + 0.12 * (tw.level - 1) : 0 });
  DK.sfx(T.sfx, { volume: tw.key === "turret" ? 0.35 : 0.6, detune: Math.random() * 200 - 100 });
  // recoil
  tw.weapon.position.y -= 0.04; setTimeout(() => { tw.weapon.position.y += 0.04; }, 80);
}

function updateShots(dt) {
  for (let i = G.shots.length - 1; i >= 0; i--) {
    const s = G.shots[i];
    s.t += dt / Math.max(0.05, s.dur);
    // single-target shots home in on the enemy
    if (s.target && !s.target.dead) s.to.copy(s.target.obj.position);
    const p = s.from.clone().lerp(s.to, Math.min(1, s.t));
    p.y += Math.sin(Math.min(1, s.t) * Math.PI) * s.arc;
    const prev = s.obj.position.clone();
    s.obj.position.copy(p);
    if (p.distanceTo(prev) > 1e-4) s.obj.lookAt(p.clone().add(p.clone().sub(prev)));
    if (s.t >= 1) {
      board.remove(s.obj); G.shots.splice(i, 1);
      if (s.splash) {
        boom(s.to, s.splash);
        for (const e of G.enemies) if (!e.dead && e.obj.position.distanceTo(s.to) < s.splash) damage(e, s.dmg);
      } else if (s.target && !s.target.dead) {
        if (s.chill) { for (const e of G.enemies) if (!e.dead && e.obj.position.distanceTo(s.to) < s.chill) { e.slowT = 1.8; } frostRing(s.to, s.chill); }
        damage(s.target, s.dmg); spark(s.to);
      }
    }
  }
}

// ---------------------------------------------------------------- effects
const fxGeo = new THREE.SphereGeometry(1, 10, 8);
function boom(pos, r) {
  DK.sfx("boom", { volume: 0.5, rate: 0.9 + Math.random() * 0.3 });
  const m = new THREE.Mesh(fxGeo, new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.85 }));
  m.position.copy(pos); m.scale.setScalar(0.1); board.add(m);
  G.fx.push({ obj: m, t: 0, dur: 0.35, grow: r });
}
const iceGeo = new THREE.IcosahedronGeometry(0.07, 0);
const iceMat = new THREE.MeshBasicMaterial({ color: 0x9be7ff });
function frostRing(pos, r) {
  const m = new THREE.Mesh(fxGeo, new THREE.MeshBasicMaterial({ color: 0xbff0ff, transparent: true, opacity: 0.55 }));
  m.position.copy(pos); m.scale.setScalar(0.05); board.add(m);
  G.fx.push({ obj: m, t: 0, dur: 0.3, grow: r });
}
function spark(pos) {
  const m = new THREE.Mesh(fxGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 }));
  m.position.copy(pos); m.scale.setScalar(0.05); board.add(m);
  G.fx.push({ obj: m, t: 0, dur: 0.15, grow: 0.18 });
}
function updateFx(dt) {
  for (let i = G.fx.length - 1; i >= 0; i--) {
    const f = G.fx[i]; f.t += dt;
    const k = f.t / f.dur;
    f.obj.scale.setScalar(0.05 + f.grow * k); f.obj.material.opacity = Math.max(0, 0.9 * (1 - k));
    if (k >= 1) { board.remove(f.obj); f.obj.material.dispose(); G.fx.splice(i, 1); }
  }
}

// ---------------------------------------------------------------- enemies & waves
function waveList(n) {
  const out = [];
  const count = 6 + Math.floor(n * 1.6);
  for (let i = 0; i < count; i++) {
    const r = Math.random();
    let k = "a";
    if (n >= 2 && r < 0.3) k = "b";
    if (n >= 4 && r > 0.8) k = "c";
    if (n >= 7 && r > 0.65) k = "c";
    out.push(k);
  }
  if (n % 5 === 0) out.push("d");
  return out;
}

function startWave() {
  if (G.waveActive || G.state !== "play") return;
  G.wave++;
  G.waveActive = true;
  G.spawnQueue = waveList(G.wave);
  G.spawnT = 0.5;
  G.hpScale = 1 + (G.wave - 1) * 0.26 + G.mapIdx * 0.15 + Math.max(0, G.wave - 8) * 0.12;
  DK.sfx("wave", { volume: 0.7 });
  DK.toast(`Wave ${G.wave}`, G.wave % 5 === 0 ? "Mothership incoming!" : `${G.spawnQueue.length} invaders`);
  refreshHud();
}

function spawnEnemy(k) {
  const d = ENEMIES[k];
  const obj = clone(d.model); obj.scale.setScalar(d.scale);
  board.add(obj);
  const hp = Math.round(d.hp * G.hpScale);
  // floating health bar
  const bar = new THREE.Group();
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.07), new THREE.MeshBasicMaterial({ color: 0x0b0d1c, transparent: true, opacity: 0.7, depthTest: false }));
  const fg = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.05), new THREE.MeshBasicMaterial({ color: 0x4cc26a, depthTest: false }));
  fg.position.z = 0.001; bar.add(bg, fg); bar.renderOrder = 10; fg.renderOrder = 11; bg.renderOrder = 10;
  board.add(bar);
  const e = { k, def: d, obj, hp, maxHp: hp, dist: 0, bar, fg, bob: Math.random() * 6 };
  G.enemies.push(e);
  DK.sfx("spawn", { volume: 0.25 });
  return e;
}

function damage(e, dmg) {
  if (e.dead) return;
  e.hp -= dmg;
  e.flash = 0.08;
  if (e.hp <= 0) kill(e);
}

function kill(e) {
  e.dead = true;
  G.gold += e.def.gold; G.kills = (G.kills || 0) + 1;
  DK.sfx("ufodie", { volume: e.def.boss ? 0.9 : 0.5, rate: 0.9 + Math.random() * 0.3 });
  coinPop(e.obj.position, e.def.gold);
  boom(e.obj.position, e.def.boss ? 1.2 : 0.5);
  board.remove(e.bar);
  e.dieT = 0;
  refreshHud();
}

function coinPop(pos, n) {
  const v = pos.clone().project(camera);
  const x = (v.x + 1) / 2 * window.innerWidth, y = (1 - v.y) / 2 * window.innerHeight;
  const t = DK.el("div"); t.textContent = "+" + n;
  t.style.cssText = `position:fixed;left:${x}px;top:${y}px;transform:translate(-50%,-50%);font-family:KFuture;font-size:20px;color:#ffcf4a;text-shadow:0 2px 0 #000;pointer-events:none;z-index:25;transition:transform .7s ease-out,opacity .7s`;
  document.body.appendChild(t);
  requestAnimationFrame(() => { t.style.transform = "translate(-50%,-140%)"; t.style.opacity = 0; });
  setTimeout(() => t.remove(), 750);
}

function updateEnemies(dt, time) {
  if (G.spawnQueue.length) {
    G.spawnT -= dt;
    if (G.spawnT <= 0) { spawnEnemy(G.spawnQueue.shift()); G.spawnT = Math.max(0.45, 1.1 - G.wave * 0.03); }
  }
  for (let i = G.enemies.length - 1; i >= 0; i--) {
    const e = G.enemies[i];
    if (e.dead) {
      e.dieT += dt;
      e.obj.rotation.y += dt * 12; e.obj.position.y -= dt * 1.2; e.obj.scale.setScalar(e.def.scale * Math.max(0.01, 1 - e.dieT * 2));
      if (e.dieT > 0.5) { board.remove(e.obj); G.enemies.splice(i, 1); }
      continue;
    }
    const slow = e.slowT > 0 ? 0.5 : 1;
    if (e.slowT > 0) e.slowT -= dt;
    e.dist += e.def.speed * slow * dt;
    const { pos } = pointAt(e.dist);
    e.obj.position.copy(pos); e.obj.position.y += Math.sin(time * 3 + e.bob) * 0.05;
    e.obj.rotation.y += dt * 2;
    e.bar.position.set(pos.x, pos.y + 0.55 * e.def.scale / 0.42, pos.z);
    e.bar.quaternion.copy(camera.quaternion);
    e.fg.scale.x = Math.max(0.001, e.hp / e.maxHp); e.fg.position.x = -0.24 * (1 - e.fg.scale.x);
    e.fg.material.color.setHex(e.hp / e.maxHp > 0.5 ? 0x4cc26a : e.hp / e.maxHp > 0.25 ? 0xffcf4a : 0xe5534b);
    if (e.flash > 0) { e.flash -= dt; e.obj.scale.setScalar(e.def.scale * 1.12); } else e.obj.scale.setScalar(e.def.scale);
    if (e.dist >= pathLen) {
      // reached the keep
      G.lives -= e.def.leak || 1;
      DK.sfx("leak", { volume: 0.8 });
      A.vibrate(40);
      shake = 0.25;
      board.remove(e.obj); board.remove(e.bar); G.enemies.splice(i, 1);
      refreshHud(); flashChip(chipLives);
      if (G.lives <= 0) return gameOver(false);
    }
  }
  if (G.waveActive && !G.spawnQueue.length && !G.enemies.length) {
    G.waveActive = false;
    const bonus = 20 + G.wave * 4;
    G.gold += bonus;
    DK.sfx("coins", { volume: 0.7 });
    refreshHud();
    if (G.wave >= G.map.waves) return gameOver(true);
    DK.toast("Wave cleared", `+${bonus} gold`, 1300);
  }
}

// ---------------------------------------------------------------- input
const raycaster = new THREE.Raycaster(), ndc = new THREE.Vector2(), groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.2);
// a tile is only picked by a real tap on the board: the finger must go down AND up on the canvas,
// close together and quickly (so lifting off a menu button or a long drag never builds anything)
let tapStart = null;
canvas.addEventListener("pointerdown", (e) => { tapStart = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now() }; });
canvas.addEventListener("pointercancel", () => { tapStart = null; });
canvas.addEventListener("pointerup", (e) => {
  const t = tapStart; tapStart = null;
  if (!t || t.id !== e.pointerId || Math.hypot(e.clientX - t.x, e.clientY - t.y) > 24 || performance.now() - t.t > 800) return;
  if (G.state !== "play" || DK.isPaused()) return;
  ndc.set(e.clientX / window.innerWidth * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  const p = new THREE.Vector3();
  if (!raycaster.ray.intersectPlane(groundPlane, p)) return;
  const x = Math.round(p.x), z = Math.round(p.z);
  if (x < 0 || z < 0 || x >= GW || z >= GH) { closeMenu(); return; }
  select(x, z);
});

let menuEl = null;
function closeMenu() { if (menuEl) { menuEl.remove(); menuEl = null; } selection.visible = false; rangeRing.visible = false; }

function showRange(x, z, r, ok) {
  rangeRing.visible = true; rangeRing.position.set(x, 0.24, z); rangeRing.scale.setScalar(r);
  rangeRing.material.color.setHex(ok ? 0xffffff : 0xe5534b);
}

function select(x, z) {
  closeMenu();
  const k = x + "," + z;
  const tw = G.towers.get(k);
  if (!tw && blocked.has(k)) { DK.sfx("ui-error", { volume: 0.5 }); return; }
  DK.sfx("ui-tap");
  selection.visible = true; selection.position.set(x, heights[(G.map.theme || "") + "tile"] + 0.01, z);
  menuEl = DK.el("div");
  // put the menu on the opposite half of the screen from the tapped tile so it never hides it
  const sp = new THREE.Vector3(x, 0.3, z).project(camera);
  const lower = sp.y < 0;
  menuEl.style.cssText = `position:fixed;left:50%;${lower ? "top:calc(max(12px,env(safe-area-inset-top)) + 64px)" : "bottom:max(12px,env(safe-area-inset-bottom))"};transform:translateX(-50%);display:flex;gap:6px;z-index:23;flex-wrap:wrap;justify-content:center;max-width:94vw;padding:6px;border-radius:16px;background:rgba(11,13,28,.45)`;
  if (!tw) {
    for (const [key, T] of Object.entries(TOWERS)) {
      const b = DK.button(`${T.name} ${T.cost}`, { small: true, color: G.gold >= T.cost ? "green" : "grey", sfx: false, onClick: () => { buildTower(key, x, z); closeMenu(); } });
      b.title = T.desc;
      b.addEventListener("pointerenter", () => showRange(x, z, T.range, true));
      menuEl.appendChild(b);
    }
    showRange(x, z, TOWERS.turret.range, true);
  } else {
    const st = stats(tw), T = TOWERS[tw.key];
    showRange(x, z, st.range, true);
    const info = DK.el("div", "dk-chip"); info.innerHTML = `${T.name} <b>LV ${tw.level}</b>`; info.style.alignSelf = "center"; info.style.fontSize = "14px";
    menuEl.appendChild(info);
    if (tw.level < 3) {
      const c = upgradeCost(tw);
      menuEl.appendChild(DK.button(`Upgrade ${c}`, { small: true, color: G.gold >= c ? "yellow" : "grey", icon: "up", sfx: false, onClick: () => upgrade(tw) }));
    }
    const refund = Math.round(tw.spent * 0.7);
    menuEl.appendChild(DK.button(`Sell +${refund}`, { small: true, color: "red", sfx: false, onClick: () => sell(tw, refund) }));
  }
  menuEl.appendChild(DK.button("", { small: true, square: true, icon: "cross", sfx: "ui-close", onClick: () => closeMenu() }));
  // swallow the "ghost" click that mobile browsers fire right after the tap that opened the menu
  const opened = menuEl;
  opened.style.pointerEvents = "none";
  setTimeout(() => { opened.style.pointerEvents = "auto"; }, 380);
  document.body.appendChild(menuEl);
}

function upgrade(tw) {
  const c = upgradeCost(tw);
  if (G.gold < c) { DK.sfx("ui-error"); flashChip(chipGold); return; }
  G.gold -= c; tw.spent += c; tw.level++;
  rebuildTowerModel(tw, true);
  DK.sfx("upgrade", { volume: 0.7 }); A.vibrate(15);
  if (tw.level >= 3) A.trophies.report("towerdefense", { type: "maxed", maps: MAPS.length, towers: G.towers.size });
  refreshHud(); select(tw.x, tw.z);
}

function sell(tw, refund) {
  G.gold += refund;
  board.remove(tw.group); G.towers.delete(tw.x + "," + tw.z);
  DK.sfx("coins", { volume: 0.7 });
  refreshHud(); closeMenu();
}

// ---------------------------------------------------------------- HUD
const hud = DK.el("div", "dk-hud");
const chipGold = DK.el("div", "dk-chip"), chipLives = DK.el("div", "dk-chip"), chipWave = DK.el("div", "dk-chip");
const leftBox = DK.el("div"); leftBox.style.cssText = "display:flex;gap:8px;flex-wrap:wrap;max-width:70vw";
leftBox.append(chipGold, chipLives, chipWave); hud.appendChild(leftBox);
const waveBtn = DK.button("Wave", { color: "green", icon: "right", onClick: () => startWave() });
const speedBtn = DK.button("", { square: true, icon: "fastForward", sfx: "ui-toggle", title: "Speed", onClick: () => { G.speed = G.speed === 1 ? 2 : 1; speedBtn.style.filter = G.speed === 2 ? "hue-rotate(160deg) saturate(3)" : ""; } });
waveBtn.style.cssText += ";font-size:16px;min-height:52px";
const controls = DK.el("div"); controls.style.cssText = "position:fixed;right:14px;top:calc(max(12px,env(safe-area-inset-top)) + 72px);display:flex;flex-direction:column;gap:8px;z-index:22;align-items:flex-end";
controls.append(waveBtn, speedBtn);
function refreshHud() {
  chipGold.innerHTML = `GOLD <b>${G.gold}</b>`;
  chipLives.innerHTML = `LIVES <b>${Math.max(0, G.lives)}</b>`;
  chipWave.innerHTML = `WAVE <b>${G.wave}</b>/${G.map ? G.map.waves : 0}`;
  waveBtn.disabled = G.waveActive;
  waveBtn.style.opacity = G.waveActive ? 0.4 : 1;
}
function flashChip(c) { c.animate([{ transform: "scale(1.15)", background: "rgba(229,83,75,.8)" }, { transform: "scale(1)" }], { duration: 400 }); }

// ---------------------------------------------------------------- flow
let titleEl = null;
function showTitle() {
  G.state = "title";
  closeMenu();
  titleEl = DK.el("div", "dk-title");
  titleEl.innerHTML = "<h1>CRYSTAL KEEP</h1><p>Build towers. Stop the saucers. Protect the crystals.</p>";
  const prog = store.get("maps", {});
  const row = DK.el("div"); row.style.cssText = "display:flex;gap:10px;flex-wrap:wrap;justify-content:center;margin-top:6px";
  MAPS.forEach((m, i) => {
    const open = i === 0 || prog[i - 1];
    const stars = prog[i] || 0;
    const b = DK.button(open ? `${m.name}  ${"★".repeat(0)}` : "", { color: open ? (i === G.mapIdx ? "yellow" : "blue") : "grey", icon: open ? null : "locked", sfx: open ? "ui-confirm" : "ui-error",
      onClick: () => { if (open) startMap(i); } });
    b.style.cssText += ";flex-direction:column;gap:2px;min-width:180px;font-size:17px";
    if (open) { const s = DK.el("small"); s.style.cssText = "font-size:13px;opacity:.85"; s.textContent = stars ? "Stars: " + stars + " / 3" : `${m.waves} waves`; b.appendChild(s); }
    row.appendChild(b);
  });
  titleEl.appendChild(row);
  const p = DK.el("p"); p.style.fontSize = "15px"; p.textContent = "Tap a grass tile to build · tap a tower to upgrade or sell"; titleEl.appendChild(p);
  const cl = DK.el("div", "dk-corner l"); cl.appendChild(DK.button("", { square: true, icon: "home", sfx: "ui-back", onClick: () => A.home() }));
  const cr = DK.el("div", "dk-corner r"); cr.append(DK.toggle("sound"), DK.toggle("music"));
  titleEl.append(cl, cr);
  document.body.appendChild(titleEl);
}

function clearRun() {
  for (const e of G.enemies) { board.remove(e.obj); board.remove(e.bar); }
  for (const s of G.shots) board.remove(s.obj);
  for (const tw of G.towers.values()) board.remove(tw.group);
  G.enemies = []; G.shots = []; G.towers = new Map(); G.spawnQueue = [];
}

function startMap(i) {
  if (titleEl) { titleEl.remove(); titleEl = null; }
  clearRun();
  buildBoard(i);
  Object.assign(G, { gold: 140 + i * 40, lives: 20, wave: 0, waveActive: false, state: "play", speed: 1, kills: 0 });
  speedBtn.style.filter = "";
  DK.layer.append(hud, controls);
  refreshHud();
  DK.toast(MAPS[i].name, "Build towers, then start the wave");
}

function gameOver(win) {
  G.state = "over";
  closeMenu();
  const stars = win ? (G.lives >= 18 ? 3 : G.lives >= 10 ? 2 : 1) : 0;
  if (win) {
    const prog = store.get("maps", {});
    prog[G.mapIdx] = Math.max(prog[G.mapIdx] || 0, stars);
    store.set("maps", prog);
    store.set("cleared", Object.keys(prog).length);
  }
  A.trophies.report("towerdefense", { type: "over", win, lives: G.lives, maps: MAPS.length, towers: G.towers.size, map: G.mapIdx });
  DK.sfx(win ? "victory" : "defeat", { volume: 0.8 });
  setTimeout(() => DK.results({
    title: win ? "Victory!" : "The keep has fallen",
    stars: win ? stars : null,
    badge: win && stars === 3 ? "Flawless defence!" : null,
    lines: [["Map", G.map.name], ["Waves", `${G.wave} / ${G.map.waves}`], ["Saucers downed", G.kills || 0], ["Lives left", Math.max(0, G.lives)]],
    buttons: [
      win && G.mapIdx < MAPS.length - 1 ? { label: "Next map", color: "green", icon: "right", sfx: "ui-confirm", onClick: () => startMap(G.mapIdx + 1) }
        : { label: "Try again", color: "green", icon: "return", sfx: "ui-confirm", onClick: () => startMap(G.mapIdx) },
      { label: "Maps", color: "blue", icon: "menuGrid", onClick: () => { clearRun(); hud.remove(); controls.remove(); showTitle(); } },
    ],
  }), 700);
}

DK.pauseControls({ active: () => G.state === "play", onRestart: () => startMap(G.mapIdx), onPause: () => closeMenu() });

// ---------------------------------------------------------------- loop
let last = performance.now(), shake = 0;
function loop(now) {
  const real = Math.min(0.05, (now - last) / 1000); last = now;
  if (!DK.isPaused() && G.map) {
    const dt = real * (G.state === "play" ? G.speed : 1);
    if (G.state === "play" || G.state === "over") { updateEnemies(dt, now / 1000); updateTowers(dt); updateShots(dt); }
    updateFx(dt);
    if (G.portal) G.portal.rotation.y += real * 0.8;
    if (G.keep) G.keep.children.forEach((c, i) => { if (i) c.rotation.y += real * (0.6 + i * 0.1); });
    rangeRing.material.opacity = 0.45 + Math.sin(now / 200) * 0.15;
  }
  if (shake > 0) { shake -= real; camera.position.x += (Math.random() - 0.5) * 0.06; }
  renderer.render(scene, camera);
  if (shake <= 0 && shake > -1) { shake = -2; resize(); }
  requestAnimationFrame(loop);
}

window.__td = { G, startMap, buildTower, startWave, TOWERS, sim: (sec) => { for (let t = 0; t < sec; t += 1 / 60) { if (G.state !== "play") break; updateEnemies(1 / 60, t); updateTowers(1 / 60); updateShots(1 / 60); updateFx(1 / 60); } } };
(async function main() {
  await document.fonts.load('32px "KFuture"').catch(() => {});
  await loadAll();
  resize();
  buildBoard(0);
  DK.loaded();
  DK.music("music", 0.3);
  showTitle();
  requestAnimationFrame(loop);
})();
