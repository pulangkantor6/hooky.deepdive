// Audio sintesis (tanpa file) + integrasi YouTube Playables.
// Path aset audio opsional: assets/audio/<nama>.mp3 (lihat js/assets.js)
import { isYT, state, saveGame } from './state.js';

let allowed = true, paused = false, ctx = null, muted = false;
export const setPausedFlag = v => { paused = v; };
export const isMuted = () => muted;
const canPlay = () => allowed && !muted && !paused;

export function initAudio() {
  if (!ctx && allowed) { const AC = window.AudioContext || window.webkitAudioContext; if (AC) ctx = new AC(); }
  if (ctx && ctx.state === 'suspended' && allowed && !muted) ctx.resume().catch(() => {});
}

function tone(freq, type, dur, vol = 0.08, slide = null, delay = 0) {
  if (!canPlay()) return;
  initAudio(); if (!ctx) return;
  try {
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + delay;
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + dur);
  } catch (e) {}
}

export const SFX = {
  cast: () => tone(320, 'sine', 0.22, 0.1, 680),
  superCast: () => { tone(520, 'triangle', 0.15, 0.12, 880); tone(880, 'sine', 0.25, 0.12, 1200, 0.09); },
  hit: () => tone(160, 'sawtooth', 0.18, 0.1, 70),
  oxygen: () => tone(480, 'sine', 0.2, 0.09, 760),
  catchFish: c => tone(420 + Math.min(400, c * 45), 'triangle', 0.14, 0.09, 640 + Math.min(400, c * 45)),
  frenzy: () => { tone(580, 'square', 0.12, 0.08, 920); tone(780, 'square', 0.2, 0.08, 1180, 0.08); },
  splashCoin: () => { tone(760, 'sine', 0.09, 0.08, 1120); tone(1240, 'triangle', 0.18, 0.09, null, 0.065); },
  coin: () => { tone(980, 'sine', 0.1, 0.09); tone(1320, 'sine', 0.22, 0.09, null, 0.08); },
  boss: () => { tone(110, 'sawtooth', 0.5, 0.12, 60); tone(90, 'square', 0.6, 0.08, 50, 0.2); },
  gold: () => { [880, 1175, 1568].forEach((f, i) => tone(f, 'sine', 0.18, 0.09, null, i * 0.07)); },
  claim: () => { [660, 880, 1100, 1320].forEach((f, i) => tone(f, 'triangle', 0.16, 0.09, null, i * 0.08)); },
  deny: () => tone(200, 'square', 0.15, 0.07, 120)
};

export function toggleMute() {
  muted = !muted; state.muted = muted;
  if (muted && ctx && ctx.state === 'running') ctx.suspend().catch(() => {}); else initAudio();
  saveGame();
  return muted;
}
export function applyMuted(v) { muted = Boolean(v); }

export function vibrate(ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {} }

export function bindYouTube(onPause, onResume) {
  if (!isYT()) return;
  try {
    allowed = window.ytgame.system.isAudioEnabled();
    window.ytgame.system.onAudioEnabledChange(en => {
      allowed = en;
      if (!en && ctx && ctx.state === 'running') ctx.suspend().catch(() => {});
      if (en) initAudio();
    });
    window.ytgame.system.onPause(() => { paused = true; onPause && onPause(); });
    window.ytgame.system.onResume(() => { paused = false; onResume && onResume(); });
  } catch (e) {}
}
