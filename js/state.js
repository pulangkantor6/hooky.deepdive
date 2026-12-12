// State, penyimpanan, energi memancing, misi harian, login harian.
import { MAPS, HOOKS, TIMES, WEATHERS, MAX_LEVEL, CFG, LOGIN_REWARDS, MISSION_TEMPLATES } from './data.js';

export const SAVE_KEY = 'hooky_save_v7';
const OLD_KEYS = ['hooky_save_v6', 'hooky_save_v5', 'hooky_save_v4'];

export const isYT = () => Boolean(window.ytgame && window.ytgame.IN_YT_GAME);

export const state = {
  coins: 150,
  upgrades: { depth: 1, capacity: 1, energy: 1, lantern: 1 },
  unlockedHooks: ['classic'], equippedHook: 'classic',
  unlockedMaps: ['river'], currentMap: 'river',
  caughtSpecies: {},
  bounty: null,
  castCount: 0, timeIndex: 1, weatherIndex: 0,
  lifetime: 0, bestDepth: 0, muted: false, quality: 'auto',
  castEnergy: CFG.castEnergyMax, castEnergyTs: Date.now(),
  login: { lastDay: '', streak: 0 },
  daily: { day: '', missions: [], stats: {} },
  totals: { fish: 0, perfect: 0, boss: 0 }
};

export const dayKey = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/* ---------- Getter turunan ---------- */
export const mapObj = () => MAPS.find(m => m.id === state.currentMap) || MAPS[0];
export const getMaxDepth = () => {
  const b = mapObj().baseDepth;
  return b + (state.upgrades.depth - 1) * Math.ceil(b * 0.2);
};
export const getMaxCapacity = () => 4 + (state.upgrades.capacity - 1) * 2;
export const getMaxEnergy = () => 100 + (state.upgrades.energy - 1) * 30;
export const getLanternRadius = () => 3.2 + (state.upgrades.lantern - 1) * 0.9; // unit dunia
export const getUpgradeCost = type => Math.floor(75 * Math.pow(1.55, state.upgrades[type] - 1));
export const currentConds = () => ({
  night: TIMES[state.timeIndex].id === 'night',
  rain: WEATHERS[state.weatherIndex].id === 'rain',
  cold: WEATHERS[state.weatherIndex].id === 'cold'
});

/* ---------- Simpan / muat ---------- */
let saveTimer = 0;
export function saveGame() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 120);
}
export async function saveNow() {
  const s = JSON.stringify(state);
  if (isYT()) { try { await window.ytgame.game.saveData(s); } catch (e) {} }
  else { try { localStorage.setItem(SAVE_KEY, s); } catch (e) {} }
}

export async function loadGame() {
  let raw = null;
  if (isYT()) { try { raw = await window.ytgame.game.loadData(); } catch (e) {} }
  else {
    try {
      raw = localStorage.getItem(SAVE_KEY);
      for (let i = 0; !raw && i < OLD_KEYS.length; i++) raw = localStorage.getItem(OLD_KEYS[i]);
    } catch (e) {}
  }
  if (raw) {
    try {
      const p = JSON.parse(raw);
      Object.assign(state, p);
      state.upgrades = { depth: 1, capacity: 1, energy: 1, lantern: 1, ...(p.upgrades || {}) };
      state.login = { lastDay: '', streak: 0, ...(p.login || {}) };
      state.daily = { day: '', missions: [], stats: {}, ...(p.daily || {}) };
      state.totals = { fish: 0, perfect: 0, boss: 0, ...(p.totals || {}) };
      state.caughtSpecies = p.caughtSpecies || {};
    } catch (e) {}
  }
  sanitize();
  tickEnergy(true);
  rollDaily();
}

function sanitize() {
  const int = (v, d, lo, hi) => { v = Math.floor(Number(v)); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d; };
  state.coins = int(state.coins, 150, 0, 1e12);
  for (const k of ['depth', 'capacity', 'energy', 'lantern']) state.upgrades[k] = int(state.upgrades[k], 1, 1, MAX_LEVEL);
  state.unlockedHooks = (Array.isArray(state.unlockedHooks) ? state.unlockedHooks : []).filter(id => HOOKS.some(h => h.id === id));
  if (!state.unlockedHooks.includes('classic')) state.unlockedHooks.push('classic');
  if (!state.unlockedHooks.includes(state.equippedHook)) state.equippedHook = 'classic';
  state.unlockedMaps = (Array.isArray(state.unlockedMaps) ? state.unlockedMaps : []).filter(id => MAPS.some(m => m.id === id));
  if (!state.unlockedMaps.includes('river')) state.unlockedMaps.push('river');
  if (!state.unlockedMaps.includes(state.currentMap)) state.currentMap = 'river';
  state.timeIndex = int(state.timeIndex, 1, 0, TIMES.length - 1);
  state.weatherIndex = int(state.weatherIndex, 0, 0, WEATHERS.length - 1);
  state.castCount = int(state.castCount, 0, 0, 1e9);
  state.lifetime = int(state.lifetime, 0, 0, 1e12);
  state.bestDepth = int(state.bestDepth, 0, 0, 1e6);
  state.muted = Boolean(state.muted);
  state.castEnergy = Number.isFinite(state.castEnergy) ? Math.min(CFG.castEnergyMax, Math.max(0, state.castEnergy)) : CFG.castEnergyMax;
  state.castEnergyTs = Number.isFinite(state.castEnergyTs) ? state.castEnergyTs : Date.now();
  const b = state.bounty, m = mapObj();
  if (!(b && m.fishPool.some(f => f.id === b.fishId && !f.only) && Number.isFinite(b.target) && Number.isFinite(b.progress) && Number.isFinite(b.reward))) newBounty();
}

/* ---------- Misi toko (bounty) ---------- */
export function newBounty() {
  const m = mapObj();
  const pool = m.fishPool.filter(f => !f.only && f.minDepth <= getMaxDepth());
  const c = pool[Math.floor(Math.random() * pool.length)] || m.fishPool[0];
  const target = c.rare ? 1 : 2 + Math.floor(Math.random() * 2);
  state.bounty = { fishId: c.id, fishName: c.name.replace(/^Ikan\s+/i, ''), target, progress: 0, reward: c.value * target * 2 };
}

/* ---------- Energi memancing (regen otomatis, tetap jalan saat offline) ---------- */
export function tickEnergy(force) {
  const now = Date.now();
  if (state.castEnergy >= CFG.castEnergyMax) { state.castEnergyTs = now; return false; }
  let el = Math.max(0, now - state.castEnergyTs);
  if (force) el = Math.min(el, CFG.maxOffline);
  const gain = Math.floor(el / CFG.castRegenMs);
  if (gain > 0) {
    state.castEnergy = Math.min(CFG.castEnergyMax, state.castEnergy + gain);
    state.castEnergyTs = state.castEnergy >= CFG.castEnergyMax ? now : state.castEnergyTs + gain * CFG.castRegenMs;
    return true;
  }
  return false;
}
export const energyNextMs = () =>
  state.castEnergy >= CFG.castEnergyMax ? 0 : Math.max(0, CFG.castRegenMs - (Date.now() - state.castEnergyTs));
export const canCast = () => state.castEnergy >= CFG.castEnergyCost;
export function spendCastEnergy() {
  if (state.castEnergy >= CFG.castEnergyMax) state.castEnergyTs = Date.now();
  state.castEnergy -= CFG.castEnergyCost;
  saveGame();
}
export function addCastEnergy(n) {
  state.castEnergy = Math.min(CFG.castEnergyMax, state.castEnergy + n);
  saveGame();
}

/* ---------- Misi harian ---------- */
function makeMission(tpl, tier) {
  const goal = tpl.goals[Math.min(tier, tpl.goals.length - 1)];
  return { tpl: tpl.id, goal, reward: tpl.reward[Math.min(tier, tpl.reward.length - 1)], claimed: false };
}
export function rollDaily() {
  const today = dayKey();
  if (state.daily.day === today && state.daily.missions.length) return false;
  const picks = [...MISSION_TEMPLATES].filter(t => t.id !== 'boss').sort(() => Math.random() - 0.5).slice(0, 2);
  const ms = picks.map(t => makeMission(t, Math.floor(Math.random() * 3)));
  const boss = MISSION_TEMPLATES.find(t => t.id === 'boss');
  ms.push(Math.random() < 0.5 ? makeMission(boss, 0) : makeMission(MISSION_TEMPLATES.filter(t => t.id !== 'boss' && !picks.includes(t))[0], 1));
  state.daily = { day: today, missions: ms, stats: {} };
  saveGame();
  return true;
}
export function bumpStat(stat, n = 1) {
  const s = state.daily.stats;
  const tpl = MISSION_TEMPLATES.find(t => t.stat === stat);
  s[stat] = tpl && tpl.max ? Math.max(s[stat] || 0, n) : (s[stat] || 0) + n;
}
export const missionTpl = m => MISSION_TEMPLATES.find(t => t.id === m.tpl);
export const missionProgress = m => Math.min(m.goal, state.daily.stats[missionTpl(m).stat] || 0);
export const missionDone = m => missionProgress(m) >= m.goal;
export function claimMission(i) {
  const m = state.daily.missions[i];
  if (!m || m.claimed || !missionDone(m)) return 0;
  m.claimed = true; state.coins += m.reward; state.lifetime += m.reward;
  saveGame();
  return m.reward;
}
export const claimableCount = () => state.daily.missions.filter(m => !m.claimed && missionDone(m)).length;

/* ---------- Login harian ---------- */
export function loginStatus() {
  const today = dayKey();
  if (state.login.lastDay === today) return { canClaim: false, nextIndex: state.login.streak % LOGIN_REWARDS.length };
  const y = new Date(); y.setDate(y.getDate() - 1);
  const streak = state.login.lastDay === dayKey(y) ? state.login.streak : 0;
  return { canClaim: true, nextIndex: streak % LOGIN_REWARDS.length, streak };
}
export function claimLogin() {
  const st = loginStatus();
  if (!st.canClaim) return null;
  const r = LOGIN_REWARDS[st.nextIndex];
  state.coins += r.coins; state.lifetime += r.coins;
  if (r.energy) state.castEnergy = Math.min(CFG.castEnergyMax, state.castEnergy + r.energy);
  state.login = { lastDay: dayKey(), streak: st.streak + 1 };
  saveGame();
  return r;
}
