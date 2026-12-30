// Procedural textures, shared materials, geometry helpers and static batching.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';
import { mulberry32 } from './terrain.js';

const C = (w, h, draw) => {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  return c;
};
function tex(canvas, { repeat = [1, 1], srgb = true, aniso = 4 } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  return t;
}
function speckle(ctx, w, h, n, rng, colors, minR = 0.5, maxR = 2.2) {
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = colors[(rng() * colors.length) | 0];
    ctx.globalAlpha = 0.08 + rng() * 0.22;
    const r = minR + rng() * (maxR - minR);
    ctx.beginPath(); ctx.arc(rng() * w, rng() * h, r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function makeTextures() {
  const rng = mulberry32(1337);
  const T = {};

  // ---- stone wall ----
  T.stone = tex(C(256, 256, (x, w, h) => {
    x.fillStyle = '#39352f'; x.fillRect(0, 0, w, h);
    const rows = 6, rh = h / rows;
    for (let r = 0; r < rows; r++) {
      let px = -rng() * 30;
      const y = r * rh + 1.5;
      while (px < w) {
        const bw = 28 + rng() * 38;
        const tone = 112 + rng() * 42;
        x.fillStyle = `rgb(${tone + 8},${tone + 2},${tone - 8})`;
        x.beginPath(); x.roundRect(px + 1.5, y, bw - 3, rh - 3, 4); x.fill();
        x.fillStyle = 'rgba(255,244,220,.10)';
        x.beginPath(); x.roundRect(px + 3, y + 1.5, bw - 8, 3, 2); x.fill();
        px += bw;
      }
    }
    speckle(x, w, h, 520, rng, ['#2e2b26', '#a39a88', '#5c5b45', '#d3c6aa'], 0.6, 2.4);
  }));

  // ---- dark slate ----
  T.slate = tex(C(256, 256, (x, w, h) => {
    x.fillStyle = '#25282b'; x.fillRect(0, 0, w, h);
    const rows = 7, rh = h / rows;
    for (let r = 0; r < rows; r++) {
      let px = -rng() * 40;
      while (px < w) {
        const bw = 22 + rng() * 32, tone = 58 + rng() * 35;
        x.fillStyle = `rgb(${tone},${tone + 4},${tone + 9})`;
        x.beginPath(); x.roundRect(px + 1, r * rh + 1, bw - 2, rh - 2, 2); x.fill();
        px += bw;
      }
    }
    speckle(x, w, h, 260, rng, ['#15171a', '#7b838c', '#4d5c56'], 0.5, 2);
  }));

  // ---- thatch ----
  T.thatch = tex(C(256, 256, (x, w, h) => {
    x.fillStyle = '#7b6138'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) {
      const px = rng() * w, py = rng() * h, len = 8 + rng() * 22;
      const g = 92 + rng() * 65;
      x.strokeStyle = `rgba(${g + 30},${g + 10},${g - 26},${0.25 + rng() * 0.4})`;
      x.lineWidth = 0.7 + rng() * 1.4;
      x.beginPath(); x.moveTo(px, py); x.lineTo(px + (rng() - 0.5) * 4, py + len); x.stroke();
    }
    x.fillStyle = 'rgba(38,30,18,.22)';
    for (let i = 0; i < 5; i++) x.fillRect(0, i * 54 + rng() * 9, w, 3);
  }));

  // ---- weathered wood planks ----
  T.wood = tex(C(256, 256, (x, w, h) => {
    x.fillStyle = '#4b3727'; x.fillRect(0, 0, w, h);
    for (let p = 0; p < 5; p++) {
      const px = p * w / 5;
      const tone = 62 + rng() * 24;
      x.fillStyle = `rgb(${tone + 20},${tone + 2},${tone - 16})`;
      x.fillRect(px + 1.5, 0, w / 5 - 3, h);
      for (let i = 0; i < 26; i++) {
        x.strokeStyle = `rgba(25,16,10,${0.12 + rng() * 0.22})`;
        x.lineWidth = 0.6 + rng();
        const gx = px + 4 + rng() * (w / 5 - 8);
        x.beginPath(); x.moveTo(gx, 0); x.bezierCurveTo(gx + rng() * 6 - 3, h * 0.3, gx + rng() * 6 - 3, h * 0.6, gx + rng() * 3 - 1.5, h); x.stroke();
      }
      x.fillStyle = 'rgba(12,8,5,.55)'; x.fillRect(px, 0, 2, h);
    }
    speckle(x, w, h, 100, rng, ['#251b14', '#9a7b57'], 0.5, 2);
  }));

  // ---- turf ----
  T.turf = tex(C(256, 256, (x, w, h) => {
    x.fillStyle = '#4d4931'; x.fillRect(0, 0, w, h);
    speckle(x, w, h, 800, rng, ['#333a25', '#6d6139', '#5b5230', '#2e2a1d', '#7a7448'], 1, 4.5);
    for (let i = 0; i < 160; i++) {
      x.strokeStyle = 'rgba(132,122,66,.5)'; x.lineWidth = 1;
      const px = rng() * w, py = rng() * h;
      x.beginPath(); x.moveTo(px, py); x.lineTo(px + rng() * 6 - 3, py - 4 - rng() * 8); x.stroke();
    }
  }));

  // ---- linen / sail ----
  T.linen = tex(C(128, 128, (x, w, h) => {
    x.fillStyle = '#cfc4a8'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < w; i += 4) {
      x.fillStyle = 'rgba(72,58,40,.12)'; x.fillRect(i, 0, 1, h);
      x.fillStyle = 'rgba(255,248,226,.12)'; x.fillRect(0, i, w, 1);
    }
    speckle(x, w, h, 180, rng, ['#897c63', '#e4dbc3', '#6f6856'], 0.5, 2);
  }));

  // ---- rope / fur-ish noise for cloaks ----
  T.wool = tex(C(128, 128, (x, w, h) => {
    x.fillStyle = '#9b958c'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      x.strokeStyle = `rgba(${rng() > .5 ? 240 : 30},${rng() > .5 ? 236 : 28},${rng() > .5 ? 226 : 24},${0.05 + rng() * 0.12})`;
      x.lineWidth = 0.8; const px = rng() * w, py = rng() * h, a = rng() * 6.28;
      x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * 4, py + Math.sin(a) * 4); x.stroke();
    }
  }));

  // ---- glassy black ice with cracks ----
  T.ice = tex(C(512, 512, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#9fb0b6'); g.addColorStop(.45, '#c7d3d6'); g.addColorStop(1, '#7f949c');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 28; i++) {
      x.fillStyle = `rgba(30,48,58,${0.05 + rng() * 0.12})`;
      x.beginPath(); x.ellipse(rng() * w, rng() * h, 20 + rng() * 80, 8 + rng() * 34, rng() * 3, 0, 7); x.fill();
    }
    for (let i = 0; i < 42; i++) {
      let px = rng() * w, py = rng() * h, a = rng() * 6.28;
      x.strokeStyle = `rgba(232,245,247,${0.25 + rng() * 0.45})`;
      x.lineWidth = 0.6 + rng() * 1.6;
      x.beginPath(); x.moveTo(px, py);
      for (let s = 0; s < 8; s++) { a += (rng() - .5) * .9; px += Math.cos(a) * (8 + rng() * 22); py += Math.sin(a) * (8 + rng() * 22); x.lineTo(px, py); }
      x.stroke();
    }
    speckle(x, w, h, 220, rng, ['#f4fbfc', '#5c747d'], 0.5, 2);
  }));

  // ---- radial glow ----
  T.glow = tex(C(128, 128, (x, w, h) => {
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.65)');
    g.addColorStop(.55, 'rgba(255,255,255,.2)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
  }), { repeat: [1, 1], srgb: false });

  // ---- soft smoke puff ----
  T.smoke = tex(C(128, 128, (x, w, h) => {
    for (let i = 0; i < 15; i++) {
      const px = 64 + (rng() - .5) * 42, py = 64 + (rng() - .5) * 42, r = 20 + rng() * 26;
      const g = x.createRadialGradient(px, py, 0, px, py, r);
      g.addColorStop(0, 'rgba(255,255,255,.22)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill();
    }
  }), { repeat: [1, 1], srgb: false });

  // ---- flame ----
  T.flame = tex(C(128, 192, (x, w, h) => {
    x.clearRect(0, 0, w, h);
    const tongue = (scale, c0, c1, c2) => {
      x.save(); x.translate(w / 2, h); x.scale(scale, scale);
      const g = x.createLinearGradient(0, 0, 0, -h * .92);
      g.addColorStop(0, c0); g.addColorStop(.35, c1); g.addColorStop(1, c2);
      x.fillStyle = g; x.beginPath();
      x.moveTo(0, 0); x.bezierCurveTo(-46, -8, -40, -72, -8, -112);
      x.bezierCurveTo(-4, -140, 4, -160, 10, -180);
      x.bezierCurveTo(24, -134, 46, -100, 38, -58);
      x.bezierCurveTo(34, -24, 22, -4, 0, 0);
      x.fill(); x.restore();
    };
    x.shadowColor = '#ff7a20'; x.shadowBlur = 22;
    tongue(1.0, 'rgba(255,90,18,.9)', 'rgba(255,138,32,.95)', 'rgba(255,64,10,0)');
    x.shadowBlur = 10;
    tongue(0.68, '#ffb63a', '#ffe08a', 'rgba(255,220,130,0)');
    tongue(0.38, '#fff6cf', '#ffffff', 'rgba(255,255,255,0)');
  }), { repeat: [1, 1], srgb: true });

  // ---- rune / triskelion circle ----
  T.rune = tex(C(256, 256, (x, w, h) => {
    x.clearRect(0, 0, w, h);
    x.strokeStyle = 'rgba(255,255,255,.92)'; x.lineCap = 'round';
    x.lineWidth = 3.2; x.beginPath(); x.arc(128, 128, 106, 0, 7); x.stroke();
    x.lineWidth = 1.6; x.beginPath(); x.arc(128, 128, 92, 0, 7); x.stroke();
    // three interlocking spirals
    for (let k = 0; k < 3; k++) {
      x.save(); x.translate(128, 128); x.rotate(k * Math.PI * 2 / 3);
      x.lineWidth = 5; x.beginPath();
      for (let i = 0; i <= 70; i++) {
        const t = i / 70, a = t * Math.PI * 2.4, r = 10 + t * 62;
        const px = Math.cos(a) * r + 18 * t, py = Math.sin(a) * r - 14 * t;
        i ? x.lineTo(px, py) : x.moveTo(px, py);
      }
      x.stroke(); x.restore();
    }
    // rune marks around the rim
    for (let i = 0; i < 24; i++) {
      const a = i / 24 * Math.PI * 2;
      x.save(); x.translate(128 + Math.cos(a) * 99, 128 + Math.sin(a) * 99); x.rotate(a + Math.PI / 2);
      x.lineWidth = 2.4; x.beginPath();
      const kind = i % 6;
      x.moveTo(0, -7); x.lineTo(0, 7);
      if (kind === 0) { x.moveTo(-6, 0); x.lineTo(6, 0); }
      if (kind === 1) { x.moveTo(-5, -6); x.lineTo(0, 0); x.lineTo(5, -6); }
      if (kind === 2) { x.moveTo(-5, 7); x.lineTo(0, -7); x.lineTo(5, 7); }
      if (kind === 3) { x.moveTo(-5, -5); x.lineTo(5, 5); x.moveTo(5, -5); x.lineTo(-5, 5); }
      if (kind === 4) { x.moveTo(-5, 0); x.lineTo(0, -6); x.lineTo(5, 0); }
      if (kind === 5) { x.moveTo(-5, -6); x.lineTo(-5, 6); x.lineTo(5, 2); }
      x.stroke(); x.restore();
    }
  }), { repeat: [1, 1], srgb: false });

  // ---- clan emblem: knot ----
  T.emblem = tex(C(256, 256, (x, w, h) => {
    x.clearRect(0, 0, w, h);
    x.strokeStyle = 'rgba(245,232,205,.95)'; x.lineWidth = 12; x.lineJoin = 'round';
    x.beginPath(); x.arc(128, 128, 86, 0, 7); x.stroke();
    x.lineWidth = 9;
    for (let k = 0; k < 4; k++) {
      x.save(); x.translate(128, 128); x.rotate(k * Math.PI / 2 + Math.PI / 4);
      x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(28, -18, 44, -50, 0, -62); x.bezierCurveTo(-34, -44, -22, -18, 0, 0); x.stroke();
      x.restore();
    }
    x.beginPath(); x.arc(128, 128, 15, 0, 7); x.stroke();
  }), { repeat: [1, 1], srgb: false });

  // ---- snowflake / dust sprite ----
  T.dot = tex(C(64, 64, (x, w, h) => {
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.4, 'rgba(255,255,255,.75)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
  }), { repeat: [1, 1], srgb: false });

  // ---- parchment noise for UI ornaments (not used as 3D map) ----
  T.grain = tex(C(256, 256, (x, w, h) => {
    x.fillStyle = '#808080'; x.fillRect(0, 0, w, h);
    speckle(x, w, h, 2400, rng, ['#000000', '#ffffff', '#4a4a4a'], 0.4, 1.3);
  }), { repeat: [4, 4], srgb: false });

  return T;
}

export function makeMaterials(T) {
  const std = (o) => new THREE.MeshStandardMaterial(o);
  const M = {};
  M.stone = std({ map: T.stone, color: 0xcfc7b6, roughness: 0.96, metalness: 0 });
  M.stoneWarm = std({ map: T.stone, color: 0xd9c8a8, roughness: 0.97 });
  M.stoneDark = std({ map: T.slate, color: 0xb9bcbe, roughness: 0.93 });
  M.stoneRough = std({ map: T.stone, color: 0xb0a895, roughness: 1, flatShading: true });
  M.slate = std({ map: T.slate, color: 0xaeb4ba, roughness: 0.85 });
  M.thatch = std({ map: T.thatch, color: 0xd7b77e, roughness: 1 });
  M.thatchDark = std({ map: T.thatch, color: 0x9b7a50, roughness: 1 });
  M.wood = std({ map: T.wood, color: 0xbda07e, roughness: 0.9 });
  M.woodDark = std({ map: T.wood, color: 0x67513c, roughness: 0.93 });
  M.woodPale = std({ map: T.wood, color: 0xd8c3a0, roughness: 0.9 });
  M.turf = std({ map: T.turf, color: 0xb7ab84, roughness: 1 });
  M.turfDark = std({ map: T.turf, color: 0x8b8262, roughness: 1 });
  M.iron = std({ color: 0x3b3f43, roughness: 0.45, metalness: 0.78 });
  M.ironDark = std({ color: 0x22262a, roughness: 0.58, metalness: 0.62 });
  M.gold = std({ color: 0xc9a45d, roughness: 0.36, metalness: 0.82 });
  M.bronze = std({ color: 0x9a713d, roughness: 0.42, metalness: 0.7 });
  M.window = new THREE.MeshStandardMaterial({ color: 0x3a2412, emissive: 0xffa03a, emissiveIntensity: 2.9, roughness: 0.7 });
  M.windowDim = new THREE.MeshStandardMaterial({ color: 0x2e2118, emissive: 0xc8702a, emissiveIntensity: 1.1, roughness: 0.8 });
  M.ember = new THREE.MeshStandardMaterial({ color: 0x2a0f06, emissive: 0xff5a18, emissiveIntensity: 2.5, roughness: 0.8 });
  M.linen = std({ map: T.linen, color: 0xe2d7bd, roughness: 1, side: THREE.DoubleSide });
  M.sail = std({ map: T.linen, color: 0xc4b08e, roughness: 1, side: THREE.DoubleSide });
  M.clothRed = std({ map: T.wool, color: 0xa84b38, roughness: 1, side: THREE.DoubleSide });
  M.clothBlue = std({ map: T.wool, color: 0x44687f, roughness: 1, side: THREE.DoubleSide });
  M.clothGreen = std({ map: T.wool, color: 0x56774d, roughness: 1, side: THREE.DoubleSide });
  M.clothOchre = std({ map: T.wool, color: 0xc2924a, roughness: 1, side: THREE.DoubleSide });
  M.clothPurple = std({ map: T.wool, color: 0x6b4f70, roughness: 1, side: THREE.DoubleSide });
  M.clothGray = std({ map: T.wool, color: 0x8e8f8c, roughness: 1, side: THREE.DoubleSide });
  M.clothBrown = std({ map: T.wool, color: 0x6d543d, roughness: 1, side: THREE.DoubleSide });
  M.clothBlack = std({ map: T.wool, color: 0x2c2b2d, roughness: 1, side: THREE.DoubleSide });
  M.leather = std({ map: T.wool, color: 0x644730, roughness: 0.85 });
  M.bone = std({ color: 0xd9d1bd, roughness: 0.8 });
  M.dark = new THREE.MeshBasicMaterial({ color: 0x050607 });
  M.rune = new THREE.MeshBasicMaterial({ map: T.rune, color: 0xa6d9e2, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  M.runeWarm = new THREE.MeshBasicMaterial({ map: T.rune, color: 0xffc36a, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  M.emblem = new THREE.MeshBasicMaterial({ map: T.emblem, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide });
  M.ice = new THREE.MeshPhysicalMaterial({ map: T.ice, color: 0xcfe0e4, roughness: 0.16, metalness: 0.05, clearcoat: 0.7, clearcoatRoughness: 0.2, transparent: true, opacity: 0.93 });
  M.rock = std({ color: 0xffffff, roughness: 0.95, flatShading: true });
  M.glowMap = T.glow;
  return M;
}

// ---------------- geometry helpers ----------------
export function scaleUV(geo, su = 1, sv = 1) {
  const uv = geo.attributes.uv;
  if (!uv) return geo;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
  uv.needsUpdate = true;
  return geo;
}
export function box(w, h, d, u = 0.42, v = 0.42) {
  const g = new THREE.BoxGeometry(w, h, d);
  return scaleUV(g, Math.max(1, Math.round(w * u)), Math.max(1, Math.round(h * v)));
}
export function cyl(rt, rb, h, seg = 10, u = 0.5, v = 0.42, open = false) {
  const g = new THREE.CylinderGeometry(rt, rb, h, seg, 1, open);
  return scaleUV(g, Math.max(1, Math.round((rt + rb) * Math.PI * u)), Math.max(1, Math.round(h * v)));
}
export function cone(r, h, seg = 10, u = 0.5, v = 0.42) {
  const g = new THREE.ConeGeometry(r, h, seg);
  return scaleUV(g, Math.max(1, Math.round(r * 4 * u)), Math.max(1, Math.round(h * v)));
}
export function sphere(r, ws = 12, hs = 8, u = 1, v = 1) {
  const g = new THREE.SphereGeometry(r, ws, hs);
  return scaleUV(g, Math.max(1, Math.round(r * 4 * u)), Math.max(1, Math.round(r * 3 * v)));
}
export function plane(w, h, u = 0.5, v = 0.5) {
  const g = new THREE.PlaneGeometry(w, h);
  return scaleUV(g, Math.max(1, Math.round(w * u)), Math.max(1, Math.round(h * v)));
}
export function dodeca(r = 1, detail = 0) { return new THREE.DodecahedronGeometry(r, detail); }
export function ico(r = 1, detail = 1) { return new THREE.IcosahedronGeometry(r, detail); }

// Gabled roof: eaves width w, depth d, ridge height h, ridge runs along local Z
export function gableRoofGeo(w, d, h) {
  const hw = w / 2, hd = d / 2;
  const p = [
    // left slope
    -hw, 0, hd, 0, h, hd, 0, h, -hd,
    -hw, 0, hd, 0, h, -hd, -hw, 0, -hd,
    // right slope
    hw, 0, hd, hw, 0, -hd, 0, h, -hd,
    hw, 0, hd, 0, h, -hd, 0, h, hd,
    // front gable (+z)
    -hw, 0, hd, hw, 0, hd, 0, h, hd,
    // back gable (-z)
    hw, 0, -hd, -hw, 0, -hd, 0, h, -hd,
    // underside to keep it solid
    -hw, 0, hd, -hw, 0, -hd, hw, 0, -hd,
    -hw, 0, hd, hw, 0, -hd, hw, 0, hd,
  ];
  const uv = [
    -hw, 0, hw, 0, 0, h, -hw, 0, 0, h, -hw, 0,
    hw, 0, 0, h, hw, 0, hw, 0, 0, h, 0, h,
    0, 0, 1, 0, .5, 1, 0, 0, 1, 0, .5, 1,
    0, 0, 1, 0, 1, 0, 0, 0, 1, 0, 0, 0,
  ];
  // U along depth, V up slope; use scaled values for texture repeat
  const uv2 = [];
  for (let i = 0; i < p.length / 3; i++) {
    const x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2];
    uv2.push(z * 1.4, Math.hypot(x, y) * 1.3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv2, 2));
  g.computeVertexNormals();
  return g;
}

export function prismRoofGeo(w, d, h) { return gableRoofGeo(w, d, h); }

// Transform helper
const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3();
export function matrix(x = 0, y = 0, z = 0, ry = 0, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) {
  _p.set(x, y, z); _e.set(rx, ry, rz, 'YXZ'); _q.setFromEuler(_e); _s.set(sx, sy, sz);
  return new THREE.Matrix4().compose(_p, _q, _s);
}
export function rotXZ(dx, dz, ry) {
  const c = Math.cos(ry), s = Math.sin(ry);
  return [dx * c + dz * s, -dx * s + dz * c];
}

// Static batching: geometry per material, merged into one mesh per material
export class Batch {
  constructor() { this.buckets = new Map(); this.count = 0; }
  add(geo, mat, x = 0, y = 0, z = 0, ry = 0, sx = 1, sy = 1, sz = 1, rx = 0, rz = 0) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    // retain only standard attributes
    for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(name)) g.deleteAttribute(name);
    if (!g.attributes.uv) {
      g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    }
    if (!g.attributes.normal) g.computeVertexNormals();
    g.applyMatrix4(matrix(x, y, z, ry, sx, sy, sz, rx, rz));
    if (!this.buckets.has(mat)) this.buckets.set(mat, []);
    this.buckets.get(mat).push(g);
    this.count++;
    return g;
  }
  addGeo(g, mat) {
    let gg = g.index ? g.toNonIndexed() : g.clone();
    for (const name of Object.keys(gg.attributes)) if (!['position', 'normal', 'uv'].includes(name)) gg.deleteAttribute(name);
    if (!gg.attributes.uv) gg.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(gg.attributes.position.count * 2), 2));
    if (!gg.attributes.normal) gg.computeVertexNormals();
    if (!this.buckets.has(mat)) this.buckets.set(mat, []);
    this.buckets.get(mat).push(gg);
    this.count++;
  }
  build(parent, { cast = true, receive = true } = {}) {
    const meshes = [];
    for (const [mat, list] of this.buckets) {
      const merged = mergeGeometries(list, false);
      if (!merged) { console.warn('merge failed for', mat); continue; }
      const mesh = new THREE.Mesh(merged, mat);
      mesh.castShadow = cast && !mat.transparent; mesh.receiveShadow = receive && !mat.transparent;
      mesh.frustumCulled = false;
      parent.add(mesh); meshes.push(mesh);
      list.forEach(g => g.dispose());
    }
    this.buckets.clear();
    return meshes;
  }
}

// A flagpole + banner built as dynamic mesh so it can sway
export function makeBanner(mat, clothMat, worldMat, x, y, z, ry = 0, w = 2.4, h = 3.4) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, h + 1.2, 6), worldMat);
  pole.position.y = (h + 1.2) / 2; pole.castShadow = true; g.add(pole);
  const bolt = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), mat === 'gold' ? worldMat : worldMat);
  // finial uses gold
  bolt.material = clothMat.userData.finial || worldMat; bolt.position.y = h + 1.25; g.add(bolt);
  const geo = new THREE.PlaneGeometry(w, h, 8, 5);
  geo.translate(w / 2, h / 2, 0);
  // pennant cut: move bottom-right corner up
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i), py = pos.getY(i);
    if (px > w * 0.98 && py < 0.05) pos.setY(i, py + h * 0.22);
  }
  geo.computeVertexNormals();
  const cloth = new THREE.Mesh(geo, clothMat);
  cloth.position.set(0.07, h + 0.15, 0);
  cloth.castShadow = true;
  cloth.userData.base = pos.array.slice();
  g.add(cloth);
  const emblem = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.46, w * 0.46), clothMat.userData.emblemMat);
  emblem.position.set(w * 0.44, h * 0.5, 0.03);
  emblem.material.side = THREE.DoubleSide;
  cloth.add(emblem);
  // emblem child coordinates relative to cloth's translated geometry
  emblem.position.set(w * 0.46, h * 0.46, 0.04);
  g.position.set(x, y, z); g.rotation.y = ry;
  g.userData.cloth = cloth; g.userData.phase = Math.random() * 6.28;
  return g;
}
