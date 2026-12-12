// ============================================================
//  PATH ASET 3D — taruh file .glb di folder berikut.
//  Jika file tidak ada, game otomatis memakai model prosedural
//  (low-poly bawaan), jadi game tetap jalan tanpa aset apa pun.
//
//  Konvensi model (GLB, Y-up, satuan bebas — akan diskalakan otomatis):
//   - Ikan   : hadap ke +X (kepala di +X), ekor di -X.
//   - Kail   : titik pusat di tengah kepala, menghadap kamera (+Z).
//   - Props  : titik pusat di tengah objek.
//  Tips: pakai Draco/meshopt minimal; target < 300 KB per model.
// ============================================================
import { MAPS, HOOKS } from './data.js';
import { GLTFLoader } from './vendor/jsm/loaders/GLTFLoader.js';

export const ASSET_ROOT = 'assets/';

export const ASSET_PATHS = {
  fish: Object.fromEntries(
    MAPS.flatMap(m => [...m.fishPool, m.boss]).map(f => [f.id, `${ASSET_ROOT}models/fish/${f.id}.glb`])
  ),
  hooks: Object.fromEntries(HOOKS.map(h => [h.id, `${ASSET_ROOT}models/hooks/${h.id}.glb`])),
  props: {
    boat: `${ASSET_ROOT}models/props/boat.glb`,
    rod: `${ASSET_ROOT}models/props/rod.glb`,
    oxygen: `${ASSET_ROOT}models/props/oxygen.glb`,
    chest: `${ASSET_ROOT}models/props/chest.glb`,
    coin: `${ASSET_ROOT}models/props/coin.glb`,
    ice: `${ASSET_ROOT}models/props/ice.glb`,
    ...Object.fromEntries(MAPS.flatMap(m => m.hazards).map(h => [h.id, `${ASSET_ROOT}models/props/${h.id}.glb`]))
  },
  textures: {
    caustics: `${ASSET_ROOT}textures/caustics.png`,
    seabed: `${ASSET_ROOT}textures/seabed.jpg`
  },
  audio: { bgm: `${ASSET_ROOT}audio/bgm.mp3` }
};

const loader = new GLTFLoader();
const cache = new Map();      // path -> Promise<Object3D | null>

/** Muat satu GLB (null bila gagal). */
export function loadModel(path) {
  if (!cache.has(path)) cache.set(path, loader.loadAsync(path).then(g => g.scene).catch(() => null));
  return cache.get(path);
}

/**
 * Hanya memuat model yang terdaftar di assets/models/available.json
 * (array kunci, mis. ["fish/nila","hooks/classic","props/boat"]) agar tidak ada
 * request 404 untuk aset yang belum dibuat. File tidak ada / kosong = pakai model prosedural.
 */
export async function preloadAll(onProgress) {
  let list = [];
  try { const r = await fetch(`${ASSET_ROOT}models/available.json`, { cache: 'no-cache' }); if (r.ok) list = await r.json(); } catch (_) {}
  const out = {};
  let done = 0;
  const total = Math.max(1, list.length);
  await Promise.all(list.map(async key => {
    const [group, id] = key.split('/');
    const p = ASSET_PATHS[group] && ASSET_PATHS[group][id];
    const m = p ? await loadModel(p) : null;
    if (m) out[key] = m;
    onProgress && onProgress(++done / total);
  }));
  onProgress && onProgress(1);
  return out;
}
