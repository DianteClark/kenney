/* Cube Pets Brawl – a little autobattler (Kenney Cube Pets). Landscape.
 * Shop between battles, merge copies to level pets up, then watch the team fight on its own. */
import * as THREE from "../../lib/three-bundle.js";
import { GLTFLoader } from "../../lib/three-bundle.js";

const A = window.Arcade, DK = window.DomKit, E = window.PetsEngine;
const store = A.store("pets");
A.requireOrientation("landscape");
const IDS = Object.keys(E.PETS);
const rng = Math.random;
let phase = "title";

// ---------------------------------------------------------------- three
const canvas = document.getElementById("view");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xbfe9ff);
const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
scene.add(new THREE.HemisphereLight(0xffffff, 0x88aa77, 1.7));
const sun = new THREE.DirectionalLight(0xffffff, 2.2);
sun.position.set(4, 10, 6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 8, bottom: -8, near: 1, far: 40 });
scene.add(sun);
// arena: a grass disc with a sandy ring and a centre line
const arena = new THREE.Group(); scene.add(arena);
const mat = (c) => new THREE.MeshLambertMaterial({ color: c });
const disc = new THREE.Mesh(new THREE.CylinderGeometry(9.5, 10, 0.4, 64), mat(0x8fd16f)); disc.position.y = -0.2; disc.receiveShadow = true; arena.add(disc);
const rim = new THREE.Mesh(new THREE.TorusGeometry(9.6, 0.25, 8, 64), mat(0xf2d49b)); rim.rotation.x = Math.PI / 2; arena.add(rim);
const ground = new THREE.Mesh(new THREE.CircleGeometry(60, 32), mat(0x6fbf5a)); ground.rotation.x = -Math.PI / 2; ground.position.y = -0.4; scene.add(ground);

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false); canvas.style.width = w + "px"; canvas.style.height = h + "px";
  camera.aspect = w / h;
  const span = Math.max((phase === "battle" ? 19.5 : 15) / camera.aspect, 6.2);
  const dist = span / (2 * Math.tan((camera.fov * Math.PI) / 360));
  // in the shop the team stands higher on screen to leave room for the cards
  const shopView = phase === "shop";
  camera.position.set(0, dist * 0.62, dist * 0.8);
  camera.lookAt(0, shopView ? 0.2 : 0.6, shopView ? -1.6 : -0.4);
  camera.updateProjectionMatrix();
}
window.addEventListener("resize", resize);

// ---------------------------------------------------------------- assets
const models = {}, clips = {}, thumbs = {};
async function loadAll() {
  const loader = new GLTFLoader();
  const sounds = Object.fromEntries(["buy", "sell", "merge", "levelup", "hit", "faint", "ability", "win", "lose", "champion", "roll", "music"].map((k) => [k, `assets/${k}.mp3`]));
  let done = 0; const total = IDS.length + 1;
  await Promise.all([...IDS.map((id) => new Promise((res) => loader.load(`assets/animal-${id}.glb`, (g) => {
    g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    models[id] = g.scene; clips[id] = g.animations; DK.progress(++done / total); res();
  }, undefined, () => { DK.progress(++done / total); res(); }))), DK.load(sounds).then(() => DK.progress(++done / total)), DK.loadUiSounds()]);
  // little portraits for the shop cards
  const tr = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  tr.setSize(160, 160); tr.outputColorSpace = THREE.SRGBColorSpace;
  const ts = new THREE.Scene(); ts.add(new THREE.HemisphereLight(0xffffff, 0x777777, 2.2));
  const tl = new THREE.DirectionalLight(0xffffff, 1.6); tl.position.set(2, 3, 4); ts.add(tl);
  const tc = new THREE.PerspectiveCamera(30, 1, 0.1, 20); tc.position.set(1.6, 1.9, 3.4); tc.lookAt(0, 0.55, 0);
  for (const id of IDS) {
    if (!models[id]) continue;
    const m = models[id].clone(); ts.add(m);
    tr.render(ts, tc); thumbs[id] = tr.domElement.toDataURL();
    ts.remove(m);
  }
  tr.dispose();
}

// ---------------------------------------------------------------- 3D pets
const actors = new Map();   // uid -> { obj, mixer, label, side }
const labels = DK.el("div"); labels.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:21";
function makeActor(p, side) {
  const g = new THREE.Group();
  const m = models[p.id] ? models[p.id].clone() : new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat(0xff00ff));
  g.add(m);
  g.rotation.y = side === 0 ? Math.PI / 2 : -Math.PI / 2;
  if (p.token) m.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = 0.75; } });
  scene.add(g);
  let mixer = null;
  if (clips[p.id] && clips[p.id].length) {
    mixer = new THREE.AnimationMixer(m);
    const idle = clips[p.id].find((c) => c.name === "idle");
    if (idle) mixer.clipAction(idle).setEffectiveTimeScale(0.8 + rng() * 0.4).play();
  }
  const label = DK.el("div");
  label.style.cssText = "position:fixed;transform:translate(-50%,-100%);display:flex;gap:4px;font:15px KFuture,sans-serif;color:#fff;white-space:nowrap";
  labels.appendChild(label);
  const a = { obj: g, model: m, mixer, label, side, p: Object.assign({}, p), y: 0 };
  actors.set(p.uid, a);
  paintLabel(a);
  return a;
}
function play(a, name, once) {
  if (!a.mixer || !clips[a.p.id]) return;
  const c = clips[a.p.id].find((x) => x.name === name); if (!c) return;
  const act = a.mixer.clipAction(c);
  act.reset(); act.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat); act.clampWhenFinished = !!once; act.fadeIn(0.1).play();
  if (once) setTimeout(() => act.fadeOut(0.2), c.duration * 1000);
}
const badge = (bg, v) => `<span style="min-width:24px;height:24px;padding:0 5px;border-radius:12px;background:${bg};display:inline-flex;align-items:center;justify-content:center;box-shadow:0 2px 0 rgba(0,0,0,.3)">${v}</span>`;
function paintLabel(a) {
  const p = a.p;
  a.label.innerHTML = badge("#e5534b", p.atk) + badge("#4cc26a", Math.max(0, p.hp)) + (p.lvl > 1 ? badge("#ffcf4a;color:#5a3a00", "L" + p.lvl) : "");
}
function removeActor(uid, fall) {
  const a = actors.get(uid); if (!a) return;
  actors.delete(uid);
  a.label.remove();
  if (!fall) { scene.remove(a.obj); return; }
  tweens.push({ t: 0, dur: 0.5, f: (k) => { a.obj.rotation.z = (a.side === 0 ? 1 : -1) * k * 1.6; a.obj.position.y = -k * 0.6; a.obj.scale.setScalar(1 - k * 0.5); }, done: () => scene.remove(a.obj) });
}
function clearActors() { [...actors.keys()].forEach((u) => removeActor(u, false)); }
const slotX = (side, i) => (side === 0 ? -1.4 - i * 1.75 : 1.4 + i * 1.75);
function placeTeam(team, side, animate) {
  team.forEach((p, i) => {
    let a = actors.get(p.uid);
    const fresh = !a;
    if (!a) a = makeActor(p, side);
    a.p = Object.assign({}, p); paintLabel(a);
    const tx = slotX(side, i);
    if (fresh) { a.obj.position.set(tx, 0, 0); if (animate) { a.obj.scale.setScalar(0.01); tweens.push({ t: 0, dur: 0.35, f: (k) => a.obj.scale.setScalar(Math.max(0.01, k * (1 + Math.sin(k * Math.PI) * 0.2))) }); } }
    else if (Math.abs(a.obj.position.x - tx) > 0.01) { const x0 = a.obj.position.x; tweens.push({ t: 0, dur: 0.3, f: (k) => { a.obj.position.x = x0 + (tx - x0) * k; a.obj.position.y = Math.sin(k * Math.PI) * 0.3; } }); }
  });
}

// tiny tween runner
const tweens = [];
function stepTweens(dt) {
  for (let i = tweens.length - 1; i >= 0; i--) {
    const tw = tweens[i]; tw.t += dt;
    const k = Math.min(1, tw.t / tw.dur);
    tw.f(k);
    if (k >= 1) { tweens.splice(i, 1); if (tw.done) tw.done(); }
  }
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms / speed));
let speed = 1;

// floating numbers over a pet
function floatOver(uid, text, color) {
  const a = actors.get(uid); if (!a) return;
  const v = a.obj.position.clone().setY(1.9).project(camera);
  const el = DK.el("div");
  el.style.cssText = `position:fixed;left:${(v.x + 1) / 2 * innerWidth}px;top:${(1 - v.y) / 2 * innerHeight}px;transform:translate(-50%,-50%);z-index:23;font:26px KFuture,sans-serif;color:${color};text-shadow:0 3px 0 rgba(0,0,0,.4);pointer-events:none;transition:transform .8s ease-out,opacity .8s`;
  el.textContent = text; DK.layer.appendChild(el);
  requestAnimationFrame(() => { el.style.transform = "translate(-50%,-180%)"; el.style.opacity = 0; });
  setTimeout(() => el.remove(), 850);
}

// ---------------------------------------------------------------- run state
let R = null;              // { round, lives, wins, coins, team: [5 slots], shop: [ids], lost }
const saveRun = () => store.set("run", R);
function newRun() {
  R = { round: 1, lives: E.LIVES, wins: 0, coins: E.COINS, team: [null, null, null, null, null], shop: E.rollShop(1, rng), lost: 0, seed: (Math.random() * 1e9) | 0 };
  store.set("runs", store.get("runs", 0) + 1);
  saveRun();
}

// ---------------------------------------------------------------- shop UI
const ui = DK.el("div"); ui.style.cssText = "position:fixed;inset:0;z-index:22;pointer-events:none;font-family:KFuture,sans-serif;color:#fff";
const top = DK.el("div", "dk-hud");
const chips = DK.el("div"); chips.style.cssText = "display:flex;gap:8px;flex-wrap:wrap";
const chipRound = DK.el("div", "dk-chip"), chipLives = DK.el("div", "dk-chip"), chipWins = DK.el("div", "dk-chip"), chipCoins = DK.el("div", "dk-chip");
chips.append(chipRound, chipLives, chipWins, chipCoins); top.appendChild(chips);
const card = (w) => { const c = DK.el("button"); c.style.cssText = `position:relative;width:${w}px;height:${w * 1.12}px;border:0;border-radius:14px;background:rgba(255,255,255,.88);box-shadow:0 5px 0 rgba(0,0,0,.18);padding:0;cursor:pointer;pointer-events:auto;transition:transform .12s, box-shadow .12s`; return c; };
const teamRow = DK.el("div"); teamRow.style.cssText = "position:fixed;left:50%;transform:translateX(-50%);display:flex;flex-direction:row-reverse;gap:10px;bottom:calc(max(12px,env(safe-area-inset-bottom)) + 182px);pointer-events:none";
const shopRow = DK.el("div"); shopRow.style.cssText = "position:fixed;left:max(14px,env(safe-area-inset-left));bottom:max(12px,env(safe-area-inset-bottom));display:flex;gap:8px;align-items:flex-end;pointer-events:none";
const shopLabel = DK.el("div"); shopLabel.style.cssText = "position:fixed;left:max(18px,env(safe-area-inset-left));font-size:13px;letter-spacing:1px;text-shadow:0 2px 0 rgba(0,0,0,.3)";
shopLabel.textContent = "SHOP · 3 coins each";
const actions = DK.el("div"); actions.style.cssText = "position:fixed;right:max(14px,env(safe-area-inset-right));bottom:max(12px,env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:8px;align-items:stretch;pointer-events:auto";
const info = DK.el("div"); info.style.cssText = "position:fixed;left:50%;transform:translateX(-50%);top:calc(max(12px,env(safe-area-inset-top)) + 54px);max-width:min(70vw,560px);padding:8px 14px;border-radius:14px;background:rgba(16,19,38,.82);font:14px system-ui,sans-serif;text-align:center;pointer-events:auto;display:none;align-items:center;gap:10px";
const btnRoll = DK.button("Reroll  1", { color: "blue", icon: "return", small: true, sfx: false, onClick: () => reroll() });
const btnFight = DK.button("Battle!", { color: "green", icon: "right", sfx: "ui-confirm", onClick: () => startBattle() });
actions.append(btnRoll, btnFight);
ui.append(top, teamRow, shopLabel, shopRow, actions, info);

let sel = null;   // { from: "shop"|"team", i }
// merge progress toward the next level: 1 copy for level 2, 2 more for level 3
const pips = (p) => (p.lvl === 1 ? "○" : "●".repeat(p.xp - 1) + "○".repeat(3 - p.xp));
function cardInner(c, id, p, price) {
  const P = E.PETS[id];
  c.innerHTML = `<img src="${thumbs[id] || ""}" alt="" style="width:100%;height:78%;object-fit:contain;pointer-events:none">` +
    `<div style="position:absolute;left:4px;bottom:4px;display:flex;gap:3px;font:13px KFuture,sans-serif;color:#fff">${badge("#e5534b", p ? p.atk : P.atk)}${badge("#4cc26a", p ? p.hp : P.hp)}</div>` +
    (p && p.lvl > 1 ? `<div style="position:absolute;right:4px;top:4px;font:12px KFuture,sans-serif">${badge("#ffcf4a;color:#5a3a00", "L" + p.lvl)}</div>` : "") +
    (p && p.lvl < 3 ? `<div style="position:absolute;right:6px;bottom:7px;font:10px system-ui,sans-serif;color:#5a6aa0;letter-spacing:1px">${pips(p)}</div>` : "") +
    (price ? `<div style="position:absolute;right:4px;top:4px;font:13px KFuture,sans-serif">${badge("#ffcf4a;color:#5a3a00", price)}</div>` : "") +
    `<div style="position:absolute;left:0;right:0;top:-18px;font:12px KFuture,sans-serif;color:#fff;text-shadow:0 2px 0 rgba(0,0,0,.4)">T${P.tier}</div>`;
}
function renderShop() {
  // cards fit both the width (5 team slots + actions) and short landscape heights (two rows of cards)
  const W = Math.floor(Math.min(96, Math.max(54, (innerWidth - 260) / 7.2), (innerHeight - 150) / 2.55));
  const shopH = Math.round(W * 0.92 * 1.12);
  teamRow.style.bottom = `calc(max(12px,env(safe-area-inset-bottom)) + ${shopH + 34}px)`;
  shopLabel.style.bottom = `calc(max(12px,env(safe-area-inset-bottom)) + ${shopH + 6}px)`;
  chipRound.innerHTML = `ROUND <b>${R.round}</b>`;
  chipLives.innerHTML = `LIVES <b>${"♥".repeat(R.lives)}</b>`;
  chipWins.innerHTML = `WINS <b>${R.wins}</b>/${E.WINS}`;
  chipCoins.innerHTML = `COINS <b style="color:#ffcf4a">${R.coins}</b>`;
  teamRow.innerHTML = "";
  R.team.forEach((p, i) => {
    const c = card(W);
    if (p) cardInner(c, p.id, p); else { c.style.background = "rgba(255,255,255,.28)"; c.style.boxShadow = "inset 0 0 0 3px rgba(255,255,255,.55)"; c.innerHTML = `<span style="font:13px KFuture,sans-serif;color:#fff">${i === 0 ? "FRONT" : ""}</span>`; }
    if (sel && sel.from === "team" && sel.i === i) { c.style.transform = "translateY(-8px)"; c.style.boxShadow = "0 0 0 4px #ffcf4a, 0 8px 0 rgba(0,0,0,.2)"; }
    c.addEventListener("click", (e) => { e.stopPropagation(); tapTeam(i); });
    teamRow.appendChild(c);
  });
  shopRow.innerHTML = "";
  R.shop.forEach((id, i) => {
    const c = card(W * 0.92);
    if (!id) { c.style.visibility = "hidden"; }
    else cardInner(c, id, null, E.PRICE);
    if (sel && sel.from === "shop" && sel.i === i) { c.style.transform = "translateY(-8px)"; c.style.boxShadow = "0 0 0 4px #ffcf4a, 0 8px 0 rgba(0,0,0,.2)"; }
    c.addEventListener("click", (e) => { e.stopPropagation(); tapShop(i); });
    shopRow.appendChild(c);
  });
  btnRoll.style.opacity = R.coins >= E.REROLL ? 1 : 0.5;
  btnFight.style.opacity = R.team.some(Boolean) ? 1 : 0.5;
  renderInfo();
  // the 3D team mirrors the slots
  const live = R.team.map((p, i) => (p ? Object.assign({}, p, { slot: i }) : null)).filter(Boolean);
  [...actors.keys()].forEach((u) => { if (!live.some((p) => p.uid === u)) removeActor(u, false); });
  live.forEach((p) => {
    let a = actors.get(p.uid);
    if (!a) { a = makeActor(p, 0); a.obj.scale.setScalar(0.01); tweens.push({ t: 0, dur: 0.35, f: (k) => a.obj.scale.setScalar(Math.max(0.01, k * (1 + Math.sin(k * Math.PI) * 0.2))) }); }
    a.p = Object.assign({}, p); paintLabel(a); a.label.style.display = "none";
    const tx = slotX(0, p.slot) + 4.6;
    a.obj.position.set(tx, 0, -3.2); a.obj.rotation.y = 0.45; // face the camera while shopping
  });
}
function renderInfo() {
  info.innerHTML = "";
  if (!sel) { info.style.display = "none"; return; }
  info.style.display = "flex";
  const id = sel.from === "shop" ? R.shop[sel.i] : R.team[sel.i] && R.team[sel.i].id;
  if (!id) { info.style.display = "none"; return; }
  const P = E.PETS[id];
  const tx = DK.el("div"); tx.innerHTML = `<b style="font-family:KFuture,sans-serif;font-size:16px">${P.name}</b> <span style="opacity:.8">· tier ${P.tier}</span><br>${P.desc}`;
  info.appendChild(tx);
  if (sel.from === "shop") {
    const has = R.team.find((p) => p && p.id === id);
    info.appendChild(DK.button(has ? "Merge" : "Buy", { small: true, color: R.coins >= E.PRICE ? "green" : "grey", sfx: false, onClick: () => buy(sel.i, has ? R.team.indexOf(has) : R.team.findIndex((p) => !p)) }));
  } else {
    const p = R.team[sel.i];
    info.appendChild(DK.button(`Sell +${p.lvl}`, { small: true, color: "red", sfx: false, onClick: () => sell(sel.i) }));
  }
}
function tapShop(i) {
  if (!R.shop[i]) return;
  DK.sfx("ui-tap");
  sel = sel && sel.from === "shop" && sel.i === i ? null : { from: "shop", i };
  renderShop();
}
function tapTeam(i) {
  if (sel && sel.from === "shop") {
    const id = R.shop[sel.i], p = R.team[i];
    if (!p || p.id === id) return buy(sel.i, i);
    DK.toast("Pick an empty slot", `or a ${E.PETS[id].name} to merge`, 1200); return;
  }
  if (sel && sel.from === "team") {
    if (sel.i !== i) { // move / swap
      const t = R.team; [t[sel.i], t[i]] = [t[i], t[sel.i]];
      DK.sfx("ui-select"); sel = null; saveRun(); renderShop(); return;
    }
    sel = null; renderShop(); return;
  }
  if (!R.team[i]) return;
  DK.sfx("ui-tap");
  sel = { from: "team", i };
  renderShop();
}
function buy(si, ti) {
  const id = R.shop[si];
  if (!id) return;
  if (R.coins < E.PRICE) { DK.sfx("ui-error"); DK.toast("Not enough coins", null, 900); return; }
  if (ti < 0) { DK.sfx("ui-error"); DK.toast("Team is full", "Sell a pet or merge a copy", 1300); return; }
  const p = R.team[ti];
  R.coins -= E.PRICE; R.shop[si] = null; sel = null;
  if (p && p.id === id) {
    const up = E.merge(p);
    DK.sfx(up ? "levelup" : "merge", { volume: 0.8 });
    if (up) { DK.toast(`${E.PETS[id].name} reached level ${p.lvl}!`, null, 1200); A.trophies.report("pets", { type: "level", lvl: p.lvl }); }
    E.onBuy(R.team, p);
  } else {
    const np = E.make(id);
    R.team[ti] = np;
    DK.sfx("buy", { volume: 0.7 });
    if (E.onBuy(R.team, np)) DK.toast(E.PETS[id].desc.split(": ")[1], null, 1200);
  }
  A.vibrate(10);
  saveRun(); renderShop();
  const n = R.team.filter(Boolean).length;
  if (n >= 5) A.trophies.report("pets", { type: "team", size: n });
}
function sell(i) {
  const p = R.team[i]; if (!p) return;
  R.coins += p.lvl; R.team[i] = null; sel = null;
  DK.sfx("sell", { volume: 0.7 });
  saveRun(); renderShop();
}
function reroll() {
  if (R.coins < E.REROLL) { DK.sfx("ui-error"); return; }
  R.coins -= E.REROLL; R.shop = E.rollShop(R.round, rng); sel = null;
  DK.sfx("roll", { volume: 0.6 });
  saveRun(); renderShop();
}
document.addEventListener("click", () => { if (phase === "shop" && sel) { sel = null; renderShop(); } });

// ---------------------------------------------------------------- battle
const caption = DK.el("div");
caption.style.cssText = "position:fixed;left:50%;top:calc(max(12px,env(safe-area-inset-top)) + 58px);transform:translateX(-50%);z-index:23;font:20px KFuture,sans-serif;color:#fff;text-shadow:0 3px 0 rgba(0,0,0,.35);white-space:nowrap;pointer-events:none;transition:opacity .2s";
const speedBtn = DK.button("x1", { small: true, color: "grey", sfx: "ui-toggle", onClick: () => { speed = speed === 1 ? 2.2 : 1; speedBtn.lastChild.textContent = speed === 1 ? "x1" : "x2"; } });
speedBtn.style.cssText += ";position:fixed;right:max(14px,env(safe-area-inset-right));bottom:max(14px,env(safe-area-inset-bottom));z-index:23;pointer-events:auto";

async function startBattle() {
  if (phase !== "shop" || !R.team.some(Boolean)) return;
  phase = "battle"; sel = null;
  resize();
  ui.remove(); DK.layer.append(caption, speedBtn); caption.textContent = "";
  clearActors();
  const mine = R.team.filter(Boolean);
  const foe = E.enemyTeam(R.round, R.seed + R.round * 977);
  const res = E.battle(mine, foe, R.seed + R.round);
  placeTeam(mine, 0, false); placeTeam(foe, 1, true);
  DK.sfx("roll", { volume: 0.5, rate: 0.8 });
  await wait(700);
  for (const st of res.log) await showStep(st);
  await wait(400);
  endBattle(res.result);
}
async function showStep(st) {
  if (st.text) { caption.textContent = st.text; caption.style.opacity = 1; }
  if (st.kind === "clash") {
    const a = actors.get(st.a), b = actors.get(st.b);
    [a, b].forEach((x, k) => {
      if (!x) return;
      const x0 = x.obj.position.x, dir = k === 0 ? 1 : -1;
      tweens.push({ t: 0, dur: 0.32, f: (q) => { x.obj.position.x = x0 + dir * Math.sin(q * Math.PI) * 0.7; } });
    });
    await wait(170);
    DK.sfx("hit", { volume: 0.6, rate: 0.9 + Math.random() * 0.3 });
    A.vibrate(8);
    (st.hits || []).forEach((h) => floatOver(h.uid, "-" + h.n, "#ff6b6b"));
    syncStats(st);
    await wait(380);
  } else if (st.kind === "ability") {
    const a = actors.get(st.uid);
    if (a) { play(a, "gesture-positive", true); const y0 = a.obj.position.y; tweens.push({ t: 0, dur: 0.3, f: (q) => { a.obj.position.y = y0 + Math.sin(q * Math.PI) * 0.5; } }); }
    DK.sfx("ability", { volume: 0.55 });
    (st.hits || []).forEach((h) => floatOver(h.uid, "-" + h.n, "#ff6b6b"));
    syncStats(st);
    await wait(650);
  } else if (st.kind === "faint") {
    const alive = new Set(st.teams[0].concat(st.teams[1]).map((p) => p.uid));
    let any = false;
    for (const u of [...actors.keys()]) if (!alive.has(u)) { removeActor(u, true); any = true; }
    if (any) { DK.sfx("faint", { volume: 0.6 }); await wait(380); }
    placeTeam(st.teams[0], 0, true); placeTeam(st.teams[1], 1, true);
    syncStats(st);
    await wait(any ? 300 : 60);
  } else if (st.kind === "intro") { caption.textContent = `Round ${R.round}`; await wait(500); }
  else if (st.kind === "end") { await wait(200); }
}
function syncStats(st) {
  for (let s = 0; s < 2; s++) st.teams[s].forEach((p) => { const a = actors.get(p.uid); if (a) { a.p = Object.assign({}, p); paintLabel(a); } });
}
function endBattle(result) {
  phase = "result";
  caption.remove(); speedBtn.remove();
  const win = result === "win", lose = result === "lose";
  if (win) R.wins++; else if (lose) { R.lives--; R.lost++; }
  DK.sfx(win ? "win" : lose ? "lose" : "roll", { volume: 0.8 });
  actors.forEach((a) => play(a, a.side === 0 ? (win ? "dance" : "gesture-negative") : (win ? "gesture-negative" : "dance"), false));
  A.trophies.report("pets", { type: "battle", result, round: R.round, wins: R.wins, team: R.team.filter(Boolean).length });
  const over = R.wins >= E.WINS || R.lives <= 0;
  if (over) return endRun();
  saveRun();
  DK.results({
    title: win ? "Victory!" : lose ? "Defeat" : "Draw",
    lines: [["Wins", `${R.wins} / ${E.WINS}`], ["Lives", "♥".repeat(R.lives) || "–"]],
    buttons: [{ label: "Next round", color: "green", icon: "right", sfx: "ui-confirm", onClick: () => nextRound() }],
  });
}
function nextRound() {
  R.round++; R.coins = E.COINS; R.shop = E.rollShop(R.round, rng);
  saveRun();
  enterShop();
}
function endRun() {
  const champ = R.wins >= E.WINS;
  store.set("run", null);
  const newBest = store.best("best", R.wins);
  if (champ) store.set("crowns", store.get("crowns", 0) + 1);
  A.trophies.report("pets", { type: "run", champion: champ, wins: R.wins, flawless: champ && R.lost === 0, rounds: R.round });
  DK.sfx(champ ? "champion" : "lose", { volume: 0.9 });
  setTimeout(() => DK.results({
    title: champ ? "Champions!" : "Run over",
    stars: champ ? (R.lost === 0 ? 3 : R.lost <= 2 ? 2 : 1) : null,
    badge: champ ? "Your pets won 10 battles!" : newBest ? "New best run!" : null,
    lines: [["Wins", `${R.wins} / ${E.WINS}`], ["Rounds", String(R.round)], ["Best", `${store.get("best", 0)} wins`]],
    buttons: [
      { label: "New run", color: "green", icon: "return", sfx: "ui-confirm", onClick: () => { newRun(); enterShop(); } },
      { label: "Menu", color: "blue", icon: "menuGrid", onClick: () => { clearActors(); showTitle(); } },
    ],
  }), 600);
}

// ---------------------------------------------------------------- title & flow
let titleEl = null;
function showTitle() {
  phase = "title";
  resize();
  ui.remove(); caption.remove(); speedBtn.remove();
  clearActors();
  // a few pets mill about behind the menu
  ["cat", "dog", "panda", "fox", "bunny"].forEach((id, i) => { const a = makeActor(E.make(id), i % 2); a.label.style.display = "none"; a.obj.position.set(-5 + i * 2.5, 0, -1.5 + (i % 2)); a.obj.rotation.y = (i % 2 ? -1 : 1) * 0.6; play(a, i % 2 ? "dance" : "idle"); });
  titleEl = DK.el("div", "dk-title");
  const best = store.get("best", 0), crowns = store.get("crowns", 0);
  titleEl.innerHTML = `<h1>CUBE PETS BRAWL</h1><p>Build a team, merge pets, win ${E.WINS} battles${best ? ` · Best ${best} wins` : ""}${crowns ? ` · Crowns ${crowns}` : ""}</p>`;
  const saved = store.get("run", null);
  if (saved) titleEl.appendChild(DK.button(`Continue (round ${saved.round})`, { color: "green", icon: "right", sfx: "ui-confirm", onClick: () => { R = saved; startFromTitle(); } }));
  titleEl.appendChild(DK.button(saved ? "New run" : "Start", { color: saved ? "blue" : "green", icon: saved ? "plus" : "right", sfx: "ui-confirm", onClick: () => { newRun(); startFromTitle(); } }));
  const how = DK.el("p"); how.style.fontSize = "15px"; how.textContent = "Tap a pet in the shop, then a slot. Buy a copy to merge and level up.";
  titleEl.appendChild(how);
  const cl = DK.el("div", "dk-corner l"); cl.appendChild(DK.button("", { square: true, icon: "home", sfx: "ui-back", onClick: () => A.home() }));
  const cr = DK.el("div", "dk-corner r"); cr.append(DK.toggle("sound"), DK.toggle("music"));
  titleEl.append(cl, cr);
  document.body.appendChild(titleEl);
}
function startFromTitle() {
  if (titleEl) { titleEl.remove(); titleEl = null; }
  clearActors();
  enterShop();
}
function enterShop() {
  phase = "shop"; sel = null;
  resize();
  clearActors();
  DK.layer.append(ui);
  renderShop();
  if (R.round === 1 && !R.team.some(Boolean)) DK.toast("Tap a pet, then Buy", "You have 10 coins each round", 2200);
}

DK.pauseControls({ active: () => phase === "shop" || phase === "battle", onRestart: null });

// ---------------------------------------------------------------- loop
let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!DK.isPaused()) {
    stepTweens(dt * speed);
    actors.forEach((a) => {
      if (a.mixer) a.mixer.update(dt * (phase === "battle" ? speed : 1));
      const v = a.obj.position.clone().setY(1.75).project(camera);
      a.label.style.left = (v.x + 1) / 2 * innerWidth + "px"; a.label.style.top = (1 - v.y) / 2 * innerHeight + "px";
    });
  }
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}
window.addEventListener("resize", () => { if (phase === "shop") renderShop(); });

window.__pets = { get R() { return R; }, newRun, enterShop, startBattle, buy, E, get phase() { return phase; } };

(async function main() {
  await document.fonts.load('32px "KFuture"').catch(() => {});
  await loadAll();
  resize();
  DK.layer.appendChild(labels);
  DK.loaded();
  DK.music("music", 0.3);
  showTitle();
  requestAnimationFrame(loop);
})();
