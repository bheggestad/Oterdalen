// Oterdalen, del 4: Den store demningen
// Elva fra Bygda renner ut i en stor sjø i høstskogen. Isflaket har slått hull i Bestemor Bevers demning.
// Kosebollen skremmer bort ørnen, tetter lekkasjene med gjørmeballer, ruller den store steinen i hullet
// og får Nuppa med seg. Bestemor bygger en sklie ned demningen, og veien går videre mot fjorden.
{
const K = window.Oter;
const { SM, Lam, S, O, G, clamp, lerpAng } = K;
const PI = Math.PI;
const rg = K.rng(404), r = (a, b) => a + (b - a) * rg();
const tg = K.rng(405); // egen generator for teksturer, så oppsettet ikke endres om teksturene gjør det

// ---------- geometri ----------
const LEN = 500, FINISH = 468;
const LW = -2.2, YC = -1.0, DC0 = 338, DB = 6, DR = 40; // sjønivå, toppen av demningen, demningsbuen
const HOLE = 18, LEAKS = [-22, -10, 4], SLAT = -4, GLAT = -8;  // sideposisjoner langs demningen
const ISL = { D: 200, lat: 12 }, PILE = { D: 330, lat: -35 }, HILL = { D: 316, lat: 44 }, STONE0 = { D: 314, lat: 46.5 };

function cx(D) { return 6 * Math.sin(D * 0.012) * (1 - SM(250, 318, D)) + 5 * Math.sin(Math.max(0, D - 346) * 0.025) * SM(346, 380, D); }
const Dc = lat => DC0 - DB * (1 - Math.min(1, (lat / DR) ** 2));        // demningens midtlinje (buer oppstrøms)
const lvlUp = D => D < 70 ? -0.8 - 0.02 * Math.max(0, D) : LW;
const lvlLow = D => -8.4 - 0.025 * Math.max(0, D - 340);
const Wup = D => 6 + 32 * SM(55, 105, D) - 10 * SM(290, 322, D) + 4 * Math.sin(D * 0.04) * SM(105, 130, D) * (1 - SM(280, 305, D));
const Wlow = D => 7 + 12 * (1 - SM(348, 374, D)) + 34 * SM(462, 498, D);
const Vup = D => Wup(D) + 16 + 6 * SM(290, 330, D);
const Vlow = D => Wlow(D) + 10;
const wall = (a, V) => a > V ? Math.min(26, (a - V) ** 2 * 0.1) + Math.max(0, a - V - 16) * 0.6 : 0;
const nz = (x, z) => 0.25 * Math.sin(x * 0.3 + z * 0.17) * Math.sin(z * 0.11 - x * 0.07);
const wl = (D, lat) => D - Dc(lat) < 1 ? lvlUp(D) : lvlLow(D);

function hUp(D, lat, x, z) {
  const a = Math.abs(lat), w = Wup(D), L = lvlUp(D), deep = 1.4 + 1.2 * SM(60, 110, D);
  const ai = Math.min(a, w), inner = L - 0.7 - deep * (1 - (ai / w) ** 2);
  const outer = L + 0.75 + 0.6 * SM(w + 1, w + 5, a) + nz(x, z) * SM(w + 2, w + 6, a);
  let y = inner + (outer - inner) * SM(w - 1.4, w + 1.2, a);
  // øya med beverhytta
  const di = Math.hypot(D - ISL.D, lat - ISL.lat);
  if (di < 12) y = Math.max(y, LW + 0.5 + 1.1 * (1 - (di / 9) ** 2) - 3 * SM(8.5, 11.5, di));
  // bakken med den store steinen (flat topp) og gjørmehaugen
  y += 6.4 * Math.min(1, 1.25 * Math.exp(-((D - HILL.D) ** 2 / 220 + (lat - HILL.lat) ** 2 / 90)));
  y += 1.1 * Math.min(1, 1.4 * Math.exp(-((D - PILE.D) ** 2 + (lat - PILE.lat) ** 2) / 10)); // flat topp, så ballene blir liggende
  // start: bakken stiger bak oteren
  if (D < 0) y += -D * 0.3 + Math.min(12, Math.max(0, -D - 22) ** 2 * 0.06);
  return y + wall(a, Vup(D));
}
function hLow(D, lat, x, z) {
  const a = Math.abs(lat), w = Wlow(D), L = lvlLow(D);
  const ai = Math.min(a, w), inner = L - 0.6 - 1.5 * (1 - (ai / w) ** 2);
  const outer = L + 0.75 + 0.6 * SM(w + 1, w + 5, a) + nz(x, z) * SM(w + 2, w + 6, a);
  return inner + (outer - inner) * SM(w - 1.4, w + 1.2, a) + wall(a, Vlow(D));
}
// terrenget uten steinrenna
function h0(x, z) {
  const D = -z, lat = x - cx(D), a = Math.abs(lat);
  if (D < 296) return hUp(D, lat, x, z);
  const dd = D - Dc(lat), up = hUp(D, lat, x, z);
  if (dd < -11) return up;
  const lo = hLow(D, lat, x, z);
  const out = dd < 0 ? up : up + (lo - up) * SM(0, 10, dd);
  const span = SM(DR + 5, DR, a);
  if (span <= 0) return out;
  let dam;
  if (dd < -2.5) dam = Math.max(up, -6 + (YC + 0.35 + 6) * SM(-11, -2.5, dd));            // oppstrøms side (slak nok til å gå opp)
  else if (dd <= 2.5) dam = YC + 0.35 * (dd / 2.5) ** 4;                                   // gangveien på toppen, med kanter
  else if (dd < 9) dam = Math.max(lo, YC + 0.35 - (YC + 9.8) * (dd - 2.5) / 6.5);          // bratt nedstrøms side
  else dam = lo;
  if (dd > -3.5 && dd < -1.4) dam += 0.45 * Math.exp(-(((dd + 2.45) / 0.42) ** 2)); // lav gjørmekant mot sjøen, så ballene blir liggende oppe
  const ln = Math.abs(lat - HOLE);
  if (ln < 3.2 && dd > -6 && dd < 3.2) dam = Math.min(dam, YC - 1.4 + 1.6 * (ln / 3.2) ** 2); // hullet
  return out + (dam - out) * span;
}
// steinrenna: fra bakketoppen ned til hullet i demningen
let CH = null;
function chuteInit() {
  if (CH) return;
  CH = [[318, 42], [330.5, 33], [Dc(HOLE), HOLE]].map(([D, lat]) => ({ x: cx(D) + lat, z: -D }));
  CH[0].y = h0(CH[0].x, CH[0].z) - 0.45; CH[1].y = YC + 0.3; CH[2].y = YC - 1.2;
}
function chuteAt(x, z) {
  if (z > -311 || z < -339) return null;
  chuteInit();
  let best = null;
  for (let i = 0; i < 2; i++) {
    const a = CH[i], b = CH[i + 1], ex = b.x - a.x, ez = b.z - a.z, t = clamp(((x - a.x) * ex + (z - a.z) * ez) / (ex * ex + ez * ez), 0, 1);
    const d = Math.hypot(x - (a.x + ex * t), z - (a.z + ez * t));
    if (!best || d < best.d) { const L = Math.hypot(ex, ez); best = { d, y: a.y + (b.y - a.y) * t, i, t, px: a.x + ex * t, pz: a.z + ez * t, ux: ex / L, uz: ez / L }; }
  }
  return best.d < 3.6 ? best : null;
}
function h(x, z) {
  let y = h0(x, z);
  const c = chuteAt(x, z);
  if (c) { const top = c.y + 0.8; y = c.d <= 2.2 ? c.y + 0.8 * (c.d / 2.2) ** 2 : top + (y - top) * SM(2.2, 3.6, c.d); }
  return y;
}
function water(x, z) {
  const D = -z; if (D < -8) return null;
  const lat = x - cx(D), dd = D - Dc(lat);
  if (dd < -0.3) return Math.abs(lat) < Wup(D) + 5 ? lvlUp(D) : null;
  if (dd > 3) return Math.abs(lat) < Wlow(D) + 5 ? lvlLow(D) : null;
  return null;
}
function current(x, z) {
  const D = -z; if (D < 1) return { x: 0, z: 0 };
  const lat = x - cx(D), dd = D - Dc(lat), dx = (cx(D + 1) - cx(D - 1)) / 2;
  if (dd > 2) { const m = 2.3 * SM(340, 354, D) * (1 - 0.6 * SM(455, 490, D)); return { x: dx * m, z: -m }; }
  const m = 1.6 * (1 - SM(50, 80, D));
  let vx = dx * m, vz = -m;
  // sterk strøm mot hullet til steinen er på plass
  if (!Q.stone && B.hole) { const d = Math.hypot(x - B.hole.x, z - B.hole.z); if (d < 16 && d > 0.2) { const f = 3.4 * (1 - d / 16); vx += (B.hole.x - x) / d * f; vz += (B.hole.z - z) / d * f; } }
  return { x: vx, z: vz };
}
function surf(x, z) {
  const c = chuteAt(x, z); if (c && c.d < 2.2) return 'mud';
  const D = -z; if (Math.hypot(D - PILE.D, x - cx(D) - PILE.lat) < 3) return 'mud';
  return null;
}

const lv = {
  id: 'demningen', name: 'Den store demningen',
  story: 'Isflaket med Nuppa traff den store demningen og slo hull i den. Bestemor Bever reddet Nuppa. Hjelp henne å skremme bort ørnen og tette demningen, så får du lillesøster med deg videre.',
  hello: 'Velkommen til Den store demningen! Følg elva ned til sjøen.',
  labels: ['Elveosen', 'Fjorden'], d0: -10, finish: FINISH, zMin: -(LEN - 8), zMax: 24,
  start: { x: cx(-10), z: 10, hd: PI },
  sky: [0xffe2bf, 0x6f9fd0, 70, 320, 0x6a5a38],
  light: { sun: 2.3, hemi: 0.5, env: 0.85, exp: 1.0 },
  h: (x, z) => h(x, z), cx, water, current, surf
};

// ---------- teksturer ----------
function tex(draw, size = 128) { const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'); draw(x, size); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
const tailTex = tex((x, s) => {
  x.fillStyle = '#3a2a1e'; x.fillRect(0, 0, s, s);
  const n = 10, c = s / n;
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const v = 0.85 + tg() * 0.3; x.fillStyle = `rgb(${82 * v | 0},${62 * v | 0},${46 * v | 0})`; x.beginPath(); x.ellipse(i * c + (j % 2) * c / 2, j * c, c * 0.45, c * 0.4, 0, 0, 7); x.fill(); }
});
const fallTex = tex((x, s) => {
  x.fillStyle = 'rgba(205,232,244,0.5)'; x.fillRect(0, 0, s, s);
  for (let i = 0; i < 70; i++) { x.strokeStyle = `rgba(255,255,255,${0.35 + tg() * 0.6})`; x.lineWidth = 1 + tg() * 3; const px = tg() * s, py = tg() * s, l = 20 + tg() * 60; x.beginPath(); x.moveTo(px, py); x.lineTo(px + tg() * 2 - 1, py + l); x.stroke(); }
});
const markTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#f0861f'; x.beginPath(); x.arc(64, 64, 58, 0, 7); x.fill(); x.fillStyle = '#fff'; x.font = '800 92px "Baloo 2", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('!', 64, 70); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();

// ---------- Bestemor Bever: grå i pelsen, gullbriller og strikket sjal ----------
function mkGranny() {
  const fur = K.furMat(0x7c6450, 0xd8c4a8), dark = K.furMat(0x4e3a2a, 0xa08060), belly = K.furMat(0xc4ab8a, 0xeadbc0, { sheen: 0.6 }), mz = K.furMat(0xe8dcc8, 0xf6ecdc, { sheen: 0.5 });
  const tailM = K.Phys({ color: 0xffffff, map: tailTex, bumpMap: tailTex, bumpScale: 1.5, roughness: 0.45, clearcoat: 0.5, clearcoatRoughness: 0.3 });
  const eyeM = K.Phys({ color: 0x050505, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.02 }), wh = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const gold = K.Phys({ color: 0xe8b84a, metalness: 1, roughness: 0.25 });
  const knit = K.Phys({ color: 0x8a4aa8, roughness: 0.95, sheen: 1, sheenColor: 0xd0a0e8, sheenRoughness: 0.6, bumpMap: K.TX.knit, bumpScale: 1.5 });
  const g = new THREE.Group();
  S(fur, 0.6, 0.62, 0.54, 0, 0.62, 0, g);
  S(belly, 0.44, 0.46, 0.2, 0, 0.58, 0.36, g);
  const tail = new THREE.Group(); tail.position.set(0, 0.15, -0.42); g.add(tail); S(tailM, 0.34, 0.07, 0.62, 0, 0, -0.5, tail);
  [-1, 1].forEach(s => S(dark, 0.17, 0.1, 0.26, s * 0.25, 0.08, 0.15, g));
  const arms = [-1, 1].map(s => { const a = new THREE.Group(); a.position.set(s * 0.42, 0.92, 0.2); g.add(a); S(dark, 0.12, 0.24, 0.12, 0, -0.2, 0, a); a.rotation.x = -0.7; return a; });
  const shawl = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.15, 10, 24), knit); shawl.rotation.x = PI / 2; shawl.position.set(0, 1.08, 0.02); g.add(shawl);
  const tri = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.6, 3), knit); tri.position.set(0, 0.84, -0.44); tri.rotation.set(-0.2, 0, PI); tri.scale.z = 0.25; g.add(tri);
  const head = new THREE.Group(); head.position.y = 1.15; g.add(head);
  S(fur, 0.48, 0.42, 0.45, 0, 0.32, 0, head); S(mz, 0.3, 0.2, 0.2, 0, 0.18, 0.34, head);
  [-1, 1].forEach(s => {
    S(fur, 0.1, 0.1, 0.07, s * 0.36, 0.62, -0.02, head);
    const e = new THREE.Group(); e.position.set(s * 0.18, 0.4, 0.36); head.add(e); S(eyeM, 0.08, 0.09, 0.06, 0, 0, 0, e); S(wh, 0.03, 0.03, 0.02, -0.03, 0.03, 0.055, e);
    const gl = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.016, 8, 20), gold); gl.position.set(s * 0.18, 0.4, 0.43); head.add(gl);
    S(mz, 0.12, 0.08, 0.08, s * 0.3, 0.2, 0.28, head); // hvite kinn
  });
  const br = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.13, 6), gold); br.rotation.z = PI / 2; br.position.set(0, 0.42, 0.45); head.add(br);
  S(K.Phys({ color: 0x1a1210, roughness: 0.32, clearcoat: 0.8 }), 0.09, 0.06, 0.06, 0, 0.3, 0.52, head);
  const teeth = K.Phys({ color: 0xf0a030, roughness: 0.25, clearcoat: 1 });
  [-1, 1].forEach(s => { const t = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.13, 0.03), teeth); t.position.set(s * 0.04, 0.06, 0.52); head.add(t); });
  g.scale.setScalar(1.15); g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return { g, head, tail, arms };
}

// ---------- bygging ----------
const B = { balls: [], leaks: [], gapObs: [], holeObs: [], hole: null };
const Q = { q: 0, leaks: 0, stone: false, joined: false, near: false, pw: false, pAir: false, pvy: 0, psp: 0, chk: 0 };
const E = { st: 'off', t: 0, n: 0, ang: 0, next: 3, x: 0, y: 40, z: 0, sx: 0, sy: 0, sz: 0 };
lv._dbg = { B, Q, E }; // for testing
lv.noNuppa = () => !Q.joined;

lv.build = function (grp) {
  B.hole = { x: cx(Dc(HOLE)) + HOLE, z: -Dc(HOLE) };
  chuteInit();
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), sc = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), XAX = new THREE.Vector3(1, 0, 0);
  const between = (p, p2) => { v1.subVectors(p2, p); const L = v1.length(); q.setFromUnitVectors(UP, v1.normalize()); v2.addVectors(p, p2).multiplyScalar(0.5); return m4.compose(v2, q, sc.set(1, L, 1)); };
  const at = (D, lat, up = 0) => { const x = cx(D) + lat, z = -D; return new THREE.Vector3(x, h(x, z) + up, z); };

  // terreng: høstgress med løvflekker, gjørme ved vannet, silt under vann, demningen og renna i jord og leire
  {
    const TL = LEN + 70, g = new THREE.PlaneGeometry(240, TL, 240, Math.round(TL / 1.0));
    g.rotateX(-PI / 2); g.translate(0, 0, 40 - TL / 2);
    const P = g.attributes.position;
    for (let i = 0; i < P.count; i++) P.setY(i, h(P.getX(i), P.getZ(i)));
    g.computeVertexNormals();
    const N = g.attributes.normal, col = new Float32Array(P.count * 3), spl = new Float32Array(P.count * 4);
    const C = { g1: [0.44, 0.54, 0.24], g2: [0.6, 0.58, 0.27], leaf: [0.72, 0.44, 0.17], earth: [0.42, 0.31, 0.21], silt: [0.5, 0.45, 0.34], dam: [0.36, 0.26, 0.17], clay: [0.6, 0.45, 0.3], rock: [0.5, 0.49, 0.47] };
    const mix = (p, p2, t) => p.map((v, k) => v + (p2[k] - v) * t);
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), z = P.getZ(i), y = P.getY(i), D = -z, lat = x - cx(D), a = Math.abs(lat);
      const n = 0.5 + 0.25 * Math.sin(x * 0.9 + z * 0.5) * Math.sin(z * 1.3 - x * 0.3) + 0.25 * Math.sin(x * 0.21 - z * 0.27);
      const n2 = 0.5 + 0.5 * Math.sin(x * 0.13 + 1.1) * Math.sin(z * 0.09 - 0.7);
      let c = mix(mix(C.g1, C.g2, n), C.leaf, 0.65 * SM(0.6, 0.9, n2)), s = [1, 0, 0, 0];
      const w = wl(D, lat);
      const e = SM(w + 0.7, w + 0.15, y); c = mix(c, C.earth, e); s = [1 - e, e, 0, 0];
      const t = SM(w + 0.05, w - 0.35, y); if (t > 0) { c = mix(c, C.silt, t); s = s.map(v => v * (1 - t)); s[2] = t; }
      let st = SM(0.78, 0.58, N.getY(i));
      const dd = D - Dc(lat);
      if (D > 296 && a < DR + 3 && dd > -6 && dd < 9.5 && y > w - 1.5) { c = mix(C.dam, C.earth, 0.3 * n); s = [0, 1, 0, 0]; st = 0; }
      const ch = chuteAt(x, z); if (ch && ch.d < 2.6) { c = mix(c, C.clay, SM(2.6, 1.8, ch.d)); s = [0, 1, 0, 0]; st = 0; }
      if (Math.hypot(D - PILE.D, lat - PILE.lat) < 3.5) { c = C.dam.slice(); s = [0, 1, 0, 0]; }
      c = mix(c, C.rock, st); s = s.map(v => v * (1 - st)); s[3] += st;
      col.set(c.map(K.lin), i * 3); spl.set(s, i * 4);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('splat', new THREE.BufferAttribute(spl, 4));
    const m = new THREE.Mesh(g, K.terrainM({ detail: 0.8, bump: 2.5 })); m.receiveShadow = true; grp.add(m);
  }

  // vann: elva, sjøen (kanten følger demningsbuen) og elva nedenfor
  const wN = K.rep(K.TX.waterN, 1.4, 1.4); B.waterN = wN;
  const wMat = K.Phys({ color: 0x2b7d8e, roughness: 0.07, specularIntensity: 0.7, envMapIntensity: 0.75, ior: 1.33, clearcoat: 0.4, clearcoatRoughness: 0.12, normalMap: wN, normalScale: new THREE.Vector2(0.4, 0.4), transparent: true, opacity: 0.84, side: THREE.DoubleSide });
  K.grid(Math.round(325 / 1.5), 16, (u, v) => { const D = -8 + 325 * v; return [cx(D) + (u - 0.5) * 2 * (Wup(D) + 5), -D]; }, null, (x, z) => lvlUp(-z), wMat, grp, [6, 316 / 7]);
  K.grid(24, 30, (u, v) => { const lat = (u - 0.5) * 2 * 34, D = 317 + (Dc(lat) - 0.3 - 317) * v; return [cx(D) + lat, -D]; }, null, () => LW, wMat, grp, [6, 3]);
  K.grid(Math.round((LEN + 10 - 336) / 1.5), 12, (u, v) => { const D = 336 + (LEN + 10 - 336) * v; return [cx(D) + (u - 0.5) * 2 * (Wlow(D) + 5), -D]; }, null, (x, z) => lvlLow(-z), wMat, grp, [4, (LEN - 326) / 7]);

  // demningen: pinner og stokker av bark
  const barkM = Lam(0x7a5233, { map: K.rep(K.TX.bark, 1, 2), bumpMap: K.rep(K.TX.barkBump, 1, 2), bumpScale: 1.5, roughness: 0.95 });
  const stickG = new THREE.CylinderGeometry(0.07, 0.09, 1, 6);
  {
    const list = [];
    for (let i = 0; i < 1400 && list.length < 760; i++) {
      const lat = r(-DR - 2, DR + 2), dd = r(-7, 9), D = Dc(lat) + dd;
      if (Math.abs(lat - HOLE) < 3.6 && dd < 3.5) continue;
      if (Math.abs(dd) < 2.3 && rg() < 0.75) continue;            // færre pinner på gangveien
      if (Math.abs(lat - SLAT) < 2.5 && dd > 0) continue;          // plass til sklia
      const x = cx(D) + lat, z = -D; if (chuteAt(x, z)) continue;
      if (h(x, z) < wl(D, lat) - 1.2) continue;
      const ang = r(0, PI), len = r(1.2, 3.2), dx = Math.cos(ang) * len / 2, dz = Math.sin(ang) * len / 2;
      list.push([x - dx, z - dz, x + dx, z + dz]);
    }
    const st = K.inst(stickG, barkM, list.length, grp);
    list.forEach(([x1, z1, x2, z2], i) => st.setMatrixAt(i, between(new THREE.Vector3(x1, h(x1, z1) + 0.1, z1), new THREE.Vector3(x2, h(x2, z2) + 0.1, z2))));
    const logs = [];
    [3.6, 5.6, 7.6].forEach((dd, row) => { for (let lat = -DR + 1 + row; lat < DR - 2; lat += 4.6) { if (Math.abs(lat + 2.2 - HOLE) < 5 || (lat < SLAT + 2.5 && lat + 4.4 > SLAT - 2.5)) continue; logs.push([at(Dc(lat) + dd, lat, 0.25), at(Dc(lat + 4.4) + dd, lat + 4.4, 0.25)]); } });
    const lg = K.inst(new THREE.CylinderGeometry(0.28, 0.32, 1, 10), barkM, logs.length, grp); logs.forEach(([p, p2], i) => lg.setMatrixAt(i, between(p, p2)));
    // gjørmeklumper langs kanten mot sjøen
    const mud = [];
    for (let lat = -DR + 1; lat < DR; lat += 1.8) { if (Math.abs(lat - HOLE) < 4) continue; const D = Dc(lat) - 2.6, x = cx(D) + lat, z = -D; if (chuteAt(x, z)) continue; mud.push({ x, z, y: h(x, z) + 0.05, r: r(0.45, 0.75), flat: 0.5 }); }
    K.blobs(mud, grp, 0x4a3220);
    // gjerde av spisse pinner langs nedsiden (åpning der sklia kommer)
    const stakes = [];
    for (let lat = -DR + 0.5; lat < DR; lat += 0.9) { if (Math.abs(lat - HOLE) < 3.4 || Math.abs(lat - SLAT) < 2.6) continue; const D = Dc(lat) + 2.45, x = cx(D) + lat, z = -D; if (chuteAt(x, z)) continue; stakes.push([x, h(x, z), z]); }
    const sk = K.inst(new THREE.CylinderGeometry(0.05, 0.09, 1.3, 6), barkM, stakes.length, grp);
    stakes.forEach(([x, y, z], i) => { q.setFromEuler(new THREE.Euler(r(-0.12, 0.12), 0, r(-0.12, 0.12))); sk.setMatrixAt(i, m4.compose(v2.set(x, y + 0.55, z), q, sc.set(1, r(0.8, 1.15), 1))); });
    for (let lat = -DR + 0.5; lat < DR; lat += 1.1) {
      if (Math.abs(lat - HOLE) < 3.2) continue;
      const D = Dc(lat) + 2.5, o = { x: cx(D) + lat, z: -D, r: 0.55, top: YC + 2.2, kind: 'demning' };
      lv.obs.push(o); if (Math.abs(lat - SLAT) < 2.6) B.gapObs.push(o);
    }
    // hullet: stenges for oteren (ikke for steinen)
    [-2.4, -0.8, 0.8, 2.4].forEach(o => [-1.6, 0.6, 2.6].forEach(d0 => { const lat = HOLE + o, D = Dc(lat) + d0, ob = { x: cx(D) + lat, z: -D, r: 0.85, top: YC + 2.5, kind: 'demning', noBall: true }; lv.obs.push(ob); B.holeObs.push(ob); }));
  }
  // fossen gjennom hullet
  {
    const fy = dd => dd < 0.6 ? LW + 0.05 : Math.max(lvlLow(341) + 0.1, LW + 0.05 - (dd - 0.6) ** 2 * 0.45);
    B.fall = K.grid(6, 30, (u, v) => { const lat = HOLE - 2.3 + 4.6 * u, dd = -1.5 + 10 * v, D = Dc(lat) + dd; return [cx(D) + lat, -D]; }, null, (x, z) => { const D = -z; return fy(D - Dc(x - cx(D))); }, new THREE.MeshStandardMaterial({ map: fallTex, transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 0.15 }), grp, [1, 3]);
    B.fallBase = at(Dc(HOLE) + 7.5, HOLE); B.fallBase.y = lvlLow(341);
  }
  // lekkasjer: vannsprut opp av toppen
  {
    const spurtM = new THREE.MeshStandardMaterial({ color: 0xbfe6ff, emissive: 0x3a6a8a, transparent: true, opacity: 0.8, roughness: 0.1, depthWrite: false });
    const spurtG = new THREE.CylinderGeometry(0.08, 0.3, 1, 12, 1, true); spurtG.translate(0, 0.5, 0);
    const patchM = K.Phys({ color: 0x6b4528, map: K.TX.earth, bumpMap: K.TX.earth, bumpScale: 2, roughness: 0.4, clearcoat: 0.6 });
    LEAKS.forEach(lat => {
      const D = Dc(lat), x = cx(D) + lat, z = -D, y = h(x, z);
      const sp = new THREE.Mesh(spurtG, spurtM); sp.position.set(x, y, z); grp.add(sp);
      const pt = new THREE.Mesh(K.SG, patchM); pt.scale.set(0.8, 0.22, 0.8); pt.position.set(x, y + 0.02, z); pt.visible = false; pt.castShadow = true; grp.add(pt);
      B.leaks.push({ lat, x, y, z, on: true, sp, pt });
    });
  }
  // gjørmeballer og den store steinen
  {
    const mudM = K.Phys({ color: 0x7a5030, map: K.TX.earth, bumpMap: K.TX.earth, bumpScale: 2.2, roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.2 });
    const ballG = new THREE.IcosahedronGeometry(1, 3);
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1 + 0.4, D = PILE.D + Math.cos(a) * 1.3, lat = PILE.lat + Math.sin(a) * 1.3, x = cx(D) + lat, z = -D;
      const g = new THREE.Mesh(ballG, mudM); g.scale.setScalar(0.6); g.castShadow = true; grp.add(g);
      B.balls.push({ g, R: 0.6, heavy: false, hx: x, hz: z, x, z, y: h(x, z) + 0.6, vx: 0, vz: 0, vy: 0, st: 'idle', t: 0, still: 0 });
    }
    const sg = new THREE.IcosahedronGeometry(1, 3), p = sg.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 1 + 0.08 * Math.sin(v.x * 3.1 + v.y * 2.3) * Math.sin(v.z * 2.7); p.setXYZ(i, v.x * k, v.y * k * 0.94, v.z * k); }
    sg.computeVertexNormals();
    const g = new THREE.Mesh(sg, Lam(0x9a968e, { map: K.TX.rock, bumpMap: K.TX.rockBump, bumpScale: 3, roughness: 0.9 })); g.scale.setScalar(1.15); g.castShadow = g.receiveShadow = true; grp.add(g);
    const x = cx(STONE0.D) + STONE0.lat, z = -STONE0.D;
    B.stone = { g, R: 1.15, heavy: true, hx: x, hz: z, x, z, y: h(x, z) + 1.15, vx: 0, vz: 0, vy: 0, st: 'idle', t: 0, still: 0 };
    B.balls.push(B.stone);
    // stokker langs kantene av renna
    const segs = [];
    for (let i = 0; i < 2; i++) {
      const a = CH[i], b = CH[i + 1], L = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(L / 2.6), nx = -(b.z - a.z) / L, nzz = (b.x - a.x) / L;
      for (let k = 0; k < n; k++) [-1, 1].forEach(s => { const pt = t => { const x = a.x + (b.x - a.x) * t + nx * s * 2.4, z = a.z + (b.z - a.z) * t + nzz * s * 2.4; return new THREE.Vector3(x, h(x, z) + 0.2, z); }; segs.push([pt(k / n), pt((k + 1) / n)]); });
    }
    const rl = K.inst(new THREE.CylinderGeometry(0.16, 0.18, 1, 8), barkM, segs.length, grp); segs.forEach(([p1, p2], i) => rl.setMatrixAt(i, between(p1, p2)));
  }

  // øya: beverhytta (kan klatres), stupebrett, Bestemor og Nuppa
  const isl = { x: cx(ISL.D) + ISL.lat, z: -ISL.D }; isl.y = h(isl.x, isl.z); B.isl = isl;
  {
    const lod = new THREE.Mesh(new THREE.SphereGeometry(4.8, 28, 14, 0, PI * 2, 0, PI / 2), Lam(0x6b4426, { map: K.rep(K.TX.bark, 8, 3), bumpMap: K.rep(K.TX.barkBump, 8, 3), bumpScale: 3, roughness: 0.95 }));
    lod.scale.y = 0.75; lod.position.set(isl.x, isl.y - 0.1, isl.z); lod.castShadow = lod.receiveShadow = true; grp.add(lod);
    const n = 90, st = K.inst(stickG, barkM, n, grp);
    for (let i = 0; i < n; i++) { const a = r(0, PI * 2), el = r(0.1, 1.35), R0 = 4.75; q.setFromEuler(new THREE.Euler(r(0, PI), r(0, PI), r(0, PI))); st.setMatrixAt(i, m4.compose(v2.set(isl.x + Math.cos(a) * Math.cos(el) * R0, isl.y - 0.1 + Math.sin(el) * R0 * 0.75, isl.z + Math.sin(a) * Math.cos(el) * R0), q, sc.set(1, r(1.4, 2.6), 1))); }
    [[4.6, 0.9, 4.4], [3.4, 2.0, 3.2], [2.1, 2.95, 1.9], [1.0, 3.55, 0.8]].forEach(([pr, top, or]) => { lv.plats.push({ x: isl.x, z: isl.z, r: pr, top: isl.y + top }); lv.obs.push({ x: isl.x, z: isl.z, r: or, top: isl.y + top, kind: 'hytte' }); });
    K.fish(lv, isl.x, isl.z, isl.y + 4.5, 'gull', grp);
    // stupebrett
    const rx = cx(202) + 4.2, rz = -202, ry = h(rx, rz);
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.4, 1), Lam(0x8d8a84, { map: K.TX.rock, bumpMap: K.TX.rockBump, bumpScale: 2.5, flatShading: true, roughness: 0.9 }));
    rock.scale.set(1.2, 0.9, 1.1); rock.position.set(rx, ry + 0.2, rz); rock.castShadow = rock.receiveShadow = true; grp.add(rock);
    const rtop = ry + 1.25; lv.plats.push({ x: rx, z: rz, r: 1.4, top: rtop }); lv.obs.push({ x: rx, z: rz, r: 1.2, top: rtop, kind: 'stein' });
    const ptop = rtop + 1.05, pl = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.18, 1.1), K.woodM); pl.position.set(rx - 2.6, ptop - 0.09, rz); pl.castShadow = true; grp.add(pl);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, ptop - LW + 1.5, 8), K.woodM); post.position.set(rx - 0.4, (ptop + LW - 1.5) / 2, rz); grp.add(post);
    for (let k = 0; k <= 5; k++) lv.plats.push({ x: rx - 0.2 - k * 1.05, z: rz, r: 0.62, top: ptop });
    K.fish(lv, rx - 5.4, rz, ptop + 1.6, 'gull', grp);
    B.board = { x: rx - 5.6, z: rz, y: ptop };
    // Bestemor og Nuppa på nordsiden av øya
    const gx = cx(193) + 12, gz = -193, gr = mkGranny();
    gr.g.position.set(gx, h(gx, gz), gz); grp.add(gr.g);
    B.gr = Object.assign(gr, { hx: gx, hz: gz, st: 'island', t: 0 });
    lv.obs.push({ x: gx, z: gz, r: 0.9, top: h(gx, gz) + 2.4, kind: 'bever', on: true }); B.grObs = lv.obs[lv.obs.length - 1];
    const np = K.mkNuppa(); np.g.scale.setScalar(0.42); grp.add(np.g); B.np = np;
    const mk = new THREE.Sprite(new THREE.SpriteMaterial({ map: markTex, depthWrite: false })); mk.scale.set(0.9, 0.9, 1); grp.add(mk); B.mark = mk;
  }
  // nøkkeroser i klynger (man kan stå på dem) med noen hvite blomster
  {
    const padG = new THREE.CircleGeometry(1, 22, 0.3, PI * 2 - 0.6); padG.rotateX(-PI / 2);
    const pads = [];
    for (let c = 0; c < 40 && pads.length < 60; c++) {
      const D0 = r(110, 300), w0 = Wup(D0), lat0 = r(-(w0 - 6), w0 - 6);
      for (let k = 0; k < 7; k++) {
        const D = D0 + r(-4, 4), lat = lat0 + r(-4, 4), x = cx(D) + lat, z = -D;
        if (Math.hypot(x - isl.x, z - isl.z) < 13 || h(x, z) > LW - 0.5 || Math.hypot(x - B.hole.x, z - B.hole.z) < 20) continue;
        if (pads.some(p => (p.x - x) ** 2 + (p.z - z) ** 2 < 5)) continue;
        pads.push({ x, z, s: r(0.8, 1.35), a: r(0, PI * 2) });
      }
    }
    const pm = K.inst(padG, Lam(0x4f8a3a, { roughness: 0.45, side: THREE.DoubleSide, bumpMap: K.TX.needle, bumpScale: 0.4 }), pads.length, grp); pm.castShadow = false;
    pads.forEach((p, i) => { q.setFromAxisAngle(UP, p.a); pm.setMatrixAt(i, m4.compose(v2.set(p.x, LW + 0.04, p.z), q, sc.set(p.s, 1, p.s))); lv.plats.push({ x: p.x, z: p.z, r: p.s * 0.85, top: LW + 0.08 }); });
    const fl = pads.filter((_, i) => i % 4 === 0);
    const fm = K.inst(new THREE.ConeGeometry(0.2, 0.22, 7, 1, true), Lam(0xfff6f8, { side: THREE.DoubleSide, roughness: 0.6 }), fl.length, grp), fc = K.inst(new THREE.SphereGeometry(0.07, 8, 6), Lam(0xffd23a, { roughness: 0.6 }), fl.length, grp);
    fl.forEach((p, i) => { const fx = p.x + Math.cos(p.a) * 0.35 * p.s, fz = p.z + Math.sin(p.a) * 0.35 * p.s; fm.setMatrixAt(i, m4.compose(v2.set(fx, LW + 0.2, fz), q.setFromAxisAngle(XAX, PI), sc.set(1, 1, 1))); fc.setMatrixAt(i, m4.compose(v2.set(fx, LW + 0.17, fz), q.identity(), sc.set(1, 1, 1))); });
    B.pads = pads;
  }
  // høstskog: gran, gule og oransje bjørker, busker og siv
  {
    const pines = [], birchY = [], birchO = [], bushes = [], reeds = [];
    const free = (D, lat, x, z) => !(Math.hypot(D - ISL.D, lat - ISL.lat) < 12 || Math.hypot(D - PILE.D, lat - PILE.lat) < 6 || Math.hypot(D - HILL.D, lat - HILL.lat) < 9 || Math.hypot(D - STONE0.D, lat - STONE0.lat) < 5 || chuteAt(x, z) || (D > 300 && D < 352 && Math.abs(lat) < DR + 4) || (D < 6 && Math.abs(lat) < 9) || (Math.abs(D - FINISH) < 6 && Math.abs(lat) < Wlow(D) + 6));
    for (let D = -30; D < LEN + 20; D += 2.4) for (const s of [-1, 1]) {
      if (rg() > 0.6) continue;
      const low = D > 336, w = low ? Wlow(D) : Wup(D), V = low ? Vlow(D) : Vup(D), a = r(w + 4, V + 14), lat = s * a, x = cx(D) + lat, z = -D;
      if (!free(D, lat, x, z)) continue;
      const y = h(x, z); if (y < wl(D, lat) + 0.3) continue;
      const t = { x, z, y, s: r(1.2, 2.1) }, k = rg();
      (k < 0.35 ? pines : k < 0.7 ? birchY : birchO).push(t);
      if (a < V + 2) lv.obs.push({ x, z, r: 0.45, top: y + 6 * t.s, kind: 'tre' });
    }
    for (let D = -10; D < LEN; D += r(5, 11)) for (const s of [-1, 1]) { if (rg() < 0.4) continue; const low = D > 336, w = low ? Wlow(D) : Wup(D), lat = s * r(w + 2.5, w + 12), x = cx(D) + lat, z = -D; if (!free(D, lat, x, z)) continue; bushes.push({ x, z, y: h(x, z) + 0.35, r: r(0.6, 1.1) }); }
    const reedAt = (D, lat, n = 16) => { const x0 = cx(D) + lat, z0 = -D; for (let i = 0; i < n; i++) { const a = r(0, 6.28), d = Math.sqrt(rg()) * 1.4, x = x0 + Math.cos(a) * d, z = z0 + Math.sin(a) * d; reeds.push({ x, z, y: Math.max(h(x, z), water(x, z) ?? -1e9) - 0.2, s: r(1.3, 2.1), cat: rg() < 0.3 }); } };
    for (let D = 14; D < 318; D += r(9, 16)) { const s = rg() < 0.5 ? -1 : 1, lat = s * (Wup(D) + r(-0.5, 0.8)), x = cx(D) + lat; if (Math.hypot(D - ISL.D, lat - ISL.lat) < 12) continue; reedAt(D, lat); }
    [[192, 3.4], [207, 19.5], [198, 20]].forEach(([D, lat]) => reedAt(D, lat, 12));
    for (let D = 356; D < 460; D += r(12, 20)) reedAt(D, (rg() < 0.5 ? -1 : 1) * (Wlow(D) + r(-0.3, 0.8)));
    K.pines(pines, grp, 0x3d7a5f);
    K.birches(birchY, grp, 0xe3a83a);
    K.birches(birchO, grp, 0xd9702a);
    K.blobs(bushes.filter((_, i) => i % 2), grp, 0xa0522d);
    K.blobs(bushes.filter((_, i) => !(i % 2)), grp, 0x7a7a2f);
    const m = new THREE.Matrix4(), qq = new THREE.Quaternion(), e = new THREE.Euler();
    const rs = K.inst(new THREE.CylinderGeometry(0.03, 0.04, 1, 4), Lam(0x9a9a4a), reeds.length, grp), cats = reeds.filter(x => x.cat), ct = K.inst(new THREE.CylinderGeometry(0.07, 0.07, 0.32, 6), Lam(0x5a3a22), cats.length, grp);
    let ci = 0;
    reeds.forEach((rd, i) => { e.set(r(-0.12, 0.12), 0, r(-0.12, 0.12)); qq.setFromEuler(e); m.compose(v2.set(rd.x, rd.y + rd.s / 2, rd.z), qq, sc.set(1, rd.s, 1)); rs.setMatrixAt(i, m); if (rd.cat) { m.compose(v2.set(rd.x, rd.y + rd.s * 0.86, rd.z), qq, sc.set(1, 1, 1)); ct.setMatrixAt(ci++, m); } });
    // tett kratt nedenfor endene av demningen, så man ikke går rundt
    const kratt = [];
    for (const s of [-1, 1]) for (let a = DR - 2; a < 64; a += 1.3) {
      const lat = s * a, D = Dc(Math.min(a, DR) * s) + 4 + Math.max(0, a - DR) * 0.15, x = cx(D) + lat, z = -D, y = h(x, z);
      lv.obs.push({ x, z, r: 0.85, top: y + 4, kind: "kratt" });
      if (Math.hypot(h(x + 1, z) - h(x - 1, z), h(x, z + 1) - h(x, z - 1)) / 2 > 0.8) continue; // ikke kratt oppover fjellveggen (den er for bratt å gå opp uansett)
      for (let k = 0; k < 2; k++) { const kx = x + r(-0.5, 0.5), kz = z + r(-0.8, 0.8) + k * 1.1; kratt.push({ x: kx, y: h(kx, kz) + 0.5, z: kz, r: r(0.9, 1.4) }); }
    }
    K.blobs(kratt, grp, 0x6a5a2a);
    // steiner i elva nedenfor
    const rocks = [];
    [[372, -3], [388, 4], [404, -2], [420, 3], [436, -4], [448, 1]].forEach(([D, lat]) => { const x = cx(D) + lat, z = -D, rad = r(0.9, 1.2), top = lvlLow(D) + 0.5; rocks.push({ x, z, y: top - rad * 0.55, r: rad, flat: 0.55, sink: 0 }); lv.plats.push({ x, z, r: rad * 0.95, top }); lv.obs.push({ x, z, r: rad * 0.9, top, bot: lvlLow(D) - 3, kind: 'stein' }); });
    K.rocks(rocks, grp);
  }
  // skilt og målport
  const signs = () => {
    const put = (s, D, lat, ry = 0) => { const x = cx(D) + lat, z = -D; s.position.set(x, h(x, z), z); s.rotation.y = ry; grp.add(s); };
    put(K.sign(['Den store demningen'], 3.4), 2, 9);
    put(K.sign(['Gjørmehaugen', 'Dytt ballene i lekkasjene'], 3.2), PILE.D - 5, PILE.lat - 3, 0.5);
    put(K.sign(['Steinrenna', 'Dytt steinen ned!'], 3.2), STONE0.D - 5, STONE0.lat + 1.5, -0.4);
  };
  (document.fonts ? Promise.race([document.fonts.ready, new Promise(res => setTimeout(res, 1500))]) : Promise.resolve()).then(signs);
  {
    const D = FINISH, a1 = Wlow(D) + 2.5, y = lvlLow(D) + 0.75;
    [-1, 1].forEach(s => { const x = cx(D) + s * a1, p = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 6, 10), K.woodM); p.position.set(x, h(x, -D) + 3, -D); p.castShadow = true; grp.add(p); });
    const ban = new THREE.Mesh(new THREE.PlaneGeometry(2 * a1 + 0.6, 1.4), Lam(0xffffff, { map: K.textTex(['Mot Fjorden'], 1024, 170, '#2f6fa0', '#fff6e8', 110), side: THREE.DoubleSide, roughness: 0.7 }));
    ban.position.set(cx(D), y + 5.2, -D); grp.add(ban);
  }
  // fisk: elva inn, stimer i sjøen, hoppende laks, elva ned og gullfisk bak fossen
  for (let D = 6; D < 62; D += 12) { const xp0 = 2.5 * Math.sin(D * 0.2); for (let k = 0; k < 4; k++) { const d = D + k * 2.4; K.fish(lv, cx(d) + xp0 + (k - 1.5) * 0.4, -d, lvlUp(d) + 0.2, 'fisk', grp); } }
  for (let i = 0, n = 0; i < 300 && n < 16; i++) {
    const D = r(95, 305), w = Wup(D), lat = r(-(w - 4), w - 4), x = cx(D) + lat, z = -D;
    if (Math.hypot(x - isl.x, z - isl.z) < 12 || h(x, z) > LW - 0.8 || Math.hypot(x - B.hole.x, z - B.hole.z) < 18) continue;
    n++; for (let k = 0; k < 4; k++) { const a = k * PI / 2 + r(0, 0.5); K.fish(lv, x + Math.cos(a) * 1.6, z + Math.sin(a) * 1.6, LW + 0.2, 'fisk', grp); }
  }
  B.pads.filter((_, i) => i % 7 === 3).forEach(p => K.fish(lv, p.x, p.z, LW + 0.9, 'fisk', grp));
  for (let i = 0; i < 5; i++) { const D = 120 + i * 38, lat = (i % 2 ? 1 : -1) * r(8, 20); K.fish(lv, cx(D) + lat, -D, LW, 'laks', grp, { jump: 3.2 + i * 0.3, dir: r(0, PI) }); }
  for (let D = 352; D < 462; D += 13) { const xp0 = 3 * Math.sin(D * 0.09); for (let k = 0; k < 4; k++) { const d = D + k * 2.4; K.fish(lv, cx(d) + xp0 + (k - 1.5) * 0.5, -d, lvlLow(d) + 0.2, 'fisk', grp); } }
  [384, 432].forEach(D => K.fish(lv, cx(D) + 2, -D, lvlLow(D), 'laks', grp, { jump: 3.6, dir: PI / 2 }));
  K.fish(lv, B.hole.x, -(Dc(HOLE) + 8.6), lvlLow(342) + 0.3, 'gull', grp);

  // ørnen (skjult til den kommer)
  {
    const feather = (c, sh) => K.Phys({ color: c, roughness: 0.7, sheen: 0.6, sheenColor: sh, sheenRoughness: 0.5, bumpMap: K.TX.fur, bumpScale: 0.6 });
    const g = new THREE.Group(), br = feather(0x4a2f1c, 0x9a7050), wh = feather(0xf6f2ea, 0xffffff), ye = K.Phys({ color: 0xf2b01e, roughness: 0.35, clearcoat: 0.5 });
    S(br, 0.45, 0.38, 1.05, 0, 0, 0, g); S(wh, 0.36, 0.34, 0.38, 0, 0.15, 0.95, g);
    const bk = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.36, 8), ye); bk.rotation.x = PI / 2; bk.position.set(0, 0.08, 1.38); g.add(bk);
    [-1, 1].forEach(s => S(K.eyeM, 0.05, 0.05, 0.05, s * 0.17, 0.25, 1.18, g));
    const wings = [-1, 1].map(s => { const w = new THREE.Group(); w.position.set(s * 0.35, 0.1, 0); g.add(w); const a = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.08, 1.0), br); a.position.x = s * 1.3; w.add(a); const b = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.07, 0.7), br); b.position.set(s * 2.9, 0, -0.15); w.add(b); return w; });
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.06, 0.6), wh); tl.position.z = -1.25; g.add(tl);
    g.scale.setScalar(1.3); g.visible = false; g.traverse(o => { if (o.isMesh) o.castShadow = true; }); grp.add(g);
    B.eagle = { g, wings };
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
    x.fillStyle = 'rgba(10,20,30,.55)'; x.beginPath();
    x.moveTo(128, 60); x.quadraticCurveTo(150, 100, 250, 110); x.quadraticCurveTo(170, 140, 140, 150); x.lineTo(150, 205); x.lineTo(106, 205); x.lineTo(116, 150);
    x.quadraticCurveTo(86, 140, 6, 110); x.quadraticCurveTo(106, 100, 128, 60); x.fill();
    const shG = new THREE.PlaneGeometry(2, 2); shG.rotateX(-PI / 2);
    const shT = new THREE.CanvasTexture(c); shT.colorSpace = THREE.SRGBColorSpace;
    B.eShadow = new THREE.Mesh(shG, new THREE.MeshBasicMaterial({ map: shT, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    B.eShadow.visible = false; grp.add(B.eShadow);
  }
  // sklia ned demningen (vises når Bestemor har bygd den)
  {
    const pts = [[332.6, YC + 0.4], [335, -0.85], [337.5, -4.3], [340.5, -7.8], [344.5, lvlLow(344.5) + 0.05]].map(([D, y]) => [cx(D) + SLAT, y, -D]);
    B.ridePts = pts;
    const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], p[2])));
    const sm = Lam(0xc08a52, { map: K.rep(K.TX.wood, 2, 8), bumpMap: K.rep(K.TX.woodBump, 2, 8), bumpScale: 0.8, roughness: 0.55, side: THREE.DoubleSide });
    B.slide = K.grid(40, 6, (u, v) => { const p = curve.getPointAt(v); return [p.x + (u - 0.5) * 2.2, p.z]; }, null, (x, z) => { let best = 0, bd = 1e9; for (let i = 0; i <= 40; i++) { const p = curve.getPointAt(i / 40), d = Math.abs(p.z - z); if (d < bd) { bd = d; best = p.y; } } return best - 0.3 + 0.3 * ((x - cx(-z) - SLAT) / 1.1) ** 2; }, sm, grp, [1, 6]);
    B.slide.visible = false; B.slide.castShadow = true;
  }
};

// ---------- ballfysikk: gjørmeballer og steinen ----------
const _ax = new THREE.Vector3(), _q = new THREE.Quaternion();
function respawn(b) {
  b.x = b.hx; b.z = b.hz; b.vx = b.vz = 0; b.vy = 0; b.y = lv.h(b.x, b.z) + b.R + (b.heavy ? 0.5 : 4); b.st = 'drop'; b.t = 0; b.still = 0;
  b.g.visible = true; b.g.scale.setScalar(b.R); b.g.position.set(b.x, b.y, b.z);
}
function ballTick(b, dt) {
  const H = lv.h;
  if (b.st === 'sink') { b.t += dt; b.y -= dt * 0.9; b.g.position.y = b.y; b.g.scale.setScalar(b.R * Math.max(0.05, 1 - b.t)); if (b.t > 1.1) respawn(b); return; }
  if (b.st === 'drop') { b.vy -= 22 * dt; b.y += b.vy * dt; const gy = H(b.x, b.z) + b.R; if (b.y <= gy) { b.y = gy; b.vy = 0; b.st = 'idle'; } b.g.position.set(b.x, b.y, b.z); return; }
  if (b.st !== 'idle') return;
  const e = 0.35, gx = (H(b.x + e, b.z) - H(b.x - e, b.z)) / (2 * e), gz = (H(b.x, b.z + e) - H(b.x, b.z - e)) / (2 * e);
  const gs = Math.hypot(gx, gz);
  if (gs < 0.12 && Math.hypot(b.vx, b.vz) < 0.4) { b.vx = b.vz = 0; } // hvilefriksjon: blir liggende på nesten flat mark
  else { b.vx -= 9 * gx * dt; b.vz -= 9 * gz * dt; }
  const k = Math.exp(-(b.heavy ? 0.35 : 0.9) * dt); b.vx *= k; b.vz *= k;
  // oteren dytter
  const dx = b.x - O.x, dz = b.z - O.z, d = Math.hypot(dx, dz), m = b.R + 0.45;
  if (d < m && d > 1e-4 && O.y < b.y + b.R * 0.6 && !O.ride) {
    const nx = dx / d, nzz = dz / d, ov = m - d, sh = b.heavy ? 0.3 : 0.85;
    b.x += nx * ov * sh; b.z += nzz * ov * sh; O.x -= nx * ov * (1 - sh); O.z -= nzz * ov * (1 - sh);
    const vn = (O.vx - b.vx) * nx + (O.vz - b.vz) * nzz;
    if (vn > 0 && (!b.heavy || Math.hypot(b.vx, b.vz) < 2.4)) { const kk = b.heavy ? 0.45 : 1.25; b.vx += nx * vn * kk; b.vz += nzz * vn * kk; }
  }
  // hindringer (gjerdet, trær, hytta). Hullet stenger ikke for ballene.
  for (const ob of lv.obs) {
    if (ob.on === false || ob.noBall) continue;
    const ox = b.x - ob.x, oz = b.z - ob.z; if (Math.abs(ox) > ob.r + b.R + 0.5 || Math.abs(oz) > ob.r + b.R + 0.5) continue;
    const od = Math.hypot(ox, oz), mm = ob.r + b.R;
    if (od < mm && od > 1e-4 && b.y - b.R < ob.top) { const nx = ox / od, nzz = oz / od, vn = b.vx * nx + b.vz * nzz; b.x = ob.x + nx * mm; b.z = ob.z + nzz * mm; if (vn < 0) { b.vx -= 1.4 * vn * nx; b.vz -= 1.4 * vn * nzz; } }
  }
  // stokkene langs renna holder ballen på sporet, også i svingen
  const c = chuteAt(b.x, b.z);
  if (c && c.d < 2.4) {
    const fw = b.vx * c.ux + b.vz * c.uz;
    if (fw > 0.3) {
      const lx = b.vx - c.ux * fw, lz = b.vz - c.uz * fw, kl = Math.exp(-6 * dt);
      b.vx = c.ux * fw + lx * kl + (c.px - b.x) * 2.5 * dt * fw; b.vz = c.uz * fw + lz * kl + (c.pz - b.z) * 2.5 * dt * fw;
    }
  }
  b.x += b.vx * dt; b.z += b.vz * dt;
  b.y = H(b.x, b.z) + b.R;
  const sp = Math.hypot(b.vx, b.vz);
  if (sp > 0.01) { _ax.set(b.vz / sp, 0, -b.vx / sp); _q.setFromAxisAngle(_ax, sp * dt / b.R); b.g.quaternion.premultiply(_q); }
  b.g.position.set(b.x, b.y, b.z);
  // i vannet: gjørmeballen løser seg opp, steinen legges tilbake
  const w = lv.water(b.x, b.z);
  if (w !== null && H(b.x, b.z) < w - 0.25) {
    if (b.heavy) { K.msg('Plask! Steinen havnet i vannet. Bestemor har lagt den tilbake på toppen.', 2.6); respawn(b); }
    else { b.st = 'sink'; b.t = 0; K.splash(b.x, w, b.z, 10, 0.6); K.tone(500, 180, 0.2, 'sine', 0.15); if (!Q.sinkTip) { Q.sinkTip = 1; K.msg('Plopp! Gjørmeballen løste seg opp i vannet. Hent en ny fra gjørmehaugen.', 2.8); } }
    return;
  }
  // tetting
  if (!b.heavy) {
    for (const L of B.leaks) if (L.on && Math.hypot(b.x - L.x, b.z - L.z) < 1.1) { plugLeak(L, b); return; }
  } else if (!Q.stone && Math.hypot(b.x - B.hole.x, b.z - B.hole.z) < 2.2) { plugHole(b); return; }
  // står steinen fast langt fra oteren, legges den tilbake
  if (b.heavy) {
    const far = Math.hypot(O.x - b.x, O.z - b.z) > 5, home = Math.hypot(b.x - b.hx, b.z - b.hz) < 1.5;
    b.still = sp < 0.15 && far && !home ? b.still + dt : 0;
    if (b.still > 4) { K.msg('Steinen ble liggende fast. Bestemor har lagt den tilbake på toppen.', 2.6); respawn(b); }
  }
}
function setLeak(L, on) { L.on = on; L.sp.visible = on; L.pt.visible = !on; }
function plugLeak(L, b) {
  setLeak(L, false); Q.leaks++; G.score += 100;
  b.st = 'sink'; b.t = 0.4;
  K.splash(L.x, L.y + 0.3, L.z, 14, 0.7); K.tone(260, 110, 0.22, 'sine', 0.22); K.pop(`Tett! ${Q.leaks} av 3`, 'g', { x: L.x, y: L.y, z: L.z });
  K.msg(Q.leaks >= 3 ? 'Alle lekkasjene er tette!' + (Q.stone ? '' : ' Nå mangler bare den store steinen.') : `Lekkasje tettet! ${Q.leaks} av 3.`, 2.6);
}
function setStone(placed) {
  Q.stone = placed; B.fall.visible = !placed;
  const s = B.stone;
  if (placed) { s.st = 'plug'; s.x = B.hole.x; s.z = B.hole.z; s.y = YC - 1.4 + s.R * 0.95; s.g.position.set(s.x, s.y, s.z); }
}
function plugHole(b) {
  setStone(true); G.score += 300;
  K.splash(B.hole.x, LW + 0.5, B.hole.z, 40, 1.4); K.tone(90, 45, 0.7, 'sawtooth', 0.12); K.sfx('plask'); O.shake = 0.3;
  K.pop('+300 Hullet er tett!', 'g', { x: b.x, y: b.y, z: b.z });
  K.msg('Bom! Steinen tettet det store hullet!' + (Q.leaks >= 3 ? '' : ' Nå mangler lekkasjene.'), 2.8);
}

// ---------- ørnen ----------
function eagleTick(dt, T) {
  const eg = B.eagle;
  if (E.st === 'off') { eg.g.visible = false; B.eShadow.visible = false; return; }
  const I = B.isl, top = { x: I.x, y: I.y + 4.3, z: I.z }, px = E.x, py = E.y, pz = E.z, k = 1 - Math.exp(-2.2 * dt);
  E.t += dt;
  if (E.st === 'circle' || E.st === 'climb') {
    E.ang += dt * 0.5;
    E.x += (I.x + Math.cos(E.ang) * 20 - E.x) * k; E.y += (I.y + 18 - E.y) * k; E.z += (I.z + Math.sin(E.ang) * 20 - E.z) * k;
    if (E.st === 'climb' && E.t > 2.2) { E.st = 'circle'; E.t = 0; E.next = r(3.5, 5.5); }
    else if (E.st === 'circle' && E.t > E.next) { E.st = 'warn'; E.t = 0; K.sfx('orn'); K.msg('Ørnen gjør seg klar til å stupe! Plask i vannet ved øya!', 2.2); }
  } else if (E.st === 'warn') {
    E.y += dt * 1.5;
    if (E.t > 1.8) { E.st = 'dive'; E.t = 0; E.sx = E.x; E.sy = E.y; E.sz = E.z; }
  } else if (E.st === 'dive') {
    const u = Math.min(1, E.t / 2.2), ee = u * u;
    E.x = E.sx + (top.x - E.sx) * ee; E.y = E.sy + (top.y - E.sy) * ee; E.z = E.sz + (top.z - E.sz) * ee;
    if (u >= 1) { E.st = 'climb'; E.t = 0; K.msg('Bestemor dro Nuppa inn i hytta i siste liten! Plask når ørnen stuper.', 2.6); K.sfx('orn'); }
  } else {
    const ox = E.x - I.x, oz = E.z - I.z, d = Math.hypot(ox, oz) || 1, gone = E.st === 'gone';
    E.x += ox / d * (gone ? 16 : 9) * dt; E.z += oz / d * (gone ? 16 : 9) * dt; E.y += (gone ? 7 : 11) * dt;
    if (!gone && E.t > 2.2) { E.st = E.n >= 3 ? 'gone' : 'climb'; E.t = 0; }
    if (gone && E.t > 1.6 && Q.q === 1) { Q.q = 2; talkGranny2(); }
    if (gone && E.t > 6) E.st = 'off';
  }
  eg.g.visible = true; eg.g.position.set(E.x, E.y, E.z);
  const vx = E.x - px, vz = E.z - pz;
  if (Math.abs(vx) + Math.abs(vz) > 1e-4) eg.g.rotation.y = Math.atan2(vx, vz);
  eg.g.rotation.x = clamp(-(E.y - py) / Math.max(dt, 1e-3) * 0.05, -0.8, 0.8);
  const tuck = E.st === 'dive' ? 1 : 0, flap = E.st === 'warn' ? 14 : E.st === 'flee' || E.st === 'gone' ? 10 : 3.2;
  eg.wings.forEach((w, i) => { const s = i ? 1 : -1; w.rotation.z = s * (Math.sin(T * flap) * (0.5 - 0.3 * tuck) + 0.1); w.rotation.y = s * tuck * 0.9; });
  const sh = B.eShadow, gy = Math.max(lv.h(E.x, E.z), lv.water(E.x, E.z) ?? -1e9) + 0.06, hh = E.y - gy;
  sh.visible = hh < 40; sh.position.set(E.x, gy, E.z); sh.rotation.y = eg.g.rotation.y; sh.scale.setScalar(clamp(3.4 - hh * 0.06, 1.6, 3.4)); sh.material.opacity = clamp(1 - hh / 40, 0.15, 0.85);
}
function eagleStart() { E.st = 'circle'; E.t = 0; E.next = 2.5; E.n = 0; E.ang = 0; E.x = B.isl.x + 60; E.y = B.isl.y + 30; E.z = B.isl.z; K.sfx('orn'); }
function splashEvent(big) {
  if (Q.q !== 1) return;
  if (Math.hypot(O.x - B.isl.x, O.z - B.isl.z) > 18) { K.tip('naerOy', 'Plask nærmere øya, så ørnen ser det!'); return; }
  if (E.st === 'warn' || E.st === 'dive') {
    E.n++; E.st = 'flee'; E.t = 0; K.sfx('orn'); K.tone(900, 300, 0.3, 'sawtooth', 0.06, 0.1);
    G.score += big ? 150 : 100; K.pop(big ? `Kjempeplask! ${E.n} av 3` : `Skremt! ${E.n} av 3`, 'g');
    K.msg(E.n >= 3 ? 'Ørnen fikk nok! Den flyr sin vei og kommer ikke tilbake.' : `Ørnen ble redd og flyr opp igjen! ${E.n} av 3.`, 2.6);
  } else K.tip('vent', 'Fint plask! Vent til ørnen stuper, og plask da.');
}

// ---------- Bestemor, Nuppa og samtaler ----------
const GN = 'Bestemor Bever';
function startTravel() {
  Q.q = 3;
  const gr = B.gr, p0 = gr.g.position.clone(), D2 = Dc(GLAT) - 0.6, x2 = cx(D2) + GLAT, z2 = -D2, D1 = D2 - 6, x1 = cx(D1) + GLAT, z1 = -D1;
  gr.path = [p0, { x: x1, z: z1 }, { x: x2, z: z2, y: lv.h(x2, z2) }]; gr.dur = Math.hypot(x1 - p0.x, z1 - p0.z) / 10 / 0.85; gr.t = 0; gr.st = 'travel';
  B.grObs.on = false;
  K.msg('Demningen er tett! Bestemor og Nuppa svømmer bort til demningen.', 3); K.sfx('premie');
}
function grannyAtDam() {
  const gr = B.gr, P = gr.path || [null, null, (() => { const D2 = Dc(GLAT) - 0.6, x2 = cx(D2) + GLAT, z2 = -D2; return { x: x2, z: z2, y: lv.h(x2, z2) }; })()];
  gr.st = 'dam'; gr.g.position.set(P[2].x, P[2].y, P[2].z);
  Object.assign(B.grObs, { x: P[2].x, z: P[2].z, top: P[2].y + 2.4, on: true });
}
function grannyTick(dt, T) {
  const gr = B.gr;
  if (gr.st === 'travel') {
    gr.t += dt; const P = gr.path, u = Math.min(1, gr.t / gr.dur);
    let x, y, z, to;
    if (u < 0.85) { const s = u / 0.85; x = P[0].x + (P[1].x - P[0].x) * s; z = P[0].z + (P[1].z - P[0].z) * s; y = Math.max(lv.h(x, z), LW - 0.25); to = P[1]; }
    else { const s = (u - 0.85) / 0.15; x = P[1].x + (P[2].x - P[1].x) * s; z = P[1].z + (P[2].z - P[1].z) * s; y = LW - 0.25 + (P[2].y - LW + 0.25) * s + Math.sin(PI * s) * 1.2; to = P[2]; }
    gr.g.position.set(x, y, z); gr.g.rotation.y = Math.atan2(to.x - x, to.z - z);
    if (u >= 1) { grannyAtDam(); K.msg('Bestemor og Nuppa venter på demningen. Gå bort til dem!', 2.6); }
  } else {
    const p = gr.g.position, d = Math.hypot(O.x - p.x, O.z - p.z);
    if (d < 16) gr.g.rotation.y = lerpAng(gr.g.rotation.y, Math.atan2(O.x - p.x, O.z - p.z), Math.min(1, 4 * dt));
  }
  gr.head.rotation.x = Math.sin(T * 2.2) * 0.06;
  const slap = (T % 5) < 0.4; gr.tail.rotation.x = slap ? -Math.sin((T % 5) / 0.4 * PI) * 0.9 : 0;
  const gp = gr.g.position, ry = gr.g.rotation.y;
  B.mark.visible = (Q.q === 0 || (Q.q === 3 && gr.st === 'dam')) && G.st !== 'menu';
  B.mark.position.set(gp.x, gp.y + 3.4 + Math.sin(T * 3) * 0.15, gp.z);
  const np = B.np; np.g.visible = !Q.joined; if (!np.g.visible) return;
  if (gr.st === 'travel') { np.g.position.set(gp.x - Math.sin(ry) * 0.3, gp.y + 1.3, gp.z - Math.cos(ry) * 0.3); np.g.rotation.y = ry; }
  else { const sx = Math.cos(ry), sz = -Math.sin(ry), nx = gp.x + sx * 1.3, nzz = gp.z + sz * 1.3; np.g.position.set(nx, lv.h(nx, nzz) + Math.abs(Math.sin(T * 3)) * (Q.q === 0 ? 0.14 : 0.05), nzz); np.g.rotation.y = ry; }
  np.arms[1].rotation.x = (Q.q === 0 || gr.st === 'dam') ? -2.6 + Math.sin(T * 8) * 0.4 : -0.3;
  np.head.rotation.y = Math.sin(T * 0.9) * 0.4;
}
function join() {
  Q.q = 4; Q.joined = true; K.SAVE.withNuppa = true;
  const fresh = K.unlock('nuppa'); K.save();
  buildSlide(); K.sfx('premie');
  K.msg(fresh ? 'Nuppa er med! Legg deg på ryggen i vannet, så ligger hun på magen din.' : 'Nuppa er med igjen!', 4);
}
function buildSlide() { B.slide.visible = true; B.gapObs.forEach(o => o.on = false); }
function talkGranny() {
  if (Q.q === 0) {
    K.talk('Nuppa', ['Storebror! Du fant meg!'], () => K.talk(GN, [
      'Å, så fint at du kom, Kosebollen! Jeg er Bestemor Bever.',
      'Nuppa kom flytende på isflaket sitt, rett inn i demningen min. Isflaket slo et stort hull, og nå renner sjøen ut.',
      'Jeg fikk tak i Nuppa, og her er hun trygg hos bestemor.',
      'Men se, ørnen sirkler over hytta! Den vil ta Nuppa. Plask i vannet ved øya når den stuper, så blir den redd. Hopp opp av vannet, eller hopp fra stupebrettet!'
    ], () => { Q.q = 1; eagleStart(); }));
  } else if (Q.q === 1) {
    K.talk(GN, [`Ørnen er redd for plask! Du har skremt den ${E.n} av 3 ganger.`, 'Når den stuper: hopp opp av vannet ved øya, eller hopp fra stupebrettet.']);
  } else if (Q.q === 2) {
    K.talk(GN, [`Lekkasjer tettet: ${Q.leaks} av 3. ${Q.stone ? 'Steinen ligger i hullet.' : 'Den store steinen ligger fortsatt på bakken til høyre for demningen.'}`]);
  } else if (Q.q === 3 && B.gr.st === 'dam') {
    K.talk(GN, ['Demningen er hel igjen! Hør, nå renner det ikke ut lenger.', 'Du er en ekte helt, Kosebollen. Nuppa, nå kan du bli med storebror hjem.'],
      () => K.talk('Nuppa', ['Storebror! Kan jeg ligge på magen din når du svømmer?'],
        () => K.talk(GN, ['Jeg har bygd en sklie ned demningen. Hold godt fast i Nuppa, og svøm videre mot fjorden!'], join)));
  } else if (Q.q >= 4) K.talk(GN, ['Sklia er klar! Hils mor og far fra bestemor.']);
}
function talkGranny2() {
  K.talk(GN, [
    'Hurra, ørnen flyr sin vei! Takk, Kosebollen!',
    'Nå må vi tette demningen. Det er tre små lekkasjer på toppen. Dytt gjørmeballer fra gjørmehaugen på venstre side inn i dem.',
    'Det store hullet trenger den store steinen på bakken til høyre. Dytt den ned i steinrenna, så ruller den rett i hullet.',
    'Jeg passer på Nuppa så lenge. Når demningen er tett, kommer vi bort til deg.'
  ]);
}

// ---------- oppdrag og tilstand ----------
lv.quest = () => {
  const D = -O.z;
  if (Q.q === 0) return D < 150 ? 'Mål: finn Nuppa ved den store sjøen' : 'Mål: svøm til beverhytta på øya';
  if (Q.q === 1) return `Skrem ørnen: ${E.n} av 3 (plask ved øya når den stuper)`;
  if (Q.q === 2) return `Lekkasjer: ${Q.leaks}/3 · Stor stein: ${Q.stone ? 'på plass' : 'ikke ennå'}`;
  if (Q.q === 3) return B.gr.st === 'dam' ? 'Gå til Bestemor på demningen' : 'Bestemor og Nuppa svømmer til demningen';
  return D < 342 ? 'Skli ned demningen med Nuppa' : 'Svøm til fjorden med Nuppa';
};
lv.reset = () => {
  Object.assign(Q, { q: 0, leaks: 0, stone: false, joined: false, near: false, pw: false, pAir: false, pvy: 0, psp: 0, chk: 0, sinkTip: 0 });
  Object.assign(E, { st: 'off', t: 0, n: 0 }); B.eagle.g.visible = false; B.eShadow.visible = false;
  B.leaks.forEach(L => setLeak(L, true));
  B.balls.forEach(b => { b.g.quaternion.identity(); respawn(b); b.y = lv.h(b.x, b.z) + b.R; b.st = 'idle'; b.g.position.set(b.x, b.y, b.z); });
  B.fall.visible = true; B.slide.visible = false; B.gapObs.forEach(o => o.on = true);
  const gr = B.gr; gr.st = 'island'; gr.path = null; gr.g.position.set(gr.hx, lv.h(gr.hx, gr.hz), gr.hz); gr.g.rotation.y = 0;
  Object.assign(B.grObs, { x: gr.hx, z: gr.hz, top: lv.h(gr.hx, gr.hz) + 2.4, on: true });
  B.np.g.visible = true;
};
lv.snap = () => ({ q: Q.q, leaks: B.leaks.map(L => L.on), stone: Q.stone, en: E.n, joined: Q.joined });
lv.restore = s => {
  Q.q = s.q; Q.joined = !!s.joined;
  (s.leaks || []).forEach((on, i) => setLeak(B.leaks[i], on)); Q.leaks = B.leaks.filter(L => !L.on).length;
  if (s.stone) setStone(true);
  E.n = s.en || 0; if (Q.q === 1) eagleStart(), E.n = s.en || 0;
  if (Q.q >= 3) grannyAtDam();
  if (Q.q >= 4) buildSlide();
};
lv.onFinish = () => ({
  title: 'Du kom gjennom Den store demningen!', next: 'fjorden',
  prize: Q.joined ? '<div class="prize"><b>Nuppa er med!</b>Lillesøster rir på ryggen til storebror, og når han flyter på ryggen i vannet, ligger hun på magen hans. Hun kan bli med i alle kostymene, og du kan slå det av og på i menyen.</div>' : '',
  nextText: 'Neste område er Fjorden, med dykking, spekkhoggeren og veien hjem til mor og far.'
});

// ---------- per bilde ----------
lv.update = (dt, T) => {
  B.waterN.offset.y -= dt * 0.12; B.waterN.offset.x = Math.sin(T * 0.25) * 0.03;
  fallTex.offset.y -= dt * 1.6;
  grannyTick(dt, T);
  // lekkasjene spruter, fossen skummer
  B.leaks.forEach((L, i) => { if (!L.on) return; L.sp.scale.set(1, 2 + 0.5 * Math.sin(T * 9 + i * 2), 1); if (dt > 0) for (let k = 0; k < 2; k++) K.emit(L.x + r(-0.15, 0.15), L.y + 1.9, L.z + r(-0.15, 0.15), r(-1, 1), r(2, 4), r(-1, 1)); });
  if (B.fall.visible && dt > 0 && rg() < 0.5) { const f = B.fallBase; K.emit(f.x + r(-2, 2), f.y + 0.2, f.z + r(-1, 1), r(-1.5, 1.5), r(1.5, 3.5), r(0, 1.5)); }
  if (dt <= 0 || G.st !== 'play') return;
  eagleTick(dt, T);
  B.balls.forEach(b => ballTick(b, dt));
  // passer på at det alltid ligger en gjørmeball ved haugen
  Q.chk += dt;
  if (Q.chk > 1) {
    Q.chk = 0;
    const mud = B.balls.filter(b => !b.heavy);
    if (!mud.some(b => b.st !== 'idle' || Math.hypot(b.x - b.hx, b.z - b.hz) < 5)) { const far = mud.reduce((a, b) => Math.hypot(b.x - O.x, b.z - O.z) > Math.hypot(a.x - O.x, a.z - O.z) ? b : a); respawn(far); }
  }
  if (Q.q === 2 && Q.leaks >= 3 && Q.stone) startTravel();
  // snakk med Bestemor
  const gp = B.gr.g.position, gd = Math.hypot(O.x - gp.x, O.z - gp.z);
  if (gd < 3.8 && !Q.near && !O.ride && B.gr.st !== 'travel' && Math.abs(O.y - gp.y) < 3) { Q.near = true; talkGranny(); }
  else if (gd > 6.5) Q.near = false;
  // sklia
  if (Q.q >= 4 && !O.ride) {
    const p = B.ridePts[0];
    if (Math.hypot(O.x - p[0], O.z - p[2]) < 1.5 && Math.abs(O.y - p[1]) < 2) K.ride(B.ridePts, 1.7, () => { K.splash(O.x, O.y, O.z, 30, 1.3); K.sfx('plask'); K.tip('sklia', 'Wiii! Nuppa hyler av glede. Svøm videre til fjorden!'); });
  }
  // plask: hopp ned i vannet, eller skli fort uti
  const wetNow = O.mode === 'swim' || O.mode === 'back';
  if (wetNow && O.gr && ((Q.pAir && Q.pvy < -5) || (!Q.pw && (Q.pvy < -5 || Q.psp > 7)))) splashEvent(Q.pvy < -10 || Q.psp > 12);
  Q.pw = wetNow; Q.pAir = !O.gr; Q.pvy = O.vy; Q.psp = Math.hypot(O.vx, O.vz);
};
lv.rules = () => {
  const D = -O.z, lat = O.x - cx(D);
  if (D < 4) K.tip('start', 'Følg elva ned til den store sjøen. Der bor Bestemor Bever, og der er Nuppa!');
  if (D > 95 && D < 130 && Q.q === 0) K.tip('sjo', 'Den store sjøen! Svøm til øya med beverhytta. Blir du sliten, ligg på ryggen og hvil, eller hvil på nøkkerosene.');
  if (Q.q === 2 && Math.hypot(D - PILE.D, lat - PILE.lat) < 8) K.tip('ball', 'Gjørmeballer! Gå eller skli inn i dem for å dytte dem bort på demningen og inn i lekkasjene.');
  if (Q.q === 2 && Math.hypot(D - STONE0.D, lat - STONE0.lat) < 7) K.tip('stein', 'Den store steinen er tung. Gå mot den og fortsett å dytte, så ruller den ned i renna.');
  if (!Q.stone && Math.hypot(O.x - B.hole.x, O.z - B.hole.z) < 14 && (O.mode === 'swim' || O.mode === 'back')) K.tip('sug', 'Oi, sterk strøm mot hullet i demningen! Svøm unna.');
  if (Q.q === 1 && Math.hypot(O.x - B.isl.x, O.z - B.isl.z) > 45) K.tip('ornLangt', 'Ørnen sirkler over øya. Skynd deg tilbake og plask!');
};
K.levels.demningen = lv;
K.mkGranny = mkGranny; // Bestemor heier også fra land i Fjorden
}
