// Model 3D prosedural low-poly. Dipakai bila file .glb di assets/ tidak tersedia.
import * as THREE from './vendor/three.module.js';

const mats = new Map();
export function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!mats.has(key)) {
    mats.set(key, new THREE.MeshStandardMaterial({
      color, roughness: 0.55, metalness: 0.05, flatShading: true,
      emissive: opts.glow ? color : 0x000000, emissiveIntensity: opts.glow ? 0.55 : 0, ...opts.extra
    }));
  }
  return mats.get(key);
}
const geo = {
  sphere: new THREE.SphereGeometry(1, 14, 10),
  cone: new THREE.ConeGeometry(1, 1, 8),
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 10),
  torus: new THREE.TorusGeometry(1, 0.28, 8, 20),
  oct: new THREE.OctahedronGeometry(1, 0),
  ico: new THREE.IcosahedronGeometry(1, 0)
};
const part = (g, m, sx = 1, sy = 1, sz = 1, x = 0, y = 0, z = 0) => {
  const o = new THREE.Mesh(g, m); o.scale.set(sx, sy, sz); o.position.set(x, y, z); return o;
};
const rz = (m, z) => { m.rotation.z = z; return m; };
function eyes(group, s, x = 0.5) {
  const w = mat(0xffffff), b = mat(0x0b132b);
  for (const z of [-1, 1]) {
    group.add(part(geo.sphere, w, 0.2 * s, 0.2 * s, 0.2 * s, x * s, 0.18 * s, z * 0.32 * s));
    group.add(part(geo.sphere, b, 0.1 * s, 0.1 * s, 0.1 * s, (x + 0.1) * s, 0.18 * s, z * 0.36 * s));
  }
}

/** Ikan hadap +X. size = jari-jari badan dalam unit dunia. */
export function buildFish(def, s) {
  const g = new THREE.Group();
  const c = def.color, m = mat(c, { glow: def.glow });
  const dark = mat(new THREE.Color(c).multiplyScalar(0.6).getHex(), { glow: def.glow });
  const tail = new THREE.Group(); tail.name = 'tail'; g.add(tail);
  switch (def.shape) {
    case 'long':
      g.add(part(geo.sphere, m, 1.7 * s, 0.4 * s, 0.38 * s));
      tail.position.x = -1.6 * s; tail.add(rz(part(geo.cone, dark, 0.6 * s, 0.9 * s, 0.12 * s, -0.3 * s, 0, 0), -Math.PI / 2));
      g.add(part(geo.cone, dark, 0.6 * s, 0.35 * s, 0.08 * s, 0, 0.45 * s, 0));
      eyes(g, s, 1.3);
      break;
    case 'ray':
      g.add(part(geo.sphere, m, 1.2 * s, 0.22 * s, 1.5 * s));
      g.add(rz(part(geo.cone, dark, 0.15 * s, 1.5 * s, 0.15 * s, -1.6 * s, 0, 0), -Math.PI / 2));
      eyes(g, s, 0.8);
      break;
    case 'shark':
      g.add(part(geo.sphere, m, 1.6 * s, 0.5 * s, 0.5 * s));
      g.add(part(geo.cone, dark, 0.35 * s, 0.9 * s, 0.1 * s, 0, 0.8 * s, 0));
      tail.position.x = -1.5 * s; tail.add(rz(part(geo.cone, dark, 0.5 * s, 0.9 * s, 0.1 * s, -0.2 * s, 0.1 * s, 0), -Math.PI / 2));
      eyes(g, s, 1.1);
      break;
    case 'octo': case 'squid': {
      const h = part(geo.sphere, m, 0.9 * s, 0.7 * s, 0.7 * s, 0.2 * s, 0, 0); g.add(h);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        g.add(rz(part(geo.cone, dark, 0.14 * s, 1.1 * s, 0.14 * s, -0.5 * s, Math.sin(a) * 0.4 * s, Math.cos(a) * 0.4 * s), Math.PI / 2));
      }
      eyes(g, s, 0.75);
      break;
    }
    case 'angler':
      g.add(part(geo.sphere, m, 1.0 * s, 0.85 * s, 0.85 * s));
      g.add(part(geo.sphere, mat(0xfff3b0, { glow: true }), 0.2 * s, 0.2 * s, 0.2 * s, 0.9 * s, 1.1 * s, 0));
      tail.position.x = -1.0 * s; tail.add(rz(part(geo.cone, dark, 0.5 * s, 0.7 * s, 0.1 * s, -0.2 * s, 0, 0), -Math.PI / 2));
      eyes(g, s, 0.6);
      break;
    default:
      g.add(part(geo.sphere, m, 1.0 * s, 0.62 * s, 0.4 * s));
      g.add(part(geo.cone, dark, 0.35 * s, 0.55 * s, 0.08 * s, 0, 0.6 * s, 0));
      tail.position.x = -0.9 * s; tail.add(rz(part(geo.cone, dark, 0.55 * s, 0.7 * s, 0.1 * s, -0.25 * s, 0, 0), -Math.PI / 2));
      eyes(g, s, 0.55);
  }
  if (def.glow) { const l = new THREE.PointLight(c, 1.2, s * 7); g.add(l); }
  g.userData.tail = tail;
  return g;
}

/** Kail karakter (menghadap +Z). */
export function buildHook(color) {
  const g = new THREE.Group();
  const m = mat(color, { extra: { metalness: 0.6, roughness: 0.3 } });
  const head = part(geo.sphere, m, 0.34, 0.34, 0.34, 0, 0.1, 0); g.add(head);
  const arc = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.075, 8, 18, Math.PI * 1.1), m);
  arc.position.set(0, -0.3, 0); arc.rotation.z = Math.PI * 1.05; g.add(arc);
  g.add(rz(part(geo.cone, m, 0.07, 0.2, 0.07, -0.34, -0.22, 0), 0.2));
  const w = mat(0xffffff), b = mat(0x0b132b);
  const eyeL = new THREE.Group(), eyeR = new THREE.Group();
  for (const [e, x] of [[eyeL, -0.13], [eyeR, 0.13]]) {
    e.position.set(x, 0.16, 0.28);
    e.add(part(geo.sphere, w, 0.1, 0.1, 0.06)); e.add(part(geo.sphere, b, 0.05, 0.05, 0.05, 0, 0, 0.04));
    g.add(e);
  }
  g.userData = { head, eyeL, eyeR, body: m };
  return g;
}

export function buildOxygen() {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(geo.sphere, new THREE.MeshStandardMaterial({ color: 0x10b981, transparent: true, opacity: 0.45, emissive: 0x10b981, emissiveIntensity: 0.5, roughness: 0.2 })));
  g.add(part(geo.sphere, mat(0xffffff, { glow: true }), 0.3, 0.3, 0.3));
  return g;
}

export function buildHazard(def, cold) {
  const g = new THREE.Group();
  const id = cold ? 'ice' : def.id, c = cold ? 0x90e0ef : def.color;
  const m = mat(c, { extra: cold ? { transparent: true, opacity: 0.85 } : {} });
  switch (id) {
    case 'jelly':
      g.add(part(geo.sphere, mat(c, { glow: true, extra: { transparent: true, opacity: 0.85 } }), 0.9, 0.7, 0.9));
      for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28; g.add(part(geo.cyl, m, 0.05, 0.9, 0.05, Math.cos(a) * 0.4, -0.8, Math.sin(a) * 0.4)); }
      break;
    case 'mine':
      g.add(part(geo.sphere, m, 0.8, 0.8, 0.8));
      for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28; g.add(rz(part(geo.cone, mat(0xb91c1c), 0.14, 0.4, 0.14, Math.cos(a) * 0.9, Math.sin(a) * 0.9, 0), a - Math.PI / 2)); }
      break;
    case 'boot': g.add(part(geo.box, m, 0.5, 0.9, 0.5)); g.add(part(geo.box, m, 0.95, 0.35, 0.5, 0.35, -0.5, 0)); break;
    case 'ice': g.add(part(geo.oct, m, 0.85, 1.0, 0.8)); break;
    default: g.add(rz(part(geo.cyl, m, 0.22, 1.5, 0.22), Math.PI / 2.4)); g.add(part(geo.ico, m, 0.35, 0.35, 0.35, -0.5, 0.3, 0));
  }
  return g;
}

export function buildChest() {
  const g = new THREE.Group();
  g.add(part(geo.box, mat(0x92400e), 1.2, 0.7, 0.8));
  g.add(rz(part(geo.cyl, mat(0xb45309), 0.4, 1.2, 0.4, 0, 0.35, 0), Math.PI / 2));
  g.add(part(geo.box, mat(0xfbbf24, { glow: true }), 0.18, 0.22, 0.85, 0, 0.1, 0));
  return g;
}

export function buildCoin() {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.1, 16), mat(0xfbbf24, { glow: true, extra: { metalness: 0.7 } }));
  m.rotation.x = Math.PI / 2; const g = new THREE.Group(); g.add(m); return g;
}

export function buildBoat() {
  const g = new THREE.Group();
  const hull = part(geo.box, mat(0x8d5524), 2.2, 0.4, 1.0); g.add(hull);
  g.add(part(geo.box, mat(0xc68642), 1.9, 0.08, 0.8, 0, 0.24, 0));
  return g;
}

export function disposeObject(o) { o.traverse(c => { if (c.isMesh && c.userData.ownGeo) c.geometry.dispose(); }); }
