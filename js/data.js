// Data statis game: peta, ikan, kail, waktu, cuaca, konfigurasi.
export const MAX_LEVEL = 10;
export const COND_ICON = { night: '🌙', rain: '🌧️', cold: '❄️' };

export const CFG = {
  baseReel: 42,
  fullReelMult: 4.5,      // kail penuh -> naik 2,5x lebih cepat
  baseDive: 38,
  perfectWindow: 0.09,
  perfectInvuln: 1.5,
  // Energi memancing
  castEnergyMax: 5,
  castEnergyCost: 1,
  castRegenMs: 4 * 60 * 1000, // 1 energi / 4 menit
  maxOffline: 8 * 60 * 60 * 1000
};

export const MAPS = [
  {
    id: 'river', name: 'Sungai Desa', unlockCost: 0, baseDepth: 150,
    topColor: '#2ec4b6', bottomColor: '#011627', fog: 0x0b4a52,
    hazards: [{ id: 'log', name: 'Ranting', color: '#7c5a3a' }, { id: 'boot', name: 'Sepatu Bot', color: '#3f3f46' }],
    boss: { id: 'bossRiver', name: 'Ratu Arwana', color: '#ffd23f', size: 40, value: 1200, speed: 2.4, glow: true },
    fishPool: [
      { id: 'nila', name: 'Ikan Nila', color: '#90be6d', size: 14, value: 15, minDepth: 5, speed: 1.0, rare: false, shape: 'round' },
      { id: 'lele', name: 'Lele Lokal', color: '#577590', size: 18, value: 30, minDepth: 50, speed: 1.15, rare: false, shape: 'long' },
      { id: 'koi', name: 'Koi Emas', color: '#f94144', size: 16, value: 65, minDepth: 90, speed: 1.4, rare: true, shape: 'round' },
      { id: 'arwana', name: 'Arwana Raja', color: '#f9c74f', size: 24, value: 150, minDepth: 120, speed: 1.7, rare: true, shape: 'long' },
      { id: 'belut', name: 'Belut Neon', color: '#7cffcb', size: 15, value: 110, minDepth: 40, speed: 1.3, rare: true, glow: true, only: 'night', shape: 'long' },
      { id: 'gabus', name: 'Gabus Petir', color: '#a0c4ff', size: 19, value: 140, minDepth: 30, speed: 1.5, rare: true, only: 'rain', shape: 'long' },
      { id: 'trout', name: 'Trout Salju', color: '#caf0f8', size: 17, value: 120, minDepth: 30, speed: 1.4, rare: true, only: 'cold', shape: 'round' }
    ]
  },
  {
    id: 'reef', name: 'Terumbu Karang', unlockCost: 600, baseDepth: 350,
    topColor: '#00b4d8', bottomColor: '#03045e', fog: 0x05508c,
    hazards: [{ id: 'jelly', name: 'Ubur-ubur Listrik', color: '#ff7ad9' }],
    boss: { id: 'bossReef', name: 'Raja Hiu Karang', color: '#cbd5e1', size: 46, value: 2600, speed: 2.6, glow: false },
    fishPool: [
      { id: 'badut', name: 'Ikan Badut', color: '#f3722c', size: 13, value: 40, minDepth: 15, speed: 1.2, rare: false, shape: 'round' },
      { id: 'pari', name: 'Ikan Pari', color: '#7209b7', size: 22, value: 85, minDepth: 120, speed: 1.3, rare: false, shape: 'ray' },
      { id: 'gurita', name: 'Gurita Biru', color: '#4cc9f0', size: 20, value: 160, minDepth: 200, speed: 1.55, rare: true, shape: 'octo' },
      { id: 'hiu', name: 'Hiu Karang', color: '#adb5bd', size: 28, value: 320, minDepth: 280, speed: 1.9, rare: true, shape: 'shark' },
      { id: 'cahaya', name: 'Ikan Cahaya', color: '#b5ffe1', size: 15, value: 190, minDepth: 60, speed: 1.35, rare: true, glow: true, only: 'night', shape: 'round' },
      { id: 'pariBadai', name: 'Pari Badai', color: '#9d8cff', size: 22, value: 260, minDepth: 100, speed: 1.6, rare: true, only: 'rain', shape: 'ray' },
      { id: 'kristal', name: 'Ikan Kristal', color: '#bde0fe', size: 18, value: 230, minDepth: 60, speed: 1.5, rare: true, only: 'cold', shape: 'round' }
    ]
  },
  {
    id: 'abyss', name: 'Palung Laut Dalam', unlockCost: 2000, baseDepth: 700,
    topColor: '#1d3557', bottomColor: '#000000', fog: 0x020617,
    hazards: [{ id: 'mine', name: 'Ranjau Tua', color: '#52525b' }],
    boss: { id: 'bossAbyss', name: 'Leviathan Purba', color: '#ff0054', size: 56, value: 6000, speed: 2.8, glow: true },
    fishPool: [
      { id: 'lentera', name: 'Ikan Lentera', color: '#fee440', size: 16, value: 120, minDepth: 30, speed: 1.25, rare: false, glow: true, shape: 'round' },
      { id: 'cumi', name: 'Cumi Raksasa', color: '#f15bb5', size: 25, value: 260, minDepth: 200, speed: 1.55, rare: false, glow: true, shape: 'squid' },
      { id: 'oarfish', name: 'Oarfish Purba', color: '#00f5d4', size: 30, value: 500, minDepth: 340, speed: 1.85, rare: true, glow: true, shape: 'long' },
      { id: 'naga', name: 'Naga Laut', color: '#ff0054', size: 34, value: 950, minDepth: 480, speed: 2.15, rare: true, glow: true, shape: 'long' },
      { id: 'angler', name: 'Anglerfish', color: '#ffb703', size: 24, value: 700, minDepth: 250, speed: 1.7, rare: true, glow: true, only: 'night', shape: 'angler' },
      { id: 'cumiPetir', name: 'Cumi Petir', color: '#c77dff', size: 26, value: 600, minDepth: 220, speed: 1.75, rare: true, glow: true, only: 'rain', shape: 'squid' },
      { id: 'kutub', name: 'Ikan Kutub Abyssal', color: '#a8dadc', size: 28, value: 720, minDepth: 260, speed: 1.8, rare: true, only: 'cold', shape: 'round' }
    ]
  }
];

export const HOOKS = [
  { id: 'classic', name: 'Hooky Klasik', desc: 'Kail besi lincah & seimbang.', cost: 0, color: '#e0fbfc' },
  { id: 'magnet', name: 'Kail Magnetik', desc: 'Menyedot ikan di sekitar saat naik.', cost: 450, color: '#ff4d6d' },
  { id: 'samurai', name: 'Kail Samurai', desc: 'Penalti stamina tabrakan -50%.', cost: 1100, color: '#ffd166' },
  { id: 'octopus', name: 'Kail Gurita', desc: 'Jangkauan tangkap +65% lebih lebar.', cost: 2200, color: '#c77dff' }
];

export const TIMES = [
  { id: 'morning', label: 'Pagi', mult: 1.0, dark: 0.0, sky: 0xbfe9ff, sun: 0xfff1c9, sunI: 1.5 },
  { id: 'day', label: 'Siang', mult: 1.0, dark: 0.0, sky: 0x8ecae6, sun: 0xffffff, sunI: 1.8 },
  { id: 'evening', label: 'Sore (+20%)', mult: 1.2, dark: 0.2, sky: 0xf4a261, sun: 0xff9a52, sunI: 1.2 },
  { id: 'night', label: 'Malam (+35%)', mult: 1.35, dark: 0.55, sky: 0x0b132b, sun: 0x6f86ff, sunI: 0.45 }
];

export const WEATHERS = [
  { id: 'clear', label: 'Cerah' },
  { id: 'rain', label: 'Hujan' },
  { id: 'cold', label: 'Dingin' }
];

// Ide tambahan: Golden Fish (spawn langka, nilai x4) & Peti Harta
export const EXTRAS = { goldenChance: 0.05, goldenMult: 4, chestEvery: 140 };

// Hadiah login harian 7 hari (siklus)
export const LOGIN_REWARDS = [
  { coins: 50 }, { coins: 80 }, { coins: 60, energy: 2 }, { coins: 150 },
  { coins: 100, energy: 3 }, { coins: 250 }, { coins: 500, energy: 5 }
];

// Template misi harian
export const MISSION_TEMPLATES = [
  { id: 'catch', text: n => `Tangkap ${n} ikan`, stat: 'fish', goals: [6, 10, 16], reward: [60, 110, 200] },
  { id: 'depth', text: n => `Capai kedalaman ${n}m`, stat: 'maxDepth', goals: [100, 200, 350], reward: [70, 130, 240], max: true },
  { id: 'perfect', text: n => `Perfect Cast ${n}x`, stat: 'perfect', goals: [1, 2, 4], reward: [60, 100, 180] },
  { id: 'coins', text: n => `Kumpulkan ${n} koin dalam sehari`, stat: 'coins', goals: [200, 500, 1200], reward: [60, 120, 260] },
  { id: 'oxygen', text: n => `Ambil ${n} gelembung O₂`, stat: 'oxygen', goals: [3, 6, 10], reward: [50, 90, 150] },
  { id: 'combo', text: n => `Raih combo ×${n}`, stat: 'combo', goals: [3, 5, 7], reward: [60, 110, 190], max: true },
  { id: 'rare', text: n => `Tangkap ${n} ikan langka`, stat: 'rare', goals: [1, 3, 5], reward: [80, 150, 260] },
  { id: 'boss', text: () => 'Tangkap 1 ikan Boss', stat: 'boss', goals: [1], reward: [400] }
];
