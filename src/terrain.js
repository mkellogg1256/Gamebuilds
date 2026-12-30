// Terrain of Aureliaen — pure math, shared by the world builder, gameplay and the map.
export const WORLD = { half: 300, sea: 0 };
export const LOUGH = { x: 0, z: -60, rx: 40, rz: 30 };

export const PLACES = {
  monastery: { x: -200, z: 90, y: 3.2, name: 'Oileán-na-hÀirde', sub: 'Monastery Island' },
  causeway: { x: -172, z: 88, y: 2.8 },
  dunGlas: { x: -112, z: 50, y: 5.8, name: 'Dun-Glas', sub: 'The Marches' },
  beacon1: { x: -92, z: 14, y: 12.0, name: 'Cairn of the Marches' },
  watchtower: { x: -66, z: 74, y: 8.5, name: 'The Old Watchtower' },
  waystone1: { x: -112, z: -1, y: 7.0, name: 'Waystone of the Marches' },
  bothy: { x: 0, z: -18, y: 6.5, name: "Ealasaid's Hearth" },
  glenWest: { x: -48, z: -42, y: 6.3, name: 'Baile nan Cnò' },
  glenEast: { x: 45, z: -46, y: 6.3, name: 'Baile na Feàrna' },
  wolfDen: { x: 26, z: -100, y: 5.6, name: 'The Sunken Cellar' },
  rath: { x: 0, z: -60, y: 5.3, name: 'Rath-Sìth', sub: 'The First Beacon' },
  waystone2: { x: 48, z: -92, y: 7.2, name: 'Waystone of the Sound' },
  aird: { x: 108, z: -106, y: 4.4, name: "Aird a' Chuain", sub: "The Sound of Tir-Mòr" },
  airdDock: { x: 112, z: -73, y: 2.0, name: "Aird a' Chuain Harbour" },
  forgeDock: { x: 66, z: -172, y: 2.8, name: 'High Forges Landing' },
  forges: { x: 52, z: -204, y: 17.5, name: 'The High Forges' },
  beacon3: { x: 40, z: -211, y: 25.5, name: 'Cairn of the High Frost' },
  wreck: { x: 76, z: -220, y: 11.5, name: 'The Stranded Longship' },
  torCamp: { x: 0, z: -246, y: 4.5, name: "Tor-na-Falaich Shore" },
  tor: { x: -6, z: -272, y: 18.0, name: 'Tor-na-Falaich', sub: 'The Cairn of the Hollow' },
  cairnHeart: { x: -6, z: -280, y: 18.0, name: 'The Cairn Mouth' },
};

export const ISLAND_LABELS = [
  { name: 'The Marches', x: -118, z: 60, sub: 'Oileán-na-hÀirde' },
  { name: 'The Sinking Glens', x: 0, z: -40, sub: 'Rath-Sìth' },
  { name: 'The Sound of Tir-Mòr', x: 94, z: -134, sub: 'The High Frost' },
  { name: 'Tor-na-Falaich', x: -6, z: -268, sub: 'The Cairn' },
];

// ---------- deterministic noise ----------
export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hash2(ix, iz) {
  let h = Math.imul(ix | 0, 374761393) + Math.imul(iz | 0, 668265263);
  h = (h ^ (h >>> 13)) * 1274126177;
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967296;
}
export function valueNoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz), b = hash2(ix + 1, iz), c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
  return (a + (b - a) * ux) * (1 - uz) + (c + (d - c) * ux) * uz;
}
export function fbm(x, z, oct = 4, gain = 0.5, lac = 2.03) {
  let amp = 0.5, freq = 1, sum = 0, norm = 0;
  for (let i = 0; i < oct; i++) {
    sum += amp * valueNoise(x * freq + i * 17.3, z * freq - i * 9.1);
    norm += amp; amp *= gain; freq *= lac;
  }
  return sum / norm; // 0..1
}
export function ridge(x, z, oct = 4) {
  let amp = 0.5, freq = 1, sum = 0, norm = 0;
  for (let i = 0; i < oct; i++) {
    const n = 1 - Math.abs(valueNoise(x * freq + i * 5.7, z * freq + i * 13.1) * 2 - 1);
    sum += amp * n * n; norm += amp; amp *= 0.5; freq *= 2.07;
  }
  return sum / norm;
}
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

// island shapes: [cx, cz, rx, rz, baseHeight, seedOffset]
const BLOBS = [
  // Oileán-na-hÀirde & the Marches
  [-200, 90, 21, 26, 3.4, 1],
  [-118, 46, 68, 86, 9.0, 2],
  // The Sinking Glens
  [0, -60, 66, 64, 9.5, 3],
  // Aird a' Chuain
  [108, -104, 36, 38, 8.0, 4],
  // High Forges
  [52, -208, 38, 40, 14.0, 5],
  // Tor-na-Falaich
  [-6, -266, 28, 26, 13.0, 6],
  // wild islets
  [166, -42, 17, 21, 5.5, 7],
  [154, -128, 9, 14, 4.0, 8],
  [-246, -42, 19, 27, 6.0, 9],
  [-98, -182, 24, 29, 7.0, 10],
  [-36, -152, 11, 9, 4.0, 11],
  [-224, -172, 12, 17, 4.5, 12],
  [138, -236, 14, 20, 5.0, 13],
];

const RIDGES = [
  // tidal causeway from the monastery to the Marches
  [-181, 89, -164, 86, 5.2, 2.8],
  // high shoulder joining the glens waystones
];

// flat places: [cx, cz, rx, rz, height, inner]
const FLATS = [
  [-200, 90, 19, 23, 3.2, 0.72],
  [-112, 50, 24, 20, 5.8, 0.68],
  [-92, 14, 9, 9, 12.0, 0.55],
  [-66, 74, 10, 10, 8.5, 0.55],
  [-112, -1, 6, 6, 7.2, 0.5],
  [0, -18, 10, 9, 6.5, 0.62],
  [-48, -42, 20, 18, 6.3, 0.66],
  [45, -46, 18, 18, 6.3, 0.66],
  [26, -100, 10, 10, 5.6, 0.58],
  [48, -92, 6.5, 6.5, 7.4, 0.5],
  [108, -106, 22, 19, 4.4, 0.66],
  [112, -73, 7, 6, 2.0, 0.55],
  [66, -172, 8, 6.5, 2.8, 0.55],
  [52, -204, 16, 14, 17.5, 0.62],
  [40, -211, 6.5, 6.5, 25.5, 0.52],
  [76, -220, 8, 7, 11.5, 0.55],
  [0, -246, 10, 7, 4.5, 0.55],
  [-6, -273, 19, 16, 18.0, 0.66],
];

export function inLough(x, z) {
  const dx = (x - LOUGH.x) / LOUGH.rx, dz = (z - LOUGH.z) / LOUGH.rz;
  return dx * dx + dz * dz < 1;
}

export function inLoughIce(x, z) {
  const dx = (x - LOUGH.x) / (LOUGH.rx + 0.5), dz = (z - LOUGH.z) / (LOUGH.rz + 0.5);
  return dx * dx + dz * dz < 1;
}

export function heightAt(x, z) {
  let h = -14;
  // islands
  for (let i = 0; i < BLOBS.length; i++) {
    const [cx, cz, rx, rz, base, seed] = BLOBS[i];
    const dx = (x - cx) / rx, dz = (z - cz) / rz;
    const d0 = Math.sqrt(dx * dx + dz * dz);
    if (d0 > 1.35) continue;
    const warp = 1 + 0.16 * (fbm(x * 0.028 + seed * 7.1, z * 0.028 - seed * 3.3, 3) - 0.5) * 2
                  + 0.07 * (fbm(x * 0.085 + seed, z * 0.085 + seed * 2, 2) - 0.5) * 2;
    const d = d0 * warp;
    if (d < 1.05) {
      const m = smoothstep(1.05, 0.62, d);
      const cand = -10 + (base + 10) * m;
      if (cand > h) h = cand;
    }
  }
  // ridges / causeways
  for (let i = 0; i < RIDGES.length; i++) {
    const [ax, az, bx, bz, w, hh] = RIDGES[i];
    const vx = bx - ax, vz = bz - az;
    const t = clamp(((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz), 0, 1);
    const px = ax + vx * t, pz = az + vz * t;
    const d = Math.hypot(x - px, z - pz);
    const m = smoothstep(w, w * 0.18, d);
    if (m > 0) {
      const wob = 0.85 + 0.3 * valueNoise(x * 0.2, z * 0.2);
      const cand = -10 + (hh * wob + 10) * m;
      if (cand > h) h = cand;
    }
  }
  // natural relief only where there is land
  const landMask = smoothstep(-2, 5, h);
  const big = fbm(x * 0.017 + 4.2, z * 0.017 - 1.7, 4) - 0.5;
  const r = ridge(x * 0.024 + 11.0, z * 0.024 + 3.0, 4) - 0.42;
  const small = (fbm(x * 0.085, z * 0.085, 3) - 0.5);
  h += landMask * (big * 11.0 + r * 9.5 + small * 2.2);

  // special mountain shoulders (before the flats level their summits)
  const peaks = [
    [-92, 14, 22, 8.0, 0.7],
    [52, -204, 36, 11.0, 0.6],
    [-6, -270, 24, 8.0, 0.7],
    [-142, 88, 26, 7.0, 0.6], // Marches western cliff
    [-56, 96, 20, 6.0, 0.6],
    [-42, -12, 20, 5.0, 0.6],
    [26, -96, 16, 3.5, 0.6],
    [94, -124, 22, 5.0, 0.6],
    [88, -224, 22, 7.0, 0.6],
  ];
  for (let i = 0; i < peaks.length; i++) {
    const [px, pz, rad, amt, sharp] = peaks[i];
    const d = Math.hypot(x - px, z - pz) / rad;
    if (d < 1) {
      h += Math.pow(1 - d, 1.6) * amt * landMask;
    }
  }

  // level village and ritual grounds
  for (let i = 0; i < FLATS.length; i++) {
    const [fx, fz, rx, rz, fh, inner] = FLATS[i];
    const dx = (x - fx) / rx, dz = (z - fz) / rz;
    const d = Math.sqrt(dx * dx + dz * dz);
    if (d < 1) {
      const w = 1 - smoothstep(inner, 1.0, d);
      h = lerp(h, fh, w);
    }
  }

  // the pilgrim way: a walkable ramp from the shore camp up to the cairn plateau
  {
    const ax = -2.5, az = -243.5, bx = -6.0, bz = -264.5;
    const vx = bx - ax, vz = bz - az;
    const t = clamp(((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz), 0, 1);
    const px = ax + vx * t, pz = az + vz * t;
    const d = Math.hypot(x - px, z - pz);
    if (d < 4.5) {
      const w = 1 - smoothstep(1.5, 4.5, d);
      const rise = t * t * (3 - 2 * t);
      h = lerp(h, lerp(4.5, 18.0, rise), w);
    }
  }

  // carve the lough in the Sinking Glens
  const lx = (x - LOUGH.x) / LOUGH.rx, lz = (z - LOUGH.z) / LOUGH.rz;
  const ld = Math.sqrt(lx * lx + lz * lz) * (1 + 0.08 * (valueNoise(x * 0.09 + 3, z * 0.09 - 5) - 0.5));
  if (ld < 1.18) {
    const w = 1 - smoothstep(0.72, 1.18, ld);
    h = lerp(h, -7.0, w);
  }
  // Rath-Sìth rises from the middle of the lough
  {
    const dx = (x - 0) / 12.5, dz = (z + 60) / 9.5;
    const d = Math.sqrt(dx * dx + dz * dz);
    if (d < 1.25) {
      const w = 1 - smoothstep(0.62, 1.25, d);
      h = lerp(h, 5.3, w);
    }
  }
  // world rim sinks beneath the sea
  const rim = Math.max(Math.abs(x), Math.abs(z));
  if (rim > 282) h = lerp(h, -14, smoothstep(282, 300, rim));
  return h;
}

// Ground height the player can stand on: frozen lough becomes walkable in deep winter
export function groundY(x, z, act) {
  if ((act === 2 || act === 3) && inLoughIce(x, z)) {
    const dh = heightAt(x, z);
    if (dh < 0.15) return 0.15;
    return dh;
  }
  return heightAt(x, z);
}

export function terrainSlope(x, z) {
  const e = 1.2;
  const hx = heightAt(x + e, z) - heightAt(x - e, z);
  const hz = heightAt(x, z + e) - heightAt(x, z - e);
  return Math.sqrt(hx * hx + hz * hz) / (2 * e);
}
