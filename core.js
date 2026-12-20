// Oterdalen: felles motor. Renderer, oteren, fysikk, lyd, meny og løkke.
// Hvert område ligger i sin egen fil og registrerer seg i Oter.levels.
window.Oter = { levels: {} };
{
const K = window.Oter;
const $ = id => document.getElementById(id);
K.$ = $;
if (!window.THREE) { $('load').textContent = 'Fikk ikke lastet 3D-motoren. Prøv å laste siden på nytt.'; throw new Error('three missing'); }

// ---------- hjelpere ----------
const SM = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerpAng = (a, b, t) => { const d = ((b - a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; return a + d * t; };
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const R = rng(7), rr = (a, b) => a + (b - a) * R();
Object.assign(K, { SM, clamp, lerpAng, rng, R, rr });

// ---------- three ----------
// Fargerom: hex-farger og tegnede teksturer er sRGB, lyset regnes lineært, ACES-tonemapping til slutt.
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xd3e9f5, 70, 330);
const cam = new THREE.PerspectiveCamera(60, 1, 0.1, 1500);
let composer = null, gtao = null, bloom = null;
function resize() {
  renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix();
  if (composer) { composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(innerWidth, innerHeight); }
}
addEventListener('resize', resize);
// nøkkellys = sola, fyll = himmelen (miljølys + svakt halvkulelys), kantlys = fresnel på oteren (se rimify)
const hemi = new THREE.HemisphereLight(0xe4f3ff, 0x6f88a3, 0.35);
const sun = new THREE.DirectionalLight(0xfff1dc, 2.4);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 140 });
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
scene.add(hemi, sun, sun.target);
Object.assign(K, { scene, cam, renderer, hemi, sun });

const skyG = new THREE.SphereGeometry(900, 24, 14);
skyG.setAttribute('color', new THREE.BufferAttribute(new Float32Array(skyG.attributes.position.count * 3), 3));
const sky = new THREE.Mesh(skyG, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
sky.renderOrder = -1; scene.add(sky);
// miljølys (IBL): himmelen og bakken rendres inn i et PMREM-kart, så materialene speiler og lyses av sitt eget område
const pmrem = new THREE.PMREMGenerator(renderer);
const envG = new THREE.SphereGeometry(50, 32, 16);
envG.setAttribute('color', new THREE.BufferAttribute(new Float32Array(envG.attributes.position.count * 3), 3));
const envScene = new THREE.Scene();
envScene.add(new THREE.Mesh(envG, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
let envRT = null;
// tåka over vann, så den kan settes tilbake når kameraet kommer opp fra et dykk
const skyFog = { c: new THREE.Color(), near: 70, far: 330 };
let camUW = false;
// Lett grafikk: kortere sikt. Kameraet tegner ikke lenger enn tåka, og himmelkula krymper innenfor det.
const LITE_FAR = 170;
function applyFog() {
  if (camUW) return;
  const lite = SAVE.gfx === 'lett';
  scene.fog.near = lite ? Math.min(skyFog.near, 45) : skyFog.near; scene.fog.far = lite ? Math.min(skyFog.far, LITE_FAR) : skyFog.far;
}
function setSky(lo, hi, near, far, gnd = lo) {
  const a = new THREE.Color(lo), b = new THREE.Color(hi), g = new THREE.Color(gnd), c = new THREE.Color(), p = skyG.attributes.position, col = skyG.attributes.color;
  for (let i = 0; i < p.count; i++) { c.copy(a).lerp(b, SM(-0.02, 0.55, p.getY(i) / 900)); col.setXYZ(i, c.r, c.g, c.b); }
  col.needsUpdate = true;
  scene.background = a; scene.fog.color.copy(a);
  const ep = envG.attributes.position, ec = envG.attributes.color;
  for (let i = 0; i < ep.count; i++) { const y = ep.getY(i) / 50; if (y >= 0) c.copy(a).lerp(b, SM(0, 0.55, y)); else c.copy(a).lerp(g, SM(0, -0.25, y)); ec.setXYZ(i, c.r, c.g, c.b); }
  ec.needsUpdate = true;
  skyFog.c.copy(a); skyFog.near = near; skyFog.far = far; sky.visible = true; camUW = false; applyFog();
  if (envRT) envRT.dispose();
  envRT = pmrem.fromScene(envScene, 0.02);
  scene.environment = envRT.texture;
}
scene.environmentIntensity = 0.9;

// ---------- prosedyrale teksturer ----------
const ANISO = Math.min(8, renderer.capabilities.getMaxAnisotropy());
const lin = v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; // sRGB -> lineær (for vertex-farger)
// tilebar verdistøy, 0..1
function tnoise(size, cells, seed) {
  const r = rng(seed), g = new Float32Array(cells * cells).map(() => r()), out = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const fx = x / size * cells, fy = y / size * cells, ix = fx | 0, iy = fy | 0, tx = fx - ix, ty = fy - iy;
    const sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty), x1 = (ix + 1) % cells, y1 = (iy + 1) % cells;
    const a = g[iy * cells + ix], b = g[iy * cells + x1], c = g[y1 * cells + ix], d = g[y1 * cells + x1];
    out[y * size + x] = a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
  }
  return out;
}
function fbm(size, seed, cells = 4, oct = 4) {
  const out = new Float32Array(size * size); let amp = 0.5, tot = 0;
  for (let o = 0; o < oct; o++) { const n = tnoise(size, cells << o, seed + o * 17); for (let i = 0; i < out.length; i++) out[i] += n[i] * amp; tot += amp; amp *= 0.5; }
  for (let i = 0; i < out.length; i++) out[i] /= tot;
  return out;
}
function mkTex(c, srgb, rep) {
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = ANISO;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (rep) t.repeat.set(rep[0], rep[1]);
  return t;
}
// fn(i, x, y) -> [r, g, b] i 0..255 (eller ett tall for gråtone)
function pixTex(size, fn, srgb, rep) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const x = c.getContext('2d'), im = x.createImageData(size, size), d = im.data;
  for (let y = 0, i = 0; y < size; y++) for (let xx = 0; xx < size; xx++, i++) {
    const v = fn(i, xx, y), o = i * 4;
    if (typeof v === 'number') d[o] = d[o + 1] = d[o + 2] = v; else { d[o] = v[0]; d[o + 1] = v[1]; d[o + 2] = v[2]; }
    d[o + 3] = 255;
  }
  x.putImageData(im, 0, 0);
  return mkTex(c, srgb, rep);
}
function drawTex(size, draw, srgb, rep) { const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size); return mkTex(c, srgb, rep); }
const rep = (t, u, v) => { const n = t.clone(); n.repeat.set(u, v); n.needsUpdate = true; return n; };
// felles detaljteksturer
const TX = {};
{
  const sz = 256, n1 = fbm(sz, 3, 8, 4), n2 = fbm(sz, 9, 4, 3), sp = rng(5);
  // snø: myke dumper og fnugg som bump, og spredte glitrende krystaller (lav ruhet) i ruhetskartet
  TX.snowBump = pixTex(sz, i => 255 * (0.35 + 0.65 * n1[i]));
  TX.snowRough = pixTex(sz, i => sp() < 0.004 ? 25 : 200 + 40 * n2[i]);
  // granitt
  TX.rock = pixTex(sz, i => { const s = sp(), v = 0.72 + 0.28 * n1[i] - (s < 0.08 ? 0.22 : 0) + (s > 0.95 ? 0.15 : 0); return [v * 240, v * 242, v * 248]; }, true);
  TX.rockBump = pixTex(sz, i => 255 * (0.25 * n2[i] + 0.75 * n1[i]));
  // bark: loddrette furer
  const nb = tnoise(sz, 32, 21);
  TX.bark = pixTex(sz, (i, x, y) => { const v = 0.6 + 0.4 * Math.abs(Math.sin(x * 0.29 + 4 * n2[i] + nb[y * sz + x] * 2)); return [v * 255, v * 236, v * 220]; }, true);
  TX.barkBump = pixTex(sz, (i, x) => 255 * Math.abs(Math.sin(x * 0.29 + 4 * n2[i])));
  // granbar: mange korte barnåler som henger skrått nedover, i lag
  TX.needle = drawTex(sz, (x, s) => {
    x.fillStyle = '#8c8c8c'; x.fillRect(0, 0, s, s); x.lineCap = 'round';
    for (let k = 0; k < 2600; k++) {
      const px = sp() * s, py = sp() * s, a = Math.PI / 2 + (sp() < 0.5 ? -1 : 1) * (0.45 + sp() * 0.3), l = 4 + sp() * 6, v = 105 + sp() * 95 | 0;
      x.strokeStyle = `rgb(${v},${v},${v})`; x.lineWidth = 1 + sp();
      for (const ox of [-s, 0, s]) for (const oy of [-s, 0, s]) { x.beginPath(); x.moveTo(px + ox, py + oy); x.lineTo(px + ox + Math.cos(a) * l, py + oy + Math.sin(a) * l); x.stroke(); }
    }
  }, true);
  // treverk: årringer
  TX.wood = pixTex(sz, (i, x, y) => { const v = 0.78 + 0.22 * Math.sin(y * 0.12 + 9 * n2[i] + Math.sin(x * 0.05) * 2) - 0.08 * n1[i]; return [v * 255, v * 238, v * 222]; }, true);
  TX.woodBump = pixTex(sz, (i, x, y) => 255 * (0.5 + 0.5 * Math.sin(y * 0.12 + 9 * n2[i] + Math.sin(x * 0.05) * 2)));
  // pels: fine hårstrå langs kroppen
  const nf = tnoise(sz, 64, 31);
  TX.fur = pixTex(sz, (i, x, y) => 255 * (0.45 + 0.35 * Math.sin(x * 2.1 + nf[i] * 6 + n2[i] * 5) * (0.6 + 0.4 * Math.sin(y * 0.15 + x)) + 0.2 * n1[i]), false, [3, 2]);
  // strikk: rader med V-masker
  TX.knit = drawTex(128, (x, s) => { x.fillStyle = '#808080'; x.fillRect(0, 0, s, s); for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) { const cx = c * 16 + 8, cy = r * 16; const g = x.createLinearGradient(cx - 7, 0, cx + 7, 0); g.addColorStop(0, '#303030'); g.addColorStop(0.5, '#f0f0f0'); g.addColorStop(1, '#303030'); x.fillStyle = g; x.beginPath(); x.moveTo(cx - 7, cy); x.lineTo(cx, cy + 9); x.lineTo(cx, cy + 16); x.lineTo(cx - 7, cy + 7); x.fill(); x.beginPath(); x.moveTo(cx + 7, cy); x.lineTo(cx, cy + 9); x.lineTo(cx, cy + 16); x.lineTo(cx + 7, cy + 7); x.fill(); } }, false, [6, 3]);
  // dongeri: diagonal kypert
  TX.denim = pixTex(128, (i, x, y) => { const v = 0.82 + 0.18 * Math.sin((x + y) * 1.6) + 0.06 * (sp() - 0.5); return [v * 235, v * 245, 255]; }, true, [4, 4]);
  // is: blågrønne slier og hvite sprekker
  const ni = fbm(sz, 41, 4, 3);
  TX.ice = drawTex(sz, (x, s) => {
    const im = x.createImageData(s, s), d = im.data;
    for (let i = 0; i < s * s; i++) { const v = ni[i]; d[i * 4] = 215 + 40 * v; d[i * 4 + 1] = 238 + 17 * v; d[i * 4 + 2] = 250; d[i * 4 + 3] = 255; }
    x.putImageData(im, 0, 0);
    for (let k = 0; k < 14; k++) {
      x.strokeStyle = `rgba(255,255,255,${0.5 + sp() * 0.5})`; x.lineWidth = 0.6 + sp() * 1.6;
      let px = sp() * s, py = sp() * s; x.beginPath(); x.moveTo(px, py);
      for (let j = 0; j < 6; j++) { px += (sp() - 0.5) * 70; py += (sp() - 0.5) * 70; x.lineTo(px, py); }
      x.stroke();
    }
  }, true);
  // bakkedetaljer for terrainM: lineære gråtoner rundt 0.5
  const wrap = (p, l) => p < l ? [0, sz] : p > sz - l ? [0, -sz] : [0];
  TX.grass = drawTex(sz, (x, s) => {
    const im = x.createImageData(s, s), d = im.data; for (let i = 0; i < s * s; i++) { const v = 255 * (0.18 + 0.64 * (0.45 * n1[i] + 0.55 * n2[i])); d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255; } x.putImageData(im, 0, 0); x.lineCap = 'round'; // flekker av lyst og mørkt gress, strå oppå
    for (let k = 0; k < 3400; k++) {
      const px = sp() * s, py = sp() * s, a = sp() * 6.28, l = 3 + sp() * 7, v = 60 + sp() * 140 | 0;
      x.strokeStyle = v < 130 ? `rgba(0,0,0,${0.2 + sp() * 0.25})` : `rgba(255,255,255,${0.15 + sp() * 0.25})`; x.lineWidth = 1 + sp() * 1.5;
      for (const ox of wrap(px, l)) for (const oy of wrap(py, l)) { x.beginPath(); x.moveTo(px + ox, py + oy); x.lineTo(px + ox + Math.cos(a) * l, py + oy + Math.sin(a) * l); x.stroke(); }
    }
  });
  const ne = fbm(sz, 51, 8, 4);
  TX.earth = drawTex(sz, (x, s) => {
    const im = x.createImageData(s, s), d = im.data;
    for (let i = 0; i < s * s; i++) { const v = 255 * (0.3 + 0.4 * ne[i] + 0.1 * (sp() - 0.5)); d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255; }
    x.putImageData(im, 0, 0);
    for (let k = 0; k < 150; k++) {
      const px = 6 + sp() * (s - 12), py = 6 + sp() * (s - 12), r = 1.5 + sp() * 4, a = sp() * 3, v = 150 + sp() * 90 | 0;
      x.fillStyle = 'rgba(15,15,15,.55)'; x.beginPath(); x.ellipse(px + 1, py + 1.3, r, r * 0.75, a, 0, 7); x.fill();
      x.fillStyle = `rgb(${v},${v},${v})`; x.beginPath(); x.ellipse(px, py, r, r * 0.75, a, 0, 7); x.fill();
    }
  });
  TX.sand = pixTex(sz, (i, x, y) => 255 * (0.5 + 0.13 * Math.sin(y * 0.2 + n2[i] * 7 + x * 0.03) + 0.2 * (sp() - 0.5) + 0.12 * (n1[i] - 0.5)));
  // bjørkebark: hvit med svarte streker (lentikler) og mørke flekker
  TX.birch = drawTex(sz, (x, s) => {
    x.fillStyle = '#f3f0e8'; x.fillRect(0, 0, s, s);
    for (let k = 0; k < 40; k++) { x.fillStyle = `rgba(150,145,135,${0.08 + sp() * 0.14})`; x.fillRect(sp() * s, 0, 1 + sp() * 3, s); }
    for (let k = 0; k < 70; k++) { const px = sp() * s, py = sp() * s, w = 8 + sp() * 34, hh = 1 + sp() * 1.5; x.fillStyle = `rgba(28,26,24,${0.6 + sp() * 0.35})`; x.fillRect(px, py, w, hh); if (px + w > s) x.fillRect(px - s, py, w, hh); }
    for (let k = 0; k < 7; k++) { const px = 30 + sp() * (s - 60), py = 10 + sp() * (s - 20); x.fillStyle = 'rgba(30,28,26,.85)'; x.beginPath(); x.ellipse(px, py, 14 + sp() * 16, 3 + sp() * 4, 0, 0, 7); x.fill(); }
  }, true);
  // vann: normalkart fra myk støy, gir krusninger som speiler himmelen
  const nw = fbm(sz, 61, 8, 3), at = (x, y) => nw[((y + sz) % sz) * sz + (x + sz) % sz];
  TX.waterN = pixTex(sz, (i, x, y) => { const k = 7, nx = -(at(x + 1, y) - at(x - 1, y)) * k, ny = -(at(x, y + 1) - at(x, y - 1)) * k, l = Math.hypot(nx, ny, 1); return [(nx / l * 0.5 + 0.5) * 255, (ny / l * 0.5 + 0.5) * 255, (0.5 / l + 0.5) * 255]; });
}
Object.assign(K, { TX, rep, pixTex, drawTex, fbm, tnoise, lin, mkTex });

// ---------- former og materialer ----------
// PBR: MeshStandardMaterial som grunnmateriale, MeshPhysicalMaterial der det gir noe ekstra (pels, øyne, is, fisk)
const Lam = (c, o) => new THREE.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.85, metalness: 0 }, o));
const Phys = o => new THREE.MeshPhysicalMaterial(Object.assign({ roughness: 0.6, metalness: 0 }, o));
// kantlys: en myk fresnel-glød langs silhuetten, så oteren skiller seg fra snøen
function rimify(m, color = 0xdcefff, power = 2.6, strength = 0.32) {
  const u = { rimC: { value: new THREE.Color(color).multiplyScalar(strength) }, rimP: { value: power } };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    sh.fragmentShader = 'uniform vec3 rimC; uniform float rimP;\n' + sh.fragmentShader.replace('#include <opaque_fragment>',
      'outgoingLight += rimC * pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), rimP);\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => 'rim' + power;
  return m;
}
const SG = new THREE.SphereGeometry(1, 32, 24), SGlow = new THREE.SphereGeometry(1, 14, 10); // SGlow: Lett grafikk
function S(m, sx, sy, sz, x, y, z, parent) { const e = new THREE.Mesh(SG, m); e.scale.set(sx, sy, sz); e.position.set(x, y, z); e.castShadow = true; e.receiveShadow = true; parent.add(e); return e; }
const snowM = o => Lam(0xf4f9fc, Object.assign({ roughness: 1, roughnessMap: TX.snowRough, bumpMap: TX.snowBump, bumpScale: 1.2 }, o));
// pels for dyr (bever m.fl.): fløyelsglans, hårstrå som bump og kantlys, som oteren
const furMat = (c, sheen, o) => rimify(Phys(Object.assign({ color: c, roughness: 0.78, sheen: 1, sheenColor: sheen, sheenRoughness: 0.42, bumpMap: TX.fur, bumpScale: 0.9 }, o)));
// terreng med detaljteksturer. Geometrien trenger attributtet 'splat' (vec4: gress, jord, sand, stein; resten blir snø).
// Fargen kommer fra vertex-fargene; teksturene (i verdenskoordinater, to skalaer mot synlig gjentakelse) gir lys/skygge-detalj og relieff.
function terrainM(o = {}) {
  const { detail = 0.5, bump = 1, ...rest } = o;
  const m = Lam(0xffffff, Object.assign({ vertexColors: true, roughness: 0.95, bumpMap: TX.snowBump, bumpScale: bump }, rest));
  const u = { tG: { value: TX.grass }, tE: { value: TX.earth }, tS: { value: TX.sand }, tR: { value: TX.rockBump }, tN: { value: TX.snowBump }, dK: { value: detail } };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = 'attribute vec4 splat;\nvarying vec4 vSplat;\nvarying vec3 vWp;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvSplat = splat;\nvWp = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = 'uniform sampler2D tG, tE, tS, tR, tN;\nuniform float dK;\nvarying vec4 vSplat;\nvarying vec3 vWp;\n'
      + 'float tSm(sampler2D t, float s) { vec2 p = vWp.xz / s; return texture(t, p).r * 0.6 + texture(t, p * 0.17 + 0.37).r * 0.4; }\n'
      + sh.fragmentShader
        .replace('#include <color_fragment>', `#include <color_fragment>
  vec4 sw = vSplat; float sn = max(0.0, 1.0 - sw.x - sw.y - sw.z - sw.w);
  float tD = 0.5 + sw.x * (tSm(tG, 1.3) - 0.5) + sw.y * (tSm(tE, 1.9) - 0.5) + sw.z * (tSm(tS, 1.4) - 0.5) + sw.w * (tSm(tR, 4.5) - 0.5) + sn * (tSm(tN, 3.0) - 0.62);
  float tF = 1.0 - 0.7 * smoothstep(45.0, 150.0, length(vViewPosition));
  diffuseColor.rgb *= 1.0 + (tD - 0.5) * 2.0 * dK * tF;`)
        .replace('#include <normal_fragment_maps>', THREE.ShaderChunk.normal_fragment_maps.replace('dHdxy_fwd()', 'vec2(dFdx(tD), dFdy(tD)) * bumpScale * tF'));
  };
  m.customProgramCacheKey = () => 'terrain';
  return m;
}
Object.assign(K, { Lam, Phys, rimify, SG, S, snowM, furMat, terrainM });

function textTex(lines, w, ht, bg, fg, px) {
  const c = document.createElement('canvas'); c.width = w; c.height = ht; const x = c.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, w, ht);
  if (bg === '#8a5a32') { x.strokeStyle = '#5a3a1e'; x.lineWidth = 10; x.strokeRect(5, 5, w - 10, ht - 10); }
  x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
  lines.forEach((l, i) => {
    let f = i ? px * 0.62 : px;
    x.font = `800 ${f}px "Baloo 2", Nunito, sans-serif`;
    const mw = x.measureText(l).width; if (mw > w * 0.86) { f *= w * 0.86 / mw; x.font = `800 ${f}px "Baloo 2", Nunito, sans-serif`; }
    x.fillText(l, w / 2, ht / 2 + (i - (lines.length - 1) / 2) * px * 1.05);
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ANISO; return t;
}
const woodM = Lam(0x8a5a32, { map: TX.wood, bumpMap: TX.woodBump, bumpScale: 0.6, roughness: 0.75 });
function sign(lines, w = 3) {
  const g = new THREE.Group();
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 2.2, 6), woodM); post.position.y = 1.1; g.add(post);
  const mats = [woodM, woodM, woodM, woodM, Lam(0xffffff, { map: textTex(lines, 512, 256, '#8a5a32', '#fff3df', 92), bumpMap: TX.woodBump, bumpScale: 0.4, roughness: 0.8 }), woodM];
  const board = new THREE.Mesh(new THREE.BoxGeometry(w, w / 2, 0.12), mats); board.position.set(0, 2.1, 0.17); g.add(board); // foran stolpen
  g.children.forEach(c => c.castShadow = true);
  return g;
}
// flate som følger terrenget: fn(u,v) gir [x,z], u og v fra 0 til 1
function grid(ni, nj, fn, hfn, lift, mat, parent, uv = [1, 1]) {
  const pos = [], uvs = [], idx = [];
  for (let i = 0; i <= ni; i++) for (let j = 0; j <= nj; j++) {
    const u = j / nj, v = i / ni, [x, z] = fn(u, v);
    pos.push(x, (typeof lift === 'function' ? lift(x, z) : hfn(x, z) + lift), z); uvs.push(u * uv[0], v * uv[1]);
  }
  for (let i = 0; i < ni; i++) for (let j = 0; j < nj; j++) { const a = i * (nj + 1) + j, b = a + nj + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; parent.add(m); return m;
}
Object.assign(K, { textTex, sign, grid, woodM });

// ---------- trær, steiner, busker (instanser) ----------
const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
function inst(geo, mat, n, parent) { const m = new THREE.InstancedMesh(geo, mat, Math.max(1, n)); m.castShadow = m.receiveShadow = true; m.count = n; parent.add(m); return m; }
function pines(list, parent, capColor = 0xf4f9fc) {
  const n = list.length;
  const trunkG = new THREE.CylinderGeometry(0.22, 0.3, 1.4, 7); trunkG.translate(0, 0.7, 0);
  const coneG = new THREE.ConeGeometry(1, 1.6, 16); coneG.translate(0, 0.8, 0);
  const capG = new THREE.ConeGeometry(1, 0.8, 16); capG.translate(0, 0.4, 0);
  const barkM = Lam(0x6b4426, { map: rep(TX.bark, 2, 1), bumpMap: rep(TX.barkBump, 2, 1), bumpScale: 1.5, roughness: 0.95 });
  const needleM = Lam(0x357560, { map: rep(TX.needle, 8, 2.4), bumpMap: rep(TX.needle, 8, 2.4), bumpScale: 1.4, roughness: 0.8 });
  const capM = capColor === 0xf4f9fc ? snowM({ roughnessMap: rep(TX.snowRough, 2, 1), bumpMap: rep(TX.snowBump, 2, 1) }) : Lam(capColor, { map: rep(TX.needle, 5, 1.2), bumpMap: rep(TX.needle, 5, 1.2), bumpScale: 1.4, roughness: 0.8 });
  const trunk = inst(trunkG, barkM, n, parent), green = inst(coneG, needleM, n * 3, parent), caps = inst(capG, capM, n * 3, parent);
  const tiers = [[1.6, 1.0], [1.25, 2.0], [0.85, 3.0]];
  list.forEach((t, i) => {
    _q.setFromAxisAngle(UP, R() * 6.28);
    _m4.compose(_v.set(t.x, t.y - 0.1, t.z), _q, _s.set(t.s, t.s, t.s)); trunk.setMatrixAt(i, _m4);
    tiers.forEach(([r, y], k) => {
      _m4.compose(_v.set(t.x, t.y + y * t.s, t.z), _q, _s.set(r * t.s, t.s, r * t.s)); green.setMatrixAt(i * 3 + k, _m4);
      _m4.compose(_v.set(t.x, t.y + (y + 0.82) * t.s, t.z), _q, _s.set(r * 0.56 * t.s, t.s, r * 0.56 * t.s)); caps.setMatrixAt(i * 3 + k, _m4);
    });
  });
}
function birches(list, parent, leafC = 0x9cc85a) {
  const n = list.length;
  const trunkG = new THREE.CylinderGeometry(0.14, 0.2, 4.2, 7); trunkG.translate(0, 2.1, 0);
  const birchT = rep(TX.birch, 1, 2), trunk = inst(trunkG, Lam(0xffffff, { map: birchT, bumpMap: birchT, bumpScale: 1.2, roughness: 0.7 }), n, parent);
  const leaves = inst(new THREE.IcosahedronGeometry(1, 1), Lam(leafC, { flatShading: true, bumpMap: TX.needle, bumpScale: 1, roughness: 0.75 }), n * 3, parent);
  list.forEach((t, i) => {
    _q.setFromAxisAngle(UP, R() * 6.28);
    _m4.compose(_v.set(t.x, t.y - 0.1, t.z), _q, _s.set(t.s, t.s, t.s)); trunk.setMatrixAt(i, _m4);
    [[0, 4.6, 0, 1.5], [0.7, 3.9, 0.3, 1.1], [-0.6, 4.0, -0.4, 1.15]].forEach(([dx, y, dz, r], k) => { _m4.compose(_v.set(t.x + dx * t.s, t.y + y * t.s, t.z + dz * t.s), _q, _s.set(r * t.s, r * 0.9 * t.s, r * t.s)); leaves.setMatrixAt(i * 3 + k, _m4); });
  });
}
function rocks(list, parent, capColor) {
  const rm = inst(new THREE.DodecahedronGeometry(1, 0), Lam(0x7d8590, { flatShading: true, map: TX.rock, bumpMap: TX.rockBump, bumpScale: 2, roughness: 0.9 }), list.length, parent);
  const cm = capColor ? inst(new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), capColor === 0xf4f9fc ? snowM() : Lam(capColor), list.length, parent) : null;
  list.forEach((r, i) => {
    _q.setFromAxisAngle(UP, R() * 6.28);
    _m4.compose(_v.set(r.x, r.y + r.r * (r.sink ?? 0.35), r.z), _q, _s.set(r.r, r.r * (r.flat || 0.8), r.r)); rm.setMatrixAt(i, _m4);
    if (cm) { _m4.compose(_v.set(r.x, r.y + r.r * ((r.sink ?? 0.35) + 0.43 * (r.flat || 0.8) / 0.8), r.z), _q, _s.set(r.r * 0.8, r.r * 0.35, r.r * 0.8)); cm.setMatrixAt(i, _m4); }
  });
}
function blobs(list, parent, color) {
  const m = inst(new THREE.IcosahedronGeometry(1, 1), Lam(color, { flatShading: true, bumpMap: TX.needle, bumpScale: 1 }), list.length, parent);
  list.forEach((b, i) => { _q.setFromAxisAngle(UP, R() * 6.28); _m4.compose(_v.set(b.x, b.y, b.z), _q, _s.set(b.r, b.r * (b.flat || 0.8), b.r)); m.setMatrixAt(i, _m4); });
}
Object.assign(K, { pines, birches, rocks, blobs, inst });

// ---------- fisk ----------
const FT = { fisk: { c: 0x8fb3c9, s: 1, v: 10 }, laks: { c: 0xf08a6a, s: 1.35, v: 50 }, gull: { c: 0xffc21a, s: 1.3, v: 200 } };
const tailG = new THREE.ConeGeometry(0.22, 0.35, 4); tailG.rotateZ(-Math.PI / 2); tailG.scale(1, 1, 0.3);
const eyeG = new THREE.SphereGeometry(0.05, 8, 6), eyeM = new THREE.MeshBasicMaterial({ color: 0x10283a });
const fishMat = {};
// skjell: små buer som bump, blanke fisker med clearcoat; gullfisken er metall og lyser litt (gløder med bloom)
TX.scales = drawTex(64, (x, s) => { x.fillStyle = '#fff'; x.fillRect(0, 0, s, s); x.strokeStyle = '#555'; x.lineWidth = 1.5; for (let r = 0; r < 9; r++) for (let c = 0; c < 9; c++) { x.beginPath(); x.arc(c * 8 + (r % 2) * 4, r * 8, 5, 0.2, Math.PI - 0.2); x.stroke(); } }, false, [4, 2]);
for (const k in FT) fishMat[k] = k === 'gull'
  ? Phys({ color: FT[k].c, metalness: 1, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.05, emissive: 0xffa800, emissiveIntensity: 0.55, bumpMap: TX.scales, bumpScale: 0.5 })
  : Phys({ color: FT[k].c, metalness: 0.35, roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.1, iridescence: k === 'fisk' ? 0.6 : 0.3, bumpMap: TX.scales, bumpScale: 0.6 });
const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 4, 64, 64, 64); g.addColorStop(0, 'rgba(255,230,120,.9)'); g.addColorStop(1, 'rgba(255,200,40,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
function glow(scale) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); sp.scale.set(scale, scale, 1); return sp; }
function fish(lv, x, z, y, t, parent, extra) {
  const g = new THREE.Group(), m = fishMat[t];
  const b = new THREE.Mesh(SG, m); b.scale.set(0.5, 0.26, 0.16); g.add(b);
  const tl = new THREE.Mesh(tailG, m); tl.position.x = -0.55; g.add(tl);
  [-1, 1].forEach(s => { const e = new THREE.Mesh(eyeG, eyeM); e.position.set(0.3, 0.06, s * 0.12); g.add(e); });
  if (t === 'gull') g.add(glow(3));
  g.scale.setScalar(FT[t].s * 1.3);
  b.castShadow = true; // bare kroppen kaster skygge: halen og øynene ga mange ekstra tegnekall i skyggepasset
  g.position.set(x, y, z); parent.add(g);
  const f = Object.assign({ x, y, z, cy: y, t, m: g, on: true, ph: R() * 6 }, extra || {});
  lv.fishes.push(f); return f;
}
Object.assign(K, { FT, fish, glow, glowTex, eyeM });

// ---------- oteren ----------
function mkOtter() {
  // pels: fløyelsglans (sheen), hårstrå som bump og kantlys
  const fur = (c, sheen, o) => rimify(Phys(Object.assign({ color: c, roughness: 0.78, sheen: 1, sheenColor: sheen, sheenRoughness: 0.42, bumpMap: TX.fur, bumpScale: 0.9 }, o)));
  const furM = fur(0x7b4a2a, 0xd9a878), darkM = fur(0x5c381f, 0xb88458), bellyM = fur(0xecd0a2, 0xe8c48e, { sheen: 0.5 }), maskM = fur(0xf3d9b6, 0xf0d2a8, { sheen: 0.5 }), innerM = Lam(0x4a2a16);
  const noseM = Phys({ color: 0x2a1a14, roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.15 });
  // store blanke øyne: dypt svarte, med en blank lakk som bare speiler svakt (de hvite prikkene er tegnede høylys)
  const eyeMat = Phys({ color: 0x010101, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06, specularIntensity: 0.25, envMapIntensity: 0.25 });
  const whiteM = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const pinkM = Lam(0xff8fa3, { transparent: true, opacity: 0.7, roughness: 0.9 });
  const root = new THREE.Group(), tilt = new THREE.Group(), pose = new THREE.Group();
  root.add(tilt); tilt.add(pose);
  S(furM, 0.52, 0.62, 0.46, 0, 0.62, 0, pose);
  S(bellyM, 0.38, 0.47, 0.2, 0, 0.6, 0.31, pose);
  const legs = [-1, 1].map(s => S(darkM, 0.16, 0.1, 0.24, s * 0.22, 0.08, 0.12, pose));
  const tail = new THREE.Group(); tail.position.set(0, 0.32, -0.36); pose.add(tail);
  S(furM, 0.15, 0.13, 0.55, 0, 0, -0.42, tail);
  const arms = [-1, 1].map(s => { const g = new THREE.Group(); g.position.set(s * 0.36, 0.92, 0.14); pose.add(g); S(darkM, 0.12, 0.25, 0.12, 0, -0.2, 0, g); return g; });
  const head = new THREE.Group(); head.position.y = 1.1; pose.add(head);
  S(furM, 0.5, 0.44, 0.45, 0, 0.36, 0, head);
  S(maskM, 0.31, 0.21, 0.2, 0, 0.22, 0.33, head);
  [-1, 1].forEach(s => { S(furM, 0.13, 0.13, 0.1, s * 0.34, 0.64, -0.02, head); S(innerM, 0.07, 0.07, 0.05, s * 0.34, 0.64, 0.05, head); S(pinkM, 0.085, 0.05, 0.04, s * 0.31, 0.2, 0.36, head); });
  const eyes = [-1, 1].map(s => { const g = new THREE.Group(); g.position.set(s * 0.19, 0.43, 0.35); head.add(g); S(eyeMat, 0.125, 0.14, 0.09, 0, 0, 0, g); S(whiteM, 0.045, 0.045, 0.03, -0.045, 0.05, 0.075, g); S(whiteM, 0.02, 0.02, 0.015, 0.045, -0.045, 0.08, g); return g; });
  S(noseM, 0.075, 0.05, 0.05, 0, 0.33, 0.52, head);
  const wp = []; [-1, 1].forEach(s => { wp.push(s * 0.14, 0.26, 0.5, s * 0.44, 0.3, 0.46, s * 0.14, 0.22, 0.5, s * 0.43, 0.17, 0.45); });
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3));
  head.add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: 0x3a2a20 })));
  // vinterkostyme
  const wool = (c, sh) => Phys({ color: c, roughness: 0.95, sheen: 1, sheenColor: sh, sheenRoughness: 0.6, bumpMap: TX.knit, bumpScale: 1.5 });
  const redM = wool(0xd6403a, 0xff9a90), snowM = wool(0xffffff, 0xffffff);
  const hat = new THREE.Group(); head.add(hat);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), redM); dome.scale.set(0.49, 0.42, 0.46); dome.position.y = 0.5; dome.castShadow = true; hat.add(dome);
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.07, 8, 28), snowM); band.rotation.x = Math.PI / 2; band.scale.set(1.02, 0.95, 1); band.position.y = 0.52; hat.add(band);
  S(snowM, 0.13, 0.13, 0.13, 0, 0.95, 0, hat);
  const scarf = new THREE.Group(); pose.add(scarf);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.1, 8, 22), redM); ring.rotation.x = Math.PI / 2; ring.position.set(0, 1.1, 0.02); ring.castShadow = true; scarf.add(ring);
  const end = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.44, 0.06), redM); end.position.set(0.17, 0.88, 0.42); end.rotation.z = 0.15; scarf.add(end);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.07), snowM); stripe.position.set(0.15, 0.8, 0.42); stripe.rotation.z = 0.15; scarf.add(stripe);
  // selebukse
  const denM = Lam(0x3d72c0, { map: TX.denim, bumpMap: TX.denim, bumpScale: 0.8, roughness: 0.9 }), denD = Lam(0x2f5c9e, { map: TX.denim, roughness: 0.9 }), goldM = Phys({ color: 0xf0b43a, metalness: 1, roughness: 0.28, clearcoat: 0.5 });
  const overalls = new THREE.Group(); pose.add(overalls);
  const pants = new THREE.Mesh(new THREE.SphereGeometry(1, 22, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), denM);
  pants.scale.set(0.56, 0.66, 0.58); pants.position.y = 0.62; pants.castShadow = true; overalls.add(pants);
  const bib = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.07), denM); bib.position.set(0, 0.8, 0.5); bib.rotation.x = -0.16; overalls.add(bib);
  [-1, 1].forEach(s => {
    const st = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.46, 0.04), denM); st.position.set(s * 0.17, 1.02, 0.38); st.rotation.x = 0.65; overalls.add(st);
    S(goldM, 0.04, 0.04, 0.03, s * 0.16, 0.94, 0.55, overalls);
  });
  const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.12, 0.03), denD); pocket.position.set(0, 0.77, 0.545); pocket.rotation.x = -0.16; overalls.add(pocket);
  const ptail = new THREE.Mesh(tailG, fishMat.fisk); ptail.rotation.z = Math.PI / 2; ptail.position.set(0.03, 0.89, 0.54); ptail.scale.setScalar(0.6); overalls.add(ptail);
  // superkappe: henger fra nakken og løftes bakover med farten
  const cape = new THREE.Group(); cape.position.set(0, 1.12, -0.3); pose.add(cape);
  const capeG = new THREE.PlaneGeometry(0.78, 1.0, 6, 8); capeG.translate(0, -0.5, 0);
  { const p = capeG.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, -0.18 * (1 - (x / 0.39) ** 2) * (0.4 - y * 0.6)); p.setX(i, x * (1 - y * 0.35)); } capeG.computeVertexNormals(); }
  const capeM = Phys({ color: 0xef7d22, roughness: 0.55, sheen: 1, sheenColor: 0xffc080, sheenRoughness: 0.35, side: THREE.DoubleSide });
  const capeMesh = new THREE.Mesh(capeG, capeM); capeMesh.castShadow = true; cape.add(capeMesh);
  const starSh = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 - Math.PI / 2, rr2 = i % 2 ? 0.045 : 0.11; const px = Math.cos(a) * rr2, py = -Math.sin(a) * rr2; i ? starSh.lineTo(px, py) : starSh.moveTo(px, py); }
  const capeStar = new THREE.Mesh(new THREE.ExtrudeGeometry(starSh, { depth: 0.02, bevelEnabled: false }), Phys({ color: 0xffd23a, metalness: 1, roughness: 0.25, emissive: 0x7a5200, emissiveIntensity: 0.4 }));
  capeStar.position.set(0, -0.42, -0.2); capeStar.rotation.y = Math.PI; cape.add(capeStar);
  // fiskeskipper: gul sydvest og regnjakke
  const oilM = Phys({ color: 0xf2c11a, roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.2 });
  const skipper = new THREE.Group(), sydvest = new THREE.Group(); pose.add(skipper); head.add(sydvest);
  const coat = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 16, 0, Math.PI * 2, 0.5, 2.05), oilM); coat.scale.set(0.565, 0.665, 0.5); coat.position.y = 0.63; coat.castShadow = true; skipper.add(coat);
  for (let i = 0; i < 3; i++) S(Lam(0x2a2a2a, { roughness: 0.4 }), 0.035, 0.035, 0.02, 0, 0.92 - i * 0.17, 0.5 - i * 0.012, skipper);
  const col = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.07, 8, 22), oilM); col.rotation.x = Math.PI / 2; col.position.set(0, 1.12, 0.02); skipper.add(col);
  const sd = new THREE.Mesh(new THREE.SphereGeometry(1, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2), oilM); sd.scale.set(0.5, 0.4, 0.48); sd.position.y = 0.5; sd.castShadow = true; sydvest.add(sd);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.64, 0.68, 0.035, 28), oilM); brim.scale.z = 1.18; brim.position.set(0, 0.5, -0.08); brim.rotation.x = -0.18; brim.castShadow = true; sydvest.add(brim);
  // svimmelhetsstjerner
  const stars = new THREE.Group(); stars.position.y = 1.05; head.add(stars);
  const starM = Lam(0xffd21f, { emissive: 0xffc000, emissiveIntensity: 1.2 });
  for (let i = 0; i < 3; i++) { const st = new THREE.Mesh(new THREE.OctahedronGeometry(0.1), starM); st.position.set(Math.cos(i * 2.09) * 0.45, 0, Math.sin(i * 2.09) * 0.45); stars.add(st); }
  stars.visible = false;
  // dykker: svømmebriller på panna (dras ned over øynene under vann) og snorkel
  const goggles = new THREE.Group(); goggles.position.set(0, 0.64, 0.04); head.add(goggles);
  const gogM = Phys({ color: 0xff7a1a, roughness: 0.35, clearcoat: 0.8 }), lensM = Phys({ color: 0x9fe6ff, roughness: 0.05, metalness: 0.2, clearcoat: 1, transparent: true, opacity: 0.75 });
  const strap = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.035, 8, 30), Lam(0x203040, { roughness: 0.7 })); strap.rotation.x = Math.PI / 2 - 0.15; goggles.add(strap);
  [-1, 1].forEach(s => { const fr = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.035, 8, 18), gogM); fr.position.set(s * 0.17, 0.02, 0.41); fr.rotation.y = s * 0.25; goggles.add(fr); const ln = new THREE.Mesh(new THREE.CircleGeometry(0.1, 18), lensM); ln.position.set(s * 0.17, 0.02, 0.425); ln.rotation.y = s * 0.25; goggles.add(ln); });
  const snork = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0.42, 0.95, 0.02), new THREE.Vector3(0.47, 0.6, 0.1), new THREE.Vector3(0.4, 0.25, 0.32), new THREE.Vector3(0.15, 0.2, 0.5)]), 16, 0.04, 8), gogM); head.add(snork);
  goggles.userData.snork = snork;
  // sommer: krans av hvitveis, smørblomst og rødkløver
  const crown = new THREE.Group(); crown.position.y = 0.66; head.add(crown);
  const vine = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.04, 6, 28), Lam(0x5a9a3a, { roughness: 0.8 })); vine.rotation.x = Math.PI / 2; crown.add(vine);
  const flC = [0xffffff, 0xffd21f, 0xe0507a], cM = Lam(0xffc21a, { roughness: 0.6 });
  for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, f = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.03, 6), Lam(flC[i % 3], { roughness: 0.7 })); f.position.set(Math.cos(a) * 0.4, 0.03, Math.sin(a) * 0.4); f.rotation.set(Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5); crown.add(f); S(cM, 0.035, 0.03, 0.035, Math.cos(a) * 0.4, 0.06, Math.sin(a) * 0.4, crown); }
  // fiskehandler: hvitt forkle med blå striper og en blå sixpence
  const stripeT = drawTex(128, (x, s) => { x.fillStyle = '#f7f7f2'; x.fillRect(0, 0, s, s); x.fillStyle = '#2f5d9a'; for (let i = 0; i < 8; i++) x.fillRect(i * 16 + 2, 0, 5, s); }, true);
  const apronM = Phys({ color: 0xffffff, map: stripeT, roughness: 0.7, sheen: 0.6, sheenColor: 0xffffff, side: THREE.DoubleSide });
  const monger = new THREE.Group(), mcap = new THREE.Group(); pose.add(monger); head.add(mcap);
  const apr = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 14, Math.PI * 0.18, Math.PI * 0.64, 0.95, 1.55), apronM); apr.scale.set(0.57, 0.655, 0.56); apr.position.set(0, 0.62, 0); apr.castShadow = true; monger.add(apr);
  const neck = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.025, 6, 22), Lam(0xf2f2ec)); neck.rotation.x = Math.PI / 2 - 0.25; neck.position.set(0, 1.1, 0.04); monger.add(neck);
  const belt = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.03, 6, 28), Lam(0xf2f2ec)); belt.rotation.x = Math.PI / 2; belt.scale.set(1.1, 1.06, 1); belt.position.set(0, 0.72, 0.02); monger.add(belt);
  const capM = Phys({ color: 0x34506e, roughness: 0.9, sheen: 1, sheenColor: 0x9ab4d8, bumpMap: TX.knit, bumpScale: 1.2 });
  const cdome = new THREE.Mesh(new THREE.SphereGeometry(1, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2), capM); cdome.scale.set(0.52, 0.27, 0.52); cdome.position.set(0, 0.6, -0.03); cdome.rotation.x = -0.06; cdome.castShadow = true; mcap.add(cdome);
  const cbrim = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.04, 24, 1, false, -Math.PI / 2, Math.PI), capM); cbrim.scale.z = 0.95; cbrim.position.set(0, 0.67, 0.33); cbrim.rotation.x = 0.1; mcap.add(cbrim);
  S(capM, 0.05, 0.03, 0.05, 0, 0.87, -0.04, mcap);
  scene.add(root);
  return { root, tilt, pose, head, arms, legs, tail, eyes, hat, scarf, overalls, ptail, stars, cape, skipper, sydvest, goggles, crown, monger, mcap, furM, darkM };
}
// lillesøster Nuppa: lysere pels, ekstra store øyne og en rosa sløyfe
function mkNuppa() {
  const furM = furMat(0xb48254, 0xf0c896), darkM = furMat(0x8a5a36, 0xc89a6a), bellyM = furMat(0xf3dcb8, 0xf6e2c0, { sheen: 0.5 });
  const eyeMat = Phys({ color: 0x010101, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06, specularIntensity: 0.25, envMapIntensity: 0.25 });
  const whiteM = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), pinkM = Phys({ color: 0xff6fa5, roughness: 0.45, sheen: 1, sheenColor: 0xffc0d8 });
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  S(furM, 0.5, 0.56, 0.45, 0, 0.58, 0, body);
  S(bellyM, 0.36, 0.42, 0.2, 0, 0.56, 0.3, body);
  const tail = new THREE.Group(); tail.position.set(0, 0.3, -0.34); body.add(tail); S(furM, 0.13, 0.11, 0.42, 0, 0, -0.32, tail);
  const arms = [-1, 1].map(s => { const a = new THREE.Group(); a.position.set(s * 0.34, 0.85, 0.14); body.add(a); S(darkM, 0.12, 0.24, 0.12, 0, -0.18, 0, a); return a; });
  [-1, 1].forEach(s => S(darkM, 0.15, 0.1, 0.22, s * 0.2, 0.08, 0.1, body));
  const head = new THREE.Group(); head.position.y = 1.0; body.add(head);
  S(furM, 0.56, 0.5, 0.5, 0, 0.4, 0, head);
  S(bellyM, 0.33, 0.22, 0.22, 0, 0.24, 0.37, head);
  [-1, 1].forEach(s => S(furM, 0.14, 0.14, 0.1, s * 0.38, 0.72, -0.02, head));
  const eyes = [-1, 1].map(s => { const e = new THREE.Group(); e.position.set(s * 0.21, 0.48, 0.38); head.add(e); S(eyeMat, 0.15, 0.17, 0.1, 0, 0, 0, e); S(whiteM, 0.055, 0.055, 0.03, -0.05, 0.06, 0.085, e); S(whiteM, 0.025, 0.025, 0.02, 0.05, -0.05, 0.09, e); return e; });
  S(Phys({ color: 0x2a1a14, roughness: 0.32, clearcoat: 0.8 }), 0.08, 0.055, 0.05, 0, 0.36, 0.58, head);
  // sløyfe
  const bow = new THREE.Group(); bow.position.set(0.24, 0.86, 0.05); bow.rotation.z = -0.35; head.add(bow);
  [-1, 1].forEach(s => { const c = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.2, 12), pinkM); c.rotation.z = s * Math.PI / 2; c.position.x = s * 0.1; bow.add(c); });
  S(pinkM, 0.05, 0.05, 0.05, 0, 0, 0, bow);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return { g, body, head, arms, tail, eyes };
}
const OT = mkOtter();
// Lett grafikk: de andre dyrene får enklere kuler, og glans, lakk og regnbueskimmer slås av (oteren og Nuppa beholder sitt)
const LITE_PROPS = ['sheen', 'clearcoat', 'iridescence'];
function liteScene() {
  const lite = SAVE.gfx === 'lett', mine = new Set(); OT.root.traverse(o => mine.add(o));
  [scene, ...Object.values(K.levels).map(l => l.group).filter(Boolean)].forEach(root => root.traverse(o => {
    if (!o.isMesh || mine.has(o)) return;
    if (o.geometry === SG || o.geometry === SGlow) o.geometry = lite ? SGlow : SG;
    (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => {
      if (!m || !m.isMeshPhysicalMaterial) return;
      const u = m.userData;
      if (lite) { if (!u.orig) u.orig = LITE_PROPS.map(p => m[p]); LITE_PROPS.forEach(p => m[p] = 0); }
      else if (u.orig) LITE_PROPS.forEach((p, i) => m[p] = u.orig[i]);
    });
  }));
}
// Nuppa rir på ryggen, og ligger på magen hans når han flyter på ryggen
OT.nuppa = mkNuppa(); OT.nuppa.g.scale.setScalar(0.42); OT.nuppa.g.visible = false; OT.pose.add(OT.nuppa.g);
K.OT = OT; K.mkNuppa = mkNuppa;
const nuppaOn = () => SAVE.unlocked.includes('nuppa') && (SAVE.withNuppa !== false || !!(LV && LV.forceNuppa && LV.forceNuppa())) && !(LV && LV.noNuppa && LV.noNuppa());
K.nuppaOn = () => nuppaOn();

// ---------- partikler ----------
const dotTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 30); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.6, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
const PN = 360, pp = new Float32Array(PN * 3).fill(-9999), pv = new Float32Array(PN * 3), pl = new Float32Array(PN), pb = new Uint8Array(PN); // pb: bobler stiger i stedet for å falle
const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
const pts = new THREE.Points(pg, new THREE.PointsMaterial({ color: 0xffffff, size: 0.28, map: dotTex, transparent: true, depthWrite: false }));
pts.frustumCulled = false; scene.add(pts);
let pIdx = 0;
function emit(x, y, z, vx, vy, vz, bub) { const i = pIdx++ % PN; pb[i] = bub ? 1 : 0; pp[i * 3] = x; pp[i * 3 + 1] = y; pp[i * 3 + 2] = z; pv[i * 3] = vx; pv[i * 3 + 1] = vy; pv[i * 3 + 2] = vz; pl[i] = 0.5 + R() * 0.4; }
const FN = 600, fp = new Float32Array(FN * 3);
for (let i = 0; i < FN; i++) { fp[i * 3] = rr(-30, 30); fp[i * 3 + 1] = rr(-15, 15); fp[i * 3 + 2] = rr(-30, 30); }
const fgeo = new THREE.BufferGeometry(); fgeo.setAttribute('position', new THREE.BufferAttribute(fp, 3));
const flakes = new THREE.Points(fgeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.16, map: dotTex, transparent: true, opacity: 0.9, depthWrite: false }));
flakes.frustumCulled = false; scene.add(flakes);
K.emit = emit;
const blob = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 4, 32, 32, 31); g.addColorStop(0, 'rgba(20,30,40,1)'); g.addColorStop(0.55, 'rgba(20,30,40,.6)'); g.addColorStop(1, 'rgba(20,30,40,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.7), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, opacity: 0.42, polygonOffset: true, polygonOffsetFactor: -2 })); m.rotation.x = -Math.PI / 2; m.visible = false; scene.add(m); return m; })();
function splash(x, y, z, n = 18, f = 1) { for (let i = 0; i < n; i++) emit(x, y + 0.1, z, rr(-2.5, 2.5) * f, rr(2, 5) * f, rr(-2.5, 2.5) * f); }
K.splash = splash;

// ---------- lyd ----------
let AC = null, master = null, wind = null, muted = false;
// helt stille i pause og når lyden er slått av
function volume() { if (master) master.gain.value = muted || G.st === 'pause' ? 0 : 0.6; }
function audioInit() {
  if (AC) { AC.resume && AC.resume(); return; }
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    master = AC.createGain(); master.gain.value = muted ? 0 : 0.6; master.connect(AC.destination);
    const len = AC.sampleRate * 2, buf = AC.createBuffer(1, len, AC.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = AC.createBufferSource(); src.buffer = buf; src.loop = true;
    const bp = AC.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 800; bp.Q.value = 0.7;
    const g = AC.createGain(); g.gain.value = 0;
    src.connect(bp); bp.connect(g); g.connect(master); src.start();
    wind = { g, bp };
  } catch (e) { AC = null; }
}
function tone(f0, f1, dur, type = 'sine', vol = 0.15, delay = 0) {
  if (!AC) return;
  const t = AC.currentTime + delay, o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.03);
}
const SFX = {
  fisk: () => tone(700, 1050, 0.12, 'triangle', 0.18),
  laks: () => { tone(520, 780, 0.12, 'triangle', 0.18); tone(780, 1170, 0.16, 'triangle', 0.18, 0.1); },
  gull: () => [660, 830, 990, 1320].forEach((f, i) => tone(f, f * 1.02, 0.2, 'triangle', 0.16, i * 0.09)),
  hopp: () => tone(300, 640, 0.16, 'sine', 0.2),
  flop: () => tone(220, 90, 0.18, 'sine', 0.25),
  krasj: () => tone(150, 50, 0.3, 'sawtooth', 0.14),
  orn: () => { tone(1500, 900, 0.5, 'sawtooth', 0.05); tone(1450, 880, 0.45, 'square', 0.025, 0.06); },
  maal: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.32, 'triangle', 0.18, i * 0.14)),
  atsjo: () => { tone(900, 1400, 0.12, 'sine', 0.1); tone(420, 160, 0.22, 'sawtooth', 0.08, 0.16); },
  land: () => tone(170, 80, 0.1, 'sine', 0.15),
  plask: () => { tone(420, 90, 0.25, 'sine', 0.22); tone(1200, 300, 0.18, 'triangle', 0.05, 0.03); },
  grein: () => { tone(500, 500, 0.08, 'square', 0.06); tone(750, 750, 0.12, 'square', 0.06, 0.08); },
  unge: () => [1100, 1400, 1250, 1600].forEach((f, i) => tone(f, f * 1.1, 0.07, 'sine', 0.1, i * 0.07)),
  prat: () => [0, 1, 2].forEach(i => tone(180 + R() * 90, 160 + R() * 60, 0.08, 'square', 0.04, i * 0.09)),
  premie: () => [523, 659, 784, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.22, 'triangle', 0.16, i * 0.11)),
  sklie: () => tone(300, 900, 0.6, 'sine', 0.12)
};
const sfx = k => { try { SFX[k](); } catch (e) { } };
K.sfx = sfx; K.tone = tone;

// ---------- lagring ----------
const KEY = 'oterdalen-v1';
const SAVE = { unlocked: ['kosebollen'], best: {}, costume: 'kosebollen', done: {}, level: 'snofjellet' };
try { Object.assign(SAVE, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { }
if (typeof SAVE.best !== 'object' || !SAVE.best) SAVE.best = { snofjellet: +SAVE.best || 0 };
if (!SAVE.done) SAVE.done = {};
if (SAVE.unlocked.includes('vinter')) SAVE.done.snofjellet = true;
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(SAVE)); } catch (e) { } };
Object.assign(K, { SAVE, save });

// ---------- grafikkvalg ----------
// Normal: ingen etterbehandling, lavere oppløsning (nettbrett). Høy: kontaktskygger (GTAO) og glød (bloom).
const isCoarse = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;
if (!['hoy', 'normal', 'lett'].includes(SAVE.gfx)) SAVE.gfx = isCoarse ? 'normal' : 'hoy';
function buildComposer() {
  const F = window.FX; if (!F) return false;
  const w = innerWidth, h = innerHeight;
  composer = new F.EffectComposer(renderer, new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 }));
  composer.addPass(new F.RenderPass(scene, cam));
  gtao = new F.GTAOPass(scene, cam, w, h);
  gtao.updateGtaoMaterial({ radius: 1.1, distanceExponent: 1.6, thickness: 1.5, scale: 1.1, samples: 12, distanceFallOff: 1 });
  gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
  gtao.blendIntensity = 0.85;
  // GTAO skjuler punkter og linjer, men ikke sprites: da blir lysglorier (gullfisk, godbiter) mørke firkanter. Skjul dem i AO-passet.
  const gtaoRender = gtao.render.bind(gtao), hid = [];
  gtao.render = (...a) => {
    scene.traverseVisible(o => { if (o.isSprite) hid.push(o); });
    hid.forEach(o => o.visible = false);
    try { gtaoRender(...a); } finally { hid.forEach(o => o.visible = true); hid.length = 0; }
  };
  composer.addPass(gtao);
  // høy terskel og lav styrke: bare gullfisk, glitter og blanke høylys gløder
  bloom = new F.UnrealBloomPass(new THREE.Vector2(w, h), 0.32, 0.45, 2.4);
  composer.addPass(bloom);
  composer.addPass(new F.OutputPass());
  return true;
}
// Lett: lavere oppløsning (justeres etter farten), ingen skygger (oteren får en myk flekk under seg) og kortere sikt
let liteScale = clamp(+SAVE.liteScale || 0.8, 0.5, 1);
const pixRatio = () => SAVE.gfx === 'lett' ? Math.min(window.devicePixelRatio || 1, 1) * liteScale : Math.min(window.devicePixelRatio || 1, SAVE.gfx === 'hoy' ? 2 : 1.5);
function setGfx(q) {
  SAVE.gfx = q; save();
  if (q === 'hoy' && !composer && !buildComposer()) SAVE.gfx = 'normal';
  const lite = SAVE.gfx === 'lett';
  renderer.setPixelRatio(pixRatio());
  sun.castShadow = !lite; renderer.shadowMap.enabled = !lite;
  cam.far = lite ? LITE_FAR + 15 : 1500; cam.updateProjectionMatrix();
  sky.scale.setScalar(lite ? LITE_FAR / 900 : 1);
  applyFog(); liteScene();
  resize();
}
setGfx(SAVE.gfx);
K.setGfx = setGfx;
// fartsmåler: i Lett gås oppløsningen ned eller opp; et nettbrett som går tregt på Normal, bytter én gang til Lett
const pf = { t: 0, n: 0, slow: 0 };
function perfTick(raw) {
  if (G.st !== 'play' || document.hidden || raw > 0.5) { pf.t = pf.n = 0; return; }
  pf.t += raw; pf.n++;
  if (pf.t < 2.5) return;
  const fps = pf.n / pf.t; pf.t = pf.n = 0;
  if (SAVE.gfx === 'lett') {
    const s0 = liteScale;
    if (fps < 27) liteScale = Math.max(0.5, liteScale - 0.1); else if (fps > 52) liteScale = Math.min(1, liteScale + 0.05);
    if (s0 !== liteScale) { SAVE.liteScale = liteScale; save(); renderer.setPixelRatio(pixRatio()); resize(); }
  } else if (SAVE.gfx === 'normal' && isCoarse && !SAVE.gfxPicked) {
    if (fps < 24) { if (++pf.slow >= 2) { setGfx('lett'); msg('Spillet gikk tregt, så grafikken er nå Lett. Du kan bytte under Valg.', 4.5); } } else pf.slow = 0;
  }
}
K.perf = () => ({ gfx: SAVE.gfx, scale: liteScale, pr: renderer.getPixelRatio() });
const draw = dt => { if (SAVE.gfx === 'hoy' && composer) composer.render(dt); else renderer.render(scene, cam); };
const COSTUMES = [
  { id: 'kosebollen', n: 'Kosebollen', how: 'Klar fra start' },
  { id: 'vinter', n: 'Vinteroteren', how: 'Vinnes: kom ned fra Snøfjellet' },
  { id: 'selebukse', n: 'Selebuksa', how: 'Vinnes: hjelp beveren i Skogselva' },
  { id: 'superoter', n: 'Superoteren', how: 'Vinnes: vinn hundeløpet i Bygda' },
  { id: 'skipper', n: 'Fiskeskipperen', how: 'Vinnes: finn alle ti gullfiskene i Bygda' },
  { id: 'dykker', n: 'Dykkeren', how: 'Vinnes: dykk til bunnen av Fjorden' },
  { id: 'sommer', n: 'Sommeroteren', how: 'Vinnes: spill ferdig historien' },
  { id: 'fiskehandler', n: 'Fiskehandleren', how: 'Vinnes: fang ti fisk på Fisketorget i Bergen' }
];
function wear(id) {
  SAVE.costume = id; OT.hat.visible = OT.scarf.visible = id === 'vinter'; OT.overalls.visible = id === 'selebukse';
  OT.cape.visible = id === 'superoter'; OT.skipper.visible = OT.sydvest.visible = id === 'skipper';
  OT.goggles.visible = OT.goggles.userData.snork.visible = id === 'dykker'; OT.crown.visible = id === 'sommer'; OT.monger.visible = OT.mcap.visible = id === 'fiskehandler';
  // sommeroteren har lysere, gyllenbrun pels
  OT.furM.color.setHex(id === 'sommer' ? 0x9b6438 : 0x7b4a2a); OT.furM.sheenColor.setHex(id === 'sommer' ? 0xf0c080 : 0xd9a878); OT.darkM.color.setHex(id === 'sommer' ? 0x7a4c2a : 0x5c381f);
}
function unlock(id) { if (SAVE.unlocked.includes(id)) return false; SAVE.unlocked.push(id); save(); return true; }
Object.assign(K, { wear, unlock, COSTUMES });

// ---------- tilstand ----------
const G = { st: 'menu', t: 0, score: 0, fish: 0, laks: 0, gold: 0, combo: 1, lastCatch: -9, tips: {} };
const O = {};
let LV = null;
Object.assign(K, { G, O });
function resetAll() {
  const s = LV.start;
  Object.assign(O, { x: s.x, z: s.z, vx: 0, vz: 0, vy: 0, hd: s.hd, mode: 'walk', gr: true, ws: 0, sw: 0, en: 1, tumble: 0, steer: 0, idle: 0, squash: 0, lie: 0, back: 0, carry: 0, ride: null, tow: null, phase: 0, wag: 0, blink: 2, wash: 0, sneeze: 0, slideT: 0, shake: 0, air: 1 });
  O.y = ground(O.x, O.z, 99);
  Object.assign(G, { t: 0, score: 0, fish: 0, laks: 0, gold: 0, combo: 1, lastCatch: -9, tips: {} });
  LV.fishes.forEach(f => { f.on = true; f.m.visible = true; });
  if (LV.reset) LV.reset();
  OT.root.rotation.y = O.hd; camYaw = O.hd;
  cam.position.set(O.x - Math.sin(O.hd) * 6, O.y + 3, O.z - Math.cos(O.hd) * 6);
  $('warn').classList.add('hide');
}
function ground(x, z, yref) {
  let g = LV.h(x, z);
  for (const p of LV.plats) { if (p.on === false) continue; const dx = x - p.x, dz = z - p.z; if (dx * dx + dz * dz < p.r * p.r && yref >= p.top - 0.45 && p.top > g) g = p.top; }
  return g;
}
const water = (x, z) => LV.water ? LV.water(x, z) : null;
Object.assign(K, { ground, water });

// ---------- input ----------
const KEYS = {}; let jx = 0, jy = 0;
const KM = { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' };
addEventListener('keydown', e => {
  if (KM[e.code]) { KEYS[KM[e.code]] = true; e.preventDefault(); }
  if (e.repeat) return;
  if (G.st === 'talk' && /Space|Enter|KeyE|NumpadEnter/.test(e.code)) { e.preventDefault(); talkNext(); return; }
  if (G.st === 'talk' && /Escape|KeyN/.test(e.code)) { e.preventDefault(); talkNext(true); return; }
  if (e.code === 'Space') { e.preventDefault(); if (G.st === 'play') jump(); }
  if (/Shift|KeyE|KeyX/.test(e.code)) { e.preventDefault(); if (G.st === 'play') belly(); }
  const inMenu = G.st === 'menu' || G.st === 'pause';
  if (inMenu && pageId !== 'pgHome') { if (e.code === 'Escape') page('pgHome'); return; } // på en underside går Esc tilbake
  if (e.code === 'Enter' && inMenu && !(e.target.closest && e.target.closest('.tiles'))) start();
  if (e.code === 'Escape' || e.code === 'KeyP') { if (G.st === 'play') pause(); else if (G.st === 'pause') start(); }
  if (e.code === 'KeyM') toggleSound();
});
addEventListener('keyup', e => { if (KM[e.code]) KEYS[KM[e.code]] = false; });
addEventListener('blur', () => { for (const k in KEYS) KEYS[k] = false; if (G.st === 'play') pause(); });
function input() {
  if (G.st !== 'play' || O.carry > 0 || O.tumble > 0 || O.ride) { MX = 0; return { turn: 0, fwd: 0 }; }
  return { turn: clamp(clamp((KEYS.r ? 1 : 0) - (KEYS.l ? 1 : 0) + jx, -1, 1) + mouseTurn(), -3, 3), fwd: clamp((KEYS.u ? 1 : 0) - (KEYS.d ? 1 : 0) - jy, -1, 1) };
}
const isTouch = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;
K.isTouch = isTouch;
if (isTouch) {
  document.body.classList.add('touch');
  $('keys').innerHTML = '<b>Spaken</b><span>Gå, svøm og styr. Fram padler når du sklir. Ned i dypt vann: dykk.</span><b>Mage</b><span>Skli på magen. I vannet: ligg på ryggen og hvil. Ved en hund: bit i båndet.</span><b>Hopp</b><span>Hopp, også opp av vannet</span>';
}
{
  const joy = $('joy'), knob = $('knob'); let id = null;
  const mv = e => { const r = joy.getBoundingClientRect(), dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2), m = r.width / 2, d = Math.hypot(dx, dy) / m, l = Math.min(1, d) / (d || 1); jx = clamp(dx / m * l, -1, 1); jy = clamp(dy / m * l, -1, 1); knob.style.transform = `translate(${jx * m * 0.6}px,${jy * m * 0.6}px)`; };
  joy.addEventListener('pointerdown', e => { id = e.pointerId; joy.setPointerCapture(id); mv(e); });
  joy.addEventListener('pointermove', e => { if (e.pointerId === id) mv(e); });
  const up = e => { if (e.pointerId !== id) return; id = null; jx = jy = 0; knob.style.transform = ''; };
  joy.addEventListener('pointerup', up); joy.addEventListener('pointercancel', up);
  const tb = (el, fn) => { el.addEventListener('pointerdown', e => { e.preventDefault(); el.classList.add('on'); if (G.st === 'play') fn(); else if (G.st === 'talk') talkNext(); }); ['pointerup', 'pointerleave', 'pointercancel'].forEach(t => el.addEventListener(t, () => el.classList.remove('on'))); };
  tb($('bJump'), () => jump()); tb($('bBelly'), () => belly());
}
document.addEventListener('contextmenu', e => e.preventDefault());
// ---------- mus (PC): klikk i spillet låser musa; sideveis bevegelse styrer, venstre = hopp, høyre = mage ----------
let MX = 0, frameDt = 1 / 60, mLock = false, noLock = false, mDrag = null;
const MSENS = 0.0013;
function mouseTurn() { const t = clamp(MX * MSENS / Math.max(frameDt, 0.008), -3, 3); MX = 0; return t; }
function mouseAct(btn) { if (G.st === 'talk') { talkNext(); return; } if (G.st !== 'play') return; if (btn === 0) jump(); else if (btn === 2) belly(); }
addEventListener('pointerdown', e => {
  if (e.pointerType !== 'mouse') return;
  if (!mLock && e.target.closest && e.target.closest('button, a, input, select, #menu, #end, #talk, #tbtns, #joy')) return;
  if (mLock) { mouseAct(e.button); return; }
  if (G.st !== 'play' && G.st !== 'talk') return;
  if (!noLock && canvas.requestPointerLock) {
    let p; try { p = canvas.requestPointerLock(); } catch (err) { noLock = true; }
    if (p && p.catch) p.catch(() => { noLock = true; });
    if (!noLock) return;
  }
  mDrag = { b: e.button, t: performance.now(), d: 0 }; // reserve: dra for å styre, kort klikk = hopp/mage
});
addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse') return;
  if (!mLock && e.target.closest && e.target.closest('button, a, input, select, #menu, #end, #talk, #tbtns, #joy')) return;
  if (mLock) MX += e.movementX || 0;
  else if (mDrag && e.buttons) { MX += (e.movementX || 0) * 1.5; mDrag.d += Math.abs(e.movementX || 0) + Math.abs(e.movementY || 0); }
});
addEventListener('pointerup', e => { if (e.pointerType !== 'mouse' || !mDrag) return; const m = mDrag; mDrag = null; if (m.d < 8 && performance.now() - m.t < 350) mouseAct(m.b); });
document.addEventListener('pointerlockchange', () => {
  const was = mLock; mLock = document.pointerLockElement === canvas; MX = 0;
  if (mLock && !was) tip('mus', 'Musa styrer oteren. Venstre knapp = hopp, høyre = mage. Esc slipper musa.');
  if (!mLock && was && G.st === 'play') pause();
});
document.addEventListener('pointerlockerror', () => { noLock = true; });
const unlockMouse = () => { if (document.pointerLockElement) document.exitPointerLock(); };

// ---------- meldinger ----------
function msg(t, dur = 2.6) { const m = $('msg'); m.textContent = t; m.classList.add('on'); clearTimeout(msg.tm); msg.tm = setTimeout(() => m.classList.remove('on'), dur * 1000); }
function tip(id, t) { if (G.tips[id]) return false; G.tips[id] = 1; msg(t, 3.6); return true; }
const v3 = new THREE.Vector3();
function pop(text, cls = '', at) {
  v3.set(at ? at.x : O.x, (at ? at.y : O.y) + 2.2, at ? at.z : O.z).project(cam);
  const d = document.createElement('div'); d.className = 'pop ' + cls; d.textContent = text;
  d.style.left = ((v3.x + 1) / 2 * innerWidth) + 'px'; d.style.top = ((1 - v3.y) / 2 * innerHeight) + 'px';
  document.body.appendChild(d); setTimeout(() => d.remove(), 1000);
}
Object.assign(K, { msg, tip, pop });

// ---------- samtaler ----------
let talkQ = null;
// alt = { yes, no, onNo }: siste replikk får to knapper (ja kjører onDone, nei kjører onNo)
function talk(name, lines, onDone, alt) {
  talkQ = { lines: lines.slice(), onDone, alt, last: 0 };
  G.st = 'talk'; $('tName').textContent = name; $('talk').classList.remove('hide');
  talkShow();
}
function talkShow() {
  const lastLine = talkQ.lines.length === 1, ch = lastLine && talkQ.alt;
  $('tText').textContent = talkQ.lines[0]; $('tNext').textContent = ch ? talkQ.alt.yes : lastLine ? 'OK' : 'Videre';
  $('tAlt').classList.toggle('hide', !ch); if (ch) $('tAlt').textContent = talkQ.alt.no;
  sfx('prat'); talkQ.last = performance.now();
}
function talkNext(no) {
  if (!talkQ || performance.now() - talkQ.last < 250) return;
  if (no === true && !(talkQ.alt && talkQ.lines.length === 1)) return;
  talkQ.lines.shift();
  if (talkQ.lines.length) { talkShow(); return; }
  const done = no === true ? talkQ.alt.onNo : talkQ.onDone; talkQ = null;
  $('talk').classList.add('hide'); $('tAlt').classList.add('hide'); G.st = 'play';
  if (done) done();
}
$('tNext').addEventListener('click', () => talkNext());
$('tAlt').addEventListener('click', () => talkNext(true));
K.talk = talk;

// ---------- handlinger ----------
const wet = () => O.mode === 'swim' || O.mode === 'back' || O.mode === 'dive';
// LV.action(kind) lar et område ta over knappene (f.eks. bite i hundebåndet)
function jump() {
  if (O.tumble > 0 || O.carry > 0 || O.ride) return;
  if (LV.action && LV.action('jump')) return;
  if (O.mode === 'dive') { O.vy = 5; O.idle = 0; for (let i = 0; i < 6; i++) emit(O.x, O.y + 0.8, O.z, rr(-0.4, 0.4), rr(0.5, 1.5), rr(-0.4, 0.4), 1); return; }
  if (wet()) { if (!O.gr) return; O.mode = 'swim'; O.vy = 8; O.gr = false; O.idle = 0; sfx('hopp'); splash(O.x, O.y + 0.3, O.z, 8, 0.6); return; }
  if (!O.gr) return;
  O.vy = O.mode === 'walk' ? 8 : 7; O.gr = false; O.idle = 0; sfx('hopp');
}
function belly() {
  if (O.tumble > 0 || O.carry > 0 || O.ride) return;
  O.idle = 0;
  if (LV.action && LV.action('belly')) return;
  if (O.mode === 'dive') return;
  if (wet()) {
    O.mode = O.mode === 'swim' ? 'back' : 'swim'; sfx('flop');
    if (O.mode === 'back') tip('rygg', 'Ahh. Når han ligger på ryggen, hviler han og fyller opp kreftene.');
    return;
  }
  if (O.mode === 'walk') {
    O.mode = 'slide'; O.slideT = 0;
    const sp = Math.max(O.ws + 2, 4); O.vx = Math.sin(O.hd) * sp; O.vz = Math.cos(O.hd) * sp; sfx('flop');
    for (let i = 0; i < 12; i++) emit(O.x, O.y + 0.2, O.z, rr(-2, 2), rr(1, 3), rr(-2, 2));
  } else {
    const sp = Math.hypot(O.vx, O.vz);
    O.mode = 'walk'; O.ws = Math.min(sp, 6);
    if (O.slideT > 3 && R() < 0.4 && LV.snow) O.sneeze = 1.2;
  }
}
function crash(kind, text) {
  O.tumble = 1.1; G.combo = 1; O.shake = 0.4; sfx('krasj');
  msg(text || (LV.crashText && LV.crashText[kind]) || (kind === 'tre' ? 'Au! Rett i treet.' : 'Au! Rett i steinen.'), 1.6);
  for (let i = 0; i < 16; i++) emit(O.x, O.y + 0.6, O.z, rr(-3, 3), rr(1, 4), rr(-3, 3));
}
function catchFish(f) {
  f.on = false; f.m.visible = false;
  G.combo = G.t - G.lastCatch < 2.5 ? Math.min(5, G.combo + 1) : 1; G.lastCatch = G.t;
  const p = FT[f.t].v * G.combo * (LV.scoreMul ? LV.scoreMul(f) : 1); G.score += p;
  const lm = LV.onCatch ? LV.onCatch(f) : null;
  if (f.t === 'gull') { G.gold++; pop('+' + p + ' gullfisk!', 'g'); msg(lm || `Gullfisk! ${G.gold} av ${LV.goldN || 3}`, 2.2); }
  else if (f.t === 'laks') { G.laks++; pop('+' + p, 'l'); }
  else { G.fish++; pop('+' + p); }
  O.wag = 0.7; sfx(f.t);
  for (let i = 0; i < 8; i++) emit(f.x, f.cy, f.z, rr(-2, 2), rr(1, 3), rr(-2, 2));
}
function ride(pts, dur, onEnd) {
  O.ride = { c: new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], p[2]))), dur, t: 0, onEnd };
  O.mode = 'slide'; O.vy = 0; sfx('sklie');
}
Object.assign(K, { jump, belly, crash, ride });

// ---------- fysikk ----------
const GRAV = 22, ZERO = { x: 0, z: 0 };
function physics(dt) {
  const inp = input();
  O.steer += (inp.turn - O.steer) * Math.min(1, 9 * dt);
  if (O.carry > 0) return;
  const g0 = ground(O.x, O.z, O.y);
  // krefter
  if (wet()) {
    if (O.mode === 'swim' && inp.fwd > 0.1) O.en = Math.max(0, O.en - 0.06 * dt);
    if (O.mode === 'back') O.en = Math.min(1, O.en + 0.3 * dt);
  } else O.en = Math.min(1, O.en + 0.15 * dt);
  // luft: brukes opp under vann, fylles på i overflaten
  if (O.mode === 'dive') {
    O.air = Math.max(0, O.air - dt / (LV.airTime || 24));
    if (O.air <= 0) tip('luft', 'Tom for luft! Han svømmer opp for å puste.');
  } else O.air = Math.min(1, O.air + 0.5 * dt);
  if (O.tumble > 0) {
    O.tumble -= dt; const k = Math.exp(-2.5 * dt); O.vx *= k; O.vz *= k;
    if (wet()) { const c = LV.current ? LV.current(O.x, O.z) : ZERO; O.vx += c.x * dt * 2; O.vz += c.z * dt * 2; }
  } else if (O.mode === 'walk') {
    O.hd -= O.steer * 2.8 * dt;
    const tgt = inp.fwd > 0 ? 6.5 * inp.fwd : inp.fwd < 0 ? 2.5 * inp.fwd : 0;
    O.ws += (tgt - O.ws) * Math.min(1, (O.gr ? 10 : 2) * dt);
    O.vx = Math.sin(O.hd) * O.ws; O.vz = Math.cos(O.hd) * O.ws;
  } else if (O.mode === 'slide') {
    if (O.gr) { const gx = ground(O.x + 0.5, O.z, O.y) - ground(O.x - 0.5, O.z, O.y), gz = ground(O.x, O.z + 0.5, O.y) - ground(O.x, O.z - 0.5, O.y); O.vx -= 12 * gx * dt; O.vz -= 12 * gz * dt; }
    let sp = Math.hypot(O.vx, O.vz), ang = sp > 0.3 ? Math.atan2(O.vx, O.vz) : O.hd;
    ang -= (O.gr ? 2.1 : 1.0) * O.steer * dt;
    if (sp <= 0.3) O.hd = ang;
    const surf = O.gr && LV.surf ? LV.surf(O.x, O.z) : null, slick = surf === 'ice' || surf === 'mud';
    let fr = O.gr ? (slick ? 0 : 0.9) : 0; const k = slick ? 0.03 : 0.09;
    if (inp.fwd > 0 && O.gr && sp < 9) sp += 4.5 * inp.fwd * dt;
    if (inp.fwd < 0) fr += 9 * -inp.fwd;
    if (slick && sp < 30) sp += (surf === 'mud' ? 7 : 5) * dt;
    sp = Math.max(0, sp - (fr + k * sp) * dt); sp = Math.min(sp, slick ? 34 : 30);
    O.vx = Math.sin(ang) * sp; O.vz = Math.cos(ang) * sp;
    if (sp > 0.3) O.hd = ang;
    O.slideT += dt;
  } else {
    const c = LV.current ? LV.current(O.x, O.z) : ZERO;
    // dykk: pil ned (spaken ned) i dypt vann der området tillater det
    if (LV.dive && O.mode === 'swim' && O.gr && inp.fwd < -0.3 && O.air > 0.25) {
      const w0 = water(O.x, O.z);
      if (w0 !== null && g0 < w0 - 1.8) {
        O.mode = 'dive'; O.vy = -2.5; O.gr = false; sfx('flop'); splash(O.x, w0, O.z, 10, 0.6);
        tip('dykk', K.isTouch ? 'Plask, han dykker! Spaken ned = ned, fram = svøm, slipp = flyt opp. Hopp = opp fort.' : 'Plask, han dykker! Pil ned = ned, pil opp = svøm, slipp = flyt opp. Mellomrom = opp fort.');
      }
    }
    if (O.mode === 'dive') {
      O.hd -= O.steer * 2.4 * dt;
      O.sw += ((inp.fwd > 0 ? 6.2 * inp.fwd : inp.fwd < -0.1 ? 0.3 : 0.8) - O.sw) * Math.min(1, 2.5 * dt); // rett ned når han dykker
      const vt = O.air <= 0 ? 4.5 : inp.fwd < -0.1 ? -3.4 * -inp.fwd : inp.fwd > 0.1 ? 0.1 : 1.6;
      O.vy += (vt - O.vy) * Math.min(1, 3 * dt);
    } else if (O.mode === 'swim') {
      O.hd -= O.steer * 2.6 * dt;
      const tgt = inp.fwd > 0 ? (O.en > 0.05 ? 7.5 : 3) * inp.fwd : inp.fwd < 0 ? -2 : 0;
      O.sw += (tgt - O.sw) * Math.min(1, 2.5 * dt);
    } else {
      O.hd -= O.steer * 1.4 * dt;
      O.sw += (inp.fwd * 1.8 - O.sw) * Math.min(1, 2.5 * dt);
    }
    O.vx = Math.sin(O.hd) * O.sw + c.x; O.vz = Math.cos(O.hd) * O.sw + c.z;
    if (O.en < 0.08) tip('sliten', K.isTouch ? 'Han er sliten! Trykk Mage for å ligge på ryggen og hvile.' : 'Han er sliten! Trykk Shift for å ligge på ryggen og hvile.');
  }
  const ox = O.x, oz = O.z;
  O.x += O.vx * dt; O.z += O.vz * dt;
  O.z = clamp(O.z, LV.zMin, LV.zMax);
  const cxx = LV.cx(-O.z); O.x = clamp(O.x, cxx - 60, cxx + 60);
  // for bratt å gå opp
  if (O.mode === 'walk' && O.gr) {
    const gn = ground(O.x, O.z, O.y + 0.5), d = Math.hypot(O.x - ox, O.z - oz);
    if (gn - g0 > 1.1 * d + 0.04) { O.x = ox; O.z = oz; O.ws *= 0.5; }
  }
  // hindringer
  for (const ob of LV.obs) {
    if (ob.on === false) continue;
    const dx = O.x - ob.x, dz = O.z - ob.z;
    if (Math.abs(dx) > ob.r + 1 || Math.abs(dz) > ob.r + 1) continue;
    const d = Math.hypot(dx, dz), m = ob.r + 0.45;
    if (d < m && O.y < ob.top - 0.15 && O.y + 1 > (ob.bot ?? -1e9)) {
      const nx = dx / (d || 1), nz = dz / (d || 1), vn = O.vx * nx + O.vz * nz, sp = Math.hypot(O.vx, O.vz);
      O.x = ob.x + nx * m; O.z = ob.z + nz * m;
      if ((O.mode === 'slide' && sp > 9 || wet() && sp > 7.5 && ob.kind !== 'demning') && O.tumble <= 0) { O.vx = (O.vx - 1.8 * vn * nx) * 0.35; O.vz = (O.vz - 1.8 * vn * nz) * 0.35; crash(ob.kind); }
      else if (vn < 0) { O.vx -= vn * nx; O.vz -= vn * nz; }
      if (ob.hit) ob.hit();
    }
  }
  const g1 = ground(O.x, O.z, O.y), w1 = water(O.x, O.z);
  if (O.mode === 'dive') {
    const fl = w1 === null ? g1 : w1 - 0.35;
    O.y += O.vy * dt;
    if (O.y < g1 + 0.3) { O.y = g1 + 0.3; if (O.vy < 0) O.vy = 0; }
    if (g1 > fl - 0.05) { O.mode = 'walk'; O.ws = 0; O.y = g1; O.vy = 0; O.gr = true; return; }
    if (O.y >= fl) { O.mode = 'swim'; O.y = fl; O.vy = 0; O.gr = true; splash(O.x, fl + 0.35, O.z, 8, 0.5); }
    else O.gr = false;
    return;
  }
  if (wet()) {
    const fl = w1 === null ? g1 : w1 - 0.35;
    O.vy -= GRAV * dt; O.y += O.vy * dt;
    if (g1 > fl - 0.05 && O.y <= g1 + 0.05) { O.mode = 'walk'; O.ws = 0; O.y = g1; O.vy = 0; O.gr = true; return; }
    if (O.y <= fl) {
      if (O.vy < -6) { splash(O.x, fl + 0.35, O.z); sfx('plask'); }
      O.y = fl; O.vy = 0; O.gr = true;
    } else O.gr = false;
    if (!O.gr && O.y <= g1) { O.mode = 'walk'; O.y = g1; O.vy = 0; O.gr = true; O.ws = 0; }
  } else {
    O.vy -= GRAV * dt; O.y += O.vy * dt;
    if (O.y <= g1) {
      if (!O.gr) { const imp = -O.vy; if (imp > 9) { O.squash = 0.3; sfx('land'); for (let i = 0; i < 10; i++) emit(O.x, g1 + 0.1, O.z, rr(-3, 3), rr(1, 3), rr(-3, 3)); } }
      O.y = g1; O.vy = clamp((g1 - g0) / dt, -30, 8); O.gr = true;
    } else O.gr = false;
    if (w1 !== null && O.y < w1 - 0.3 && g1 < w1 - 0.45) {
      const sp = Math.hypot(O.vx, O.vz);
      if (sp > 0.5) O.hd = Math.atan2(O.vx, O.vz);
      O.mode = 'swim'; O.sw = Math.min(sp, 12); O.vy = Math.min(0, O.vy) * 0.3;
      splash(O.x, w1, O.z, (sp > 8 ? 26 : 14) * (SAVE.costume === 'skipper' ? 2.2 : 1), SAVE.costume === 'skipper' ? 1.5 : 1); sfx('plask');
      tip('svom', K.isTouch ? 'Plask! Han svømmer. Mage-knappen = ligg på ryggen, Hopp = hopp opp av vannet.' : 'Plask! Han svømmer. Shift = ligg på ryggen, mellomrom = hopp opp av vannet.');
    }
  }
}
function rideUpdate(dt) {
  const r = O.ride; r.t += dt;
  const u = Math.min(1, r.t / r.dur), p = r.c.getPointAt(u), tg = r.c.getTangentAt(u);
  O.x = p.x; O.y = p.y; O.z = p.z; O.hd = Math.atan2(tg.x, tg.z); O.gr = true;
  if (R() < 0.6) emit(O.x, O.y + 0.2, O.z, rr(-1, 1), rr(1, 2), rr(-1, 1));
  if (u >= 1) { O.ride = null; O.vx = tg.x * 12; O.vz = tg.z * 12; O.vy = tg.y * 12; O.gr = false; if (r.onEnd) r.onEnd(); }
}

// ---------- spillregler ----------
function rules(dt) {
  for (const f of LV.fishes) {
    if (!f.on || !f.m.visible) continue;
    const dx = f.x - O.x, dz = f.z - O.z, r2 = dx * dx + dz * dz;
    if (r2 > 4) continue;
    const dy = f.cy - (O.y + 0.6);
    if (r2 + dy * dy < 2.9) catchFish(f);
  }
  if (LV.rules) LV.rules(dt);
  if (-O.z >= LV.finish && G.st === 'play') finish();
}

// ---------- animasjon ----------
function animate(dt, T) {
  const r = OT;
  r.root.position.set(O.x, O.y, O.z);
  r.root.rotation.y = lerpAng(r.root.rotation.y, O.hd, Math.min(1, 12 * dt));
  const lieT = O.mode === 'slide' || O.mode === 'swim' || O.mode === 'dive' ? 1 : 0, backT = O.mode === 'back' ? 1 : 0;
  O.lie += (lieT - O.lie) * Math.min(1, 10 * dt);
  O.back += (backT - O.back) * Math.min(1, 6 * dt);
  const L = O.lie, B = O.back, W = wet();
  r.pose.rotation.x = L * Math.PI / 2 - B * Math.PI / 2;
  r.pose.rotation.z = B * Math.PI;
  r.head.rotation.x = -L * Math.PI / 2 * 0.85 + B * 0.45;
  const fx = Math.sin(O.hd), fz = Math.cos(O.hd);
  const sl = (ground(O.x + fx * 0.6, O.z + fz * 0.6, O.y) - ground(O.x - fx * 0.6, O.z - fz * 0.6, O.y)) / 1.2;
  const pitch = O.mode === 'dive' ? clamp(-O.vy * 0.17, -0.75, 0.75) : W ? 0 : O.gr ? -Math.atan(sl) * L : clamp(-O.vy * 0.03, -0.5, 0.5) * L;
  r.tilt.rotation.x += (pitch - r.tilt.rotation.x) * Math.min(1, 10 * dt);
  r.tilt.rotation.z += (clamp(O.steer, -1.2, 1.2) * 0.35 * L - r.tilt.rotation.z) * Math.min(1, 8 * dt);
  if (O.tumble > 0) { r.tilt.rotation.y += 13 * dt; r.stars.visible = true; r.stars.rotation.y += 6 * dt; }
  else { r.tilt.rotation.y = lerpAng(r.tilt.rotation.y, 0, Math.min(1, 10 * dt)); r.stars.visible = false; }
  O.squash = Math.max(0, O.squash - dt);
  const sq = O.squash / 0.3, st = O.gr ? 0 : clamp(Math.abs(O.vy) * 0.01, 0, 0.08);
  r.pose.scale.set(1 + 0.18 * sq - st, 1 - 0.25 * sq + st * 1.6, 1 + 0.18 * sq - st);
  const spd = O.mode === 'walk' ? Math.abs(O.ws) : 0;
  O.phase += spd * 2.4 * dt;
  const sw = Math.sin(O.phase) * Math.min(1, spd / 3);
  const bob = W && O.gr ? Math.sin(T * 2.2) * 0.05 : 0;
  r.pose.position.y = (L + B) * 0.46 + Math.abs(sw) * 0.07 * (1 - L) + bob;
  r.legs[0].position.z = 0.12 + sw * 0.13 * (1 - L); r.legs[1].position.z = 0.12 - sw * 0.13 * (1 - L);
  const moving = spd > 0.3 || L > 0.5 || B > 0.5 || !O.gr;
  if (moving || G.st === 'pause' || G.st === 'end') { O.idle = 0; O.wash = 0; } else O.idle += dt;
  let ax = 0, az = 0.2;
  if (B > 0.5) { ax = -1.45 + Math.sin(T * 1.5) * 0.1; az = 0.35; }
  else if (L > 0.5) { ax = -2.8 + Math.sin(T * 6) * 0.08; az = 0.15; }
  else if (!O.gr) { ax = -1.2; az = 1.1; }
  if (O.idle > 5 && O.wash <= 0) O.wash = 2.2;
  if (O.wash > 0) { O.wash -= dt; ax = -2.45 + Math.sin(T * 13) * 0.22; az = -0.25; if (O.wash <= 0) O.idle = -rr(2, 6); }
  const ak = Math.min(1, 12 * dt);
  r.arms.forEach((a, i) => { const s = i ? 1 : -1; a.rotation.x += (ax - a.rotation.x) * ak; a.rotation.z += (s * az - a.rotation.z) * ak; });
  if (L < 0.5 && B < 0.5 && O.gr && spd > 0.3) { r.arms[0].rotation.x = sw * 0.6; r.arms[1].rotation.x = -sw * 0.6; }
  if ((O.mode === 'swim' && O.gr || O.mode === 'dive') && Math.abs(O.sw) > 0.5) { r.arms[0].rotation.x = -2.3 + Math.sin(T * 9) * 0.9; r.arms[1].rotation.x = -2.3 + Math.sin(T * 9 + Math.PI) * 0.9; }
  O.wag = Math.max(0, O.wag - dt);
  r.tail.rotation.x = -0.42 + (-1.5 + 0.42) * Math.min(1, L + B);
  r.tail.rotation.y = O.wag > 0 ? Math.sin(T * 32) * 0.55 : W ? Math.sin(T * 5) * 0.3 : Math.sin(T * 2.6) * 0.15;
  r.ptail.rotation.x = O.wag > 0 ? Math.sin(T * 30) * 0.5 : 0;
  if (r.cape.visible) { const cs = Math.hypot(O.vx, O.vz); r.cape.rotation.x += (0.12 + Math.min(1.25, cs * 0.075) + Math.sin(T * (6 + cs)) * Math.min(0.25, cs * 0.02) - r.cape.rotation.x) * Math.min(1, 8 * dt); if (cs > 9 && R() < 0.5) { v3.set(0, 0.5, -0.9).applyMatrix4(r.cape.children[0].matrixWorld); emit(v3.x, v3.y, v3.z, -O.vx * 0.2, 0.3, -O.vz * 0.2); } }
  O.blink -= dt; const bl = O.blink < 0.12 && O.blink > 0 ? 0.12 : 1; if (O.blink <= 0) O.blink = rr(2.5, 5);
  r.eyes.forEach(e => e.scale.y = bl);
  // Nuppa: på ryggen (gå, skli, svømme) eller på magen (flyte på ryggen); et lite hopp når hun bytter plass
  const nu = r.nuppa; nu.g.visible = nuppaOn();
  if (nu.g.visible) {
    const hop = Math.sin(Math.PI * clamp(B, 0, 1)) * 0.25;
    nu.g.position.set(0.05 * (1 - B), 0.76 * (1 - B) + 0.72 * B + hop, -0.6 * (1 - B) + 0.52 * B); // bak på ryggen, utenfor pelsen hans
    nu.g.rotation.set(-0.15 * (1 - B) - 0.1 * B, Math.PI * B, 0);
    nu.head.rotation.y = Math.sin(T * 0.7) * 0.45 * (1 - B); nu.head.rotation.x = B > 0.5 ? -0.5 : Math.sin(T * 1.1) * 0.1;
    nu.arms.forEach((a, i) => { const s = i ? 1 : -1; a.rotation.x = B > 0.5 ? -1.2 + Math.sin(T * 2 + i) * 0.15 : -1.9; a.rotation.z = s * (B > 0.5 ? 0.9 : 0.25); });
    nu.tail.rotation.y = Math.sin(T * 4) * 0.4;
    nu.eyes.forEach(e => e.scale.y = O.blink > 1.1 && O.blink < 1.24 ? 0.12 : 1);
  }
  if (O.sneeze > 0) {
    const before = O.sneeze; O.sneeze -= dt;
    if (before > 0.5 && O.sneeze <= 0.5) { sfx('atsjo'); pop('Atsjo!'); for (let i = 0; i < 8; i++) emit(O.x + fx * 0.8, O.y + 1.4, O.z + fz * 0.8, fx * 3 + rr(-1, 1), rr(0, 1.5), fz * 3 + rr(-1, 1)); }
    r.head.rotation.x += O.sneeze > 0.5 ? -(1.2 - O.sneeze) * 0.5 : O.sneeze * 0.6;
  }
  const sp = Math.hypot(O.vx, O.vz);
  if (O.mode === 'slide' && O.gr && sp > 3 && O.carry <= 0) {
    const n = Math.min(4, sp / 7);
    for (let i = 0; i < n; i++) { const s = R() < 0.5 ? -1 : 1; emit(O.x - fx * 0.5 + fz * s * 0.4, O.y + 0.15, O.z - fz * 0.5 - fx * s * 0.4, -O.vx * 0.15 + fz * s * rr(0.5, 2), rr(1, 3), -O.vz * 0.15 - fx * s * rr(0.5, 2)); }
  }
  if (W && O.gr && Math.abs(O.sw) > 1 && R() < 0.5) { const s = R() < 0.5 ? -1 : 1; emit(O.x - fx * 0.6 + fz * s * 0.5, O.y + 0.4, O.z - fz * 0.6 - fx * s * 0.5, fz * s * 0.8, rr(0.3, 1), -fx * s * 0.8); }
  // bobler under vann; dykkerbrillene dras ned over øynene
  if (O.mode === 'dive' && dt > 0 && R() < (r.goggles.visible ? 0.6 : 0.3)) emit(O.x + fx * 0.6, O.y + 0.9, O.z + fz * 0.6, rr(-0.3, 0.3), rr(0.3, 1), rr(-0.3, 0.3), 1);
  if (r.goggles.visible) { const u = r.goggles.userData; u.k = (u.k || 0) + ((O.mode === 'dive' ? 1 : 0) - (u.k || 0)) * Math.min(1, 6 * dt); r.goggles.position.set(0, 0.64 - 0.22 * u.k, 0.04 + 0.03 * u.k); }
  flowersTick(dt);
  blob.visible = SAVE.gfx === 'lett' && r.root.visible !== false;
  if (blob.visible) { const wy = water(O.x, O.z), gy = ground(O.x, O.z, O.y + 0.5), y = Math.max(gy, wy === null ? -1e9 : wy); blob.position.set(O.x, y + 0.04, O.z); const k = clamp(1 - (O.y - y) * 0.25, 0.4, 1); blob.scale.setScalar(k); blob.material.opacity = 0.42 * k; }
}
// sommeroteren: små blomster spirer der han går, og visner etter en stund
const FLN = 40, flowers = [], flCols = [0xffffff, 0xffd21f, 0xe0507a].map(c => new THREE.Color(c));
const flPet = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.17, 0.17, 0.03, 5), Lam(0xffffff, { roughness: 0.7, emissive: 0x222222 }), FLN);
const flCen = new THREE.InstancedMesh(new THREE.SphereGeometry(0.065, 8, 6), Lam(0xffc21a, { roughness: 0.6 }), FLN);
flPet.setColorAt(0, flCols[0]); flPet.count = flCen.count = 0; flPet.frustumCulled = flCen.frustumCulled = false; scene.add(flPet, flCen);
let flT = 0;
function flowersTick(dt) {
  if (SAVE.costume === 'sommer' && O.mode === 'walk' && O.gr && Math.abs(O.ws) > 1 && G.st === 'play' && !(water(O.x, O.z) > O.y - 0.1)) {
    flT -= dt;
    if (flT <= 0) { flT = 0.22; flowers.push({ x: O.x + rr(-0.4, 0.4), z: O.z + rr(-0.4, 0.4), y: ground(O.x, O.z, O.y) + 0.1, t: 0, c: flCols[(R() * 3) | 0], a: R() * 6.28 }); if (flowers.length > FLN) flowers.shift(); }
  }
  for (let i = flowers.length - 1; i >= 0; i--) { flowers[i].t += dt; if (flowers[i].t > 5) flowers.splice(i, 1); }
  flowers.forEach((f, i) => {
    const s = Math.max(0.001, Math.min(1, f.t / 0.3) * Math.min(1, (5 - f.t) / 0.6));
    _q.setFromAxisAngle(UP, f.a); _m4.compose(_v.set(f.x, f.y, f.z), _q, _s.set(s, s, s)); flPet.setMatrixAt(i, _m4); flPet.setColorAt(i, f.c);
    _m4.compose(_v.set(f.x, f.y + 0.02 * s, f.z), _q, _s.set(s, s, s)); flCen.setMatrixAt(i, _m4);
  });
  flPet.count = flCen.count = flowers.length;
  if (flowers.length) { flPet.instanceMatrix.needsUpdate = flCen.instanceMatrix.needsUpdate = flPet.instanceColor.needsUpdate = true; }
}
function particles(dt) {
  for (let i = 0; i < PN; i++) {
    if (pl[i] <= 0) continue;
    pl[i] -= dt;
    if (pl[i] <= 0) { pp[i * 3 + 1] = -9999; continue; }
    pv[i * 3 + 1] -= (pb[i] ? -3 : 9) * dt;
    pp[i * 3] += pv[i * 3] * dt; pp[i * 3 + 1] += pv[i * 3 + 1] * dt; pp[i * 3 + 2] += pv[i * 3 + 2] * dt;
  }
  pg.attributes.position.needsUpdate = true;
  if (!flakes.visible) return;
  const c = cam.position;
  for (let i = 0; i < FN; i++) {
    fp[i * 3 + 1] -= 1.3 * dt; fp[i * 3] += Math.sin(i + fp[i * 3 + 1] * 0.3) * 0.3 * dt;
    for (let k = 0; k < 3; k++) { const half = k === 1 ? 15 : 30, d = fp[i * 3 + k] - (k === 0 ? c.x : k === 1 ? c.y : c.z); if (d < -half) fp[i * 3 + k] += half * 2; else if (d > half) fp[i * 3 + k] -= half * 2; }
  }
  fgeo.attributes.position.needsUpdate = true;
}
function fishAnim(T) {
  for (const f of LV.fishes) {
    if (!f.on) continue;
    const near = (f.x - O.x) ** 2 + (f.z - O.z) ** 2 < (LV.fishView || 140) ** 2;
    f.m.visible = near && !f.hidden;
    if (!f.m.visible) continue;
    if (f.jump) {
      const u = ((T + f.ph) % f.jump) / 1.1;
      f.cy = f.y - 0.6 + (u < 1 ? Math.sin(Math.PI * u) * 3.2 : 0);
      f.m.position.y = f.cy;
      f.m.rotation.set(0, f.dir || 0, u < 1 ? Math.cos(Math.PI * u) * 1.1 : 0);
      f.m.visible = u < 1;
      continue;
    }
    if (f.free) { f.cy = f.y; f.m.position.y = f.y; continue; } // fisk som området flytter selv (stimer)
    f.cy = f.y + Math.sin(T * 2.4 + f.ph) * 0.15;
    f.m.rotation.y = T * (f.t === 'gull' ? 3 : 1.6) + f.ph;
    f.m.position.y = f.cy;
  }
}

// ---------- kamera ----------
let camYaw = Math.PI, menuY = 1.1;
const look = new THREE.Vector3(), camT = new THREE.Vector3();
function camUpdate(dt, T) {
  const k = 1 - Math.exp(-5 * dt);
  if (G.st === 'menu') {
    const a = O.hd + Math.sin(T * 0.25) * 0.7;
    camT.set(O.x + Math.sin(a) * 5.2, O.y + 2.1, O.z + Math.cos(a) * 5.2);
    const up = innerHeight > innerWidth, side = up ? 0 : innerHeight <= 430 ? 1.8 * innerWidth / innerHeight : 1.7; // på høykant står oteren over knappene
    menuY += ((up ? (pageId === 'pgHome' ? 0.5 : -0.5) : 1.1) - menuY) * k;
    look.set(O.x - Math.cos(a) * side, O.y + menuY, O.z + Math.sin(a) * side);
    camT.y = Math.max(camT.y, ground(camT.x, camT.z, 99) + 1.2);
    if (cam.position.distanceTo(camT) > 3) cam.position.copy(camT); else cam.position.lerp(camT, k);
  } else {
    const sp = Math.hypot(O.vx, O.vz), W = wet();
    const want = O.mode === 'slide' && sp > 1 ? Math.atan2(O.vx, O.vz) : O.hd;
    camYaw = lerpAng(camYaw, want, Math.min(1, (O.mode === 'slide' ? 2.6 : 3.2) * dt));
    const dv = O.mode === 'dive', dist = O.mode === 'slide' ? 7 + sp * 0.06 : dv ? 6 : W ? 6.8 : 6.2, hgt = O.mode === 'slide' ? 4.2 : dv ? 1.5 : W ? 3.4 : 2.7;
    const fx = Math.sin(camYaw), fz = Math.cos(camYaw);
    camT.set(O.x - fx * dist, O.y + hgt, O.z - fz * dist);
    camT.y = Math.max(camT.y, ground(camT.x, camT.z, 99) + 1.3);
    cam.position.lerp(camT, 1 - Math.exp(-8 * dt));
    const wy = water(cam.position.x, cam.position.z);
    cam.position.y = Math.max(cam.position.y, LV.h(cam.position.x, cam.position.z) + (dv ? 0.6 : 1.1), wy === null || dv ? -1e9 : wy + 0.8);
    if (dv && wy !== null) cam.position.y = Math.min(cam.position.y, wy - 0.4); // under vann følger kameraet med ned
    if (LV.ceil) { const ce = LV.ceil(); if (ce !== null) cam.position.y = Math.min(cam.position.y, ce); }
    const ax = O.x + fx * 9, az = O.z + fz * 9;
    look.set(ax, Math.max(LV.h(ax, az), O.y - 2.5) + 1.2, az);
  }
  O.shake = Math.max(0, O.shake - dt);
  if (O.shake > 0) cam.position.add(v3.set(rr(-1, 1), rr(-1, 1), rr(-1, 1)).multiplyScalar(O.shake * 0.5));
  cam.lookAt(look);
  // under vann: blågrønn, kort tåke i stedet for himmelen
  const cw = water(cam.position.x, cam.position.z), uw = cw !== null && cam.position.y < cw - 0.05;
  if (uw !== camUW) {
    camUW = uw; sky.visible = !uw;
    if (uw) { scene.fog.color.setHex(LV.uwColor || 0x1b6773); scene.fog.near = 0.5; scene.fog.far = LV.uwFar || 42; }
    else { scene.fog.color.copy(skyFog.c); applyFog(); }
    scene.background = scene.fog.color;
  }
  sky.position.copy(cam.position);
  sun.position.set(O.x + 38, O.y + 32, O.z - 4); sun.target.position.set(O.x, O.y, O.z); sun.target.updateMatrixWorld();
  if (wind && AC) {
    const s = Math.hypot(O.vx, O.vz), on = O.mode === 'slide' && O.gr, live = G.st === 'play' || G.st === 'talk'; // suset hører bare til selve spillet, ikke menyene
    wind.g.gain.setTargetAtTime(!live ? 0 : on ? Math.min(0.22, s / 30 * 0.22) : wet() ? 0.04 : 0.02, AC.currentTime, 0.1);
    wind.bp.frequency.setTargetAtTime(on ? 400 + s * 45 : wet() ? 300 : 600, AC.currentTime, 0.1);
  }
}
K.camSnap = () => { camYaw = O.hd; cam.position.set(O.x - Math.sin(O.hd) * 6, O.y + 3, O.z - Math.cos(O.hd) * 6); };

// ---------- HUD ----------
const hudLast = {};
function setText(id, t) { if (hudLast[id] !== t) { hudLast[id] = t; $(id).textContent = t; } }
function hud() {
  if (G.st === 'menu') return;
  setText('sc', String(G.score));
  setText('nf', String(G.fish + G.laks)); setText('ng', LV.goldText ? LV.goldText() : G.gold + '/3');
  const c = G.t - G.lastCatch < 2.5 && G.combo > 1;
  $('combo').classList.toggle('hide', !c); if (c) setText('combo', 'x' + G.combo);
  const p = clamp((-O.z - LV.d0) / (LV.finish - LV.d0), 0, 1) * 100;
  $('fill').style.width = p + '%'; $('mark').style.left = p + '%';
  const showEn = wet() || O.en < 0.99;
  $('en').classList.toggle('hide', !showEn); if (showEn) $('enf').style.width = (O.en * 100) + '%';
  const showAir = !!LV.dive && (O.mode === 'dive' || O.air < 0.99);
  $('air').classList.toggle('hide', !showAir); if (showAir) $('airf').style.width = (O.air * 100) + '%';
  const q = LV.quest ? LV.quest() : '';
  $('quest').classList.toggle('hide', !q); if (q) setText('quest', q);
}

// ---------- nivåer og menyer ----------
function loadLevel(id) {
  const lv = K.levels[id] || K.levels.snofjellet;
  if (LV === lv) return;
  if (LV) scene.remove(LV.group);
  LV = K.LV = lv;
  if (!lv.group) { lv.group = new THREE.Group(); lv.fishes = []; lv.obs = []; lv.plats = []; lv.build(lv.group); }
  scene.add(lv.group); liteScene();
  setSky(...lv.sky);
  if (lv.light) { sun.intensity = lv.light.sun; hemi.intensity = lv.light.hemi; scene.environmentIntensity = lv.light.env; renderer.toneMappingExposure = lv.light.exp; }
  flakes.visible = !!lv.snow;
  $('plab').innerHTML = `<span>${lv.labels[0]}</span><span>${lv.labels[1]}</span>`;
  SAVE.level = lv.id; save();
  resetAll();
}
K.loadLevel = loadLevel;
const ORDER = ['snofjellet', 'skogselva', 'bygda', 'demningen', 'fjorden', 'bryggen'];
const isOpen = id => id === 'snofjellet' || !!SAVE.done[ORDER[ORDER.indexOf(id) - 1]];
function menuButtons() {
  $('lvls').innerHTML = ORDER.filter(id => K.levels[id]).map((id, i) => { const l = K.levels[id], ok = isOpen(id); return `<button data-id="${id}" aria-pressed="${LV.id === id}" ${ok ? '' : 'disabled'}>${l.name}<small>${ok ? (SAVE.done[id] ? 'Fullført' : 'Del ' + (i + 1)) : 'Fullfør ' + K.levels[ORDER[i - 1]].name + ' først'}</small></button>`; }).join('');
  $('lvls').querySelectorAll('button').forEach(b => b.addEventListener('click', () => { if (G.st === 'pause') G.st = 'menu'; loadLevel(b.dataset.id); showMenu(false); }));
  $('cos').innerHTML = COSTUMES.map(c => { const ok = SAVE.unlocked.includes(c.id); return `<button data-id="${c.id}" aria-pressed="${SAVE.costume === c.id}" ${ok ? '' : 'disabled'}>${c.n}<small>${ok ? (c.id === 'kosebollen' ? 'Klar fra start' : 'Vunnet!') : c.how}</small></button>`; }).join('');
  // Nuppa er ikke et kostyme, men kan bli med i alle kostymene
  const nOk = SAVE.unlocked.includes('nuppa');
  $('cos').insertAdjacentHTML('beforeend', `<button data-nuppa="1" aria-pressed="${nOk && SAVE.withNuppa !== false}" ${nOk ? '' : 'disabled'}>Storebror med Nuppa<small>${nOk ? (SAVE.withNuppa !== false ? 'Nuppa er med' : 'Trykk for å ta henne med') : 'Vinnes: redd Nuppa ved demningen'}</small></button>`);
  $('cos').querySelectorAll('button').forEach(b => b.addEventListener('click', () => { if (b.dataset.nuppa) SAVE.withNuppa = SAVE.withNuppa === false; else wear(b.dataset.id); save(); menuButtons(); }));
  $('gfx').innerHTML = [['lett', 'Lett', 'For eldre nettbrett og telefoner'], ['normal', 'Normal', 'For de fleste nettbrett'], ['hoy', 'Høy', 'PC: kontaktskygger og glød']].map(([id, n, s]) => `<button data-id="${id}" aria-pressed="${SAVE.gfx === id}">${n}<small>${s}</small></button>`).join('');
  $('gfx').querySelectorAll('button').forEach(b => b.addEventListener('click', () => { SAVE.gfxPicked = true; setGfx(b.dataset.id); menuButtons(); }));
  const best = SAVE.best[LV.id];
  $('best').textContent = best ? `Rekord i ${LV.name}: ${best} poeng` : '';
}
// menyen har en enkel forside og fire undersider
let pageId = 'pgHome';
function page(id) {
  pageId = id;
  ['pgHome', 'pgLvl', 'pgCos', 'pgHelp', 'pgSet'].forEach(p => $(p).classList.toggle('hide', p !== id));
  const p = $(id); p.scrollTop = $('menu').scrollTop = 0;
  setTimeout(() => (id === 'pgHome' ? $('bStart') : p.querySelector('button')).focus({ preventScroll: true }), 50);
}
$('menu').querySelectorAll('[data-pg]').forEach(b => b.addEventListener('click', () => page(b.dataset.pg)));
function showMenu(paused) {
  unlockMouse();
  $('mSub').textContent = paused ? 'Pause' : LV.name;
  $('mStory').textContent = $('mStory2').textContent = LV.story;
  $('bStart').textContent = paused ? 'Fortsett' : 'Start';
  $('tLvl').classList.toggle('hide', !!paused); $('menu').classList.toggle('paus', !!paused);
  menuButtons();
  $('menu').classList.remove('hide'); document.body.classList.add('meny');
  page('pgHome');
}
function start() {
  audioInit();
  if (G.st === 'menu') { K.camSnap(); msg(LV.hello || 'Klar!', 3.4); }
  G.st = 'play'; volume();
  ['menu', 'end'].forEach(id => $(id).classList.add('hide')); document.body.classList.remove('meny');
  ['hud', 'prog', 'tbtns'].forEach(id => $(id).classList.remove('hide'));
}
function pause() { G.st = 'pause'; volume(); showMenu(true); }
let nextId = null;
function finish() {
  G.st = 'end'; sfx('maal'); unlockMouse();
  $('warn').classList.add('hide');
  const res = LV.onFinish ? LV.onFinish() : {};
  SAVE.done[LV.id] = true;
  const rec = G.score > (SAVE.best[LV.id] || 0); if (rec) SAVE.best[LV.id] = G.score;
  save();
  const m = Math.floor(G.t / 60), s = Math.floor(G.t % 60);
  $('eTitle').textContent = res.title || 'Bra jobba!';
  $('stats').innerHTML = [[G.score, rec ? 'poeng, ny rekord!' : 'poeng'], [G.fish, 'fisk'], [G.laks, 'laks'], [LV.goldText ? LV.goldText() : G.gold + '/3', 'gullfisk'], [m + ':' + String(s).padStart(2, '0'), 'tid']].map(([a, b]) => `<div><b>${a}</b><span>${b}</span></div>`).join('');
  $('prize').innerHTML = res.prize || '';
  $('eNext').textContent = res.nextText || '';
  nextId = res.next && K.levels[res.next] ? res.next : null;
  $('bNext').classList.toggle('hide', !nextId);
  if (nextId) $('bNext').textContent = 'Videre til ' + K.levels[nextId].name;
  setTimeout(() => { $('end').classList.remove('hide'); document.body.classList.add('meny'); setTimeout(() => (nextId ? $('bNext') : $('bAgain')).focus({ preventScroll: true }), 50); }, 1400);
}
$('bStart').addEventListener('click', start);
$('bAgain').addEventListener('click', () => { resetAll(); G.st = 'menu'; $('end').classList.add('hide'); start(); });
$('bNext').addEventListener('click', () => { $('end').classList.add('hide'); loadLevel(nextId); G.st = 'menu'; showMenu(false); });
$('bPause').addEventListener('click', () => { if (G.st === 'play') pause(); });
function toggleSound() { muted = !muted; volume(); $('bSound').textContent = $('bSound2').textContent = muted ? 'Lyd av' : 'Lyd på'; }
$('bSound').addEventListener('click', toggleSound); $('bSound2').addEventListener('click', toggleSound);
document.addEventListener('visibilitychange', () => { if (document.hidden && G.st === 'play') pause(); });
K.pause = pause;

// ---------- løkke og oppstart ----------
window.claude?.hot?.snapshot?.(() => ({ lv: LV && LV.id, st: G.st, O: { x: O.x, y: O.y, z: O.z, hd: O.hd, mode: O.mode }, G: { t: G.t, score: G.score, fish: G.fish, laks: G.laks, gold: G.gold, tips: G.tips }, got: LV ? LV.fishes.map((f, i) => f.on ? -1 : i).filter(i => i >= 0) : [], ls: LV && LV.snap ? LV.snap() : null }));
let last = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  const raw = (now - last) / 1000, dt = Math.min(0.05, raw); last = now; frameDt = dt; perfTick(raw);
  const T = now / 1000;
  if (G.st === 'play') G.t += dt;
  const run = G.st !== 'pause' && G.st !== 'talk';
  if (run) { if (O.ride) rideUpdate(dt); else if (O.tow && LV.tow) LV.tow(dt, input()); else physics(dt); if (G.st === 'play') rules(dt); }
  if (LV.update) LV.update(run ? dt : 0, T);
  animate(G.st === 'pause' ? 0 : dt, T);
  particles(run ? dt : 0);
  fishAnim(T);
  camUpdate(dt, T);
  hud();
  draw(dt);
}
K.boot = function () {
  const data = window.claude?.hot?.data || {};
  const go = d => {
    d = d || {};
    wear(SAVE.unlocked.includes(SAVE.costume) ? SAVE.costume : 'kosebollen');
    let id = d.lv || SAVE.level || 'snofjellet';
    if (!K.levels[id] || !isOpen(id)) id = 'snofjellet';
    loadLevel(id);
    if (d.O && d.st && d.st !== 'menu' && d.st !== 'end') {
      Object.assign(O, d.O); Object.assign(G, d.G);
      (d.got || []).forEach(i => { const f = LV.fishes[i]; if (f) { f.on = false; f.m.visible = false; } });
      if (LV.restore && d.ls) LV.restore(d.ls);
      OT.root.rotation.y = O.hd; K.camSnap();
      ['hud', 'prog', 'tbtns'].forEach(id => $(id).classList.remove('hide'));
      G.st = 'pause'; showMenu(true);
    } else showMenu(false);
    $('load').classList.add('hide');
    requestAnimationFrame(loop);
  };
  window.claude?.hot?.ready ? window.claude.hot.ready(go) : go(data);
};
}
