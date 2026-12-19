// Oterdalen, del 5: Fjorden
// Kosebollen svømmer med Nuppa ut i fjorden. Han dykker i tareskogen, flyter på ryggen med Nuppa for dobbelt poeng,
// sniker seg forbi spekkhoggeren (trygt i taren og på grunt vann) og kommer hjem til mor og far.
{
const K = window.Oter;
const { SM, Lam, S, O, G, clamp, lerpAng } = K;
const PI = Math.PI;
const rg = K.rng(505), r = (a, b) => a + (b - a) * rg();
const tg = K.rng(506);
const rr = (a, b) => a + (b - a) * K.R(); // tilfeldig under spillet (påvirker ikke oppsettet)

// ---------- geometri ----------
const LEN = 660, HOME = 632.5, FIN = 636;
function cx(D) { return 9 * Math.sin(D * 0.008) * SM(40, 120, D) * (1 - SM(500, 540, D)) + 5 * Math.sin(D * 0.02 + 1) * SM(520, 560, D); }
// halv bredde på vannet og dybden midt i fjorden
const W = D => 7 + 28 * SM(-5, 60, D) + 8 * SM(100, 160, D) + 4 * Math.sin(D * 0.03) * SM(80, 120, D) * (1 - SM(270, 300, D)) + 5 * SM(290, 320, D) - 32 * SM(515, 535, D) + 14 * SM(598, 618, D);
const Dp = D => 1.2 + 2 * SM(0, 60, D) + 6 * SM(70, 120, D) + 5 * SM(290, 330, D) - 2 * SM(515, 540, D) - 9.5 * SM(590, 612, D);
// 1 = grunt belte og strand, 0 = bratt fjellvegg rett ned i dypet. I det åpne fjordet veksler det langs begge sider.
function onS(D, s) {
  const f1 = SM(290, 305, D), f2 = SM(508, 520, D), f3 = SM(596, 606, D);
  const osc = SM(-0.15, 0.3, Math.sin(D * 0.045 + (s > 0 ? 0 : 2.4)));
  return (1 - f1) + f1 * ((1 - f2) * osc + f2 * f3);
}
const HOLE = { D: 245, lat: -20 };
const ISL = [{ D: 345, lat: 14, r: 6 }, { D: 420, lat: -16, r: 7 }, { D: 478, lat: 12, r: 5 }];
const VENTS = [[165, 10], [215, -6], [262, -12]];
const SILD = [{ D: 150, lat: 16 }, { D: 185, lat: -14 }, { D: 210, lat: 18 }];
// tareskog: mange klynger i bukta, faste gjemmesteder i det åpne fjordet og i sundet
const KELP = [];
{
  for (let i = 0; i < 300 && KELP.length < 12; i++) {
    const D = r(105, 285), w = W(D), lat = r(-(w - 9), w - 9);
    if (Math.hypot(D - HOLE.D, lat - HOLE.lat) < 15 || SILD.some(s => Math.hypot(D - s.D, lat - s.lat) < 11) || KELP.some(k => Math.hypot(D - k.D, lat - k.lat) < 15)) continue;
    KELP.push({ D, lat, r: r(4, 5.5), bank: false });
  }
  [[318, 6], [352, -12], [386, 4], [402, 22], [440, -4], [462, -22], [495, 0]].forEach(([D, lat]) => KELP.push({ D, lat, r: 4.5, bank: true }));
  [[527, -6], [544, 5], [561, -5], [578, 6], [592, -3]].forEach(([D, lat]) => KELP.push({ D, lat, r: 3.6, bank: true }));
  KELP.forEach(k => { k.x = cx(k.D) + k.lat; k.z = -k.D; });
}
function inKelp(x, z, pad = 0) { for (const k of KELP) if ((x - k.x) ** 2 + (z - k.z) ** 2 < (k.r + pad) ** 2) return true; return false; }
const nz = (x, z) => 0.35 * Math.sin(x * 0.27 + z * 0.13) * Math.sin(z * 0.19 - x * 0.08) + 0.15 * Math.sin(x * 0.9 + z * 0.7);

function h(x, z) {
  const D = -z, lat = x - cx(D), a = Math.abs(lat), s = lat >= 0 ? 1 : -1, w = W(D), on = onS(D, s), dp = Dp(D);
  let y;
  if (a <= w) {
    const t = a / w, p = 2 + 6 * (1 - on);
    y = -0.4 - (dp - 0.4) * (1 - t ** p);
    const sh = (D < 300 ? 5 : 7) * on;
    if (sh > 0.3) y = Math.max(y, -1.0 + 0.6 * SM(w - sh, w, a) - 8 * SM(w - sh, w - sh - 2, a));
  } else {
    const e = a - w, cl = 1 - on * 0.75;
    const beach = e * 0.25 + Math.min(16, Math.max(0, e - 9) ** 2 * 0.06), cliff = Math.min(15, e * 1.9) + Math.max(0, e - 9) * 0.2;
    y = -0.4 + beach * (1 - cl) + cliff * cl + Math.max(0, e - 30) ** 2 * 0.04 + nz(x, z) * SM(1, 6, e);
  }
  // Fjordbunnen: et dypt hull
  const dh = Math.hypot(D - HOLE.D, lat - HOLE.lat);
  if (dh < 7) y = Math.min(y, -16 + 9 * (dh / 7) ** 2);
  // holmer
  for (const i of ISL) { const d = Math.hypot(D - i.D, lat - i.lat); if (d < i.r * 2.2) y = Math.max(y, 2.4 - 3.4 * (d / i.r) ** 2 + 0.2 * nz(x, z)); }
  // tarebanker i det åpne fjordet
  for (const k of KELP) if (k.bank) { const d = Math.hypot(x - k.x, z - k.z); if (d < k.r + 4) y = Math.max(y, -6 - 7 * SM(k.r, k.r + 4, d)); }
  // start på stranda, og hjemmebukta lukkes med en strand
  if (D < -2) y += Math.min(10, (-2 - D) * 0.4 + Math.max(0, -D - 14) ** 2 * 0.08);
  if (D > 622) y += Math.min(9, (D - 622) * 0.35) + Math.min(10, Math.max(0, D - 640) ** 2 * 0.03);
  return y;
}
const water = (x, z) => -z > -24 ? 0 : null;

const lv = {
  id: 'fjorden', name: 'Fjorden',
  story: 'Med Nuppa trygt på ryggen svømmer Kosebollen ut i fjorden. Dykk etter fisk i tareskogen, flyt på ryggen med Nuppa for dobbelt poeng, og snik dere forbi spekkhoggeren hjem til mor og far.',
  hello: K.isTouch ? 'Velkommen til Fjorden! Svøm ut, og dra spaken ned for å dykke.' : 'Velkommen til Fjorden! Svøm ut, og dykk med pil ned i dypt vann.',
  labels: ['Elveosen', 'Hjemme'], d0: -12, finish: FIN, zMin: -(FIN - 2), zMax: 24,
  start: { x: cx(-12), z: 12, hd: PI },
  sky: [0xffd6ae, 0x5a8cc8, 90, 380, 0x4a6a74],
  light: { sun: 2.3, hemi: 0.5, env: 0.85, exp: 1.0 },
  h: (x, z) => h(x, z), cx, water,
  dive: true, airTime: 24, uwColor: 0x1d6b78, uwFar: 40, goldN: 3
};

// ---------- teksturer ----------
function tex(draw, size = 128) { const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'); draw(x, size); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
const fallTex = tex((x, s) => {
  x.fillStyle = 'rgba(215,238,248,0.55)'; x.fillRect(0, 0, s, s);
  for (let i = 0; i < 70; i++) { x.strokeStyle = `rgba(255,255,255,${0.35 + tg() * 0.6})`; x.lineWidth = 1 + tg() * 3; const px = tg() * s, py = tg() * s, l = 20 + tg() * 60; x.beginPath(); x.moveTo(px, py); x.lineTo(px + tg() * 2 - 1, py + l); x.stroke(); }
});
const bubTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.strokeStyle = 'rgba(255,255,255,0.95)'; x.lineWidth = 5; x.beginPath(); x.arc(32, 32, 24, 0, 7); x.stroke(); x.fillStyle = 'rgba(220,245,255,0.35)'; x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.arc(24, 22, 6, 0, 7); x.fill(); return new THREE.CanvasTexture(c); })();

// ---------- figurer ----------
// mor og far: voksne otere med vanlige øyne
function mkParent(furC, sheenC, bellyC, darkC) {
  const furM = K.furMat(furC, sheenC), darkM = K.furMat(darkC, sheenC), bellyM = K.furMat(bellyC, 0xf6e6c8, { sheen: 0.5 });
  const eyeMat = K.Phys({ color: 0x010101, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.06 }), whiteM = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const g = new THREE.Group();
  S(furM, 0.56, 0.68, 0.5, 0, 0.66, 0, g); S(bellyM, 0.4, 0.5, 0.22, 0, 0.64, 0.33, g);
  const tail = new THREE.Group(); tail.position.set(0, 0.32, -0.4); g.add(tail); S(furM, 0.16, 0.14, 0.6, 0, 0, -0.45, tail);
  [-1, 1].forEach(s => S(darkM, 0.17, 0.1, 0.26, s * 0.24, 0.08, 0.12, g));
  const arms = [-1, 1].map(s => { const a = new THREE.Group(); a.position.set(s * 0.4, 0.98, 0.15); g.add(a); S(darkM, 0.13, 0.27, 0.13, 0, -0.22, 0, a); a.rotation.x = -0.3; return a; });
  const head = new THREE.Group(); head.position.y = 1.2; g.add(head);
  S(furM, 0.52, 0.46, 0.47, 0, 0.36, 0, head); S(bellyM, 0.32, 0.21, 0.21, 0, 0.22, 0.35, head);
  [-1, 1].forEach(s => {
    S(furM, 0.13, 0.13, 0.1, s * 0.36, 0.66, -0.02, head);
    const e = new THREE.Group(); e.position.set(s * 0.2, 0.44, 0.37); head.add(e); S(eyeMat, 0.11, 0.12, 0.08, 0, 0, 0, e); S(whiteM, 0.04, 0.04, 0.03, -0.04, 0.045, 0.07, e);
  });
  S(K.Phys({ color: 0x2a1a14, roughness: 0.32, clearcoat: 0.8 }), 0.08, 0.055, 0.05, 0, 0.33, 0.55, head);
  return { g, head, arms, tail, furM };
}
function mkOrca() {
  const g = new THREE.Group();
  const blk = K.Phys({ color: 0x14181d, roughness: 0.32, clearcoat: 0.9, clearcoatRoughness: 0.2 }), wht = K.Phys({ color: 0xf2f4f6, roughness: 0.4, clearcoat: 0.6 }), gry = K.Phys({ color: 0x8a9199, roughness: 0.45, clearcoat: 0.5 });
  const body = S(blk, 1.15, 1.05, 3.1, 0, 0, 0, g);
  S(wht, 0.95, 0.62, 2.5, 0, -0.42, 0.25, g);
  [-1, 1].forEach(s => { S(wht, 0.3, 0.2, 0.6, s * 0.86, 0.32, 1.75, g); const p = S(blk, 0.62, 0.07, 0.36, s * 1.05, -0.55, 1.0, g); p.rotation.z = s * 0.45; });
  S(gry, 0.7, 0.18, 0.75, 0, 0.86, -0.7, g);
  const fs = new THREE.Shape(); fs.moveTo(-0.55, 0); fs.quadraticCurveTo(-0.15, 1.0, -0.15, 1.95); fs.quadraticCurveTo(0.35, 0.9, 0.62, 0); fs.lineTo(-0.55, 0);
  const fin = new THREE.Mesh(new THREE.ExtrudeGeometry(fs, { depth: 0.14, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2 }), blk);
  fin.rotation.y = -PI / 2; fin.position.set(0.07, 0.8, -0.1); g.add(fin);
  const flukes = new THREE.Group(); flukes.position.z = -2.8; g.add(flukes);
  S(blk, 0.32, 0.28, 0.7, 0, 0, -0.3, flukes);
  [-1, 1].forEach(s => { const f = S(blk, 0.85, 0.06, 0.42, s * 0.55, 0, -0.95, flukes); f.rotation.y = s * 0.35; });
  g.traverse(o => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; } }); body.castShadow = true;
  return { g, flukes, fin };
}
function mkGull() {
  const g = new THREE.Group(), wM = Lam(0xf4f6f8, { roughness: 0.7 }), gM = Lam(0x9aa4ae, { roughness: 0.7 });
  S(wM, 0.18, 0.16, 0.42, 0, 0, 0, g); S(wM, 0.13, 0.13, 0.13, 0, 0.1, 0.38, g);
  const bk = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.16, 6), Lam(0xf2b01e)); bk.rotation.x = PI / 2; bk.position.set(0, 0.08, 0.55); g.add(bk);
  const wings = [-1, 1].map(s => { const w = new THREE.Group(); w.position.x = s * 0.12; g.add(w); const a = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.03, 0.26), wM); a.position.x = s * 0.38; w.add(a); const b = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.025, 0.2), gM); b.position.set(s * 0.95, 0, -0.04); w.add(b); return w; });
  return { g, wings };
}

// ---------- bygging ----------
const B = { schools: [], cheer: [], gulls: [] };
const Q = { shell: false, shellNew: false, home: false, talking: false, finT: 0, hits: 0, mus: 0, hidT: 0 };
const E = { st: 'patrol', x: 0, z: 0, y: -1.5, hd: 0, sp: 3, t: 0, wx: 0, wz: 0, zone: 1, chd: 0 };
lv._dbg = { B, Q, E, KELP, inKelp }; // for testing
lv.forceNuppa = () => !Q.home;   // Nuppa er alltid med på turen hjem
lv.noNuppa = () => Q.home;       // hjemme hopper hun over til mor

lv.build = function (grp) {
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v2 = new THREE.Vector3(), sc = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  const at = (D, lat) => { const x = cx(D) + lat, z = -D; return { x, z, y: h(x, z) }; };

  // terreng: gress og fjell over vannet, sand på stranda, sandbunn som blir mørkere med dybden
  {
    const TL = LEN + 60, g = new THREE.PlaneGeometry(280, TL, 224, Math.round(TL / 1.25));
    g.rotateX(-PI / 2); g.translate(0, 0, 30 - TL / 2);
    const P = g.attributes.position;
    for (let i = 0; i < P.count; i++) P.setY(i, h(P.getX(i), P.getZ(i)));
    g.computeVertexNormals();
    const N = g.attributes.normal, col = new Float32Array(P.count * 3), spl = new Float32Array(P.count * 4);
    const C = { g1: [0.42, 0.58, 0.26], g2: [0.56, 0.62, 0.3], sand: [0.86, 0.76, 0.56], wsand: [0.7, 0.64, 0.48], deep: [0.3, 0.36, 0.38], kelp: [0.36, 0.34, 0.2], r1: [0.38, 0.37, 0.36], r2: [0.56, 0.53, 0.48], ruw: [0.26, 0.3, 0.3], moss: [0.36, 0.44, 0.24], hole: [0.16, 0.2, 0.24] };
    const mix = (p, p2, t) => p.map((v, k) => v + (p2[k] - v) * t);
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), z = P.getZ(i), y = P.getY(i);
      const n = 0.5 + 0.25 * Math.sin(x * 0.9 + z * 0.5) * Math.sin(z * 1.3 - x * 0.3) + 0.25 * Math.sin(x * 0.21 - z * 0.27);
      let c, s;
      if (y > 0.05) { c = mix(C.g1, C.g2, n); s = [1, 0, 0, 0]; const t = SM(1.4, 0.4, y); c = mix(c, C.sand, t); s = [1 - t, 0, t, 0]; }
      else { c = mix(C.wsand, C.deep, SM(-1, -12, y)); s = [0, 0, 1, 0]; if (inKelp(x, z, 2)) c = mix(c, C.kelp, 0.6); }
      if (Math.hypot(-z - HOLE.D, x - cx(-z) - HOLE.lat) < 6) c = mix(c, C.hole, 0.7);
      const st = SM(0.8, 0.6, N.getY(i));
      const n2 = 0.5 + 0.5 * Math.sin(x * 0.11 + y * 0.35) * Math.sin(z * 0.07 - y * 0.2);
      const rc = y < 0 ? mix(C.ruw, C.r1, SM(-6, 0, y)) : mix(mix(C.r1, C.r2, n2), C.moss, 0.35 * SM(0.55, 0.9, n));
      c = mix(c, rc, st); s = s.map(v => v * (1 - st)); s[3] += st;
      col.set(c.map(K.lin), i * 3); spl.set(s, i * 4);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('splat', new THREE.BufferAttribute(spl, 4));
    const m = new THREE.Mesh(g, K.terrainM({ detail: 0.75, bump: 2.2 })); m.receiveShadow = true; grp.add(m);
  }
  // havet: én stor flate i havnivå (landet stikker opp over den)
  {
    const wN = K.rep(K.TX.waterN, 42, 96); B.waterN = wN;
    const wMat = K.Phys({ color: 0x2a7d92, roughness: 0.07, specularIntensity: 0.7, envMapIntensity: 0.75, ior: 1.33, clearcoat: 0.4, clearcoatRoughness: 0.12, normalMap: wN, normalScale: new THREE.Vector2(0.45, 0.45), transparent: true, opacity: 0.82, side: THREE.DoubleSide });
    const g = new THREE.PlaneGeometry(320, LEN + 60, 8, 20); g.rotateX(-PI / 2); g.translate(0, 0, 30 - (LEN + 60) / 2);
    const m = new THREE.Mesh(g, wMat); m.receiveShadow = true; grp.add(m);
  }
  // tare: høye blader som svaier (i skyggeleggeren), og tareblad som flyter i overflaten og viser hvor gjemmestedene er
  {
    const KU = { uT: { value: 0 } }; B.kelpU = KU;
    const km = K.Phys({ color: 0x5a5620, roughness: 0.75, side: THREE.DoubleSide, sheen: 0.3, sheenColor: 0x9a9040 });
    km.onBeforeCompile = sh => {
      sh.uniforms.uT = KU.uT;
      sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  float kp = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.23;
  float ky = position.y;
  transformed.x += sin(uT * 1.1 + kp + ky * 5.0) * 0.6 * ky * ky + sin(uT * 2.3 + kp + ky * 11.0) * 0.06;
  transformed.z += cos(uT * 0.9 + kp * 1.3 + ky * 2.0) * 0.35 * ky * ky;`);
    };
    km.customProgramCacheKey = () => 'kelp';
    const kg = new THREE.PlaneGeometry(0.42, 1, 1, 10); kg.translate(0, 0.5, 0);
    { const p = kg.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) * (1 - 0.6 * y) * (1 + 0.25 * Math.sin(y * 14))); } } // smalere mot toppen, bølgete kant
    const blades = [], leaves = [];
    for (const k of KELP) {
      const n = Math.round(k.r * k.r * 1.5);
      for (let i = 0; i < n; i++) {
        const a = r(0, PI * 2), d = Math.sqrt(rg()) * k.r, x = k.x + Math.cos(a) * d, z = k.z + Math.sin(a) * d, y = h(x, z);
        if (y > -0.8) continue;
        blades.push({ x, z, y, hgt: (-0.25 - y) * r(0.72, 1.0), w: r(0.7, 1.3), a: r(0, PI) });
        if (rg() < 0.35) leaves.push({ x: x + r(-0.4, 0.4), z: z + r(-0.4, 0.4), s: r(0.35, 0.6), a: r(0, PI * 2) });
      }
    }
    const km2 = new THREE.InstancedMesh(kg, km, blades.length); km2.castShadow = false; km2.receiveShadow = true;
    blades.forEach((b, i) => { q.setFromAxisAngle(UP, b.a); km2.setMatrixAt(i, m4.compose(v2.set(b.x, b.y, b.z), q, sc.set(b.w, b.hgt, 1))); });
    grp.add(km2);
    const lg = new THREE.CircleGeometry(1, 7); lg.rotateX(-PI / 2); lg.scale(1, 1, 0.45);
    const lm = K.inst(lg, Lam(0x8a8030, { roughness: 0.5, side: THREE.DoubleSide }), leaves.length, grp); lm.castShadow = false;
    leaves.forEach((l, i) => { q.setFromAxisAngle(UP, l.a); lm.setMatrixAt(i, m4.compose(v2.set(l.x, 0.03, l.z), q, sc.set(l.s, 1, l.s))); });
    B.nKelp = blades.length;
  }
  // luftbobler fra bunnen
  {
    const N = 40, pos = new Float32Array(VENTS.length * N * 3), spd = [];
    VENTS.forEach(([D, lat], vi) => { const x = cx(D) + lat, z = -D, y0 = h(x, z); for (let i = 0; i < N; i++) { const k = (vi * N + i) * 3; pos[k] = x + r(-0.5, 0.5); pos[k + 1] = y0 + r(0, -y0); pos[k + 2] = z + r(-0.5, 0.5); spd.push(r(1.2, 2.4)); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ map: bubTex, size: 0.32, transparent: true, depthWrite: false })); pts.frustumCulled = false; grp.add(pts);
    B.vents = VENTS.map(([D, lat]) => { const x = cx(D) + lat, z = -D; return { x, z, y0: h(x, z) }; });
    B.bub = { g, pos, spd, N };
  }
  // Fjordbunnen: bøye i overflaten, skjell med perle og gullfisk på bunnen
  {
    const p = at(HOLE.D, HOLE.lat);
    const bu = new THREE.Group(); bu.position.set(p.x, 0, p.z); grp.add(bu); B.buoy = bu;
    const red = K.Phys({ color: 0xe0402a, roughness: 0.35, clearcoat: 0.6 }), wh = K.Phys({ color: 0xf6f6f6, roughness: 0.4 });
    S(red, 0.5, 0.42, 0.5, 0, 0.1, 0, bu); const st = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.5, 8), wh); st.position.y = 0.9; bu.add(st);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.32), K.Phys({ color: 0xffc21a, side: THREE.DoubleSide, roughness: 0.5 })); fl.position.set(0.25, 1.45, 0); bu.add(fl);
    const sx = cx(HOLE.D + 1.2) + HOLE.lat, sz = -(HOLE.D + 1.2), sy = h(sx, sz);
    const shM = K.Phys({ color: 0xf4c8b0, roughness: 0.35, clearcoat: 1, iridescence: 0.8, sheen: 0.5, sheenColor: 0xffe0f0 });
    const shell = new THREE.Group(); shell.position.set(sx, sy + 0.05, sz); grp.add(shell);
    const bot = new THREE.Mesh(new THREE.SphereGeometry(0.8, 18, 8, 0, PI * 2, PI / 2, PI / 2), shM); bot.scale.y = 0.35; shell.add(bot);
    const top = new THREE.Mesh(new THREE.SphereGeometry(0.8, 18, 8, 0, PI * 2, 0, PI / 2), shM); top.scale.y = 0.4; top.position.set(0, 0.02, -0.55); top.rotation.x = -0.9; shell.add(top);
    const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.24, 18, 12), K.Phys({ color: 0xfff8f0, roughness: 0.15, clearcoat: 1, iridescence: 1, emissive: 0x806050, emissiveIntensity: 0.4 }));
    pearl.position.set(0, 0.25, 0.05); shell.add(pearl); const gl = K.glow(2.4); gl.position.y = 0.35; shell.add(gl);
    B.shell = { x: sx, y: sy + 0.3, z: sz, pearl, gl };
    K.fish(lv, sx + 1.4, sz + 0.8, sy + 1.0, 'gull', grp);
  }
  // holmer med gress og en furu på den største
  {
    const rocks = [];
    ISL.forEach((i, k) => { const p = at(i.D, i.lat); for (let j = 0; j < 7; j++) { const a = j / 7 * PI * 2 + r(0, 0.6), d = i.r * r(0.85, 1.15), x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d; rocks.push({ x, z, y: h(x, z) - 0.3, r: r(0.7, 1.3), flat: 0.6, sink: 0.2 }); } });
    K.rocks(rocks, grp);
    const p = at(ISL[1].D, ISL[1].lat); K.pines([{ x: p.x + 1.5, z: p.z - 1, y: h(p.x + 1.5, p.z - 1), s: 1.3 }], grp, 0x3d7a5f);
    lv.obs.push({ x: p.x + 1.5, z: p.z - 1, r: 0.4, top: 9, kind: 'tre' });
    K.fish(lv, p.x - 1.2, p.z + 0.8, h(p.x - 1.2, p.z + 0.8) + 1.1, 'gull', grp);
  }
  // fossen ned fjellveggen
  {
    const D0 = 458, fM = new THREE.MeshStandardMaterial({ map: fallTex, transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 0.15 });
    B.fall = K.grid(30, 6, (u, v) => { const D = D0 + 4 * v, e = 12 * (1 - u); return [cx(D) - (W(D) + e), -D]; }, null, (x, z) => Math.max(0.05, h(x, z) + 0.25), fM, grp, [1, 3]);
    const p = at(D0 + 2, -(W(D0 + 2) + 0.5)); B.fallBase = { x: p.x + 1, z: p.z };
  }
  // skog på toppene, steiner langs strendene
  {
    const pines = [], birch = [], bushes = [], rocks = [];
    for (let D = -30; D < LEN + 20; D += 2.6) for (const s of [-1, 1]) {
      if (rg() > 0.55) continue;
      const w = W(D), e = r(3, 45), lat = s * (w + e), x = cx(D) + lat, z = -D, y = h(x, z);
      if (y < 0.8 || (Math.abs(D - HOME) < 14 && Math.abs(lat) < 14) || (D < 2 && Math.abs(lat) < 9)) continue;
      const nx = h(x + 1, z) - h(x - 1, z), nzz = h(x, z + 1) - h(x, z - 1); if (Math.hypot(nx, nzz) / 2 > 1.0) continue; // ikke på bratte vegger
      const t = { x, z, y, s: r(1.1, 1.9) };
      (rg() < 0.75 ? pines : birch).push(t);
      if (e < 12) lv.obs.push({ x, z, r: 0.45, top: y + 6 * t.s, kind: 'tre' });
    }
    for (let D = -10; D < LEN; D += r(4, 9)) for (const s of [-1, 1]) {
      const w = W(D), lat = s * (w + r(-0.5, 2.5)), x = cx(D) + lat, z = -D, y = h(x, z);
      if (rg() < 0.45 || (Math.abs(D - HOME) < 10 && Math.abs(lat) < 10)) continue;
      rocks.push({ x, z, y: y - 0.2, r: r(0.4, 1.0), flat: 0.6, sink: 0.25 });
    }
    for (let D = -10; D < LEN; D += r(6, 12)) for (const s of [-1, 1]) { const w = W(D), lat = s * (w + r(4, 14)), x = cx(D) + lat, z = -D, y = h(x, z); if (y < 0.6 || rg() < 0.5 || (Math.abs(D - HOME) < 12 && Math.abs(lat) < 12)) continue; bushes.push({ x, z, y: y + 0.3, r: r(0.6, 1.0) }); }
    K.pines(pines, grp, 0x3d7a5f); K.birches(birch, grp, 0x8cc04a); K.rocks(rocks, grp); K.blobs(bushes, grp, 0x5f8a3a);
  }
  // fisk
  {
    for (let D = 6; D < 92; D += 11) { const l0 = 5 * Math.sin(D * 0.13); for (let k = 0; k < 4; k++) { const d = D + k * 2.4; K.fish(lv, cx(d) + l0 + (k - 1.5) * 0.5, -d, -0.15, 'fisk', grp); } }
    // under vann ved tareskogen
    KELP.forEach((k, i) => {
      for (let j = 0; j < 4; j++) { const a = j * PI / 2 + i, d = k.r + 1.6, x = k.x + Math.cos(a) * d, z = k.z + Math.sin(a) * d, y = h(x, z); if (y > -2) continue; K.fish(lv, x, z, Math.max(y + 1.2, -6) * (0.4 + 0.15 * j), 'fisk', grp); }
    });
    const k3 = KELP[3]; K.fish(lv, k3.x, k3.z, h(k3.x, k3.z) + 1.5, 'gull', grp);
    for (let i = 0; i < 4; i++) { const D = 110 + i * 45, lat = (i % 2 ? 1 : -1) * r(8, 22); K.fish(lv, cx(D) + lat, -D, 0, 'laks', grp, { jump: 3.2 + i * 0.3, dir: r(0, PI) }); }
    for (let i = 0; i < 5; i++) { const D = 330 + i * 40, lat = (i % 2 ? -1 : 1) * r(6, 20); K.fish(lv, cx(D) + lat, -D, 0, 'laks', grp, { jump: 3.4 + i * 0.25, dir: r(0, PI) }); }
    // langs grunne belter i det åpne fjordet
    for (let D = 310; D < 512; D += 9) for (const s of [-1, 1]) { if (onS(D, s) < 0.7) continue; const lat = s * (W(D) - 3.5); K.fish(lv, cx(D) + lat, -D, -0.15, 'fisk', grp); }
    for (let D = 604; D < 626; D += 6) K.fish(lv, cx(D) + Math.sin(D) * 6, -D, -0.15, 'fisk', grp);
    // sildestimer som svømmer i ring i overflaten
    SILD.forEach((s, si) => { const p = at(s.D, s.lat), fs = []; for (let i = 0; i < 8; i++) fs.push(K.fish(lv, p.x, p.z, -0.12, 'fisk', grp, { free: true })); B.schools.push({ x: p.x, z: p.z, R: 4.5, w: 0.3 * (si % 2 ? -1 : 1), fs }); });
  }
  // spekkhoggeren
  B.orca = mkOrca(); grp.add(B.orca.g);
  // Bestemor Bever heier fra land
  if (K.mkGranny) {
    [[16, 1, 3.2], [296, -1, 3.5], [518, 1, 3.2], [HOME + 1.5, 0, -4.8]].forEach(([D, s, e]) => {
      const lat = s ? s * (W(D) + e) : e, p = at(D, lat), gr = K.mkGranny();
      gr.g.position.set(p.x, p.y, p.z); gr.g.rotation.y = s > 0 ? -PI / 2 : PI / 2; grp.add(gr.g);
      B.cheer.push(Object.assign(gr, { D, x: p.x, y: p.y, z: p.z }));
    });
  }
  // hjemme: mor og far på stranda, hula i steinrøysa bak dem
  {
    const pm = at(HOME, -2), pf = at(HOME, 1.6);
    const mor = mkParent(0x8a5634, 0xe0b080, 0xf0d8b0, 0x6a4026), far = mkParent(0x5e3a22, 0xb08060, 0xdcc09a, 0x4a2c18);
    mor.g.scale.setScalar(1.12); far.g.scale.setScalar(1.22);
    mor.g.position.set(pm.x, pm.y, pm.z); far.g.position.set(pf.x, pf.y, pf.z); mor.g.rotation.y = far.g.rotation.y = 0; grp.add(mor.g, far.g);
    // mor: hvitveis bak øret. Far: blå strikkelue.
    const fl = new THREE.Group(); fl.position.set(0.36, 0.72, 0.05); mor.head.add(fl);
    for (let i = 0; i < 6; i++) S(Lam(0xffffff, { roughness: 0.6 }), 0.07, 0.025, 0.04, Math.cos(i) * 0.07, Math.sin(i) * 0.07, 0, fl); S(Lam(0xffd21f), 0.04, 0.04, 0.03, 0, 0, 0.02, fl);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 10, 0, PI * 2, 0, PI / 2), K.Phys({ color: 0x3a6ab0, roughness: 0.95, sheen: 1, sheenColor: 0x9ac0ff, bumpMap: K.TX.knit, bumpScale: 1.5 }));
    cap.scale.set(0.5, 0.36, 0.47); cap.position.y = 0.52; far.head.add(cap);
    [mor, far].forEach(p => p.g.traverse(o => { if (o.isMesh) o.castShadow = true; }));
    B.mor = mor; B.far = far;
    const np = K.mkNuppa(); np.g.scale.setScalar(0.42); np.g.visible = false; grp.add(np.g); B.np = np;
    lv.obs.push({ x: pm.x, z: pm.z, r: 0.7, top: pm.y + 2.5, kind: 'oter' }, { x: pf.x, z: pf.z, r: 0.7, top: pf.y + 2.6, kind: 'oter' });
    // steinrøys med en mørk åpning og tang
    const hr = [];
    for (let i = 0; i < 9; i++) { const a = PI * (0.1 + 0.8 * i / 8), x = cx(HOME + 6) + Math.cos(a) * 4.2, z = -(HOME + 6) - Math.sin(a) * 1.2; hr.push({ x, z, y: h(x, z), r: r(1.2, 1.8), flat: 0.9, sink: 0.25 }); lv.obs.push({ x, z, r: 1.1, top: h(x, z) + 2.2, kind: 'stein' }); }
    K.rocks(hr, grp);
    const ph = at(HOME + 6, 0), door = new THREE.Mesh(new THREE.CircleGeometry(1.0, 20), new THREE.MeshBasicMaterial({ color: 0x1a120c })); door.position.set(ph.x, ph.y + 0.9, ph.z + 0.4); grp.add(door);
    const sg = K.sign(['Hjem'], 1.8); sg.position.set(ph.x + 3.2, h(ph.x + 3.2, ph.z + 2), ph.z + 2); sg.rotation.y = -0.3; grp.add(sg);
    // skjellhaug
    const shM = K.Phys({ color: 0xf2d8c8, roughness: 0.4, clearcoat: 0.8, iridescence: 0.6 });
    for (let i = 0; i < 7; i++) { const sx = ph.x - 2.6 + r(-0.6, 0.6), sz = ph.z + 1.8 + r(-0.6, 0.6), s = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 6, 0, PI * 2, 0, PI / 2), shM); s.position.set(sx, h(sx, sz) + 0.02, sz); s.scale.y = 0.5; grp.add(s); }
  }
  // skilt
  const signs = () => {
    const put = (s, D, lat, ry = 0) => { const x = cx(D) + lat, z = -D; s.position.set(x, h(x, z), z); s.rotation.y = ry; grp.add(s); };
    put(K.sign(['Fjorden'], 3), -4, 6);
    put(K.sign(['Fjordbunnen', 'Dykk helt ned!'], 3), HOLE.D - 2, -(W(HOLE.D - 2) + 2.5), 0.6);
    put(K.sign(['Sundet', 'Pass deg for spekkhoggeren!'], 3.4), 512, W(512) + 3, -0.6);
  };
  (document.fonts ? Promise.race([document.fonts.ready, new Promise(res => setTimeout(res, 1500))]) : Promise.resolve()).then(signs);
  // måker
  [[60, 0], [200, 10], [400, 0], [610, 0]].forEach(([D, lat], i) => { const gl = mkGull(); grp.add(gl.g); B.gulls.push(Object.assign(gl, { cx: cx(D) + lat, cz: -D, R: 14 + i * 3, y: 13 + i, ph: i * 1.7 })); });
};

// ---------- spekkhoggeren ----------
const turnTo = (a, b, m) => { let d = ((b - a + PI) % (2 * PI) + 2 * PI) % (2 * PI) - PI; return a + clamp(d, -m, m); };
function pickWP() {
  const z1 = E.zone === 1, D0 = z1 ? 312 : 524, D1 = z1 ? 505 : 596;
  for (let i = 0; i < 30; i++) { const D = rr(D0, D1), w = W(D), lat = rr(-(w - 8), w - 8), x = cx(D) + lat, z = -D; if (h(x, z) < -6 && !inKelp(x, z, 3)) { E.wx = x; E.wz = z; return; } }
  E.wx = cx(D0 + 20); E.wz = -(D0 + 20);
}
function wetMode() { return O.mode === 'swim' || O.mode === 'back' || O.mode === 'dive'; }
function isSafe() { return !wetMode() || K.ground(O.x, O.z, O.y) > -1.7 || inKelp(O.x, O.z); }
function orcaHit() {
  const dx = O.x - E.x, dz = O.z - E.z, d = Math.hypot(dx, dz) || 1;
  O.tumble = 1.3; O.vx = dx / d * 9; O.vz = dz / d * 9; G.combo = 1; O.shake = 0.5; if (O.mode === 'dive') O.vy = 3;
  const lost = Math.min(G.score, 50); G.score -= lost; Q.hits++;
  K.sfx('krasj'); K.splash(O.x, 0, O.z, 30, 1.4);
  K.msg('Au! Spekkhoggeren dultet borti deg.' + (lost ? ` Du mistet ${lost} poeng.` : '') + ' Gjem deg i taren eller på grunt vann!', 3);
  E.st = 'cool'; E.t = 0;
}
function orcaTick(dt, T) {
  const D = -O.z, zone = D < 513 ? 1 : 2;
  if (zone !== E.zone) { E.zone = zone; if (E.st === 'patrol') pickWP(); }
  const safe = isSafe(), hx = E.x + Math.sin(E.hd) * 2.6, hz = E.z + Math.cos(E.hd) * 2.6, dO = Math.hypot(O.x - hx, O.z - hz);
  const active = D > 300 && D < 602 && !Q.home && G.st === 'play';
  E.t += dt;
  let tx = E.wx, tz = E.wz, sp = 3.2, turn = 1.4;
  if (E.st === 'patrol') {
    if (Math.hypot(E.wx - E.x, E.wz - E.z) < 6) pickWP();
    if (active && !safe && dO < (zone === 1 ? 40 : 28)) { E.st = 'hunt'; E.t = 0; K.msg('Spekkhoggeren har sett deg! Svøm til taren eller inn på grunt vann!', 2.6); }
  } else if (E.st === 'hunt') {
    tx = O.x; tz = O.z; sp = 5.2; turn = 1.8;
    if (safe || !active) { E.st = 'lost'; E.t = 0; if (active) K.msg('Puh! Her finner ikke spekkhoggeren deg.', 2.2); }
    else if (dO < 11) { E.st = 'wind'; E.t = 0; K.tone(140, 70, 0.6, 'sawtooth', 0.1); }
    else if (dO > 60) { E.st = 'patrol'; pickWP(); }
  } else if (E.st === 'wind') {
    tx = O.x; tz = O.z; sp = 1.5; turn = 3;
    if (safe) { E.st = 'lost'; E.t = 0; K.msg('Puh! Akkurat i tide.', 2); }
    else if (E.t > 0.75) { E.st = 'charge'; E.t = 0; E.chd = Math.atan2(O.x - E.x, O.z - E.z); K.splash(hx, 0, hz, 20, 1.2); K.sfx('plask'); }
  } else if (E.st === 'charge') {
    sp = 13; turn = 0.6; tx = E.x + Math.sin(E.chd) * 30; tz = E.z + Math.cos(E.chd) * 30;
    if (dO < 2.4 && !safe && active) orcaHit();
    else if (E.t > 1.6) { E.st = 'cool'; E.t = 0; }
  } else {
    sp = 2.6; tx = E.x + Math.sin(E.hd + 0.7) * 10; tz = E.z + Math.cos(E.hd + 0.7) * 10;
    if (E.t > (E.st === 'cool' ? 3 : 2.5)) { E.st = 'patrol'; pickWP(); }
  }
  // sving mot målet, men aldri inn på grunt vann eller inn i taren
  let want = Math.atan2(tx - E.x, tz - E.z);
  const ax = E.x + Math.sin(E.hd) * 6, az = E.z + Math.cos(E.hd) * 6;
  if (h(ax, az) > -4 || inKelp(ax, az, 0.5)) {
    const hl = h(E.x + Math.sin(E.hd + 0.8) * 6, E.z + Math.cos(E.hd + 0.8) * 6), hr = h(E.x + Math.sin(E.hd - 0.8) * 6, E.z + Math.cos(E.hd - 0.8) * 6);
    want = E.hd + (hl < hr ? 1.2 : -1.2); sp = Math.min(sp, 3); turn = Math.max(turn, 1.6);
    if (E.st === 'charge') { E.st = 'cool'; E.t = 0; }
  }
  E.hd = turnTo(E.hd, want, turn * dt);
  E.sp += (sp - E.sp) * Math.min(1, 2 * dt);
  const nx = E.x + Math.sin(E.hd) * E.sp * dt, nzz = E.z + Math.cos(E.hd) * E.sp * dt;
  if (h(nx, nzz) < -3.2) { E.x = nx; E.z = nzz; } else E.hd += 2 * dt;
  const ty = E.st === 'charge' || E.st === 'wind' ? -1.0 : -1.5;
  E.y += (ty - E.y) * Math.min(1, 3 * dt);
  const o = B.orca; o.g.position.set(E.x, E.y + Math.sin(T * 1.6) * 0.08, E.z); o.g.rotation.y = E.hd; o.g.rotation.z = Math.sin(T * 0.8) * 0.04;
  o.flukes.rotation.x = Math.sin(T * (E.sp > 6 ? 8 : 3)) * 0.35;
  if (E.sp > 4 && K.R() < 0.5) K.emit(E.x + Math.sin(E.hd) * 0.4, 0.05, E.z + Math.cos(E.hd) * 0.4, rr(-1, 1), rr(1, 2.5), rr(-1, 1));
  // skummel musikk når den jakter: dun-dun, fortere jo nærmere
  if (E.st === 'hunt' || E.st === 'wind' || E.st === 'charge') {
    Q.mus -= dt;
    if (Q.mus <= 0) { Q.mus = clamp(dO / 32, 0.28, 0.9); Q.mt = !Q.mt; K.tone(Q.mt ? 98 : 104, Q.mt ? 92 : 98, 0.3, 'sawtooth', 0.09); }
  }
}
function orcaReset() { Object.assign(E, { st: 'patrol', zone: 1, t: 0, sp: 3, y: -1.5, hd: PI }); E.x = cx(430) + 2; E.z = -430; pickWP(); }

// ---------- finalen ----------
function homeTalk() {
  Q.talking = true;
  K.talk('Mor', ['Nuppa! Kosebollen! Dere er hjemme!', 'Vi har lett etter dere i hele fjorden. Å, så glad jeg er!'],
    () => K.talk('Nuppa', ['Mamma! Storebror reddet meg! Vi sklei og svømte, og vi gjemte oss for spekkhoggeren!'],
      () => K.talk('Far', ['For en modig storebror du er, Kosebollen. Nå er hele familien samlet igjen.', 'Kjenner du hvor varm sola er? Nå kommer sommeren til Oterdalen.'], goHome)));
}
function goHome() {
  Q.home = true; Q.finT = 2.6; G.score += 500;
  K.sfx('premie'); K.pop('+500 Hjemme!', 'g', B.mor.g.position);
  for (let i = 0; i < 40; i++) K.emit(O.x + rr(-2, 2), O.y + 1.5, O.z + rr(-2, 2), rr(-3, 3), rr(3, 7), rr(-3, 3));
  K.msg('Nuppa hopper over til mor. Hele familien er samlet!', 3);
}

// ---------- oppdrag og tilstand ----------
lv.scoreMul = f => {
  if (O.mode === 'back' && K.nuppaOn()) { K.tip('dobbel', 'Dobbelt poeng! Nuppa fanger fisk fra magen din når du flyter på ryggen.'); K.pop('Nuppa x2!', 'l'); return 2; }
  return 1;
};
lv.quest = () => {
  const D = -O.z;
  if (Q.home) return 'Hjemme hos mor og far!';
  if (D < 100) return (K.isTouch ? 'Mål: svøm ut i fjorden (spaken ned = dykk)' : 'Mål: svøm ut i fjorden (pil ned = dykk)');
  if (D < 300) return 'Tareskogen: dykk etter fisk' + (Q.shell ? '' : ' · Finn Fjordbunnen');
  if (D < 602) {
    const hunting = E.st === 'hunt' || E.st === 'wind' || E.st === 'charge';
    if (hunting) return 'Spekkhoggeren jakter! Gjem deg i taren eller på grunt vann!';
    if (isSafe() && wetMode() && inKelp(O.x, O.z)) return 'Gjemt i taren. Svøm videre når spekkhoggeren er langt unna.';
    return 'Snik deg forbi spekkhoggeren (trygt i taren og på grunt vann)';
  }
  return 'Svøm hjem til mor og far på stranda!';
};
lv.reset = () => {
  Object.assign(Q, { shell: false, home: false, talking: false, finT: 0, hits: 0, mus: 0, shellNew: false });
  lv.finish = FIN;
  B.shell.pearl.visible = B.shell.gl.visible = !Q.shell;
  B.np.g.visible = false;
  orcaReset();
};
lv.snap = () => ({ shell: Q.shell, home: Q.home, E: { x: E.x, z: E.z, hd: E.hd } });
lv.restore = s => { Q.shell = !!s.shell; B.shell.pearl.visible = B.shell.gl.visible = !Q.shell; if (s.E) Object.assign(E, s.E); if (s.home) { Q.home = true; Q.talking = true; } };
lv.onFinish = () => {
  const fresh = K.unlock('sommer');
  return {
    title: 'Nuppa er hjemme!', next: 'bryggen',
    prize: `<div class="prize"><b>${fresh ? 'Du har vunnet Sommeroteren!' : 'Sommeroteren'}</b>Gyllenbrun pels og en krans av hvitveis, smørblomst og rødkløver. Det spirer små blomster der han går.</div>`
      + (Q.shellNew ? '<div class="prize"><b>Du har vunnet Dykkeren!</b>Svømmebriller og snorkel. Brillene dras ned over øynene når han dykker.</div>' : ''),
    nextText: 'Hele familien er samlet, og sommeren kommer til Oterdalen. Nå skal de på tur til Bergen, der selen Sigurd selger fisk på Torget!'
  };
};

// ---------- per bilde ----------
lv.update = (dt, T) => {
  B.waterN.offset.y -= dt * 0.04; B.waterN.offset.x = Math.sin(T * 0.2) * 0.04;
  B.kelpU.uT.value = T; fallTex.offset.y -= dt * 1.6;
  B.buoy.position.y = Math.sin(T * 1.3) * 0.08; B.buoy.rotation.z = Math.sin(T * 0.9) * 0.08;
  if (B.shell.pearl.visible) B.shell.gl.scale.setScalar(2.2 + Math.sin(T * 3) * 0.3);
  // bobler stiger
  { const b = B.bub, p = b.pos; for (let vi = 0; vi < B.vents.length; vi++) { const v = B.vents[vi]; for (let i = 0; i < b.N; i++) { const k = (vi * b.N + i) * 3; p[k + 1] += b.spd[vi * b.N + i] * dt; p[k] += Math.sin(T * 3 + i) * 0.2 * dt; if (p[k + 1] > -0.05) { p[k + 1] = v.y0; p[k] = v.x + rr(-0.5, 0.5); p[k + 2] = v.z + rr(-0.5, 0.5); } } } b.g.attributes.position.needsUpdate = true; }
  // sildestimer
  B.schools.forEach(s => s.fs.forEach((f, i) => { if (!f.on) return; const a = T * s.w + i * 0.5, R0 = s.R + Math.sin(i * 1.7) * 0.8; f.x = s.x + Math.cos(a) * R0; f.z = s.z + Math.sin(a) * R0; f.m.position.x = f.x; f.m.position.z = f.z; f.m.rotation.y = -a + (s.w > 0 ? 0 : PI); }));
  // måker
  B.gulls.forEach(g => { const a = T * 0.25 + g.ph; g.g.position.set(g.cx + Math.cos(a) * g.R, g.y + Math.sin(T * 0.7 + g.ph) * 1.2, g.cz + Math.sin(a) * g.R); g.g.rotation.y = -a; g.g.rotation.z = -0.25; g.wings.forEach((w, i) => w.rotation.z = (i ? 1 : -1) * Math.sin(T * 5 + g.ph) * 0.35); });
  if (B.fall && dt > 0 && K.R() < 0.4) K.emit(B.fallBase.x + rr(-1.5, 1.5), 0.2, B.fallBase.z + rr(-1.5, 1.5), rr(-1.5, 1.5), rr(1.5, 3.5), rr(-1.5, 1.5));
  // Bestemor heier, mor og far vinker
  B.cheer.forEach(c => { const near = Math.abs(-O.z - c.D) < 40; c.g.visible = Math.abs(-O.z - c.D) < 130; if (!near) return; c.g.rotation.y = lerpAng(c.g.rotation.y, Math.atan2(O.x - c.x, O.z - c.z), Math.min(1, 3 * dt)); c.arms.forEach((a, i) => { a.rotation.x = -2.7 + Math.sin(T * 8 + i * PI) * 0.35; a.rotation.z = (i ? 1 : -1) * 0.3; }); c.g.position.y = c.y + Math.abs(Math.sin(T * 4)) * 0.15; });
  [B.mor, B.far].forEach((p, k) => { const near = -O.z > 590; if (!near) return; p.g.rotation.y = lerpAng(p.g.rotation.y, Math.atan2(O.x - p.g.position.x, O.z - p.g.position.z), Math.min(1, 3 * dt)); p.arms[k].rotation.x = Q.home ? -1.2 : -2.6 + Math.sin(T * 6 + k) * 0.4; p.head.rotation.z = Math.sin(T * 1.5 + k) * 0.08; });
  if (Q.home) { const m = B.mor.g, ry = m.rotation.y, np = B.np; np.g.visible = true; np.g.position.set(m.position.x + Math.cos(ry) * 0.9, m.position.y + Math.abs(Math.sin(T * 4)) * 0.18, m.position.z - Math.sin(ry) * 0.9); np.g.rotation.y = ry; np.arms.forEach((a, i) => a.rotation.x = -2.6 + Math.sin(T * 8 + i) * 0.4); }
  if (dt <= 0 || G.st !== 'play') return;
  orcaTick(dt, T);
  // luft fra boblene
  if (O.mode === 'dive') for (const v of B.vents) if (Math.hypot(O.x - v.x, O.z - v.z) < 1.8) { O.air = Math.min(1, O.air + 0.6 * dt); K.tip('boble', 'Luftbobler! Her fyller han på lufta.'); }
  // skatten på Fjordbunnen
  if (!Q.shell && Math.hypot(O.x - B.shell.x, O.z - B.shell.z, (O.y + 0.4) - B.shell.y) < 1.9) {
    Q.shell = true; B.shell.pearl.visible = B.shell.gl.visible = false; G.score += 300;
    const fresh = K.unlock('dykker'); Q.shellNew = fresh; K.sfx('premie'); K.pop('+300 Perle!', 'g', B.shell);
    K.msg(fresh ? 'Du dykket helt til bunnen og fant perla! Du har vunnet Dykkeren. Ta den på i menyen.' : 'Du fant perla på Fjordbunnen igjen! +300', 4);
  }
  // hjemme
  if (!Q.talking && Math.hypot(O.x - (cx(HOME) - 0.2), O.z + HOME) < 5) homeTalk();
  if (Q.home && Q.finT > 0) { Q.finT -= dt; if (Q.finT <= 0) lv.finish = -O.z - 0.01; }
};
lv.rules = () => {
  const D = -O.z, lat = O.x - cx(D);
  if (D < 6) K.tip('start', K.isTouch ? 'Fjorden! Svøm ut i det salte vannet. I dypt vann kan du dykke: dra spaken ned.' : 'Fjorden! Svøm ut i det salte vannet. I dypt vann kan du dykke: hold pil ned.');
  B.cheer.forEach((c, i) => { if (Math.hypot(O.x - c.x, O.z - c.z) < 16) K.tip('heia' + i, ['Bestemor Bever: Heia, Kosebollen! Dykk ned og se på fiskene!', 'Bestemor Bever: Pass dere for spekkhoggeren! Den tør ikke inn i taren eller på grunt vann.', 'Bestemor Bever: Sundet er smalt. Vent i taren til spekkhoggeren er langt unna!', 'Bestemor Bever: Jeg gikk hele veien langs stranda for å se dette!'][i]); });
  if (D > 95 && D < 130) K.tip('tare', 'Tareskogen! Dykk ned blant taren og fang fisk. Følg med på luftmåleren.');
  if (B.schools.some(s => Math.hypot(O.x - s.x, O.z - s.z) < 12)) K.tip('sild', K.isTouch ? 'En sildestim! Trykk Mage for å flyte på ryggen. Da fanger Nuppa fisk, og du får dobbelt poeng.' : 'En sildestim! Trykk Shift for å flyte på ryggen. Da fanger Nuppa fisk, og du får dobbelt poeng.');
  if (Math.hypot(D - HOLE.D, lat - HOLE.lat) < 14) K.tip('hull', 'Her, ved bøya, er Fjordbunnen: det dypeste stedet i fjorden. Klarer du å dykke helt ned?');
  if (D > 292 && D < 320) K.tip('finne', 'Se, en svart finne der ute! Det er spekkhoggeren. Hold deg i taren eller på grunt vann, og svøm videre når den er langt unna.');
  if (D > 514 && D < 530) K.tip('sund', 'Sundet! Her svømmer spekkhoggeren fram og tilbake. Svøm fra tare til tare.');
  if (D > 598) K.tip('hjem', 'Der borte på stranda! Det er mor og far!');
};
K.levels.fjorden = lv;
}
