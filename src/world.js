// The world of Aureliaen: terrain, sea, sky, seasons, weather and landmarks.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';
import {
  WORLD, LOUGH, PLACES, ISLAND_LABELS, heightAt, groundY, terrainSlope, inLough, inLoughIce, smoothstep, clamp, lerp, fbm, mulberry32, valueNoise,
} from './terrain.js';
import { makeTextures, makeMaterials, Batch, box, cyl, cone, sphere, plane, dodeca, ico, gableRoofGeo, rotXZ, scaleUV } from './gfx.js';
import { buildLandmarks } from './landmarks.js';

const SKY_VERT = /* glsl */`
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 mv = viewMatrix * vec4(position + cameraPosition, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_Position.z = gl_Position.w;
}`;
const SKY_FRAG = /* glsl */`
uniform vec3 uZenith, uHorizon, uGround, uSunColor, uCloudDark, uCloudLight, uSunDir;
uniform float uTime, uCloudCover, uSunGlow;
varying vec3 vDir;
float hash21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123); }
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(hash21(i), hash21(i+vec2(1.0,0.0)), f.x), mix(hash21(i+vec2(0.0,1.0)), hash21(i+vec2(1.0,1.0)), f.x), f.y);
}
float fbm3(vec2 p){
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.03 + vec2(17.1, 9.2); a *= 0.5; }
  return s;
}
void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 col = mix(uHorizon, uZenith, pow(clamp(h, 0.0, 1.0), 0.58));
  col = mix(col, uGround, smoothstep(0.0, -0.22, h));
  float sd = max(dot(d, normalize(uSunDir)), 0.0);
  col += uSunColor * (pow(sd, 520.0) * 2.6 + pow(sd, 18.0) * 0.30 * uSunGlow + pow(sd, 3.0) * 0.07 * uSunGlow);
  float horizon = smoothstep(-0.02, 0.22, h);
  vec2 uv = d.xz / (abs(d.y) + 0.24) * 1.25 + vec2(uTime * 0.004, uTime * 0.0015);
  float n = fbm3(uv * 0.86);
  float n2 = fbm3(uv * 2.2 + vec2(3.1, 7.7) + uTime * 0.006);
  float c = smoothstep(0.66 - uCloudCover * 0.42, 0.90 - uCloudCover * 0.30, n * 0.72 + n2 * 0.28);
  vec3 cloudCol = mix(uCloudDark, uCloudLight, clamp(pow(sd, 2.2) * 0.55 + (1.0 - n) * 0.35, 0.0, 1.0));
  cloudCol = mix(cloudCol, uHorizon, (1.0 - horizon) * 0.35);
  col = mix(col, cloudCol, c * horizon * 0.92);
  col = mix(col, uHorizon, (1.0 - smoothstep(0.0, 0.26, abs(h))) * 0.42);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const WATER_VERT = /* glsl */`
varying vec3 vWorld;
#include <fog_pars_vertex>
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const WATER_FRAG = /* glsl */`
uniform vec3 uDeep, uShallow, uHorizon, uZenith, uSunColor, uSunDir;
uniform float uTime, uIce;
varying vec3 vWorld;
#include <fog_pars_fragment>
void main() {
  vec2 p = vWorld.xz;
  float t = uTime;
  float a = sin(p.x * 0.115 + p.y * 0.07 + t * 0.7);
  float b = sin(p.y * 0.162 - p.x * 0.055 - t * 0.52);
  float c = sin((p.x + p.y) * 0.31 + t * 1.15);
  float d = sin((p.x - p.y * 1.4) * 0.57 - t * 1.4);
  float dx = cos(p.x * 0.115 + p.y * 0.07 + t * 0.7) * 0.115 + cos(p.y * 0.162 - p.x * 0.055 - t * 0.52) * -0.055 + cos((p.x + p.y) * 0.31 + t * 1.15) * 0.31 * 0.55 + cos((p.x - p.y * 1.4) * 0.57 - t * 1.4) * 0.57 * 0.32;
  float dz = cos(p.x * 0.115 + p.y * 0.07 + t * 0.7) * 0.07 + cos(p.y * 0.162 - p.x * 0.055 - t * 0.52) * 0.162 + cos((p.x + p.y) * 0.31 + t * 1.15) * 0.31 * 0.55 - cos((p.x - p.y * 1.4) * 0.57 - t * 1.4) * 0.57 * 0.45;
  float ripple = 0.24 + 0.16 * (1.0 - uIce);
  vec3 n = normalize(vec3(-dx * ripple, 1.0, -dz * ripple));
  vec3 viewDir = normalize(cameraPosition - vWorld);
  float fres = pow(1.0 - max(dot(n, viewDir), 0.0), 3.0);
  vec3 r = reflect(-viewDir, n);
  vec3 refl = mix(uHorizon, uZenith, smoothstep(0.0, 0.58, clamp(r.y, 0.0, 1.0)));
  vec3 col = mix(uDeep, uShallow, clamp(0.36 + 0.2 * a + 0.12 * b + 0.06 * c, 0.0, 1.0));
  col = mix(col, refl, clamp(fres * 0.72 + 0.08, 0.0, 0.9));
  vec3 sd = normalize(uSunDir);
  float spec = pow(max(dot(r, sd), 0.0), 120.0);
  col += uSunColor * spec * 2.2 * (1.0 - uIce * 0.7);
  float foam = smoothstep(0.93, 1.0, 0.5 + 0.5 * sin(p.x * 0.47 + c * 1.4) * sin(p.y * 0.39 - b * 1.2 + t * 0.6));
  col = mix(col, vec3(0.80, 0.84, 0.83), foam * 0.28 * (1.0 - uIce));
  vec3 iceCol = mix(vec3(0.36, 0.45, 0.50), vec3(0.73, 0.81, 0.84), smoothstep(-0.5, 0.8, a * 0.45 + b * 0.45 + c * 0.1));
  col = mix(col, iceCol, uIce * 0.84);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

const PARTICLE_VERT = /* glsl */`
attribute float aSize;
attribute float aAlpha;
uniform float uPixelRatio;
varying float vAlpha;
void main() {
  vAlpha = aAlpha;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = aSize * uPixelRatio * (280.0 / max(1.0, -mv.z));
  gl_Position = projectionMatrix * mv;
}`;
const PARTICLE_FRAG = /* glsl */`
uniform sampler2D uMap;
uniform vec3 uColor;
varying float vAlpha;
void main() {
  float a = texture2D(uMap, gl_PointCoord).a * vAlpha;
  if (a < 0.004) discard;
  gl_FragColor = vec4(uColor, a);
}`;

class ParticlePool {
  constructor(scene, tex, max, { additive = false, color = 0xffffff, pixelRatio = 1 } = {}) {
    this.max = max; this.cursor = 0;
    this.pos = new Float32Array(max * 3);
    this.size = new Float32Array(max);
    this.alpha = new Float32Array(max);
    this.parts = new Array(max).fill(null).map(() => ({ active: false }));
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1));
    g.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1));
    const m = new THREE.ShaderMaterial({
      uniforms: { uMap: { value: tex }, uColor: { value: new THREE.Color(color) }, uPixelRatio: { value: pixelRatio } },
      vertexShader: PARTICLE_VERT, fragmentShader: PARTICLE_FRAG,
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.points = new THREE.Points(g, m);
    this.points.frustumCulled = false;
    this.points.renderOrder = additive ? 6 : 5;
    scene.add(this.points);
    this.geo = g;
  }
  spawn(o) {
    const p = this.parts[this.cursor];
    this.cursor = (this.cursor + 1) % this.max;
    p.active = true;
    p.x = o.x; p.y = o.y; p.z = o.z;
    p.vx = o.vx || 0; p.vy = o.vy || 0; p.vz = o.vz || 0;
    p.age = 0; p.life = o.life || 2;
    p.s0 = o.size0 ?? 0.5; p.s1 = o.size1 ?? 1.5;
    p.a = o.alpha ?? 0.6;
    p.drag = o.drag ?? 0.5; p.grav = o.grav ?? 0; p.sway = o.sway ?? 0; p.seed = Math.random() * 10;
  }
  update(dt) {
    for (let i = 0; i < this.max; i++) {
      const p = this.parts[i];
      if (!p.active) { this.alpha[i] = 0; this.size[i] = 0; continue; }
      p.age += dt;
      const k = p.age / p.life;
      if (k >= 1) { p.active = false; this.alpha[i] = 0; this.size[i] = 0; continue; }
      const drag = Math.exp(-p.drag * dt);
      p.vx *= drag; p.vz *= drag; p.vy = p.vy * drag + p.grav * dt;
      p.x += (p.vx + Math.sin(p.age * 1.3 + p.seed + p.y * 0.2) * p.sway) * dt;
      p.y += p.vy * dt; p.z += (p.vz + Math.cos(p.age * 1.1 + p.seed) * p.sway) * dt;
      const fadeIn = Math.min(1, k * 7), fadeOut = 1 - smoothstep(0.45, 1, k);
      this.pos[i * 3] = p.x; this.pos[i * 3 + 1] = p.y; this.pos[i * 3 + 2] = p.z;
      this.size[i] = lerp(p.s0, p.s1, Math.sqrt(k));
      this.alpha[i] = p.a * fadeIn * fadeOut;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.aSize.needsUpdate = true;
    this.geo.attributes.aAlpha.needsUpdate = true;
  }
}

const PROFILES = {
  1: {
    name: 'Autumn-to-Freeze', season: 0.0,
    zenith: 0x3d5069, horizon: 0xd9a97c, ground: 0x2c2e30, cloudDark: 0x555661, cloudLight: 0xffd7aa,
    sunColor: 0xffd0a0, sunInt: 3.0, sunDir: [-0.68, 0.17, -0.42], hemiSky: 0x9db8d4, hemiGround: 0x4d4338, hemiInt: 0.9,
    fogColor: 0xb6a695, fogDensity: 0.0078, exposure: 1.02,
    waterDeep: 0x0b2028, waterShallow: 0x385755, waterIce: 0.0, cloudCover: 0.58, sunGlow: 0.9,
    wind: 0.5, snow: 0.0, leaves: 0.8, fogBanks: 0.45, blizzard: 0.15,
  },
  2: {
    name: 'Deep Winter', season: 1.0,
    zenith: 0x2c3c50, horizon: 0xb5c1cc, ground: 0x394147, cloudDark: 0x4d5763, cloudLight: 0xe5eaee,
    sunColor: 0xdfe9f5, sunInt: 1.55, sunDir: [-0.34, 0.36, -0.52], hemiSky: 0xbccbdb, hemiGround: 0x6c7682, hemiInt: 1.12,
    fogColor: 0xb8c3cb, fogDensity: 0.0115, exposure: 0.96,
    waterDeep: 0x13232d, waterShallow: 0x465b65, waterIce: 0.68, cloudCover: 0.92, sunGlow: 0.25,
    wind: 0.95, snow: 1.0, leaves: 0.0, fogBanks: 0.9, blizzard: 1.0,
  },
  3: {
    name: 'The Sea of Fog', season: 1.0,
    zenith: 0x2f4559, horizon: 0xc9cdc8, ground: 0x374249, cloudDark: 0x5b6670, cloudLight: 0xf4efe4,
    sunColor: 0xe9eef2, sunInt: 1.9, sunDir: [0.38, 0.3, -0.52], hemiSky: 0xb8c8d8, hemiGround: 0x6b7680, hemiInt: 1.04,
    fogColor: 0xb7c1c7, fogDensity: 0.0095, exposure: 1.0,
    waterDeep: 0x0f252f, waterShallow: 0x4a676f, waterIce: 0.5, cloudCover: 0.8, sunGlow: 0.55,
    wind: 1.0, snow: 0.35, leaves: 0.0, fogBanks: 0.95, blizzard: 0.75,
  },
  4: {
    name: 'The Cairn and the Candle', season: 0.55,
    zenith: 0x242d3d, horizon: 0xd39067, ground: 0x2c2e35, cloudDark: 0x3c404e, cloudLight: 0xf3c69b,
    sunColor: 0xffb985, sunInt: 2.35, sunDir: [-0.62, 0.15, -0.5], hemiSky: 0x8f9cb5, hemiGround: 0x4b4348, hemiInt: 0.86,
    fogColor: 0x98949b, fogDensity: 0.0108, exposure: 1.0,
    waterDeep: 0x12212a, waterShallow: 0x47565d, waterIce: 0.36, cloudCover: 0.85, sunGlow: 0.75,
    wind: 1.1, snow: 0.55, leaves: 0.0, fogBanks: 1.0, blizzard: 0.8,
  },
  spring: {
    name: 'The Quiet Dawn', season: 0.0,
    zenith: 0x3a5879, horizon: 0xe6c79c, ground: 0x37403a, cloudDark: 0x6b707c, cloudLight: 0xffe8cb,
    sunColor: 0xffd9a9, sunInt: 2.75, sunDir: [-0.52, 0.3, -0.5], hemiSky: 0xaac3dd, hemiGround: 0x5a5948, hemiInt: 0.95,
    fogColor: 0xbfc0b4, fogDensity: 0.007, exposure: 1.05,
    waterDeep: 0x0d2a33, waterShallow: 0x4b7476, waterIce: 0.0, cloudCover: 0.55, sunGlow: 0.85,
    wind: 0.6, snow: 0.0, leaves: 0.5, fogBanks: 0.25, blizzard: 0.1,
  },
};

const colCache = {};
function C(hex) { return colCache[hex] || (colCache[hex] = new THREE.Color(hex)); }
function v3(a) { return new THREE.Vector3(a[0], a[1], a[2]).normalize(); }

export class World {
  constructor(renderer) {
    this.renderer = renderer;
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(PROFILES[1].fogColor, PROFILES[1].fogDensity);
    this.scene.background = new THREE.Color(PROFILES[1].fogColor);
    this.camera = new THREE.PerspectiveCamera(68, innerWidth / innerHeight, 0.1, 1100);
    this.camera.position.set(-100, 20, 80);
    this.camera.rotation.order = 'YXZ';
    this.T = makeTextures();
    this.M = makeMaterials(this.T);
    this.batch = new Batch();
    this.colliders = [];
    this.fires = [];
    this.beacons = [];
    this.litFlags = {};
    this.beaconLit = { 1: false, 2: false, 3: false };
    this.refs = { bannerPos: [], chimneys: [], docks: [], waystonePoints: {}, beaconPoints: {}, oathPositions: {}, ashSpots: [] };
    this.act = 1; this.profile = PROFILES[1]; this.ending = false;
    this.gray = 0; this.lit = false; this.wick = 0.6; this.time = 0;
    this.runtime = {
      zenith: new THREE.Color(), horizon: new THREE.Color(), ground: new THREE.Color(), cloudDark: new THREE.Color(), cloudLight: new THREE.Color(),
      sunColor: new THREE.Color(), hemiSky: new THREE.Color(), hemiGround: new THREE.Color(), fogColor: new THREE.Color(),
      sunDir: new THREE.Vector3(), waterDeep: new THREE.Color(), waterShallow: new THREE.Color(), waterIce: 0, fogDensity: 0.01,
      sunInt: 2, hemiInt: 1, exposure: 1, cloudCover: 0.6, sunGlow: 0.6, wind: 0.5, snow: 0, leaves: 0, fogBanks: 0.5, blizzard: 0.2,
    };
    this._buildTerrain();
    this._buildWaterAndSky();
    this._buildLoughIce();
    this._buildLandmarks();
    this._buildFlora();
    this._buildParticlesAndWeather();
    this._buildLights();
    this._buildPackIce();
    this.applySeason(1, true);
    this.setAct(1, true);
  }
  _buildTerrain() {
    const size = WORLD.half * 2, seg = 214;
    const geo = new THREE.PlaneGeometry(size, size, seg, seg);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position, n = pos.count;
    for (let i = 0; i < n; i++) {
      pos.setY(i, heightAt(pos.getX(i), pos.getZ(i)));
    }
    geo.computeVertexNormals();
    const nor = geo.attributes.normal;
    const col = new Float32Array(n * 3);
    this._terrainNat = new Float32Array(n * 3);
    this._terrainSnow = new Float32Array(n * 3);
    this._terrainSnowW = new Float32Array(n);
    this._terrainPatch = new Float32Array(n);
    const tc = new THREE.Color();
    const cGrassA = new THREE.Color(0x44502f), cGrassB = new THREE.Color(0x64603a), cMoor = new THREE.Color(0x6a5644);
    const cHeath = new THREE.Color(0x5e4652), cSand = new THREE.Color(0x9b8b6c), cMud = new THREE.Color(0x3d3c31), cRock = new THREE.Color(0x6c6e6d), cRockDark = new THREE.Color(0x4d5052), cPeak = new THREE.Color(0xaeb6bc);
    const cSnowA = new THREE.Color(0xd9e1e6), cSnowB = new THREE.Color(0xafbcc6);
    for (let i = 0; i < n; i++) {
      const x = pos.getX(i), z = pos.getZ(i), h = pos.getY(i);
      const ny = nor.getY(i), slope = 1 - ny;
      const n1 = fbm(x * 0.036 + 3.1, z * 0.036 - 7.7, 3);
      const n2 = fbm(x * 0.11 - 5.0, z * 0.11 + 2.0, 2);
      const n3 = fbm(x * 0.07 + 11.0, z * 0.07 + 4.0, 2);
      if (h < 0.25) {
        tc.copy(cMud).lerp(cSand, clamp(0.35 + n2 * 0.4, 0, 1));
      } else {
        tc.copy(cGrassA).lerp(cGrassB, clamp(n1 * 1.25 - 0.1, 0, 1));
        tc.lerp(cMoor, clamp((n2 - 0.42) * 1.8, 0, 1) * 0.7);
        tc.lerp(cHeath, clamp((n3 - 0.56) * 2.4, 0, 1) * 0.55);
        tc.lerp(cSand, (1 - smoothstep(0.25, 1.5, h)) * 0.8);
        const rockW = smoothstep(0.2, 0.5, slope + (n2 - 0.5) * 0.15);
        tc.lerp(n2 > 0.55 ? cRockDark : cRock, rockW);
        const peakW = smoothstep(24, 33, h + (n1 - 0.5) * 8);
        tc.lerp(cPeak, peakW * 0.85);
      }
      this._terrainNat[i * 3] = tc.r; this._terrainNat[i * 3 + 1] = tc.g; this._terrainNat[i * 3 + 2] = tc.b;
      const sc = cSnowB.clone().lerp(cSnowA, clamp(0.4 + n2 * 0.6, 0, 1));
      this._terrainSnow[i * 3] = sc.r; this._terrainSnow[i * 3 + 1] = sc.g; this._terrainSnow[i * 3 + 2] = sc.b;
      const wSnow = clamp((1 - smoothstep(0.24, 0.52, slope)) * (0.72 + 0.28 * n1), 0, 1) * (h > 0.15 ? 1 : 0);
      this._terrainSnowW[i] = wSnow;
      this._terrainPatch[i] = clamp(0.35 + (n3 - 0.5) * 1.5 + (h - 8) * 0.025, 0, 1.2);
      col[i * 3] = tc.r; col[i * 3 + 1] = tc.g; col[i * 3 + 2] = tc.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
    this.terrainMat = mat;
    this.terrain = new THREE.Mesh(geo, mat);
    this.terrain.receiveShadow = true;
    this.terrain.frustumCulled = false;
    this.scene.add(this.terrain);
  }

  _applyTerrainColor(blend, spring) {
    const col = this.terrain.geometry.attributes.color;
    const a = col.array, nat = this._terrainNat, snow = this._terrainSnow, w = this._terrainSnowW, patch = this._terrainPatch;
    for (let i = 0; i < col.count; i++) {
      const k = w[i] * (blend > 0.8 || spring ? blend : blend * clamp(patch[i] * 1.15, 0.15, 1));
      a[i * 3] = nat[i * 3] * (1 - k) + snow[i * 3] * k;
      a[i * 3 + 1] = nat[i * 3 + 1] * (1 - k) + snow[i * 3 + 1] * k;
      a[i * 3 + 2] = nat[i * 3 + 2] * (1 - k) + snow[i * 3 + 2] * k;
    }
    col.needsUpdate = true;
  }

  _buildWaterAndSky() {
    const wgeo = new THREE.PlaneGeometry(1900, 1900, 1, 1);
    wgeo.rotateX(-Math.PI / 2);
    const wmat = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([
        THREE.UniformsLib.fog,
        {
          uDeep: { value: new THREE.Color(0x0b2028) }, uShallow: { value: new THREE.Color(0x385755) },
          uHorizon: { value: new THREE.Color(0xd9a97c) }, uZenith: { value: new THREE.Color(0x3d5069) },
          uSunColor: { value: new THREE.Color(0xffd0a0) }, uSunDir: { value: new THREE.Vector3(-0.6, 0.2, -0.4) },
          uTime: { value: 0 }, uIce: { value: 0 },
        },
      ]),
      vertexShader: WATER_VERT, fragmentShader: WATER_FRAG, fog: true,
    });
    this.water = new THREE.Mesh(wgeo, wmat);
    this.water.position.y = 0.02;
    this.water.frustumCulled = false;
    this.scene.add(this.water);

    const sgeo = new THREE.SphereGeometry(1, 32, 18);
    const smat = new THREE.ShaderMaterial({
      uniforms: {
        uZenith: { value: new THREE.Color(0x3d5069) }, uHorizon: { value: new THREE.Color(0xd9a97c) },
        uGround: { value: new THREE.Color(0x2c2e30) }, uSunColor: { value: new THREE.Color(0xffd0a0) },
        uCloudDark: { value: new THREE.Color(0x555661) }, uCloudLight: { value: new THREE.Color(0xffd7aa) },
        uSunDir: { value: new THREE.Vector3(-0.68, 0.17, -0.42) },
        uTime: { value: 0 }, uCloudCover: { value: 0.6 }, uSunGlow: { value: 0.8 },
      },
      vertexShader: SKY_VERT, fragmentShader: SKY_FRAG,
      depthTest: false, depthWrite: false, side: THREE.BackSide, fog: false,
    });
    this.sky = new THREE.Mesh(sgeo, smat);
    this.sky.frustumCulled = false; this.sky.renderOrder = -100;
    this.scene.add(this.sky);
  }

  _buildLoughIce() {
    const geo = new THREE.CircleGeometry(1, 56);
    geo.rotateX(-Math.PI / 2);
    scaleUV(geo, 3.2, 2.4);
    const mat = this.M.ice.clone();
    this.iceSheet = new THREE.Mesh(geo, mat);
    this.iceSheet.scale.set(LOUGH.rx + 1.6, 1, LOUGH.rz + 1.6);
    this.iceSheet.position.set(LOUGH.x, 0.14, LOUGH.z);
    this.iceSheet.receiveShadow = true;
    this.scene.add(this.iceSheet);
  }

  _buildLandmarks() {
    buildLandmarks({ batch: this.batch, M: this.M, colliders: this.colliders, fires: this.fires, beacons: this.beacons, refs: this.refs });
    this.staticRoot = new THREE.Group();
    this.batch.build(this.staticRoot, { cast: true, receive: true });
    this.scene.add(this.staticRoot);
    // boulders at harbour / high places to enforce a few colliders not covered by geometry
    this.docks = this.refs.docks;
  }

  _makeFlame(scale, kind = 'fire') {
    const group = new THREE.Group();
    const mkSprite = (map, color, sx, sy, opacity, order) => {
      const m = new THREE.SpriteMaterial({ map, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
      const s = new THREE.Sprite(m); s.scale.set(sx, sy, 1); s.renderOrder = order; return s;
    };
    const glow = mkSprite(this.T.glow, 0xff8a3c, 4.2 * scale, 4.2 * scale, 0.34, 3);
    const outer = mkSprite(this.T.flame, 0xffb060, 1.15 * scale, 1.95 * scale, 0.95, 7);
    const inner = mkSprite(this.T.flame, 0xfff0c2, 0.58 * scale, 1.3 * scale, 0.9, 8);
    outer.position.y = 0.92 * scale; inner.position.y = 0.72 * scale; glow.position.y = 0.75 * scale;
    group.add(glow, outer, inner);
    group.visible = false;
    this.scene.add(group);
    return { group, glow, outer, inner, scale, kind, seed: Math.random() * 20 };
  }

  _buildLights() {
    this.hemi = new THREE.HemisphereLight(0x9db8d4, 0x4d4338, 0.9);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xffd0a0, 3.0);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera;
    sc.left = -55; sc.right = 55; sc.top = 55; sc.bottom = -55; sc.near = 1; sc.far = 240;
    this.sun.shadow.bias = -0.0005; this.sun.shadow.normalBias = 0.055;
    this.sun.shadow.radius = 2.2;
    this.sunTarget = new THREE.Object3D();
    this.scene.add(this.sunTarget); this.sun.target = this.sunTarget;
    this.scene.add(this.sun);

    this.fireLights = [];
    for (let i = 0; i < 3; i++) {
      const l = new THREE.PointLight(0xff9a4a, 0, 26, 1.8);
      l.userData = { fire: null };
      this.scene.add(l); this.fireLights.push(l);
    }
    this.wickLight = new THREE.PointLight(0xffb35a, 0, 17, 1.8);
    this.scene.add(this.wickLight);

    this.fireFlames = this.fires.map((f) => {
      const fl = this._makeFlame(1.05 * f.scale, 'fire');
      fl.group.position.set(f.x, f.y - 0.35, f.z);
      fl.fire = f;
      return fl;
    });
    this.beaconFlames = {};
    for (const b of this.beacons) {
      const fl = this._makeFlame(2.05 * b.s, 'beacon');
      fl.group.position.set(b.x, b.y - 0.2, b.z);
      fl.beacon = b;
      this.beaconFlames[b.id] = fl;
    }
    this.oathFlames = {};
    for (const id of [1, 2, 3]) {
      const o = this.refs.oathPositions[id];
      if (!o) continue;
      const fl = this._makeFlame(0.95, 'oath');
      fl.group.position.set(o.brazierX, o.brazierY, o.brazierZ);
      this.oathFlames[id] = fl;
    }
  }

  _buildFlora() {
    const rng = mulberry32(90210);
    const leafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true });
    const barkBirch = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92 });
    const barkBrown = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.96 });
    const snowMat = new THREE.MeshStandardMaterial({ color: 0xe9eff2, roughness: 0.96, flatShading: true });
    const rockMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, flatShading: true });
    const grassMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, side: THREE.DoubleSide });
    const heathMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true });

    const tf = (g, p = [0, 0, 0], s = [1, 1, 1], r = [0, 0, 0]) => {
      g.scale(s[0], s[1], s[2]); g.rotateX(r[0]); g.rotateY(r[1]); g.rotateZ(r[2]); g.translate(p[0], p[1], p[2]); return g;
    };
    // trunk + foliage geometries, built around local ground origin
    const T = {};
    T.birch = {
      trunk: tf(new THREE.CylinderGeometry(0.12, 0.22, 4.8, 6), [0, 2.4, 0]),
      foliage: mergeGeometries([
        tf(new THREE.IcosahedronGeometry(1, 1), [0, 5.25, 0], [1.35, 1.12, 1.35]),
        tf(new THREE.IcosahedronGeometry(1, 1), [0.7, 4.55, 0.2], [1.05, 0.9, 1.05]),
        tf(new THREE.IcosahedronGeometry(1, 1), [-0.55, 5.85, -0.25], [1.0, 0.88, 1.0]),
        tf(new THREE.IcosahedronGeometry(1, 1), [-0.6, 4.45, 0.35], [0.85, 0.72, 0.85]),
      ]),
      trunkMat: barkBirch,
    };
    T.pine = {
      trunk: tf(new THREE.CylinderGeometry(0.17, 0.36, 6.0, 6), [0, 3.0, 0]),
      foliage: mergeGeometries([
        tf(new THREE.ConeGeometry(2.1, 3.2, 7), [0, 4.25, 0], [1, 1, 1], [0, 0.2, 0]),
        tf(new THREE.ConeGeometry(1.65, 2.8, 7), [0, 5.85, 0], [1, 1, 1], [0, 0.6, 0]),
        tf(new THREE.ConeGeometry(1.1, 2.3, 7), [0, 7.25, 0], [1, 1, 1], [0, 0.1, 0]),
      ]),
      snow: mergeGeometries([
        tf(new THREE.ConeGeometry(1.4, 1.05, 7), [0, 5.0, 0], [1, 1, 1], [0, 0.2, 0]),
        tf(new THREE.ConeGeometry(1.05, 0.95, 7), [0, 6.45, 0], [1, 1, 1], [0, 0.6, 0]),
        tf(new THREE.ConeGeometry(0.68, 0.85, 7), [0, 7.75, 0], [1, 1, 1], [0, 0.1, 0]),
      ]),
      trunkMat: barkBrown,
    };
    T.rowan = {
      trunk: mergeGeometries([
        tf(new THREE.CylinderGeometry(0.11, 0.21, 2.9, 5), [0, 1.45, 0]),
        tf(new THREE.CylinderGeometry(0.06, 0.1, 1.7, 5), [0.35, 3.0, 0.1], [1, 1, 1], [0.1, 0, -0.55]),
        tf(new THREE.CylinderGeometry(0.05, 0.09, 1.6, 5), [-0.3, 3.0, 0], [1, 1, 1], [0.15, 0, 0.6]),
      ]),
      foliage: mergeGeometries([
        tf(new THREE.IcosahedronGeometry(1, 1), [0, 4.0, 0], [1.45, 1.05, 1.35]),
        tf(new THREE.IcosahedronGeometry(1, 1), [0.95, 3.65, 0.25], [0.95, 0.8, 0.95]),
        tf(new THREE.IcosahedronGeometry(1, 1), [-0.9, 3.65, -0.2], [0.95, 0.82, 0.95]),
        tf(new THREE.IcosahedronGeometry(1, 1), [0.1, 4.75, -0.1], [0.9, 0.75, 0.9]),
      ]),
      trunkMat: barkBrown,
    };

    const exclusions = [
      [PLACES.monastery.x, PLACES.monastery.z, 22], [PLACES.dunGlas.x, PLACES.dunGlas.z, 26], [PLACES.beacon1.x, PLACES.beacon1.z, 10],
      [PLACES.watchtower.x, PLACES.watchtower.z, 12], [PLACES.waystone1.x, PLACES.waystone1.z, 7], [PLACES.bothy.x, PLACES.bothy.z, 12],
      [PLACES.glenWest.x, PLACES.glenWest.z, 22], [PLACES.glenEast.x, PLACES.glenEast.z, 21], [PLACES.wolfDen.x, PLACES.wolfDen.z, 11],
      [PLACES.rath.x, PLACES.rath.z, 14], [PLACES.waystone2.x, PLACES.waystone2.z, 7], [PLACES.aird.x, PLACES.aird.z, 25],
      [PLACES.airdDock.x, PLACES.airdDock.z, 8], [PLACES.forgeDock.x, PLACES.forgeDock.z, 9], [PLACES.forges.x, PLACES.forges.z, 20],
      [PLACES.beacon3.x, PLACES.beacon3.z, 9], [PLACES.wreck.x, PLACES.wreck.z, 10], [PLACES.torCamp.x, PLACES.torCamp.z, 13], [PLACES.tor.x, PLACES.tor.z, 20],
    ];
    const excluded = (x, z, pad = 0) => exclusions.some(([ex, ez, r]) => (x - ex) * (x - ex) + (z - ez) * (z - ez) < (r + pad) * (r + pad));
    const regionOf = (x, z) => {
      if (z <= -238) return 'tor';
      if (x > 8 && z <= -150) return 'forges';
      if (x > 65 && z <= -55) return 'aird';
      if (x < -70 && z > -35) return 'marches';
      if (x >= -78 && x <= 78 && z >= -138 && z <= 24) return 'glens';
      return 'wild';
    };
    const regionWeights = {
      marches: { birch: 0.18, pine: 0.35, rowan: 0.47, density: 0.72 },
      glens: { birch: 0.56, pine: 0.29, rowan: 0.15, density: 0.78 },
      aird: { birch: 0.2, pine: 0.35, rowan: 0.45, density: 0.45 },
      forges: { birch: 0.24, pine: 0.68, rowan: 0.08, density: 0.4 },
      tor: { birch: 0.25, pine: 0.4, rowan: 0.35, density: 0.1 },
      wild: { birch: 0.3, pine: 0.42, rowan: 0.28, density: 0.55 },
    };
    const caps = { birch: 190, pine: 165, rowan: 140 };
    const trees = { birch: [], pine: [], rowan: [] };
    let tries = 0;
    while (tries < 30000) {
      tries++;
      if (trees.birch.length >= caps.birch && trees.pine.length >= caps.pine && trees.rowan.length >= caps.rowan) break;
      const x = (rng() * 2 - 1) * 286, z = (rng() * 2 - 1) * 286;
      const h = heightAt(x, z);
      if (h < 2.3 || h > 30) continue;
      if (terrainSlope(x, z) > 0.62) continue;
      if (excluded(x, z)) continue;
      const reg = regionOf(x, z);
      const w = regionWeights[reg];
      if (rng() > w.density) continue;
      const roll = rng();
      const type = roll < w.birch ? 'birch' : roll < w.birch + w.pine ? 'pine' : 'rowan';
      if (trees[type].length >= caps[type]) continue;
      const s = (type === 'pine' ? 0.82 : 0.78) + rng() * 0.62;
      trees[type].push({ x, z, y: h - 0.15, s, yaw: rng() * Math.PI * 2, tone: rng(), tilt: (rng() - 0.5) * 0.08 });
    }
    this._treeStore = { trees, T, leafMat, snowMat, meshes: { birch: {}, pine: {}, rowan: {} } };
    const dummy = new THREE.Object3D();
    const c = new THREE.Color();
    for (const type of ['birch', 'pine', 'rowan']) {
      const list = trees[type], src = T[type];
      const trunk = new THREE.InstancedMesh(src.trunk, src.trunkMat, list.length);
      const foliage = new THREE.InstancedMesh(src.foliage, leafMat, list.length);
      let snow = null;
      if (src.snow) snow = new THREE.InstancedMesh(src.snow, snowMat, list.length);
      list.forEach((t, i) => {
        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(t.tilt, t.yaw, t.tilt * 0.6, 'YXZ'));
        dummy.position.set(t.x, t.y, t.z); dummy.quaternion.copy(q); dummy.scale.set(t.s, t.s, t.s); dummy.updateMatrix();
        trunk.setMatrixAt(i, dummy.matrix);
        foliage.setMatrixAt(i, dummy.matrix);
        if (snow) snow.setMatrixAt(i, dummy.matrix);
        if (type === 'birch') trunk.setColorAt(i, c.setHex(0xc9c1ae).offsetHSL(0, 0, (t.tone - 0.5) * 0.08));
        else trunk.setColorAt(i, c.setHex(type === 'pine' ? 0x5b4734 : 0x5d4d3d).offsetHSL(0, 0, (t.tone - 0.5) * 0.08));
        // every tree is a slim circle collider
        this.colliders.push({ type: 'circle', x: t.x, z: t.z, r: 0.42 * t.s });
      });
      trunk.instanceColor.needsUpdate = true;
      trunk.castShadow = true; trunk.receiveShadow = false; trunk.frustumCulled = false;
      foliage.castShadow = true; foliage.frustumCulled = false;
      this.scene.add(trunk, foliage);
      if (snow) { snow.castShadow = false; snow.frustumCulled = false; this.scene.add(snow); }
      this._treeStore.meshes[type] = { trunk, foliage, snow };
    }

    // ---------------- grass tufts ----------------
    const blades = [];
    for (let k = 0; k < 3; k++) {
      const g = new THREE.PlaneGeometry(0.17, 0.72, 1, 1);
      g.translate(0, 0.36, 0);
      g.rotateY(k * Math.PI / 3 + 0.2);
      g.rotateZ(k === 1 ? 0.1 : -0.07);
      blades.push(g);
    }
    const tuftGeo = mergeGeometries(blades);
    const grass = [], heath = [];
    tries = 0;
    while (grass.length < 8200 && tries < 40000) {
      tries++;
      const x = (rng() * 2 - 1) * 286, z = (rng() * 2 - 1) * 286;
      const h = heightAt(x, z);
      if (h < 0.8 || h > 34) continue;
      if (terrainSlope(x, z) > 0.55) continue;
      if (excluded(x, z, -7)) continue;
      grass.push({ x, z, y: h - 0.02, s: 0.75 + rng() * 0.8, yaw: rng() * 6.28, t: rng() });
    }
    tries = 0;
    const heathRegions = new Set(['marches', 'glens', 'wild', 'aird']);
    while (heath.length < 520 && tries < 14000) {
      tries++;
      const x = (rng() * 2 - 1) * 286, z = (rng() * 2 - 1) * 286;
      const h = heightAt(x, z);
      if (h < 2.2 || h > 26 || terrainSlope(x, z) > 0.4) continue;
      if (excluded(x, z, -5)) continue;
      if (!heathRegions.has(regionOf(x, z))) continue;
      heath.push({ x, z, y: h, s: 0.55 + rng() * 0.95, yaw: rng() * 6.28, t: rng() });
    }
    const grassMesh = new THREE.InstancedMesh(tuftGeo, grassMat, grass.length);
    grassMesh.frustumCulled = false; grassMesh.receiveShadow = true;
    grass.forEach((g, i) => {
      dummy.position.set(g.x, g.y, g.z); dummy.rotation.set(0, g.yaw, 0); dummy.scale.set(g.s, g.s * (0.85 + g.t * 0.35), g.s); dummy.updateMatrix();
      grassMesh.setMatrixAt(i, dummy.matrix);
    });
    this.scene.add(grassMesh);
    const heathGeo = new THREE.IcosahedronGeometry(0.42, 0);
    heathGeo.scale(1.15, 0.52, 1.15); heathGeo.translate(0, 0.26, 0);
    const heathMesh = new THREE.InstancedMesh(heathGeo, heathMat, heath.length);
    heathMesh.frustumCulled = false;
    heath.forEach((g, i) => {
      dummy.position.set(g.x, g.y, g.z); dummy.rotation.set(0, g.yaw, 0); dummy.scale.set(g.s, g.s, g.s); dummy.updateMatrix();
      heathMesh.setMatrixAt(i, dummy.matrix);
    });
    this.scene.add(heathMesh);
    this._grassStore = { grass, heath, meshes: { grass: grassMesh, heath: heathMesh } };

    // ---------------- rocks and sea stacks ----------------
    const rocks = [];
    tries = 0;
    while (rocks.length < 360 && tries < 12000) {
      tries++;
      const x = (rng() * 2 - 1) * 288, z = (rng() * 2 - 1) * 288;
      const h = heightAt(x, z);
      if (h < 0.5 || h > 38) continue;
      if (excluded(x, z, -3)) continue;
      const s = 0.35 + Math.pow(rng(), 2) * 2.0;
      rocks.push({ x, y: h + s * 0.25, z, s, sx: 0.7 + rng() * 0.7, sy: 0.55 + rng() * 0.55, sz: 0.7 + rng() * 0.7, ry: rng() * 6.28, rx: (rng() - 0.5) * 0.5, rz: (rng() - 0.5) * 0.5, t: rng(), sea: false });
    }
    const seaStacks = [
      [134, -152, 19, 7.0], [27, -152, 15, 5.2], [102, -139, 11, 4.2], [98, -207, 18, 6.0], [20, -191, 22, 6.5],
      [-44, -142, 12, 4.6], [152, -90, 14, 5.0], [70, -138, 9, 3.4], [42, -164, 10, 4.0], [128, -204, 16, 6.0], [8, -152, 8, 3.2], [-62, -122, 11, 4.4],
    ];
    for (const [x, z, hh, ww] of seaStacks) {
      rocks.push({ x, y: -3 + hh / 2, z, s: ww / 2, sx: 1.0, sy: hh / ww * 1.05, sz: 0.85, ry: rng() * 6.28, rx: (rng() - 0.5) * 0.14, rz: (rng() - 0.5) * 0.16, t: 0.3 + rng() * 0.2, sea: true });
    }
    const rockGeo = new THREE.DodecahedronGeometry(1, 0);
    const rockMesh = new THREE.InstancedMesh(rockGeo, rockMat, rocks.length);
    rockMesh.frustumCulled = false; rockMesh.castShadow = true; rockMesh.receiveShadow = true;
    rocks.forEach((r, i) => {
      dummy.position.set(r.x, r.y, r.z);
      dummy.rotation.set(r.rx, r.ry, r.rz);
      dummy.scale.set(r.s * r.sx, r.s * r.sy, r.s * r.sz);
      dummy.updateMatrix(); rockMesh.setMatrixAt(i, dummy.matrix);
      c.setHex(r.t > 0.6 ? 0x7e8384 : r.t > 0.3 ? 0x686c6d : 0x8a8a82).offsetHSL(0, 0, (r.t - 0.5) * 0.1);
      rockMesh.setColorAt(i, c);
    });
    this.scene.add(rockMesh);
    this._rockMesh = rockMesh;
  }

  _buildPackIce() {
    const rng = mulberry32(7719);
    const recs = [];
    const zones = [
      { x0: 40, x1: 148, z0: -178, z1: -70, n: 30 },
      { x0: -18, x1: 100, z0: -246, z1: -176, n: 20 },
      { x0: -52, x1: 55, z0: -292, z1: -228, n: 10 },
    ];
    for (const zn of zones) {
      let guard = 0;
      while (recs.length < zones.slice(0, zones.indexOf(zn) + 1).reduce((a, b) => a + b.n, 0) && guard < 2000) {
        guard++;
        const x = lerp(zn.x0, zn.x1, rng()), z = lerp(zn.z0, zn.z1, rng());
        if (heightAt(x, z) > -2.2) continue;
        if (Math.hypot(x - PLACES.airdDock.x, z - (PLACES.airdDock.z - 12)) < 12) continue;
        if (Math.hypot(x - PLACES.forgeDock.x, z - (PLACES.forgeDock.z - 10)) < 11) continue;
        recs.push({ x, z, sx: 1.6 + rng() * 4.2, sz: 1.1 + rng() * 3.0, yaw: rng() * 6.28, phase: rng() * 6.28, tone: rng() });
      }
    }
    const geo = new THREE.CylinderGeometry(1, 1.08, 0.3, 7);
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.34, metalness: 0.02 });
    const mesh = new THREE.InstancedMesh(geo, mat, recs.length);
    mesh.frustumCulled = false; mesh.receiveShadow = true;
    const c = new THREE.Color();
    recs.forEach((r, i) => mesh.setColorAt(i, c.setHex(r.tone > 0.5 ? 0xd6e2e5 : 0xb9cdd4)));
    mesh.instanceColor.needsUpdate = true;
    this.scene.add(mesh);
    this._packStore = { mesh, recs, dummy: new THREE.Object3D() };
  }

  applySeason(act, instant = false) {
    const mode = this.ending ? 'spring' : (['autumn', 'winter', 'winter', 'thaw'][Math.max(0, Math.min(3, act - 1))]);
    this._seasonMode = mode;
    const blend = { autumn: 0.1, winter: 1.0, thaw: 0.5, spring: 0.0 }[mode];
    this._applyTerrainColor(blend, mode === 'spring');
    const palettes = {
      autumn: { birch: [0xd9a441, 0xcb7f2e, 0xb9a24d, 0xe0b354], pine: [0x2e4b35, 0x375640, 0x294431, 0x3d5b44], rowan: [0xc86f2d, 0xb9592a, 0xd08a3a, 0xbf6428], grass: [0x7f7f47, 0x667040, 0x958650, 0x596539, 0x8a7c4b], heath: [0x84507e, 0x966090, 0x6d4269, 0x8e5a70] },
      winter: { birch: [0x9c8e7b, 0x8d8277, 0xa39886, 0x86807a], pine: [0x415c58, 0x4c6762, 0x38524f, 0x536b66], rowan: [0x84756b, 0x796c64, 0x8f8074, 0x6f665f], grass: [0xb4ab8e, 0x9e9986, 0xc4b99b, 0x8f8c7e, 0xaaa083], heath: [0x6c6268, 0x5d565d, 0x75696f, 0x665c60] },
      thaw: { birch: [0xa59448, 0xba8d44, 0x91944f, 0xb28e4e], pine: [0x3a5a41, 0x45664c, 0x34523b, 0x4a6a50], rowan: [0x9a7a52, 0x8c6e4b, 0xa18157, 0x866b4d], grass: [0x838653, 0x6d774d, 0x99935e, 0x667147, 0x8a8656], heath: [0x7d5d80, 0x8d6a8d, 0x6e5472, 0x826380] },
      spring: { birch: [0x94ad58, 0x7fa24f, 0xa8b365, 0x6f984b], pine: [0x35573c, 0x3f6245, 0x315239, 0x476b4c], rowan: [0x86a152, 0x73984b, 0x94aa5d, 0x6c9248], grass: [0x76934d, 0x607f45, 0x9ba35c, 0x567641, 0x879b55], heath: [0x8c5d93, 0x9c6b9e, 0x7b5082, 0x906596] },
    };
    const pal = palettes[mode];
    const dummy = new THREE.Object3D();
    const c = new THREE.Color();
    for (const type of ['birch', 'pine', 'rowan']) {
      const trees = this._treeStore.trees[type], m = this._treeStore.meshes[type];
      const shrink = type === 'pine' ? 1 : mode === 'winter' ? 0.42 : mode === 'thaw' ? 0.78 : 1;
      trees.forEach((t, i) => {
        dummy.position.set(t.x, t.y, t.z);
        dummy.quaternion.setFromEuler(new THREE.Euler(t.tilt, t.yaw, t.tilt * 0.6, 'YXZ'));
        dummy.scale.set(t.s, t.s * shrink, t.s); dummy.updateMatrix();
        m.foliage.setMatrixAt(i, dummy.matrix);
        const hex = pal[type][Math.floor(t.tone * pal[type].length) % pal[type].length];
        c.setHex(hex).offsetHSL(0, 0, (t.tone - 0.5) * 0.1);
        m.foliage.setColorAt(i, c);
      });
      m.foliage.instanceMatrix.needsUpdate = true;
      if (m.foliage.instanceColor) m.foliage.instanceColor.needsUpdate = true;
      if (m.snow) m.snow.visible = (mode === 'winter' || mode === 'thaw');
    }
    const gs = this._grassStore;
    gs.grass.forEach((g, i) => {
      const hex = pal.grass[Math.floor(g.t * pal.grass.length) % pal.grass.length];
      c.setHex(hex).offsetHSL((g.t - 0.5) * 0.02, 0, (g.t - 0.5) * 0.12);
      gs.meshes.grass.setColorAt(i, c);
    });
    gs.meshes.grass.instanceColor.needsUpdate = true;
    gs.heath.forEach((g, i) => {
      const hex = pal.heath[Math.floor(g.t * pal.heath.length) % pal.heath.length];
      c.setHex(hex).offsetHSL(0, 0, (g.t - 0.5) * 0.1);
      gs.meshes.heath.setColorAt(i, c);
    });
    gs.meshes.heath.instanceColor.needsUpdate = true;
    if (this.iceSheet) this.iceSheet.visible = !this.ending && (act === 2 || act === 3);
    if (this._packStore) this._packStore.mesh.visible = !this.ending && (act === 3 || act === 4);
    // rocks pick up frost
    if (this._rockMesh) {
      // colours were baked once; leave them, weather lighting does the work
    }
  }

  setAct(act, instant = false) {
    this.act = act;
    this.profile = PROFILES[act] || PROFILES[1];
    this.applySeason(act, instant);
  }

  setEnding(active) {
    this.ending = active;
    this.profile = active ? PROFILES.spring : (PROFILES[this.act] || PROFILES[1]);
    this.applySeason(this.act, true);
  }

  setFlags(flags) { this.litFlags = flags || {}; }
  setBeacon(id, lit) { if (this.beaconLit[id] !== undefined) this.beaconLit[id] = !!lit; }
  setGray(v) { this.gray = v; }

  resolveCollisions(pos, radius = 0.45) {
    for (let i = 0; i < this.colliders.length; i++) {
      const c = this.colliders[i];
      if (c.type === 'circle') {
        const dx = pos.x - c.x, dz = pos.z - c.z;
        const rr = c.r + radius, d2 = dx * dx + dz * dz;
        if (d2 < rr * rr && d2 > 1e-8) {
          const d = Math.sqrt(d2), push = (rr - d);
          pos.x += (dx / d) * push; pos.z += (dz / d) * push;
        }
      } else {
        const dx = pos.x - c.x, dz = pos.z - c.z;
        const co = Math.cos(c.rot), si = Math.sin(c.rot);
        const lx = dx * co - dz * si, lz = dx * si + dz * co;
        let px = 0, pz = 0;
        const qx = clamp(lx, -c.hw, c.hw), qz = clamp(lz, -c.hd, c.hd);
        let ox = lx - qx, oz = lz - qz;
        const d2 = ox * ox + oz * oz;
        if (d2 < radius * radius) {
          if (d2 > 1e-8) {
            const d = Math.sqrt(d2), push = radius - d;
            px = (ox / d) * push; pz = (oz / d) * push;
          } else {
            // inside the box: exit through the nearest face
            const ex = c.hw - Math.abs(lx) + radius, ez = c.hd - Math.abs(lz) + radius;
            if (ex < ez) { px = Math.sign(lx || 1) * ex; pz = 0; } else { px = 0; pz = Math.sign(lz || 1) * ez; }
          }
          pos.x += px * co + pz * si;
          pos.z += -px * si + pz * co;
        }
      }
    }
    pos.x = clamp(pos.x, -288, 288); pos.z = clamp(pos.z, -288, 288);
    return pos;
  }

  _buildParticlesAndWeather() {
    const pr = Math.min(2, this.renderer.getPixelRatio());
    this.smokePool = new ParticlePool(this.scene, this.T.smoke, 280, { color: 0x9c9b97, pixelRatio: pr });
    this.emberPool = new ParticlePool(this.scene, this.T.dot, 220, { additive: true, color: 0xffa951, pixelRatio: pr });
    this._acc = new Map();

    // drifting snow / sleet
    const N = 1500;
    this._snowN = N;
    this._snowData = [];
    const sp = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      this._snowData.push({ x: (Math.random() - 0.5) * 58, y: Math.random() * 26, z: (Math.random() - 0.5) * 58, vy: 1.4 + Math.random() * 2.6, ph: Math.random() * 12, sw: 0.3 + Math.random() * 0.7 });
    }
    const sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
    this.snowMat = new THREE.PointsMaterial({ map: this.T.dot, color: 0xf3f7f9, size: 0.19, sizeAttenuation: true, transparent: true, opacity: 0, depthWrite: false });
    this.snow = new THREE.Points(sg, this.snowMat);
    this.snow.frustumCulled = false; this.snow.renderOrder = 9;
    this.scene.add(this.snow);

    // wind-blown leaves of autumn (or petals in the spring)
    const LN = 130;
    this._leafN = LN;
    this._leafData = [];
    const lp = new Float32Array(LN * 3);
    for (let i = 0; i < LN; i++) {
      this._leafData.push({ x: (Math.random() - 0.5) * 46, y: Math.random() * 12, z: (Math.random() - 0.5) * 46, ph: Math.random() * 12, sp: 0.5 + Math.random() * 1.2 });
    }
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.BufferAttribute(lp, 3));
    this.leafMat = new THREE.PointsMaterial({ map: this.T.dot, color: 0xd99744, size: 0.2, sizeAttenuation: true, transparent: true, opacity: 0, depthWrite: false });
    this.leaves = new THREE.Points(lg, this.leafMat);
    this.leaves.frustumCulled = false; this.leaves.renderOrder = 8;
    this.scene.add(this.leaves);

    // huge, soft fog banks that carry an-tioma across the land
    this.fogBanks = [];
    for (let i = 0; i < 26; i++) {
      const m = new THREE.SpriteMaterial({ map: this.T.smoke, color: 0xa7adb1, transparent: true, opacity: 0, depthWrite: false, fog: false });
      const s = new THREE.Sprite(m);
      const size = 24 + Math.random() * 38;
      s.scale.set(size * 1.5, size * 0.62, 1);
      s.renderOrder = 4;
      this.scene.add(s);
      this.fogBanks.push({ s, x: 0, z: 0, y: 0, offX: (Math.random() - 0.5) * 130, offZ: (Math.random() - 0.5) * 130, base: 0.06 + Math.random() * 0.1, phase: Math.random() * 10, init: false });
    }
  }

  _flameActive(id) {
    return !!this.litFlags[id] || !!this.beaconLit[id];
  }

  _windVec() {
    const w = this.runtime.wind;
    return [w * 1.6 + 0.3, w * 0.5];
  }

  _spawnAmbient(dt, focus) {
    const wind = this.runtime.wind;
    const [wx, wz] = this._windVec();
    const acc = this._acc;
    const tick = (key, rate) => {
      let a = (acc.get(key) || 0) + rate * dt;
      // cap accumulators after long frames
      if (a > 6) a = 6;
      if (a >= 1) { const n = Math.floor(a); acc.set(key, a - n); return n; }
      acc.set(key, a); return 0;
    };
    const d2 = (x, z) => (x - focus.x) * (x - focus.x) + (z - focus.z) * (z - focus.z);

    // hearth and chimney smoke
    for (let i = 0; i < this.refs.chimneys.length; i++) {
      const ch = this.refs.chimneys[i];
      if (ch.dependsOn && !this.litFlags[ch.dependsOn]) continue;
      if (d2(ch.x, ch.z) > 110 * 110) continue;
      const n = tick('ch' + i, (ch.big ? 6 : ch.small ? 3.2 : 4.2) * this.runtime.wind);
      for (let k = 0; k < n; k++) {
        const sc = ch.big ? 1.6 : 0.9;
        this.smokePool.spawn({
          x: ch.x + (Math.random() - 0.5) * 0.35, y: ch.y + Math.random() * 0.4, z: ch.z + (Math.random() - 0.5) * 0.35,
          vx: wx * (0.9 + Math.random() * 0.4), vy: 0.9 + Math.random() * 0.7, vz: wz * (0.8 + Math.random() * 0.4) + 0.15,
          life: 4.5 + Math.random() * 3.2, size0: 0.9 * sc, size1: 4.6 * sc * (ch.big ? 1.45 : 1), alpha: 0.38, drag: 0.16, sway: 0.22,
        });
      }
    }
    // campfires: thin smoke and sparks
    for (let i = 0; i < this.fires.length; i++) {
      const f = this.fires[i];
      if (f.dependsOn && !this.litFlags[f.dependsOn]) continue;
      const dd = d2(f.x, f.z);
      if (dd > 95 * 95) continue;
      const ns = tick('fs' + i, 2.8);
      for (let k = 0; k < ns; k++) {
        this.smokePool.spawn({
          x: f.x + (Math.random() - 0.5) * 0.35, y: f.y + 0.4, z: f.z + (Math.random() - 0.5) * 0.35,
          vx: wx * 0.7 + (Math.random() - 0.5) * 0.25, vy: 0.8 + Math.random() * 0.6, vz: wz * 0.7 + (Math.random() - 0.5) * 0.25,
          life: 3.2 + Math.random() * 2.4, size0: 0.45, size1: 2.6, alpha: 0.24, drag: 0.18, sway: 0.18,
        });
      }
      const ne = tick('fe' + i, 7 * f.scale);
      for (let k = 0; k < ne; k++) {
        this.emberPool.spawn({
          x: f.x + (Math.random() - 0.5) * 0.5, y: f.y + 0.2, z: f.z + (Math.random() - 0.5) * 0.5,
          vx: (Math.random() - 0.5) * 0.9 + wx * 0.5, vy: 1.4 + Math.random() * 2.2, vz: (Math.random() - 0.5) * 0.9 + wz * 0.5,
          life: 0.9 + Math.random() * 1.4, size0: 0.15, size1: 0.04, alpha: 0.95, drag: 0.7, grav: 0.2, sway: 0.5,
        });
      }
    }
    // kindled beacons
    for (const b of this.beacons) {
      if (!this.beaconLit[b.id]) continue;
      const dd = d2(b.x, b.z);
      if (dd > 170 * 170) continue;
      const ns = tick('bs' + b.id, 7.5);
      for (let k = 0; k < ns; k++) {
        this.smokePool.spawn({
          x: b.x + (Math.random() - 0.5) * 0.7, y: b.y + 1.4, z: b.z + (Math.random() - 0.5) * 0.7,
          vx: wx * (1.0 + Math.random() * 0.5), vy: 1.5 + Math.random() * 0.9, vz: wz + (Math.random() - 0.5) * 0.4,
          life: 6 + Math.random() * 4, size0: 1.3, size1: 7.5, alpha: 0.33, drag: 0.14, sway: 0.3,
        });
      }
      const ne = tick('be' + b.id, 15);
      for (let k = 0; k < ne; k++) {
        this.emberPool.spawn({
          x: b.x + (Math.random() - 0.5) * 0.9, y: b.y + 0.5, z: b.z + (Math.random() - 0.5) * 0.9,
          vx: (Math.random() - 0.5) * 1.6 + wx * 0.7, vy: 2.2 + Math.random() * 3.0, vz: (Math.random() - 0.5) * 1.6 + wz * 0.7,
          life: 1.2 + Math.random() * 1.8, size0: 0.21, size1: 0.05, alpha: 1.0, drag: 0.65, grav: 0.24, sway: 0.7,
        });
      }
    }
    // oath braziers at Tor-na-Falaich
    for (const id of [1, 2, 3]) {
      if (!this.litFlags['oath' + id]) continue;
      const o = this.refs.oathPositions[id]; if (!o) continue;
      const ns = tick('os' + id, 3.5);
      for (let k = 0; k < ns; k++) {
        this.smokePool.spawn({ x: o.brazierX, y: o.brazierY + 0.4, z: o.brazierZ, vx: wx * 0.7, vy: 1.0 + Math.random() * 0.7, vz: wz * 0.7, life: 3.5 + Math.random() * 2, size0: 0.4, size1: 2.5, alpha: 0.22, drag: 0.18, sway: 0.2 });
      }
      const ne = tick('oe' + id, 6);
      for (let k = 0; k < ne; k++) {
        this.emberPool.spawn({ x: o.brazierX + (Math.random() - 0.5) * 0.3, y: o.brazierY + 0.2, z: o.brazierZ + (Math.random() - 0.5) * 0.3, vx: (Math.random() - 0.5) * 0.6 + wx * 0.4, vy: 1.2 + Math.random() * 1.6, vz: (Math.random() - 0.5) * 0.6 + wz * 0.4, life: 0.8 + Math.random() * 1, size0: 0.12, size1: 0.03, alpha: 0.9, drag: 0.7, grav: 0.2, sway: 0.4 });
      }
    }
  }

  _updateWeatherParticles(dt, time, focus, camPos) {
    const r = this.runtime, wind = r.wind;
    const [wx, wz] = this._windVec();
    // snow
    const sp = this.snow.geometry.attributes.position.array;
    const snowAmt = r.snow * (0.75 + 0.35 * this.blizzardWave);
    this.snowMat.opacity = clamp(snowAmt * 0.95, 0, 1);
    this.snow.visible = this.snowMat.opacity > 0.02;
    const fy = focus.y + 1.4;
    if (this.snow.visible) {
      for (let i = 0; i < this._snowN; i++) {
        const p = this._snowData[i];
        p.x += (wx * 2.0 + Math.sin(time * 0.9 + p.ph) * p.sw) * dt;
        p.y -= p.vy * (0.6 + snowAmt * 0.7) * dt;
        p.z += (wz * 2.0 + Math.cos(time * 0.8 + p.ph) * p.sw * 0.7) * dt;
        if (p.y < fy - 2.5) p.y += 26;
        p.x = focus.x + (((p.x - focus.x + 29) % 58) + 58) % 58 - 29;
        p.z = focus.z + (((p.z - focus.z + 29) % 58) + 58) % 58 - 29;
        sp[i * 3] = p.x; sp[i * 3 + 1] = p.y; sp[i * 3 + 2] = p.z;
      }
      this.snow.geometry.attributes.position.needsUpdate = true;
    }
    // leaves / petals
    const lp = this.leaves.geometry.attributes.position.array;
    this.leafMat.opacity = clamp(r.leaves, 0, 0.9);
    this.leaves.visible = this.leafMat.opacity > 0.02;
    if (this._seasonMode === 'spring') this.leafMat.color.setHex(0xf0d9c8); else this.leafMat.color.setHex(0xd99744);
    if (this.leaves.visible) {
      for (let i = 0; i < this._leafN; i++) {
        const p = this._leafData[i];
        p.x += (wx * 2.3 + Math.sin(time * 1.4 + p.ph) * 0.8) * dt;
        p.y += (-0.35 + Math.sin(time * 2 + p.ph) * 0.4) * dt;
        p.z += (wz * 2.3 + Math.cos(time * 1.1 + p.ph) * 0.8) * dt;
        if (p.y < fy - 2) p.y += 13;
        p.x = focus.x + (((p.x - focus.x + 23) % 46) + 46) % 46 - 23;
        p.z = focus.z + (((p.z - focus.z + 23) % 46) + 46) % 46 - 23;
        lp[i * 3] = p.x; lp[i * 3 + 1] = p.y; lp[i * 3 + 2] = p.z;
      }
      this.leaves.geometry.attributes.position.needsUpdate = true;
    }
    // fog banks
    const gray = this.gray;
    const baseAlpha = r.fogBanks * 0.95;
    const wickCalm = this.lit ? 0.5 : 0;
    for (let i = 0; i < this.fogBanks.length; i++) {
      const b = this.fogBanks[i];
      if (!b.init) {
        b.init = true;
        const a = Math.random() * 6.28, d = 25 + Math.random() * 70;
        b.x = focus.x + Math.cos(a) * d; b.z = focus.z + Math.sin(a) * d;
        b.y = focus.y + 1.5 + Math.random() * (5 + baseAlpha * 7);
      }
      b.x += (wx * 0.75 + Math.sin(time * 0.12 + b.phase) * 0.25) * dt;
      b.z += (wz * 0.75 + Math.cos(time * 0.1 + b.phase) * 0.25) * dt;
      let dx = b.x - focus.x, dz = b.z - focus.z;
      if (dx * dx + dz * dz > 92 * 92) {
        const a = Math.atan2(dz, dx) + (Math.random() - 0.5) * 1.6;
        b.x = focus.x + Math.cos(a) * (70 + Math.random() * 20);
        b.z = focus.z + Math.sin(a) * (70 + Math.random() * 20);
        b.y = focus.y + 1.0 + Math.random() * (4 + baseAlpha * 8);
      }
      // lift the fog a little over high ground so the path remains legible
      b.y = lerp(b.y, Math.max(b.y, focus.y + 1.2), dt * 0.2);
      b.s.position.set(b.x, b.y, b.z);
      const near = Math.max(0, 1 - Math.hypot(b.x - focus.x, b.z - focus.z) / 48);
      const op = b.base * baseAlpha * (1 - near * 0.35 * (1 - wickCalm)) * (1 + gray * 0.4) * (0.75 + 0.25 * Math.sin(time * 0.15 + b.phase));
      b.s.material.opacity = clamp(op, 0, 0.34);
      b.s.material.color.copy(r.fogColor).lerp(C(0x8a9196), 0.35 + gray * 0.25);
      b.s.visible = op > 0.008;
    }
  }

  update(dt, time, opts = {}) {
    this.time = time;
    this.litFlags = opts.flags || this.litFlags;
    this.lit = !!opts.wickLit;
    this.gray = opts.gray ?? this.gray;
    const p = this.profile, r = this.runtime;
    const focus = opts.focus || this.camera.position;
    const look = opts.lookDir || { x: 0, y: 0, z: -1 };
    const k = opts.instant ? 1 : (1 - Math.exp(-dt * 1.15));
    const gray = this.gray;

    // weather: slow-moving blizzard fronts
    const wraw = fbm(time * 0.011 + this.act * 5.3 + 11.0, this.act * 3.1 + time * 0.002, 3);
    const wave = smoothstep(0.49, 0.72, wraw);
    this.blizzardWave = clamp(lerp(0.12, 1, wave) * (p.blizzard ?? 0.3), 0, 1);
    const bl = this.blizzardWave;

    const tc = this._tc || (this._tc = new THREE.Color());
    const grayCol = 0x6d767d, fogGray = 0x8e959a, blizCol = 0xd0d9de;
    const lerpC = (key, hex, grayMix = 0, blizMix = 0) => {
      tc.set(hex).lerp(C(grayCol), gray * grayMix).lerp(C(blizCol), bl * blizMix);
      r[key].lerp(tc, k);
    };
    lerpC('zenith', p.zenith, 0.22, 0.1);
    lerpC('horizon', p.horizon, 0.28, 0.28);
    lerpC('ground', p.ground, 0.2, 0.12);
    lerpC('cloudDark', p.cloudDark, 0.25, 0.08);
    lerpC('cloudLight', p.cloudLight, 0.3, 0.18);
    lerpC('sunColor', p.sunColor, 0.35, 0.2);
    lerpC('hemiSky', p.hemiSky, 0.25, 0.15);
    lerpC('hemiGround', p.hemiGround, 0.25, 0.12);
    tc.set(p.fogColor).lerp(C(fogGray), gray * 0.4).lerp(C(blizCol), bl * 0.22);
    r.fogColor.lerp(tc, k);
    lerpC('waterDeep', p.waterDeep, 0.25, 0.1);
    lerpC('waterShallow', p.waterShallow, 0.25, 0.1);

    const lerpN = (key, target, speed = 1) => { r[key] = lerp(r[key], target, opts.instant ? 1 : k * speed); };
    lerpN('fogDensity', clamp(p.fogDensity * (1 + bl * 1.05) + gray * 0.0027, 0.004, 0.034));
    lerpN('sunInt', p.sunInt * (1 - bl * 0.5));
    lerpN('hemiInt', p.hemiInt * (1 + bl * 0.06));
    lerpN('exposure', p.exposure * (1 - gray * 0.14));
    lerpN('cloudCover', clamp(p.cloudCover + bl * 0.12, 0, 1));
    lerpN('sunGlow', p.sunGlow * (1 - bl * 0.65));
    lerpN('wind', p.wind * (1 + bl * 0.65));
    lerpN('snow', clamp((p.snow || 0) + bl * 0.08, 0, 1));
    lerpN('leaves', p.leaves || 0);
    lerpN('fogBanks', p.fogBanks + gray * 0.25);
    lerpN('waterIce', p.waterIce || 0);
    const sd = this._sd || (this._sd = new THREE.Vector3());
    sd.set(p.sunDir[0], p.sunDir[1], p.sunDir[2]).normalize();
    r.sunDir.lerp(sd, k).normalize();

    // apply to scene
    this.scene.fog.color.copy(r.fogColor);
    this.scene.fog.density = r.fogDensity;
    this.scene.background.copy(r.fogColor);
    const su = this.sky.material.uniforms;
    su.uZenith.value.copy(r.zenith); su.uHorizon.value.copy(r.horizon); su.uGround.value.copy(r.ground);
    su.uSunColor.value.copy(r.sunColor); su.uCloudDark.value.copy(r.cloudDark); su.uCloudLight.value.copy(r.cloudLight);
    su.uSunDir.value.copy(r.sunDir); su.uTime.value = time; su.uCloudCover.value = r.cloudCover; su.uSunGlow.value = r.sunGlow;
    const wu = this.water.material.uniforms;
    wu.uDeep.value.copy(r.waterDeep); wu.uShallow.value.copy(r.waterShallow); wu.uHorizon.value.copy(r.horizon); wu.uZenith.value.copy(r.zenith);
    wu.uSunColor.value.copy(r.sunColor); wu.uSunDir.value.copy(r.sunDir); wu.uTime.value = time; wu.uIce.value = r.waterIce;
    this.hemi.color.copy(r.hemiSky); this.hemi.groundColor.copy(r.hemiGround); this.hemi.intensity = r.hemiInt;
    this.sun.color.copy(r.sunColor); this.sun.intensity = r.sunInt;
    this.sunTarget.position.set(focus.x, focus.y + 0.8, focus.z);
    this.sun.position.set(focus.x + r.sunDir.x * 95, focus.y + 0.8 + r.sunDir.y * 95, focus.z + r.sunDir.z * 95);
    this.sunTarget.updateMatrixWorld();
    this.renderer.toneMappingExposure = r.exposure;

    // flames
    const flick = (fl, baseOpacity = 1) => {
      const f1 = 0.86 + 0.12 * Math.sin(time * 11.3 + fl.seed) + 0.06 * Math.sin(time * 23.1 + fl.seed * 2.7);
      const f2 = 0.88 + 0.1 * Math.sin(time * 15.7 + fl.seed * 1.7);
      fl.outer.scale.set(1.15 * fl.scale * (0.95 + 0.08 * Math.sin(time * 9.1 + fl.seed)), 1.95 * fl.scale * f1, 1);
      fl.inner.scale.set(0.58 * fl.scale, 1.3 * fl.scale * f2, 1);
      fl.glow.scale.set(4.2 * fl.scale * f2, 4.2 * fl.scale * f2, 1);
      fl.outer.material.opacity = 0.93 * baseOpacity;
      fl.inner.material.opacity = 0.9 * baseOpacity;
      fl.glow.material.opacity = 0.3 * f2 * baseOpacity;
      fl.outer.material.rotation = Math.sin(time * 5.3 + fl.seed) * 0.07;
    };
    const cands = [];
    for (const fl of this.fireFlames) {
      const f = fl.fire;
      const on = !f.dependsOn || !!this.litFlags[f.dependsOn];
      fl.group.visible = on;
      if (on) {
        flick(fl, 0.92);
        const dd = (f.x - focus.x) ** 2 + (f.z - focus.z) ** 2;
        if (dd < 75 * 75) cands.push({ x: f.x, y: f.y + 0.9, z: f.z, power: f.id === 'forge' ? 115 : 70 * f.scale, dist: dd, color: 0xff9a4a });
      }
    }
    for (const b of this.beacons) {
      const fl = this.beaconFlames[b.id];
      const on = !!this.beaconLit[b.id];
      fl.group.visible = on;
      if (on) {
        flick(fl, 1.0);
        const dd = (b.x - focus.x) ** 2 + (b.z - focus.z) ** 2;
        if (dd < 150 * 150) cands.push({ x: b.x, y: b.y + 2.2, z: b.z, power: 170, dist: dd, color: 0xffa050 });
      }
    }
    for (const id of [1, 2, 3]) {
      const fl = this.oathFlames[id]; if (!fl) continue;
      const on = !!this.litFlags['oath' + id];
      fl.group.visible = on;
      if (on) {
        flick(fl, 0.95);
        const o = this.refs.oathPositions[id];
        const dd = (o.brazierX - focus.x) ** 2 + (o.brazierZ - focus.z) ** 2;
        if (dd < 60 * 60) cands.push({ x: o.brazierX, y: o.brazierY + 0.6, z: o.brazierZ, power: 44, dist: dd, color: 0xff9e50 });
      }
    }
    cands.sort((a, b) => a.dist - b.dist);
    for (let i = 0; i < this.fireLights.length; i++) {
      const l = this.fireLights[i], cnd = cands[i];
      if (!cnd) { l.intensity = 0; continue; }
      const fl = 0.86 + 0.1 * Math.sin(time * (9.7 + i * 1.3) + i * 2.1) + 0.05 * Math.sin(time * 21.3 + i);
      l.position.set(cnd.x, cnd.y, cnd.z);
      l.color.setHex(cnd.color);
      l.intensity = cnd.power * fl;
      l.distance = 32;
    }
    // the Ever-Wick's own pool of light
    const wickF = 0.88 + 0.1 * Math.sin(time * 13.7) + 0.05 * Math.sin(time * 28.1);
    this.wickLight.position.set(focus.x + look.x * 0.5, focus.y + 1.42 + Math.sin(time * 2.2) * 0.025, focus.z + look.z * 0.5);
    const wickTarget = this.lit ? 19 * wickF * (0.9 + (opts.wick ?? 0.6) * 0.2) : 0;
    this.wickLight.intensity = lerp(this.wickLight.intensity, wickTarget, opts.instant ? 1 : 1 - Math.exp(-dt * 6));
    this.wickLight.distance = 15;

    // rune glow responds to the state of the world
    let litCount = (this.beaconLit[1] ? 1 : 0) + (this.beaconLit[2] ? 1 : 0) + (this.beaconLit[3] ? 1 : 0);
    this.M.rune.opacity = clamp(0.4 + 0.1 * Math.sin(time * 0.8) + litCount * 0.1 + (this.ending ? 0.16 : 0), 0, 0.95);
    this.M.runeWarm.opacity = clamp(0.55 + 0.18 * Math.sin(time * 1.1), 0, 0.95);

    // particles & drifting ice
    this._spawnAmbient(dt, focus);
    this.smokePool.update(dt);
    this.emberPool.update(dt);
    this._updateWeatherParticles(dt, time, focus, look);
    if (this._packStore && this._packStore.mesh.visible) {
      const ps = this._packStore, d = ps.dummy;
      for (let i = 0; i < ps.recs.length; i++) {
        const pck = ps.recs[i];
        d.position.set(pck.x + Math.sin(time * 0.05 + pck.phase) * 0.6, 0.1 + Math.sin(time * 0.45 + pck.phase) * 0.06, pck.z);
        d.rotation.set(Math.sin(time * 0.3 + pck.phase) * 0.03, pck.yaw + time * 0.004, Math.cos(time * 0.27 + pck.phase) * 0.03);
        d.scale.set(pck.sx, 1, pck.sz); d.updateMatrix();
        ps.mesh.setMatrixAt(i, d.matrix);
      }
      ps.mesh.instanceMatrix.needsUpdate = true;
    }
  }
}
