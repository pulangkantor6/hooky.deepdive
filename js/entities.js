// Pembuatan ikan/rintangan/boss dan fabrik mesh (GLB bila ada, prosedural bila tidak).
import * as THREE from './vendor/three.module.js';
import { clone as cloneSkinned } from './vendor/jsm/utils/SkeletonUtils.js';
import { EXTRAS } from './data.js';
import { currentConds, mapObj } from './state.js';
import { LANE, depthToY } from './scene.js';
import { buildFish, buildHook, buildOxygen, buildHazard, buildChest, buildCoin, buildBoat, mat } from './models.js';

export const SIZE_K = 0.028;           // ukuran data -> unit dunia
let models = {};                       // hasil preloadAll()
export const setModels = m => { models = m || {}; };

/** Bungkus GLB: normalisasi ukuran sehingga panjang terbesar = targetLen. */
function fitGLB(src, targetLen) {
  const o = cloneSkinned(src), box = new THREE.Box3().setFromObject(o), size = box.getSize(new THREE.Vector3());
  const k = targetLen / Math.max(size.x, size.y, size.z || 1, 0.0001), c = box.getCenter(new THREE.Vector3());
  o.position.sub(c); o.scale.multiplyScalar(k); o.position.multiplyScalar(k);
  const g = new THREE.Group(); g.add(o); return g;
}
const glb = (key, len) => models[key] ? fitGLB(models[key], len) : null;

export const makeFishMesh = (def, sizeW) => glb('fish/' + def.id, sizeW * 2.8) || buildFish(def, sizeW);
export const makeHookMesh = h => glb('hooks/' + h.id, 1.1) || buildHook(h.color);
export const makeOxygenMesh = () => glb('props/oxygen', 0.9) || buildOxygen();
export const makeChestMesh = () => glb('props/chest', 1.2) || buildChest();
export const makeCoinMesh = () => glb('props/coin', 0.8) || buildCoin();
export const makeBoatMesh = () => glb('props/boat', 2.2) || buildBoat();
export const makeHazardMesh = (def, cold) => glb('props/' + (cold ? 'ice' : def.id), 1.5) || buildHazard(def, cold);

function weightedPick(items, fn) {
  let tot = 0; const ws = items.map(i => { const w = Math.max(0.0001, fn(i)); tot += w; return w; });
  let r = Math.random() * tot;
  for (let i = 0; i < items.length; i++) { r -= ws[i]; if (r <= 0) return items[i]; }
  return items[items.length - 1];
}
const rx = (m = 0.4) => (Math.random() * 2 - 1) * (LANE - m);

/** Buat dunia untuk satu penyelaman. Mengembalikan array entity (mesh sudah ditambahkan ke `parent`). */
export function generateWorld(parent, maxD) {
  const out = [], map = mapObj(), cond = currentConds();
  const place = e => {
    e.mesh.position.set(e.x, depthToY(e.depth), e.z || 0);
    parent.add(e.mesh); out.push(e); return e;
  };

  // Ikan
  const fishCount = Math.floor(maxD / 10);
  for (let i = 0; i < fishCount; i++) {
    const d = 18 + Math.random() * Math.max(10, maxD - 34);
    let pool = map.fishPool.filter(f => (!f.only || cond[f.only]) && d >= f.minDepth * 0.7);
    if (!pool.length) pool = map.fishPool.filter(f => !f.only).slice(0, 1);
    const def = weightedPick(pool, f => (f.only ? 1.6 : f.rare ? 0.7 : 1.2) * (d >= f.minDepth ? 1.6 : 0.5));
    const golden = Math.random() < EXTRAS.goldenChance;
    const shown = golden ? { ...def, color: '#ffd23f', glow: true } : def;
    const sizeW = def.size * SIZE_K;
    place({
      type: 'fish', def, id: def.id, name: golden ? 'Golden ' + def.name : def.name, color: shown.color, rare: def.rare || golden, golden, glow: shown.glow,
      value: def.value * (golden ? EXTRAS.goldenMult : 1), sizeW, hitR: sizeW * 0.9,
      x: rx(), z: (Math.random() - 0.5) * 1.2, depth: d, dir: Math.random() < 0.5 ? 1 : -1, speed: 0.6 * def.speed,
      phase: Math.random() * 6, mesh: makeFishMesh(shown, sizeW), caught: false, comboMult: 1
    });
  }

  // Rintangan + gelembung O2
  const hz = Math.floor(maxD / 30);
  for (let i = 0; i < hz; i++) {
    const d = 32 + Math.random() * Math.max(10, maxD - 56), o2 = Math.random() < 0.35;
    const hdef = map.hazards[Math.floor(Math.random() * map.hazards.length)];
    place(o2
      ? { type: 'oxygen', x: rx(0.6), depth: d, dir: 1, speed: 0.25, hitR: 0.5, mesh: makeOxygenMesh(), collected: false }
      : { type: cond.cold ? 'ice' : 'hazard', x: rx(0.6), depth: d, dir: Math.random() < .5 ? 1 : -1, speed: 0.5, hitR: 0.65, mesh: makeHazardMesh(hdef, cond.cold), collected: false });
  }

  // Peti harta (bonus koin instan)
  for (let d = EXTRAS.chestEvery; d < maxD - 20; d += EXTRAS.chestEvery) {
    place({ type: 'chest', x: rx(0.8), depth: d + Math.random() * 30 - 15, dir: 1, speed: 0, hitR: 0.7, mesh: makeChestMesh(), collected: false });
  }
  return out;
}

/** Boss legendaris di dekat dasar tali. */
export function spawnBoss(parent, maxD) {
  const b = mapObj().boss, sizeW = b.size * SIZE_K;
  const e = {
    type: 'fish', boss: true, def: b, id: b.id, name: b.name, color: b.color, rare: true, glow: b.glow, value: b.value, sizeW, hitR: sizeW * 0.85,
    x: rx(1), z: 0, depth: Math.max(60, maxD - 14), dir: 1, speed: 0.9 * b.speed, phase: 0, mesh: makeFishMesh(b, sizeW), caught: false, comboMult: 1
  };
  e.mesh.position.set(e.x, depthToY(e.depth), 0); parent.add(e.mesh);
  return e;
}

export { mat };
