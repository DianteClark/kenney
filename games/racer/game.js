/* Turbo Laps – 3D kart racing for Kenney Arcade (three.js) */
import * as THREE from "../../lib/three-bundle.js";
import { GLTFLoader } from "../../lib/three-bundle.js";

const A = window.Arcade, DK = window.DomKit;
const store = A.store("racer");
A.requireOrientation("landscape");

// ---------------------------------------------------------------- tracks (closed loops of control points, x/z)
const TRACKS = [
  { name: "Sunny Circuit", laps: 3, width: 7, ground: 0x8fd16f, sky: 0xbfe6ff,
    pts: [[0, 0], [40, 0], [70, 6], [84, 28], [74, 52], [46, 58], [30, 44], [14, 54], [-14, 56], [-34, 40], [-38, 14], [-24, 2]] },
  { name: "Pine Valley", laps: 3, width: 6.5, ground: 0x7cbf62, sky: 0xcfe9f7,
    pts: [[0, 0], [30, -6], [52, 8], [50, 34], [70, 50], [62, 78], [32, 82], [18, 62], [-6, 70], [-30, 58], [-26, 30], [-40, 10], [-22, -6]] },
  { name: "Desert Dash", laps: 3, width: 7.5, ground: 0xe8c48c, sky: 0xffe9c7,
    pts: [[0, 0], [50, 0], [80, 14], [78, 40], [54, 46], [44, 66], [64, 86], [40, 104], [6, 94], [-10, 70], [-36, 60], [-46, 30], [-30, 8]] },
];
const RIVALS = [
  { model: "racer-blue", name: "Blue", skill: 0.93 },
  { model: "racer-green", name: "Green", skill: 0.9 },
  { model: "racer-yellow", name: "Yellow", skill: 0.96 },
  { model: "truck-a", name: "Truck", skill: 0.85, truck: true },
  { model: "truck-b", name: "Hauler", skill: 0.83, truck: true },
];
const MAX_SPEED = 22, ACCEL = 14, BOOST_SPEED = 30;

// ---------------------------------------------------------------- three
const canvas = document.getElementById("view");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 400);
scene.add(new THREE.HemisphereLight(0xffffff, 0x6a8a5a, 1.5));
const sun = new THREE.DirectionalLight(0xffffff, 2.2);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 120 });
sun.shadow.bias = -0.0006;
scene.add(sun, sun.target);
function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false); canvas.style.width = w + "px"; canvas.style.height = h + "px";
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
window.addEventListener("resize", resize);

// ---------------------------------------------------------------- assets
const models = {};
async function loadAll() {
  const loader = new GLTFLoader();
  const names = ["racer-red", "racer-blue", "racer-green", "racer-yellow", "truck-a", "truck-b", "tree", "tree-tall", "grandstand", "grandstand-roof", "gantry-lights", "overhead-arch-sign",
    "barrier-segment-red", "barrier-segment-white", "traffic-cone", "tent-open-wide", "tent-closed-square", "flag-green-tall", "flag-yellow-tall", "lights-high", "banners-green", "banners-yellow",
    "pitstop-garage-open", "racing-lights-traffic", "barrels", "sign-wide"];
  const sounds = Object.fromEntries(["engine", "beep", "go", "boost", "bump", "tap", "lap", "win", "finish", "music"].map((k) => [k, `assets/${k}.mp3`]));
  let done = 0; const total = names.length + 1;
  await Promise.all([...names.map((n) => new Promise((res) => loader.load(`assets/${n}.glb`, (g) => {
    g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    models[n] = g.scene; DK.progress(++done / total); res();
  }, undefined, () => { DK.progress(++done / total); res(); }))), DK.load(sounds).then(() => DK.progress(++done / total)), DK.loadUiSounds()]);
}
const clone = (n) => models[n].clone();

// ---------------------------------------------------------------- track building
const R = { track: null, curve: null, samples: [], len: 0, world: null, boosts: [] };
function buildTrack(idx) {
  if (R.world) scene.remove(R.world);
  const T = R.track = TRACKS[idx];
  R.idx = idx;
  const world = R.world = new THREE.Group(); scene.add(world);
  scene.background = new THREE.Color(T.sky);
  scene.fog = new THREE.Fog(T.sky, 60, 170);
  R.curve = new THREE.CatmullRomCurve3(T.pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, "centripetal");
  const N = 800;
  R.samples = [];
  for (let i = 0; i < N; i++) {
    const t = i / N;
    const p = R.curve.getPointAt(t), tan = R.curve.getTangentAt(t);
    R.samples.push({ p, tan, n: new THREE.Vector3(-tan.z, 0, tan.x), t });
  }
  R.len = R.curve.getLength();
  const hw = T.width / 2;
  // ground
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshLambertMaterial({ color: T.ground }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.02; ground.receiveShadow = true;
  world.add(ground);
  // road + curbs as ribbons
  const ribbon = (inner, outer, y, colorFn) => {
    const pos = [], col = [], idx = [];
    R.samples.forEach((s, i) => {
      const a = s.p.clone().addScaledVector(s.n, inner), b = s.p.clone().addScaledVector(s.n, outer);
      pos.push(a.x, y, a.z, b.x, y, b.z);
      const c = new THREE.Color(colorFn(i));
      col.push(c.r, c.g, c.b, c.r, c.g, c.b);
      const j = (i + 1) % N;
      idx.push(i * 2, j * 2, i * 2 + 1, i * 2 + 1, j * 2, j * 2 + 1);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    m.receiveShadow = true;
    world.add(m);
    return m;
  };
  ribbon(-hw, hw, 0.02, () => 0x4a4f5c);
  const stripe = (i) => (Math.floor(i / 6) % 2 ? 0xffffff : 0xe5534b);
  ribbon(hw, hw + 0.7, 0.03, stripe);
  ribbon(-hw - 0.7, -hw, 0.03, stripe);
  // dashed centre line
  ribbon(-0.08, 0.08, 0.025, (i) => (Math.floor(i / 4) % 2 ? 0x4a4f5c : 0xe8e8e8));
  // start/finish checkers
  const cv = document.createElement("canvas"); cv.width = 64; cv.height = 16;
  const cx = cv.getContext("2d");
  for (let x = 0; x < 16; x++) for (let y = 0; y < 4; y++) { cx.fillStyle = (x + y) % 2 ? "#111" : "#fff"; cx.fillRect(x * 4, y * 4, 4, 4); }
  const tex = new THREE.CanvasTexture(cv); tex.magFilter = THREE.NearestFilter; tex.colorSpace = THREE.SRGBColorSpace;
  const s0 = R.samples[0];
  const line = new THREE.Mesh(new THREE.PlaneGeometry(T.width, 1.4), new THREE.MeshBasicMaterial({ map: tex }));
  line.rotation.x = -Math.PI / 2; line.rotation.z = Math.atan2(s0.n.z, s0.n.x);
  line.position.copy(s0.p).setY(0.04);
  world.add(line);
  // start gantry & lights
  const gantry = clone("overhead-arch-sign"); gantry.position.copy(s0.p); gantry.rotation.y = Math.atan2(-s0.n.z, s0.n.x); gantry.scale.setScalar((T.width + 1.6) / 5.2); world.add(gantry);
  R.lights = clone("racing-lights-traffic"); R.lights.position.copy(s0.p).addScaledVector(s0.n, hw + 1.6).addScaledVector(s0.tan, 2); R.lights.rotation.y = Math.atan2(-s0.tan.x, -s0.tan.z); R.lights.scale.setScalar(1.4); world.add(R.lights);
  // grandstands and pit buildings beside the main straight
  for (let k = 0; k < 4; k++) {
    const s = R.samples[(N - 40 + k * 22) % N];
    const g = clone("grandstand"); g.position.copy(s.p).addScaledVector(s.n, -(hw + 4.5)); g.rotation.y = Math.atan2(s.n.x, s.n.z); g.scale.setScalar(1.4); world.add(g);
    const roof = clone("grandstand-roof"); roof.position.copy(g.position); roof.rotation.copy(g.rotation); roof.scale.copy(g.scale); world.add(roof);
  }
  for (let k = 0; k < 3; k++) {
    const s = R.samples[(30 + k * 16) % N];
    const p = clone("pitstop-garage-open"); p.position.copy(s.p).addScaledVector(s.n, hw + 4); p.rotation.y = Math.atan2(-s.n.x, -s.n.z); p.scale.setScalar(1.3); world.add(p);
  }
  // barriers on the outside of corners, flags, lights, cones
  let seed = 99 + idx * 31;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < N; i += 4) {
    const s = R.samples[i], s2 = R.samples[(i + 8) % N];
    const turn = s.tan.x * s2.tan.z - s.tan.z * s2.tan.x; // sign tells which side is outside
    if (Math.abs(turn) > 0.03) {
      const side = turn > 0 ? -1 : 1;
      const b = clone(Math.floor(i / 4) % 2 ? "barrier-segment-red" : "barrier-segment-white");
      b.position.copy(s.p).addScaledVector(s.n, side * (hw + 1.4)); b.scale.setScalar(2.2); world.add(b);
    }
  }
  const props = ["flag-green-tall", "flag-yellow-tall", "lights-high", "banners-green", "banners-yellow", "tent-open-wide", "tent-closed-square", "barrels", "sign-wide"];
  for (let k = 0; k < 26; k++) {
    const s = R.samples[Math.floor(rnd() * N)];
    const side = rnd() < 0.5 ? -1 : 1;
    const p = clone(props[Math.floor(rnd() * props.length)]);
    p.position.copy(s.p).addScaledVector(s.n, side * (hw + 3 + rnd() * 3)); p.rotation.y = Math.atan2(s.n.x * side, s.n.z * side); p.scale.setScalar(1.3);
    if (nearTrack(p.position, hw + 2)) continue;
    world.add(p);
  }
  // trees everywhere else
  for (let k = 0; k < 170; k++) {
    const x = -90 + rnd() * 260, z = -60 + rnd() * 230;
    const v = new THREE.Vector3(x, 0, z);
    if (nearTrack(v, hw + 5)) continue;
    const t = clone(rnd() < 0.5 ? "tree" : "tree-tall");
    t.position.copy(v); t.scale.setScalar(1.6 + rnd() * 1.4); t.rotation.y = rnd() * 6;
    world.add(t);
  }
  // boost pads on the longest straights
  R.boosts = [];
  const curvature = R.samples.map((s, i) => { const o = R.samples[(i + 10) % N]; return Math.abs(s.tan.x * o.tan.z - s.tan.z * o.tan.x); });
  for (let i = 60; i < N - 40 && R.boosts.length < 3; i += 37) {
    if (curvature[i] < 0.01 && curvature[(i + 20) % N] < 0.01 && !R.boosts.some((b) => Math.abs(b.i - i) < 120)) {
      const s = R.samples[i];
      const pad = new THREE.Group();
      for (let c = 0; c < 3; c++) {
        const ch = new THREE.Mesh(new THREE.ConeGeometry(0.9, 0.9, 3), new THREE.MeshBasicMaterial({ color: 0xffcf4a }));
        ch.rotation.x = -Math.PI / 2; ch.rotation.z = Math.PI; ch.scale.y = 0.6; ch.position.set(0, 0.05, c * 0.9 - 0.9);
        pad.add(ch);
      }
      pad.position.copy(s.p); pad.rotation.y = Math.atan2(s.tan.x, s.tan.z);
      world.add(pad);
      R.boosts.push({ i, pos: s.p.clone(), pad });
    }
  }
  sun.position.set(40, 60, 30); sun.target.position.set(0, 0, 0);
}

function nearTrack(v, d) {
  for (let i = 0; i < R.samples.length; i += 4) { const p = R.samples[i].p; if ((p.x - v.x) ** 2 + (p.z - v.z) ** 2 < d * d) return true; }
  return false;
}

// nearest sample index (searched around a hint for speed)
function locate(pos, hint) {
  const N = R.samples.length;
  let best = hint, bd = Infinity;
  const range = hint == null ? N : 60;
  const start = hint == null ? 0 : hint - range;
  for (let k = 0; k < (hint == null ? N : range * 2); k++) {
    const i = ((start + k) % N + N) % N;
    const p = R.samples[i].p, d = (p.x - pos.x) ** 2 + (p.z - pos.z) ** 2;
    if (d < bd) { bd = d; best = i; }
  }
  const s = R.samples[best];
  const lat = (pos.x - s.p.x) * s.n.x + (pos.z - s.p.z) * s.n.z;
  return { i: best, lat };
}

// ---------------------------------------------------------------- cars
const S = { state: "title", cars: [], player: null, laps: 3, time: 0, countdown: 0, steer: 0, results: [] };
function makeCar(model, isPlayer, grid) {
  const obj = clone(model);
  const wrap = new THREE.Group(); wrap.add(obj);
  if (model.startsWith("truck")) obj.scale.setScalar(0.85);
  R.world.add(wrap);
  const s0 = R.samples[(R.samples.length - 8 - Math.floor(grid / 2) * 10) % R.samples.length];
  const lane = (grid % 2 ? 1 : -1) * R.track.width * 0.22;
  const pos = s0.p.clone().addScaledVector(s0.n, lane);
  const car = { obj: wrap, model, isPlayer, pos, heading: Math.atan2(s0.tan.x, s0.tan.z), speed: 0, idx: s0 ? R.samples.indexOf(s0) : 0, lap: 0, progress: 0, lastIdx: 0,
    boost: 0, lane: lane, laneDrift: Math.random() * 6, finished: false, finishTime: 0, bestLap: Infinity, lapStart: 0, bumpCd: 0 };
  car.lastIdx = car.idx;
  car.lap = -1; // crossing the start line begins lap 1 for cars that start behind it
  wrap.position.copy(pos); wrap.rotation.y = car.heading;
  return car;
}

function startRace(idx, trial) {
  if (titleEl) { titleEl.remove(); titleEl = null; }
  S.trial = trial === undefined ? !!S.trial : !!trial;
  if (resultsModal) { resultsModal.close(); resultsModal = null; }
  buildTrack(idx);
  S.laps = R.track.laps;
  const colors = ["racer-red", "racer-blue", "racer-green", "racer-yellow"];
  const mine = colors[store.get("car", 0)] || "racer-red";
  const rivals = RIVALS.filter((r) => r.model !== mine);
  S.cars = [];
  if (!S.trial) rivals.slice(0, 5).forEach((r, k) => { const c = makeCar(r.model, false, k); c.skill = r.skill + idx * 0.02 + (Math.random() - 0.5) * 0.04; c.name = r.name; S.cars.push(c); });
  S.player = makeCar(mine, true, S.trial ? 1 : 5); S.player.name = "You";
  // time trial: record this run and race last best run's ghost
  S.rec = []; S.recT = 0;
  if (S.ghostObj) { R.world.remove(S.ghostObj); S.ghostObj = null; }
  S.ghost = S.trial ? store.get("ghost" + idx, null) : null;
  if (S.ghost) {
    const g = clone(S.ghost.model || mine);
    g.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.38; o.material.depthWrite = false; o.castShadow = false; } });
    S.ghostObj = new THREE.Group(); S.ghostObj.add(g); R.world.add(S.ghostObj);
    S.ghostObj.position.copy(S.player.pos); S.ghostObj.rotation.y = S.player.heading;
  }
  S.cars.push(S.player);
  S.time = 0; S.state = "countdown"; S.countdown = 3.2; S.lastBeep = 4;
  camPos.copy(S.player.pos).add(new THREE.Vector3(-Math.sin(S.player.heading) * 9, 5, -Math.cos(S.player.heading) * 9));
  DK.layer.append(hud, steerL, steerR, mini);
  drawMiniBase();
  if (engine) engine.stop();
  engine = DK.sfx("engine", { loop: true, volume: 0.25, rate: 0.6 });
  updateHud();
}

function aiDrive(c, dt) {
  const N = R.samples.length;
  const look = Math.floor(10 + c.speed * 0.9);
  const tgt = R.samples[(c.idx + look) % N];
  c.laneDrift += dt * 0.4;
  const lane = Math.sin(c.laneDrift) * R.track.width * 0.2;
  const target = tgt.p.clone().addScaledVector(tgt.n, lane);
  const want = Math.atan2(target.x - c.pos.x, target.z - c.pos.z);
  let d = want - c.heading; d = Math.atan2(Math.sin(d), Math.cos(d));
  c.heading += THREE.MathUtils.clamp(d, -2.2 * dt, 2.2 * dt);
  // slow down for sharp corners ahead
  const ahead = R.samples[(c.idx + 40) % N].tan, now = R.samples[c.idx].tan;
  const sharp = 1 - Math.max(0, ahead.dot(now));
  // gentle rubber band so races stay close
  const gap = S.player ? (S.player.progress - c.progress) : 0;
  const band = THREE.MathUtils.clamp(1 + gap * 0.6, 0.9, 1.08);
  const top = MAX_SPEED * c.skill * band * (1 - sharp * 0.9);
  c.speed += Math.sign(top - c.speed) * Math.min(Math.abs(top - c.speed), ACCEL * dt);
}

function playerDrive(c, dt) {
  const k = keys;
  let steer = S.steer;
  if (k.ArrowLeft || k.a) steer = 1; else if (k.ArrowRight || k.d) steer = -1;
  const braking = k.ArrowDown || k.s || (touch.l && touch.r);
  if (touch.l && touch.r) steer = 0;
  const grip = THREE.MathUtils.clamp(c.speed / 8, 0.3, 1);
  c.heading += steer * 2.1 * grip * dt * (c.speed < 0 ? -1 : 1);
  c.steerVis = THREE.MathUtils.lerp(c.steerVis || 0, steer, dt * 8);
  const top = c.boost > 0 ? BOOST_SPEED : MAX_SPEED;
  if (braking) c.speed -= 24 * dt;
  else c.speed += (c.speed < top ? ACCEL : -ACCEL * 0.6) * dt;
}

function updateCars(dt) {
  const N = R.samples.length, hw = R.track.width / 2;
  for (const c of S.cars) {
    if (S.state === "race" || (S.state === "done")) {
      if (c.finished) { c.speed = Math.max(0, c.speed - 8 * dt); if (!c.isPlayer || S.state === "done") aiDrive(c, dt); }
      else if (c.isPlayer) playerDrive(c, dt);
      else aiDrive(c, dt);
    }
    c.boost = Math.max(0, c.boost - dt);
    c.bumpCd = Math.max(0, c.bumpCd - dt);
    // move
    c.pos.x += Math.sin(c.heading) * c.speed * dt;
    c.pos.z += Math.cos(c.heading) * c.speed * dt;
    const L = locate(c.pos, c.idx);
    // off-road drag & walls
    const abs = Math.abs(L.lat);
    if (abs > hw + 0.4) c.speed = Math.max(Math.min(c.speed, 11), c.speed - 18 * dt);
    if (abs > hw + 1.1) {
      const s = R.samples[L.i];
      const push = (abs - (hw + 1.1)) * Math.sign(L.lat);
      c.pos.addScaledVector(s.n, -push);
      if (c.bumpCd <= 0 && c.speed > 6) { c.bumpCd = 0.4; if (c.isPlayer) { DK.sfx("bump", { volume: 0.5 }); A.vibrate(25); shake = 0.2; } }
      c.speed *= 0.97;
      // steer the car back along the road
      const want = Math.atan2(s.tan.x, s.tan.z); let d = want - c.heading; d = Math.atan2(Math.sin(d), Math.cos(d)); c.heading += d * 0.08;
    }
    // boost pads
    for (const b of R.boosts) {
      if ((b.pos.x - c.pos.x) ** 2 + (b.pos.z - c.pos.z) ** 2 < 4 && c.boost < 0.6) {
        c.boost = 1.3; c.speed = Math.max(c.speed, BOOST_SPEED);
        if (c.isPlayer) { DK.sfx("boost", { volume: 0.6 }); A.vibrate(15); c.boosts = (c.boosts || 0) + 1; }
      }
    }
    // lap counting by crossing index 0
    if (c.lastIdx > N * 0.8 && L.i < N * 0.2 && S.state !== "countdown") {
      c.lap++;
      // remember if the player was dead last when finishing lap 1 (for the Comeback Kid trophy)
      if (c.isPlayer && c.lap === 2) c.wasLast = S.cars.every((o) => o === c || o.progress > c.progress);
      if (c.lap >= 1) {
        const lt = S.time - c.lapStart;
        if (c.lap > 1) c.bestLap = Math.min(c.bestLap, lt);
        c.lapStart = S.time;
        if (c.isPlayer && c.lap > 1 && c.lap <= S.laps) { DK.sfx("lap", { volume: 0.7 }); DK.toast(c.lap === S.laps ? "Final lap!" : `Lap ${c.lap}`, fmt(lt), 1300); }
        if (c.lap > S.laps && !c.finished) finishCar(c);
      }
    } else if (c.lastIdx < N * 0.2 && L.i > N * 0.8) c.lap--; // went backwards over the line
    c.idx = L.i; c.lastIdx = L.i;
    c.progress = c.lap + L.i / N;
    // visuals
    c.obj.position.set(c.pos.x, 0, c.pos.z);
    c.obj.rotation.y = c.heading;
    c.obj.rotation.z = -(c.steerVis || 0) * Math.min(1, c.speed / MAX_SPEED) * 0.06;
  }
  // time trial: record the player every 0.1 s and move the ghost along the saved run
  if (S.trial && S.state === "race" && !S.player.finished) {
    while (S.recT <= S.time) { S.rec.push([+S.player.pos.x.toFixed(2), +S.player.pos.z.toFixed(2), +S.player.heading.toFixed(3), +S.player.progress.toFixed(4)]); S.recT += 0.1; }
  }
  if (S.ghostObj && S.ghost) {
    const f = Math.min(S.ghost.path.length - 1, (S.state === "race" || S.state === "done" ? S.time : 0) / 0.1);
    const i0 = Math.floor(f), i1 = Math.min(S.ghost.path.length - 1, i0 + 1), k = f - i0;
    const a = S.ghost.path[i0], b = S.ghost.path[i1];
    let dh = b[2] - a[2]; dh = Math.atan2(Math.sin(dh), Math.cos(dh));
    S.ghostObj.position.set(a[0] + (b[0] - a[0]) * k, 0, a[1] + (b[1] - a[1]) * k);
    S.ghostObj.rotation.y = a[2] + dh * k;
  }
  // simple car-to-car pushes
  for (let a = 0; a < S.cars.length; a++) for (let b = a + 1; b < S.cars.length; b++) {
    const A1 = S.cars[a], B1 = S.cars[b];
    const dx = B1.pos.x - A1.pos.x, dz = B1.pos.z - A1.pos.z, d = Math.hypot(dx, dz);
    if (d < 1.3 && d > 0.001) {
      const push = (1.3 - d) / 2, nx = dx / d, nz = dz / d;
      A1.pos.x -= nx * push; A1.pos.z -= nz * push; B1.pos.x += nx * push; B1.pos.z += nz * push;
      if ((A1.isPlayer || B1.isPlayer) && (A1.bumpCd <= 0)) { A1.bumpCd = 0.3; DK.sfx("tap", { volume: 0.5 }); }
    }
  }
}

function finishCar(c) {
  c.finished = true; c.finishTime = S.time;
  S.results.push(c);
  if (c.isPlayer) {
    S.state = "done";
    const place = S.results.length;
    DK.sfx(place === 1 ? "win" : "finish", { volume: 0.8 });
    if (S.trial) DK.toast("Finish!", fmt(c.finishTime), 2000);
    else DK.toast(place === 1 ? "You win!" : `Finished ${ordinal(place)}`, fmt(c.finishTime), 2000);
    setTimeout(showResults, 2300);
  }
}

const ordinal = (n) => n + (["th", "st", "nd", "rd"][(n % 100 >> 3 ^ 1 && n % 10) || 0] || "th");
const fmt = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(2).padStart(5, "0")}`;

let resultsModal = null;
function showTrialResults() {
  const me = S.player, key = "trial" + R.idx;
  const prev = store.get(key, null);
  const ghostT = S.ghost ? S.ghost.time : null;
  const newBest = !prev || me.finishTime < prev;
  if (newBest) { store.set(key, me.finishTime); store.set("ghost" + R.idx, { time: me.finishTime, model: S.player.model, path: S.rec }); }
  A.trophies.report("racer", { type: "trial", beatGhost: ghostT != null && me.finishTime < ghostT, time: me.finishTime, track: R.idx });
  if (engine) { engine.stop(); engine = null; }
  resultsModal = DK.results({
    title: "Time Trial",
    badge: newBest ? (ghostT ? "You beat your ghost!" : "New record!") : null,
    lines: [["Track", R.track.name], ["Time", fmt(me.finishTime)], ["Best lap", me.bestLap < Infinity ? fmt(me.bestLap) : "-"], ["Record", fmt(newBest ? me.finishTime : prev)]],
    buttons: [
      { label: "Race the ghost", color: "green", icon: "return", sfx: "ui-confirm", onClick: () => startRace(R.idx, true) },
      { label: "Tracks", color: "blue", icon: "menuGrid", onClick: () => { leaveRace(); showTitle(); } },
    ],
  });
}

function showResults() {
  if (S.trial) return showTrialResults();
  const me = S.player;
  const order = [...S.cars].sort((a, b) => (a.finished && b.finished ? a.finishTime - b.finishTime : b.progress - a.progress));
  const place = order.indexOf(me) + 1;
  const stars = place === 1 ? 3 : place <= 3 ? 2 : 1;
  const key = "track" + R.idx;
  const prog = store.get("tracks", {});
  const prev = prog[key] || {};
  const newBest = !prev.time || me.finishTime < prev.time;
  prog[key] = { stars: Math.max(prev.stars || 0, stars), time: newBest ? me.finishTime : prev.time, place: Math.min(prev.place || 9, place) };
  store.set("tracks", prog);
  store.set("wins", Object.values(prog).filter((p) => p.place === 1).length);
  A.trophies.report("racer", { type: "finish", place, tracks: TRACKS.length, boosts: me.boosts || 0, wasLast: !!me.wasLast });
  if (engine) { engine.stop(); engine = null; }
  resultsModal = DK.results({
    title: place === 1 ? "Victory!" : `${ordinal(place)} place`,
    stars, badge: newBest ? "New best time!" : null,
    lines: [["Track", R.track.name], ["Race time", fmt(me.finishTime)], ["Best lap", me.bestLap < Infinity ? fmt(me.bestLap) : "-"], ["Record", fmt(prog[key].time)]],
    buttons: [
      R.idx < TRACKS.length - 1 && place <= 3 ? { label: "Next track", color: "green", icon: "right", sfx: "ui-confirm", onClick: () => startRace(R.idx + 1) } : { label: "Race again", color: "green", icon: "return", sfx: "ui-confirm", onClick: () => startRace(R.idx) },
      { label: "Tracks", color: "blue", icon: "menuGrid", onClick: () => { leaveRace(); showTitle(); } },
    ],
  });
}

function leaveRace() {
  hud.remove(); steerL.remove(); steerR.remove(); mini.remove();
  if (engine) { engine.stop(); engine = null; }
  if (S.ghostObj) { R.world.remove(S.ghostObj); S.ghostObj = null; }
  S.state = "title";
}

// ---------------------------------------------------------------- input
const keys = {}, touch = { l: false, r: false };
window.addEventListener("keydown", (e) => { keys[e.key.length === 1 ? e.key.toLowerCase() : e.key] = true; });
window.addEventListener("keyup", (e) => { keys[e.key.length === 1 ? e.key.toLowerCase() : e.key] = false; });
function steerButton(side) {
  const b = DK.el("div");
  b.style.cssText = `position:fixed;bottom:max(14px,env(safe-area-inset-bottom));${side === "l" ? "left" : "right"}:14px;width:150px;height:150px;border-radius:50%;background:rgba(11,13,28,.28) center/60% no-repeat url(../../shared/mc/dir_${side === "l" ? "left" : "right"}.png);z-index:22;touch-action:none;transition:background-color .1s`;
  // track the exact fingers on this button and capture them, so a thumb that drifts a little
  // off the circle keeps steering until it is actually lifted
  const fingers = new Set();
  const paint = () => {
    touch[side] = fingers.size > 0;
    b.style.backgroundColor = touch[side] ? "rgba(255,207,74,.45)" : "rgba(11,13,28,.28)";
    refreshSteer();
  };
  b.addEventListener("pointerdown", (e) => {
    e.preventDefault(); fingers.add(e.pointerId);
    try { b.setPointerCapture(e.pointerId); } catch (_) { /* pointer already gone */ }
    paint();
  });
  const off = (e) => { fingers.delete(e.pointerId); paint(); };
  b.addEventListener("pointerup", off); b.addEventListener("pointercancel", off); b.addEventListener("lostpointercapture", off);
  b.addEventListener("contextmenu", (e) => e.preventDefault());
  b.release = () => { fingers.clear(); paint(); };
  return b;
}
function refreshSteer() { S.steer = touch.l && !touch.r ? 1 : touch.r && !touch.l ? -1 : 0; }
const steerL = steerButton("l"), steerR = steerButton("r");
// never leave the car stuck turning if the app is backgrounded mid-press
const releaseSteer = () => { steerL.release(); steerR.release(); };
window.addEventListener("blur", releaseSteer);
document.addEventListener("visibilitychange", () => { if (document.hidden) releaseSteer(); });
if (!A.isTouch) { steerL.style.display = "none"; steerR.style.display = "none"; }

// ---------------------------------------------------------------- HUD & minimap
const hud = DK.el("div", "dk-hud");
const chipPos = DK.el("div", "dk-chip"), chipLap = DK.el("div", "dk-chip"), chipTime = DK.el("div", "dk-chip");
const hl = DK.el("div"); hl.style.cssText = "display:flex;gap:8px;flex-wrap:wrap"; hl.append(chipPos, chipLap, chipTime); hud.appendChild(hl);
const mini = DK.el("canvas"); mini.width = 160; mini.height = 160;
mini.style.cssText = "position:fixed;right:14px;top:calc(max(12px,env(safe-area-inset-top)) + 72px);width:120px;height:120px;z-index:21;background:rgba(11,13,28,.35);border-radius:16px";
let miniBase = null, miniT = null;
function drawMiniBase() {
  const xs = R.samples.map((s) => s.p.x), zs = R.samples.map((s) => s.p.z);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minZ = Math.min(...zs), maxZ = Math.max(...zs);
  const sc = 136 / Math.max(maxX - minX, maxZ - minZ);
  miniT = (p) => [12 + (p.x - minX) * sc + (136 - (maxX - minX) * sc) / 2, 12 + (p.z - minZ) * sc + (136 - (maxZ - minZ) * sc) / 2];
  const c = document.createElement("canvas"); c.width = 160; c.height = 160;
  const g = c.getContext("2d");
  g.strokeStyle = "rgba(255,255,255,.85)"; g.lineWidth = 6; g.lineJoin = "round"; g.beginPath();
  R.samples.forEach((s, i) => { const [x, y] = miniT(s.p); if (i) g.lineTo(x, y); else g.moveTo(x, y); });
  g.closePath(); g.stroke();
  miniBase = c;
}
function drawMini() {
  const g = mini.getContext("2d");
  g.clearRect(0, 0, 160, 160);
  if (miniBase) g.drawImage(miniBase, 0, 0);
  const colors = { "racer-red": "#e5534b", "racer-blue": "#3c8ce7", "racer-green": "#4cc26a", "racer-yellow": "#ffcf4a", "truck-a": "#9aa3d6", "truck-b": "#c9a98a" };
  for (const c of S.cars) {
    const [x, y] = miniT(c.pos);
    g.fillStyle = colors[c.model] || "#fff"; g.beginPath(); g.arc(x, y, c.isPlayer ? 7 : 5, 0, 7); g.fill();
    if (c.isPlayer) { g.strokeStyle = "#fff"; g.lineWidth = 2; g.stroke(); }
  }
}
function updateHud() {
  const order = [...S.cars].sort((a, b) => (a.finished && b.finished ? a.finishTime - b.finishTime : (b.finished ? 1 : 0) - (a.finished ? 1 : 0) || b.progress - a.progress));
  const place = order.indexOf(S.player) + 1;
  if (S.trial) {
    const g = S.ghost;
    if (g && S.state === "race") { const gp = g.path[Math.min(g.path.length - 1, Math.floor(S.time / 0.1))]; const ahead = S.time > g.time || S.player.progress >= gp[3]; chipPos.innerHTML = ahead ? "GHOST <b>BEHIND</b>" : "GHOST <b>AHEAD</b>"; }
    else chipPos.innerHTML = g ? "GHOST" : "TIME <b>TRIAL</b>";
  } else chipPos.innerHTML = `POS <b>${place}</b>/${S.cars.length}`;
  chipLap.innerHTML = `LAP <b>${Math.max(1, Math.min(S.laps, S.player.lap))}</b>/${S.laps}`;
  chipTime.innerHTML = `<b>${fmt(S.time)}</b>`;
}

// ---------------------------------------------------------------- title
let titleEl = null;
function showTitle() {
  S.state = "title";
  buildTrack(0);
  titleEl = DK.el("div", "dk-title");
  titleEl.innerHTML = S.trial ? "<h1>TURBO LAPS</h1><p>Time Trial: race your own ghost.</p>" : "<h1>TURBO LAPS</h1><p>Three laps. Five rivals. One trophy.</p>";
  const prog = store.get("tracks", {});
  const modes = DK.el("div"); modes.style.cssText = "display:flex;gap:8px";
  [["Race", false], ["Time Trial", true]].forEach(([n, t]) => {
    const b = DK.button(n, { color: !!S.trial === t ? "yellow" : "grey", small: true, sfx: "ui-select", onClick: () => { S.trial = t; titleEl.remove(); titleEl = null; showTitle(); } });
    modes.appendChild(b);
  });
  titleEl.appendChild(modes);
  const row = DK.el("div"); row.style.cssText = "display:flex;gap:10px;flex-wrap:wrap;justify-content:center";
  TRACKS.forEach((t, i) => {
    const open = i === 0 || (prog["track" + (i - 1)] && prog["track" + (i - 1)].place <= 3);
    const p = prog["track" + i];
    const b = DK.button(open ? t.name : "", { color: open ? (S.trial ? "green" : "blue") : "grey", icon: open ? null : "locked", sfx: open ? "ui-confirm" : "ui-error", onClick: () => { if (open) startRace(i, !!S.trial); } });
    b.style.cssText += ";flex-direction:column;gap:2px;min-width:160px;font-size:16px";
    const s = DK.el("small"); s.style.cssText = "font-size:13px;opacity:.85";
    const tr = store.get("trial" + i, null);
    s.textContent = !open ? "Top 3 unlocks" : S.trial ? (tr ? `Record ${fmt(tr)} · ghost ready` : "Set a record") : (p ? `Best ${fmt(p.time)} · ${ordinal(p.place)}` : `${t.laps} laps`);
    b.appendChild(s);
    row.appendChild(b);
  });
  titleEl.appendChild(row);
  const cars = DK.el("div"); cars.style.cssText = "display:flex;gap:8px";
  ["Red", "Blue", "Green", "Yellow"].forEach((n, i) => {
    const b = DK.button(n, { color: store.get("car", 0) === i ? "yellow" : "grey", sfx: "ui-select", onClick: () => { store.set("car", i); [...cars.children].forEach((c, k) => c.className = "dk-btn " + (k === i ? "yellow" : "grey")); } });
    b.style.fontSize = "14px"; cars.appendChild(b);
  });
  titleEl.appendChild(cars);
  const how = DK.el("p"); how.style.fontSize = "15px";
  how.textContent = A.isTouch ? "Hold the left or right side to steer · hold both to brake" : "Arrow keys or A / D to steer · Down to brake";
  titleEl.appendChild(how);
  const cl = DK.el("div", "dk-corner l"); cl.appendChild(DK.button("", { square: true, icon: "home", sfx: "ui-back", onClick: () => A.home() }));
  const cr = DK.el("div", "dk-corner r"); cr.append(DK.toggle("sound"), DK.toggle("music"));
  titleEl.append(cl, cr);
  document.body.appendChild(titleEl);
}

DK.pauseControls({ active: () => S.state === "race" || S.state === "countdown", onRestart: () => startRace(R.idx),
  onPause: () => { touch.l = touch.r = false; refreshSteer(); if (engine) engine.gain.gain.value = 0; }, onResume: () => { if (engine) engine.gain.gain.value = 0.25; } });

// ---------------------------------------------------------------- loop
let engine = null, last = performance.now(), shake = 0, orbit = 0;
const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!DK.isPaused() && R.track) {
    if (S.state === "countdown") {
      S.countdown -= dt;
      const n = Math.ceil(S.countdown);
      if (n < S.lastBeep && n > 0) { S.lastBeep = n; DK.sfx("beep", { volume: 0.9 }); DK.toast(String(n), null, 700); }
      if (S.countdown <= 0) { S.state = "race"; S.time = 0; DK.sfx("go", { volume: 0.9 }); DK.toast("GO!", null, 800); S.cars.forEach((c) => (c.lapStart = 0)); }
      updateCars(0);
    } else if (S.state === "race" || S.state === "done") {
      S.time += S.state === "race" ? dt : 0;
      updateCars(dt);
      updateHud(); drawMini();
      if (engine) engine.src.playbackRate.value = 0.55 + Math.min(1.6, Math.abs(S.player.speed) / MAX_SPEED) * 0.9;
    }
    // camera
    if (S.state === "title") {
      orbit += dt * 0.08;
      camera.position.set(Math.cos(orbit) * 90 + 20, 55, Math.sin(orbit) * 90 + 30);
      camera.lookAt(20, 0, 30);
    } else if (S.player) {
      const p = S.player, h = p.heading;
      const back = 7.5 + Math.min(1, p.speed / MAX_SPEED) * 1.5;
      const want = new THREE.Vector3(p.pos.x - Math.sin(h) * back, 3.6, p.pos.z - Math.cos(h) * back);
      camPos.lerp(want, 1 - Math.pow(0.0015, dt));
      camLook.set(p.pos.x + Math.sin(h) * 6, 0.8, p.pos.z + Math.cos(h) * 6);
      camera.position.copy(camPos);
      if (shake > 0) { shake -= dt; camera.position.x += (Math.random() - 0.5) * 0.25; camera.position.y += (Math.random() - 0.5) * 0.25; }
      camera.lookAt(camLook);
      camera.fov = 62 + (p.boost > 0 ? 8 : 0) * Math.min(1, p.boost);
      camera.updateProjectionMatrix();
      sun.position.set(p.pos.x + 20, 40, p.pos.z + 15); sun.target.position.set(p.pos.x, 0, p.pos.z);
    }
  }
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}

window.__race = { S, R, startRace, sim: (sec) => { S.state = "race"; for (let t = 0; t < sec; t += 1 / 60) { S.time += 1 / 60; S.cars.forEach((c) => { if (c.isPlayer && !c.finished) { c.skill = c.skill || 0.97; aiDrive(c, 1 / 60); } }); updateCars(1 / 60); if (S.state === "done") break; } } };
(async function main() {
  await document.fonts.load('32px "KFuture"').catch(() => {});
  await loadAll();
  resize();
  DK.loaded();
  DK.music("music", 0.28);
  showTitle();
  requestAnimationFrame(loop);
})();
