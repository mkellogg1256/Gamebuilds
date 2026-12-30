// People, wolves, the player's hands and the curragh.
import * as THREE from 'three';
import { heightAt, groundY, terrainSlope, clamp, lerp, mulberry32 } from './terrain.js';

const matCache = new Map();
export function stdMat(color, opts = {}) {
  const key = color + '|' + JSON.stringify(opts);
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.92, metalness: 0.0, ...opts }));
  return matCache.get(key);
}
const DS = { side: THREE.DoubleSide };
function shadow(obj) { obj.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } }); }

function buildWeapon(kind, o = {}) {
  const g = new THREE.Group();
  const metal = stdMat(o.metal || 0xa9afb3, { metalness: 0.7, roughness: 0.4 });
  const darkMetal = stdMat(0x4a4e52, { metalness: 0.65, roughness: 0.5 });
  const leather = stdMat(0x3d2a1e);
  const wood = stdMat(0x5f4632);
  if (kind === 'sword') {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.88, 0.026), metal); blade.position.y = 0.47; g.add(blade);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.047, 0.16, 4), metal); tip.position.y = 0.98; tip.rotation.y = Math.PI / 4; tip.scale.z = 0.55; g.add(tip);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.055, 0.065), darkMetal); guard.position.y = 0.02; g.add(guard);
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.033, 0.2, 6), leather); grip.position.y = -0.1; g.add(grip);
    const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.048, 7, 5), darkMetal); pommel.position.y = -0.22; g.add(pommel);
  } else if (kind === 'axe') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.034, 1.02, 6), wood); shaft.position.y = 0.27; g.add(shaft);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.24, 0.045), metal); head.position.set(0.11, 0.68, 0); g.add(head);
    const edge = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.05, 3), metal); edge.position.set(0.25, 0.68, 0); edge.rotation.x = Math.PI / 2; edge.scale.z = 0.9; g.add(edge);
    const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.24, 6), leather); wrap.position.y = -0.02; g.add(wrap);
  } else if (kind === 'hammer') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.034, 0.95, 6), wood); shaft.position.y = 0.24; g.add(shaft);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.19, 0.19), darkMetal); head.position.y = 0.67; g.add(head);
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.21, 0.21), metal); band.position.y = 0.67; g.add(band);
  } else if (kind === 'spear') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.03, 1.95, 6), wood); shaft.position.y = 0.52; g.add(shaft);
    const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.03, 0.16, 6), darkMetal); socket.position.y = 1.54; g.add(socket);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.34, 4), metal); tip.position.y = 1.78; tip.scale.z = 0.55; g.add(tip);
  } else if (kind === 'staff') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.034, 1.55, 6), wood); shaft.position.y = 0.35; g.add(shaft);
    const crook = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.028, 5, 12, Math.PI * 1.35), wood); crook.position.set(0.05, 1.16, 0); crook.rotation.z = -0.4; g.add(crook);
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 5), stdMat(0xc9a45d, { metalness: 0.6, roughness: 0.4 })); bead.position.set(0.02, 1.24, 0); g.add(bead);
  } else if (kind === 'club') {
    const club = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.12, 0.82, 7), wood); club.position.y = 0.28; g.add(club);
    for (let i = 0; i < 3; i++) { const spike = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.11, 5), darkMetal); spike.position.set(Math.cos(i * 2.1) * 0.11, 0.5 + i * 0.08, Math.sin(i * 2.1) * 0.11); spike.rotation.z = -Math.cos(i * 2.1) * 1.3; g.add(spike); }
  } else if (kind === 'sickle') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.028, 0.45, 6), wood); shaft.position.y = 0.1; g.add(shaft);
    const blade = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.028, 4, 12, Math.PI * 1.15), metal); blade.position.set(0.16, 0.42, 0); blade.rotation.z = Math.PI * 0.9; blade.scale.z = 0.45; g.add(blade);
  }
  return g;
}

// A cloaked northerner, about 1.9 m tall. Front is +Z.
export function buildHumanoid(o = {}) {
  const {
    cloak = 0x4b5a42, tunic = 0x76614a, skin = 0xc39d7c, hair = 0x4b3424, beard = null,
    hood = true, hoodColor = null, legs = 0x3a332c, boots = 0x2c231c, belt = 0x463020,
    weapon = 'none', weaponMetal = 0xa9afb3, shield = false, shieldColor = 0x7a4a36, apron = false,
    eyes = null, scale = 1.0, big = false,
  } = o;
  const group = new THREE.Group();
  const parts = {};
  const legMat = stdMat(legs), bootMat = stdMat(boots), skinMat = stdMat(skin, { roughness: 0.85 }), cloakMat = stdMat(cloak, DS);
  const hoodMat = stdMat(hoodColor ?? cloak, DS), tunicMat = stdMat(tunic), leatherMat = stdMat(belt);

  for (const side of [-1, 1]) {
    const leg = new THREE.Group(); leg.position.set(side * 0.145, 0.86, 0);
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.09, 0.82, 7), legMat); l.position.y = -0.41; leg.add(l);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.15, 0.33), bootMat); boot.position.set(0, -0.79, 0.065); leg.add(boot);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.115, 0.17, 7), leatherMat); cuff.position.y = -0.67; leg.add(cuff);
    group.add(leg); parts[side < 0 ? 'legL' : 'legR'] = leg;
  }
  // torso
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.35, 0.86, 9), tunicMat); torso.position.y = 1.26; torso.scale.x = 1.05; group.add(torso); parts.torso = torso;
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.43, 0.34, 9), tunicMat); skirt.position.y = 0.84; group.add(skirt);
  const beltM = new THREE.Mesh(new THREE.CylinderGeometry(0.345, 0.355, 0.09, 10), leatherMat); beltM.position.y = 1.0; beltM.scale.x = 1.06; group.add(beltM);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.1, 0.04), stdMat(0xb69a62, { metalness: 0.6, roughness: 0.4 })); buckle.position.set(0, 1.0, 0.345); group.add(buckle);
  // cloak, open at the front
  const cloakGeo = new THREE.CylinderGeometry(0.31, 0.56, 1.22, 11, 1, true, 0.44, Math.PI * 2 - 0.88);
  const cloakM = new THREE.Mesh(cloakGeo, cloakMat); cloakM.position.set(0, 1.07, -0.015); group.add(cloakM); parts.cloak = cloakM;
  // shoulders
  const mantle = new THREE.Mesh(new THREE.SphereGeometry(0.33, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), stdMat(hoodColor ?? cloak, DS)); mantle.position.y = 1.55; mantle.scale.set(1.13, 0.55, 0.95); group.add(mantle);
  // arms
  for (const side of [-1, 1]) {
    const arm = new THREE.Group(); arm.position.set(side * 0.345, 1.52, 0);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.08, 0.62, 7), side > 0 ? tunicMat : tunicMat); sleeve.position.y = -0.31; arm.add(sleeve);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.073, 7, 5), skinMat); hand.position.y = -0.66; arm.add(hand);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.095, 0.12, 7), leatherMat); cuff.position.y = -0.57; arm.add(cuff);
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.125, 7, 5), cloakMat); shoulder.position.y = 0.0; shoulder.scale.set(1, 0.85, 1); arm.add(shoulder);
    group.add(arm); parts[side < 0 ? 'armL' : 'armR'] = arm;
  }
  parts.armL.rotation.x = -0.12; parts.armR.rotation.x = -0.12;
  // head, hood and hair
  const head = new THREE.Group(); head.position.set(0, 1.7, 0.015);
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.165, 10, 8), skinMat); face.scale.set(0.92, 1.06, 0.96); head.add(face);
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.09, 5), skinMat); nose.position.set(0, -0.01, 0.17); nose.rotation.x = Math.PI / 2; head.add(nose);
  if (hood) {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), hoodMat); cap.position.y = 0.03; cap.rotation.x = -0.18; head.add(cap);
    const back = new THREE.Mesh(new THREE.SphereGeometry(0.225, 10, 8), hoodMat); back.position.set(0, -0.005, -0.085); back.scale.set(1.02, 1.1, 0.86); head.add(back);
    const brim = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.05, 5, 12), hoodMat); brim.position.set(0, 0.075, 0.035); brim.rotation.x = Math.PI / 2 - 0.25; head.add(brim);
  } else {
    const hairCap = new THREE.Mesh(new THREE.SphereGeometry(0.177, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.56), stdMat(hair)); hairCap.position.y = 0.025; hairCap.rotation.x = -0.12; head.add(hairCap);
    const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.17, 9, 6), stdMat(hair)); hairBack.position.set(0, -0.02, -0.055); hairBack.scale.set(0.98, 1.05, 0.8); head.add(hairBack);
  }
  if (beard !== null) {
    const beardM = new THREE.Mesh(new THREE.ConeGeometry(0.105, 0.28, 7), stdMat(beard)); beardM.position.set(0, -0.135, 0.075); beardM.rotation.x = Math.PI + 0.15; beardM.scale.z = 0.7; head.add(beardM);
    const stache = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.035, 0.05), stdMat(beard)); stache.position.set(0, -0.045, 0.16); head.add(stache);
  }
  if (eyes !== null) {
    const eyeMat = new THREE.MeshStandardMaterial({ color: 0x1a1b1c, emissive: eyes, emissiveIntensity: 2.6, roughness: 0.4 });
    for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.024, 6, 4), eyeMat); e.position.set(s * 0.058, 0.03, 0.148); head.add(e); }
  } else {
    const eyeMat = stdMat(0x1c1714, { roughness: 0.5 });
    for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.018, 5, 4), eyeMat); e.position.set(s * 0.058, 0.028, 0.15); head.add(e); }
  }
  group.add(head); parts.head = head;
  if (apron) {
    const ap = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.86, 0.035), stdMat(0x5b402d, { roughness: 0.85 })); ap.position.set(0, 1.02, 0.335); ap.rotation.x = -0.03; group.add(ap);
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.025, 4, 10), stdMat(0x5b402d)); strap.position.set(0, 1.5, 0.1); strap.rotation.x = 0.42; group.add(strap);
  }
  // weapon and shield
  if (weapon && weapon !== 'none') {
    const w = buildWeapon(weapon, { metal: weaponMetal });
    w.position.set(0, -0.66, 0.05); w.rotation.x = 0.55;
    parts.armR.add(w); parts.weapon = w;
  }
  if (shield) {
    const sh = new THREE.Group();
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.4, 0.055, 15), stdMat(shieldColor, { roughness: 0.9 })); disc.rotation.x = Math.PI / 2; sh.add(disc);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.385, 0.032, 5, 20), stdMat(0x6f6a60, { metalness: 0.5, roughness: 0.5 })); rim.position.z = 0.0; sh.add(rim);
    const boss = new THREE.Mesh(new THREE.SphereGeometry(0.105, 10, 7), stdMat(0x9a978f, { metalness: 0.65, roughness: 0.42 })); boss.position.z = 0.035; boss.scale.z = 0.55; sh.add(boss);
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.77, 0.02), stdMat(0x77736a, { metalness: 0.4, roughness: 0.6 })); band.position.z = 0.032; sh.add(band);
    sh.position.set(-0.04, -0.5, 0.07);
    parts.armL.add(sh); parts.shield = sh; parts.armL.rotation.x = -0.5;
  }
  group.scale.setScalar(scale * (big ? 1.08 : 1));
  shadow(group);
  group.userData.parts = parts;
  return { group, parts, height: 1.92 * scale };
}

// First-person hands: sword, round shield, and the Ever-Wick.
export function createViewModel(camera, M) {
  const vm = new THREE.Group();
  camera.add(vm);
  const mk = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...o });
  const leather = mk(0x3c2c20), wool = mk(0x46553f, { side: THREE.DoubleSide }), skin = mk(0xb98f70), metal = mk(0xb4b9bc, { metalness: 0.72, roughness: 0.34 }), darkMetal = mk(0x3e4246, { metalness: 0.65, roughness: 0.46 }), wood = mk(0x4a3828), shieldRed = mk(0x6a3b2f);

  // ---- sword arm ----
  const swordPivot = new THREE.Group();
  swordPivot.position.set(0.38, -0.44, -0.62);
  swordPivot.rotation.set(-0.42, -0.16, -0.2);
  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.11, 0.52, 8), wool); sleeve.position.set(0.0, -0.33, 0.1); sleeve.rotation.x = 0.35; swordPivot.add(sleeve);
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.12, 8), leather); cuff.position.set(0.0, -0.11, 0.02); cuff.rotation.x = 0.3; swordPivot.add(cuff);
  const hand = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), skin); hand.position.set(0, 0, 0); hand.scale.set(0.9, 1.05, 1.25); swordPivot.add(hand);
  const sword = new THREE.Group();
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.9, 0.02), metal); blade.position.y = 0.5; sword.add(blade);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.16, 4), metal); tip.position.y = 1.02; tip.rotation.y = Math.PI / 4; tip.scale.z = 0.55; sword.add(tip);
  const fuller = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.76, 0.026), darkMetal); fuller.position.y = 0.46; sword.add(fuller);
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.05, 0.065), darkMetal); guard.position.y = 0.04; sword.add(guard);
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.034, 0.2, 7), leather); grip.position.y = -0.08; sword.add(grip);
  const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 6), darkMetal); pommel.position.y = -0.2; sword.add(pommel);
  const notch = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.045, 0.03), darkMetal); notch.position.set(0.05, 0.93, 0); sword.add(notch);
  sword.rotation.x = -0.12; swordPivot.add(sword);
  vm.add(swordPivot);

  // ---- shield arm ----
  const shieldPivot = new THREE.Group();
  shieldPivot.position.set(-0.5, -0.46, -0.66);
  shieldPivot.rotation.set(0.12, 0.28, 0.14);
  const sSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.11, 0.5, 8), wool); sSleeve.position.set(0.1, -0.25, 0.09); sSleeve.rotation.x = 0.45; sSleeve.rotation.z = -0.25; shieldPivot.add(sSleeve);
  const sHand = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), skin); sHand.position.set(0.09, -0.02, 0.06); shieldPivot.add(sHand);
  const shield = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.35, 0.055, 20), shieldRed); disc.rotation.x = Math.PI / 2; shield.add(disc);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.345, 0.03, 6, 26), stdMat(0x8a857a, { metalness: 0.45, roughness: 0.5 })); rim.position.z = -0.01; shield.add(rim);
  const boss = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 8), metal); boss.position.z = -0.04; boss.scale.z = 0.55; shield.add(boss);
  // painted spiral on shield (faces the player: local +Z towards camera)
  const spiralMat = new THREE.MeshStandardMaterial({ color: 0xd0b476, metalness: 0.3, roughness: 0.55, side: THREE.DoubleSide });
  for (let i = 0; i < 12; i++) {
    const a = i / 12 * Math.PI * 1.7; const rad = 0.145 + i * 0.011;
    const seg = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.075, 0.012), spiralMat);
    seg.position.set(Math.cos(a) * rad, Math.sin(a) * rad, 0.034); seg.rotation.z = a + Math.PI / 2; shield.add(seg);
  }
  for (let i = 0; i < 3; i++) {
    const a = i * Math.PI * 2 / 3 + 0.5;
    const stud = new THREE.Mesh(new THREE.SphereGeometry(0.028, 6, 5), metal); stud.position.set(Math.cos(a) * 0.27, Math.sin(a) * 0.27, 0.035); shield.add(stud);
  }
  shield.position.set(0.02, -0.02, 0.0);
  shield.rotation.set(0.06, -0.12, -0.12);
  shieldPivot.add(shield);
  vm.add(shieldPivot);

  // ---- the Ever-Wick lantern (hangs low at the left) ----
  const lantern = new THREE.Group();
  lantern.position.set(-0.27, -0.58, -0.55);
  const cage = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.085, 0.2, 8, 1, true), darkMetal); lantern.add(cage);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.085, 8), darkMetal); cap.position.y = 0.14; lantern.add(cap);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.08, 0.045, 8), darkMetal); base.position.y = -0.12; lantern.add(base);
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffb24a, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false });
  const flameMesh = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.12, 6), flameMat); flameMesh.position.y = -0.015; lantern.add(flameMesh);
  const glowMat = new THREE.SpriteMaterial({ map: M.glowMap || null, color: 0xffb055, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false });
  const glow = new THREE.Sprite(glowMat); glow.scale.set(0.5, 0.5, 1); lantern.add(glow);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.013, 5, 14, Math.PI), darkMetal); handle.position.y = 0.18; lantern.add(handle);
  vm.add(lantern);

  // soft fake light flicker on the hands
  const edgeLight = new THREE.PointLight(0xffa44a, 0.0, 3.2, 2); edgeLight.position.set(-0.25, 0.05, -0.25); camera.add(edgeLight);
  vm.traverse(o => { if (o.isMesh) o.frustumCulled = false; });
  return { group: vm, swordPivot, shieldPivot, sword, lantern, flameMesh, glow, glowMat, flameMat, edgeLight };
}

export function createBoatModel(M, boatColor = 0x4a3a2a) {
  const g = new THREE.Group();
  const hullMat = stdMat(boatColor, { roughness: 0.9, side: THREE.DoubleSide });
  const woodDark = stdMat(0x3b2c20, { roughness: 0.93 });
  const woodPale = stdMat(0x8b6a45, { roughness: 0.9 });
  const iron = stdMat(0x45494d, { metalness: 0.6, roughness: 0.5 });
  // open bowl: lower hemisphere scaled long and narrow
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 9, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), hullMat);
  bowl.scale.set(1.0, 0.82, 2.45); bowl.position.y = 0.42; g.add(bowl);
  // inner floor boards
  const floor = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.06, 3.3), woodDark); floor.position.y = 0.28; g.add(floor);
  for (let i = -2; i <= 2; i++) { const rib = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.05, 0.14), woodPale); rib.position.set(0, 0.58, i * 0.72); rib.scale.x = 1 - Math.abs(i) * 0.08; g.add(rib); }
  // gunwale ring
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.075, 6, 28), woodDark); ring.rotation.x = Math.PI / 2; ring.scale.set(1.03, 2.5, 1); ring.position.y = 0.64; g.add(ring);
  // prow and stern posts
  for (const end of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 1.15, 6), woodDark);
    post.position.set(0, 0.9, end * 2.38); post.rotation.x = end * -0.28; g.add(post);
    const finial = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.035, 5, 12), end > 0 ? stdMat(0xc8a25a, { metalness: 0.6, roughness: 0.4 }) : woodDark);
    finial.position.set(0, 1.48, end * 2.62); g.add(finial);
  }
  // little mast with furled sail
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 3.1, 7), woodDark); mast.position.set(0, 2.1, -0.25); g.add(mast);
  const yard = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 1.9, 6), woodPale); yard.position.set(0, 3.05, -0.25); yard.rotation.z = Math.PI / 2; g.add(yard);
  const sailMat = stdMat(0xb8a98d, { side: THREE.DoubleSide, roughness: 1 });
  const sailGeo = new THREE.PlaneGeometry(1.8, 1.25, 6, 4);
  const sa = sailGeo.attributes.position;
  for (let i = 0; i < sa.count; i++) { const px = sa.getX(i), py = sa.getY(i); sa.setZ(i, -Math.sin((py + 0.6) / 1.25 * Math.PI) * 0.38 - Math.abs(px) * 0.1); }
  sailGeo.computeVertexNormals();
  const sail = new THREE.Mesh(sailGeo, sailMat); sail.position.set(0, 2.55, -0.08); sail.rotation.x = 0.12; g.add(sail);
  const furled = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1.9, 7), sailMat); furled.position.set(0, 3.12, -0.3); furled.rotation.z = Math.PI / 2; g.add(furled);
  // oars resting on the rails
  for (const s of [-1, 1]) {
    const oar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.035, 2.6, 6), woodPale); oar.position.set(s * 0.65, 0.82, 0.2); oar.rotation.set(1.28, 0, s * 0.38); g.add(oar);
    const bladeOar = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.035, 0.72), woodPale); bladeOar.position.set(s * 1.12, 0.45, 0.55); bladeOar.rotation.y = s * 0.38; g.add(bladeOar);
  }
  // shields along the rails as a mark of the Sound
  const cols = [0x7b4334, 0x415b6a, 0x8f7b4f, 0x4c6145, 0x6c4d70];
  cols.forEach((col, i) => {
    const s = i < 3 ? -1 : 1, z = (i % 3 - 1) * 1.1 + 0.2;
    const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.06, 14), stdMat(col, { roughness: 0.85 })); sh.rotation.z = Math.PI / 2; sh.position.set(s * 1.04, 0.7, z); g.add(sh);
    const boss = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), iron); boss.scale.x = 0.55; boss.position.set(s * 1.09, 0.7, z); g.add(boss);
  });
  // a small lantern at the prow
  const lanternMat = new THREE.MeshStandardMaterial({ color: 0x3a2412, emissive: 0xffa03a, emissiveIntensity: 2.6, roughness: 0.6 });
  const lant = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.16), lanternMat); lant.position.set(0, 1.72, 2.28); g.add(lant);
  const lantGlow = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0xffa64e, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })); lantGlow.scale.set(1.5, 1.5, 1); lantGlow.position.set(0, 1.74, 2.3); g.add(lantGlow);
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = false; } });
  return g;
}

// __APPEND__
