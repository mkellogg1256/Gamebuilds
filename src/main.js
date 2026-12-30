// The Cairn and the Candle — a tale of endurance across Aureliaen.
import * as THREE from 'three';
import { World } from './world.js';
import {
  groundY, heightAt, inLoughIce, inLough, terrainSlope, PLACES, ISLAND_LABELS, clamp, lerp, smoothstep,
} from './terrain.js';
import { buildHumanoid, createViewModel, createBoatModel, stdMat } from './entities.js';
import { AudioEngine } from './audio.js';

// ============================================================
//  Constants & data
// ============================================================
const $ = (id) => document.getElementById(id);
const showEl = (id) => $(id).classList.remove('hidden');
const hideEl = (id) => $(id).classList.add('hidden');
const TAU = Math.PI * 2;
const SAVE_KEY = 'cairn_and_candle_save_v2';

const ROMAN = ['0', 'I', 'II', 'III', 'IV'];
const ACTS = {
  1: { numeral: 'ACT I', title: 'The Marches in Autumn', tag: 'The Long Gray gathers at the edges of the harvest.' },
  2: { numeral: 'ACT II', title: 'Deep Winter', tag: 'The lough sleeps under black ice. Kindle what remains.' },
  3: { numeral: 'ACT III', title: 'The Sea of Fog', tag: 'The Sound forgets its own name. Mend the forge and the harbour.' },
  4: { numeral: 'ACT IV', title: 'The Cairn and the Candle', tag: 'What was opened with grief is closed with three kept oaths.' },
};

const COLD_FIRES = { dunglas: 'fire_dunglas', glenWest: 'fire_glenWest', glenEast: 'fire_glenEast', monastery: 'fire_monastery' };
const FIRE_NAMES = { monastery: 'Monastery', dunglas: 'Dun-Glas', glenWest: 'Baile nan Cnò', glenEast: 'Baile na Feàrna', bothy: "Ealasaid's", aird: 'Aird', torCamp: 'Tor shore', watchtower: 'Watchtower', forge: 'High Forge' };
const REPAIR_NAMES = {
  bread: 'The grain returned', salt: "Aird a' Chuain's harbour", iron: 'The High Forge relit',
  dunglas: 'Dun-Glas hearth', glenWest: 'Baile nan Cnò hearth', glenEast: 'Baile na Feàrna hearth', monastery: 'Monastery hearth',
};

const LANDINGS = {
  glens: { key: 'glens', name: 'The Glens', sub: "North strand below Ealasaid's Hearth", x: 10, z: -25, yaw: 2.2, boat: { x: 10, z: -37, yaw: 0.3 } },
  marches: { key: 'marches', name: 'The Marches', sub: 'East strand below Dun-Glas', x: -77, z: 24, yaw: 2.1, boat: { x: -59, z: 44, yaw: 2.2 } },
  aird: { key: 'aird', name: "Aird a' Chuain", sub: 'Harbour landing', x: 109, z: -71, yaw: 0.05, boat: { x: 114, z: -55, yaw: 3.0 } },
  forge: { key: 'forge', name: 'High Forges Landing', sub: 'Pier below the mountain', x: 66, z: -171, yaw: 0.4, boat: { x: 61, z: -158, yaw: 3.0 } },
  tor: { key: 'tor', name: 'Tor-na-Falaich', sub: 'Shore camp of the oath-keepers', x: -1.2, z: -247.6, yaw: 0.25, boat: { x: 5, z: -236, yaw: 3.0 } },
};

// Named places that can raise the location placard and be recorded on the chart.
const LOCATIONS = [
  { key: 'bothy', x: 0, z: -18, r: 19, name: "Ealasaid's Hearth", sub: 'The Sinking Glens' },
  { key: 'glenWest', x: -48, z: -42, r: 19, name: 'Baile nan Cnò', sub: 'The Sinking Glens · West Glen' },
  { key: 'glenEast', x: 45, z: -46, r: 19, name: 'Baile na Feàrna', sub: 'The Sinking Glens · East Glen' },
  { key: 'rath', x: 0, z: -60, r: 18, name: 'Rath-Sìth', sub: 'The First Beacon' },
  { key: 'wolfDen', x: 26, z: -100, r: 15, name: 'The Sunken Cellar', sub: 'A wolf-haunted den' },
  { key: 'monastery', x: -200, z: 90, r: 27, name: 'Oileán-na-hÀirde', sub: 'The Monastery Isle' },
  { key: 'dunGlas', x: -112, z: 50, r: 26, name: 'Dun-Glas', sub: 'The Marches' },
  { key: 'beacon1', x: -92, z: 14, r: 16, name: 'Cairn of the Marches', sub: 'The First Light' },
  { key: 'watchtower', x: -66, z: 74, r: 16, name: 'The Old Watchtower', sub: 'The Marches' },
  { key: 'waystone1', x: -112, z: -1, r: 11, name: 'Waystone of the Marches', sub: 'The Marches' },
  { key: 'aird', x: 108, z: -106, r: 27, name: "Aird a' Chuain", sub: "The Sound of Tir-Mòr" },
  { key: 'airdDock', x: 111, z: -71, r: 13, name: "Aird a' Chuain Harbour", sub: "The Sound of Tir-Mòr" },
  { key: 'waystone2', x: 48, z: -92, r: 11, name: 'Waystone of the Sound', sub: 'Above the Sinking Glens' },
  { key: 'forges', x: 52, z: -204, r: 23, name: 'The High Forges', sub: 'The Sound of Tir-Mòr' },
  { key: 'forgeDock', x: 66, z: -173, r: 12, name: 'High Forges Landing', sub: 'Pier below the mountain' },
  { key: 'beacon3', x: 40, z: -211, r: 15, name: 'Cairn of the High Frost', sub: 'The Sound of Tir-Mòr' },
  { key: 'wreck', x: 76, z: -220, r: 17, name: 'The Stranded Longship', sub: 'The Sound of Tir-Mòr' },
  { key: 'torCamp', x: 2, z: -246, r: 13, name: 'Tor-na-Falaich Shore', sub: 'Camp of the Oath-Keepers' },
  { key: 'tor', x: -6, z: -272, r: 21, name: 'Tor-na-Falaich', sub: 'The Cairn of the Hollow' },
];

const ENEMY_DEFS = [
  { id: 'wt0', kind: 'brigand', name: 'Watchtower Deserter', tag: 'watchtower', x: -59.5, z: 73.5, yaw: 1.2, weapon: 'axe', cloak: 0x5a4638, tunic: 0x5d4a37, shield: true, shieldColor: 0x544b3a, hp: 78, dmg: 13, speed: 2.9, aggro: 11.5, reach: 2.25 },
  { id: 'wt1', kind: 'brigand', name: 'Watchtower Deserter', tag: 'watchtower', x: -60.5, z: 77.0, yaw: -0.8, weapon: 'club', cloak: 0x4c443a, tunic: 0x6b553e, shield: false, hp: 70, dmg: 12, speed: 2.8, aggro: 11, reach: 2.2 },
  { id: 'wt2', kind: 'brigand', name: 'Watchtower Deserter', tag: 'watchtower', x: -63.5, z: 79.0, yaw: 0.4, weapon: 'spear', cloak: 0x3f3c35, tunic: 0x584735, shield: false, hp: 84, dmg: 14, speed: 2.7, aggro: 11.5, reach: 2.6 },
  { id: 'den0', kind: 'wolf', name: 'Grey Wolf', tag: 'den', x: 29, z: -96, yaw: 1.0, hp: 54, dmg: 11, speed: 4.6, aggro: 12.5, reach: 1.85, alpha: false, tint: 0x5f594f },
  { id: 'den1', kind: 'wolf', name: 'Grey Wolf', tag: 'den', x: 21.5, z: -103, yaw: -0.6, hp: 54, dmg: 11, speed: 4.5, aggro: 12.5, reach: 1.85, alpha: false, tint: 0x554f47 },
  { id: 'den2', kind: 'wolf', name: 'Frost-pelt Alpha', tag: 'den', x: 26, z: -105, yaw: 0.2, hp: 86, dmg: 15, speed: 4.9, aggro: 14, reach: 2.05, alpha: true, tint: 0x807c74 },
  { id: 'aird0', kind: 'wolf', name: 'Shore Wolf', tag: 'aird', x: 114, z: -88, yaw: 0.5, hp: 58, dmg: 12, speed: 4.7, aggro: 12.5, reach: 1.85, alpha: false, tint: 0x625d55 },
  { id: 'aird1', kind: 'wolf', name: 'Shore Wolf', tag: 'aird', x: 123, z: -86, yaw: -1.0, hp: 58, dmg: 12, speed: 4.7, aggro: 12.5, reach: 1.85, alpha: false, tint: 0x58544d },
  { id: 'aird2', kind: 'wolf', name: 'Grey Shore Alpha', tag: 'aird', x: 118, z: -95, yaw: 2.0, hp: 84, dmg: 15, speed: 5.0, aggro: 14, reach: 2.05, alpha: true, tint: 0x85867f },
  { id: 'tor0', kind: 'hollow', name: 'Hollowed Pilgrim', tag: 'cairn', x: -12, z: -263, yaw: 0.6, hp: 96, dmg: 15, speed: 2.7, aggro: 11, reach: 2.3, weapon: 'club' },
  { id: 'tor1', kind: 'hollow', name: 'Hollowed Pilgrim', tag: 'cairn', x: 5, z: -266, yaw: -0.5, hp: 96, dmg: 15, speed: 2.7, aggro: 11, reach: 2.3, weapon: 'staff' },
  { id: 'tor2', kind: 'hollow', name: 'Hollowed Pilgrim', tag: 'cairn', x: -2, z: -258, yaw: 0.1, hp: 104, dmg: 16, speed: 2.8, aggro: 11.5, reach: 2.35, weapon: 'axe' },
];

const ACT_HINTS = {
  2: { key: 'hint_act2', text: 'Deep Winter has come. The lough is frozen black — cross it to reach <b>Rath-Sìth</b>. Rest by lit hearths to keep your warmth.' },
  3: { key: 'hint_act3', text: 'The Sea of Fog rises. Seek <b>Aird a\' Chuain</b>, the <b>High Forge</b>, and the <b>Cairn of the High Frost</b>.' },
  4: { key: 'hint_act4', text: 'Tor-na-Falaich waits at the northern edge of the chart. The Cairn is sealed with three oaths, not with a blade.' },
};

// ============================================================
//  Runtime state
// ============================================================
function newState() {
  return {
    version: 2, act: 1, ending: false, sealed: false,
    flags: { fire_dunglas: false, fire_glenWest: false, fire_glenEast: false, fire_monastery: false, forgeLit: false, oath1: false, oath2: false, oath3: false },
    beacons: { 1: false, 2: false, 3: false },
    oaths: { bread: false, salt: false, iron: false },
    repaired: { bread: false, salt: false, iron: false, dunglas: false, glenWest: false, glenEast: false, monastery: false },
    items: { herbs: 2, tallow: 1, grain: false, blooms: false },
    grain: { accepted: false, retrieved: false, returned: false },
    caches: { glen: false, wreck: false },
    waystones: { 1: false, 2: false },
    deadEnemies: {},
    visited: { bothy: true },
    hints: {},
    airdWolvesKilled: 0,
    lastLanding: 'glens',
    stats: { kills: 0, playtime: 0, distance: 0, deaths: 0, sealed: false },
    player: { x: 7.4, z: -9.2, yaw: 1.0, third: false, health: 100, wick: 100, warmth: 100, gray: 0.14, lastLanding: 'glens' },
  };
}

function deepMerge(base, extra) {
  for (const k of Object.keys(extra || {})) {
    const v = extra[k];
    if (v && typeof v === 'object' && !Array.isArray(v) && base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) deepMerge(base[k], v);
    else base[k] = v;
  }
  return base;
}

let S = newState();
const P = {
  x: 7.4, z: -9.2, y: 6.5, yaw: 1.0, pitch: -0.04,
  health: 100, stamina: 100, wick: 100, warmth: 100, gray: 0.14,
  third: false, dead: false, blocking: false, warding: false,
  attack: null, attackCd: 0, combo: 0, lastAttackEnd: -10, queued: false,
  dodge: null, dodgeCd: 0, staggerT: 0, hurtCd: 0,
  speedCur: 0, walkT: 0, stepAcc: 0, bob: 0, bobT: 0, staminaDelay: 0,
  nearFire: false, nearFireId: null, nearFireDist: 999,
  lastGround: 0, slopeSpeed: 1, movedDist: 0, wickWarned: false, grayWarned: false,
};

const G = {
  mode: 'menu', prevMode: 'playing', time: 0, dt: 0, last: 0, menuT: 0,
  world: null, renderer: null, camera: null, audio: null, viewmodel: null, avatar: null,
  keys: new Set(), touch: { x: 0, y: 0, ward: false, lookId: null, lx: 0, ly: 0 },
  isTouch: false, software: false,
  enemies: [], npcs: [], npcById: {}, boats: [], interactables: [],
  currentInteract: null, promptKey: '', promptMain: '', promptSub: '',
  dialogToken: 0, activeNpc: null, hintTimer: null, bannerTimer: null,
  quest: null, questClock: 0, hudClock: 0, locClock: 0, mapOpenT: 0,
  compassTicks: [], compassMarkers: [], markerEls: {},
  shake: 0, hurtFlashT: 0, hitmarkT: 0, pendingHint: null, travel: null, lastLanding: 'glens',
  mapBase: null, journalReturn: 'playing', mapReturn: 'playing', ritualToken: 0,
  deathCount: 0, pausedAt: 0, menuFocused: false, started: false, tutorialShown: {},
  enemyHintShown: false, fireHintShown: false,
};

const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3();
const _q1 = new THREE.Quaternion();
const _col = new THREE.Color();
function angLerp(a, b, t) {
  let d = ((b - a + Math.PI) % TAU + TAU) % TAU - Math.PI;
  return a + d * t;
}
function dist2(x1, z1, x2, z2) { return Math.hypot(x1 - x2, z1 - z2); }
function easeOut(t) { return 1 - Math.pow(1 - clamp(t, 0, 1), 3); }
function easeInOut(t) { t = clamp(t, 0, 1); return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }

// ============================================================
//  Models: wolves, viewmodel poses, avatar
// ============================================================
function buildWolf(o = {}) {
  const alpha = !!o.alpha;
  const furHex = o.tint ?? (alpha ? 0x7f7b72 : 0x5c564d);
  const fur = stdMat(furHex, { roughness: 0.98 });
  const furDark = stdMat(0x36332f, { roughness: 0.98 });
  const furPale = stdMat(0x9a958a, { roughness: 0.98 });
  const noseMat = stdMat(0x14110f, { roughness: 0.55 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x24170a, emissive: alpha ? 0xffa53d : 0xd9b04a, emissiveIntensity: alpha ? 2.6 : 1.8, roughness: 0.4 });
  const g = new THREE.Group();
  const s = alpha ? 1.13 : 1.0;

  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.4, 10, 8), fur);
  torso.scale.set(0.76, 0.82, 1.75); torso.position.set(0, 0.86, -0.05); g.add(torso);
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 8), fur);
  chest.scale.set(0.86, 0.98, 1.08); chest.position.set(0, 0.92, 0.42); g.add(chest);
  const ruff = new THREE.Mesh(new THREE.SphereGeometry(0.3, 9, 7), furPale);
  ruff.scale.set(0.9, 0.95, 0.8); ruff.position.set(0, 1.06, 0.62); g.add(ruff);

  const head = new THREE.Group(); head.position.set(0, 1.2, 0.88);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.24, 9, 7), fur);
  skull.scale.set(0.92, 0.9, 1.08); head.add(skull);
  const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.125, 0.34, 7), furPale);
  snout.rotation.x = Math.PI / 2; snout.position.set(0, -0.055, 0.25); snout.scale.set(1.05, 1, 0.82); head.add(snout);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 5), noseMat); nose.position.set(0, -0.045, 0.42); head.add(nose);
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.2, 5), furDark);
    ear.position.set(side * 0.125, 0.2, -0.02); ear.rotation.z = -side * 0.22; ear.rotation.x = -0.15; head.add(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 5), eyeMat);
    eye.position.set(side * 0.105, 0.045, 0.195); head.add(eye);
  }
  g.add(head);

  const legs = [];
  for (const [side, lz] of [[-1, 0.42], [1, 0.42], [-1, -0.48], [1, -0.48]]) {
    const leg = new THREE.Group(); leg.position.set(side * 0.2, 0.64, lz);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.07, 0.38, 6), fur); upper.position.y = -0.18; leg.add(upper);
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.048, 0.36, 6), furDark); lower.position.set(0, -0.48, 0.03); lower.rotation.x = -0.18; leg.add(lower);
    const paw = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.08, 0.24), furDark); paw.position.set(0, -0.64, 0.1); leg.add(paw);
    g.add(leg); legs.push(leg);
  }

  const tail = new THREE.Group(); tail.position.set(0, 0.95, -0.78);
  const tailMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.035, 0.72, 6), fur);
  tailMesh.position.set(0, -0.26, -0.24); tailMesh.rotation.x = -0.95; tail.add(tailMesh);
  const tailTip = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 5), furPale); tailTip.position.set(0, -0.52, -0.46); tail.add(tailTip);
  g.add(tail);

  g.scale.setScalar(s);
  g.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = false; } });
  return { group: g, parts: { torso, chest, head, legs, tail, eyeMat }, height: 1.45 * s, scale: s };
}

const AVATAR_BASE = {
  swordP: new THREE.Vector3(0.5, -0.46, -0.95), swordR: new THREE.Euler(-0.62, -0.26, -0.36, 'YXZ'),
  shieldP: new THREE.Vector3(-0.56, -0.52, -0.96), shieldR: new THREE.Euler(0.14, 0.34, 0.18, 'YXZ'),
  lanternP: new THREE.Vector3(-0.36, -0.6, -0.86),
};

// ============================================================
//  World definitions & shared helpers
// ============================================================
const BEACON_DEFS = {
  1: { name: 'Cairn of the Marches', short: 'The First Light' },
  2: { name: 'Ancient Beacon of Rath-Sìth', short: 'Rath-Sìth' },
  3: { name: 'Cairn of the High Frost', short: 'The High Frost' },
};
const BEACON_REQ = {
  1: () => (S.grain.returned ? null : "Return Ealasaid's grain first"),
  2: () => (S.act >= 2 ? null : 'The black ice has not yet come'),
  3: () => (S.act < 3 ? 'The Sea of Fog has not yet risen' : (!S.flags.forgeLit ? 'Relight the High Forge first' : null)),
};
const OATH_DEFS = [
  { id: 1, key: 'bread', name: 'The Oath of Bread', glyph: '❧', line: "The grain returned — Ealasaid's hearth is fed." },
  { id: 2, key: 'salt', name: 'The Oath of Salt', glyph: '◈', line: "The harbour light kept — Aird a' Chuain's boats come home." },
  { id: 3, key: 'iron', name: 'The Oath of Iron', glyph: '⬢', line: 'The High Forge relit — iron remembers its shape.' },
];
const HARBOUR_LIGHT = { x: 111.4, z: -68.6 };
const CAIRN_MOUTH = { x: -6, z: -276.0 };

const NPC_LOOKS = {
  ealasaid: { hood: true, cloak: 0x6b473c, tunic: 0x8a7352, apron: true, hair: 0x8a7258, beard: null, scale: 0.96 },
  fearchar: { hood: true, cloak: 0x435468, tunic: 0x6d6253, beard: 0x9a9388, hair: 0x9a9388, scale: 1.02, weapon: 'axe' },
  ailsa: { hood: false, cloak: 0x4f5d40, tunic: 0x7b6a52, hair: 0x7e6a54, beard: null, scale: 0.95 },
  coinneach: { hood: true, cloak: 0x6c5a3f, tunic: 0x5f523d, beard: 0x5c4332, scale: 1.0 },
  muirne: { hood: false, cloak: 0x3f5c6b, tunic: 0x776752, hair: 0x413027, beard: null, scale: 0.97 },
  tormod: { hood: true, cloak: 0x4a4038, tunic: 0x5b5048, apron: true, beard: 0x8f877a, scale: 1.05, weapon: 'hammer' },
  brighde: { hood: true, cloak: 0x3f5063, tunic: 0x6c6558, hair: 0xbfb6a4, beard: null, scale: 0.98 },
  osgar: { hood: true, cloak: 0x5a4a38, tunic: 0x6a5c47, beard: 0x6e5a45, scale: 1.0 },
};
const NPC_DEFS = [
  { id: 'ealasaid', name: 'Ealasaid', title: 'Keeper of the Hearth', x: -0.6, z: -13.0, yaw: 0.35, hearth: 'bothy' },
  { id: 'fearchar', name: 'Fearchar', title: 'Gate-Warden of Dun-Glas', x: -107.6, z: 43.8, yaw: 2.4, hearth: 'dunglas' },
  { id: 'ailsa', name: 'Ailsa', title: 'Elder of Baile nan Cnò', x: -45.4, z: -38.6, yaw: 2.0, hearth: 'glenWest' },
  { id: 'coinneach', name: 'Coinneach', title: 'Herdsman of Baile na Feàrna', x: 43.0, z: -42.0, yaw: 2.2, hearth: 'glenEast' },
  { id: 'muirne', name: 'Muirne', title: "Harbour-Mistress of Aird a' Chuain", x: 106.0, z: -80.5, yaw: 1.4, hearth: 'aird' },
  { id: 'tormod', name: 'Tormod', title: 'Smith of the High Forges', x: 47.2, z: -200.6, yaw: 2.9, hearth: 'forge' },
  { id: 'brighde', name: 'Brìghde', title: 'Oath-Keeper of Tor-na-Falaich', x: 2.6, z: -247.4, yaw: 0.1, hearth: 'torCamp' },
  { id: 'osgar', name: 'Osgar', title: 'Ferryman of the Glens', x: 8.0, z: -22.6, yaw: 0.1, ferry: 'glens' },
];
const LANDING_LOCK = {
  aird: () => (S.act >= 3 ? null : 'The fog has not yet opened the Sound'),
  forge: () => (S.act >= 3 ? null : 'The fog has not yet opened the Sound'),
  tor: () => (S.act >= 4 ? null : 'The Cairn has not yet called'),
};

const UI = {};
function cacheUI() {
  for (const id of ['hud', 'place-placard', 'place-kicker', 'place-name', 'place-sub', 'compass', 'compass-ticks', 'compass-markers',
    'compass-needle', 'quest-kicker', 'quest-title', 'quest-desc', 'quest-progress', 'crosshair', 'hitmark', 'enemy-bar', 'enemy-name',
    'enemy-hp-fill', 'vitals', 'bar-health', 'bar-stamina', 'bar-wick', 'bar-warmth', 'val-health', 'val-stamina', 'val-wick', 'val-warmth',
    'status-line', 'item-herbs', 'item-tallow', 'chip-grain', 'chip-blooms', 'chip-ember', 'oath-count', 'prompt', 'prompt-main', 'prompt-sub',
    'hint', 'toasts', 'ward-ring', 'act-banner', 'act-num', 'act-name', 'act-tag', 'start-screen', 'start-btn', 'continue-btn', 'start-status',
    'dialog', 'dialog-name', 'dialog-title', 'dialog-text', 'dialog-choices', 'dialog-close', 'journal', 'journal-body', 'journal-close',
    'map-screen', 'map-canvas', 'map-info', 'map-close', 'pause-screen', 'resume-btn', 'pause-journal-btn', 'pause-map-btn', 'pause-save-btn',
    'pause-mute-btn', 'pause-view-btn', 'pause-title-btn', 'ritual', 'ritual-oaths', 'ritual-status', 'ritual-close', 'ending', 'ending-title',
    'ending-text', 'ending-stats', 'ending-continue', 'ending-title-btn', 'death-screen', 'death-btn', 'touch-ui', 'joystick', 'joystick-knob',
    'fade', 'gray-vignette', 'hurt-flash', 'seal-glow', 'world-labels', 'vignette']) UI[id] = $(id);
}

function airdDead() {
  let n = 0;
  for (const d of ENEMY_DEFS) if (d.tag === 'aird' && S.deadEnemies[d.id]) n++;
  return n;
}
function spokenOaths() { return OATH_DEFS.filter((o) => S.flags['oath' + o.id]).length; }
function keptOaths() { return OATH_DEFS.filter((o) => S.oaths[o.key]).length; }
function formatTime(sec) {
  const s = Math.floor(sec || 0), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return h > 0 ? `${h}h ${m}m` : `${m}m ${s % 60}s`;
}

// ---------- toasts, hints, banners ----------
function toast(title, text, cls = '') {
  if (!UI['toasts']) return;
  const el = document.createElement('div');
  el.className = 'toast ' + cls;
  el.innerHTML = `<b>${title}</b>${text}`;
  UI['toasts'].appendChild(el);
  while (UI['toasts'].children.length > 4) UI['toasts'].removeChild(UI['toasts'].firstChild);
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 750); }, 4600);
}
function showHint(html, key = null, dur = 8) {
  if (!html) return;
  if (key && S.hints[key]) return;
  if (key) S.hints[key] = true;
  UI['hint'].innerHTML = html;
  UI['hint'].classList.add('show');
  clearTimeout(G.hintTimer);
  G.hintTimer = setTimeout(() => UI['hint'].classList.remove('show'), dur * 1000);
}
function showActBanner(n, quick = false) {
  const a = ACTS[n] || ACTS[1];
  UI['act-num'].textContent = a.numeral;
  UI['act-name'].textContent = a.title;
  UI['act-tag'].textContent = a.tag;
  UI['act-banner'].classList.add('show');
  clearTimeout(G.bannerTimer);
  G.bannerTimer = setTimeout(() => UI['act-banner'].classList.remove('show'), quick ? 4200 : 5600);
}
function flashHurt() {
  UI['hurt-flash'].classList.add('show');
  setTimeout(() => UI['hurt-flash'].classList.remove('show'), 110);
}
function showHitmark(kill = false) {
  const el = UI['hitmark'];
  el.classList.remove('show', 'kill');
  void el.offsetWidth;
  el.classList.add('show');
  if (kill) el.classList.add('kill');
}

// ---------- save / load ----------
function saveGame(silent = false) {
  S.player = {
    x: P.x, z: P.z, yaw: P.yaw, pitch: P.pitch, third: P.third,
    health: P.health, wick: P.wick, warmth: P.warmth, gray: P.gray, lastLanding: S.lastLanding,
  };
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(S));
    if (!silent) { toast('Journey Saved', 'Your tale is kept in this browser.', 'gold'); audio.ui(); }
  } catch (e) { /* storage unavailable */ }
}
function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object') return false;
    S = deepMerge(newState(), data);
    return true;
  } catch (e) { return false; }
}
function hasSave() { try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; } }

// ---------- world synchronisation ----------
function syncWorld(instant = false) {
  world.setFlags(S.flags);
  for (const b of world.beacons) world.setBeacon(b.id, !!S.beacons[b.id]);
  world.setEnding(!!S.ending);
  if (!S.ending) world.setAct(S.act, instant);
  world.setGray(P.gray);
}
function applyStateToPlayer() {
  const sp = S.player || {};
  P.x = sp.x ?? 7.4; P.z = sp.z ?? -9.2; P.yaw = sp.yaw ?? 1.0; P.pitch = sp.pitch ?? -0.04; P.third = !!sp.third;
  P.health = clamp(sp.health ?? 100, 1, 100);
  P.wick = clamp(sp.wick ?? 100, 0, 100);
  P.warmth = clamp(sp.warmth ?? 100, 0, 100);
  P.stamina = 100;
  P.gray = clamp(sp.gray ?? 0.15, 0.02, 1);
  S.lastLanding = sp.lastLanding || S.lastLanding || 'glens';
  P.dead = false; P.attack = null; P.dodge = null; P.blocking = false; P.warding = false;
  P.staggerT = 0; P.attackCd = 0; P.dodgeCd = 0; P.hurtCd = 0; P.stepAcc = 0; P.walkT = 0; P.bob = 0;
  P.y = groundY(P.x, P.z, S.act);
  updateViewMode();
}

// ============================================================
//  Entities: enemies, NPCs, boats
// ============================================================
function spawnEnemies() {
  for (const d of ENEMY_DEFS) {
    if (S.deadEnemies[d.id]) continue;
    let model;
    if (d.kind === 'wolf') {
      model = buildWolf({ alpha: d.alpha, tint: d.tint });
    } else {
      const hollow = d.kind === 'hollow';
      model = buildHumanoid({
        hood: true,
        cloak: hollow ? 0x454d54 : (d.cloak || 0x4c4038),
        tunic: hollow ? 0x3b4248 : (d.tunic || 0x5d4a37),
        weapon: d.weapon || 'club',
        shield: !!d.shield,
        shieldColor: d.shieldColor || 0x5a5145,
        beard: hollow ? null : 0x4a3a2c,
        skin: hollow ? 0x93a0a6 : 0xb99372,
        eyes: hollow ? 0xa9def0 : null,
        scale: hollow ? 1.05 : 1.0,
      });
    }
    const group = model.group;
    const y = groundY(d.x, d.z, S.act);
    group.position.set(d.x, y, d.z);
    group.rotation.y = d.yaw || 0;
    world.scene.add(group);
    G.enemies.push({
      def: d, id: d.id, kind: d.kind, name: d.name, tag: d.tag, group, model, parts: model.parts,
      hp: d.hp, maxHp: d.hp, yaw: d.yaw || 0, homeX: d.x, homeZ: d.z, state: 'idle', aggro: false,
      cooldown: 0.6 + Math.random() * 1.2, attack: null, staggerT: 0, fleeT: 0,
      wanderT: 1 + Math.random() * 4, wx: d.x, wz: d.z, walkT: Math.random() * 6, dead: false, moving: false,
      headY: model.height ? model.height * 0.86 : 1.5, homeYaw: d.yaw || 0,
    });
  }
}

function spawnNPCs() {
  for (const d of NPC_DEFS) {
    const look = buildHumanoid(NPC_LOOKS[d.id] || {});
    const y = groundY(d.x, d.z, S.act);
    look.group.position.set(d.x, y, d.z);
    look.group.rotation.y = d.yaw || 0;
    world.scene.add(look.group);
    world.colliders.push({ type: 'circle', x: d.x, z: d.z, r: 0.52 });
    const npc = { ...d, ...look, baseY: y, phase: Math.random() * 10, baseYaw: d.yaw || 0 };
    G.npcs.push(npc);
    G.npcById[d.id] = npc;
  }
}

function spawnBoats() {
  for (const key of Object.keys(LANDINGS)) {
    const L = LANDINGS[key];
    const g = createBoatModel(world.M, key === 'tor' ? 0x3e474f : 0x4a3a2a);
    g.position.set(L.boat.x, 0.02, L.boat.z);
    g.rotation.y = L.boat.yaw;
    world.scene.add(g);
    G.boats.push({ key, group: g, baseY: 0.02, phase: Math.random() * 6.28, yaw: L.boat.yaw });
  }
}

// ---------- particles helpers ----------
function emberBurst(x, y, z, n = 28, power = 3.2) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU, r = Math.random();
    world.emberPool.spawn({
      x: x + (Math.random() - 0.5) * 0.7, y: y + Math.random() * 0.6, z: z + (Math.random() - 0.5) * 0.7,
      vx: Math.cos(a) * power * r, vy: 1.4 + Math.random() * power, vz: Math.sin(a) * power * r,
      life: 0.8 + Math.random() * 1.3, size0: 0.22, size1: 0.04, alpha: 1, drag: 0.6, grav: 0.28, sway: 0.6,
    });
  }
}
function smokeBurst(x, y, z, n = 10, sc = 1) {
  for (let i = 0; i < n; i++) {
    world.smokePool.spawn({
      x: x + (Math.random() - 0.5) * 0.6, y: y + Math.random() * 0.5, z: z + (Math.random() - 0.5) * 0.6,
      vx: (Math.random() - 0.5) * 0.7, vy: 0.7 + Math.random() * 0.8, vz: (Math.random() - 0.5) * 0.7,
      life: 2.6 + Math.random() * 2.4, size0: 0.6 * sc, size1: 3.4 * sc, alpha: 0.3, drag: 0.2, sway: 0.2,
    });
  }
}

// ============================================================
//  Dialogue
// ============================================================
function requestLock() {
  if (G.isTouch) return;
  try {
    const p = renderer.domElement.requestPointerLock?.();
    if (p && p.catch) p.catch(() => {});
  } catch (e) { /* ignore */ }
}
function exitLock() {
  if (document.pointerLockElement) { try { document.exitPointerLock?.(); } catch (e) { /* ignore */ } }
}
function showDialog(o) {
  G.dialogToken++;
  const tok = G.dialogToken;
  G.dialogChoices = o.choices || [];
  G.mode = 'dialog';
  exitLock();
  hideEl('prompt');
  P.blocking = false; G.blockHeld = false;
  UI['dialog-name'].textContent = o.name || '';
  UI['dialog-title'].textContent = o.title || '';
  UI['dialog-text'].innerHTML = o.html || '';
  const box = UI['dialog-choices'];
  box.innerHTML = '';
  G.dialogChoices.forEach((c, i) => {
    const b = document.createElement('button');
    b.className = 'dchoice' + (c.primary ? ' primary' : '');
    b.innerHTML = `<span class="num">${i + 1}</span><span class="dchoice-label">${c.label}${c.note ? ` <em style="opacity:.6;font-size:.85em">· ${c.note}</em>` : ''}</span>`;
    if (c.disabled) { b.disabled = true; b.style.opacity = '0.38'; b.style.cursor = 'default'; }
    b.onclick = () => {
      if (G.dialogToken !== tok) return;
      if (c.disabled) return;
      if (c.action) c.action();
      else closeDialog();
    };
    box.appendChild(b);
  });
  showEl('dialog');
}
function closeDialog(resume = true) {
  G.dialogToken++;
  hideEl('dialog');
  if (G.mode === 'dialog') {
    G.mode = 'playing';
    if (resume) requestLock();
  }
}
function pickDialogChoice(n) {
  const list = UI['dialog-choices'].children;
  if (n >= 0 && n < list.length && !list[n].disabled) list[n].click();
}

// ---------- NPC dialogue trees ----------
function dialogLore(n, topic) {
  const topics = {
    gray: `<p>“The Long Gray — <em>an tioma</em> in the old tongue — is no army. It is a quieting.”</p><p>“Where it settles, fires forget their heat, names slip off things, and folk sit down in the snow as though they had only stopped to rest. The Ever-Wick is the one flame it cannot smother. Carry it where the Gray is thickest.”</p>`,
    wick: `<p>“The Ever-Wick was kindled at the first hearth on the first morning of the world, or so my grandmother swore. It does not burn, nor freeze, nor hate. It only quiets.”</p><p>“It gives us light enough to find one another, and warmth enough to remember. Keep it fed by fire and tallow, and never let it gutter out.”</p>`,
    cairn: `<p>“Tor-na-Falaich is a door that grief left ajar. What was opened with grief is closed with three kept oaths — Bread, Salt and Iron.”</p><p>“Not with a blade. Never with a blade. Kindle the three beacons, keep the oaths, and speak them at the Cairn Mouth.”</p>`,
  };
  showDialog({
    name: n.name, title: n.title, html: topics[topic] || topics.gray,
    choices: [{ label: '“Thank you.”', primary: true, action: () => talkTo(n) }],
  });
}

function makeHearthNpcDialog(n) {
  const hid = n.hearth;
  const flag = COLD_FIRES[hid];
  const fname = FIRE_NAMES[hid] || 'hearth';
  const cold = flag && !S.flags[flag];
  if (cold) {
    const lines = {
      dunglas: `<p>“Dun-Glas has kept this fire burning for nine generations. Three nights ago it went out, and the Gray came down the street like a tide.”</p><p>“If you carry the Ever-Wick, Wick-Keeper, kindle it for us. We have no dry tinder left that will catch.”</p>`,
      glenWest: `<p>“Our hearth is cold, and the children hear the Gray whispering in the thatch. I have tried and tried, but my hands shake too much.”</p><p>“Raise your Ever-Wick to our fire, and we will remember how to be a village again.”</p>`,
      glenEast: `<p>“The cattle will not come down from the hill while our hearth is dark. Kindling it would mean more than you know, wanderer.”</p>`,
    };
    showDialog({
      name: n.name, title: n.title,
      html: lines[hid] || `<p>“Our hearth is cold. Raise the Ever-Wick to it, and we will not forget you.”</p>`,
      choices: [
        { label: 'Kindle the hearth', note: '15 Ever-Wick', primary: true, action: () => { if (kindleHearth(hid)) talkTo(n); else closeDialog(); } },
        { label: '“Tell me of the Long Gray.”', action: () => dialogLore(n, 'gray') },
        { label: '“I will come back.”', action: () => closeDialog() },
      ],
    });
    return true;
  }
  return false;
}

function talkTo(n) {
  audio.ui();
  switch (n.id) {
    case 'ealasaid': return talkEalasaid(n);
    case 'fearchar': case 'ailsa': case 'coinneach': return talkHearthKeeper(n);
    case 'muirne': return talkMuirne(n);
    case 'tormod': return talkTormod(n);
    case 'brighde': return talkBrighde(n);
    case 'osgar': return openTravel(n);
  }
}

function restOption(n) {
  return { label: 'Rest by the fire', action: () => { const f = world.fires.find((x) => x.id === n.hearth); restAtFire(f || { x: n.x, z: n.z }); closeDialog(); } };
}

function talkEalasaid(n) {
  if (!S.grain.accepted) {
    showDialog({
      name: n.name, title: n.title,
      html: `<p>“You have the look of someone the road has been tugging at. Good. I have need of steady feet.”</p><p>“Deserters out of the Marches came down on our harvest carts three nights past. They took the grain to the Old Watchtower and left us with winter at the door.”</p><p>“Bring it home, and you will have a place at this fire as long as the wick holds.”</p>`,
      choices: [
        { label: '“I will bring your harvest home.”', primary: true, action: () => {
          S.grain.accepted = true; audio.ui(); closeDialog();
          toast('The Stolen Harvest', "Search the Old Watchtower in the Marches for Ealasaid's grain.", 'gold');
          updateQuestUI(true);
          showHint('Follow the gold marker east to <b>The Marches</b>. <b>Left Mouse</b> strikes, <b>Right Mouse</b> guards, <b>Space</b> dodges.', 'hint_harvest', 10);
          saveGame(true);
        } },
        { label: '“What is the Long Gray?”', action: () => dialogLore(n, 'gray') },
        { label: '“What is the Ever-Wick?”', action: () => dialogLore(n, 'wick') },
        restOption(n),
        { label: '“I will come back.”', action: () => closeDialog() },
      ],
    });
    return;
  }
  if (S.grain.retrieved && !S.grain.returned) {
    showDialog({
      name: n.name, title: n.title,
      html: `<p>She rises before you have crossed the yard, eyes on the sacks over your shoulder.</p><p>“Every sack. Every one.” Her voice catches. “Set them by the fire, Wick-Keeper. Let the village see that the harvest came home.”</p>`,
      choices: [
        { label: '“Your harvest, Ealasaid. Every sack.”', primary: true, action: () => {
          S.grain.returned = true; S.repaired.bread = true; S.oaths.bread = true; S.items.grain = false;
          if ((S.items.herbs || 0) < 99) S.items.herbs = (S.items.herbs || 0) + 1;
          P.wick = Math.min(100, P.wick + 20); audio.quest(); closeDialog();
          toast('Bread Oath Kept', 'The grain is home. An oath ember settles in your keeping.', 'gold');
          showHint('Carry the Ever-Wick to the <b>Cairn of the Marches</b>, north-east of Dun-Glas, and kindle the first beacon.', 'hint_beacon1', 11);
          updateQuestUI(true); saveGame(true);
        } },
        { label: '“Tell me of the Ever-Wick.”', action: () => dialogLore(n, 'wick') },
      ],
    });
    return;
  }
  if (S.grain.accepted && !S.grain.retrieved) {
    showDialog({
      name: n.name, title: n.title,
      html: `<p>“The Old Watchtower stands in the Marches, east beyond the hills. They will have posted watches on the road.”</p><p>“Take the high way, keep your guard up, and come back to me. The children are counting sacks.”</p>`,
      choices: [
        { label: '“I will find it.”', primary: true, action: () => closeDialog() },
        { label: '“Remind me of the Ever-Wick.”', action: () => dialogLore(n, 'wick') },
        restOption(n),
        { label: '“I will come back.”', action: () => closeDialog() },
      ],
    });
    return;
  }
  // general / post-quest
  let html;
  if (S.sealed || S.ending) html = `<p>“Sit, sit. The Gray is gone from the windows and the morning came up quiet as a held breath.”</p><p>“You kept your oaths, Wick-Keeper. Now let the world be ordinary for a while. I have porridge.”</p>`;
  else if (S.act === 1) html = `<p>“The beacon on the Cairn of the Marches has not burned in my lifetime. If the Gray is gathering, it must be woken.”</p><p>“Follow the old stone road north-east out of the glens. Take the Ever-Wick to the beacon fire.”</p>`;
  else if (S.act === 2) html = `<p>“The lough has gone black and hard. Rath-Sìth waits in the middle of it, and the second beacon sleeps there.”</p><p>“Wrap up warm. Rest by hearths. The ice will carry you if you do not linger.”</p>`;
  else if (S.act === 3) html = `<p>“They say the Sound has swallowed its own name in fog. Aird a' Chuain and the High Forge are out there on the eastern isle.”</p><p>“Kindle the last beacon, Wick-Keeper, and then we may yet see spring.”</p>`;
  else html = `<p>“Tor-na-Falaich. The Cairn Mouth. You have carried that little flame farther than any of us dared.”</p><p>“Bread, Salt and Iron, remember. Not a sword among them. Go and speak what you have kept.”</p>`;
  showDialog({
    name: n.name, title: n.title, html,
    choices: [
      restOption(n),
      { label: '“Tell me of the Cairn.”', action: () => dialogLore(n, 'cairn') },
      { label: '“Tell me of the Long Gray.”', action: () => dialogLore(n, 'gray') },
      { label: '“I will return.”', action: () => closeDialog() },
    ],
  });
}

function talkHearthKeeper(n) {
  if (makeHearthNpcDialog(n)) return;
  let html;
  const extra = {
    fearchar: `<p>“Dun-Glas stands warm again, and the Gray has drawn back from the palisade. The cairn on the hill to the north-east is where the first beacon waits.”</p>`,
    ailsa: `<p>“The hearth is singing. You have given the glen back its evenings.”</p>`,
    coinneach: `<p>“The beasts came down the hill at dusk, as if they knew the fire was lit. Bless you, Wick-Keeper.”</p>`,
  }[n.id] || '';
  html = extra + (S.act >= 2 ? `<p>“The cold is deep now. Sit a while and take the warmth while you can.”</p>` : `<p>“If you mean to walk the Marches, keep a weather eye on the Gray to the east.”</p>`);
  showDialog({
    name: n.name, title: n.title, html,
    choices: [
      restOption(n),
      { label: '“Tell me of the Long Gray.”', action: () => dialogLore(n, 'gray') },
      { label: '“I should be going.”', action: () => closeDialog() },
    ],
  });
}

function talkMuirne(n) {
  const dead = airdDead();
  if (S.act < 3) {
    showDialog({
      name: n.name, title: n.title,
      html: `<p>“The Sound is closing in early this year. Ships have stopped coming, and the lough to the west has frozen black.”</p><p>“When the fog lifts enough to cross, Aird a' Chuain will need its harbour light burning again. The wolves have been bold already.”</p>`,
      choices: [
        restOption(n),
        { label: '“Tell me of the Cairn.”', action: () => dialogLore(n, 'cairn') },
        { label: '“I will return.”', action: () => closeDialog() },
      ],
    });
    return;
  }
  if (!S.oaths.salt) {
    if (dead < 3) {
      showDialog({
        name: n.name, title: n.title,
        html: `<p>“Shore wolves came down off the headland when the fog rose. They have driven the boatmen off the strand and killed two of our dogs.”</p><p>“Drive them off — all of them — and then kindle the harbour light at the pier-head. Our boats cannot find the channel without it.”</p>`,
        choices: [
          { label: '“I will clear the headland.”', primary: true, action: () => closeDialog() },
          restOption(n),
          { label: '“I will return.”', action: () => closeDialog() },
        ],
      });
    } else {
      showDialog({
        name: n.name, title: n.title,
        html: `<p>“The headland is quiet. I heard the last of them break and run.”</p><p>“Now the light, Wick-Keeper. The lamp-brazier stands at the pier-head. It takes a strong flame to catch in this fog.”</p>`,
        choices: [
          { label: '“I will light it.”', primary: true, action: () => closeDialog() },
          restOption(n),
          { label: '“I will return.”', action: () => closeDialog() },
        ],
      });
    }
    return;
  }
  const html = !S.flags.forgeLit
    ? `<p>“Look at that — the light carries clean across the Sound.”</p><p>“Tormod up at the High Forge will be glad of the company. The old smithy has not been lit since the fog came. Hike up the mountain path and see what he needs.”</p>`
    : `<p>“Smoke from the High Forge again! And the harbour light burning. The Sound feels like itself once more.”</p>`;
  showDialog({
    name: n.name, title: n.title, html,
    choices: [
      restOption(n),
      { label: '“Tell me of the Cairn.”', action: () => dialogLore(n, 'cairn') },
      { label: '“Fair winds, Muirne.”', action: () => closeDialog() },
    ],
  });
}

function talkTormod(n) {
  if (S.act < 3) {
    showDialog({
      name: n.name, title: n.title,
      html: `<p>“Forge is out. No coal, no blooms, no point. Come back when the fog takes the Sound and there is work worth doing.”</p>`,
      choices: [{ label: '“I will return.”', action: () => closeDialog() }],
    });
    return;
  }
  if (!S.flags.forgeLit) {
    if (S.items.blooms) {
      showDialog({
        name: n.name, title: n.title,
        html: `<p>He turns the dark iron bloom over in his great hands and, for the first time, smiles.</p><p>“Wreck iron. Bloomery iron. That will take a spark, right enough.”</p><p>“Feed it to my hearth and I will have the High Forge roaring before the fog can blink.”</p>`,
        choices: [
          { label: 'Relight the High Forge', primary: true, action: () => relightForge() },
          { label: '“Tell me of the Cairn.”', action: () => dialogLore(n, 'cairn') },
          { label: '“One moment.”', action: () => closeDialog() },
        ],
      });
    } else {
      showDialog({
        name: n.name, title: n.title,
        html: `<p>“A cold forge is a sorry thing. There are iron blooms in the cargo of the stranded longship, east of here on the strand. Bring me one and I will wake the old fire.”</p><p>“Mind the descent. The fog hides the drop.”</p>`,
        choices: [
          { label: '“I will fetch the blooms.”', primary: true, action: () => closeDialog() },
          { label: '“Tell me of the Cairn.”', action: () => dialogLore(n, 'cairn') },
          { label: '“I will return.”', action: () => closeDialog() },
        ],
      });
    }
    return;
  }
  showDialog({
    name: n.name, title: n.title,
    html: `<p>“Hear it? Singing like a bell.” He wipes his brow with the back of a soot-black hand. “The High Forge is awake.”</p><p>“The Cairn of the High Frost stands on the summit above the forge. Climb up and kindle the last beacon, Wick-Keeper. I will keep the fire hot for your return.”</p>`,
    choices: [
      restOption(n),
      { label: '“Tell me of the Cairn.”', action: () => dialogLore(n, 'cairn') },
      { label: '“I will climb.”', action: () => closeDialog() },
    ],
  });
}

function talkBrighde(n) {
  const kept = keptOaths();
  if (S.sealed || S.ending) {
    showDialog({
      name: n.name, title: n.title,
      html: `<p>“The cairn stones are quiet, and the wind off the Sound carries no voices.”</p><p>“You spoke what you kept, and the door closed gently. There is nothing more to fear tonight.”</p>`,
      choices: [restOption(n), { label: '“Rest well, Brìghde.”', action: () => closeDialog() }],
    });
    return;
  }
  if (S.act < 4) {
    showDialog({
      name: n.name, title: n.title,
      html: `<p>“You have the Wick about you. Then you know what lies at the top of this island.”</p><p>“The Cairn Mouth breathes cold, and the Hollowed walk its ring. No blade will close it. Kindle all three beacons first, then come back to me, and I will tell you of the oaths.”</p>`,
      choices: [restOption(n), { label: '“I will remember.”', action: () => closeDialog() }],
    });
    return;
  }
  const missing = OATH_DEFS.filter((o) => !S.oaths[o.key]).map((o) => o.name.replace('The Oath of ', ''));
  const html = `<p>“Three oaths close what grief left open: Bread, Salt and Iron. Each is a thing mended, not a thing slain.”</p>` +
    (missing.length ? `<p>“You have kept ${kept} of three. Still owed: <em>${missing.join(', ')}</em>. The Cairn will not answer until all three embers are in your keeping.”</p>`
      : `<p>“All three embers are yours — Bread, Salt and Iron. Go to the Cairn Mouth at the summit. Raise each ember before the mouth and speak what you have kept.”</p>`);
  showDialog({
    name: n.name, title: n.title, html,
    choices: [
      { label: '“I will go to the Cairn Mouth.”', primary: true, action: () => closeDialog() },
      restOption(n),
      { label: '“Tell me of the Long Gray.”', action: () => dialogLore(n, 'gray') },
      { label: '“I will return.”', action: () => closeDialog() },
    ],
  });
}

// ---------- travel by curragh ----------
function openTravel(npc = null) {
  const fromKey = npc ? npc.ferry : G.travelFrom;
  const L0 = LANDINGS[fromKey] || LANDINGS.glens;
  const choices = [];
  for (const key of Object.keys(LANDINGS)) {
    if (key === fromKey) continue;
    const L = LANDINGS[key];
    const lock = LANDING_LOCK[key] ? LANDING_LOCK[key]() : null;
    choices.push({
      label: `Cross to ${L.name}`, note: lock || L.sub, primary: !lock && choices.length === 0, disabled: !!lock,
      action: () => travelTo(key),
    });
  }
  choices.push({ label: npc ? '“Another time, Osgar.”' : 'Stay ashore', action: () => closeDialog() });
  showDialog({
    name: npc ? npc.name : 'Curragh Landing',
    title: npc ? npc.title : L0.name,
    html: `<p>${npc ? '“The tide is fair and the lough is quiet. Where shall I set you ashore?”' : `A hide-bound curragh waits at the landing below ${L0.name}. Its lantern sways against the mooring post.`}</p><p style="font-style:italic;color:#a99f8c;font-size:.85em">Crossing by curragh carries you safely past the deep water. The cairn at Tor-na-Falaich is only spoken of once the three beacons burn.</p>`,
    choices,
  });
}
function travelTo(key) {
  const L = LANDINGS[key];
  if (!L) return;
  closeDialog(false);
  G.travel = { t: 0, key, phase: 0 };
  G.mode = 'travel';
  P.blocking = false; P.warding = false; P.attack = null; P.dodge = null;
  exitLock();
  UI['fade'].classList.add('show');
  audio.travel();
  for (const e of G.enemies) { e.aggro = false; e.attack = null; }
  setTimeout(() => {
    if (!G.travel || G.travel.key !== key) return;
    P.x = L.x; P.z = L.z; P.yaw = L.yaw; P.pitch = -0.03;
    P.y = groundY(P.x, P.z, S.act);
    S.lastLanding = key; S.player.lastLanding = key;
    P.stepAcc = 0; G.locKey = '';
    scanLocation(true);
    for (const e of G.enemies) { e.aggro = false; e.attack = null; e.state = 'idle'; }
    toast('Curragh Crossing', `You come ashore at <b>${L.name}</b>.`, 'gold');
    saveGame(true);
    setTimeout(() => {
      if (!G.travel || G.travel.key !== key) return;
      UI['fade'].classList.remove('show');
      G.travel = null;
      G.mode = 'playing';
      requestLock();
      showHint(`You have reached <b>${L.name}</b>. The curragh will carry you onward whenever you return to a landing.`, 'hint_travel_' + key, 8);
    }, 520);
  }, 560);
}

// ============================================================
//  Progression, quests & world actions
// ============================================================
function currentQuest() {
  if (S.ending || S.sealed) {
    return { title: 'The Candle Holds', desc: 'The Long Gray recedes. Wander the quiet dawn of Aureliaen.', pips: [
      { label: 'Bread', done: true }, { label: 'Salt', done: true }, { label: 'Iron', done: true },
    ] };
  }
  if (S.act === 1) {
    if (!S.grain.accepted) return { title: 'A Cold Hearth', desc: "Speak with Ealasaid by the hearth-fire in the Sinking Glens.", pips: [{ label: 'Speak with Ealasaid', done: false }] };
    if (!S.grain.retrieved) return { title: 'The Stolen Harvest', desc: "Search the Old Watchtower in the Marches for Ealasaid's stolen grain.", pips: [{ label: 'Grain', done: false }, { label: 'Return', done: false }] };
    if (!S.grain.returned) return { title: 'The Stolen Harvest', desc: "Carry the harvest home to Ealasaid at the Sinking Glens.", pips: [{ label: 'Grain', done: true }, { label: 'Return', done: false }] };
    return { title: 'The First Light', desc: 'Kindle the Cairn of the Marches — the old beacon north-east of Dun-Glas.', pips: [{ label: 'Grain', done: true }, { label: 'Beacon', done: !!S.beacons[1] }] };
  }
  if (S.act === 2) {
    return { title: 'The Black Ice', desc: 'Cross the frozen lough to Rath-Sìth and kindle the Ancient Beacon.', pips: [
      { label: 'Rath-Sìth', done: !!S.beacons[2] }, { label: 'Hearths ' + hearthsWarm() + '/4', done: hearthsWarm() >= 4 },
    ] };
  }
  if (S.act === 3) {
    const dead = airdDead();
    const pips = [
      { label: 'Aird', done: !!S.oaths.salt }, { label: 'Forge', done: !!S.flags.forgeLit }, { label: 'Beacon', done: !!S.beacons[3] },
    ];
    if (!S.oaths.salt) {
      return { title: 'The Harbour Light', desc: dead < 3 ? `Drive the shore wolves from Aird a' Chuain's headland (${dead} / 3).` : "Kindle the harbour light at the pier-head of Aird a' Chuain.", pips };
    }
    if (!S.flags.forgeLit) {
      return { title: 'The High Forge', desc: S.items.blooms ? 'Carry the iron blooms to Tormod at the High Forge.' : 'Search the Stranded Longship on the eastern strand for iron blooms.', pips };
    }
    return { title: 'The High Frost', desc: 'Climb to the Cairn of the High Frost and kindle the third beacon.', pips };
  }
  return { title: 'The Cairn Mouth', desc: 'Approach Tor-na-Falaich and speak the three oaths at the Cairn Mouth.', pips: [
    { label: 'Bread', done: !!S.flags.oath1 }, { label: 'Salt', done: !!S.flags.oath2 }, { label: 'Iron', done: !!S.flags.oath3 },
  ] };
}
function hearthsWarm() { return ['dunglas', 'glenWest', 'glenEast', 'monastery'].filter((k) => S.repaired[k]).length; }

function questTarget() {
  if (S.ending || S.sealed) return null;
  if (S.act === 1) {
    if (!S.grain.accepted) return { x: -0.6, z: -13.0, name: 'Ealasaid' };
    if (!S.grain.retrieved) return { x: PLACES.watchtower.x, z: PLACES.watchtower.z, name: 'Old Watchtower' };
    if (!S.grain.returned) return { x: -0.6, z: -13.0, name: 'Ealasaid' };
    return { x: PLACES.beacon1.x, z: PLACES.beacon1.z, name: 'Cairn of the Marches' };
  }
  if (S.act === 2) return { x: PLACES.rath.x, z: PLACES.rath.z, name: 'Rath-Sìth' };
  if (S.act === 3) {
    if (!S.oaths.salt) {
      return airdDead() < 3 ? { x: 118, z: -88, name: 'Shore Wolves' } : { x: HARBOUR_LIGHT.x, z: HARBOUR_LIGHT.z, name: 'Harbour Light' };
    }
    if (!S.flags.forgeLit) {
      return (S.items.blooms || S.caches.wreck) ? { x: PLACES.forges.x, z: PLACES.forges.z, name: 'High Forge' } : { x: 76, z: -220, name: 'Stranded Longship' };
    }
    return { x: PLACES.beacon3.x, z: PLACES.beacon3.z, name: 'Cairn of the High Frost' };
  }
  return { x: CAIRN_MOUTH.x, z: CAIRN_MOUTH.z, name: 'Tor-na-Falaich' };
}

let lastQuestKey = '';
function updateQuestUI(force = false) {
  const q = currentQuest();
  const kick = `${ACTS[S.act].numeral} · ${ACTS[S.act].title}`;
  const key = kick + '|' + q.title + '|' + q.desc + '|' + q.pips.map((p) => p.label + p.done).join(',');
  if (!force && key === lastQuestKey) return;
  lastQuestKey = key;
  UI['quest-kicker'].textContent = kick.toUpperCase();
  UI['quest-title'].textContent = q.title;
  UI['quest-desc'].textContent = q.desc;
  UI['quest-progress'].innerHTML = q.pips.map((p) => `<span class="qpip${p.done ? ' done' : ''}">${p.label}</span>`).join('');
}

function advanceAct(n) {
  if (n <= S.act) return;
  S.act = n;
  world.setAct(n);
  audio.setAct(n, false);
  showActBanner(n);
  const hint = ACT_HINTS[n];
  if (hint) showHint(hint.text, hint.key, 12);
  if (n === 2) toast('Deep Winter', 'The lough is frozen black. Rest by lit hearths to hold your warmth.', 'gray');
  if (n === 3) { toast('The Sea of Fog', "Aird a' Chuain and the High Forge call from across the Sound.", 'gray'); saveGame(true); }
  if (n === 4) { toast('Tor-na-Falaich', 'The Cairn Mouth waits on the northern isle. Cross by curragh from any landing.', 'gray'); }
  updateQuestUI(true);
  saveGame(true);
}

function kindleHearth(id) {
  const f = world.fires.find((x) => x.id === id);
  const flag = COLD_FIRES[id];
  if (!f || !flag || S.flags[flag]) return false;
  if (P.wick < 20) {
    toast('The Wick Falters', 'You need at least 20 Ever-Wick to kindle a hearth.', 'gray');
    return false;
  }
  P.wick = Math.max(0, P.wick - 15);
  S.flags[flag] = true;
  S.repaired[id] = true;
  emberBurst(f.x, f.y + 0.25, f.z, 36, 4.2);
  smokeBurst(f.x, f.y + 0.4, f.z, 12, 1.2);
  audio.lit();
  toast('Hearth Rekindled', `${REPAIR_NAMES[id] || 'The hearth'} is warm again. The Long Gray draws back from the doorway.`, 'gold');
  updateQuestUI(true);
  saveGame(true);
  return true;
}

function kindleBeacon(id) {
  const b = world.beacons.find((x) => x.id === id);
  if (!b || S.beacons[id]) return;
  const req = BEACON_REQ[id]();
  if (req) { toast('The Beacon Sleeps', req, 'gray'); audio.ui(); return; }
  S.beacons[id] = true;
  world.setBeacon(id, true);
  emberBurst(b.x, b.y + 1.0, b.z, 64, 6.5);
  smokeBurst(b.x, b.y + 1.6, b.z, 22, 1.9);
  P.wick = Math.min(100, P.wick + 18);
  P.warmth = Math.min(100, P.warmth + 20);
  G.shake = Math.max(G.shake, 0.28);
  audio.lit(); audio.quest();
  toast('Beacon Kindled', `<b>${BEACON_DEFS[id].name}</b> burns again. The Long Gray recedes a little.`, 'gold');
  if (id === 1 && S.act < 2) advanceAct(2);
  else if (id === 2 && S.act < 3) advanceAct(3);
  else if (id === 3 && S.act < 4) advanceAct(4);
  else saveGame(true);
  updateQuestUI(true);
}

function relightForge() {
  if (S.flags.forgeLit) return;
  if (!S.items.blooms) {
    toast('No Blooms', 'Search the stranded longship on the eastern strand for iron blooms.', 'gray');
    return;
  }
  const fp = world.refs.forgePos || { x: PLACES.forges.x, y: 18, z: PLACES.forges.z };
  S.flags.forgeLit = true; S.repaired.iron = true; S.oaths.iron = true; S.items.blooms = false;
  emberBurst(fp.x, fp.y + 0.4, fp.z, 48, 4.6);
  smokeBurst(fp.x, fp.y + 1.8, fp.z, 18, 1.8);
  P.wick = Math.min(100, P.wick + 14);
  G.shake = Math.max(G.shake, 0.2);
  audio.lit(); audio.oath();
  toast('The High Forge Burns', 'Iron remembers its shape. An oath ember settles in your keeping.', 'gold');
  showHint('The third beacon waits atop the <b>Cairn of the High Frost</b>, just above the forge.', 'hint_beacon3', 10);
  updateQuestUI(true);
  saveGame(true);
}

function restAtFire(f) {
  P.health = 100; P.wick = 100; P.warmth = 100; P.stamina = 100;
  P.attack = null; P.dodge = null; P.blocking = false; P.warding = false; P.staggerT = 0;
  G.blockHeld = false;
  for (const e of G.enemies) { e.aggro = false; e.attack = null; e.state = 'idle'; }
  audio.pickup();
  toast('Rested', 'The fire steadies your hands. Vitality, warmth and Ever-Wick restored.', '');
  saveGame(true);
  updateQuestUI(true);
}

function eatHerb() {
  if (G.mode !== 'playing' || P.dead) return;
  if (!S.items.herbs || S.items.herbs <= 0) { toast('No Herbs', 'You have no healing herbs left. Search hearth-caches and ruins.', 'gray'); return; }
  if (P.health >= 99.5) { toast('Herbs', 'You are already whole. Keep them for harder roads.', 'gray'); return; }
  S.items.herbs--;
  P.health = Math.min(100, P.health + 42);
  P.warmth = Math.min(100, P.warmth + 8);
  audio.pickup();
  toast('Herbs Eaten', 'Warmth and strength return to your limbs.', '');
}
function makeCamp() {
  if (G.mode !== 'playing' || P.dead) return;
  if (S.items.tallow <= 0) { toast('No Tallow', 'You have no tallow left to feed the Ever-Wick. Rest at a hearth instead.', 'gray'); return; }
  S.items.tallow--;
  P.wick = 100;
  P.warmth = Math.min(100, P.warmth + 38);
  P.health = Math.min(100, P.health + 12);
  emberBurst(P.x, P.y + 0.9, P.z, 18, 1.8);
  audio.lit();
  toast('Camp Made', 'You feed tallow to the Ever-Wick. It burns bright and steady.', '');
  saveGame(true);
}

// ---------- ritual at the Cairn ----------
function openRitual() {
  if (S.sealed) return;
  G.mode = 'ritual';
  G.ritualToken++;
  G.ritualBusy = false;
  G.ritualTok = G.ritualToken;
  exitLock();
  hideEl('prompt');
  P.blocking = false; P.warding = false; G.blockHeld = false;
  UI['ritual-status'].textContent = '';
  renderRitual();
  showEl('ritual');
}
function closeRitual() {
  if (G.ritualBusy) return;
  G.ritualToken++;
  hideEl('ritual');
  if (G.mode === 'ritual') { G.mode = 'playing'; requestLock(); }
}
function renderRitual() {
  const box = UI['ritual-oaths'];
  box.innerHTML = '';
  let allSpoken = true;
  for (const o of OATH_DEFS) {
    const kept = !!S.oaths[o.key], spoken = !!S.flags['oath' + o.id];
    if (!spoken) allSpoken = false;
    const card = document.createElement('div');
    card.className = 'oath-card' + (kept ? '' : ' missing') + (spoken ? ' speaking' : '');
    card.innerHTML = `<div class="oath-glyph">${o.glyph}</div><div class="oath-name">${o.name}</div>` +
      `<div class="oath-line">${o.line}</div>` +
      `<div class="oath-status">${spoken ? 'Oath spoken' : kept ? 'Ember kept' : 'Ember not yet earned'}</div>`;
    const btn = document.createElement('button');
    btn.className = 'btn' + (kept && !spoken ? ' btn-primary' : '');
    btn.textContent = spoken ? 'Spoken' : kept ? 'Speak the Oath' : 'Ember Missing';
    btn.disabled = !kept || spoken || !!G.ritualBusy;
    btn.onclick = () => speakOath(o);
    card.appendChild(btn);
    box.appendChild(card);
  }
  UI['ritual-close'].style.display = allSpoken ? 'none' : '';
}
function speakOath(o) {
  if (G.ritualBusy) return;
  const tok = G.ritualTok;
  G.ritualBusy = true;
  renderRitual();
  UI['ritual-status'].textContent = `You raise the ember of ${o.name.replace('The Oath of ', '')}…`;
  audio.oath();
  setTimeout(() => {
    if (G.ritualToken !== tok || G.mode !== 'ritual') return;
    S.flags['oath' + o.id] = true;
    world.setFlags(S.flags);
    const op = world.refs.oathPositions[o.id];
    if (op) { emberBurst(op.brazierX, op.brazierY + 0.4, op.brazierZ, 34, 3.2); smokeBurst(op.brazierX, op.brazierY + 0.6, op.brazierZ, 8, 1.1); }
    G.ritualBusy = false;
    renderRitual();
    updateQuestUI(true);
    saveGame(true);
    const all = OATH_DEFS.every((x) => S.flags['oath' + x.id]);
    if (all) {
      UI['ritual-status'].textContent = 'The three oaths are spoken. The Cairn listens.';
      setTimeout(() => {
        if (G.ritualToken !== tok || G.mode !== 'ritual') return;
        hideEl('ritual');
        beginEndingSequence();
      }, 1900);
    } else {
      UI['ritual-status'].textContent = `${o.name} is spoken. The cairn stone warms beneath your hand.`;
    }
  }, 1150);
}
function beginEndingSequence() {
  G.mode = 'cinematic';
  G.sealToken = (G.sealToken || 0) + 1;
  const tok = G.sealToken;
  P.blocking = false; P.warding = false; G.blockHeld = false;
  S.ending = true; S.sealed = true; S.stats.sealed = true;
  world.setEnding(true); world.setFlags(S.flags);
  for (const e of G.enemies) { e.aggro = false; e.attack = null; }
  audio.seal(); audio.setAct(4, true);
  G.shake = 0.45;
  UI['seal-glow'].classList.add('show');
  UI['fade'].classList.add('show');
  setTimeout(() => {
    if (G.sealToken !== tok) return;
    UI['gray-vignette'].style.opacity = '0';
    showEnding();
    UI['fade'].classList.remove('show');
    UI['seal-glow'].classList.remove('show');
  }, 3200);
}
function showEnding() {
  G.mode = 'ending';
  exitLock();
  hideEl('prompt');
  UI['ending-title'].textContent = 'The Candle Holds';
  UI['ending-text'].innerHTML =
    `<p>The three oaths are spoken, and Tor-na-Falaich closes the way a wound closes — not undone, only healed over.</p>` +
    `<p>The Long Gray loosens its hold on Aureliaen. On the lough the black ice begins to sing and thin. In the glens the hearth-smoke rises straight and quiet, and somebody, somewhere, is setting bread on a table.</p>` +
    `<p>You are still here. The Ever-Wick burns steady in your hand, and the morning comes up gentle over the Sound.</p>`;
  UI['ending-stats'].innerHTML =
    `<div><b>${OATH_DEFS.filter((o) => S.flags['oath' + o.id]).length} / 3</b><span>Oaths Spoken</span></div>` +
    `<div><b>${[1, 2, 3].filter((i) => S.beacons[i]).length} / 3</b><span>Beacons Lit</span></div>` +
    `<div><b>${S.stats.kills || 0}</b><span>Foes Laid Low</span></div>` +
    `<div><b>${S.stats.deaths || 0}</b><span>Times Rekindled</span></div>` +
    `<div><b>${formatTime(S.stats.playtime || 0)}</b><span>On the Road</span></div>`;
  showEl('ending');
  saveGame(true);
}

// ---------- death ----------
function die() {
  if (P.dead) return;
  P.dead = true; P.health = 0;
  G.mode = 'death';
  exitLock();
  hideEl('prompt');
  P.blocking = false; P.warding = false; G.blockHeld = false;
  S.stats.deaths = (S.stats.deaths || 0) + 1;
  audio.death();
  showEl('death-screen');
}
function rekindle() {
  hideEl('death-screen');
  P.dead = false; P.health = 100; P.warmth = 100; P.wick = Math.max(P.wick, 75); P.stamina = 100;
  P.x = 1.4; P.z = -12.4; P.yaw = 0.25; P.pitch = -0.04; P.y = groundY(P.x, P.z, S.act);
  P.attack = null; P.dodge = null; P.staggerT = 0; P.gray = clamp(P.gray - 0.16, 0.05, 1);
  for (const e of G.enemies) { e.aggro = false; e.attack = null; e.state = 'idle'; }
  G.locKey = ''; scanLocation(true);
  G.mode = 'playing';
  toast('Rekindled', "You wake by Ealasaid's hearth. The Ever-Wick still remembers you.", 'gold');
  saveGame(true);
  requestLock();
}

// ============================================================
//  Interaction scanning
// ============================================================
function fireIsLit(f) { return !f.dependsOn || !!S.flags[f.dependsOn]; }

function updateInteract() {
  const list = [];
  const add = (x, z, r, prio, get) => list.push({ x, z, r, prio, get });

  // NPCs
  for (const n of G.npcs) {
    add(n.x, n.z, 3.1, 2, () => ({ main: `Speak with ${n.name}`, sub: n.title, run: () => talkTo(n) }));
  }
  // Beacons
  for (const b of world.beacons) {
    if (S.beacons[b.id]) continue;
    const bd = BEACON_DEFS[b.id];
    add(b.x, b.z, 4.8, 3, () => {
      const req = BEACON_REQ[b.id]();
      return {
        main: `Kindle the ${bd.name}`,
        sub: req || 'Raise the Ever-Wick to wake the ancient fire',
        run: () => { if (req) { toast('The Beacon Sleeps', req, 'gray'); audio.ui(); } else kindleBeacon(b.id); },
      };
    });
  }
  // Waystones
  for (const id of [1, 2]) {
    const wp = world.refs.waystonePoints[id];
    if (!wp || S.waystones[id]) continue;
    add(wp.x, wp.z, 4.4, 2, () => ({
      main: 'Attune the Waystone',
      sub: 'Touch the rune-cut stone and remember this place',
      run: () => {
        S.waystones[id] = true;
        audio.attune();
        P.wick = Math.min(100, P.wick + 12);
        emberBurst(wp.x, groundY(wp.x, wp.z, S.act) + 2.2, wp.z, 26, 2.2);
        toast('Waystone Attuned', id === 1 ? 'Waystone of the Marches is marked on your chart.' : 'Waystone of the Sound is marked on your chart.', 'gold');
        updateQuestUI(true); saveGame(true);
      },
    }));
  }
  // Hearths (cold: kindle; lit: rest)
  for (const f of world.fires) {
    const flag = COLD_FIRES[f.id];
    if (flag && !S.flags[flag]) {
      const fname = FIRE_NAMES[f.id] || 'village';
      add(f.x, f.z, 3.6, 1, () => ({
        main: `Kindle the ${fname} hearth`,
        sub: P.wick >= 20 ? 'Raise the Ever-Wick — costs a little flame (15 Wick)' : 'The Ever-Wick is too faint — rest by a burning fire first',
        run: () => kindleHearth(f.id),
      }));
    } else if (fireIsLit(f)) {
      add(f.x, f.z, 3.0, 0, () => ({
        main: 'Rest by the fire',
        sub: `${FIRE_NAMES[f.id] || 'Hearth'} — restore vitality, warmth and Ever-Wick`,
        run: () => restAtFire(f),
      }));
    }
  }
  // Grain cache at the watchtower
  if (!S.grain.retrieved && world.refs.grainCachePos) {
    const gp = world.refs.grainCachePos;
    add(gp.x, gp.z, 4.4, 2, () => {
      if (!S.grain.accepted) return { main: "Ealasaid's stolen grain", sub: 'Speak with Ealasaid at the Sinking Glens first', run: () => { toast('Stolen Grain', 'Ealasaid should know what was taken from the village.', 'gray'); audio.ui(); } };
      return {
        main: "Recover Ealasaid's grain",
        sub: 'Sacks of the village harvest lie heaped in the ruin',
        run: () => {
          S.grain.retrieved = true; S.items.grain = true;
          P.wick = Math.min(100, P.wick + 10);
          audio.pickup();
          toast('Grain Recovered', 'Carry the harvest home to Ealasaid at the Sinking Glens.', 'gold');
          showHint('The grain is yours. Follow the gold marker back west to <b>Ealasaid\'s hearth</b> in the Sinking Glens.', 'hint_grain_return', 10);
          updateQuestUI(true); saveGame(true);
        },
      };
    });
  }
  // Wolf-den cache
  if (!S.caches.glen && world.refs.glenCachePos) {
    const cp = world.refs.glenCachePos;
    add(cp.x, cp.z, 3.6, 1, () => ({
      main: 'Search the cellar cache',
      sub: 'A bundle of herbs and a pot of tallow left by some earlier traveller',
      run: () => {
        S.caches.glen = true;
        S.items.herbs = Math.min(9, (S.items.herbs || 0) + 2);
        S.items.tallow = Math.min(9, (S.items.tallow || 0) + 1);
        audio.pickup();
        toast('Cache Found', 'Two bundles of healing herbs and one pot of tallow.', 'gold');
        saveGame(true);
      },
    }));
  }
  // Wreck cache
  if (!S.caches.wreck && world.refs.wreckCachePos) {
    const cp = world.refs.wreckCachePos;
    add(cp.x, cp.z, 3.8, 2, () => ({
      main: 'Search the stranded longship',
      sub: 'Spilled cargo lies among the ribs of the wreck',
      run: () => {
        S.caches.wreck = true;
        S.items.blooms = true;
        S.items.tallow = Math.min(9, (S.items.tallow || 0) + 1);
        audio.pickup();
        toast('Iron Blooms Found', 'Blooms from the longship cargo, and a pot of tallow. Tormod can relight the forge with these.', 'gold');
        updateQuestUI(true); saveGame(true);
      },
    }));
  }
  // The High Forge
  if (!S.flags.forgeLit && world.refs.forgePos) {
    const fp = world.refs.forgePos;
    add(fp.x, fp.z, 4.2, 2, () => {
      if (S.act < 3) return { main: 'The cold High Forge', sub: 'The mountain smithy sleeps until the Sea of Fog rises', run: () => { toast('The High Forge', 'Its bellows wait for the Sea of Fog.', 'gray'); audio.ui(); } };
      if (!S.items.blooms) return { main: 'Relight the High Forge', sub: 'You need iron blooms from the Stranded Longship', run: () => { toast('No Blooms', 'Search the wrecked longship on the eastern strand for iron blooms.', 'gray'); audio.ui(); } };
      return { main: 'Relight the High Forge', sub: 'Feed the blooms to the old hearth', run: () => relightForge() };
    });
  }
  // Harbour light
  if (!S.oaths.salt) {
    add(HARBOUR_LIGHT.x, HARBOUR_LIGHT.z, 4.4, 1, () => {
      const dead = airdDead();
      if (S.act < 3) return { main: 'The harbour light-post', sub: 'Unlit. Muirne keeps the lamp-oil by her door.', run: () => { toast('Harbour Light', "Aird a' Chuain still sleeps in autumn's hush.", 'gray'); audio.ui(); } };
      if (dead < 3) return { main: 'Kindle the Harbour Light', sub: `Shore wolves prowl the headland (${dead} / 3 driven off)`, run: () => { toast('Shore Wolves', 'Drive the shore wolves from the headland before lighting the harbour.', 'gray'); audio.ui(); } };
      return {
        main: 'Kindle the Harbour Light',
        sub: 'The headland is clear — set the lamp burning for the boats',
        run: () => {
          S.oaths.salt = true; S.repaired.salt = true;
          P.wick = Math.min(100, P.wick + 10);
          emberBurst(HARBOUR_LIGHT.x, 2.9, HARBOUR_LIGHT.z, 40, 4.2);
          smokeBurst(HARBOUR_LIGHT.x, 3.3, HARBOUR_LIGHT.z, 14, 1.4);
          audio.oath();
          toast('Salt Oath Kept', "Aird a' Chuain's boats will find their way home. An oath ember settles in your keeping.", 'gold');
          updateQuestUI(true); saveGame(true);
        },
      };
    });
  }
  // The Cairn Mouth
  add(CAIRN_MOUTH.x, CAIRN_MOUTH.z, 4.8, 3, () => {
    if (S.sealed) return { main: 'The Sealed Cairn', sub: 'The three oaths hold. The Long Gray sleeps.', run: () => { toast('The Cairn', 'It is closed, and the morning is quiet.', 'gold'); audio.ui(); } };
    if (S.act < 4) return { main: 'The Cairn Mouth', sub: 'A cold breath leaks from the stones. Not yet — the beacons must wake first.', run: () => { toast('Tor-na-Falaich', 'Kindle the three beacons before you approach the Cairn Mouth.', 'gray'); audio.ui(); } };
    const kept = keptOaths(), spoken = spokenOaths();
    return { main: 'Approach the Cairn Mouth', sub: `Speak the three oaths (${spoken} / 3 spoken · ${kept} / 3 embers kept)`, run: () => openRitual() };
  });
  // Curragh landings
  for (const key of Object.keys(LANDINGS)) {
    const L = LANDINGS[key];
    add(L.x, L.z, 3.8, 0, () => ({ main: 'Take the curragh', sub: `Cross the water from ${L.name}`, run: () => { G.travelFrom = key; openTravel(); } }));
  }

  let best = null, bestScore = Infinity;
  for (const it of list) {
    const dx = it.x - P.x, dz = it.z - P.z;
    const d2 = dx * dx + dz * dz;
    if (d2 > it.r * it.r) continue;
    const score = d2 - it.prio * 0.9;
    if (score < bestScore) { bestScore = score; best = it; }
  }
  let info = null;
  if (best) { try { info = best.get(); } catch (e) { info = null; } }
  G.currentInteract = info;
  const key = info ? info.main + '|' + (info.sub || '') : '';
  if (key !== G.promptKey) {
    G.promptKey = key;
    if (info) {
      UI['prompt-main'].textContent = info.main;
      UI['prompt-sub'].textContent = info.sub || '';
      showEl('prompt');
    } else hideEl('prompt');
  }
}
function doInteract() {
  if (G.mode !== 'playing' || P.dead) return;
  const cur = G.currentInteract;
  if (cur && cur.run) cur.run();
}

// ============================================================
//  Combat
// ============================================================
function spawnDmgNum(x, y, z, text, cls = '') {
  if (!UI['world-labels']) return;
  _v1.set(x, y, z).project(camera);
  if (_v1.z > 1 || _v1.z < -1) return;
  const sx = (_v1.x * 0.5 + 0.5) * innerWidth, sy = (-_v1.y * 0.5 + 0.5) * innerHeight;
  const el = document.createElement('div');
  el.className = 'dmg-num ' + cls;
  el.textContent = text;
  el.style.left = sx + 'px'; el.style.top = sy + 'px';
  UI['world-labels'].appendChild(el);
  setTimeout(() => el.remove(), 900);
}

function alertNearby(e) {
  for (const o of G.enemies) {
    if (o.dead || o === e || o.aggro) continue;
    if (o.tag !== e.tag && o.kind !== e.kind) continue;
    if (dist2(o.group.position.x, o.group.position.z, e.group.position.x, e.group.position.z) < 100) o.aggro = true;
  }
}

function damageEnemy(e, dmg, crit, nx, nz) {
  if (e.dead) return;
  e.hp -= dmg;
  e.aggro = true;
  e.lastHitT = G.time;
  e.staggerT = Math.max(e.staggerT, crit ? 0.5 : 0.28);
  e.attack = null;
  G.focusEnemy = e; G.focusEnemyT = 3.0;
  e.group.position.x += nx * 0.32; e.group.position.z += nz * 0.32;
  const gx = e.group.position.x, gz = e.group.position.z, gy = e.group.position.y + e.headY + 0.25;
  spawnDmgNum(gx, gy, gz, String(dmg), crit ? 'crit' : '');
  alertNearby(e);
  if (e.hp <= 0) killEnemy(e, nx, nz);
}

function killEnemy(e, nx = 0, nz = 0) {
  if (e.dead) return;
  e.dead = true;
  e.hp = 0;
  S.deadEnemies[e.id] = true;
  S.stats.kills = (S.stats.kills || 0) + 1;
  const pos = e.group.position;
  emberBurst(pos.x, pos.y + e.headY * 0.6, pos.z, e.kind === 'hollow' ? 26 : 10, e.kind === 'hollow' ? 2.6 : 1.5);
  world.scene.remove(e.group);
  if (e.tag === 'aird') {
    S.airdWolvesKilled = airdDead();
    if (S.airdWolvesKilled >= 3) {
      toast('The Headland is Clear', "The shore wolves are driven off. Kindle the harbour light at the pier-head of Aird a' Chuain.", 'gold');
      showHint("The headland is clear. Kindle the <b>harbour light</b> at the pier-head to bring Aird a' Chuain's boats home.", 'hint_aird_clear', 9);
    }
    updateQuestUI(true);
  }
  if (e.tag === 'den' && ENEMY_DEFS.filter((d) => d.tag === 'den').every((d) => S.deadEnemies[d.id])) {
    toast('The Cellar Falls Silent', 'The wolf pack of the Sunken Cellar is scattered. Search the cache among the sacks.', '');
  }
  if (e.tag === 'watchtower' && ENEMY_DEFS.filter((d) => d.tag === 'watchtower').every((d) => S.deadEnemies[d.id])) {
    toast('The Watchtower is Yours', 'The deserters are beaten. Recover the grain from the ruin.', '');
  }
  // a small chance of herbs from the fallen
  if (Math.random() < 0.28 && e.kind !== 'hollow' && (S.items.herbs || 0) < 9) {
    S.items.herbs++;
    toast('Herbs Gathered', 'You find a bundle of healing herbs on the road.', '');
  }
  if (G.focusEnemy === e) { G.focusEnemy = null; G.focusEnemyT = 0; }
  saveGame(true);
}

function startAttack() {
  if (G.mode !== 'playing' || P.dead) return;
  if (P.attack || P.attackCd > 0 || P.dodge || P.blocking || P.warding || P.stamina < 9) return;
  P.combo = (G.time - P.lastAttackEnd < 0.95) ? (P.combo + 1) % 3 : 0;
  P.attack = { t: 0, dur: 0.54, hitAt: 0.19, hit: false, combo: P.combo };
  P.attackCd = 0.14;
  P.stamina = Math.max(0, P.stamina - 10);
  P.staminaDelay = 0.7;
  P.blocking = false;
  audio.swing(P.combo);
}
function startDodge() {
  if (G.mode !== 'playing' || P.dead || P.dodgeCd > 0 || P.stamina < 22 || P.dodge) return;
  let dx = -Math.sin(P.yaw), dz = -Math.cos(P.yaw);
  const ix = (G.keys.has('KeyD') ? 1 : 0) - (G.keys.has('KeyA') ? 1 : 0) + G.touch.x;
  const iz = (G.keys.has('KeyW') ? 1 : 0) - (G.keys.has('KeyS') ? 1 : 0) + G.touch.y;
  if (Math.abs(ix) > 0.12 || Math.abs(iz) > 0.12) {
    const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), rx = Math.cos(P.yaw), rz = -Math.sin(P.yaw);
    dx = fx * iz + rx * ix; dz = fz * iz + rz * ix;
    const m = Math.hypot(dx, dz) || 1; dx /= m; dz /= m;
  }
  P.dodge = { t: 0, dur: 0.38, dx, dz };
  P.stamina = Math.max(0, P.stamina - 22);
  P.staminaDelay = 0.9;
  P.dodgeCd = 0.72;
  P.attack = null;
  P.warding = false;
  P.blocking = false;
  audio.dodge();
}

function performAttackHit() {
  const reach = 2.7 + P.combo * 0.12;
  const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw);
  let hits = 0, anyCrit = false, killed = false;
  for (const e of G.enemies) {
    if (e.dead) continue;
    const dx = e.group.position.x - P.x, dz = e.group.position.z - P.z;
    const d = Math.hypot(dx, dz) || 1;
    const reachBonus = e.kind === 'wolf' ? 0.2 : 0.35;
    if (d > reach + reachBonus) continue;
    if ((dx * fx + dz * fz) / d < 0.32) continue;
    const crit = Math.random() < 0.2;
    let dmg = 23 + P.combo * 5 + Math.random() * 6;
    if (crit) dmg *= 1.65;
    if (P.warding) dmg *= 1.2;
    damageEnemy(e, Math.round(dmg), crit, dx / d, dz / d);
    hits++; anyCrit = anyCrit || crit;
    if (e.dead) killed = true;
  }
  if (hits > 0) {
    G.shake = Math.max(G.shake, 0.12);
    showHitmark(killed);
    audio.hit(anyCrit);
  }
}

function damagePlayer(amount, srcX, srcZ) {
  if (P.dead || S.ending || S.sealed) return;
  if (P.dodge && P.dodge.t < 0.30) return;
  const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw);
  const dx = srcX - P.x, dz = srcZ - P.z;
  const d = Math.hypot(dx, dz) || 1;
  const facing = (dx * fx + dz * fz) / d;
  if (P.blocking && P.stamina > 1 && facing > 0.1) {
    const cost = amount * 1.15;
    audio.block();
    spawnDmgNum(P.x, P.y + 2.0, P.z, 'Guarded', '');
    if (P.stamina >= cost) {
      P.stamina -= cost; P.staminaDelay = 1.0;
      G.shake = Math.max(G.shake, 0.07);
      return;
    }
    P.stamina = 0; P.staminaDelay = 1.2;
    amount *= 0.4;
    toast('Guard Broken', 'Your breath gives out — the blow lands.', '');
  }
  P.health -= amount;
  P.hurtCd = 0.35;
  P.gray = clamp(P.gray + 0.015, 0, 1);
  flashHurt();
  audio.hurt();
  G.shake = Math.max(G.shake, 0.22);
  // knock the player back a little
  const kb = 0.28;
  const pos = { x: P.x - (dx / d) * kb, z: P.z - (dz / d) * kb };
  if (groundY(pos.x, pos.z, S.act) >= 0.05) { P.x = pos.x; P.z = pos.z; }
  spawnDmgNum(P.x, P.y + 2.0, P.z, '-' + Math.round(amount), 'hurt');
  if (P.health <= 0) { P.health = 0; die(); }
}

// ============================================================
//  Enemy AI & animation
// ============================================================
function updateEnemies(dt) {
  for (const e of G.enemies) {
    if (e.dead) continue;
    const g = e.group, def = e.def;
    const px = P.x, pz = P.z;
    const dx = px - g.position.x, dz = pz - g.position.z;
    const dist = Math.hypot(dx, dz) || 0.001;
    const warding = P.warding && P.wick > 0 && !P.dead;
    let moving = false;

    if (e.staggerT > 0) {
      e.staggerT -= dt;
      e.attack = null;
    }
    if (e.cooldown > 0) e.cooldown -= dt;

    // the Ever-Wick raised against the Gray
    if (warding && dist < 7.8 && !S.ending) {
      if (e.kind === 'hollow') {
        e.hp -= 10 * dt;
        e.staggerT = Math.max(e.staggerT, 0.2);
        const push = 2.6 * dt;
        g.position.x -= (dx / dist) * push; g.position.z -= (dz / dist) * push;
        if (Math.random() < dt * 3) emberBurst(g.position.x, g.position.y + 1.0, g.position.z, 1, 1.0);
        if (e.hp <= 0) { killEnemy(e, -dx / dist, -dz / dist); spawnDmgNum(px, P.y + 2.0, pz, 'Warded', ''); continue; }
      } else if (e.kind === 'wolf') {
        e.aggro = false; e.fleeT = 3.2;
        const push = 3.4 * dt;
        g.position.x -= (dx / dist) * push; g.position.z -= (dz / dist) * push;
      }
    }
    if (e.fleeT > 0) e.fleeT -= dt;

    if (S.ending || S.sealed) { e.aggro = false; e.attack = null; }

    if (e.fleeT > 0 && e.kind === 'wolf') {
      e.yaw = Math.atan2(-dx, -dz);
      const sp = def.speed * 1.05;
      g.position.x += Math.sin(e.yaw) * sp * dt;
      g.position.z += Math.cos(e.yaw) * sp * dt;
      moving = true;
      e.aggro = false;
    } else if (!e.aggro) {
      // idle / wander around home
      if (e.fleeT <= 0 && !P.dead && G.mode === 'playing' && dist < def.aggro && e.staggerT <= 0) {
        e.aggro = true;
        if (e.kind === 'wolf' && Math.random() < 0.35) audio.wolf(false);
      }
      e.wanderT -= dt;
      if (e.wanderT <= 0) {
        e.wanderT = 3 + Math.random() * 5;
        const a = Math.random() * TAU, r = 2 + Math.random() * 4.5;
        e.wx = e.homeX + Math.cos(a) * r; e.wz = e.homeZ + Math.sin(a) * r;
      }
      const wdx = e.wx - g.position.x, wdz = e.wz - g.position.z;
      const wd = Math.hypot(wdx, wdz);
      if (wd > 0.5 && e.staggerT <= 0) {
        const ty = Math.atan2(wdx, wdz);
        e.yaw = angLerp(e.yaw, ty, 1 - Math.exp(-dt * 3));
        const sp = def.speed * 0.28;
        g.position.x += Math.sin(e.yaw) * sp * dt;
        g.position.z += Math.cos(e.yaw) * sp * dt;
        moving = true;
      }
    } else if (e.staggerT <= 0) {
      const ty = Math.atan2(dx, dz);
      e.yaw = angLerp(e.yaw, ty, 1 - Math.exp(-dt * 7));
      const reach = def.reach;
      if (e.attack) {
        e.attack.t += dt;
        if (!e.attack.done && e.attack.t >= e.attack.dur * 0.58) {
          e.attack.done = true;
          const fdot = (dx * Math.sin(e.yaw) + dz * Math.cos(e.yaw)) / dist;
          if (dist < reach + 1.05 && fdot > 0.25 && e.staggerT <= 0) damagePlayer(def.dmg, g.position.x, g.position.z);
          if (e.kind === 'wolf') audio.wolf(false);
        }
        if (e.attack.t >= e.attack.dur) {
          e.attack = null;
          e.cooldown = (e.kind === 'wolf' ? 0.85 : 1.15) + Math.random() * 0.6;
        }
      } else if (dist > reach * 0.86) {
        let sp = def.speed;
        if (warding && dist < 6.5) sp *= 0.35;
        if (e.kind === 'hollow' && S.act < 4) sp *= 0.9;
        g.position.x += (dx / dist) * sp * dt;
        g.position.z += (dz / dist) * sp * dt;
        moving = true;
      } else if (e.cooldown <= 0) {
        const windup = e.kind === 'wolf' ? 0.62 : e.kind === 'hollow' ? 0.95 : 0.78;
        e.attack = { t: 0, dur: windup, done: false };
      }
    }

    // stay out of deep water & inside the world; resolve world colliders
    const tmp = _posTmp; tmp.x = g.position.x; tmp.z = g.position.z;
    world.resolveCollisions(tmp, 0.44);
    if (groundY(tmp.x, tmp.z, S.act) < 0.06) {
      // refuse to step into open water: stay put
      tmp.x = g.position.x; tmp.z = g.position.z;
      if (e.aggro && e.fleeT <= 0) { e.wanderT = 0.2; e.wx = e.homeX; e.wz = e.homeZ; }
    }
    g.position.x = tmp.x; g.position.z = tmp.z;
    const gy = groundY(g.position.x, g.position.z, S.act);
    g.position.y += (gy - g.position.y) * (1 - Math.exp(-dt * 12));
    g.rotation.y = e.yaw;

    // animation
    e.walkT += dt * (moving ? (e.kind === 'wolf' ? 11 : 7.5) * clamp(def.speed / 3.2, 0.7, 1.5) : 1.4);
    animateEnemy(e, moving, dt);
  }
}

function animateEnemy(e, moving, dt) {
  const p = e.parts;
  const t = e.walkT;
  const amp = moving ? 1 : 0.12;
  if (e.kind === 'wolf') {
    if (p.legs) {
      for (let i = 0; i < p.legs.length; i++) p.legs[i].rotation.x = Math.sin(t + (i % 2 ? Math.PI : 0) + (i > 1 ? Math.PI * 0.5 : 0)) * 0.55 * amp;
    }
    if (p.tail) { p.tail.rotation.y = Math.sin(t * 0.55) * 0.35; p.tail.rotation.x = 0.15 * Math.sin(t * 0.4); }
    if (p.head) { p.head.rotation.x = e.attack ? -0.35 * Math.sin(clamp(e.attack.t / e.attack.dur, 0, 1) * Math.PI) + 0.18 : Math.sin(t * 0.5) * 0.05; }
    if (p.torso) p.torso.position.y = 0.86 + Math.abs(Math.sin(t)) * 0.035 * amp;
    if (e.aggro && p.eyeMat) p.eyeMat.emissiveIntensity = 2.4 + Math.sin(G.time * 6 + e.homeX) * 0.6;
    e.group.scale.setScalar((e.model.scale || 1));
  } else {
    if (p.legL) p.legL.rotation.x = Math.sin(t) * 0.55 * amp;
    if (p.legR) p.legR.rotation.x = -Math.sin(t) * 0.55 * amp;
    if (p.armL) p.armL.rotation.x = -0.12 - Math.sin(t) * 0.35 * amp;
    if (p.armR) {
      let rx = -0.12 + Math.sin(t) * 0.35 * amp;
      if (e.attack) {
        const k = clamp(e.attack.t / e.attack.dur, 0, 1);
        const wind = Math.sin(clamp(k / 0.58, 0, 1) * Math.PI * 0.5);
        const strike = k > 0.58 ? 1 - clamp((k - 0.58) / 0.42, 0, 1) : 1;
        rx = -0.2 - wind * 2.1 + (k > 0.58 ? (1 - strike) * 1.2 : 0) + (k > 0.58 ? 0.9 * (k - 0.58) / 0.42 : 0);
      } else if (e.staggerT > 0) rx = 0.55;
      p.armR.rotation.x = rx;
    }
    if (e.staggerT > 0) {
      e.group.rotation.z = Math.sin(G.time * 40) * 0.05;
      if (p.torso) p.torso.rotation.x = 0.12;
    } else {
      e.group.rotation.z *= 0.85;
      if (p.torso) p.torso.rotation.x *= 0.9;
    }
    if (e.kind === 'hollow' && p.head) p.head.rotation.z = Math.sin(G.time * 0.8 + e.homeZ) * 0.06;
  }
}
const _posTmp = { x: 0, z: 0 };

// ============================================================
//  Player, vitals, camera & viewmodel
// ============================================================
function surfaceAt(x, z) {
  if ((S.act === 2 || S.act === 3) && inLoughIce(x, z) && heightAt(x, z) < 0.15) return 'ice';
  if (S.act === 2 || S.act === 4) return 'snow';
  if (heightAt(x, z) < 1.3) return 'stone';
  return 'grass';
}

function updateViewMode() {
  if (!G.viewmodel || !G.avatar) return;
  G.viewmodel.group.visible = !P.third;
  G.avatar.group.visible = !!P.third && !P.dead;
  UI['crosshair'].classList.toggle('third', !!P.third);
}

function updatePlayer(dt) {
  const k = G.keys;
  // ---- ward & block state ----
  if (k.has('ArrowLeft')) P.yaw += 1.9 * dt;
  if (k.has('ArrowRight')) P.yaw -= 1.9 * dt;
  const wantWard = (k.has('KeyQ') || G.touch.ward) && !P.dead;
  P.warding = wantWard && P.wick > 0.6 && !P.dodge;
  const wantBlock = (G.blockHeld || G.touch.block) && !P.dead && !P.dodge && !P.attack && !P.warding;
  P.blocking = wantBlock && P.stamina > 1;
  if (P.warding) P.blocking = false;

  // ---- movement input ----
  let ix = 0, iz = 0;
  if (k.has('KeyW') || k.has('ArrowUp')) iz += 1;
  if (k.has('KeyS') || k.has('ArrowDown')) iz -= 1;
  if (k.has('KeyD') || k.has('ArrowRight')) ix += 1;
  if (k.has('KeyA') || k.has('ArrowLeft')) ix -= 1;
  ix += G.touch.x; iz += G.touch.y;
  const im = Math.hypot(ix, iz);
  if (im > 1) { ix /= im; iz /= im; }
  const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw), rx = Math.cos(P.yaw), rz = -Math.sin(P.yaw);
  let mx = fx * iz + rx * ix, mz = fz * iz + rz * ix;
  let mm = Math.hypot(mx, mz);
  const moving = mm > 0.08;
  if (mm > 0.08) { const s = Math.min(1, mm) / mm; mx *= s; mz *= s; }

  const shift = k.has('ShiftLeft') || k.has('ShiftRight') || G.touch.sprint;
  const sprinting = shift && moving && !P.blocking && !P.warding && !P.attack && !P.dodge && P.stamina > 1 && P.staggerT <= 0;
  if (sprinting) P.stamina = Math.max(0, P.stamina - 13 * dt);

  // ---- dodge ----
  if (P.dodge) {
    P.dodge.t += dt;
    if (P.dodge.t >= P.dodge.dur) P.dodge = null;
  }
  if (P.dodgeCd > 0) P.dodgeCd -= dt;
  if (P.attackCd > 0) P.attackCd -= dt;
  if (P.hurtCd > 0) P.hurtCd -= dt;
  if (P.staggerT > 0) P.staggerT -= dt;

  // ---- attack timeline ----
  if (P.attack) {
    P.attack.t += dt;
    if (!P.attack.hit && P.attack.t >= P.attack.hitAt) { P.attack.hit = true; performAttackHit(); }
    if (P.attack.t >= P.attack.dur) { P.attack = null; P.lastAttackEnd = G.time; }
  }

  // ---- integrate motion ----
  let vx = 0, vz = 0;
  if (P.dodge) {
    vx = P.dodge.dx * 9.4; vz = P.dodge.dz * 9.4;
  } else {
    let speed = 4.7;
    if (sprinting) speed = 7.3;
    else if (P.blocking) speed = 2.6;
    else if (P.warding) speed = 3.0;
    else if (P.attack) speed = 3.0;
    if (P.staggerT > 0) speed *= 0.35;
    if (P.warmth < 15) speed *= 0.86;
    if (ix === 0 && iz === 0) speed = 0;
    vx = mx * speed; vz = mz * speed;
  }
  // smooth speed for animation
  P.speedCur += (Math.hypot(vx, vz) - P.speedCur) * (1 - Math.exp(-dt * 12));

  if (vx !== 0 || vz !== 0) {
    const nx = P.x + vx * dt, nz = P.z + vz * dt;
    const pos = { x: nx, z: nz };
    world.resolveCollisions(pos, 0.42);
    if (groundY(pos.x, pos.z, S.act) < 0.05) {
      // try sliding along one axis
      const ax = { x: nx, z: P.z }; world.resolveCollisions(ax, 0.42);
      const az = { x: P.x, z: nz }; world.resolveCollisions(az, 0.42);
      if (groundY(ax.x, ax.z, S.act) >= 0.05) { pos.x = ax.x; pos.z = ax.z; }
      else if (groundY(az.x, az.z, S.act) >= 0.05) { pos.x = az.x; pos.z = az.z; }
      else { pos.x = P.x; pos.z = P.z; }
    }
    // don't scale sheer cliffs
    const targetGy = groundY(pos.x, pos.z, S.act);
    if (targetGy - P.y > 1.35 && terrainSlope(pos.x, pos.z) > 1.25 && !P.dodge) { pos.x = P.x; pos.z = P.z; }
    const moved = Math.hypot(pos.x - P.x, pos.z - P.z);
    if (moved > 0.0005) {
      P.x = pos.x; P.z = pos.z;
      P.movedDist += moved; S.stats.distance = (S.stats.distance || 0) + moved;
      if (!P.dodge) {
        P.stepAcc += moved;
        P.walkT += dt * (sprinting ? 11.5 : 8.2) * clamp(P.speedCur / 4.7, 0.5, 1.5);
        const stepLen = sprinting ? 2.5 : 2.0;
        if (P.stepAcc >= stepLen) { P.stepAcc = 0; audio.step(surfaceAt(P.x, P.z)); }
      }
    }
  }
  const gy = groundY(P.x, P.z, S.act);
  P.y += (gy - P.y) * (1 - Math.exp(-dt * 16));
  if (Math.abs(gy - P.y) > 4) P.y = gy;
  P.bobT += dt * (sprinting ? 11.5 : 8.2) * clamp(P.speedCur / 4.7, 0, 1.4);
  const bobTarget = (moving && !P.dodge) ? (sprinting ? 0.07 : 0.045) * (P.speedCur / 4.7) : 0;
  P.bob += (Math.sin(P.bobT * 2) * bobTarget - P.bob) * (1 - Math.exp(-dt * 12));

  // ---- stamina regen ----
  if (P.staminaDelay > 0) P.staminaDelay -= dt;
  else if (!P.warding && !P.blocking && P.stamina < 100) P.stamina = Math.min(100, P.stamina + (P.attack ? 9 : 23) * dt);
  P.stamina = clamp(P.stamina, 0, 100);

  // ---- nearest lit fire ----
  let nf = null, nfD = 999;
  for (const f of world.fires) {
    if (!fireIsLit(f)) continue;
    const d = Math.hypot(f.x - P.x, f.z - P.z);
    if (d < nfD) { nfD = d; nf = f; }
  }
  G.nearestFire = nf; G.nearestFireDist = nfD;
  const nearFire = nfD < 5.8;
  P.nearFire = nearFire;

  // ---- wick, warmth, gray, health ----
  const actIdx = clamp(S.act - 1, 0, 3);
  if (P.warding) {
    P.wick -= 5.2 * dt;
  } else if (!nearFire) {
    P.wick -= [0.28, 0.42, 0.52, 0.6][actIdx] * dt;
  }
  if (nearFire) {
    P.wick = Math.min(100, P.wick + 9 * dt);
    P.warmth = Math.min(100, P.warmth + 16 * dt);
    P.health = Math.min(100, P.health + 4 * dt);
  } else if (S.act >= 2) {
    let wd = [0, 0.85, 0.62, 0.8][actIdx];
    if (P.warding) wd *= 0.55;
    P.warmth -= wd * dt;
  } else {
    P.warmth = Math.min(100, P.warmth + 1.5 * dt);
  }
  P.wick = clamp(P.wick, 0, 100);
  P.warmth = clamp(P.warmth, 0, 100);
  if (P.warding && P.wick <= 0.6) { P.warding = false; toast('The Ever-Wick Gutters', 'Its flame sinks too low to raise. Find fire or make camp (T).', 'gray'); }

  if (P.wick <= 0) { P.health -= 1.5 * dt; P.wick = 0; }
  if (P.warmth <= 0) { P.warmth = 0; P.health -= 2.0 * dt; }
  if (P.health <= 0 && !P.dead) { P.health = 0; die(); }

  // warnings (once until recovered)
  if (P.warmth < 24 && !G.warmWarn) {
    G.warmWarn = true;
    showHint('The cold is draining your <b>Warmth</b>. Find a lit hearth, cross to a fire, or make camp with <b>T</b>.', 'hint_cold', 9);
  }
  if (P.warmth > 48) G.warmWarn = false;
  if (P.wick < 20 && !G.wickWarn) {
    G.wickWarn = true;
    showHint('Your <b>Ever-Wick</b> gutters. Rest by a fire or feed it tallow with <b>T</b>.', 'hint_wick', 9);
  }
  if (P.wick > 44) G.wickWarn = false;

  // the Long Gray
  let gt;
  if (S.ending || S.sealed) gt = 0.02;
  else {
    gt = [0.12, 0.3, 0.44, 0.62][actIdx];
    const lit = (S.beacons[1] ? 1 : 0) + (S.beacons[2] ? 1 : 0) + (S.beacons[3] ? 1 : 0);
    gt -= lit * 0.055;
    gt -= (hearthsWarm() + (S.repaired.salt ? 1 : 0) + (S.repaired.iron ? 1 : 0)) * 0.016;
    const cd = dist2(P.x, P.z, PLACES.tor.x, PLACES.tor.z);
    if (cd < 42) gt += 0.14 * (1 - cd / 42);
    if (P.warmth < 25) gt += 0.12;
    if (P.wick < 20) gt += 0.1;
    if (nearFire) gt -= 0.12;
  }
  gt = clamp(gt, 0.02, 1);
  P.gray += (gt - P.gray) * (1 - Math.exp(-dt * 0.55));
  S.player.gray = P.gray;

  // hud style bits that need to be smooth
  UI['gray-vignette'].style.opacity = clamp(0.06 + P.gray * 0.82, 0, 0.92).toFixed(3);
  UI['ward-ring'].classList.toggle('hidden', !P.warding);
}

function updateCamera(dt, snap = false) {
  const t = G.time;
  let shakeX = 0, shakeY = 0, shakeZ = 0;
  if (G.shake > 0.001) {
    const s = G.shake * 0.25;
    shakeX = (Math.sin(t * 47.3) + Math.sin(t * 31.7)) * s;
    shakeY = (Math.sin(t * 53.1 + 1.3) + Math.sin(t * 29.3)) * s;
    shakeZ = Math.sin(t * 43.7 + 0.7) * s;
    G.shake *= Math.exp(-dt * 7.5);
  } else G.shake = 0;

  if (P.third) {
    const pitch = clamp(P.pitch, -0.9, 0.9);
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    const fx = -Math.sin(P.yaw) * cp, fy = sp, fz = -Math.cos(P.yaw) * cp;
    const dist = 4.4;
    // keep the camera out of nearby walls: pull in if blocked
    let allow = 1;
    for (let i = 1; i <= 3; i++) {
      const px = P.x - fx * dist * (i / 3), pz = P.z - fz * dist * (i / 3);
      const gy = groundY(px, pz, S.act);
      if (gy > P.y + 1.45 - fy * dist * (i / 3) + 0.2) { allow = Math.min(allow, (i - 1) / 3); break; }
      if (heightAt(px, pz) < 0.1 && !((S.act === 2 || S.act === 3) && inLoughIce(px, pz))) { allow = Math.min(allow, (i - 1) / 3); break; }
    }
    const d = dist * Math.max(0.55, allow);
    const tx = P.x, ty = P.y + 1.5, tz = P.z;
    const cx = tx - fx * d, cz = tz - fz * d;
    let cy = ty - fy * d + 0.35;
    // never let the follower camera sink into the hillside behind the player
    const cgy = groundY(cx, cz, S.act);
    if (cgy > cy - 0.4) cy = cgy + 0.7;
    camera.position.set(cx + shakeX, cy + shakeY, cz + shakeZ);
    camera.lookAt(tx, ty + 0.1, tz);
    camera.rotation.z += shakeZ * 0.15;
  } else {
    const eye = 1.66 + P.bob + (P.dodge ? -0.22 * Math.sin(Math.PI * clamp(P.dodge.t / P.dodge.dur, 0, 1)) : 0);
    camera.position.set(P.x + shakeX * 0.4, P.y + eye + shakeY * 0.4, P.z + shakeZ * 0.4);
    camera.rotation.set(P.pitch + shakeY * 0.06, P.yaw + shakeX * 0.06, shakeZ * 0.12);
  }
  const targetFov = 68 + (P.warding ? 3.5 : 0) + (P.speedCur > 6 ? 3 : 0);
  camera.fov += (targetFov - camera.fov) * (snap ? 1 : 1 - Math.exp(-dt * 5));
  camera.updateProjectionMatrix();

  // avatar
  const av = G.avatar;
  if (av) {
    av.group.visible = !!P.third && !P.dead;
    av.group.position.set(P.x, P.y, P.z);
    av.group.rotation.y = P.yaw + Math.PI;
    const p = av.parts, amp = clamp(P.speedCur / 4.7, 0, 1.4) * (P.dodge ? 0.4 : 1);
    const sw = Math.sin(P.walkT * 1.05);
    p.legL.rotation.x = sw * 0.62 * amp;
    p.legR.rotation.x = -sw * 0.62 * amp;
    p.armL.rotation.x = -0.3 - sw * 0.3 * amp;
    if (P.attack) {
      const k = clamp(P.attack.t / P.attack.dur, 0, 1);
      p.armR.rotation.x = -0.3 - Math.sin(k * Math.PI) * 2.2;
      p.armR.rotation.z = -0.25 * Math.sin(k * Math.PI * 2);
    } else {
      p.armR.rotation.x = -0.3 + sw * 0.35 * amp - (P.blocking ? 0.7 : 0);
      p.armR.rotation.z *= 0.85;
    }
    if (P.blocking) p.armL.rotation.x = -1.25; else p.armL.rotation.x = -0.3 - sw * 0.3 * amp;
    av.group.rotation.z = P.dodge ? Math.sin(clamp(P.dodge.t / P.dodge.dur, 0, 1) * Math.PI) * 0.16 : 0;
  }
}

function updateViewModel(dt) {
  const vm = G.viewmodel;
  if (!vm) return;
  const B = AVATAR_BASE;
  const sp = _sp.set(B.swordP.x, B.swordP.y, B.swordP.z);
  const sr = _sr.set(B.swordR.x, B.swordR.y, B.swordR.z);
  const shp = _shp.set(B.shieldP.x, B.shieldP.y, B.shieldP.z);
  const shr = _shr.set(B.shieldR.x, B.shieldR.y, B.shieldR.z);
  const bobAmt = clamp(P.speedCur / 4.7, 0, 1.4);
  const bobX = Math.sin(P.bobT) * 0.014 * bobAmt;
  const bobY = Math.abs(Math.cos(P.bobT)) * 0.016 * bobAmt;
  let lanternY = 0;

  if (P.attack) {
    const a = P.attack, p = clamp(a.t / a.dur, 0, 1);
    const prep = [[0.17, 0.14, 0.04, -0.38, -0.2, 0.55], [-0.2, 0.1, 0.02, -0.25, 0.35, -0.5], [0.03, 0.28, 0.06, -1.2, -0.08, 0.06]][a.combo];
    const strike = [[-0.36, -0.1, -0.2, 0.55, 0.45, -0.95], [0.38, -0.12, -0.22, 0.5, -0.55, 0.9], [-0.04, -0.24, -0.24, 1.0, 0.1, -0.12]][a.combo];
    if (p < 0.3) {
      const k = easeOut(p / 0.3);
      sp.x += prep[0] * k; sp.y += prep[1] * k; sp.z += prep[2] * k;
      sr.x += prep[3] * k; sr.y += prep[4] * k; sr.z += prep[5] * k;
    } else if (p < 0.6) {
      const k = easeInOut((p - 0.3) / 0.3);
      sp.x += lerp(prep[0], strike[0], k); sp.y += lerp(prep[1], strike[1], k); sp.z += lerp(prep[2], strike[2], k);
      sr.x += lerp(prep[3], strike[3], k); sr.y += lerp(prep[4], strike[4], k); sr.z += lerp(prep[5], strike[5], k);
    } else {
      const k = easeInOut((p - 0.6) / 0.4);
      sp.x += strike[0] * (1 - k); sp.y += strike[1] * (1 - k); sp.z += strike[2] * (1 - k);
      sr.x += strike[3] * (1 - k); sr.y += strike[4] * (1 - k); sr.z += strike[5] * (1 - k);
    }
  }
  if (P.blocking) {
    shp.x += 0.28; shp.y += 0.16; shp.z += 0.16;
    shr.x -= 0.16; shr.y -= 0.22; shr.z -= 0.1;
    sp.y -= 0.1; sp.x += 0.05;
  }
  if (P.warding) {
    sp.y -= 0.16; sp.x += 0.06; sr.z += 0.35;
    lanternY += 0.22 + Math.sin(G.time * 6) * 0.012;
  }
  if (P.dodge) {
    const dk = Math.sin(clamp(P.dodge.t / P.dodge.dur, 0, 1) * Math.PI);
    P._vmRoll = dk * 0.12;
  } else P._vmRoll = 0;

  vm.swordPivot.position.copy(sp);
  vm.swordPivot.rotation.set(sr.x, sr.y, sr.z);
  vm.shieldPivot.position.copy(shp);
  vm.shieldPivot.rotation.set(shr.x, shr.y, shr.z);
  vm.group.position.set(bobX, bobY - (P.dodge ? 0.06 : 0), 0);
  vm.group.rotation.z = P._vmRoll;
  vm.lantern.position.set(B.lanternP.x + bobX * 0.6, B.lanternP.y + lanternY + bobY, B.lanternP.z);
  vm.lantern.rotation.z = Math.sin(G.time * 2.2) * 0.06 + (P.speedCur > 0.5 ? Math.sin(P.bobT) * 0.08 : 0);
  const flick = 0.86 + 0.1 * Math.sin(G.time * 13.1) + 0.05 * Math.sin(G.time * 27.7);
  vm.glowMat.opacity = clamp((P.wick / 100) * (P.warding ? 1.05 : 0.62) * flick, 0.05, 1);
  vm.flameMat.opacity = clamp((0.35 + (P.wick / 100) * 0.65) * flick, 0.1, 1);
  vm.flameMesh.scale.setScalar(0.75 + (P.wick / 100) * 0.35 + (P.warding ? 0.5 : 0) + 0.08 * Math.sin(G.time * 17));
  vm.edgeLight.intensity = (P.warding ? 2.4 : 0.75) * clamp(P.wick / 100, 0.1, 1) * flick;
}
const _sp = new THREE.Vector3(), _sr = new THREE.Vector3(), _shp = new THREE.Vector3(), _shr = new THREE.Vector3();

// ============================================================
//  Compass & place placards
// ============================================================
const COMPASS_DIRS = [
  ['N', 1], ['', 0], ['NE', 1], ['', 0], ['E', 1], ['', 0], ['SE', 1], ['', 0],
  ['S', 1], ['', 0], ['SW', 1], ['', 0], ['W', 1], ['', 0], ['NW', 1], ['', 0],
];
function initCompass() {
  UI['compass-ticks'].innerHTML = '';
  G.compassTicks = COMPASS_DIRS.map(([label, show], i) => {
    const el = document.createElement('div');
    const cardinal = label === 'N' || label === 'E' || label === 'S' || label === 'W';
    el.className = 'ctick' + (label ? (cardinal ? ' cardinal' : '') : ' minor');
    el.textContent = label || '';
    UI['compass-ticks'].appendChild(el);
    return { el, angle: i * (TAU / 16) };
  });
  UI['compass-markers'].innerHTML = '';
  G.compassMarkers = [];
  const mk = (cls) => {
    const el = document.createElement('div');
    el.className = 'cmarker ' + cls;
    el.innerHTML = '<span class="diamond"></span><span class="dist"></span>';
    el.style.display = 'none';
    UI['compass-markers'].appendChild(el);
    return el;
  };
  G.compassMarkers.push({ el: mk('target'), kind: 'target' });
  for (const id of [1, 2, 3]) G.compassMarkers.push({ el: mk('beacon'), kind: 'beacon', id });
}
function compassPlace(el, wx, wz, pp) {
  const dx = wx - pp.x, dz = wz - pp.z;
  const worldAngle = Math.atan2(dx, -dz); // 0 = north (-Z), positive toward east
  const facing = -pp.yaw;
  let rel = worldAngle - facing;
  rel = Math.atan2(Math.sin(rel), Math.cos(rel));
  if (Math.abs(rel) > 1.32) { el.style.display = 'none'; return; }
  el.style.display = 'flex';
  el.style.left = (50 + (rel / 1.32) * 50) + '%';
}
function updateCompass() {
  const halfSpan = 1.32;
  for (const t of G.compassTicks) {
    let rel = t.angle - (-P.yaw);
    rel = Math.atan2(Math.sin(rel), Math.cos(rel));
    if (Math.abs(rel) > halfSpan) { t.el.style.display = 'none'; continue; }
    t.el.style.display = 'flex';
    t.el.style.left = (50 + (rel / halfSpan) * 50) + '%';
  }
  const marked = new Set();
  const target = questTarget();
  for (const m of G.compassMarkers) {
    if (m.kind === 'target') {
      if (target) compassPlace(m.el, target.x, target.z, P); else m.el.style.display = 'none';
    } else if (m.kind === 'beacon') {
      const bp = world.refs.beaconPoints[m.id];
      if (!bp || marked.has('b' + m.id)) { m.el.style.display = 'none'; continue; }
      marked.add('b' + m.id);
      const done = !!S.beacons[m.id];
      m.el.classList.toggle('done', done);
      if (done && (!target || Math.hypot(target.x - bp.x, target.z - bp.z) < 1)) { m.el.style.display = 'none'; continue; }
      if (target && Math.hypot(target.x - bp.x, target.z - bp.z) < 1) { m.el.style.display = 'none'; continue; }
      compassPlace(m.el, bp.x, bp.z, P);
    }
  }
}

function scanLocation(force = false) {
  let found = null, bestD = Infinity;
  for (const loc of LOCATIONS) {
    const d = Math.hypot(loc.x - P.x, loc.z - P.z);
    if (d < loc.r && d < bestD) { bestD = d; found = loc; }
  }
  const key = found ? found.key : '';
  if (!force && key === G.locKey) return;
  G.locKey = key;
  if (!found) return;
  S.visited[found.key] = true;
  UI['place-kicker'].textContent = 'AURELIAEN';
  UI['place-name'].textContent = found.name;
  UI['place-sub'].textContent = found.sub;
  const el = UI['place-placard'];
  el.classList.remove('show');
  void el.offsetWidth;
  el.classList.add('show');
  clearTimeout(G.placardTimer);
  G.placardTimer = setTimeout(() => el.classList.remove('show'), 4600);
  if (found.key === 'wolfDen' && !S.hints.den && !S.deadEnemies.den0) {
    showHint('Wolves of the Sunken Cellar hunt by scent. <b>Raise the Ever-Wick (Q)</b> to drive them back — it burns the Hollowed too.', 'hint_ward', 9);
  }
}

// ============================================================
//  HUD
// ============================================================
function updateHud() {
  const hp = Math.round(P.health), st = Math.round(P.stamina), wc = Math.round(P.wick), wm = Math.round(P.warmth);
  UI['bar-health'].style.width = clamp(hp, 0, 100) + '%'; UI['val-health'].textContent = hp;
  UI['bar-stamina'].style.width = clamp(st, 0, 100) + '%'; UI['val-stamina'].textContent = st;
  UI['bar-wick'].style.width = clamp(wc, 0, 100) + '%'; UI['val-wick'].textContent = wc;
  UI['bar-warmth'].style.width = clamp(wm, 0, 100) + '%'; UI['val-warmth'].textContent = wm;
  const lows = [['health', hp < 28], ['stamina', st < 15], ['wick', wc < 22], ['warmth', wm < 24]];
  for (const [key, low] of lows) {
    const bar = UI['bar-' + key], row = bar.closest('.vital');
    if (row) row.classList.toggle('low', low);
  }
  UI['item-herbs'].textContent = S.items.herbs || 0;
  UI['item-tallow'].textContent = S.items.tallow || 0;
  UI['chip-grain'].classList.toggle('dim', !S.items.grain);
  UI['chip-blooms'].classList.toggle('dim', !S.items.blooms);
  const sp = spokenOaths();
  UI['oath-count'].textContent = `${sp} / 3`;
  UI['chip-ember'].classList.toggle('dim', sp === 0);

  const flags = [];
  if (P.health <= 0) flags.push('FALLEN');
  if (P.warmth <= 16) flags.push('FREEZING');
  else if (P.wick <= 16) flags.push('THE WICK FALTERS');
  else if (P.stamina <= 12) flags.push('BREATHLESS');
  if (S.ending || S.sealed) flags.push('THE LONG DAWN');
  else if (G.nearestFireDist < 5.8) flags.push('BY THE HEARTH');
  else if (P.warding) flags.push('THE EVER-WICK IS RAISED');
  else if (P.blocking) flags.push('GUARD RAISED');
  UI['status-line'].textContent = flags.slice(0, 2).join(' · ');

  // enemy bar
  let show = false;
  if (G.focusEnemyT > 0 && G.focusEnemy && !G.focusEnemy.dead) {
    G.focusEnemyT -= 0.09;
    show = true;
    UI['enemy-name'].textContent = G.focusEnemy.name;
    UI['enemy-hp-fill'].style.width = clamp((G.focusEnemy.hp / G.focusEnemy.maxHp) * 100, 0, 100) + '%';
  }
  UI['enemy-bar'].classList.toggle('hidden', !show);
}

// ============================================================
//  Journal, chart, pause, start & main loop
// ============================================================
let world, renderer, camera, audio;
const menuLook = { x: 0, y: 0, z: -1 };

const MAP_EXT = 300;
const MAP_SIZE = 760;
function mapXY(x, z) {
  return [(x / MAP_EXT) * 0.5 * MAP_SIZE + MAP_SIZE / 2, (z / MAP_EXT) * 0.5 * MAP_SIZE + MAP_SIZE / 2];
}

function buildMapBase() {
  if (G.mapBase) return G.mapBase;
  const N = 300;
  const off = document.createElement('canvas'); off.width = off.height = N;
  const ctx = off.getContext('2d');
  const img = ctx.createImageData(N, N);
  const d = img.data;
  for (let py = 0; py < N; py++) {
    for (let px = 0; px < N; px++) {
      const x = (px / (N - 1)) * 2 * MAP_EXT - MAP_EXT;
      const z = (py / (N - 1)) * 2 * MAP_EXT - MAP_EXT;
      const h = heightAt(x, z);
      const h2 = heightAt(x, z + 2.4);
      const h3 = heightAt(x + 2.4, z);
      const i = (py * N + px) * 4;
      let r, g, b;
      if (h < 0.06) {
        const dp = clamp(-h / 9, 0, 1);
        r = lerp(46, 13, dp); g = lerp(74, 27, dp); b = lerp(76, 36, dp);
      } else {
        const n = 0.5 + 0.5 * Math.sin(x * 0.17 + Math.cos(z * 0.13) * 2.1) * Math.sin(z * 0.11 + x * 0.04);
        if (h < 1.5) { r = 150; g = 134; b = 100; }
        else if (h < 8) { r = lerp(82, 104, n); g = lerp(96, 94, n); b = lerp(60, 64, n); }
        else if (h < 17) { r = lerp(96, 114, n); g = lerp(97, 92, n); b = lerp(68, 76, n); }
        else if (h < 25) { r = 120; g = 118; b = 112; }
        else { r = 190; g = 200; b = 206; }
        const shade = clamp(1 + (h - h2) * 0.1 + (h - h3) * 0.05, 0.6, 1.32);
        r = clamp(r * shade, 0, 255); g = clamp(g * shade, 0, 255); b = clamp(b * shade, 0, 255);
      }
      d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  G.mapBase = off;
  return off;
}

function drawMapMarker(ctx, x, z, color, r = 5, ring = false, label = '', labelColor = '#f2e6cc') {
  const [px, py] = mapXY(x, z);
  ctx.save();
  ctx.lineWidth = 2;
  ctx.fillStyle = color; ctx.strokeStyle = 'rgba(8,11,14,0.85)';
  ctx.beginPath(); ctx.arc(px, py, r, 0, TAU);
  if (ring) { ctx.strokeStyle = color; ctx.lineWidth = 2.2; ctx.stroke(); ctx.fillStyle = 'rgba(10,14,18,0.55)'; ctx.fill(); ctx.beginPath(); ctx.arc(px, py, r * 0.38, 0, TAU); ctx.fillStyle = color; ctx.fill(); }
  else { ctx.fill(); ctx.stroke(); }
  if (label) {
    ctx.font = '600 13px Cinzel, Georgia, serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(6,9,12,0.85)'; ctx.strokeText(label, px + r + 6, py);
    ctx.fillStyle = labelColor; ctx.fillText(label, px + r + 6, py);
  }
  ctx.restore();
}

function drawMap() {
  const cv = UI['map-canvas'];
  if (!cv) return;
  const ctx = cv.getContext('2d');
  const SZ = MAP_SIZE;
  ctx.clearRect(0, 0, SZ, SZ);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(buildMapBase(), 0, 0, SZ, SZ);

  // frozen lough in winter and the Sea of Fog
  if (!(S.ending || S.sealed) && (S.act === 2 || S.act === 3)) {
    const [cx, cy] = mapXY(0, -60);
    ctx.save();
    ctx.fillStyle = 'rgba(178,202,212,0.8)';
    ctx.strokeStyle = 'rgba(232,246,252,0.55)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(cx, cy, (43 / 600) * SZ, (33 / 600) * SZ, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  // sea fog washes over the eastern sound in acts three and four
  if (!(S.ending || S.sealed) && S.act >= 3) {
    const [cx, cy] = mapXY(100, -150);
    const fg = ctx.createRadialGradient(cx, cy, 10, cx, cy, 190);
    fg.addColorStop(0, 'rgba(200,210,214,0.34)'); fg.addColorStop(1, 'rgba(200,210,214,0)');
    ctx.fillStyle = fg; ctx.fillRect(0, 0, SZ, SZ);
  }

  // aged vignette and border
  const vg = ctx.createRadialGradient(SZ / 2, SZ / 2, SZ * 0.28, SZ / 2, SZ / 2, SZ * 0.74);
  vg.addColorStop(0, 'rgba(6,10,13,0)'); vg.addColorStop(1, 'rgba(6,10,13,0.74)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, SZ, SZ);
  ctx.strokeStyle = 'rgba(226,206,166,0.38)'; ctx.lineWidth = 2; ctx.strokeRect(8, 8, SZ - 16, SZ - 16);

  // island names
  ctx.save();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const lab of ISLAND_LABELS) {
    const [lx, ly] = mapXY(lab.x, lab.z);
    ctx.font = '600 15px Cinzel, Georgia, serif';
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(6,9,12,0.8)';
    ctx.strokeText(lab.name.toUpperCase(), lx, ly - 7);
    ctx.fillStyle = 'rgba(242,230,204,0.92)'; ctx.fillText(lab.name.toUpperCase(), lx, ly - 7);
    ctx.font = 'italic 13px Georgia, serif';
    ctx.fillStyle = 'rgba(214,204,182,0.72)';
    ctx.fillText(lab.sub, lx, ly + 10);
  }
  ctx.restore();

  // waystones
  for (const id of [1, 2]) {
    const wp = world.refs.waystonePoints[id];
    if (!wp) continue;
    if (S.waystones[id]) drawMapMarker(ctx, wp.x, wp.z, '#7fc4e6', 5, false, 'Waystone');
    else drawMapMarker(ctx, wp.x, wp.z, 'rgba(150,170,182,0.55)', 4, true);
  }
  // beacons
  for (const b of world.beacons) {
    const lit = !!S.beacons[b.id];
    drawMapMarker(ctx, b.x, b.z, lit ? '#ffb347' : 'rgba(215,174,103,0.5)', lit ? 7 : 6, !lit, lit ? (BEACON_DEFS[b.id] ? BEACON_DEFS[b.id].name : 'Beacon') : '');
  }
  // landings
  for (const key of Object.keys(LANDINGS)) {
    const L = LANDINGS[key];
    const [px, py] = mapXY(L.x, L.z);
    ctx.save();
    ctx.fillStyle = '#e6dcc4'; ctx.strokeStyle = 'rgba(8,11,14,0.85)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(px, py - 5); ctx.lineTo(px + 5, py); ctx.lineTo(px, py + 5); ctx.lineTo(px - 5, py); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  // oath ember at the cairn
  if (!S.sealed) {
    const [ex, ey] = mapXY(CAIRN_MOUTH.x, CAIRN_MOUTH.z + 8);
    ctx.save();
    ctx.fillStyle = '#d58f8c'; ctx.strokeStyle = 'rgba(8,11,14,0.85)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(ex, ey - 6); ctx.lineTo(ex + 6, ey); ctx.lineTo(ex, ey + 6); ctx.lineTo(ex - 6, ey); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  // quest target ring
  const target = questTarget();
  if (target) {
    const [tx, ty] = mapXY(target.x, target.z);
    const pulse = 11 + Math.sin(G.time * 3.2) * 2.4;
    ctx.save();
    ctx.strokeStyle = 'rgba(242,211,145,0.95)'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(tx, ty, pulse, 0, TAU); ctx.stroke();
    ctx.strokeStyle = 'rgba(242,211,145,0.35)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(tx, ty, pulse + 6, 0, TAU); ctx.stroke();
    ctx.font = '600 13px Cinzel, Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(6,9,12,0.85)';
    ctx.strokeText(target.name, tx, ty - 16);
    ctx.fillStyle = '#f2d391'; ctx.fillText(target.name, tx, ty - 16);
    ctx.restore();
  }

  // the Wick-Keeper
  const [px, py] = mapXY(P.x, P.z);
  ctx.save();
  ctx.translate(px, py);
  ctx.strokeStyle = 'rgba(255,232,180,0.4)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(0, 0, 15 + Math.sin(G.time * 2.6) * 2, 0, TAU); ctx.stroke();
  ctx.rotate(-P.yaw);
  ctx.fillStyle = '#ffe9b6'; ctx.strokeStyle = '#1a1410'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(8, 8); ctx.lineTo(0, 4); ctx.lineTo(-8, 8); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.restore();
}

function updateMapInfo() {
  const el = UI['map-info'];
  if (!el) return;
  const region = regionName();
  const act = ACTS[S.act] || ACTS[1];
  const beacons = [1, 2, 3].filter((i) => S.beacons[i]).length;
  const visitedCount = Object.keys(S.visited || {}).filter((k) => S.visited[k]).length;
  el.innerHTML =
    `<div class="j-section"><h3>You Are Here</h3><div class="j-objective">${region}</div>` +
    `<p class="j-desc" style="margin:8px 0 0;color:#bfb5a1">${Math.round(P.x)}, ${Math.round(P.z)} · ${act.numeral} — ${act.title}</p></div>` +
    `<div class="j-section"><h3>The Tale So Far</h3><ul class="j-list">` +
    `<li class="${beacons === 3 ? 'done' : ''}"><span>Beacons kindled</span><span class="j-state">${beacons} / 3</span></li>` +
    `<li class="${keptOaths() === 3 ? 'done' : ''}"><span>Oath embers kept</span><span class="j-state">${keptOaths()} / 3</span></li>` +
    `<li class="${S.sealed ? 'done' : ''}"><span>Tor-na-Falaich</span><span class="j-state">${S.sealed ? 'Sealed' : 'Open'}</span></li>` +
    `<li><span>Places remembered</span><span class="j-state">${visitedCount} / ${LOCATIONS.length}</span></li>` +
    `</ul></div>`;
}

function regionName() {
  let best = null, bestD = Infinity;
  for (const loc of LOCATIONS) {
    const d = Math.hypot(loc.x - P.x, loc.z - P.z);
    if (d < loc.r && d < bestD) { bestD = d; best = loc; }
  }
  if (best) return best.name;
  let bd = Infinity, bl = null;
  for (const lab of ISLAND_LABELS) { const d = Math.hypot(lab.x - P.x, lab.z - P.z); if (d < bd) { bd = d; bl = lab; } }
  if (bl && bd < 130) return bl.name;
  if (heightAt(P.x, P.z) < 0.1) return 'The Open Water';
  return 'The Wilds of Aureliaen';
}

// ---------- journal ----------
function renderJournal() {
  const el = UI['journal-body'];
  if (!el) return;
  const q = currentQuest();
  const act = ACTS[S.act] || ACTS[1];
  const pips = q.pips.map((p) => `<span class="qpip${p.done ? ' done' : ''}">${p.label}</span>`).join('');
  const oathItems = OATH_DEFS.map((o) => {
    const kept = !!S.oaths[o.key], spoken = !!S.flags['oath' + o.id];
    const st = spoken ? 'Spoken' : kept ? 'Ember kept' : 'Unearned';
    return `<li class="${kept ? 'done' : ''}"><span>${o.glyph} &nbsp;<b>${o.name}</b> — ${o.line}</span><span class="j-state">${st}</span></li>`;
  }).join('');
  const beaconItems = [1, 2, 3].map((id) => {
    const lit = !!S.beacons[id];
    return `<li class="${lit ? 'done' : ''}"><span>${BEACON_DEFS[id].name} <em style="opacity:.6">· ${BEACON_DEFS[id].short}</em></span><span class="j-state">${lit ? 'Kindled' : 'Dormant'}</span></li>`;
  }).join('');
  const hearthItems = ['dunglas', 'glenWest', 'glenEast', 'monastery'].map((k) => {
    const warm = !!S.repaired[k];
    return `<li class="${warm ? 'done' : ''}"><span>${FIRE_NAMES[k]} hearth</span><span class="j-state">${warm ? 'Warm' : 'Cold'}</span></li>`;
  }).join('') +
    `<li class="${S.flags.forgeLit ? 'done' : ''}"><span>The High Forge</span><span class="j-state">${S.flags.forgeLit ? 'Roaring' : 'Cold'}</span></li>`;
  const placeItems = LOCATIONS.filter((l) => S.visited[l.key]).map((l) =>
    `<li class="done"><span>${l.name} <em style="opacity:.6">· ${l.sub}</em></span><span class="j-state">Visited</span></li>`).join('') ||
    `<li><span>No places yet remembered.</span></li>`;
  el.innerHTML = `<div class="j-grid">
    <div>
      <div class="j-section">
        <h3>${act.numeral} · ${act.title}</h3>
        <div class="j-objective">${q.title}</div>
        <p class="j-desc" style="margin:8px 0 10px;color:#c6bba6;font-size:17px;line-height:1.45">${q.desc}</p>
        <div class="j-progress-pips">${pips}</div>
      </div>
      <div class="j-section"><h3>Oaths of the Cairn</h3><ul class="j-list">${oathItems}</ul></div>
      <div class="j-section"><h3>The Three Beacons</h3><ul class="j-list">${beaconItems}</ul></div>
      <div class="j-section"><h3>Hearths &amp; Forge</h3><ul class="j-list">${hearthItems}</ul></div>
      <div class="j-section"><h3>Places Remembered</h3><ul class="j-list">${placeItems}</ul></div>
    </div>
    <div>
      <div class="j-section"><h3>What the Old Folk Say</h3>
        <p class="j-lore">The Long Gray — <em>an tioma</em> — is no army. It is a quieting. Where it settles, fires forget their heat and names slip off things. The Ever-Wick is the one flame it cannot smother; carry it where the Gray is thickest.</p>
        <p class="j-lore" style="margin-top:10px">Tor-na-Falaich is a door grief left ajar. What was opened with grief is closed with three kept oaths — Bread, Salt and Iron. Not with a blade. Kindle the beacons, keep the oaths, and speak them at the Cairn Mouth.</p>
      </div>
      <div class="j-section"><h3>The Journey</h3>
        <div class="j-meta">
          <div><b>Season</b><span>${act.title}</span></div>
          <div><b>Act</b><span>${act.numeral}</span></div>
          <div><b>On the Road</b><span>${formatTime(S.stats.playtime || 0)}</span></div>
          <div><b>Distance</b><span>${((S.stats.distance || 0) / 1000).toFixed(2)} km</span></div>
          <div><b>Foes Laid Low</b><span>${S.stats.kills || 0}</span></div>
          <div><b>Times Rekindled</b><span>${S.stats.deaths || 0}</span></div>
          <div><b>Herbs</b><span>${S.items.herbs || 0}</span></div>
          <div><b>Tallow</b><span>${S.items.tallow || 0}</span></div>
          <div><b>Oath Embers</b><span>${keptOaths()} / 3</span></div>
          <div><b>Beacons</b><span>${[1, 2, 3].filter((i) => S.beacons[i]).length} / 3</span></div>
        </div>
      </div>
      <div class="j-section"><h3>Hands &amp; Habits</h3>
        <div class="j-keys">
          <span><b>WASD</b> Walk</span><span><b>Shift</b> Run</span>
          <span><b>Mouse</b> Look</span><span><b>LMB</b> Strike</span>
          <span><b>RMB</b> Guard</span><span><b>Space</b> Dodge</span>
          <span><b>Q</b> Raise Wick</span><span><b>E</b> Interact</span>
          <span><b>R</b> Eat Herbs</span><span><b>T</b> Make Camp</span>
          <span><b>Tab</b> Journal</span><span><b>M</b> Chart</span>
          <span><b>V</b> Change View</span><span><b>Esc</b> Pause</span>
        </div>
      </div>
    </div>
  </div>`;
}

function openJournal(returnTo = 'playing') {
  if (G.mode === 'playing') {
    G.mode = 'journal'; exitLock(); hideEl('prompt'); clearInput();
  } else if (G.mode === 'paused') {
    hideEl('pause-screen'); G.mode = 'journal';
  }
  G.journalReturn = returnTo;
  renderJournal();
  showEl('journal');
}
function closeJournal() {
  hideEl('journal');
  if (G.journalReturn === 'paused') { G.mode = 'paused'; showEl('pause-screen'); }
  else { G.mode = 'playing'; requestLock(); }
}

function openMap(returnTo = 'playing') {
  if (G.mode === 'playing') {
    G.mode = 'map'; exitLock(); hideEl('prompt'); clearInput();
  } else if (G.mode === 'paused') {
    hideEl('pause-screen'); G.mode = 'map';
  }
  G.mapReturn = returnTo;
  drawMap(); updateMapInfo();
  showEl('map-screen');
}
function closeMap() {
  hideEl('map-screen');
  if (G.mapReturn === 'paused') { G.mode = 'paused'; showEl('pause-screen'); }
  else { G.mode = 'playing'; requestLock(); }
}

// ---------- pause ----------
function clearInput() {
  G.keys.clear();
  G.lmb = false; G.blockHeld = false;
  P.blocking = false; P.warding = false;
  G.touch.x = 0; G.touch.y = 0; G.touch.block = false; G.touch.ward = false; G.touch.sprint = false;
  const knob = UI['joystick-knob'];
  if (knob) knob.style.transform = '';
}
function openPause() {
  if (G.mode !== 'playing' || !G.started) return;
  G.mode = 'paused';
  exitLock(); hideEl('prompt'); clearInput();
  UI['pause-mute-btn'].textContent = 'Sound: ' + (audio.muted ? 'Off' : 'On');
  UI['pause-view-btn'].textContent = 'View: ' + (P.third ? 'Third Person' : 'First Person');
  showEl('pause-screen');
}
function closePause() {
  if (G.mode !== 'paused') return;
  hideEl('pause-screen');
  G.mode = 'playing';
  requestLock();
}

// ---------- start ----------
function startGame(cont = false) {
  if (G.started) return;
  if (cont && hasSave()) loadGame();
  else {
    S = newState();
    try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ }
  }
  G.started = true;
  applyStateToPlayer();
  syncWorld(true);
  audio.start();
  audio.setAct(S.act, !!S.ending);
  for (const e of G.enemies) { e.aggro = false; e.attack = null; e.state = 'idle'; }
  UI['start-screen'].classList.add('gone');
  setTimeout(() => { UI['start-screen'].classList.add('hidden'); }, 1150);
  showEl('hud');
  G.mode = 'playing';
  G.camReady = false;
  G.locKey = '';
  G.time = 0; G.autosaveT = 0;
  scanLocation(true);
  updateQuestUI(true);
  updateViewMode();
  updateHud();
  showActBanner(S.act, true);
  if (G.isTouch) showEl('touch-ui');
  if (cont) {
    toast('Welcome Back', `You return to ${ACTS[S.act].title}. The Ever-Wick remembers you.`, 'gold');
  } else if (S.act === 1 && !S.grain.accepted) {
    setTimeout(() => {
      if (G.started && !S.grain.accepted) showHint('Welcome, Wick-Keeper. <b>WASD</b> to walk, <b>Mouse</b> to look. Find <b>Ealasaid</b> by the hearth-fire and press <b>E</b> to speak.', 'hint_welcome', 11);
    }, 1900);
  }
  setTimeout(() => {
    if (G.started && !S.hints.ui_basics) {
      S.hints.ui_basics = true;
      showHint('<b>Q</b> raises the Ever-Wick · <b>R</b> eats herbs · <b>T</b> makes camp · <b>Tab</b> journal · <b>M</b> chart', null, 9);
    }
  }, 14000);
  saveGame(true);
  requestLock();
  G.last = 0;
}

// ---------- input ----------
function onCanvasMouseDown(e) {
  if (!G.started || G.mode !== 'playing' || P.dead) return;
  if (!document.pointerLockElement) requestLock();
  if (e.button === 0) { G.lmb = true; startAttack(); }
  else if (e.button === 2) { G.blockHeld = true; }
}
function onMouseUp(e) {
  if (e.button === 0) G.lmb = false;
  if (e.button === 2) G.blockHeld = false;
}
function onMouseMove(e) {
  if (!G.started || G.mode !== 'playing') return;
  if (document.pointerLockElement === renderer.domElement) {
    const mx = e.movementX || 0, my = e.movementY || 0;
    P.yaw -= mx * 0.0022;
    P.pitch = clamp(P.pitch - my * 0.002, -1.35, 1.35);
  }
}
function onKeyDown(e) {
  const code = e.code;
  if (G.mode === 'menu' || !G.started) {
    if (code === 'Enter' && !G.started) {
      e.preventDefault();
      if (hasSave()) startGame(true); else startGame(false);
    }
    return;
  }
  if (G.mode === 'dialog') {
    if (code.startsWith('Digit')) { const n = parseInt(code.slice(5), 10); if (n >= 1 && n <= 9) pickDialogChoice(n - 1); }
    else if (code === 'Escape') closeDialog();
    return;
  }
  if (G.mode === 'ritual') { if (code === 'Escape') closeRitual(); return; }
  if (G.mode === 'journal') { if (code === 'Tab' || code === 'Escape') { e.preventDefault(); closeJournal(); } return; }
  if (G.mode === 'map') { if (code === 'KeyM' || code === 'Escape') { e.preventDefault(); closeMap(); } return; }
  if (G.mode === 'paused') { if (code === 'Escape') { e.preventDefault(); closePause(); } return; }
  if (G.mode === 'ending') {
    if (code === 'Escape' && UI['ending-continue']) UI['ending-continue'].click();
    return;
  }
  if (code === 'Escape') { if (G.mode === 'playing') { e.preventDefault(); openPause(); } return; }
  if (G.mode !== 'playing') return;
  G.keys.add(code);
  if (code === 'Tab' || code === 'Space' || code.startsWith('Arrow')) e.preventDefault();
  if (e.repeat) return;
  if (code === 'KeyE') doInteract();
  else if (code === 'Space') startDodge();
  else if (code === 'KeyR') eatHerb();
  else if (code === 'KeyT') makeCamp();
  else if (code === 'KeyM') openMap('playing');
  else if (code === 'Tab') openJournal('playing');
  else if (code === 'KeyV') {
    P.third = !P.third;
    updateViewMode();
    toast('View Changed', P.third ? 'Third person — the Wick-Keeper walks before you.' : 'First person.', '');
  }
}
function onKeyUp(e) { G.keys.delete(e.code); }

function bindTouch() {
  const joy = UI['joystick'], knob = UI['joystick-knob'];
  if (joy) {
    let jid = null, jcx = 0, jcy = 0;
    joy.addEventListener('pointerdown', (e) => {
      if (G.mode !== 'playing') return;
      jid = e.pointerId;
      const r = joy.getBoundingClientRect();
      jcx = r.left + r.width / 2; jcy = r.top + r.height / 2;
      try { joy.setPointerCapture(jid); } catch (err) { /* ignore */ }
      e.preventDefault();
    });
    window.addEventListener('pointermove', (e) => {
      if (jid === null || e.pointerId !== jid) return;
      const max = 46;
      let dx = e.clientX - jcx, dy = e.clientY - jcy;
      const m = Math.hypot(dx, dy);
      if (m > max) { dx = (dx / m) * max; dy = (dy / m) * max; }
      if (knob) knob.style.transform = `translate(${dx}px, ${dy}px)`;
      G.touch.x = dx / max; G.touch.y = -dy / max;
      G.touch.sprint = Math.hypot(dx, dy) > max * 0.92;
    });
    const endJ = (e) => {
      if (jid === null || e.pointerId !== jid) return;
      jid = null;
      if (knob) knob.style.transform = '';
      G.touch.x = 0; G.touch.y = 0; G.touch.sprint = false;
    };
    window.addEventListener('pointerup', endJ);
    window.addEventListener('pointercancel', endJ);
  }
  document.querySelectorAll('[data-touch]').forEach((b) => {
    const act = b.dataset.touch;
    b.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (G.mode !== 'playing' || P.dead) return;
      if (act === 'attack') { G.lmb = true; startAttack(); }
      else if (act === 'interact') doInteract();
      else if (act === 'dodge') startDodge();
      else if (act === 'herb') eatHerb();
      else if (act === 'block') G.touch.block = true;
      else if (act === 'ward') G.touch.ward = true;
    });
    const up = () => {
      if (act === 'block') G.touch.block = false;
      else if (act === 'ward') G.touch.ward = false;
      else if (act === 'attack') G.lmb = false;
    };
    b.addEventListener('pointerup', up);
    b.addEventListener('pointercancel', up);
    b.addEventListener('pointerleave', up);
  });
  // drag-to-look on the canvas
  const cvs = renderer.domElement;
  let lookId = null;
  cvs.addEventListener('touchstart', (e) => {
    if (G.mode !== 'playing' || lookId !== null) return;
    const t = e.changedTouches[0];
    lookId = t.identifier;
    G.touch.lx = t.clientX; G.touch.ly = t.clientY;
  }, { passive: true });
  cvs.addEventListener('touchmove', (e) => {
    if (G.mode !== 'playing' || lookId === null) return;
    for (const t of e.changedTouches) {
      if (t.identifier !== lookId) continue;
      const dx = t.clientX - G.touch.lx, dy = t.clientY - G.touch.ly;
      G.touch.lx = t.clientX; G.touch.ly = t.clientY;
      P.yaw -= dx * 0.006;
      P.pitch = clamp(P.pitch - dy * 0.005, -1.3, 1.3);
    }
  }, { passive: true });
  const endLook = (e) => {
    for (const t of e.changedTouches) if (t.identifier === lookId) lookId = null;
  };
  cvs.addEventListener('touchend', endLook, { passive: true });
  cvs.addEventListener('touchcancel', endLook, { passive: true });
}

function bindUI() {
  UI['start-btn'].addEventListener('click', () => startGame(false));
  UI['continue-btn'].addEventListener('click', () => startGame(true));
  UI['dialog-close'].addEventListener('click', () => closeDialog());
  UI['journal-close'].addEventListener('click', () => closeJournal());
  UI['map-close'].addEventListener('click', () => closeMap());
  UI['resume-btn'].addEventListener('click', () => closePause());
  UI['pause-journal-btn'].addEventListener('click', () => openJournal('paused'));
  UI['pause-map-btn'].addEventListener('click', () => openMap('paused'));
  UI['pause-save-btn'].addEventListener('click', () => saveGame(false));
  UI['pause-mute-btn'].addEventListener('click', () => {
    audio.setMuted(!audio.muted);
    UI['pause-mute-btn'].textContent = 'Sound: ' + (audio.muted ? 'Off' : 'On');
  });
  UI['pause-view-btn'].addEventListener('click', () => {
    P.third = !P.third;
    updateViewMode();
    UI['pause-view-btn'].textContent = 'View: ' + (P.third ? 'Third Person' : 'First Person');
  });
  UI['pause-title-btn'].addEventListener('click', () => { saveGame(true); exitLock(); location.reload(); });
  UI['ritual-close'].addEventListener('click', () => closeRitual());
  UI['ending-continue'].addEventListener('click', () => {
    hideEl('ending');
    if (G.mode === 'ending') { G.mode = 'playing'; requestLock(); }
  });
  UI['ending-title-btn'].addEventListener('click', () => { exitLock(); location.reload(); });
  UI['death-btn'].addEventListener('click', () => rekindle());

  // clicking the dim backdrop of overlays closes them
  for (const [id, fn] of [['journal', closeJournal], ['map-screen', closeMap]]) {
    UI[id].addEventListener('mousedown', (e) => { if (e.target === UI[id]) fn(); });
  }

  const cvs = renderer.domElement;
  cvs.addEventListener('mousedown', onCanvasMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  window.addEventListener('mousemove', onMouseMove);
  cvs.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement === cvs) { G.lockAt = performance.now(); return; }
    if (G.started && G.mode === 'playing' && !G.isTouch) {
      const at = performance.now();
      setTimeout(() => {
        if (G.started && G.mode === 'playing' && !document.pointerLockElement && performance.now() - at >= 45) openPause();
      }, 60);
    }
  });
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', () => { G.keys.clear(); G.lmb = false; G.blockHeld = false; G.touch.x = 0; G.touch.y = 0; G.touch.block = false; G.touch.ward = false; G.touch.sprint = false; });
  window.addEventListener('resize', onResize);
  bindTouch();
}

function onResize() {
  if (!renderer || !camera) return;
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  renderer.setPixelRatio(G.software ? 0.62 : Math.min(window.devicePixelRatio || 1, 2));
}

// ---------- ambient world animation ----------
function updateNPCs(dt) {
  for (const n of G.npcs) {
    n.phase += dt;
    const g = n.group;
    const dx = P.x - n.x, dz = P.z - n.z;
    const d = Math.hypot(dx, dz);
    let target = n.baseYaw;
    if (G.started && d < 7.5 && !P.dead && (G.mode === 'playing' || G.mode === 'dialog')) target = Math.atan2(dx, dz);
    g.rotation.y = angLerp(g.rotation.y, target, 1 - Math.exp(-dt * 2.6));
    if (n.parts.head) n.parts.head.rotation.y = Math.sin(n.phase * 0.7) * 0.16 + Math.sin(n.phase * 0.31) * 0.08;
    if (n.parts.armL) n.parts.armL.rotation.x = -0.12 + Math.sin(n.phase * 0.9) * 0.05;
    if (n.parts.armR && !n.parts.weapon) n.parts.armR.rotation.x = -0.12 + Math.sin(n.phase * 1.05 + 1.3) * 0.05;
    if (n.parts.torso) n.parts.torso.position.y = 1.26 + Math.sin(n.phase * 1.3) * 0.012;
  }
}
function updateBoats(dt) {
  const t = G.time;
  for (const b of G.boats) {
    b.group.position.y = b.baseY + Math.sin(t * 0.9 + b.phase) * 0.07;
    b.group.rotation.z = Math.sin(t * 0.7 + b.phase) * 0.045;
    b.group.rotation.x = Math.sin(t * 0.55 + b.phase * 1.3) * 0.03;
  }
}

function updateMenuCamera(dt) {
  G.menuT += dt;
  const a = G.menuT * 0.035 + 0.6;
  const rad = 44 + Math.sin(G.menuT * 0.09) * 5;
  const cx = 0, cz = -22;
  const h = 13.5 + Math.sin(G.menuT * 0.07) * 2.2;
  camera.position.set(cx + Math.cos(a) * rad, h, cz + Math.sin(a) * rad);
  camera.lookAt(cx, 6.4, cz - 6);
  camera.fov = 58;
  camera.updateProjectionMatrix();
  _v1.set(cx, 6.4, cz - 6).sub(camera.position).normalize();
  menuLook.x = _v1.x; menuLook.y = _v1.y; menuLook.z = _v1.z;
}

// ============================================================
//  Main loop & boot
// ============================================================
let _hasShownIntroHint = false;
function frame(now) {
  requestAnimationFrame(frame);
  if (!G.last) G.last = now;
  let dt = (now - G.last) / 1000;
  G.last = now;
  if (!(dt > 0)) dt = 0.016;
  if (dt > 0.08) dt = 0.08;
  G.dt = dt;
  G.time += dt;

  if (!G.started) {
    updateMenuCamera(dt);
    updateNPCs(dt);
    updateBoats(dt);
    world.update(dt, G.time, { flags: S.flags, wickLit: false, gray: 0.1, focus: camera.position, lookDir: menuLook, wick: 0 });
    renderer.render(world.scene, camera);
    return;
  }

  const playing = G.mode === 'playing';
  if (playing) {
    S.stats.playtime = (S.stats.playtime || 0) + dt;
    updatePlayer(dt);
    updateEnemies(dt);
  }
  updateNPCs(dt);
  updateBoats(dt);

  if (playing) {
    updateInteract();
    if (G.lmb && !P.attack && !P.dead) startAttack();
    G.autosaveT += dt;
    if (G.autosaveT > 30) { G.autosaveT = 0; saveGame(true); }
  }

  updateCamera(dt, !G.camReady);
  G.camReady = true;
  updateViewModel(dt);

  if (G.mode !== 'menu') {
    updateCompass();
    G.locClock += dt;
    if (G.locClock > 0.22) { G.locClock = 0; scanLocation(); }
    G.questClock += dt;
    if (G.questClock > 0.35) {
      G.questClock = 0;
      updateQuestUI();
      if (G.mode === 'map') { drawMap(); updateMapInfo(); }
    }
    updateHud();
  }

  const cp = Math.cos(P.pitch), sp = Math.sin(P.pitch);
  const look = { x: -Math.sin(P.yaw) * cp, y: sp, z: -Math.cos(P.yaw) * cp };
  const wickLit = !P.dead && P.wick > 0.5;
  world.update(dt, G.time, { flags: S.flags, wickLit, gray: P.gray, focus: camera.position, lookDir: look, wick: clamp(P.wick / 100, 0, 1) });
  audio.update(dt, { wind: world.runtime.wind, gray: P.gray, nearFire: (playing && P.nearFire) ? 1 : 0 });
  renderer.render(world.scene, camera);
}

function init() {
  cacheUI();
  G.isTouch = (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) || ('ontouchstart' in window);
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  } catch (err) {
    UI['start-status'].textContent = 'This tale needs WebGL to kindle the world.';
    return;
  }
  G.renderer = renderer;
  // Software rasterisers (SwiftShader / llvmpipe) get a lighter profile so the tale stays playable.
  try {
    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    G.gpu = String(dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) || '');
    G.software = /swiftshader|llvmpipe|software|swangle|basic render/i.test(G.gpu);
  } catch (err) { G.software = false; G.gpu = ''; }
  renderer.setPixelRatio(G.software ? 0.62 : Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(innerWidth, innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = !G.software;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.className = 'three-canvas';
  renderer.domElement.setAttribute('aria-label', 'The Cairn and the Candle — game view');
  document.getElementById('app').prepend(renderer.domElement);

  world = new World(renderer);
  G.world = world;
  camera = world.camera;
  camera.rotation.order = 'YXZ';
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  world.scene.add(camera);

  audio = new AudioEngine();
  G.audio = audio;

  G.viewmodel = createViewModel(camera, world.M);
  G.viewmodel.swordPivot.scale.setScalar(0.88);
  G.viewmodel.shieldPivot.scale.setScalar(0.8);
  const pv = buildHumanoid({ hood: true, cloak: 0x3f4a56, tunic: 0x6f624f, beard: 0x4e3b2c, weapon: 'sword', shield: true, shieldColor: 0x6a3b2f, scale: 1.0 });
  world.scene.add(pv.group);
  G.avatar = pv;

  spawnEnemies();
  spawnNPCs();
  spawnBoats();
  buildMapBase();
  initCompass();
  bindUI();
  updateViewMode();

  UI['start-status'].textContent = 'The world is ready.';
  UI['start-btn'].hidden = false;
  UI['start-btn'].textContent = hasSave() ? 'New Journey' : 'Begin the Journey';
  if (hasSave()) UI['continue-btn'].classList.remove('hidden');

  G.mode = 'menu';
  window.__cairn = { G, P, world, camera, get S() { return S; } };
  requestAnimationFrame(frame);
}

init();
