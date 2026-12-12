// Logika utama: fase AIM → DIVING → REELING → SURFACING → SUMMARY.
import * as THREE from './vendor/three.module.js';
import { CFG, TIMES, WEATHERS, HOOKS, EXTRAS } from './data.js';
import {
  state, saveGame, mapObj, getMaxDepth, getMaxCapacity, getMaxEnergy, getLanternRadius, newBounty,
  canCast, spendCastEnergy, bumpStat, tickEnergy
} from './state.js';
import { SFX, vibrate, initAudio } from './audio.js';
import { createScene, LANE, DS, depthToY } from './scene.js';
import { generateWorld, spawnBoss, makeHookMesh, makeBoatMesh, makeCoinMesh } from './entities.js';
import * as ui from './ui.js';
import { isYT } from './state.js';

export const G = { phase: 'AIM', S: null, pendingEarnings: 0, bountyEarned: 0, paused: false };
const hook = {
  x: 0, targetX: 0, depth: 0, peakDepth: 0, maxDepth: 300, energy: 100, maxEnergy: 100, capacity: 4, full: false,
  caughtFish: [], trail: [], trailAcc: 0, invuln: 0, boost: 0, slow: 0, frenzy: 0, combo: 0, comboT: 0, maxCombo: 0,
  expr: 'happy', oxygen: 0, perfect: false, rareCount: 0, bossCaught: false
};
G.hook = hook;

let S, canvas, container;
let entities = [], surfacing = [], shake = 0, aimAngle = 0, aimDir = 1, hookMesh = null, hookMeshId = '';
let boat, rod, line, convoy = new THREE.Group(), world = new THREE.Group(), bossEnt = null, bossWarned = false;
let dragging = false, dragStart = 0, dragTarget = 0, lastCastT = 0;
const keys = { l: false, r: false };
const lastSync = { t: 0 };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const hookY = () => depthToY(hook.depth);
const conds = () => ({ time: TIMES[state.timeIndex], weather: WEATHERS[state.weatherIndex] });

/* ---------- Setup ---------- */
export function initGame(cv, ct) {
  canvas = cv; container = ct;
  S = G.S = createScene(canvas, container);
  S.scene.add(world, convoy);

  boat = makeBoatMesh(); boat.position.set(2.2, 0.1, -0.5); S.scene.add(boat);
  rod = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.06, 3.2, 6), new THREE.MeshStandardMaterial({ color: 0xd97706 }));
  S.scene.add(rod);
  line = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 }));
  line.frustumCulled = false; S.scene.add(line);

  applyEnv();
  bindInput();
  window.addEventListener('resize', () => S.resize());
  window.addEventListener('orientationchange', () => setTimeout(() => S.resize(), 200));
  ensureHookMesh();
  toAim();
  return G;
}

export function applyEnv() {
  const { time, weather } = conds();
  S.setEnv(mapObj(), time, weather.id);
  S.setMaxDepth(getMaxDepth());
}

function ensureHookMesh() {
  if (hookMesh && hookMeshId === state.equippedHook) return;
  if (hookMesh) S.scene.remove(hookMesh);
  const h = HOOKS.find(x => x.id === state.equippedHook) || HOOKS[0];
  hookMesh = makeHookMesh(h); hookMeshId = h.id; S.scene.add(hookMesh);
}
export const refreshHook = ensureHookMesh;

/* ---------- Input ---------- */
const worldPerPx = () => (S.visH * S.camera.aspect) / Math.max(1, container.clientWidth);

function bindInput() {
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('pointerdown', e => {
    e.preventDefault(); initAudio();
    try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
    if (G.phase === 'AIM') startDive();
    else if (G.phase === 'DIVING' || G.phase === 'REELING') { dragging = true; dragStart = e.clientX; dragTarget = hook.targetX; }
  });
  canvas.addEventListener('pointermove', e => {
    if (!dragging) return;
    hook.targetX = clamp(dragTarget + (e.clientX - dragStart) * worldPerPx() * 1.25, -LANE, LANE);
  });
  const stop = e => { dragging = false; try { canvas.releasePointerCapture(e.pointerId); } catch (_) {} };
  canvas.addEventListener('pointerup', stop); canvas.addEventListener('pointercancel', stop);
  addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.l = true;
    else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.r = true;
    else if ((e.code === 'Space' || e.key === 'Enter') && !e.repeat) {
      if (G.phase === 'AIM') { e.preventDefault(); initAudio(); startDive(); }
      else if (G.phase === 'SUMMARY') { e.preventDefault(); collectEarnings(); }
    }
  });
  addEventListener('keyup', e => {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') keys.l = false;
    if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') keys.r = false;
  });
  document.getElementById('collect-btn').addEventListener('click', collectEarnings);
}

/* ---------- Alur ---------- */
function say(text) {
  const p = S.project(hook.x, hookY() + 0.9);
  ui.floatText(text, p.x, p.y, '#ffffff');
}

function toAim() {
  G.phase = 'AIM';
  clearWorld();
  hook.depth = 0; hook.x = 0; hook.targetX = 0; hook.expr = 'happy';
  ui.showMode('aim'); ui.updateCastPrompt(); ui.updateCastEnergy(); ui.updateHUD(0); ui.renderPanel();
  refreshHook(); applyEnv();
}

function clearWorld() {
  [...world.children].forEach(c => world.remove(c));
  [...convoy.children].forEach(c => convoy.remove(c));
  entities = []; surfacing = []; bossEnt = null; bossWarned = false;
}

export function startDive() {
  if (G.phase !== 'AIM') return;
  if (!canCast()) { SFX.deny(); ui.showEmptyEnergy(); return; }
  spendCastEnergy();
  G.phase = 'DIVING';
  ui.showMode('dive');

  const perfect = Math.abs(aimAngle) < CFG.perfectWindow;
  hook.x = Math.sin(aimAngle) * LANE * 0.7; hook.targetX = hook.x;
  hook.depth = 0; hook.peakDepth = 0; hook.maxDepth = getMaxDepth();
  hook.maxEnergy = getMaxEnergy(); hook.energy = hook.maxEnergy; hook.capacity = getMaxCapacity();
  hook.full = false; hook.caughtFish = []; hook.trail = []; hook.trailAcc = 0;
  hook.invuln = perfect ? CFG.perfectInvuln : 0.35; hook.boost = perfect ? 1.2 : 0; hook.slow = 0; hook.frenzy = 0;
  hook.combo = 0; hook.comboT = 0; hook.maxCombo = 0; hook.expr = 'focus'; hook.oxygen = 0; hook.rareCount = 0; hook.bossCaught = false;
  hook.perfect = perfect; dragging = false;

  if (perfect) { SFX.superCast(); say('SUPER DIVE! ⚡'); bumpStat('perfect'); state.totals.perfect++; }
  else { SFX.cast(); say(state.castCount === 0 ? 'Geser jari ◀ ▶' : 'Menyelam!'); }

  clearWorld();
  entities = generateWorld(world, hook.maxDepth);
  if (Math.random() < 0.4) bossEnt = spawnBoss(world, hook.maxDepth);   // boss muncul 40% per lemparan
  if (bossEnt) entities.push(bossEnt);
  ui.updateDiveHUD(hook);
}

function reelUp(msg) {
  if (G.phase !== 'DIVING') return;
  G.phase = 'REELING'; hook.expr = 'rich'; say(msg);
}

function startSurfacing() {
  if (G.phase === 'SURFACING' || G.phase === 'SUMMARY') return;
  G.phase = 'SURFACING'; dragging = false; hook.depth = 0;
  ui.showMode('summary');
  if (!hook.caughtFish.length) { finishRun(); return; }
  const n = hook.caughtFish.length;
  const target = unproject(70, 36);
  hook.caughtFish.forEach((f, i) => {
    const m = f.mesh; convoy.remove(m); S.scene.add(m);
    const spread = (i - (n - 1) / 2) * 0.55;
    m.position.set(clamp(hook.x + spread, -LANE, LANE), 0.2, 0.5); m.rotation.set(0, 0, 0); m.scale.setScalar(1.15);
    surfacing.push({
      f, m, vx: (Math.random() - 0.5) * 2 + spread * 1.4, vy: 7 + Math.random() * 3, g: 14, age: 0, morphAt: Math.min(1.1, 0.55 + i * 0.12), coin: false, done: false, target
    });
  });
  S.burst(hook.x, 0, 40, 4);
}

function unproject(px, py) {
  const v = new THREE.Vector3((px / container.clientWidth) * 2 - 1, -(py / container.clientHeight) * 2 + 1, 0.5).unproject(S.camera);
  const dir = v.sub(S.camera.position).normalize();
  return S.camera.position.clone().add(dir.multiplyScalar(-S.camera.position.z / dir.z));
}

function finishRun() {
  if (G.phase === 'SUMMARY') return;
  G.phase = 'SUMMARY'; dragging = false;
  surfacing.forEach(s => S.scene.remove(s.m)); surfacing = [];
  const tm = TIMES[state.timeIndex].mult, grouped = {};
  let total = 0, rareN = 0;
  hook.caughtFish.forEach(f => {
    const val = Math.floor(f.value * (f.comboMult || 1) * tm);
    const k = f.name; grouped[k] = grouped[k] || { count: 0, sum: 0, tag: f.boss ? ' 👑' : f.golden ? ' ✨' : '' };
    grouped[k].count++; grouped[k].sum += val; total += val;
    state.caughtSpecies[f.id] = (state.caughtSpecies[f.id] || 0) + 1;
    if (f.rare) rareN++;
    if (state.bounty && f.id === state.bounty.fishId && state.bounty.progress < state.bounty.target) state.bounty.progress++;
  });
  state.totals.fish += hook.caughtFish.length;
  bumpStat('fish', hook.caughtFish.length); bumpStat('rare', rareN);
  if (hook.bossCaught) { bumpStat('boss'); state.totals.boss++; }
  bumpStat('maxDepth', Math.floor(hook.peakDepth)); bumpStat('combo', hook.maxCombo);
  bumpStat('oxygen', hook.oxygen);

  G.pendingEarnings = total; G.bountyEarned = 0;
  if (state.bounty && state.bounty.progress >= state.bounty.target) {
    G.bountyEarned = state.bounty.reward; G.pendingEarnings += G.bountyEarned; newBounty();
  }
  const peak = Math.floor(hook.peakDepth), record = peak > state.bestDepth;
  if (record) state.bestDepth = peak;
  ui.showSummary({ grouped, total: G.pendingEarnings, bountyBonus: G.bountyEarned, peak, record, extraNote: hook.perfect ? ' • ⚡ Perfect Cast' : '' });
  saveGame();
}

export function collectEarnings() {
  if (G.phase !== 'SUMMARY') return;
  SFX.coin();
  state.coins += G.pendingEarnings; state.lifetime += G.pendingEarnings;
  bumpStat('coins', G.pendingEarnings);
  G.pendingEarnings = 0; state.castCount++;
  if (state.castCount % 3 === 0) {
    state.timeIndex = (state.timeIndex + 1) % TIMES.length;
    if (Math.random() < 0.65) state.weatherIndex = (state.weatherIndex + 1) % WEATHERS.length;
  }
  saveGame();
  if (isYT()) { try { window.ytgame.engagement.sendScore({ value: Math.floor(state.lifetime) }); } catch (_) {} }
  ui.hideSummary(); toAim();
}

/* ---------- Update ---------- */
function updateEntity(e, dt, t) {
  e.x += e.dir * e.speed * dt;
  if (e.boss) e.x = clamp(e.x + Math.sin(t * 1.7) * 0.02, -LANE + 0.5, LANE - 0.5);
  if (e.x < -LANE + 0.3) { e.x = -LANE + 0.3; e.dir = 1; }
  if (e.x > LANE - 0.3) { e.x = LANE - 0.3; e.dir = -1; }
  if (e.type === 'fish') {
    e.mesh.rotation.y = e.dir > 0 ? 0 : Math.PI;
    const tail = e.mesh.userData && e.mesh.userData.tail; if (tail) tail.rotation.y = Math.sin(t * 8 + e.phase) * 0.45;
  } else if (e.type === 'oxygen') e.mesh.scale.setScalar(1 + Math.sin(t * 4 + e.x) * 0.08);
  else if (e.type === 'chest') e.mesh.rotation.y = Math.sin(t) * 0.3;
  else e.mesh.rotation.z = Math.sin(t * 1.5 + e.x) * 0.15;
}

function hitCheck(dt) {
  const hy = hookY(), reeling = G.phase === 'REELING';
  const bonusR = state.equippedHook === 'octopus' ? 0.5 : 0.28;
  const magnet = (state.equippedHook === 'magnet' || hook.frenzy > 0) && reeling && !hook.full;
  const magR = hook.frenzy > 0 ? 3.4 : 2.4;

  for (const e of entities) {
    if (e.caught || e.collected) continue;
    const ey = depthToY(e.depth), dy = ey - hy;
    if (Math.abs(dy) > 14) { e.mesh.visible = false; continue; }
    e.mesh.visible = true; e.mesh.position.set(e.x, ey, e.z || 0);
    const dx = e.x - hook.x, dist = Math.hypot(dx, dy);

    if (magnet && e.type === 'fish' && dist < magR) {
      e.x -= dx * 6 * dt; e.depth -= (e.depth - hook.depth) * 6 * dt;
    }
    if (dist >= e.hitR + bonusR) continue;

    if (G.phase === 'DIVING') {
      if (e.type === 'oxygen') {
        e.collected = true; e.mesh.visible = false; SFX.oxygen(); hook.oxygen++;
        hook.energy = Math.min(hook.maxEnergy, hook.energy + 25); say('+STAMINA!');
      } else if (e.type === 'chest') {
        e.collected = true; e.mesh.visible = false; SFX.gold();
        const bonus = Math.floor(30 + (hook.depth / hook.maxDepth) * 150 + Math.random() * 40);
        state.coins += bonus; state.lifetime += bonus; bumpStat('coins', bonus);
        const p = S.project(e.x, ey); ui.floatText(`📦 +${bonus}`, p.x, p.y, '#fbbf24'); ui.updateHUD(hook.depth); saveGame();
      } else if (e.type !== 'chest' && hook.invuln <= 0) {
        let dmg = e.type === 'fish' ? 18 : 32;
        if (state.equippedHook === 'samurai') dmg *= 0.5;
        SFX.hit(); vibrate(30); hook.energy -= dmg; hook.invuln = 0.5; hook.slow = 0.8; shake = 6; hook.expr = 'panic';
        const p = S.project(hook.x, hy); ui.floatText(`-${Math.round(dmg)}⚡`, p.x, p.y - 20, '#f43f5e');
        if (hook.energy <= 0) { hook.energy = 0; reelUp('Stamina habis! Naik!'); }
      }
    } else if (reeling && e.type === 'fish' && !hook.full && hook.caughtFish.length < hook.capacity) {
      e.caught = true; hook.combo++; hook.comboT = 2.2; hook.maxCombo = Math.max(hook.maxCombo, hook.combo);
      e.comboMult = 1 + Math.min(0.5, (hook.combo - 1) * 0.1);
      hook.caughtFish.push(e); SFX.catchFish(hook.combo); vibrate(12);
      if (e.golden) SFX.gold();
      if (e.boss) { hook.bossCaught = true; SFX.boss(); say('BOSS TERTANGKAP! 👑'); shake = 4; }
      ui.setCombo(hook.combo);
      if (hook.combo % 4 === 0 && hook.frenzy <= 0) { hook.frenzy = 2.5; SFX.frenzy(); say('FRENZY MAGNET! 🔥'); }
      const p = S.project(hook.x, hy); ui.floatText(`+${e.value}${e.golden ? ' ✨' : ''}`, p.x, p.y - 26, e.golden ? '#ffd23f' : '#fbbf24');
      e.mesh.scale.setScalar(0.6);
      world.remove(e.mesh); convoy.add(e.mesh); e.mesh.visible = true;
      if (hook.caughtFish.length >= hook.capacity) { hook.full = true; say('Penuh! Naik 2,5× 🚀'); }
    }
  }
}

function updateHookVisual(t) {
  ensureHookMesh();
  const hy = hookY();
  hookMesh.position.set(hook.x, hy, 0.3);
  hookMesh.rotation.z = clamp((hook.targetX - hook.x) * -0.25, -0.5, 0.5) + (G.phase === 'AIM' ? Math.sin(aimAngle) * 0.3 : 0);
  const u = hookMesh.userData;
  if (u && u.eyeL) {
    const sc = hook.expr === 'panic' ? 1.5 : 1;
    u.eyeL.scale.setScalar(sc); u.eyeR.scale.setScalar(sc);
    u.eyeL.position.x = -0.13 + clamp((hook.targetX - hook.x) * 0.03, -0.03, 0.03);
    u.eyeR.position.x = 0.13 + clamp((hook.targetX - hook.x) * 0.03, -0.03, 0.03);
    u.head.scale.setScalar(0.34 * (1 + (hook.frenzy > 0 ? Math.sin(t * 20) * 0.08 : 0)));
  }
  hookMesh.visible = G.phase !== 'SURFACING';

  // joran & tali
  const rodBase = new THREE.Vector3(boat.position.x - 0.2, boat.position.y + 0.3, boat.position.z);
  const tip = new THREE.Vector3(-0.4, 2.7, -0.2);
  rod.position.copy(rodBase).lerp(tip, 0.5);
  rod.rotation.z = Math.atan2(tip.x - rodBase.x, tip.y - rodBase.y) * -1;
  rod.scale.y = rodBase.distanceTo(tip) / 3.2;
  const p = line.geometry.attributes.position;
  p.setXYZ(0, tip.x, tip.y, tip.z); p.setXYZ(1, hook.x, hy + 0.35, 0.3); p.needsUpdate = true;
  line.visible = G.phase !== 'SURFACING' && G.phase !== 'SUMMARY';
  boat.position.y = 0.1 + Math.sin(t * 2) * 0.06; boat.rotation.z = Math.sin(t * 1.4) * 0.04;
}

function updateConvoy(t) {
  hook.caughtFish.forEach((f, i) => {
    const pos = hook.trail[Math.min(hook.trail.length - 1, (i + 1) * 7)] || { x: hook.x };
    f.mesh.position.set(pos.x + Math.sin(t * 6 + i) * 0.1, hookY() - 0.7 - i * 0.5, 0);
    f.mesh.rotation.set(0, 0, Math.PI / 2);
  });
}

export function update(dt, t) {
  if (G.paused) return;
  if (shake > 0) shake = Math.max(0, shake - dt * 25);
  ['invuln', 'boost', 'slow', 'frenzy'].forEach(k => { if (hook[k] > 0) hook[k] -= dt; });
  if (hook.comboT > 0) { hook.comboT -= dt; if (hook.comboT <= 0) { hook.combo = 0; ui.setCombo(0); } }

  const { time, weather } = conds();
  const diving = G.phase === 'DIVING' || G.phase === 'REELING';
  const mp = state.currentMap;
  const current = (mp === 'reef' && diving) ? Math.sin(hook.depth * 0.045) * 0.85 : 0;

  if (G.phase === 'SURFACING') {
    let all = true;
    surfacing.forEach(s => {
      if (s.done) return; all = false; s.age += dt;
      if (!s.coin) {
        s.m.position.x += s.vx * dt; s.m.position.y += s.vy * dt; s.vy -= s.g * dt;
        s.m.rotation.z = clamp(s.vy * 0.07, -1.1, 1.1);
        if (s.age >= s.morphAt) {
          s.coin = true; SFX.splashCoin(); const op = s.m.position.clone(); S.scene.remove(s.m); s.m = makeCoinMesh(); s.m.position.copy(op); S.scene.add(s.m);
        }
      } else {
        const k = Math.min(1, 5 * dt), m = s.m;
        m.position.x += (s.target.x - m.position.x) * k; m.position.y += (s.target.y - m.position.y) * k;
        m.rotation.y += dt * 9; m.scale.setScalar(0.9 + Math.sin(s.age * 16) * 0.12);
        if (Math.hypot(s.target.x - m.position.x, s.target.y - m.position.y) < 0.35) { s.done = true; S.scene.remove(m); }
      }
    });
    if (all) finishRun();
  } else if (G.phase === 'AIM') {
    const sp = weather.id === 'rain' ? 3.4 : 2.65;
    aimAngle += aimDir * sp * dt;
    if (aimAngle > 1.1) { aimAngle = 1.1; aimDir = -1; } else if (aimAngle < -1.1) { aimAngle = -1.1; aimDir = 1; }
    hook.x = Math.sin(aimAngle) * LANE * 0.7; hook.targetX = hook.x; hook.depth = 0;
    ui.updateAim(aimAngle);
    if (t - lastCastT > 1) { lastCastT = t; if (tickEnergy()) saveGame(); ui.updateCastEnergy(); }
  } else if (diving) {
    if (keys.l) hook.targetX = clamp(hook.targetX - 7 * dt, -LANE, LANE);
    if (keys.r) hook.targetX = clamp(hook.targetX + 7 * dt, -LANE, LANE);
    hook.x += (hook.targetX - hook.x) * Math.min(1, (state.equippedHook === 'classic' ? 11.5 : 9.8) * dt);
    if (current) hook.x = clamp(hook.x + current * dt, -LANE, LANE);

    hook.trailAcc += dt;
    while (hook.trailAcc >= 1 / 60) { hook.trail.unshift({ x: hook.x }); hook.trailAcc -= 1 / 60; }
    if (hook.trail.length > 260) hook.trail.length = 260;

    if (G.phase === 'DIVING') {
      let sp = hook.boost > 0 ? CFG.baseDive * 1.42 : CFG.baseDive;
      if (hook.slow > 0) sp *= 0.6;
      hook.depth += sp * dt; hook.peakDepth = Math.max(hook.peakDepth, hook.depth);
      if (bossEnt && !bossWarned && hook.depth > bossEnt.depth - 45) { bossWarned = true; SFX.boss(); ui.bossAlert(); }
      if (hook.depth >= hook.maxDepth) { hook.depth = hook.maxDepth; hook.peakDepth = hook.maxDepth; reelUp('Batas tali! Tarik! 🎣'); }
    } else {
      let sp = hook.frenzy > 0 ? CFG.baseReel * 1.25 : CFG.baseReel;
      if (hook.full) sp *= CFG.fullReelMult;                 // PENUH: naik 2,5x lebih cepat
      hook.depth -= sp * dt;
      if (hook.depth <= 0) { hook.depth = 0; startSurfacing(); }
    }
    entities.forEach(e => { if (!e.caught && !e.collected) updateEntity(e, dt, t); });
    if (G.phase !== 'SURFACING') hitCheck(dt);
    ui.updateDiveHUD(hook);
  }

  updateHookVisual(t);
  if (diving) updateConvoy(t);

  // atmosfer 3D
  const depthRatio = Math.min(1, hook.depth / Math.max(120, hook.maxDepth));
  const base = mp === 'abyss' ? 0.35 : mp === 'reef' ? 0.12 : 0.04;
  const dark = diving ? Math.min(0.92, Math.max(time.dark, base + depthRatio * 0.55)) : time.dark;
  S.updateAtmosphere(hook.depth, hook.maxDepth || 300, dark);
  S.setLantern(hook.x, hookY(), getLanternRadius(), dark > 0.15);
  S.follow(hookY(), shake, t);
  S.update(dt, t, diving);
  boat.visible = rod.visible = hook.depth < 60;
}

/* ---------- Loop ---------- */
let last = performance.now();
export function startLoop() {
  const frame = now => {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now;
    update(dt, now / 1000); S.render(); requestAnimationFrame(frame);
  };
  requestAnimationFrame(t => { last = t; frame(t); });
}
export const resetClock = () => { last = performance.now(); };
