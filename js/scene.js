// Lapisan render 3D (three.js): kamera, latar, lampu, partikel, air.
import * as THREE from './vendor/three.module.js';
import { ASSET_PATHS } from './assets.js';

export const DS = 0.22;          // unit dunia per meter
export const LANE = 3.0;         // setengah lebar jalur (unit)
export const depthToY = d => -d * DS;

const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t);

export function createScene(canvas, container) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x0b4a52, 6, 40);
  const camera = new THREE.PerspectiveCamera(50, 0.5, 0.1, 200);

  const amb = new THREE.AmbientLight(0xffffff, 1.25);
  const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(-4, 8, 8);
  const lantern = new THREE.PointLight(0xfff2c2, 0, 8, 1.6);
  scene.add(amb, sun, lantern);

  // ----- Latar: langit + kolom air bergradien -----
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(200, 120), new THREE.MeshBasicMaterial({ color: 0x8ecae6, fog: false }));
  sky.position.set(0, 60, -14);
  const gradCanvas = document.createElement('canvas'); gradCanvas.width = 4; gradCanvas.height = 256;
  const gradTex = new THREE.CanvasTexture(gradCanvas); gradTex.colorSpace = THREE.SRGBColorSpace;
  const waterBack = new THREE.Mesh(new THREE.PlaneGeometry(200, 400), new THREE.MeshBasicMaterial({ map: gradTex, fog: false }));
  waterBack.position.set(0, -200, -14);
  scene.add(sky, waterBack);

  // ----- Permukaan air (bergelombang) -----
  const surfGeo = new THREE.PlaneGeometry(40, 15.5, 40, 16); surfGeo.rotateX(-Math.PI / 2);
  const surfMat = new THREE.MeshStandardMaterial({ color: 0x66d9ef, transparent: true, opacity: 0.55, roughness: 0.15, metalness: 0.2, flatShading: true, side: THREE.DoubleSide });
  const surface = new THREE.Mesh(surfGeo, surfMat); surface.position.set(0, 0, -7.25); scene.add(surface);
  const surfBase = Float32Array.from(surfGeo.attributes.position.array);

  // ----- Dasar laut -----
  const seabed = new THREE.Group(); scene.add(seabed);
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x3b3a30, roughness: 1, flatShading: true });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 30, 20, 10), floorMat); floor.rotation.x = -Math.PI / 2; seabed.add(floor);
  // Tekstur pasir & caustics (opsional; bila file hilang, warna polos tetap dipakai)
  const texLoader = new THREE.TextureLoader();
  const causticsMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false });
  const caustics = new THREE.Mesh(floor.geometry, causticsMat); caustics.rotation.x = -Math.PI / 2; caustics.position.y = 0.03; seabed.add(caustics);
  let causticsTex = null;
  const prep = (t, rx, ry, srgb) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  texLoader.load(ASSET_PATHS.textures.seabed, t => { floorMat.map = prep(t, 6, 3, true); floorMat.needsUpdate = true; }, undefined, () => {});
  texLoader.load(ASSET_PATHS.textures.caustics, t => { causticsTex = causticsMat.map = prep(t, 5, 3, true); causticsMat.needsUpdate = true; }, undefined, () => {});
  for (let i = 0; i < 18; i++) {
    const r = new THREE.Mesh(new THREE.DodecahedronGeometry(0.5 + Math.random() * 1.0, 0), floorMat);
    r.position.set((Math.random() - 0.5) * 16, 0.2, -3 + Math.random() * 5); r.rotation.set(Math.random() * 3, Math.random() * 3, 0); seabed.add(r);
  }

  // ----- Partikel -----
  function points(n, color, size, opacity = 0.8) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    const m = new THREE.PointsMaterial({ color, size, transparent: true, opacity, depthWrite: false, sizeAttenuation: true, fog: false });
    const p = new THREE.Points(g, m); p.frustumCulled = false; p.visible = false; scene.add(p);
    return { p, n, vel: new Float32Array(n * 3), pos: g.attributes.position };
  }
  const rain = points(220, 0xbfe3ff, 0.09), snow = points(200, 0xffffff, 0.14, 0.95), bubbles = points(90, 0xe0fbfc, 0.13, 0.55);
  const splash = points(90, 0xe0fbfc, 0.16, 0.95);
  const splashLife = new Float32Array(90);
  let weather = 'clear', fxCenter = 0;

  function seedFall(sys, spread, top, vy, vx) {
    for (let i = 0; i < sys.n; i++) {
      sys.pos.setXYZ(i, (Math.random() - 0.5) * spread, top + Math.random() * 18 - 9, -6 + Math.random() * 12);
      sys.vel[i * 3] = vx + (Math.random() - 0.5) * 0.4; sys.vel[i * 3 + 1] = vy * (0.7 + Math.random() * 0.6); sys.vel[i * 3 + 2] = 0;
    }
    sys.pos.needsUpdate = true;
  }
  function seedBubbles(cy) {
    for (let i = 0; i < bubbles.n; i++) {
      bubbles.pos.setXYZ(i, (Math.random() - 0.5) * 9, cy + (Math.random() - 0.5) * 18, -4 + Math.random() * 8);
      bubbles.vel[i * 3 + 1] = 0.5 + Math.random() * 0.9; bubbles.vel[i * 3] = 0; bubbles.vel[i * 3 + 2] = 0;
    }
    bubbles.pos.needsUpdate = true;
  }
  seedBubbles(0);

  function stepFall(sys, dt, cy, wrapH) {
    if (!sys.p.visible) return;
    for (let i = 0; i < sys.n; i++) {
      let x = sys.pos.getX(i) + sys.vel[i * 3] * dt, y = sys.pos.getY(i) + sys.vel[i * 3 + 1] * dt;
      if (y < cy - wrapH) y += wrapH * 2; else if (y > cy + wrapH) y -= wrapH * 2;
      sys.pos.setXY(i, x, y);
    }
    sys.pos.needsUpdate = true;
  }

  // ----- API -----
  const api = {
    renderer, scene, camera, lantern, amb, sun,
    visH: 14, camY: 0,
    resize() {
      const w = Math.max(1, container.clientWidth), h = Math.max(1, container.clientHeight);
      const dpr = Math.min(window.devicePixelRatio || 1, api.quality === 'low' ? 1 : 2);
      renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
      camera.aspect = w / h;
      const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const dW = (LANE * 2 + 1.2) / camera.aspect / (2 * t);   // muat lebar jalur
      const dH = 11 / (2 * t);                                  // tinggi pandang minimum
      camera.position.z = Math.max(dW, dH);
      api.visH = 2 * camera.position.z * t;
      camera.updateProjectionMatrix();
    },
    quality: 'auto',
    setQuality(q) { api.quality = q; api.resize(); },
    setEnv(map, time, weatherId) {
      api.map = map; api.time = time; weather = weatherId;
      const g = gradCanvas.getContext('2d'), grd = g.createLinearGradient(0, 0, 0, 256);
      grd.addColorStop(0, map.topColor); grd.addColorStop(1, map.bottomColor);
      g.fillStyle = grd; g.fillRect(0, 0, 4, 256); gradTex.needsUpdate = true;
      sky.material.color.set(time.sky);
      sun.color.set(time.sun); sun.intensity = time.sunI;
      rain.p.visible = weatherId === 'rain'; snow.p.visible = weatherId === 'cold';
      surfMat.color.set(map.topColor);
      floorMat.color.set(mix(map.bottomColor, 0xd8d0b8, 0.5));
      seedFall(rain, 12, 0, -12, -1.2); seedFall(snow, 12, 0, -1.6, 0.2);
    },
    setMaxDepth(d) {
      seabed.position.set(0, depthToY(d) - 0.5, 0);
      waterBack.scale.y = 1; waterBack.position.y = -200 + 0; // gradasi mencakup 0..-400 unit
      const span = (d * DS) + 12;
      waterBack.scale.y = span / 400; waterBack.position.y = -span / 2;
    },
    /** Warna latar/kabut berdasar kedalaman & gelap. */
    updateAtmosphere(depth, maxDepth, darkness) {
      const r = Math.min(1, depth / Math.max(60, maxDepth));
      const col = mix(api.map.topColor, api.map.bottomColor, Math.min(1, r * 1.1));
      scene.fog.color.copy(col).multiplyScalar(1 - darkness * 0.7);
      scene.fog.near = 5 - darkness * 2; scene.fog.far = 34 - darkness * 14 - r * 8;
      waterBack.material.color.setScalar(1 - darkness * 0.82);
      amb.intensity = 1.25 * (1 - darkness * 0.8) * (1 - r * 0.35);
      sun.intensity = api.time.sunI * (1 - r * 0.9);
      sky.material.color.set(api.time.sky);
    },
    setLantern(x, y, radius, on) {
      lantern.position.set(x, y + 0.3, 3); lantern.distance = radius * 2.6; lantern.intensity = on ? 40 + radius * 12 : 0;
    },
    follow(hookY, shakeAmt, t) {
      api.camY = hookY - api.visH * 0.13;
      camera.position.y = api.camY + (shakeAmt ? (Math.random() - 0.5) * shakeAmt * 0.06 : 0);
      camera.position.x = shakeAmt ? (Math.random() - 0.5) * shakeAmt * 0.06 : 0;
      camera.lookAt(0, api.camY, 0);
      fxCenter = api.camY;
    },
    project(x, y, z = 0) {
      const v = new THREE.Vector3(x, y, z).project(camera);
      return { x: (v.x * 0.5 + 0.5) * container.clientWidth, y: (-v.y * 0.5 + 0.5) * container.clientHeight };
    },
    burst(x, y, n = 30, spread = 3) {
      splash.p.visible = true;
      for (let i = 0; i < Math.min(n, splash.n); i++) {
        splash.pos.setXYZ(i, x + (Math.random() - 0.5) * 1.2, y, (Math.random() - 0.5) * 1.5);
        splash.vel[i * 3] = (Math.random() - 0.5) * spread; splash.vel[i * 3 + 1] = 2 + Math.random() * 4; splash.vel[i * 3 + 2] = (Math.random() - 0.5) * spread;
        splashLife[i] = 1;
      }
      splash.pos.needsUpdate = true;
    },
    update(dt, t, diving) {
      // gelombang air
      const a = surfGeo.attributes.position;
      for (let i = 0; i < a.count; i++) {
        const x = surfBase[i * 3], z = surfBase[i * 3 + 2];
        a.setY(i, Math.sin(x * 0.7 + t * 1.6) * 0.07 * (weather === 'rain' ? 2.2 : 1) + Math.cos(z * 0.9 + t * 1.2) * 0.05);
      }
      a.needsUpdate = true; surfGeo.computeVertexNormals();
      if (causticsTex) { causticsTex.offset.set(t * 0.012, t * 0.008); }
      stepFall(rain, dt, fxCenter, 9); stepFall(snow, dt, fxCenter, 9);
      bubbles.p.visible = diving;
      if (diving) stepFall(bubbles, dt, fxCenter, 9);
      if (splash.p.visible) {
        let alive = 0;
        for (let i = 0; i < splash.n; i++) {
          if (splashLife[i] <= 0) { splash.pos.setY(i, -9999); continue; }
          splashLife[i] -= dt * 1.4; alive++;
          splash.vel[i * 3 + 1] -= 9 * dt;
          splash.pos.setXYZ(i, splash.pos.getX(i) + splash.vel[i * 3] * dt, splash.pos.getY(i) + splash.vel[i * 3 + 1] * dt, splash.pos.getZ(i) + splash.vel[i * 3 + 2] * dt);
        }
        splash.pos.needsUpdate = true; if (!alive) splash.p.visible = false;
      }
    },
    render() { renderer.render(scene, camera); }
  };
  api.resize();
  return api;
}
