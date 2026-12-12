// Semua manipulasi DOM: HUD, menu, modal, misi harian, login harian.
import { MAPS, HOOKS, TIMES, WEATHERS, MAX_LEVEL, COND_ICON, CFG, LOGIN_REWARDS } from './data.js';
import {
  state, saveGame, mapObj, getMaxDepth, getMaxCapacity, getMaxEnergy, getUpgradeCost, newBounty, currentConds,
  energyNextMs, claimMission, missionTpl, missionProgress, missionDone, claimableCount, loginStatus, claimLogin
} from './state.js';
import { SFX } from './audio.js';

const $ = id => document.getElementById(id);
export const el = {
  coin: $('coin-display'), depth: $('depth-display'), env: $('env-display'), bounty: $('bounty-display'),
  combo: $('combo-badge'), bars: $('dive-bars'), menu: $('menu-ui'), prompt: $('cast-prompt'),
  summary: $('summary-modal'), panel: $('panel-content'), aim: $('aim-bar'), castEnergy: $('cast-energy')
};
let currentTab = 'upgrades';
let onChange = () => {};
export const bindUI = cb => { onChange = cb; };

/* ---------- Toast & teks melayang ---------- */
let toastT = 0;
export function toast(msg) {
  const t = $('toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2200);
}
export function floatText(text, px, py, color = '#fbbf24') {
  const d = document.createElement('div');
  d.className = 'fx-text'; d.textContent = text; d.style.left = px + 'px'; d.style.top = py + 'px'; d.style.color = color;
  $('fx-layer').appendChild(d); setTimeout(() => d.remove(), 1000);
}
export function bossAlert() {
  const b = $('boss-alert'); b.style.display = 'block'; setTimeout(() => { b.style.display = 'none'; }, 1800);
}

/* ---------- HUD ---------- */
export function updateHUD(depth = 0) {
  el.coin.textContent = state.coins;
  el.depth.textContent = `${Math.floor(depth)}m / ${getMaxDepth()}m`;
  el.env.textContent = `${mapObj().name} • ${TIMES[state.timeIndex].label} • ${WEATHERS[state.weatherIndex].label}`;
  const b = state.bounty;
  if (b) el.bounty.textContent = `🎯 ${b.progress}/${b.target} ${b.fishName}`;
  $('mission-dot').classList.toggle('on', claimableCount() > 0);
}
export function updateDiveHUD(hook) {
  el.depth.textContent = `${Math.floor(hook.depth)}m / ${hook.maxDepth}m`;
  const ep = Math.max(0, hook.energy / hook.maxEnergy * 100);
  $('energy-fill').style.width = ep + '%';
  $('energy-label').textContent = `STAMINA ${Math.ceil(ep)}%`;
  const n = hook.caughtFish.length;
  $('capacity-fill').style.width = (n / hook.capacity * 100) + '%';
  $('capacity-fill').classList.toggle('full', hook.full);
  $('capacity-label').textContent = `${hook.full ? 'PENUH ×2.5 🚀 ' : 'TANGKAPAN '}${n} / ${hook.capacity}`;
}
export function updateCastEnergy() {
  let s = '';
  for (let i = 0; i < CFG.castEnergyMax; i++) s += i < state.castEnergy ? '🎣' : '▫️';
  $('ce-icons').textContent = s;
  const ms = energyNextMs();
  $('ce-timer').textContent = ms > 0 ? `+1 dalam ${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}` : 'Penuh';
  $('cast-title').textContent = state.castEnergy >= CFG.castEnergyCost ? 'TAP UNTUK LEMPAR' : 'ENERGI HABIS ⏳';
}
export function updateCastPrompt() {
  const c = currentConds(), h = [];
  if (c.night) h.push('🌙 Malam: ikan bercahaya muncul');
  if (c.rain) h.push('🌧️ Hujan: ikan petir muncul');
  if (c.cold) h.push('❄️ Dingin: ikan kutub & es melayang');
  $('cast-env').textContent = h.join(' • ');
}
export function updateAim(angle) {
  $('aim-needle').style.left = ((angle + 1.1) / 2.2 * 100) + '%';
}
export function showMode(mode) {      // 'aim' | 'dive' | 'summary'
  const aim = mode === 'aim';
  el.menu.style.display = aim ? 'flex' : 'none';
  el.prompt.style.display = aim ? 'block' : 'none';
  el.aim.style.display = aim ? 'block' : 'none';
  el.castEnergy.style.display = aim ? 'inline-flex' : 'none';
  el.bars.style.display = mode === 'dive' ? 'flex' : 'none';
  if (mode !== 'dive') el.combo.style.display = 'none';
}
export function setCombo(n) {
  if (n >= 2) { el.combo.style.display = 'inline-flex'; el.combo.textContent = `🔥 ×${n}`; } else el.combo.style.display = 'none';
}
export function setMuteIcon(m, hide) { const b = $('mute-btn'); b.textContent = m ? '🔇' : '🔊'; if (hide) b.style.display = 'none'; }

/* ---------- Ringkasan hasil ---------- */
export function showSummary({ grouped, total, bountyBonus, peak, record, extraNote }) {
  const list = $('summary-list'); list.textContent = '';
  const names = Object.keys(grouped);
  if (!names.length) { const d = document.createElement('div'); d.style.cssText = 'text-align:center;color:#94a3b8'; d.textContent = 'Belum ada tangkapan. Coba lagi!'; list.appendChild(d); }
  names.forEach(n => {
    const row = document.createElement('div'); row.style.cssText = 'display:flex;justify-content:space-between;margin-bottom:5px';
    const l = document.createElement('span'); l.textContent = `${n} ×${grouped[n].count}${grouped[n].tag || ''}`;
    const r = document.createElement('span'); r.style.cssText = 'color:#fbbf24;font-weight:700'; r.textContent = `+${grouped[n].sum}`;
    row.append(l, r); list.appendChild(row);
  });
  const note = $('bounty-bonus-note');
  note.style.display = bountyBonus ? 'block' : 'none';
  if (bountyBonus) note.textContent = `Misi selesai! Bonus +${bountyBonus} koin`;
  $('summary-extra').textContent = `Kedalaman maks: ${peak}m${record && peak > 0 ? ' 🏆 Rekor baru!' : ''}${extraNote || ''}`;
  $('summary-total').textContent = `+${total}`;
  el.summary.style.display = 'flex';
}
export const hideSummary = () => { el.summary.style.display = 'none'; };

/* ---------- Login harian ---------- */
export function showLogin() {
  const st = loginStatus();
  if (!st.canClaim) return false;
  const grid = $('login-grid'); grid.textContent = '';
  LOGIN_REWARDS.forEach((r, i) => {
    const c = document.createElement('div');
    c.className = 'day-cell' + (i === st.nextIndex ? ' today' : '') + (i < st.nextIndex ? ' done' : '');
    c.innerHTML = `<b>Hari ${i + 1}</b>💰${r.coins}${r.energy ? `<br>🎣+${r.energy}` : ''}`;
    grid.appendChild(c);
  });
  $('login-sub').textContent = st.streak > 0 ? `Beruntun ${st.streak} hari! Jangan putus ya.` : 'Login tiap hari untuk hadiah makin besar.';
  $('login-modal').style.display = 'flex';
  return true;
}
$('login-claim').addEventListener('click', () => {
  const r = claimLogin(); if (!r) return;
  SFX.claim(); $('login-modal').style.display = 'none';
  toast(`Hadiah: 💰${r.coins}${r.energy ? ` + 🎣${r.energy}` : ''}`);
  updateHUD(); updateCastEnergy(); renderPanel();
});
export function showEmptyEnergy() {
  const ms = energyNextMs();
  $('empty-sub').textContent = `Energi pancing akan terisi 1 setiap ${CFG.castRegenMs / 60000} menit. Berikutnya ${Math.ceil(ms / 60000)} menit lagi. Selesaikan misi atau klaim hadiah harian untuk tambahan!`;
  $('empty-modal').style.display = 'flex';
}
$('empty-close').addEventListener('click', () => { $('empty-modal').style.display = 'none'; });

/* ---------- Panel menu ---------- */
export function switchTab(tab) {
  currentTab = tab;
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  renderPanel();
}
document.querySelectorAll('.tab-btn').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); switchTab(b.dataset.tab); }));

export function renderPanel() {
  const c = el.panel; c.textContent = '';
  const add = html => { const d = document.createElement('div'); d.className = 'card-item'; d.innerHTML = html; c.appendChild(d); return d; };
  if (currentTab === 'upgrades') {
    const grid = document.createElement('div'); grid.className = 'upgrade-grid';
    [['depth', 'Panjang Tali', `${getMaxDepth()}m`], ['capacity', 'Kapasitas', `${getMaxCapacity()} ikan`],
     ['energy', 'Stamina Kail', `${getMaxEnergy()} EP`], ['lantern', 'Lentera', `Lv.${state.upgrades.lantern}`]].forEach(([k, t, v]) => {
      const maxed = state.upgrades[k] >= MAX_LEVEL, cost = getUpgradeCost(k);
      const d = document.createElement('div'); d.className = 'card-item';
      d.innerHTML = `<div><div class="card-title">${t}</div><div class="card-sub">${v} • Lv.${state.upgrades[k]}/${MAX_LEVEL}</div></div>
        <button type="button" class="action-btn ${maxed ? 'selected' : ''}" data-action="upgrade" data-key="${k}" ${(maxed || state.coins < cost) ? 'disabled' : ''}>${maxed ? 'MAX' : cost + ' koin'}</button>`;
      grid.appendChild(d);
    });
    c.appendChild(grid);
  } else if (currentTab === 'hooks') {
    HOOKS.forEach(h => {
      const un = state.unlockedHooks.includes(h.id), eq = state.equippedHook === h.id;
      add(`<div class="list-row"><div style="min-width:0"><div class="card-title" style="color:${h.color}">${h.name}</div><div class="card-sub">${h.desc}</div></div>
        <button type="button" class="action-btn list-action-btn ${eq ? 'selected' : ''}" data-action="hook" data-id="${h.id}" ${!un && state.coins < h.cost ? 'disabled' : ''}>${eq ? 'Dipakai' : un ? 'Pakai' : h.cost + ' koin'}</button></div>`);
    });
  } else if (currentTab === 'maps') {
    MAPS.forEach(m => {
      const un = state.unlockedMaps.includes(m.id), cur = state.currentMap === m.id;
      const found = m.fishPool.filter(f => state.caughtSpecies[f.id] > 0).length;
      add(`<div class="list-row"><div style="min-width:0"><div class="card-title">${m.name}</div><div class="card-sub">${found}/${m.fishPool.length} spesies • ${m.boss.name} ${state.caughtSpecies[m.boss.id] ? '✅' : '👑'}</div></div>
        <button type="button" class="action-btn list-action-btn ${cur ? 'selected' : ''}" data-action="map" data-id="${m.id}" ${!un && state.coins < m.unlockCost ? 'disabled' : ''}>${cur ? 'Aktif' : un ? 'Pindah' : m.unlockCost + ' koin'}</button></div>`);
    });
  } else if (currentTab === 'missions') {
    const h = document.createElement('div'); h.className = 'dex-header'; h.textContent = 'Misi harian (reset tiap hari)'; c.appendChild(h);
    state.daily.missions.forEach((m, i) => {
      const tpl = missionTpl(m), p = missionProgress(m), done = missionDone(m);
      add(`<div class="list-row"><div style="min-width:0;flex:1"><div class="card-title">${tpl.text(m.goal)}</div>
        <div class="card-sub">${p}/${m.goal} • 💰${m.reward}</div><div class="mbar"><i style="width:${p / m.goal * 100}%"></i></div></div>
        <button type="button" class="action-btn list-action-btn ${m.claimed ? 'selected' : ''}" data-action="mission" data-i="${i}" ${(!done || m.claimed) ? 'disabled' : ''}>${m.claimed ? '✔' : 'Klaim'}</button></div>`);
    });
    const st = loginStatus();
    add(`<div class="list-row"><div><div class="card-title">🎁 Login harian</div><div class="card-sub">Beruntun: ${state.login.streak} hari</div></div>
      <button type="button" class="action-btn list-action-btn" data-action="login" ${st.canClaim ? '' : 'disabled'}>${st.canClaim ? 'Buka' : 'Sudah'}</button></div>`);
  } else {
    const all = MAPS.flatMap(m => [...m.fishPool.map(f => ({ ...f, mapName: m.name })), { ...m.boss, mapName: m.name, boss: true }]);
    const got = all.filter(f => state.caughtSpecies[f.id] > 0).length;
    const h = document.createElement('div'); h.className = 'dex-header'; h.textContent = `Koleksi: ${got} / ${all.length} • Rekor: ${state.bestDepth}m`; c.appendChild(h);
    const g = document.createElement('div'); g.className = 'dex-grid';
    all.forEach(f => {
      const n = state.caughtSpecies[f.id] || 0, tag = f.only ? ` ${COND_ICON[f.only]}` : (f.boss ? ' 👑' : '');
      const d = document.createElement('div'); d.className = 'dex-card' + (n ? '' : ' locked');
      d.innerHTML = `<div class="dex-dot" style="background:${n ? f.color : '#475569'}"></div><div style="min-width:0"><div class="card-title">${n ? f.name : '???'}</div><div class="card-sub">${n ? `${f.value} koin • ×${n}${tag}` : `${f.mapName}${tag}`}</div></div>`;
      g.appendChild(d);
    });
    c.appendChild(g);
  }
}

el.panel.addEventListener('click', e => {
  const b = e.target.closest('button[data-action]'); if (!b || b.disabled) return;
  e.stopPropagation();
  const a = b.dataset.action;
  if (a === 'upgrade') {
    const k = b.dataset.key, cost = getUpgradeCost(k);
    if (state.upgrades[k] < MAX_LEVEL && state.coins >= cost) { state.coins -= cost; state.upgrades[k]++; SFX.coin(); }
  } else if (a === 'hook') {
    const h = HOOKS.find(x => x.id === b.dataset.id);
    if (state.unlockedHooks.includes(h.id)) state.equippedHook = h.id;
    else if (state.coins >= h.cost) { state.coins -= h.cost; state.unlockedHooks.push(h.id); state.equippedHook = h.id; SFX.coin(); }
  } else if (a === 'map') {
    const m = MAPS.find(x => x.id === b.dataset.id);
    if (m.id === state.currentMap) return;
    if (state.unlockedMaps.includes(m.id)) state.currentMap = m.id;
    else if (state.coins >= m.unlockCost) { state.coins -= m.unlockCost; state.unlockedMaps.push(m.id); state.currentMap = m.id; SFX.coin(); }
    else return;
    newBounty();
  } else if (a === 'mission') {
    const r = claimMission(Number(b.dataset.i)); if (r) { SFX.claim(); toast(`+${r} koin dari misi!`); }
  } else if (a === 'login') { showLogin(); return; }
  saveGame(); updateHUD(); renderPanel(); onChange(a);
});
