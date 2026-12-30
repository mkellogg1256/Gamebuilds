// Hand-built settlements and sacred places of Aureliaen — all geometry is batched.
import * as THREE from 'three';
import { PLACES, heightAt, mulberry32 } from './terrain.js';
import { box, cyl, cone, sphere, plane, gableRoofGeo, dodeca, ico, rotXZ } from './gfx.js';

export function buildLandmarks(ctx) {
  const { batch: B, M, colliders, fires, beacons, refs } = ctx;
  const cAdd = (x, z, r) => colliders.push({ type: 'circle', x, z, r });
  const bAdd = (x, z, hw, hd, rot = 0) => colliders.push({ type: 'box', x, z, hw, hd, rot });
  const H = heightAt;
  const _m = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _p = new THREE.Vector3();
  const _s = new THREE.Vector3();
  const _e = new THREE.Euler();

  // ---------------- reusable assemblies ----------------
  function banner(wx, wz, mat, ry = 0, h = 5.2, w = 2.0) {
    const y = H(wx, wz);
    B.add(cyl(0.055, 0.085, h, 6), M.woodDark, wx, y + h / 2 - 0.2, wz);
    B.add(sphere(0.13, 8, 6), M.gold, wx, y + h - 0.16, wz);
    const cloth = new THREE.PlaneGeometry(w, h * 0.42, 1, 1);
    cloth.translate(w / 2, -h * 0.21, 0);
    B.add(cloth, mat, wx, y + h - 0.38, wz, ry);
    const emb = new THREE.PlaneGeometry(w * 0.5, w * 0.5);
    const [ex, ez] = rotXZ(w * 0.48, 0.035, ry);
    B.add(emb, M.emblem, wx + ex, y + h - 0.38 - h * 0.21, wz + ez, ry);
    refs.bannerPos.push({ x: wx, y: y + h, z: wz });
  }

  function house(wx, wz, ry, o = {}) {
    const { w = 6, d = 7.5, wallH = 2.6, roofH = 2.8, baseH = 0.7, wallMat = M.stone, roofMat = M.thatch,
      windows = true, door = true, baseMat = M.stoneRough, smoke = true, collider = true, timber = true } = o;
    const y0 = H(wx, wz);
    const floor = y0 + baseH;
    const loc = (lx, lz) => { const [ax, az] = rotXZ(lx, lz, ry); return [wx + ax, wz + az]; };
    B.add(box(w + 0.5, baseH + 1.1, d + 0.5), baseMat, wx, floor - (baseH + 1.1) / 2, wz, ry);
    B.add(box(w, wallH, d), wallMat, wx, floor + wallH / 2, wz, ry);
    if (timber) {
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const [px, pz] = loc(sx * (w / 2 - 0.05), sz * (d / 2 - 0.05));
        B.add(box(0.24, wallH + 0.15, 0.24), M.woodDark, px, floor + wallH / 2, pz, ry);
      }
      for (const sz of [-1, 1]) {
        const [px, pz] = loc(0, sz * (d / 2 + 0.03));
        B.add(box(w + 0.12, 0.2, 0.14), M.woodDark, px, floor + wallH - 0.12, pz, ry);
        B.add(box(w + 0.12, 0.16, 0.14), M.woodDark, px, floor + 0.18, pz, ry);
      }
    }
    // thatch / slate roof
    B.add(gableRoofGeo(w + 1.05, d + 0.95, roofH), roofMat, wx, floor + wallH, wz, ry);
    // ridge beam and crossed gable finials
    B.add(cyl(0.1, 0.12, d + 1.1, 6), M.woodDark, wx, floor + wallH + roofH + 0.02, wz, ry, 1, 1, 1, Math.PI / 2, 0);
    for (const sz of [-1, 1]) {
      const [px, pz] = loc(0, sz * (d / 2 + 0.47));
      B.add(box(0.14, 0.9, 0.14), M.woodDark, px, floor + wallH + roofH - 0.12, pz, ry, 1, 1, 1, 0, 0.62);
      B.add(box(0.12, 0.7, 0.12), M.woodDark, px, floor + wallH + roofH - 0.12, pz, ry, 1, 1, 1, 0, -0.62);
    }
    if (door) {
      const [dx, dz] = loc(0, d / 2 + 0.045);
      B.add(box(1.22, 2.02, 0.12), M.woodDark, dx, floor + 1.01, dz, ry);
      B.add(box(0.13, 2.12, 0.16), M.woodPale, dx, floor + 1.03, dz, ry, 1, 1, 1, 0, 0); // iron hinge glint
      const [lx, lz] = loc(0, d / 2 + 0.16);
      B.add(box(1.85, 0.24, 0.34), M.stoneWarm, lx, floor + 2.2, lz, ry);
    }
    if (windows) {
      const wy = floor + wallH * 0.6;
      for (const sx of [-1, 1]) {
        if (w < 5.0) continue;
        const [wx2, wz2] = loc(sx * (w / 2 - 1.15), d / 2 + 0.055);
        B.add(box(0.58, 0.68, 0.1), M.window, wx2, wy, wz2, ry);
        const [fx, fz] = loc(sx * (w / 2 - 1.15), d / 2 + 0.12);
        B.add(box(0.82, 0.13, 0.18), M.woodDark, fx, wy + 0.42, fz, ry);
        B.add(box(0.82, 0.13, 0.18), M.woodDark, fx, wy - 0.42, fz, ry);
      }
      for (const sx of [-1, 1]) {
        const [wx2, wz2] = loc(sx * (w / 2 + 0.055), 0.4);
        B.add(box(0.1, 0.62, 0.62), M.windowDim, wx2, wy, wz2, ry);
      }
    }
    if (smoke) {
      const [cx, cz] = loc(w * 0.24, -d * 0.2);
      const top = floor + wallH + roofH * 0.55;
      B.add(box(0.72, 1.5, 0.72), M.stoneDark, cx, top + 0.35, cz, ry);
      refs.chimneys.push({ x: cx, y: top + 1.15, z: cz });
    }
    if (collider) bAdd(wx, wz, w / 2 + 0.35, d / 2 + 0.35, ry);
  }

  function roundhouse(wx, wz, ry, o = {}) {
    const { r = 4.0, wallH = 2.1, roofH = 3.2, wallMat = M.stoneRough, roofMat = M.thatch, smoke = true, windows = true, doorMat = M.woodDark } = o;
    const y0 = H(wx, wz);
    const floor = y0 + 0.55;
    B.add(cyl(r + 0.22, r + 0.45, 1.45, 14, 0.5, 0.45), M.stoneRough, wx, y0 - 0.15, wz);
    B.add(cyl(r, r + 0.06, wallH, 14, 0.5, 0.45), wallMat, wx, floor + wallH / 2, wz);
    // ring beam
    const ring = new THREE.TorusGeometry(r + 0.04, 0.09, 5, 18);
    ring.rotateX(Math.PI / 2);
    B.add(ring, M.woodDark, wx, floor + wallH - 0.05, wz);
    B.add(cone(r + 0.95, roofH, 14, 0.55, 0.5), roofMat, wx, floor + wallH + roofH / 2 - 0.05, wz, ry);
    // roof finial
    B.add(cyl(0.06, 0.08, 0.7, 5), M.woodDark, wx, floor + wallH + roofH + 0.2, wz);
    const [dx, dz] = rotXZ(0, r + 0.06, ry);
    B.add(box(1.15, 1.98, 0.14), doorMat, wx + dx, floor + 1.0, wz + dz, ry);
    const [lx, lz] = rotXZ(0, r + 0.17, ry);
    B.add(box(1.7, 0.22, 0.34), M.stoneWarm, wx + lx, floor + 2.12, wz + lz, ry);
    if (windows) {
      for (const ang of [1.15, -1.3, 2.6]) {
        const lx2 = Math.sin(ang + ry) * (r + 0.06), lz2 = Math.cos(ang + ry) * (r + 0.06);
        B.add(box(0.42, 0.5, 0.1), M.window, wx + lx2, floor + wallH * 0.62, wz + lz2, ang + ry);
      }
    }
    if (smoke) refs.chimneys.push({ x: wx, y: floor + wallH + roofH + 0.3, z: wz, small: true });
    cAdd(wx, wz, r + 0.5);
  }

  function beehive(wx, wz, r = 2.2, ry = 0) {
    const y0 = H(wx, wz);
    B.add(cyl(r * 0.98, r * 1.04, 1.2, 12, 0.6, 0.6), M.stoneRough, wx, y0 + 0.35, wz);
    const dome = new THREE.SphereGeometry(r, 12, 7, 0, Math.PI * 2, 0, Math.PI / 2);
    B.add(dome, M.stoneRough, wx, y0 + 0.9, wz, ry, 1, 1.42, 1);
    B.add(cyl(r * 0.16, r * 0.48, 0.55, 8), M.stoneRough, wx, y0 + 0.9 + r * 1.52, wz, ry, 1, 1, 1, 0.04, 0);
    const [dx, dz] = rotXZ(0, r * 0.96, ry);
    B.add(box(0.9, 1.5, 0.2), M.dark, wx + dx, y0 + 0.85, wz + dz, ry);
    const [lx, lz] = rotXZ(0, r * 0.99, ry);
    B.add(box(1.25, 0.2, 0.4), M.stoneWarm, wx + lx, y0 + 1.68, wz + lz, ry);
    cAdd(wx, wz, r + 0.35);
  }

  function standingStone(wx, wz, h = 3.8, ry = 0, o = {}) {
    const { rad = 0.72, rune = true, collide = true, mat = M.stoneRough, lean = 0.04, runeMat = M.rune, runeScale = 1 } = o;
    const y0 = H(wx, wz);
    B.add(dodeca(1, 0), mat, wx, y0 + h * 0.5 - 0.3, wz, ry, rad, h * 0.52, rad * 0.62, lean, (o.roll ?? 0.02));
    // small packing stones
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1 + ry;
      B.add(dodeca(1, 0), mat, wx + Math.cos(a) * rad * 1.15, y0 + 0.12, wz + Math.sin(a) * rad * 1.15, a, 0.3, 0.22, 0.3);
    }
    if (rune) {
      const [rx, rz] = rotXZ(0, rad * 0.7, ry);
      B.add(plane(rad * 1.35 * runeScale, h * 0.64 * runeScale, 1, 1), runeMat, wx + rx, y0 + h * 0.55, wz + rz, ry);
    }
    if (collide) cAdd(wx, wz, rad * 0.85);
  }

  function highCross(wx, wz, h = 4.6, ry = 0) {
    const y0 = H(wx, wz);
    B.add(box(2.3, 0.32, 2.3), M.stoneDark, wx, y0 + 0.12, wz, ry);
    B.add(box(1.65, 0.3, 1.65), M.stoneWarm, wx, y0 + 0.42, wz, ry);
    B.add(box(1.05, 0.34, 1.05), M.stoneWarm, wx, y0 + 0.74, wz, ry);
    B.add(cyl(0.16, 0.27, h, 8, 0.6, 0.5), M.stoneWarm, wx, y0 + 0.9 + h / 2, wz, ry);
    B.add(box(2.25, 0.33, 0.3), M.stoneWarm, wx, y0 + 0.9 + h * 0.69, wz, ry);
    const ring = new THREE.TorusGeometry(0.62, 0.1, 6, 20);
    B.add(ring, M.stoneWarm, wx, y0 + 0.9 + h * 0.68, wz, ry);
    B.add(plane(0.95, 0.95, 1, 1), M.rune, wx, y0 + 0.9 + h * 0.68, wz + 0.17, ry);
    cAdd(wx, wz, 0.85);
  }

  function fire(wx, wz, scale = 1, id = 'fire', dependsOn = null) {
    const y0 = H(wx, wz);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + 0.3;
      B.add(dodeca(1, 0), M.stoneRough, wx + Math.cos(a) * 0.82 * scale, y0 + 0.12, wz + Math.sin(a) * 0.82 * scale, a, 0.28 * scale, 0.22 * scale, 0.3 * scale);
    }
    for (let i = 0; i < 4; i++) {
      B.add(cyl(0.12 * scale, 0.15 * scale, 1.5 * scale, 6), M.woodDark, wx, y0 + 0.22 * scale, wz, i * 0.8, 1, 1, 1, Math.PI / 2 - 0.18, 0);
    }
    B.add(sphere(0.34 * scale, 8, 5), M.ember, wx, y0 + 0.17, wz, 0, 1, 0.55, 1);
    fires.push({ id, x: wx, y: y0 + 0.45 * scale, z: wz, scale: scale * 1.2, dependsOn });
    refs.ashSpots.push({ x: wx, z: wz });
  }

  function tent(wx, wz, ry, r = 2.4, h = 2.8, mat = M.linen) {
    const y0 = H(wx, wz);
    B.add(cone(r, h, 8, 0.5, 0.5), mat, wx, y0 + h / 2 - 0.08, wz, ry, 1, 1, 0.78);
    B.add(cyl(0.045, 0.06, h + 0.5, 5), M.woodDark, wx, y0 + h / 2 + 0.2, wz);
    const [dx, dz] = rotXZ(0, r * 0.72, ry);
    B.add(plane(1.0, 1.55, 1, 1), M.dark, wx + dx, y0 + 0.72, wz + dz, ry);
    const [fx, fz] = rotXZ(0, r * 0.74, ry);
    B.add(box(1.4, 0.18, 0.3), M.woodDark, wx + fx, y0 + 1.58, wz + fz, ry);
    cAdd(wx, wz, r * 0.72);
  }

  function crate(wx, wz, s = 0.8, ry = 0) {
    const y0 = H(wx, wz);
    B.add(box(s, s * 0.82, s, 0.8, 0.8), M.wood, wx, y0 + s * 0.41, wz, ry);
    B.add(box(s + 0.05, 0.1, s + 0.05, 0.8, 0.8), M.woodDark, wx, y0 + s * 0.72, wz, ry);
  }
  function barrel(wx, wz, ry = 0, s = 1) {
    const y0 = H(wx, wz);
    B.add(cyl(0.36 * s, 0.4 * s, 0.92 * s, 10), M.wood, wx, y0 + 0.46 * s, wz, ry);
    B.add(cyl(0.39 * s, 0.39 * s, 0.09, 10), M.ironDark, wx, y0 + 0.68 * s, wz);
    B.add(cyl(0.41 * s, 0.41 * s, 0.09, 10), M.ironDark, wx, y0 + 0.22 * s, wz);
  }
  function sack(wx, wz, ry = 0, s = 1, mat = M.linen) {
    const y0 = H(wx, wz);
    B.add(sphere(0.38 * s, 8, 6), mat, wx, y0 + 0.3 * s, wz, ry, 1, 0.95, 0.85);
    B.add(cyl(0.1 * s, 0.16 * s, 0.24 * s, 6), mat, wx, y0 + 0.64 * s, wz, ry);
  }
  function curraghProp(wx, wz, ry, s = 1, mat = M.woodDark, tilt = 0.2) {
    const y0 = H(wx, wz);
    B.add(sphere(1, 12, 8), mat, wx, y0 + 0.38 * s, wz, ry, 0.82 * s, 0.45 * s, 2.0 * s, tilt, 0);
    B.add(box(1.55 * s, 0.1 * s, 0.14 * s), M.wood, wx, y0 + 0.72 * s, wz, ry);
    const [ax, az] = rotXZ(0, 0.72 * s, ry);
    B.add(box(1.25 * s, 0.1 * s, 0.12 * s), M.wood, wx + ax * 0.4, y0 + 0.76 * s, wz + az * 0.4, ry);
  }
  function dryingRack(wx, wz, ry = 0, mat = M.wood) {
    const y0 = H(wx, wz);
    for (const sx of [-1, 1]) {
      const [px, pz] = rotXZ(sx * 1.4, 0, ry);
      B.add(cyl(0.06, 0.08, 2.3, 5), M.woodDark, wx + px, y0 + 1.15, wz + pz, ry, 1, 1, 1, 0, 0.14 * sx);
    }
    const [bx, bz] = rotXZ(0, 0, ry);
    B.add(cyl(0.06, 0.06, 3.1, 5), mat, wx + bx, y0 + 2.22, wz + bz, ry, 1, 1, 1, 0, Math.PI / 2);
    for (let i = -2; i <= 2; i++) {
      const [hx, hz] = rotXZ(i * 0.5, 0, ry);
      B.add(sphere(0.16, 6, 5), M.clothOchre, wx + hx, y0 + 1.92, wz + hz, ry, 0.55, 1.5, 0.55);
    }
    const [p1x, p1z] = rotXZ(1.45, 0, ry);
    cAdd(wx + p1x, wz + p1z, 0.25);
    const [p2x, p2z] = rotXZ(-1.45, 0, ry);
    cAdd(wx + p2x, wz + p2z, 0.25);
  }
  function dock(x, zShore, zEnd, deckY, width = 2.8) {
    const len = Math.abs(zEnd - zShore), n = Math.ceil(len / 0.46);
    for (let i = 0; i < n; i++) {
      const z = zShore + (zEnd - zShore) * ((i + 0.5) / n);
      B.add(box(width, 0.13, 0.42, 0.7, 0.7), M.wood, x, deckY, z);
    }
    for (const sx of [-1, 1]) {
      B.add(box(0.22, 0.24, len, 0.6, 0.6), M.woodDark, x + sx * (width / 2 - 0.15), deckY - 0.18, (zShore + zEnd) / 2);
      for (let i = 0; i <= 4; i++) {
        const z = zShore + (zEnd - zShore) * (i / 4);
        B.add(cyl(0.16, 0.2, 4.8, 7), M.woodDark, x + sx * (width / 2 - 0.1), deckY - 2.05, z);
        B.add(cyl(0.21, 0.21, 0.16, 7), M.ironDark, x + sx * (width / 2 - 0.1), deckY + 0.34, z);
      }
    }
    // mooring bollard & coiled rope
    B.add(cyl(0.22, 0.26, 0.8, 8), M.woodDark, x + width / 2 - 0.3, deckY + 0.35, zEnd + 0.4);
    const rope = new THREE.TorusGeometry(0.3, 0.06, 5, 12); rope.rotateX(Math.PI / 2);
    B.add(rope, M.linen, x + width / 2 - 0.35, deckY + 0.1, zEnd + 0.95);
    refs.docks.push({ x, zEnd, zShore, deckY });
  }

  function stoneRing(wx, wz, R, o = {}) {
    const { segments = 20, h = 2.2, thick = 1.2, mat = M.stoneRough, gaps = [], gapHalf = 0.28, ruins = 0.45, collide = true, baseSink = 0.7, runeMat = M.rune } = o;
    const y0 = H(wx, wz);
    const arc = (Math.PI * 2) / segments;
    for (let i = 0; i < segments; i++) {
      const a = i * arc;
      let skip = false;
      for (const g of gaps) {
        let d = Math.atan2(Math.sin(a - g), Math.cos(a - g));
        if (Math.abs(d) < gapHalf) skip = true;
      }
      if (skip) continue;
      const n = 0.5 + 0.5 * Math.sin(i * 2.37 + R * 1.7);
      const hh = Math.max(0.5, h * (1 - ruins * n));
      const segW = 2 * R * Math.tan(arc / 2) * 1.08;
      const px = wx + Math.sin(a) * R, pz = wz + Math.cos(a) * R;
      const gy = H(px, pz);
      B.add(box(segW, hh, thick, 0.55, 0.55), mat, px, gy + hh / 2 - baseSink * 0.4, pz, a);
      if (collide && hh > 1.1) bAdd(px, pz, segW / 2, thick / 2 + 0.12, a);
    }
  }

  function cairn(wx, wz, o = {}) {
    const { s = 1, stoneMat = M.stoneRough } = o;
    const y0 = H(wx, wz);
    B.add(cyl(1.9 * s, 2.3 * s, 0.55 * s, 12, 0.7, 0.7), stoneMat, wx, y0 + 0.2 * s, wz, 0.2);
    B.add(cyl(1.45 * s, 1.8 * s, 0.55 * s, 11, 0.7, 0.7), stoneMat, wx, y0 + 0.7 * s, wz, 0.7);
    B.add(cyl(1.0 * s, 1.35 * s, 0.5 * s, 10, 0.7, 0.7), stoneMat, wx, y0 + 1.2 * s, wz, 0.1);
    B.add(cyl(0.55 * s, 0.95 * s, 0.45 * s, 9, 0.7, 0.7), M.stoneDark, wx, y0 + 1.66 * s, wz, 0.5);
    for (let i = 0; i < 8; i++) {
      const a = i * 0.85 + 0.3;
      B.add(dodeca(1, 0), stoneMat, wx + Math.cos(a) * (1.4 + (i % 3) * 0.25) * s, y0 + (0.28 + (i % 2) * 0.12) * s, wz + Math.sin(a) * (1.4 + ((i + 1) % 3) * 0.25) * s, a, 0.42 * s, 0.34 * s, 0.42 * s);
    }
    cAdd(wx, wz, 2.2 * s);
  }

  function beaconBase(id, wx, wz, o = {}) {
    const { s = 1, name = 'Ancient Beacon' } = o;
    const y0 = H(wx, wz);
    B.add(cyl(2.05 * s, 2.45 * s, 0.5 * s, 12, 0.7, 0.7), M.stoneRough, wx, y0 + 0.18 * s, wz, 0.2);
    B.add(cyl(1.6 * s, 1.95 * s, 0.5 * s, 12, 0.7, 0.7), M.stoneRough, wx, y0 + 0.65 * s, wz, 0.8);
    B.add(cyl(1.22 * s, 1.55 * s, 0.5 * s, 11, 0.7, 0.7), M.stoneDark, wx, y0 + 1.1 * s, wz, 0.3);
    B.add(cyl(0.95 * s, 1.1 * s, 0.2 * s, 12, 0.7, 0.7), M.ironDark, wx, y0 + 1.42 * s, wz);
    B.add(cyl(0.88 * s, 0.5 * s, 0.58 * s, 12, 0.7, 0.7), M.iron, wx, y0 + 1.78 * s, wz);
    B.add(cyl(1.02 * s, 1.02 * s, 0.14 * s, 12, 0.7, 0.7), M.ironDark, wx, y0 + 2.06 * s, wz);
    B.add(sphere(0.55 * s, 8, 5), M.ember, wx, y0 + 2.12 * s, wz, 0, 1, 0.35, 1);
    cAdd(wx, wz, 2.25 * s);
    const b = { id, x: wx, y: y0 + 2.22 * s, z: wz, ground: y0, radius: 2.3 * s, name, s };
    beacons.push(b);
    return b;
  }

  // ================= OILEÁN-NA-HÀIRDE — MONASTERY ISLAND =================
  {
    const { x, z } = PLACES.monastery;
    // chapel, facing the courtyard to the east
    house(x - 8.5, z - 3.5, Math.PI / 2, { w: 7.4, d: 10.5, wallH: 3.3, roofH: 3.4, baseH: 0.8, roofMat: M.slate, wallMat: M.stone, smoke: false });
    // round tower
    const tx = x - 5.5, tz = z - 12.5, ty = H(tx, tz), th = 13.5;
    B.add(cyl(2.35, 2.75, th, 14, 0.55, 0.42), M.stone, tx, ty + th / 2 - 0.5, tz);
    B.add(cyl(2.55, 2.55, 0.35, 14, 0.55, 0.55), M.stoneDark, tx, ty + th - 0.2, tz);
    B.add(cone(2.75, 3.6, 14, 0.55, 0.5), M.slate, tx, ty + th + 1.65, tz);
    B.add(cyl(0.08, 0.1, 1.0, 5), M.iron, tx, ty + th + 3.7, tz);
    B.add(box(1.2, 2.0, 0.3), M.dark, tx + 1.8, ty + 1.35, tz + 1.85, 0.8);
    B.add(box(0.5, 0.9, 0.1), M.windowDim, tx - 0.5, ty + 8.6, tz + 2.62, 0);
    B.add(box(0.45, 0.8, 0.1), M.windowDim, tx - 2.6, ty + 10.8, tz + 0.4, -Math.PI / 2);
    cAdd(tx, tz, 2.85);
    // beehive cells in a loose arc
    beehive(x + 5.5, z - 9.5, 2.15, -0.7);
    beehive(x + 10.2, z + 1.5, 2.35, -1.5);
    beehive(x + 2.5, z + 12.5, 2.0, 0.3);
    beehive(x - 4.5, z + 11.5, 2.25, 0.7);
    beehive(x + 11.5, z - 7.5, 1.75, -2.0);
    // high cross and churchyard
    highCross(x + 1.5, z + 0.8, 5.0, 0.2);
    for (let i = 0; i < 5; i++) {
      const gx = x + 1.0 + i * 1.05, gz = z + 8.2 + (i % 2) * 1.1;
      const gy = H(gx, gz);
      B.add(box(0.72, 1.25, 0.16), M.stoneRough, gx, gy + 0.48, gz, 0.25 + i * 0.17, 1, 1, 1, 0.08, (i % 2 ? 0.1 : -0.08));
    }
    // low monastic enclosure wall
    stoneRing(x, z, 16.5, { segments: 26, h: 2.0, thick: 0.9, gaps: [Math.PI / 2, -2.45], gapHalf: 0.32, ruins: 0.55, collide: false, runeMat: M.rune });
    // courtyard fire and stores
    fire(x + 3.2, z + 4.6, 1.0, 'monastery', 'fire_monastery');
    crate(x - 2.2, z + 6.2, 0.85, 0.3); crate(x - 1.3, z + 6.6, 0.65, 0.8); barrel(x + 5.0, z + 6.4, 0.2); barrel(x + 5.8, z + 5.8, 1.0, 0.9); sack(x + 6.5, z + 4.8, 0.4, 0.9);
    banner(x + 4.2, z - 3.4, M.clothBlue, 0.2, 4.8, 1.7);
    // beached curraghs on the eastern shore
    curraghProp(x + 6.5, z + 17.2, 0.6, 0.85, M.woodDark, 0.08);
    curraghProp(x - 2.0, z + 18.6, 1.4, 0.8, M.leather, 0.15);
  }

  // ================= DUN-GLAS — THE MARCHES =================
  {
    const { x, z } = PLACES.dunGlas;
    house(x, z - 5.0, 0, { w: 9.2, d: 14.0, wallH: 3.5, roofH: 4.2, baseH: 0.85, wallMat: M.wood, roofMat: M.thatch, baseMat: M.stone });
    house(x - 14.0, z + 5.0, Math.PI / 2, { w: 6.0, d: 8.0, wallH: 2.6, roofH: 2.9, wallMat: M.stoneWarm });
    house(x - 10.0, z + 15.0, 0.7, { w: 6.0, d: 7.2, wallH: 2.5, roofH: 2.8, wallMat: M.stone });
    house(x + 11.5, z + 14.5, -0.55, { w: 6.2, d: 7.4, wallH: 2.6, roofH: 2.9, wallMat: M.stoneWarm });
    house(x + 15.0, z + 2.0, -Math.PI / 2, { w: 6.0, d: 8.2, wallH: 2.6, roofH: 2.8, wallMat: M.stone });
    house(x + 9.5, z - 15.5, 0.24, { w: 6.2, d: 7.2, wallH: 2.8, roofH: 3.0, wallMat: M.wood, roofMat: M.thatchDark });
    house(x - 16.5, z - 8.0, 1.0, { w: 5.2, d: 5.4, wallH: 2.4, roofH: 2.5, wallMat: M.stoneDark, roofMat: M.slate });
    // the hall's flanking clan banners
    banner(x - 5.6, z - 2.2, M.clothBlue, 0.05, 5.5, 2.0);
    banner(x + 5.6, z - 2.2, M.clothOchre, -0.05, 5.5, 2.0);
    // well
    const wx = x + 6.4, wz = z + 3.4, wy = H(wx, wz);
    B.add(cyl(1.05, 1.15, 0.95, 12, 0.8, 0.8), M.stoneRough, wx, wy + 0.42, wz);
    B.add(cyl(0.82, 0.82, 0.06, 12), M.dark, wx, wy + 0.88, wz);
    for (const sx of [-1, 1]) B.add(box(0.16, 2.5, 0.16), M.woodDark, wx + sx * 0.95, wy + 1.3, wz);
    B.add(cyl(0.09, 0.09, 2.3, 6), M.wood, wx, wy + 2.1, wz, 0, 1, 1, 1, Math.PI / 2, 0);
    B.add(gableRoofGeo(2.7, 1.7, 0.75), M.thatchDark, wx, wy + 2.55, wz, Math.PI / 2);
    cAdd(wx, wz, 1.25);
    // central fire
    fire(x + 4.2, z + 4.2, 1.25, 'dunglas', 'fire_dunglas');
    // stalls
    for (const [dx, dz, ry, cm] of [[-4.6, 10.0, 0.5, M.clothRed], [4.4, 11.2, -0.4, M.clothOchre]]) {
      const sx = x + dx, sz = z + dz, sy = H(sx, sz);
      B.add(box(2.6, 0.14, 1.15), M.wood, sx, sy + 0.92, sz, ry);
      for (const a of [-1, 1]) for (const b of [-1, 1]) B.add(cyl(0.06, 0.07, 2.5, 5), M.woodDark, sx + Math.cos(ry) * a * 1.15 + Math.sin(ry) * b * 0.45, sy + 1.2, sz - Math.sin(ry) * a * 1.15 + Math.cos(ry) * b * 0.45);
      B.add(plane(2.9, 1.8, 0.7, 0.7), cm, sx, sy + 2.35, sz, ry, 1, 1, 1, -0.85, 0);
      B.add(sphere(0.18, 6, 5), M.clothOchre, sx - 0.6, sy + 1.12, sz + 0.1, 0, 1, 0.8, 1);
      B.add(sphere(0.15, 6, 5), M.clothGreen, sx + 0.25, sy + 1.08, sz - 0.1, 0, 1, 0.8, 1);
    }
    // palisade ring with three gaps: to the causeway, to the beacon, to the watchtower
    const R = 22.0, N = 74, gaps = [Math.atan2(-0.82, 0.57), Math.atan2(0.49, -0.87), Math.atan2(0.887, 0.463)];
    const gapHalf = 0.27;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      if (gaps.some(g => Math.abs(Math.atan2(Math.sin(a - g), Math.cos(a - g))) < gapHalf)) continue;
      const px = x + Math.sin(a) * R, pz = z + Math.cos(a) * R, gy = H(px, pz);
      const lean = (Math.sin(i * 5.1) * 0.03);
      B.add(cyl(0.3, 0.4, 4.4, 6, 0.6, 0.5), M.woodDark, px, gy + 1.75, pz, a, 1, 1, 1, lean, 0);
      B.add(cone(0.34, 0.9, 6), M.woodDark, px, gy + 4.3, pz, a);
      bAdd(px, pz, 0.98, 0.34, a);
    }
    // two gate frames at the causeway gap and the beacon gap
    for (const g of [gaps[0], gaps[1]]) {
      for (const s of [-1, 1]) {
        const a = g + s * (gapHalf + 0.05);
        const px = x + Math.sin(a) * R, pz = z + Math.cos(a) * R, gy = H(px, pz);
        B.add(cyl(0.42, 0.52, 6.2, 7, 0.6, 0.5), M.woodDark, px, gy + 2.6, pz);
        B.add(sphere(0.3, 8, 6), M.iron, px, gy + 5.75, pz);
        cAdd(px, pz, 0.65);
      }
    }
    // stores, barrels and sacks around the hall and storehouse
    crate(x - 7.4, z + 1.8, 0.9, 0.2); crate(x - 8.2, z + 2.4, 0.7, 0.7); barrel(x - 6.6, z + 2.8, 0.2, 1.0); barrel(x + 7.4, z - 11.4, 0.8, 0.9);
    sack(x + 6.6, z - 11.0, 0.2, 0.95, M.clothOchre); sack(x + 7.4, z - 11.9, 0.9, 0.85, M.clothOchre); sack(x - 3.0, z - 11.2, 0.1, 0.9, M.linen);
    // woodpile by the smith's hut
    for (let i = 0; i < 5; i++) B.add(cyl(0.16, 0.18, 2.0, 6), M.wood, x - 12.9 + (i % 2) * 0.34, H(x - 12.9, z - 5.0) + 0.2 + Math.floor(i / 2) * 0.3, z - 4.6, 0.15, 1, 1, 1, Math.PI / 2, 0);
  }

  // ================= BEACON OF THE MARCHES =================
  {
    const { x, z } = PLACES.beacon1;
    beaconBase(1, x, z, { s: 1.0, name: 'Cairn of the Marches' });
    stoneRing(x, z, 7.2, { segments: 17, h: 2.8, thick: 1.05, gaps: [Math.atan2(0.84, 0.54), Math.atan2(-0.6, -0.8)], gapHalf: 0.28, ruins: 0.5, collide: true });
    for (let i = 0; i < 3; i++) {
      const a = 0.9 + i * 2.1;
      standingStone(x + Math.sin(a) * 5.2, z + Math.cos(a) * 5.2, 3.3 + i * 0.4, a + Math.PI, { rad: 0.6, collide: false });
    }
    banner(x + 5.2, z + 4.0, M.clothOchre, -0.5, 4.8, 1.7);
    refs.beaconPoints[1] = { x, z };
  }

  // ================= THE OLD WATCHTOWER =================
  {
    const { x, z } = PLACES.watchtower;
    const y0 = H(x, z), R = 4.45, N = 15;
    // ring of the broken tower with a doorway facing south
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      let d = Math.atan2(Math.sin(a), Math.cos(a));
      if (Math.abs(d) < 0.36) continue;
      const hh = 4.2 + 4.3 * (0.5 + 0.5 * Math.cos(a)) + Math.sin(i * 1.9) * 0.7;
      const px = x + Math.sin(a) * R, pz = z + Math.cos(a) * R;
      B.add(box(2.0, hh, 1.25, 0.5, 0.45), M.stoneRough, px, y0 + hh / 2 - 0.5, pz, a);
      bAdd(px, pz, 0.92, 0.72, a);
    }
    // floor stones, fallen lintels, inner rubble
    B.add(cyl(3.6, 3.8, 0.35, 14, 0.6, 0.6), M.stoneDark, x, y0 + 0.03, z);
    for (let i = 0; i < 7; i++) {
      const a = i * 1.07 + 0.4, d = 5.2 + (i % 3) * 0.9;
      const rx = x + Math.cos(a) * d, rz = z + Math.sin(a) * d;
      B.add(dodeca(1, 0), M.stoneRough, rx, H(rx, rz) + 0.28, rz, a, 0.55 + (i % 2) * 0.2, 0.4, 0.5);
    }
    B.add(cyl(0.2, 0.24, 6.4, 7), M.woodDark, x - 0.4, y0 + 6.9, z - 0.5, 0.3, 1, 1, 1, 0.06, 1.15);
    B.add(box(2.9, 0.2, 0.24), M.woodDark, x - 0.1, y0 + 5.4, z - 0.2, 0.4, 1, 1, 1, 0, 0.15);
    // camp of the desperate men
    tent(x + 8.0, z - 5.0, 0.6, 2.3, 2.5, M.clothBrown);
    tent(x + 9.2, z + 4.8, -0.4, 2.1, 2.3, M.clothGray);
    fire(x + 6.6, z + 0.4, 0.95, 'watchtower');
    crate(x + 4.4, z + 5.4, 0.85, 0.4); crate(x + 3.5, z + 5.8, 0.7, 0.9); barrel(x + 5.5, z + 5.3, 0.4, 0.9);
    // the stolen harvest, heaped within the ruin
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9 + 0.2, d = 1.0 + (i % 3) * 0.45;
      sack(x + Math.cos(a) * d, z + Math.sin(a) * d * 0.8, a, 1.0 + (i % 2) * 0.12, i % 2 ? M.clothOchre : M.linen);
    }
    B.add(box(1.35, 0.95, 1.0, 0.8, 0.8), M.wood, x + 0.4, y0 + 0.85, z - 0.6, 0.2);
    // small palisade stumps to the south
    for (let i = 0; i < 7; i++) {
      const px = x - 5.8 + i * 1.9, pz = z + 8.5 + Math.sin(i * 1.8) * 0.5, gy = H(px, pz);
      B.add(cyl(0.16, 0.24, 1.1 + (i % 3) * 0.35, 6), M.woodDark, px, gy + 0.45, pz, i * 0.5, 1, 1, 1, 0.08 * Math.sin(i * 3), 0.06);
    }
    refs.grainCachePos = new THREE.Vector3(x, y0, z);
  }

  // ================= WAYSTONE OF THE MARCHES =================
  {
    const { x, z } = PLACES.waystone1;
    standingStone(x, z, 5.4, 0.2, { rad: 1.15, runeScale: 1.25 });
    standingStone(x - 3.6, z + 1.4, 3.0, 0.8, { rad: 0.62 });
    standingStone(x + 3.4, z - 1.2, 2.6, -0.4, { rad: 0.58 });
    const y0 = H(x, z);
    for (let i = 0; i < 5; i++) {
      const a = -0.9 + i * 0.45;
      B.add(dodeca(1, 0), M.stoneRough, x + Math.sin(a) * 2.0 + 1.2, y0 + 0.2, z + Math.cos(a) * 2.0 - 2.6, a, 0.35, 0.25, 0.35);
      if (i === 4) B.add(dodeca(1, 0), M.stoneRough, x + Math.sin(a) * 2.0 + 1.2, y0 + 0.46, z + Math.cos(a) * 2.0 - 2.6, a, 0.25, 0.2, 0.25);
    }
    banner(x - 4.6, z - 1.8, M.clothOchre, 0.9, 4.6, 1.6);
    refs.waystonePoints[1] = { x, z };
  }

  // ================= EALASAID'S HEARTH (BOTHY) =================
  {
    const { x, z } = PLACES.bothy;
    house(x - 4.6, z - 4.6, 0.14, { w: 6.2, d: 8.3, wallH: 2.25, roofH: 2.9, baseH: 0.55, wallMat: M.turf, roofMat: M.thatchDark, baseMat: M.stoneRough, windows: true });
    house(x + 5.0, z - 4.0, -0.25, { w: 3.2, d: 3.8, wallH: 2.0, roofH: 2.0, baseH: 0.45, wallMat: M.turfDark, roofMat: M.thatchDark, smoke: false, windows: false });
    fire(x - 0.4, z + 4.2, 1.1, 'bothy');
    dryingRack(x + 3.8, z + 3.8, 0.35);
    // peat stack
    const px = x + 3.0, pz = z - 1.2, py = H(px, pz);
    for (let i = 0; i < 8; i++) B.add(box(0.72, 0.3, 0.4), M.turfDark, px + (i % 3) * 0.78, py + 0.16 + Math.floor(i / 3) * 0.3, pz + (i % 2) * 0.2, 0.08 * i);
    cAdd(px + 0.7, pz + 0.1, 1.0);
    barrel(x - 1.2, z + 1.6, 0.4, 0.9); barrel(x - 2.0, z + 2.3, 1.0, 0.85); sack(x + 1.5, z + 2.2, 0.3, 0.85, M.clothOchre);
    // hanging herbs by the door
    for (let i = 0; i < 4; i++) {
      const hx = x - 1.0 + i * 0.32, hz = z - 0.25, hy = H(hx, hz);
      B.add(cyl(0.015, 0.015, 1.5, 4), M.woodDark, hx, hy + 0.75, hz);
      B.add(sphere(0.16, 6, 5), i % 2 ? M.clothGreen : M.clothPurple, hx, hy + 1.38, hz, 0, 0.7, 1.3, 0.7);
    }
    banner(x + 1.7, z - 3.4, M.clothOchre, 0.2, 4.2, 1.4);
  }

  // ================= AILE NAN CNÒ — WEST GLEN =================
  {
    const { x, z } = PLACES.glenWest;
    roundhouse(x - 7.2, z - 5.2, 0.4, { r: 4.1, wallMat: M.stoneRough, roofMat: M.thatch });
    roundhouse(x + 6.4, z - 8.2, -0.4, { r: 3.7, wallMat: M.turfDark, roofMat: M.thatchDark });
    roundhouse(x + 8.4, z + 3.4, 1.2, { r: 4.0, wallMat: M.stoneRough, roofMat: M.thatch });
    house(x - 7.0, z + 6.8, 0.5, { w: 5.8, d: 8.6, wallH: 2.25, roofH: 2.9, baseH: 0.55, wallMat: M.turf, roofMat: M.thatchDark, baseMat: M.stoneRough });
    fire(x + 0.4, z + 0.6, 1.25, 'glenWest', 'fire_glenWest');
    dryingRack(x + 1.0, z + 9.0, 0.3);
    banner(x + 3.0, z - 2.6, M.clothGreen, -0.3, 4.8, 1.6);
    // peat and stores
    for (let i = 0; i < 6; i++) B.add(box(0.7, 0.3, 0.42), M.turfDark, x - 11.8 + (i % 3) * 0.8, H(x - 11.8, z + 2.4) + 0.15 + Math.floor(i / 3) * 0.3, z + 2.4, 0.1 * i);
    cAdd(x - 10.8, z + 2.6, 1.05);
    crate(x - 2.8, z - 1.8, 0.85, 0.4); barrel(x - 3.6, z - 1.2, 0.2, 0.9); sack(x - 2.0, z - 2.7, 0.5, 0.9, M.clothOchre); sack(x + 2.2, z + 3.2, 0.1, 0.85, M.linen);
    // small stone pen
    for (let i = 0; i < 11; i++) {
      const a = i / 11 * Math.PI * 1.3 + 2.0, d = 5.6;
      const px = x - 13.0 + Math.sin(a) * d, pz = z - 1.8 + Math.cos(a) * d;
      B.add(dodeca(1, 0), M.stoneRough, px, H(px, pz) + 0.35, pz, a, 0.5, 0.48, 0.38);
    }
  }

  // ================= BAILE NA FEÀRNA — EAST GLEN =================
  {
    const { x, z } = PLACES.glenEast;
    roundhouse(x - 7.4, z - 5.6, 0.8, { r: 4.0, wallMat: M.turfDark, roofMat: M.thatchDark });
    roundhouse(x + 6.2, z - 7.6, -0.2, { r: 3.7, wallMat: M.stoneRough, roofMat: M.thatch });
    roundhouse(x + 8.6, z + 2.8, 1.6, { r: 4.2, wallMat: M.stoneRough, roofMat: M.thatch });
    house(x - 6.4, z + 7.4, -0.45, { w: 5.6, d: 8.4, wallH: 2.25, roofH: 2.9, baseH: 0.55, wallMat: M.turf, roofMat: M.thatchDark, baseMat: M.stoneRough });
    fire(x + 0.2, z + 0.4, 1.2, 'glenEast', 'fire_glenEast');
    dryingRack(x - 1.8, z + 9.2, -0.25);
    banner(x - 3.2, z - 2.6, M.clothRed, 0.25, 4.8, 1.6);
    // a weathered oath-stone in the middle of the village
    standingStone(x - 2.6, z + 1.8, 2.4, 0.5, { rad: 0.5, collide: true, rune: true });
    crate(x + 2.8, z - 2.2, 0.8, 0.3); barrel(x + 3.5, z - 1.5, 0.5, 0.9); sack(x + 2.1, z + 3.0, 0.2, 0.9, M.clothOchre); sack(x + 2.9, z + 3.3, 0.8, 0.8, M.linen);
    for (let i = 0; i < 4; i++) B.add(cyl(0.16, 0.18, 2.0, 6), M.wood, x + 11.4 + (i % 2) * 0.32, H(x + 11.4, z - 3.0) + 0.2 + Math.floor(i / 2) * 0.3, z - 3.0, 0.1, 1, 1, 1, Math.PI / 2, 0);
    cAdd(x + 11.6, z - 3.0, 0.8);
  }

  // ================= THE SUNKEN CELLAR (WOLF DEN) =================
  {
    const { x, z } = PLACES.wolfDen;
    const y0 = H(x, z);
    // buried stone cellar with a gaping mouth facing south
    B.add(box(7.4, 2.8, 1.5, 0.5, 0.45), M.stoneRough, x, y0 + 1.25, z - 2.2, 0.04);
    B.add(box(5.4, 0.72, 1.9, 0.5, 0.5), M.stoneRough, x, y0 + 3.0, z - 2.0, 0.04);
    for (const sx of [-1, 1]) {
      B.add(dodeca(1, 0), M.stoneRough, x + sx * 2.15, y0 + 1.35, z - 1.45, 0.2 * sx, 0.75, 1.65, 0.7);
      cAdd(x + sx * 2.15, z - 1.45, 0.85);
    }
    B.add(plane(2.4, 2.45, 1, 1), M.dark, x, y0 + 1.22, z - 1.36);
    // earth and boulders heaped over the roof
    for (let i = 0; i < 9; i++) {
      const a = i * 1.9;
      B.add(dodeca(1, 0), M.stoneRough, x + Math.cos(a) * (1.2 + (i % 3) * 0.9), y0 + 3.35 + (i % 2) * 0.28, z - 2.4 + Math.sin(a) * 0.7, a, 0.95 + (i % 3) * 0.2, 0.58, 0.85);
    }
    // collapsed side walls
    B.add(box(2.8, 1.5, 0.95, 0.5, 0.45), M.stoneRough, x - 4.6, y0 + 0.45, z + 0.3, 0.3, 1, 1, 1, 0, 0.06);
    B.add(box(2.6, 1.1, 0.9, 0.5, 0.45), M.stoneRough, x + 4.5, y0 + 0.28, z + 0.9, -0.2, 1, 1, 1, 0, -0.05);
    cAdd(x - 4.4, z + 0.4, 1.5); cAdd(x + 4.4, z + 0.9, 1.4); cAdd(x, z - 2.2, 3.2);
    // grain sacks and a splintered cart
    for (let i = 0; i < 5; i++) {
      const gx = x - 1.6 + i * 0.8, gz = z + 2.5 + (i % 2) * 0.5;
      sack(gx, gz, i * 0.7, 0.98, i % 2 ? M.clothOchre : M.linen);
    }
    const cx = x + 2.0, cz = z + 3.4, cy = H(cx, cz);
    B.add(box(1.8, 0.14, 1.15), M.wood, cx, cy + 0.5, cz, 0.5, 1, 1, 1, 0.15, 0.1);
    B.add(cyl(0.42, 0.42, 0.14, 10), M.woodDark, cx - 0.7, cy + 0.42, cz + 0.35, 0.5, 1, 1, 1, 0, Math.PI / 2);
    B.add(cyl(0.42, 0.42, 0.14, 10), M.woodDark, cx + 0.75, cy + 0.25, cz - 0.45, 0.5, 1, 1, 1, 0, Math.PI / 2 + 0.3);
    // bones
    for (let i = 0; i < 5; i++) {
      const bx = x - 3.2 + i * 1.4, bz = z + 5.0 + (i % 2) * 0.6;
      B.add(cyl(0.035, 0.045, 0.42, 5), M.bone, bx, H(bx, bz) + 0.08, bz, i * 0.8, 1, 1, 1, Math.PI / 2, 0.2);
    }
    refs.glenCachePos = new THREE.Vector3(x, y0, z + 2.8);
  }

  // ================= RATH-SÌTH — THE FIRST BEACON =================
  {
    const { x, z } = PLACES.rath;
    const y0 = H(x, z);
    // low ringfort bank around the islet
    stoneRing(x, z, 10.6, { segments: 22, h: 2.1, thick: 1.15, gaps: [0, Math.PI], gapHalf: 0.3, ruins: 0.55, collide: false });
    // the standing stones, open to the south
    const count = 11;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + 0.3;
      if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.45) continue;
      const d = 8.7;
      standingStone(x + Math.sin(a) * d, z + Math.cos(a) * d, 3.7 + 1.8 * Math.abs(Math.cos(a * 0.9)), a + Math.PI + 0.2, { rad: 0.82, runeScale: 1.05, collide: true });
    }
    // trilithon and tall monolith to the north
    for (const sx of [-1.6, 1.6]) {
      B.add(dodeca(1, 0), M.stoneRough, x + sx, y0 + 2.2, z - 4.0, 0.1 * sx, 0.7, 2.75, 0.62);
      cAdd(x + sx, z - 4.0, 0.75);
    }
    B.add(dodeca(1, 0), M.stoneRough, x, y0 + 5.15, z - 4.0, 0, 2.3, 0.62, 0.7);
    B.add(plane(2.7, 1.05, 1, 1), M.rune, x, y0 + 5.15, z - 3.3, 0);
    standingStone(x - 0.4, z - 6.4, 6.8, 0.1, { rad: 1.05, runeScale: 1.25, collide: true });
    // central beacon
    beaconBase(2, x, z, { s: 1.18, name: 'Ancient Beacon of Rath-Sìth' });
    refs.beaconPoints[2] = { x, z };
    // waymarkers across the black ice
    for (const [mx, mz] of [[x + 0.2, z + 26.0], [x - 0.4, z + 21.0], [x + 0.3, z + 16.0]]) {
      const my = H(mx, mz);
      for (let i = 0; i < 4; i++) B.add(dodeca(1, 0), M.stoneRough, mx + Math.cos(i * 1.7) * 0.28, my + 0.18 + (i === 3 ? 0.32 : 0), mz + Math.sin(i * 1.7) * 0.28, i, 0.34, 0.3, 0.3);
      B.add(cyl(0.035, 0.045, 1.6, 5), M.woodDark, mx, my + 1.05, mz);
      B.add(plane(0.55, 0.7, 1, 1), M.clothOchre, mx + 0.06, my + 1.45, mz, 0.4);
    }
  }

  // ================= WAYSTONE OF THE SOUND =================
  {
    const { x, z } = PLACES.waystone2;
    standingStone(x, z, 5.7, -0.15, { rad: 1.18, runeScale: 1.25 });
    standingStone(x + 3.9, z + 1.0, 3.2, 0.7, { rad: 0.65 });
    standingStone(x - 3.2, z - 1.8, 2.8, 0.3, { rad: 0.6 });
    const y0 = H(x, z);
    for (let i = 0; i < 5; i++) B.add(dodeca(1, 0), M.stoneRough, x + Math.sin(i * 0.7) * 1.8 - 1.2, y0 + 0.2 + (i > 3 ? 0.3 : 0), z + Math.cos(i * 0.7) * 1.8 + 2.4, i, 0.35, 0.28, 0.34);
    banner(x + 4.2, z - 2.6, M.clothBlue, -0.8, 4.8, 1.6);
    refs.waystonePoints[2] = { x, z };
  }

  // ================= AIRD A' CHUAIN — THE SOUND OF TIR-MÒR =================
  {
    const { x, z } = PLACES.aird;
    house(x - 8.0, z - 3.5, 0.25, { w: 7.0, d: 9.0, wallH: 2.7, roofH: 3.0, wallMat: M.stoneWarm, roofMat: M.thatch });
    house(x + 7.0, z - 5.0, -0.5, { w: 6.5, d: 8.5, wallH: 2.7, roofH: 2.9, wallMat: M.stone, roofMat: M.thatchDark });
    house(x + 10.5, z + 7.0, -1.1, { w: 6.0, d: 7.5, wallH: 2.5, roofH: 2.7, wallMat: M.wood, roofMat: M.thatchDark });
    house(x - 3.0, z + 8.0, 0.08, { w: 9.0, d: 6.0, wallH: 2.9, roofH: 2.7, baseH: 0.55, wallMat: M.woodDark, roofMat: M.slate, baseMat: M.stoneRough });
    house(x - 12.5, z + 8.0, 1.2, { w: 5.0, d: 5.4, wallH: 2.35, roofH: 2.5, wallMat: M.turf, roofMat: M.thatchDark, baseMat: M.stoneRough, smoke: false });
    fire(x + 2.0, z + 6.0, 1.15, 'aird');
    banner(x - 1.4, z + 2.2, M.clothBlue, 0.3, 5.0, 1.8);
    banner(x + 5.4, z + 2.2, M.clothOchre, -0.25, 5.0, 1.8);
    dryingRack(x - 7.0, z + 9.5, 0.2);
    dryingRack(x + 13.6, z - 1.0, -0.5);
    crate(x + 0.8, z + 4.0, 0.85, 0.3); crate(x + 1.5, z + 4.8, 0.65, 0.9); barrel(x - 4.6, z + 4.0, 0.4, 0.95); barrel(x - 5.3, z + 4.5, 1.0, 0.85);
    sack(x + 4.0, z + 4.2, 0.2, 0.9, M.clothOchre); sack(x + 4.7, z + 4.6, 0.7, 0.8, M.linen);
    curraghProp(x + 7.5, z + 12.0, 0.4, 0.95, M.leather, 0.16);
    curraghProp(x - 6.5, z + 15.0, -0.7, 0.85, M.woodDark, 0.05);
    // fish drying flakes and lobster pots down toward the harbour
    for (let i = 0; i < 4; i++) {
      const fx = x + 0.5 + i * 0.55, fz = z + 18.0 + (i % 2) * 0.3, fy = H(fx, fz);
      B.add(cyl(0.04, 0.05, 2.1, 5), M.woodDark, fx, fy + 1.05, fz);
      B.add(sphere(0.2, 6, 5), M.clothOchre, fx + 0.15, fy + 1.55, fz, 0, 0.6, 1.9, 0.6);
    }
    // pier to the mooring
    dock(112, -70.2, -60.4, 0.95, 2.8);
    // stone breakwater fragments and harbour marker cairn
    for (let i = 0; i < 7; i++) {
      const a = 0.3 + i * 0.22;
      B.add(dodeca(1, 0), M.stoneRough, 121.5 + Math.sin(a) * 5.0, -0.2 + (i % 2) * 0.25, -65.0 + Math.cos(a) * 6.0, a, 0.9, 0.65, 0.8);
    }
    cAdd(120.2, -62.2, 1.2);
    // harbour post with a lantern
    const hx = 111.2, hz = -70.4, hy = H(hx, hz);
    B.add(cyl(0.18, 0.24, 4.2, 7), M.woodDark, hx, hy + 2.0, hz);
    B.add(box(0.7, 0.14, 0.14), M.woodDark, hx + 0.3, hy + 4.05, hz);
    B.add(box(0.32, 0.45, 0.32), M.window, hx + 0.62, hy + 3.78, hz);
    B.add(cone(0.3, 0.28, 6), M.ironDark, hx + 0.62, hy + 4.13, hz);
    cAdd(hx, hz, 0.4);
    // tiny stone watch-hut by the landing
    house(x + 8.8, z + 25.0, 0.15, { w: 3.8, d: 4.2, wallH: 2.1, roofH: 2.1, baseH: 0.5, wallMat: M.stoneDark, roofMat: M.slate, windows: true, smoke: false });
  }

  // ================= THE HIGH FORGES =================
  {
    const x = PLACES.forges.x, z = PLACES.forges.z, y0 = H(x, z);
    // open-fronted smithy: back wall, two side walls, slab roof and timber posts
    B.add(box(9.8, 4.5, 1.05, 0.5, 0.45), M.stoneRough, x - 1.4, y0 + 1.75, z - 3.4, 0);
    B.add(box(1.05, 4.0, 5.8, 0.5, 0.45), M.stoneRough, x - 6.1, y0 + 1.5, z - 0.8, 0);
    B.add(box(1.05, 3.6, 5.2, 0.5, 0.45), M.stone, x + 3.2, y0 + 1.3, z - 1.1, 0);
    B.add(gableRoofGeo(10.9, 7.4, 2.5), M.slate, x - 1.5, y0 + 4.0, z - 1.0, 0);
    for (const sx of [-5.8, 2.8]) {
      B.add(cyl(0.22, 0.28, 4.2, 7), M.woodDark, x + sx, y0 + 2.1, z + 2.1);
      cAdd(x + sx, z + 2.1, 0.45);
    }
    bAdd(x - 1.4, z - 3.4, 5.2, 0.95, 0);
    bAdd(x - 6.1, z - 0.8, 0.9, 3.2, 0);
    bAdd(x + 3.2, z - 1.0, 0.9, 2.9, 0);
    // great chimney
    const chx = x - 4.4, chz = z - 2.4;
    B.add(box(1.25, 10.8, 1.25, 0.45, 0.4), M.stoneDark, chx, y0 + 4.9, chz, 0.15);
    B.add(box(1.7, 0.4, 1.7), M.stoneRough, chx, y0 + 10.35, chz, 0.15);
    cAdd(chx, chz, 0.95);
    refs.chimneys.push({ x: chx, y: y0 + 10.7, z: chz, big: true, dependsOn: 'forgeLit' });
    // hearth, coals, anvil, quench trough
    const hx = x - 3.2, hz = z + 0.2, hy = y0 + 1.2;
    B.add(box(2.6, 1.15, 2.0, 0.5, 0.5), M.stoneDark, hx, y0 + 0.55, hz, 0.05);
    B.add(box(1.8, 0.35, 1.2), M.stoneRough, hx, y0 + 1.25, hz, 0.05);
    B.add(sphere(0.62, 8, 5), M.ember, hx, y0 + 1.35, hz, 0, 1.15, 0.42, 0.8);
    cAdd(hx, hz, 1.45);
    fires.push({ id: 'forge', x: hx, y: y0 + 1.7, z: hz, scale: 1.35, dependsOn: 'forgeLit' });
    refs.forgePos = { x: hx, y: y0 + 1.4, z: hz };
    const ax = x + 0.8, az = z + 1.3;
    B.add(cyl(0.55, 0.68, 0.92, 10), M.woodDark, ax, y0 + 0.46, az);
    B.add(box(0.5, 0.3, 0.9, 0.8, 0.8), M.ironDark, ax, y0 + 1.02, az);
    B.add(box(0.34, 0.32, 0.46, 0.8, 0.8), M.ironDark, ax, y0 + 1.3, az);
    B.add(box(0.95, 0.32, 1.35, 0.8, 0.8), M.ironDark, ax, y0 + 1.58, az, 0.1);
    B.add(cone(0.16, 0.85, 6), M.ironDark, ax + 1.15, y0 + 1.42, az + 0.6, 0, 1, 1, 1, Math.PI / 2, 0.5);
    cAdd(ax, az, 0.95);
    // quench trough
    B.add(box(2.0, 0.75, 0.85, 0.8, 0.8), M.woodDark, x - 3.0, y0 + 0.38, z + 2.9, 0.1);
    B.add(box(1.72, 0.1, 0.58), M.dark, x - 3.0, y0 + 0.74, z + 2.9, 0.1);
    cAdd(x - 3.0, z + 2.9, 1.05);
    // tool rack & bench along the right wall
    B.add(box(0.55, 0.9, 2.8, 0.8, 0.8), M.wood, x + 2.2, y0 + 0.85, z - 1.2, 0.08);
    for (let i = 0; i < 4; i++) {
      B.add(cyl(0.045, 0.055, 1.9, 5), M.woodDark, x + 2.5, y0 + 1.2, z - 2.2 + i * 0.6, 0.08, 1, 1, 1, 0.1, 1.15);
      B.add(box(0.16, 0.34, 0.26, 0.8, 0.8), M.iron, x + 1.62, y0 + 1.92, z - 2.2 + i * 0.6, 0.08);
    }
    // grindstone
    const gx = x - 8.3, gz = z + 3.0;
    B.add(cyl(0.78, 0.78, 0.28, 14), M.stoneDark, gx, H(gx, gz) + 0.95, gz, 0.4, 1, 1, 1, 0, Math.PI / 2);
    B.add(cyl(0.09, 0.09, 1.9, 6), M.woodDark, gx, H(gx, gz) + 0.95, gz, 0.4, 1, 1, 1, 0, Math.PI / 2);
    for (const s of [-1, 1]) B.add(box(0.16, 1.4, 0.16), M.woodDark, gx + Math.cos(0.4) * s * 0.0, H(gx, gz) + 0.55, gz + s * 0.62, 0.4);
    cAdd(gx, gz, 1.05);
    // banners, ore, crates
    banner(x + 3.6, z + 5.0, M.clothGray, 0.15, 5.2, 1.8);
    banner(x - 1.2, z + 5.2, M.clothBlue, -0.1, 5.0, 1.8);
    crate(x + 0.8, z + 4.6, 0.9, 0.2); crate(x + 1.8, z + 4.9, 0.75, 0.7); barrel(x - 0.2, z + 5.1, 0.4, 0.95);
    for (let i = 0; i < 7; i++) {
      const a = i * 1.3, d = 11.0 + (i % 2) * 1.2;
      const ox = x + Math.cos(a) * d, oz = z + Math.sin(a) * d + 1.0;
      B.add(dodeca(1, 0), M.stoneDark, ox, H(ox, oz) + 0.3, oz, a, 0.55 + (i % 3) * 0.2, 0.44, 0.5);
    }
    // a broken stone arch where the mountain path reaches the forge
    {
      const px = 61.0, pz = -194.0, py = H(px, pz), ry = 0.5;
      for (const s of [-1, 1]) {
        const [ox, oz] = rotXZ(s * 3.0, 0, ry);
        B.add(box(1.25, 4.9, 1.25, 0.5, 0.45), M.stoneRough, px + ox, py + 1.9, pz + oz, ry);
        cAdd(px + ox, pz + oz, 0.95);
      }
      B.add(box(7.8, 0.85, 1.4, 0.5, 0.45), M.stoneRough, px, py + 4.55, pz, ry);
      B.add(plane(1.0, 1.0, 1, 1), M.rune, px + Math.cos(ry) * 0.76, py + 4.55, pz - Math.sin(ry) * 0.76, ry);
    }
    // landing pier below the mountain
    dock(66, -167.2, -158.0, 0.95, 2.6);
  }

  // ================= BEACON OF THE HIGH FROST =================
  {
    const { x, z } = PLACES.beacon3;
    beaconBase(3, x, z, { s: 1.05, name: 'Cairn of the High Frost' });
    stoneRing(x, z, 6.8, { segments: 15, h: 2.3, thick: 0.95, gaps: [Math.atan2(-0.3, -0.95), Math.atan2(0.9, 0.42)], gapHalf: 0.3, ruins: 0.6, collide: false });
    for (let i = 0; i < 4; i++) {
      const a = 0.8 + i * 1.55;
      standingStone(x + Math.sin(a) * 5.0, z + Math.cos(a) * 5.0, 3.2 + (i % 2) * 0.8, a + Math.PI, { rad: 0.58, collide: false });
    }
    banner(x - 4.6, z + 3.8, M.clothGray, 0.6, 4.8, 1.6);
    refs.beaconPoints[3] = { x, z };
  }

  // ================= THE STRANDED LONGSHIP =================
  {
    const wx = 76, wz = -220, y0 = H(wx, wz), ry = 0.45;
    const loc = (lx, lz) => { const [ox, oz] = rotXZ(lx, lz, ry); return [wx + ox, wz + oz]; };
    const P = (lx, ly, lz) => { const [ox, oz] = loc(lx, lz); return [wx + ox, y0 + ly, wz + oz]; };
    // keel and clinker strakes
    let pos = P(0, 0.55, 0); B.add(box(0.42, 0.5, 12.8, 0.6, 0.5), M.woodDark, ...pos, ry);
    const layers = [[9.2, 0.98, 0.02], [10.8, 1.22, 0.42], [12.0, 1.45, 0.86], [12.9, 1.66, 1.3]];
    for (const side of [-1, 1]) {
      layers.forEach(([len, lx, ly], k) => {
        pos = P(side * lx, 0.5 + ly, 0);
        B.add(box(0.22, 0.4, len, 0.8, 0.8), k % 2 ? M.wood : M.woodPale, ...pos, ry, 1, 1, 1, 0, -side * (0.28 - k * 0.05));
      });
    }
    // stem and stern posts with carved spiral finials (no beasts)
    for (const end of [1, -1]) {
      for (let k = 0; k < 4; k++) {
        pos = P(0, 1.0 + k * 0.72, end * (5.8 + k * 0.36));
        B.add(box(0.3, 1.0, 0.44, 0.8, 0.8), M.woodDark, ...pos, ry, 1, 1, 1, end * (0.3 + k * 0.14), 0);
      }
      pos = P(0, 4.1, end * 7.15);
      const disc = new THREE.CylinderGeometry(0.42, 0.42, 0.18, 12); disc.rotateX(Math.PI / 2);
      B.add(disc, end > 0 ? M.gold : M.woodDark, ...pos, ry);
      B.add(plane(0.7, 0.7, 1, 1), M.rune, ...P(0, 4.1, end * 7.26), ry + (end < 0 ? Math.PI : 0));
    }
    // rowing benches, mast, yard and torn sail
    for (let i = -2; i <= 2; i++) { pos = P(0, 1.62, i * 2.1); B.add(box(3.1, 0.16, 0.42, 0.8, 0.8), M.wood, ...pos, ry); }
    const [mx, mz] = loc(0, 0.4);
    B.add(cyl(0.15, 0.22, 9.4, 7, 0.6, 0.5), M.woodDark, mx, y0 + 1.2 + 4.2, mz, ry, 1, 1, 1, -0.22, 0.1);
    const [yx, yz] = loc(0, -0.7);
    B.add(cyl(0.13, 0.16, 7.0, 6), M.woodDark, yx, y0 + 5.4, yz, ry, 1, 1, 1, 0, Math.PI / 2);
    // sail
    {
      const sail = new THREE.PlaneGeometry(5.6, 4.4, 3, 2);
      const ga = sail.attributes.position;
      for (let i = 0; i < ga.count; i++) {
        const px = ga.getX(i), py = ga.getY(i);
        ga.setZ(i, Math.sin(px * 1.7) * 0.32 + Math.cos(py * 1.2) * 0.25);
      }
      sail.computeVertexNormals();
      B.add(sail, M.sail, yx, y0 + 3.1, yz, ry + 0.12, 1, 1, 1, 0.1, 0.16);
    }
    // shields along the near rail
    const shieldMats = [M.clothRed, M.clothBlue, M.clothOchre, M.clothGreen, M.clothRed, M.clothBlue];
    shieldMats.forEach((sm, i) => {
      const zz = -4.5 + i * 1.8;
      const [sx, sz] = loc(1.88, zz);
      B.add(cyl(0.44, 0.44, 0.12, 12), sm, sx, y0 + 2.2, sz, ry, 1, 1, 1, 0, Math.PI / 2);
      B.add(sphere(0.15, 8, 5), M.iron, ...P(2.0, 2.2, zz), ry, 0.8, 0.8, 0.5);
    });
    bAdd(wx, wz, 2.6, 6.9, ry);
    // spilled cargo: iron blooms, chests, barrels
    const [cx, cz] = loc(3.3, 1.2);
    crate(cx, cz, 0.95, 0.4); crate(cx + 0.9, cz + 0.6, 0.7, 1.1); barrel(cx - 0.3, cz + 1.2, 0.2, 0.95);
    for (let i = 0; i < 6; i++) {
      const [ix, iz] = loc(3.0 + (i % 2) * 0.5, -0.4 - i * 0.28);
      B.add(dodeca(1, 0), M.ironDark, ix, H(ix, iz) + 0.18, iz, i, 0.28, 0.15, 0.2);
    }
    refs.wreckCachePos = new THREE.Vector3(cx, H(cx, cz), cz + 0.9);
  }

  // ================= TOR-NA-FALAICH — THE SHORE CAMP =================
  {
    const { x, z } = PLACES.torCamp;
    tent(x - 6.0, z - 1.0, 0.2, 2.5, 2.8, M.clothGray);
    tent(x + 5.8, z + 0.8, -0.4, 2.6, 2.9, M.clothBrown);
    tent(x + 0.8, z - 4.8, 0.1, 2.2, 2.5, M.linen);
    fire(x + 0.6, z + 3.0, 1.35, 'torCamp');
    banner(x - 4.8, z + 4.0, M.clothBlue, 0.45, 5.2, 1.9);
    banner(x + 5.2, z + 3.4, M.clothOchre, -0.4, 5.2, 1.9);
    banner(x - 8.2, z - 3.0, M.clothGreen, 0.9, 4.8, 1.7);
    banner(x + 8.0, z - 3.2, M.clothRed, -0.9, 4.8, 1.7);
    crate(x - 4.2, z + 3.0, 0.9, 0.2); crate(x - 3.2, z + 3.5, 0.7, 0.8); barrel(x - 5.2, z + 2.0, 0.4, 0.9); barrel(x - 5.5, z + 1.1, 1.0, 0.85);
    sack(x + 3.2, z + 4.2, 0.2, 0.9, M.clothOchre); sack(x + 4.0, z + 4.5, 0.7, 0.8, M.linen);
    crate(x + 3.6, z - 4.0, 0.85, 0.5);
    refs.torCampPos = { x, z, y: H(x, z) };
  }

  // ================= TOR-NA-FALAICH — THE GREAT CAIRN =================
  {
    const { x, z } = PLACES.tor;
    const y0 = H(x, z);
    // the great passage cairn, its mouth facing south
    const cx = -6, cz = -280.0, cy = H(cx, cz);
    B.add(plane(13.0, 13.0, 1, 1), M.rune, cx, cy + 0.14, cz + 7.0, 0, 1, 1, 1, -Math.PI / 2, 0);
    // portal
    for (const sx of [-1, 1]) {
      B.add(dodeca(1, 0), M.stoneRough, cx + sx * 1.85, cy + 2.15, cz + 3.2, 0.05 * sx, 1.0, 2.55, 0.9);
      cAdd(cx + sx * 1.85, cz + 3.2, 1.15);
      B.add(plane(1.15, 2.9, 1, 1), M.rune, cx + sx * 1.85, cy + 2.3, cz + 4.02, 0);
    }
    B.add(dodeca(1, 0), M.stoneRough, cx, cy + 5.25, cz + 3.1, 0, 2.95, 0.82, 1.1);
    B.add(plane(1.85, 1.85, 1, 1), M.runeWarm, cx, cy + 5.3, cz + 4.14, 0);
    B.add(plane(2.7, 4.0, 1, 1), M.dark, cx, cy + 2.05, cz + 2.2, 0);
    // the mound: overlapping slabs heaped into a dome
    B.add(dodeca(1, 0), M.stoneRough, cx, cy + 1.7, cz - 2.2, 0.3, 7.6, 4.7, 6.6);
    B.add(dodeca(1, 0), M.stoneRough, cx, cy + 4.4, cz - 2.7, 0.9, 5.6, 2.8, 4.9);
    B.add(dodeca(1, 0), M.stoneRough, cx, cy + 6.35, cz - 2.9, 0.2, 3.5, 1.65, 3.1);
    B.add(dodeca(1, 0), M.turfDark, cx, cy + 7.35, cz - 3.0, 0.5, 2.5, 0.62, 2.2);
    cAdd(cx, cz - 2.4, 6.3);
    // kerb stones around the mound
    for (let i = 0; i < 15; i++) {
      const a = 0.32 + i * 0.39;
      if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.42) continue;
      const d = 7.6 + (i % 2) * 0.35;
      const kx = cx + Math.sin(a) * d, kz = cz + Math.cos(a) * d, ky = H(kx, kz);
      B.add(dodeca(1, 0), M.stoneRough, kx, ky + 0.55, kz, a, 1.15 + (i % 3) * 0.28, 0.82, 0.85);
      cAdd(kx, kz, 1.2);
    }
    // great monoliths ringing the summit plateau, leaving the south approach open
    const count = 11, R = 13.8, mx = -6, mz = -271;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + 0.2;
      if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.52) continue;
      standingStone(mx + Math.sin(a) * R, mz + Math.cos(a) * R, 3.6 + 2.1 * Math.abs(Math.sin(a * 0.8 + i)), a + Math.PI + 0.15, { rad: 0.82 + (i % 2) * 0.16, runeScale: 1.05, collide: true });
    }
    // three oath-stones
    const oathDefs = [
      { id: 1, x: -15.5, z: -268.8, h: 3.7, ry: 0.5, cloth: M.clothBlue },
      { id: 2, x: 4.4, z: -268.6, h: 4.0, ry: -0.6, cloth: M.clothOchre },
      { id: 3, x: -12.6, z: -260.3, h: 3.4, ry: 0.8, cloth: M.clothGreen },
    ];
    refs.oathPositions = {};
    for (const o of oathDefs) {
      standingStone(o.x, o.z, o.h, o.ry, { rad: 0.78, collide: true, runeScale: 1.0 });
      const gy = H(o.x, o.z);
      const [bx, bz] = rotXZ(1.6, 0.2, o.ry);
      B.add(cyl(0.42, 0.32, 0.55, 9), M.iron, o.x + bx, gy + 0.35, o.z + bz);
      B.add(sphere(0.32, 8, 5), M.ember, o.x + bx, gy + 0.66, o.z + bz, 0, 1, 0.4, 1);
      banner(o.x - bx * 2.3, o.z - bz * 2.3, o.cloth, o.ry + 0.5, 4.4, 1.5);
      refs.oathPositions[o.id] = { x: o.x, y: gy, z: o.z, bannerX: o.x - bx * 2.3, bannerZ: o.z - bz * 2.3, brazierX: o.x + bx, brazierZ: o.z + bz, brazierY: gy + 0.7 };
    }
    // banners flanking the last ascent
    banner(-10.6, -256.8, M.clothBlue, 0.3, 5.4, 2.0);
    banner(-1.4, -256.8, M.clothOchre, -0.3, 5.4, 2.0);
    refs.cairnPos = { x: cx, y: cy, z: cz, mouthZ: cz + 3.9 };
  }
}
