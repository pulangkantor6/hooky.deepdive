# 🎣 Hooky: Deep Dive!

Game memancing arcade **3D** satu jari (portrait 9:16), berbasis **three.js**, **PWA** (bisa dipasang & main offline), siap GitHub Pages dan YouTube Playables.

## Menjalankan lokal
ES module + service worker butuh server HTTP (jangan buka lewat `file://`):

```bash
python3 -m http.server 8080      # atau: npx serve .
# buka http://localhost:8080
```

## Deploy ke GitHub Pages
1. Buat repo, upload seluruh isi folder ini (termasuk `.github` dan `.nojekyll`).
2. **Settings → Pages → Source: GitHub Actions**.
3. Push ke `main`; workflow `.github/workflows/pages.yml` akan men-deploy otomatis.

Semua path bersifat relatif, jadi aman di `https://user.github.io/nama-repo/`.
Saat merilis versi baru, naikkan `VERSION` di `sw.js` agar cache pemain diperbarui.

## Struktur
```
index.html            HTML + import map
manifest.webmanifest  PWA manifest
sw.js                 service worker (offline)
css/style.css
js/
  main.js             boot, PWA, loading
  game.js             loop & logika fase (AIM→DIVING→REELING→SURFACING→SUMMARY)
  state.js            save/load, energi pancing, misi harian, login harian
  data.js             peta, ikan, kail, cuaca, konfigurasi (CFG)
  entities.js         spawn ikan/rintangan/boss + pemuat model
  models.js           model low-poly prosedural (fallback)
  scene.js            renderer, kamera, air, partikel, pencahayaan
  assets.js           ★ daftar PATH aset
  ui.js, audio.js
  vendor/             three.js r187 + GLTFLoader (lokal, tanpa CDN)
assets/
  models/{fish,hooks,props}/   ← taruh .glb di sini
  models/available.json        ← daftar model yang tersedia
  textures/  audio/  icons/
```

## Menambah aset 3D (.glb)
Game jalan tanpa aset apa pun (memakai model prosedural). Untuk mengganti dengan model sendiri:

1. Simpan file sesuai path di `js/assets.js`, misalnya:
   - Ikan: `assets/models/fish/<id>.glb` (`nila`, `lele`, `koi`, `arwana`, `belut`, `gabus`, `trout`, `badut`, `pari`, `gurita`, `hiu`, `cahaya`, `pariBadai`, `kristal`, `lentera`, `cumi`, `oarfish`, `naga`, `angler`, `cumiPetir`, `kutub`, boss: `bossRiver`, `bossReef`, `bossAbyss`)
   - Kail: `assets/models/hooks/<classic|magnet|samurai|octopus>.glb`
   - Props: `assets/models/props/<boat|rod|oxygen|chest|coin|ice|log|boot|jelly|mine>.glb`
2. Daftarkan di `assets/models/available.json`, mis. `["fish/nila","hooks/classic","props/boat"]`.
3. (Opsional) tambahkan path baru ke array `CORE` di `sw.js` agar ikut di-cache offline.

Konvensi: Y-up, **ikan menghadap +X**, kail menghadap +Z; ukuran dinormalisasi otomatis. Target < 300 KB per model (Draco/meshopt disarankan; decoder Draco belum disertakan).

## Fitur
- Kail penuh → naik **2,5× lebih cepat**.
- **Energi memancing** 🎣: maks 5, tiap lemparan −1, regen 1 per 4 menit (tetap jalan saat offline). Atur di `CFG` (`data.js`).
- **Misi harian** (3 misi, reset tiap hari) + **login harian** 7 hari dengan hadiah koin & energi.
- Tambahan: Boss legendaris tiap peta, Golden Fish ×4, peti harta, combo bernilai, arus terumbu, cuaca/waktu dinamis.
- Save otomatis (localStorage / YouTube Playables `saveData`).

## Kontrol
Tap = lempar (bidik zona hijau = Super Dive). Geser jari kiri/kanan. Desktop: ← → / A D, Space/Enter.
