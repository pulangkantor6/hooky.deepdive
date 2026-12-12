// Titik masuk: muat save, aset, inisialisasi game, PWA.
import { loadGame, state, saveNow, saveGame, isYT, rollDaily, tickEnergy } from './state.js';
import { applyMuted, toggleMute, isMuted, bindYouTube, setPausedFlag, initAudio, startBgm } from './audio.js';
import { preloadAll } from './assets.js';
import { setModels } from './entities.js';
import * as ui from './ui.js';
import { initGame, startLoop, applyEnv, refreshHook, resetClock, G } from './game.js';

const $ = id => document.getElementById(id);
const setLoad = (p, msg) => { $('load-fill').style.width = Math.round(p * 100) + '%'; if (msg) $('load-sub').textContent = msg; };

async function boot() {
  setLoad(0.1, 'Memuat data…');
  await loadGame();
  applyMuted(state.muted);
  ui.setMuteIcon(isMuted(), isYT());

  setLoad(0.3, 'Memuat aset 3D…');
  const models = await preloadAll(p => setLoad(0.3 + p * 0.6));
  setModels(models);

  const canvas = $('gameCanvas'), container = $('game-container');
  try { initGame(canvas, container); }
  catch (e) {
    console.error(e);
    $('load-sub').textContent = 'WebGL tidak tersedia di perangkat ini.';
    return;
  }

  ui.bindUI(action => {
    if (action === 'hook') refreshHook();
    if (action === 'map') applyEnv();
    if (action === 'upgrade') applyEnv();
  });
  $('mute-btn').addEventListener('click', e => { e.stopPropagation(); ui.setMuteIcon(toggleMute(), isYT()); });

  bindYouTube(() => { G.paused = true; setPausedFlag(true); }, () => { G.paused = false; resetClock(); });
  addEventListener('pointerdown', () => { initAudio(); startBgm(); }, { once: true });
  addEventListener('keydown', () => { initAudio(); startBgm(); }, { once: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { saveNow(); setPausedFlag(true); startBgm(); }
    else { setPausedFlag(false); startBgm(); resetClock(); tickEnergy(true); rollDaily(); ui.updateCastEnergy(); ui.updateHUD(0); }
  });
  addEventListener('pagehide', saveNow);

  ui.updateHUD(0); ui.renderPanel(); ui.updateCastEnergy();
  startLoop();
  setLoad(1);
  setTimeout(() => $('loading').classList.add('hide'), 250);
  setTimeout(() => $('loading').remove(), 900);
  setTimeout(() => ui.showLogin(), 700);
  if (isYT()) { try { window.ytgame.game.firstFrameReady(); window.ytgame.game.gameReady(); } catch (_) {} }
  registerPWA();
}

/* ---------- PWA ---------- */
function registerPWA() {
  if ('serviceWorker' in navigator && !isYT() && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
  let deferred = null;
  addEventListener('beforeinstallprompt', e => {
    e.preventDefault(); deferred = e;
    if (!matchMedia('(display-mode: standalone)').matches) $('install-bar').style.display = 'flex';
  });
  $('install-btn').addEventListener('click', async () => {
    if (!deferred) return; deferred.prompt(); await deferred.userChoice.catch(() => {}); deferred = null; $('install-bar').style.display = 'none';
  });
  $('install-x').addEventListener('click', () => { $('install-bar').style.display = 'none'; });
}

boot();
