/* Kenney Islands – idle island builder (Kenney Hexagon Kit). Portrait.
 * Islands are data (islands.js): terrain mix, tile models and a building ladder. */
import * as THREE from "../../lib/three-bundle.js";
import { GLTFLoader } from "../../lib/three-bundle.js";

const A = window.Arcade, DK = window.DomKit;
const store = A.store("islands");
A.requireOrientation("portrait");

// which islands you may sail to: the first always, the rest once a building stands on the previous one
const islandSave = (id) => store.get("isl." + id, null);
const islandOpen = (isl) => !isl.unlock || !!(islandSave(isl.unlock.island) && Object.values(islandSave(isl.unlock.island).tiles || {}).some((t) => t.building === isl.unlock.have));
const ISL = window.ISLANDS.find((i) => i.id === store.get("current", "meadow") && islandOpen(i)) || window.ISLANDS[0];
// every finished island adds +25% income everywhere (trade routes)
const BONUS = 1 + 0.25 * window.ISLANDS.filter((i) => (islandSave(i.id) || {}).done).length;
const LEVELS = 5, UP_COST = 2.6, COPY_COST = 1.35, OFFLINE_RATE = 0.5, OFFLINE_CAP = 8 * 3600;
const B = Object.fromEntries(ISL.buildings.map((b) => [b.id, b]));
const fmt = (n) => {
  n = Math.floor(n);
  if (n < 10000) return n.toLocaleString();
  const u = [["T", 1e12], ["B", 1e9], ["M", 1e6], ["K", 1e3]].find(([, v]) => n >= v);
  return (n / u[1]).toFixed(n / u[1] < 100 ? 1 : 0).replace(/\.0$/, "") + u[0];
};

// ---------------------------------------------------------------- three
const canvas = document.getElementById("view");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
scene.background = new THREE.Color(ISL.sky);
const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 120);
scene.add(new THREE.HemisphereLight(0xffffff, 0x6a8a6a, 1.6));
const sun = new THREE.DirectionalLight(0xffffff, 2.3);
sun.position.set(6, 14, 8); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 40 });
sun.shadow.bias = -0.0006;
scene.add(sun);
const sea = new THREE.Mesh(new THREE.CircleGeometry(80, 48), new THREE.MeshLambertMaterial({ color: ISL.sea }));
sea.rotation.x = -Math.PI / 2; sea.position.y = -0.02; sea.receiveShadow = true;
scene.add(sea);
const world = new THREE.Group(); scene.add(world);

let spanX = 14, spanZ = 13;
function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false); canvas.style.width = w + "px"; canvas.style.height = h + "px";
  camera.aspect = w / h;
  // fit the island between the top HUD and the bottom bar
  const fitH = spanZ * 1.05, fitW = spanX / camera.aspect;
  const span = Math.max(fitW, fitH);
  const dist = span / (2 * Math.tan((camera.fov * Math.PI) / 360));
  camera.position.set(0, dist * 0.84, dist * 0.56);
  camera.lookAt(0, 0, 0.35);
  camera.updateProjectionMatrix();
}
window.addEventListener("resize", resize);

// ---------------------------------------------------------------- assets
const models = {};
async function loadAll() {
  const loader = new GLTFLoader();
  const names = [...new Set([...Object.values(ISL.tiles).map((t) => t.model), ...ISL.buildings.map((b) => b.model), "unit-ship"])];
  const sounds = Object.fromEntries(["coins", "chop", "build", "upgrade", "chest", "unlock", "complete", "music"].map((k) => [k, `assets/${k}.mp3`]));
  let done = 0; const total = names.length + 1;
  await Promise.all([...names.map((n) => new Promise((res) => loader.load(`assets/${n}.glb`, (g) => {
    g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    models[n] = g.scene; DK.progress(++done / total); res();
  }, undefined, () => { DK.progress(++done / total); res(); }))), DK.load(sounds).then(() => DK.progress(++done / total)), DK.loadUiSounds()]);
}

// ---------------------------------------------------------------- the island (deterministic from its seed)
function mulberry(seed) {
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const hexDist = (q, r) => (Math.abs(q) + Math.abs(r) + Math.abs(q + r)) / 2;
// Hexagon Kit tiles are pointy-top, 1 unit across the flats
const hexPos = (q, r) => new THREE.Vector3(q + r / 2, 0, r * Math.sqrt(3) / 2);
const key = (q, r) => q + "," + r;

function makeMap() {
  const rng = mulberry(ISL.seed), R = ISL.radius, map = new Map();
  const weights = Object.entries(ISL.terrain);
  const roll = () => { let x = rng() * weights.reduce((a, [, w]) => a + w, 0); for (const [t, w] of weights) if ((x -= w) <= 0) return t; return weights[0][0]; };
  for (let q = -R; q <= R; q++) for (let r = -R; r <= R; r++) {
    const d = hexDist(q, r); if (d > R) continue;
    let t = d === R ? (rng() < 0.12 ? "waterDeco" : "water") : d === R - 1 ? (rng() < (ISL.beach || 0.5) ? "sand" : roll()) : d <= 1 ? (d === 0 || rng() < 0.6 ? Object.keys(ISL.terrain)[0] : roll()) : roll();
    map.set(key(q, r), { q, r, terrain: t, base: t, building: null, level: 0 });
  }
  return map;
}

// ---------------------------------------------------------------- save
const SAVE_KEY = "isl." + ISL.id;
let S = store.get(SAVE_KEY, null);
if (!S) S = { coins: ISL.start, earned: 0, tiles: {}, last: Date.now(), chests: 0, built: false, done: false };
const map = makeMap();
for (const [k, t] of Object.entries(S.tiles)) { const m = map.get(k); if (m) Object.assign(m, t); }
function save() {
  store.best("bestIncome", income());
  const tiles = {};
  for (const [k, t] of map) if (t.building || t.terrain !== t.base) tiles[k] = { terrain: t.terrain, building: t.building, level: t.level };
  S.tiles = tiles; S.last = Date.now();
  store.set(SAVE_KEY, S);
}
const income = () => { let s = 0; for (const t of map.values()) if (t.building) s += B[t.building].income * Math.pow(2, t.level - 1); return s * BONUS; };
const count = (id) => [...map.values()].filter((t) => t.building === id).length;
const unlocked = (b) => !b.unlock || ((b.unlock.earned == null || S.earned >= b.unlock.earned) && (!b.unlock.have || count(b.unlock.have[0]) >= b.unlock.have[1]));
const costOf = (b) => Math.round(b.cost * Math.pow(COPY_COST, count(b.id)));
const TIER = Object.fromEntries(ISL.buildings.map((b, i) => [b.id, i]));
const upCost = (t) => Math.round(B[t.building].cost * Math.pow(UP_COST, t.level));

// ---------------------------------------------------------------- render tiles
const tileObjs = new Map();
function drawTile(t, pop) {
  const old = tileObjs.get(key(t.q, t.r));
  if (old) world.remove(old);
  const name = t.building ? B[t.building].model : ISL.tiles[t.terrain].model;
  const g = new THREE.Group();
  const m = models[name] ? models[name].clone() : new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.2, 6), new THREE.MeshLambertMaterial({ color: 0x88cc66 }));
  g.add(m);
  const p = hexPos(t.q, t.r); g.position.copy(p);
  // a little variety: rotate natural tiles, keep buildings facing the camera
  if (!t.building) g.rotation.y = (((t.q * 7 + t.r * 13) % 6) + 6) % 6 * Math.PI / 3;
  if (t.building && t.level > 1) g.scale.setScalar(1 + (t.level - 1) * 0.015);
  g.userData.tile = t;
  g.traverse((o) => { o.userData.tile = t; });
  world.add(g);
  tileObjs.set(key(t.q, t.r), g);
  if (pop) { g.scale.setScalar(0.4); pops.push({ g, t: 0, to: t.building ? 1 + (t.level - 1) * 0.015 : 1 }); }
}
const pops = [];
let ship = null;
function buildWorld() {
  world.clear(); tileObjs.clear();
  for (const t of map.values()) drawTile(t, false);
  const R = ISL.radius;
  spanX = 2 * R + 0.8; spanZ = Math.sqrt(3) * R + 1.6;
  if (models["unit-ship"]) { ship = models["unit-ship"].clone(); ship.scale.setScalar(1.3); scene.add(ship); }
}

// selection ring
const ring = new THREE.Mesh(new THREE.RingGeometry(0.47, 0.58, 6, 1, Math.PI / 6), new THREE.MeshBasicMaterial({ color: 0xffcf4a, transparent: true, opacity: 0.9, depthTest: false }));
ring.rotation.x = -Math.PI / 2; ring.rotation.z = Math.PI / 6 * 0; ring.renderOrder = 10; ring.visible = false;
scene.add(ring);

// ---------------------------------------------------------------- HUD
const hud = DK.el("div", "dk-hud");
const left = DK.el("div"); left.style.cssText = "display:flex;flex-direction:column;gap:8px;align-items:flex-start";
const chipCoins = DK.el("div", "dk-chip"); chipCoins.style.cssText = "font-size:22px;padding:8px 14px";
const chipRate = DK.el("div", "dk-chip"); chipRate.style.fontSize = "15px";
const nameEl = DK.el("div"); nameEl.style.cssText = "font-family:KFuture,sans-serif;font-size:15px;color:#fff;text-shadow:0 2px 0 rgba(0,0,0,.3);padding-left:4px";
nameEl.textContent = ISL.name;
const sailBtn = DK.button("Islands", { small: true, color: "blue", icon: "menuGrid", onClick: () => openMap() });
sailBtn.style.pointerEvents = "auto";
left.append(nameEl, chipCoins, chipRate, sailBtn);
hud.appendChild(left);
const goalChip = DK.el("div", "dk-chip");
goalChip.style.cssText = "position:fixed;left:50%;bottom:max(14px,env(safe-area-inset-bottom));transform:translateX(-50%);z-index:21;font-size:14px;width:max-content;max-width:90vw;text-align:center;line-height:1.3";
const titleChip = DK.el("div");
titleChip.style.cssText = "position:fixed;left:50%;top:max(16px,env(safe-area-inset-top));transform:translateX(-50%);z-index:21;font-family:KFuture,sans-serif;font-size:20px;color:#fff;text-shadow:0 3px 0 rgba(0,0,0,.3);pointer-events:none;white-space:nowrap";
titleChip.textContent = ISL.name;
DK.layer.append(hud, goalChip);
void titleChip;

function nextGoal() {
  if (S.done) { const nx = window.ISLANDS.find((i) => !(islandSave(i.id) || {}).done && i.id !== ISL.id); return nx ? `Island complete! Tap Islands to sail to ${nx.name}` : "Every island complete. You rule the archipelago!"; }
  const next = ISL.buildings.find((b) => !unlocked(b));
  if (!count(ISL.buildings[0].id)) return `Tap a grass tile to build a ${ISL.buildings[0].name}`;
  if (!next) return `Goal: build the ${B[ISL.goal].name} to complete the island`;
  const u = next.unlock, parts = [];
  if (u.earned != null && S.earned < u.earned) parts.push(`earn ${fmt(u.earned)} total`);
  if (u.have && count(u.have[0]) < u.have[1]) parts.push(`build a ${B[u.have[0]].name}`);
  return `Next unlock: ${next.name} – ${parts.join(" and ")}`;
}
let lastGoal = "";
function refreshHud() {
  chipCoins.innerHTML = `<b>${fmt(S.coins)}</b> coins`;
  chipRate.innerHTML = `+${fmt(income())} / sec`;
  const g = nextGoal();
  if (g !== lastGoal) { lastGoal = g; goalChip.textContent = g; }
  if (sheet && sheet.refresh) sheet.refresh();
}

// floating "+N" over buildings
function floatAt(pos3, text, color) {
  const v = pos3.clone().project(camera);
  const x = (v.x + 1) / 2 * window.innerWidth, y = (1 - v.y) / 2 * window.innerHeight;
  const el = DK.el("div");
  el.style.cssText = `position:fixed;left:${x}px;top:${y}px;transform:translate(-50%,-50%);z-index:22;font-family:KFuture,sans-serif;font-size:17px;color:${color || "#ffe27a"};text-shadow:0 2px 0 rgba(0,0,0,.45);pointer-events:none;transition:transform 1s ease-out,opacity 1s`;
  el.textContent = text;
  DK.layer.appendChild(el);
  requestAnimationFrame(() => { el.style.transform = "translate(-50%,-160%)"; el.style.opacity = "0"; });
  setTimeout(() => el.remove(), 1100);
}

// ---------------------------------------------------------------- bottom sheet (build / upgrade)
let sheet = null;
function closeSheet() { if (sheet) { sheet.el.remove(); sheet = null; } ring.visible = false; }
function openSheet(t) {
  closeSheet();
  DK.sfx("ui-tap");
  const p = hexPos(t.q, t.r);
  ring.position.set(p.x, t.building ? 0.24 : 0.23, p.z); ring.visible = true;
  const el = DK.el("div");
  const sp = p.clone().project(camera), lower = sp.y < 0; // tile in the lower half: open the sheet at the top
  el.style.cssText = `position:fixed;left:50%;${lower ? "top:max(132px,calc(env(safe-area-inset-top) + 120px))" : "bottom:max(52px,calc(env(safe-area-inset-bottom) + 44px))"};transform:translateX(-50%);z-index:24;width:min(94vw,460px);max-height:${lower ? 40 : 46}vh;overflow:auto;padding:12px;border-radius:18px;background:rgba(16,19,38,.92);box-shadow:0 12px 30px rgba(0,0,0,.4);font-family:KFuture,sans-serif;color:#fff;pointer-events:auto`;
  ["pointerdown", "touchstart"].forEach((e) => el.addEventListener(e, (ev) => ev.stopPropagation(), { passive: true }));
  DK.layer.appendChild(el);
  sheet = { el, t };
  const head = (title, sub) => {
    const h = DK.el("div"); h.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px";
    const tx = DK.el("div"); tx.innerHTML = `<div style="font-size:20px">${title}</div>${sub ? `<div style="font-family:system-ui,sans-serif;font-size:13px;color:#c9cff5">${sub}</div>` : ""}`;
    h.append(tx, DK.button("", { square: true, small: true, icon: "cross", color: "grey", sfx: "ui-close", onClick: closeSheet }));
    el.appendChild(h);
  };
  const row = (name, sub, label, ok, onClick, color) => {
    const r = DK.el("div"); r.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 6px;border-top:1px solid rgba(255,255,255,.08)";
    const tx = DK.el("div"); tx.innerHTML = `<div style="font-size:16px">${name}</div><div style="font-family:system-ui,sans-serif;font-size:12.5px;color:#c9cff5">${sub}</div>`;
    const b = DK.button(label, { small: true, color: ok ? color || "green" : "grey", sfx: false, onClick });
    b.style.minWidth = "108px"; if (!ok) b.style.opacity = 0.6;
    r.append(tx, b); el.appendChild(r);
    return b;
  };
  const tileName = { grass: "Grassland", forest: "Forest", hill: "Hills", stone: "Rocky ground", sand: "Beach", water: "Sea", waterDeco: "Sea", desert: "Desert", rocks: "Boulders", lumber: "Clearing", peak: "Mountain" };
  const render = () => {
    el.innerHTML = "";
    if (t.building) {
      const b = B[t.building], inc = b.income * Math.pow(2, t.level - 1);
      head(`${b.name}  ·  Lv ${t.level}`, `Makes ${fmt(inc)} coins / sec`);
      if (t.level < LEVELS) {
        const c = upCost(t);
        row(`Upgrade to Lv ${t.level + 1}`, `${fmt(inc)} → ${fmt(inc * 2)} / sec`, fmt(c), S.coins >= c, () => upgrade(t), "yellow");
      } else {
        const done = DK.el("div"); done.style.cssText = "font-family:system-ui,sans-serif;font-size:14px;color:#7dff9a;padding:6px"; done.textContent = "Fully upgraded!";
        el.appendChild(done);
      }
      // rebuild as something bigger on the same spot
      const ground = t.terrain;
      ISL.buildings.filter((nb) => TIER[nb.id] > TIER[t.building] && nb.on.includes(ground) && unlocked(nb) && !(nb.max && count(nb.id) >= nb.max)).forEach((nb) => {
        const c = costOf(nb);
        row(`Rebuild as ${nb.name}`, `+${fmt(nb.income)} / sec (replaces this)`, fmt(c), S.coins >= c, () => build(t, nb), "blue");
      });
      return;
    }
    const tt = ISL.tiles[t.terrain];
    if (tt.clearTo) {
      head(tileName[t.terrain] || t.terrain, "Clear it to make room for buildings");
      row("Clear the land", "Turns it into grassland", fmt(tt.clear), S.coins >= tt.clear, () => clearTile(t), "blue");
      return;
    }
    // everything you can build here, plus the next locked one as a teaser
    const fits = ISL.buildings.filter((b) => b.on.includes(t.terrain));
    const firstLocked = fits.findIndex((b) => !unlocked(b));
    const can = firstLocked < 0 ? fits : fits.slice(0, firstLocked + 1);
    head(tileName[t.terrain] || t.terrain, can.length ? "Choose something to build" : "Nothing can be built here");
    for (const b of can) {
      const open = unlocked(b), maxed = b.max && count(b.id) >= b.max;
      const sub = !open ? lockText(b) : maxed ? "Only one allowed" : `+${fmt(b.income)} / sec`;
      row(b.name, sub, open && !maxed ? fmt(costOf(b)) : open ? "Built" : "Locked", open && !maxed && S.coins >= costOf(b), () => build(t, b));
    }
  };
  sheet.refresh = () => { const st = el.scrollTop; render(); el.scrollTop = st; };
  render();
}
function lockText(b) {
  const u = b.unlock, parts = [];
  if (u.earned != null && S.earned < u.earned) parts.push(`earn ${fmt(u.earned)} total`);
  if (u.have && count(u.have[0]) < u.have[1]) parts.push(`build a ${B[u.have[0]].name}`);
  return "Unlocks: " + parts.join(", ");
}

// ---------------------------------------------------------------- actions
function spend(c) { if (S.coins < c) { DK.sfx("ui-error"); return false; } S.coins -= c; return true; }
function build(t, b) {
  if (!unlocked(b) || (b.max && count(b.id) >= b.max) || !spend(costOf(b))) return;
  const before = ISL.buildings.filter(unlocked).length;
  t.building = b.id; t.level = 1;
  drawTile(t, true);
  DK.sfx("build", { volume: 0.8 }); A.vibrate(15);
  floatAt(hexPos(t.q, t.r).setY(0.8), `${b.name}!`, "#ffffff");
  const n = [...map.values()].filter((x) => x.building).length;
  A.trophies.report("islands", { type: "build", id: b.id, buildings: n });
  if (b.id === ISL.goal && !S.done) completeIsland();
  if (ISL.buildings.filter(unlocked).length > before) announceUnlocks();
  save(); closeSheet(); refreshHud();
}
function upgrade(t) {
  const c = upCost(t);
  if (t.level >= LEVELS || !spend(c)) return;
  t.level++;
  drawTile(t, true);
  DK.sfx("upgrade", { volume: 0.7 }); A.vibrate(12);
  floatAt(hexPos(t.q, t.r).setY(0.8), `Lv ${t.level}`, "#ffcf4a");
  A.trophies.report("islands", { type: "upgrade", level: t.level });
  save(); refreshHud();
}
function clearTile(t) {
  const tt = ISL.tiles[t.terrain];
  if (!spend(tt.clear)) return;
  t.terrain = tt.clearTo;
  drawTile(t, true);
  DK.sfx("chop", { volume: 0.8 }); A.vibrate(10);
  A.trophies.report("islands", { type: "clear" });
  save(); refreshHud();
  openSheet(t);
}
let knownUnlocks = ISL.buildings.filter(unlocked).map((b) => b.id);
function announceUnlocks() {
  const now = ISL.buildings.filter(unlocked).map((b) => b.id);
  const fresh = now.filter((id) => !knownUnlocks.includes(id));
  knownUnlocks = now;
  if (!fresh.length) return;
  DK.sfx("unlock", { volume: 0.7 });
  DK.toast("New building!", fresh.map((id) => B[id].name).join(", "), 2200);
}
function completeIsland() {
  S.done = true;
  DK.sfx("complete", { volume: 0.9 });
  A.trophies.report("islands", { type: "complete", island: ISL.id, all: window.ISLANDS.every((i) => i.id === ISL.id || (islandSave(i.id) || {}).done) });
  setTimeout(() => DK.results({
    title: "Island complete!",
    stars: 3,
    badge: ISL.name,
    lines: [["Buildings", String([...map.values()].filter((x) => x.building).length)], ["Income", `${fmt(income())} / sec`], ["Total earned", fmt(S.earned)]],
    buttons: [{ label: "Keep building", color: "green", icon: "right", onClick: () => {} }],
  }), 900);
}

// ---------------------------------------------------------------- the archipelago
function openMap() {
  save(); closeSheet();
  DK.modal((card, close) => {
    card.appendChild(DK.el("h2", null, "Islands"));
    if (BONUS > 1) { const b = DK.el("p"); b.style.cssText = "margin:0 0 6px;font:14px system-ui,sans-serif;color:#7dff9a"; b.textContent = `Trade routes: +${Math.round((BONUS - 1) * 100)}% income on every island`; card.appendChild(b); }
    window.ISLANDS.forEach((isl) => {
      const sv = islandSave(isl.id), open = islandOpen(isl), here = isl.id === ISL.id;
      const r = DK.el("div"); r.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:12px;padding:8px 4px;border-top:1px solid rgba(255,255,255,.1);text-align:left";
      const req = isl.unlock ? `Build a ${(window.ISLANDS.find((i) => i.id === isl.unlock.island).buildings.find((b) => b.id === isl.unlock.have) || {}).name} on ${window.ISLANDS.find((i) => i.id === isl.unlock.island).name}` : "";
      const tx = DK.el("div"); tx.innerHTML = `<div style="font-size:17px">${isl.name}${sv && sv.done ? " ★" : ""}</div><div style="font:12.5px system-ui,sans-serif;color:#c9cff5">${here ? "You are here" : open ? (sv ? `${fmt(sv.coins)} coins waiting` : "Uncharted – start fresh") : "Locked: " + req}</div>`;
      const b = DK.button(here ? "Here" : open ? "Sail" : "Locked", { small: true, color: here ? "grey" : open ? "green" : "grey", sfx: open && !here ? "ui-confirm" : "ui-error",
        onClick: () => { if (!open || here) return; store.set("current", isl.id); save(); A.trophies.report("islands", { type: "sail", island: isl.id }); close(); location.reload(); } });
      r.append(tx, b); card.appendChild(r);
    });
    const btns = DK.el("div", "btns"); btns.appendChild(DK.button("Close", { color: "blue", icon: "cross", onClick: () => close() })); card.appendChild(btns);
  });
}

// ---------------------------------------------------------------- treasure chests
let chest = null, chestT = 30;
function spawnChest() {
  const built = [...map.values()].filter((t) => t.building);
  if (!built.length) { chestT = 20; return; }
  const t = built[Math.floor(Math.random() * built.length)];
  const el = DK.el("button");
  el.style.cssText = "position:fixed;z-index:23;width:58px;height:58px;border:0;border-radius:50%;background:radial-gradient(circle at 35% 30%,#fff3b0,#ffcf4a 45%,#d48a10);box-shadow:0 6px 0 rgba(0,0,0,.25),0 0 0 4px rgba(255,255,255,.6);font:24px KFuture,sans-serif;color:#7a4a00;cursor:pointer;transform:translate(-50%,-50%);animation:islBob 1s ease-in-out infinite alternate";
  el.textContent = "$";
  el.addEventListener("pointerdown", (e) => { e.stopPropagation(); takeChest(); });
  DK.layer.appendChild(el);
  chest = { el, t, life: 12 };
}
function takeChest() {
  if (!chest) return;
  const bonus = Math.max(20, Math.round(income() * 30));
  S.coins += bonus; S.earned += bonus; S.chests = (S.chests || 0) + 1;
  DK.sfx("chest", { volume: 0.8 }); A.vibrate(15);
  floatAt(hexPos(chest.t.q, chest.t.r).setY(1.0), `+${fmt(bonus)}`, "#ffe27a");
  A.trophies.report("islands", { type: "chest", chests: S.chests });
  chest.el.remove(); chest = null; chestT = 40 + Math.random() * 40;
  save(); refreshHud();
}
const style = document.createElement("style");
style.textContent = "@keyframes islBob{from{margin-top:0}to{margin-top:-8px}}";
document.head.appendChild(style);

// ---------------------------------------------------------------- input
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
let down = null;
canvas.addEventListener("pointerdown", (e) => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
canvas.addEventListener("pointerup", (e) => {
  if (!down || DK.isPaused() || A.howtoOpen) return;
  const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
  down = null;
  if (moved > 14) return;
  ndc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const hit = ray.intersectObjects(world.children, true).find((h) => h.object.userData.tile);
  if (!hit) { closeSheet(); return; }
  const t = hit.object.userData.tile;
  if (t.terrain === "water" || t.terrain === "waterDeco") { closeSheet(); return; }
  openSheet(t);
});

// ---------------------------------------------------------------- loop
let last = performance.now(), hudT = 0, floatT = 0, saveT = 0, shipA = 0;
function loop(now) {
  const dt = Math.min(0.25, (now - last) / 1000); last = now;
  if (!DK.isPaused()) {
    const inc = income();
    S.coins += inc * dt; S.earned += inc * dt;
    hudT -= dt; floatT -= dt; saveT -= dt; chestT -= dt;
    if (hudT <= 0) {
      hudT = 0.2; refreshHud();
      if (ISL.buildings.filter(unlocked).length > knownUnlocks.length) announceUnlocks();
      if (S.earned >= 1e6 && !S.millionaire) { S.millionaire = true; A.trophies.report("islands", { type: "earned", earned: S.earned }); }
    }
    if (floatT <= 0) {
      floatT = 3;
      const built = [...map.values()].filter((t) => t.building);
      for (let i = 0; i < Math.min(5, built.length); i++) {
        const t = built[Math.floor(Math.random() * built.length)];
        floatAt(hexPos(t.q, t.r).setY(0.9), "+" + fmt(B[t.building].income * Math.pow(2, t.level - 1) * 3));
      }
    }
    if (saveT <= 0) { saveT = 5; save(); }
    if (!chest && chestT <= 0) spawnChest();
    if (chest) {
      chest.life -= dt;
      const v = hexPos(chest.t.q, chest.t.r).setY(1.05).project(camera);
      chest.el.style.left = (v.x + 1) / 2 * window.innerWidth + "px"; chest.el.style.top = (1 - v.y) / 2 * window.innerHeight + "px";
      if (chest.life <= 0) { chest.el.remove(); chest = null; chestT = 30; }
    }
    for (let i = pops.length - 1; i >= 0; i--) {
      const p = pops[i]; p.t += dt * 4;
      const k = Math.min(1, p.t), s = p.to * (1 + Math.sin(k * Math.PI) * 0.18) * (0.4 + 0.6 * k);
      p.g.scale.setScalar(k >= 1 ? p.to : s);
      if (k >= 1) pops.splice(i, 1);
    }
    if (ship) { shipA += dt * 0.08; const rr = ISL.radius + 1.3; ship.position.set(Math.cos(shipA) * rr, 0, Math.sin(shipA) * rr * 0.95); ship.rotation.y = -shipA; }
    if (ring.visible) ring.material.opacity = 0.65 + Math.sin(now / 160) * 0.3;
  }
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}

// ---------------------------------------------------------------- offline earnings
function offline() {
  const secs = Math.min(OFFLINE_CAP, (Date.now() - (S.last || Date.now())) / 1000);
  const inc = income();
  if (secs < 60 || inc <= 0) return;
  const gain = Math.round(inc * secs * OFFLINE_RATE);
  S.coins += gain; S.earned += gain;
  const h = Math.floor(secs / 3600), m = Math.floor((secs % 3600) / 60);
  DK.sfx("coins", { volume: 0.8 });
  DK.results({
    title: "Welcome back!",
    badge: `+${fmt(gain)} coins`,
    lines: [["You were away", h ? `${h} h ${m} min` : `${m} min`], ["Your island earned", `${fmt(gain)} coins`]],
    buttons: [{ label: "Collect", color: "green", icon: "checkmark", sfx: "ui-confirm", onClick: () => {} }],
  });
  A.trophies.report("islands", { type: "offline", gain });
  save();
}

document.addEventListener("visibilitychange", () => { if (document.hidden) save(); else { last = performance.now(); offline(); } });
window.addEventListener("pagehide", save);
DK.pauseControls({ active: () => true, onPause: () => { closeSheet(); save(); }, onResume: () => { last = performance.now(); } });

window.__isl = { S, map, income, camera, offline, screenOf: (q, r) => { const v = hexPos(q, r).setY(0.2).project(camera); return [(v.x + 1) / 2 * window.innerWidth, (1 - v.y) / 2 * window.innerHeight]; }, build: (q, r, id) => build(map.get(key(q, r)), B[id]), B, save, ISL };

(async function main() {
  await document.fonts.load('32px "KFuture"').catch(() => {});
  await loadAll();
  buildWorld();
  resize();
  DK.loaded();
  DK.music("music", 0.3);
  refreshHud();
  offline();
  requestAnimationFrame(loop);
})();
