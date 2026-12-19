// Oterdalen, del 2: Skogselva
{
const K = window.Oter;
const { SM, Lam, S, SG, O, G } = K;
const rg = K.rng(11), r = (a, b) => a + (b - a) * rg();

const LEN = 720, FINISH = 650, DAMD = 297.8;
const MUD = [[75, -1], [165, 1], [350, -1], [460, 1], [560, -1]].map(([d, s]) => ({ d, s }));

function cx(D) { D = Math.max(0, D); return 10 * Math.sin(D * 0.013) + 5 * Math.sin(D * 0.031 + 1) - 5 * Math.sin(1); }
function dcx(D) { return 0.13 * Math.cos(D * 0.013) + 0.155 * Math.cos(D * 0.031 + 1); }
function W(D) {
  let w = 6.5;
  w -= 1 * SM(115, 125, D) * (1 - SM(195, 205, D));
  w += 8 * SM(232, 252, D) * (1 - SM(294, 298, D));
  w += 1.5 * SM(300, 320, D);
  return w;
}
function slope(D) {
  let s = 0.035;
  s += 0.025 * SM(115, 125, D) * (1 - SM(195, 205, D));
  s -= 0.03 * SM(228, 240, D) * (1 - SM(296, 298, D));
  s += 0.64 * SM(298.5, 299.5, D) * (1 - SM(303.5, 304.5, D));
  return s;
}
const TB = new Float32Array((LEN + 60) * 2);
{ let y = 0; for (let i = 0; i < TB.length; i++) { TB[i] = y; y -= slope(i / 2 + 0.25) * 0.5; } }
function base(D) { if (D <= 0) return 0; const f = Math.min(D * 2, TB.length - 1.001), i = f | 0; return TB[i] + (TB[i + 1] - TB[i]) * (f - i); }
const lvl = D => base(D) - 0.75;
function h(x, z) {
  const D = -z, xp = x - cx(D), a = Math.abs(xp), w = W(D), e = w + 2.5;
  let y = base(D);
  if (a < e) { const t = a / e; y -= 2.6 * (1 - t * t) * SM(-4, 8, D); }
  if (a > 30) { const m = a - 30; y += m * m * 0.04 + Math.max(0, a - 45) * 0.8; }
  y += 0.25 * SM(e, e + 3, a) * Math.sin(x * 0.3 + D * 0.2) * Math.sin(D * 0.11 - x * 0.07);
  for (const M of MUD) { const dd = D - M.d; if (Math.abs(dd) < 10) { const dx = xp - M.s * (W(M.d) + 10); y += 4 * Math.exp(-(dx * dx + dd * dd) / 22); } }
  if (D < 0) y += -D * 0.28;
  if (D < -30) y += 0.3 * (-D - 30) ** 2;
  return y;
}
function water(x, z) { const D = -z; if (D < 2) return null; return Math.abs(x - cx(D)) > W(D) + 4 ? null : lvl(D); }
function current(x, z) {
  const D = -z; if (D < 2) return { x: 0, z: 0 };
  const a = Math.abs(x - cx(D)), w = W(D);
  let m = 1.6;
  m += 2.9 * SM(112, 125, D) * (1 - SM(198, 208, D));
  m -= 1.3 * SM(232, 245, D) * (1 - SM(290, 296, D));
  m += 0.2 * SM(300, 320, D);
  const f = Math.max(0, 1 - (a / (w + 2)) ** 2) * 0.7 + 0.3, dx = dcx(D), n = Math.hypot(dx, 1);
  return { x: dx / n * m * f, z: -1 / n * m * f };
}
function surf(x, z) {
  const D = -z, xp = x - cx(D);
  for (const M of MUD) if (Math.abs(D - M.d) < 1.9) { const s = xp * M.s, w = W(M.d); if (s > w + 0.3 && s < w + 11) return 'mud'; }
  return null;
}

const lv = {
  id: 'skogselva', name: 'Skogselva',
  story: 'Isflaket med Nuppa har drevet videre nedover elva. Svøm etter henne, fang fisk og få hjelp av beveren til å komme forbi demningen.',
  hello: 'Velkommen til Skogselva! Skli ned til elva og hopp uti.',
  labels: ['Skogkanten', 'Bygda'], d0: -18, finish: FINISH, zMin: -(LEN - 15), zMax: 28,
  start: { x: 0, z: 18, hd: Math.PI },
  sky: [0xd6ece8, 0x5aa5d6, 60, 300, 0x5b6e45],
  light: { sun: 2.4, hemi: 0.45, env: 0.8, exp: 1.0 },
  h: (x, z) => h(x, z), cx, water, current, surf
};

// ---------- tekstur ----------
function tex(draw, size = 128) { const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'); draw(x, size); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
const waterTex = tex((x, s) => {
  x.fillStyle = '#cfe2e8'; x.fillRect(0, 0, s, s);
  for (let i = 0; i < 70; i++) { x.strokeStyle = `rgba(255,255,255,${0.3 + rg() * 0.5})`; x.lineWidth = 1 + rg() * 2; const px = rg() * s, py = rg() * s, l = 6 + rg() * 16; x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + l / 2, py - 2, px + l, py); x.stroke(); }
});
const foamTex = tex((x, s) => {
  x.clearRect(0, 0, s, s);
  for (let i = 0; i < 120; i++) { x.strokeStyle = `rgba(255,255,255,${0.3 + rg() * 0.6})`; x.lineWidth = 1 + rg() * 3; const px = rg() * s, py = rg() * s, l = 4 + rg() * 12; x.beginPath(); x.moveTo(px, py); x.lineTo(px + rg() * 4 - 2, py + l); x.stroke(); }
});

const tg = K.rng(77); // egen generator for teksturer, så baneoppsettet (rg) ikke endres
// årringer for endene av tømmerstokkene (sylinderlokket har uv-sirkel rundt 0.5, 0.5)
const ringTex = tex((x, s) => {
  x.fillStyle = '#6e4a2e'; x.fillRect(0, 0, s, s);
  for (let r0 = s * 0.47; r0 > 1; r0 -= 2.6 + tg() * 2.2) { const v = tg(); x.fillStyle = v < 0.5 ? '#d8b483' : '#c9a170'; x.beginPath(); x.arc(s / 2 + tg() - 0.5, s / 2 + tg() - 0.5, r0, 0, 7); x.fill(); x.strokeStyle = 'rgba(120,80,45,.55)'; x.lineWidth = 0.8; x.stroke(); }
  x.strokeStyle = 'rgba(70,40,20,.6)'; x.lineWidth = 1.2; for (let k = 0; k < 5; k++) { const a = tg() * 6.28; x.beginPath(); x.moveTo(s / 2, s / 2); x.lineTo(s / 2 + Math.cos(a) * s * 0.3, s / 2 + Math.sin(a) * s * 0.3); x.stroke(); }
}, 256);
// beverhalen: flat og skjellete, læraktig
const tailTex = tex((x, s) => {
  x.fillStyle = '#3a2a1e'; x.fillRect(0, 0, s, s);
  const n = 10, c = s / n;
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const px = i * c + (j % 2) * c / 2, py = j * c, v = 0.85 + tg() * 0.3; x.fillStyle = `rgb(${82 * v | 0},${62 * v | 0},${46 * v | 0})`; x.beginPath(); x.ellipse(px, py, c * 0.45, c * 0.4, 0, 0, 7); x.fill(); }
}, 128);

// ---------- beveren ----------
// pels med fløyelsglans og kantlys, akkurat som Kosebollen; alle beverne deler materialene
let BM = null;
function mkBeaver(sc) {
  BM = BM || {
    fur: K.furMat(0x7a5232, 0xd0a070), dark: K.furMat(0x4a3020, 0x9a7050), belly: K.furMat(0xb08a62, 0xe0c090, { sheen: 0.6 }), mz: K.furMat(0xc9a57c, 0xf0d2a8, { sheen: 0.5 }),
    tail: K.Phys({ color: 0xffffff, map: tailTex, bumpMap: tailTex, bumpScale: 1.5, roughness: 0.45, clearcoat: 0.5, clearcoatRoughness: 0.3 }),
    eye: K.Phys({ color: 0x050505, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.02 }), wh: new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }),
    nose: K.Phys({ color: 0x1a1210, roughness: 0.32, clearcoat: 0.8 }), teeth: K.Phys({ color: 0xf0a030, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.1 })
  };
  const { fur, dark, belly, mz, eye: eyeM, wh } = BM;
  const g = new THREE.Group();
  S(fur, 0.58, 0.64, 0.52, 0, 0.64, 0, g);
  S(belly, 0.42, 0.48, 0.2, 0, 0.6, 0.34, g);
  const tail = new THREE.Group(); tail.position.set(0, 0.15, -0.4); g.add(tail);
  S(BM.tail, 0.32, 0.07, 0.6, 0, 0, -0.5, tail);
  [-1, 1].forEach(s => S(dark, 0.17, 0.1, 0.26, s * 0.25, 0.08, 0.15, g));
  const arms = [-1, 1].map(s => { const a = new THREE.Group(); a.position.set(s * 0.4, 0.95, 0.18); g.add(a); S(dark, 0.12, 0.24, 0.12, 0, -0.2, 0, a); a.rotation.x = -0.6; return a; });
  const head = new THREE.Group(); head.position.y = 1.15; g.add(head);
  S(fur, 0.48, 0.42, 0.45, 0, 0.32, 0, head);
  S(mz, 0.3, 0.2, 0.2, 0, 0.18, 0.34, head);
  [-1, 1].forEach(s => { S(fur, 0.1, 0.1, 0.07, s * 0.36, 0.62, -0.02, head); const e = new THREE.Group(); e.position.set(s * 0.18, 0.4, 0.36); head.add(e); S(eyeM, 0.09, 0.1, 0.07, 0, 0, 0, e); S(wh, 0.032, 0.032, 0.02, -0.03, 0.035, 0.06, e); });
  S(BM.nose, 0.09, 0.06, 0.06, 0, 0.3, 0.52, head);
  const teeth = BM.teeth;
  [-1, 1].forEach(s => { const t = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.13, 0.03), teeth); t.position.set(s * 0.04, 0.06, 0.52); head.add(t); });
  g.scale.setScalar(sc);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return { g, head, tail, arms };
}
const markTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#f0861f'; x.beginPath(); x.arc(64, 64, 58, 0, 7); x.fill(); x.fillStyle = '#fff'; x.font = '800 92px "Baloo 2", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('!', 64, 70); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();

// ---------- bygging ----------
const B = { branches: [], babies: [], slide: null, gap: [], beaver: null, mark: null, lodge: null };
lv.build = function (grp) {
  // terreng
  {
    const TL = LEN + 70, g = new THREE.PlaneGeometry(200, TL, 160, Math.round(TL / 1.25));
    g.rotateX(-Math.PI / 2); g.translate(0, 0, 40 - TL / 2);
    const P = g.attributes.position;
    for (let i = 0; i < P.count; i++) P.setY(i, h(P.getX(i), P.getZ(i)));
    g.computeVertexNormals();
    const N = g.attributes.normal, col = new Float32Array(P.count * 3), spl = new Float32Array(P.count * 4);
    const grass = [0.34, 0.53, 0.24], grass2 = [0.52, 0.62, 0.3], moss = [0.3, 0.45, 0.22], earth = [0.43, 0.32, 0.22], sand = [0.6, 0.55, 0.43], rock = [0.48, 0.48, 0.49], snow = [0.9, 0.94, 0.97];
    const mix = (p, q, t) => p.map((v, k) => v + (q[k] - v) * t);
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), z = P.getZ(i), y = P.getY(i), D = -z, a = Math.abs(x - cx(D)), w = W(D);
      const n = 0.5 + 0.25 * Math.sin(x * 0.9 + z * 0.5) * Math.sin(z * 1.3 - x * 0.3) + 0.25 * Math.sin(x * 0.21 - z * 0.27);
      const n2 = 0.5 + 0.5 * Math.sin(x * 0.07 + 1.3) * Math.sin(z * 0.05 - 0.4);
      // gress (lyst og mørkt, mose i skyggen av skogen), jord mot elva, sand under vann, snøflekker, stein i bratt terreng
      let c = mix(mix(grass, grass2, n), moss, 0.5 * SM(0.55, 1, n2) * SM(w + 10, w + 25, a)), s = [1, 0, 0, 0];
      const wl = D > 2 ? lvl(D) : -1e9;
      if (a < w + 4) { const e = SM(w + 4, w + 1.5, a); c = mix(c, earth, e); s = [1 - e, e, 0, 0]; }
      if (y < wl + 0.1) { const t = SM(wl + 0.1, wl - 0.25, y); c = mix(c, sand, t); s = s.map(v => v * (1 - t)); s[2] = t; }
      if ((n > 0.7 && D < 230) || D < 3) { c = snow.slice(); s = [0, 0, 0, 0]; }
      const st = SM(0.8, 0.6, N.getY(i)); c = mix(c, rock, st); s = s.map(v => v * (1 - st)); s[3] += st;
      col.set(c.map(K.lin), i * 3); spl.set(s, i * 4);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('splat', new THREE.BufferAttribute(spl, 4));
    const m = new THREE.Mesh(g, K.terrainM({ detail: 0.8, bump: 2.5 }));
    m.receiveShadow = true; grp.add(m);
  }
  // vann
  const span = D => W(D) + 4;
  // krusninger (normalkart) som flyter med strømmen og speiler himmelen; strømstripene ligger svakt oppå
  const wN = K.rep(K.TX.waterN, 1.4, 1.4); B.waterN = wN;
  const wMat = K.Phys({ color: 0x2c7d90, roughness: 0.07, specularIntensity: 0.7, envMapIntensity: 0.75, ior: 1.33, clearcoat: 0.4, clearcoatRoughness: 0.12, map: waterTex, normalMap: wN, normalScale: new THREE.Vector2(0.45, 0.45), transparent: true, opacity: 0.84, side: THREE.DoubleSide });
  waterTex.repeat.set(1, 1);
  K.grid(Math.round((LEN - 2) / 1.2), 8, (u, v) => { const D = 2 + (LEN - 2) * v; return [cx(D) + (u - 0.5) * 2 * span(D), -D]; }, null, (x, z) => lvl(-z), wMat, grp, [3, (LEN - 2) / 7]);
  const foamMat = new THREE.MeshBasicMaterial({ map: foamTex, transparent: true, opacity: 0.75, depthWrite: false, side: THREE.DoubleSide });
  B.foam = foamTex;
  K.grid(120, 6, (u, v) => { const D = 116 + 88 * v; return [cx(D) + (u - 0.5) * 2 * (W(D) - 0.5), -D]; }, null, (x, z) => lvl(-z) + 0.05, foamMat, grp, [2, 14]);
  K.grid(24, 6, (u, v) => { const D = 297 + 12 * v; return [cx(D) + (u - 0.5) * 2 * (W(D) + 1), -D]; }, null, (x, z) => lvl(-z) + 0.08, foamMat, grp, [2, 3]);
  // gjørmesklier
  // våt, blank gjørme med klumper
  const mudMat = K.Phys({ color: 0x8a5a34, roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.18, map: K.rep(K.TX.earth, 2, 3), bumpMap: K.rep(K.TX.earth, 2, 3), bumpScale: 2.2, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide });
  MUD.forEach(M => { const w = W(M.d); K.grid(14, 4, (u, v) => [cx(M.d) + M.s * (w + 10.5 - v * 10.3), -(M.d + (u - 0.5) * 3.6)], h, 0.05, mudMat, grp); });

  // steiner i elva
  const rockList = [];
  const stone = (D, xp, rad, hi = 0.45, plat = true) => {
    const x = cx(D) + xp, z = -D, top = lvl(D) + hi;
    rockList.push({ x, z, y: top - rad * 0.55, r: rad, flat: 0.55, sink: 0 });
    if (plat) lv.plats.push({ x, z, r: rad * 0.95, top });
    lv.obs.push({ x, z, r: rad * 0.9, top, bot: lvl(D) - 3, kind: 'stein' });
  };
  [[50, -3.5], [50, 0], [50, 3.5], [92, -4], [92, 0.5], [92, 4.5], [380, -5], [383, -1.5], [386, 2], [389, 5.5]].forEach(([D, xp]) => stone(D, xp, 1.1));
  stone(215, 0, 2.3, 0.5);
  for (let D = 122; D < 198; D += r(7, 12)) stone(D, r(-1, 1) * (W(D) - 1.2), r(0.8, 1.1), 1.0, false);
  K.rocks(rockList, grp);

  // tømmerstokker over elva
  const logM = Lam(0x7a5233, { map: K.rep(K.TX.bark, 3, 10), bumpMap: K.rep(K.TX.barkBump, 3, 10), bumpScale: 2, roughness: 0.95 }), endM = Lam(0xffffff, { map: ringTex, bumpMap: ringTex, bumpScale: 0.8, roughness: 0.85 });
  [110, 420].forEach(D => {
    const w = W(D) + 5, y = lvl(D) + 1.6, ang = Math.atan(dcx(D));
    const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.5, w * 2, 12), [logM, endM, endM]);
    lg.rotation.z = Math.PI / 2; lg.rotation.y = -ang; lg.position.set(cx(D), y, -D); lg.castShadow = lg.receiveShadow = true; grp.add(lg);
    for (let s = -w + 0.5; s < w; s += 1) lv.plats.push({ x: cx(D) + s * Math.cos(ang), z: -D + s * Math.sin(ang), r: 0.6, top: y + 0.45 });
    for (let k = 0; k < 4; k++) K.fish(lv, cx(D) + (k - 1.5) * 2 * Math.cos(ang), -D + (k - 1.5) * 2 * Math.sin(ang), y + 1.3, 'fisk', grp);
  });

  // demningen
  {
    const D = DAMD, w = W(D) + 2.5, wl = lvl(D), sticks = [], mound = [];
    for (let s = -w; s <= w; s += 0.9) mound.push({ x: cx(D) + s, y: wl + 0.2 + r(0, 0.3), z: -D + r(-0.4, 0.4), r: r(1.0, 1.35) });
    K.blobs(mound, grp, 0x6b4426);
    const stG = new THREE.CylinderGeometry(0.07, 0.08, 2.4, 6), stM = Lam(0x8a6038, { map: K.rep(K.TX.bark, 1, 2), bumpMap: K.rep(K.TX.barkBump, 1, 2), bumpScale: 1.5, roughness: 0.95 });
    const st = K.inst(stG, stM, 70, grp), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    for (let i = 0; i < 70; i++) { e.set(r(0, 3), r(0, 3), r(0, 3)); q.setFromEuler(e); m4.compose(new THREE.Vector3(cx(D) + r(-w, w), wl + r(0.6, 1.5), -D + r(-0.8, 0.8)), q, new THREE.Vector3(1, r(0.6, 1.2), 1)); st.setMatrixAt(i, m4); }
    for (let s = -w; s <= w; s += 1.1) { const o = { x: cx(D) + s, z: -D, r: 0.8, top: wl + 2.4, kind: 'demning' }; lv.obs.push(o); if (Math.abs(s) < 2) B.gap.push(o); }
    // tett kratt på land
    const bush = [];
    for (const sg of [-1, 1]) for (let a = w; a < 62; a += 1.3) { const x = cx(D + 0.4) + sg * a, z = -(D + 0.4), y = h(x, z); bush.push({ x, y: y + 0.6, z, r: r(1.1, 1.45) }); lv.obs.push({ x, z, r: 0.85, top: y + 3, kind: 'kratt' }); }
    K.blobs(bush, grp, 0x56643a);
    // sklia (vises når beveren har bygd den)
    const pts = [[cx(294.5), wl - 0.2, -294.5], [cx(297), wl + 1.4, -297], [cx(299), wl + 1.2, -299], [cx(303), lvl(303) + 0.9, -303], [cx(308), lvl(308) - 0.1, -308]];
    B.ridePts = pts;
    const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], p[2])));
    const sl = K.grid(40, 4, (u, v) => { const p = curve.getPointAt(v); return [p.x + (u - 0.5) * 2.2, p.z]; }, null, (x, z) => { let best = 0, bd = 1e9; for (let i = 0; i <= 40; i++) { const p = curve.getPointAt(i / 40), d = Math.abs(p.z - z); if (d < bd) { bd = d; best = p.y; } } return best - 0.25 + 0.25 * Math.abs(x - cx(-z)) ** 2 / 1.21; }, Lam(0xc08a52, { map: K.rep(K.TX.wood, 2, 8), bumpMap: K.rep(K.TX.woodBump, 2, 8), bumpScale: 0.8, roughness: 0.55, side: THREE.DoubleSide }), grp);
    B.slide = sl; sl.visible = false;
  }
  // beverhytta
  {
    const D = 266, x = cx(D) + 8, z = -D, wl = lvl(D);
    const lodge = new THREE.Mesh(new THREE.SphereGeometry(3.2, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), Lam(0x6b4426, { flatShading: true, map: K.rep(K.TX.bark, 6, 3), bumpMap: K.rep(K.TX.barkBump, 6, 3), bumpScale: 2.5, roughness: 0.95 }));
    lodge.scale.y = 0.75; lodge.position.set(x, wl - 0.3, z); lodge.castShadow = lodge.receiveShadow = true; grp.add(lodge);
    const st = K.inst(new THREE.CylinderGeometry(0.07, 0.08, 2.2, 6), Lam(0x8a6038, { map: K.rep(K.TX.bark, 1, 2), bumpMap: K.rep(K.TX.barkBump, 1, 2), bumpScale: 1.5, roughness: 0.95 }), 40, grp), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    for (let i = 0; i < 40; i++) { const a = r(0, 6.28), rr2 = r(0.5, 2.9), hh = Math.sqrt(Math.max(0, 1 - (rr2 / 3.2) ** 2)) * 2.4; e.set(r(0, 3), a, r(0.8, 1.6)); q.setFromEuler(e); m4.compose(new THREE.Vector3(x + Math.cos(a) * rr2, wl - 0.3 + hh, z + Math.sin(a) * rr2), q, new THREE.Vector3(1, 1, 1)); st.setMatrixAt(i, m4); }
    lv.obs.push({ x, z, r: 3, top: wl + 2.1, bot: wl - 3, kind: 'hytte' });
    B.lodge = { x, z, y: wl + 1.75 };
  }
  // trær, busker og siv
  const pines = [], birch = [], bushes = [], reeds = [];
  const blocked = (D, xp) => {
    const a = Math.abs(xp), w = W(D);
    if (MUD.some(M => Math.abs(D - M.d) < 7 && xp * M.s > 0 && a < w + 15)) return true;
    if (Math.abs(D - DAMD) < 4) return true;
    if (D > 284 && D < 296 && xp < 0 && a < w + 8) return true;
    if (D < 12 && a < 8) return true;
    if (Math.abs(D - 640) < 8 && a < w + 6) return true;
    return false;
  };
  for (let D = -24; D < LEN + 30; D += 2.6) for (const sg of [-1, 1]) {
    if (rg() > 0.55) continue;
    const w = W(D), a = r(w + 4.5, 52), xp = sg * a;
    if (blocked(D, xp)) continue;
    const x = cx(D) + xp, z = -D, y = h(x, z), s = r(1.2, 2.1), t = { x, z, y, s };
    (rg() < 0.4 ? birch : pines).push(t);
    if (a < 32) lv.obs.push({ x, z, r: 0.45, top: y + 6 * s, kind: 'tre' });
  }
  for (let D = 0; D < LEN; D += r(6, 14)) { const sg = rg() < 0.5 ? -1 : 1, xp = sg * r(W(D) + 3, 26); if (blocked(D, xp)) continue; const x = cx(D) + xp, z = -D; bushes.push({ x, z, y: h(x, z) + 0.4, r: r(0.7, 1.2) }); }
  const reedAt = (D, xp, n = 18) => { const x0 = cx(D) + xp, z0 = -D; for (let i = 0; i < n; i++) { const a = r(0, 6.28), d = Math.sqrt(rg()) * 1.3, x = x0 + Math.cos(a) * d, z = z0 + Math.sin(a) * d; reeds.push({ x, z, y: Math.max(h(x, z), water(x, z) ?? -1e9) - 0.2, s: r(1.3, 2.1), cat: rg() < 0.3 }); } };
  for (let D = 20; D < LEN - 20; D += r(10, 18)) { if (Math.abs(D - DAMD) < 6 || (D > 115 && D < 205)) continue; reedAt(D, (rg() < 0.5 ? -1 : 1) * (W(D) + r(0.3, 1.2))); }
  for (let D = 236; D < 294; D += 4.5) { reedAt(D, -(W(D) + r(0, 1))); if (rg() < 0.6) reedAt(D, W(D) + r(0, 1)); }
  const BABY = [[247, 1], [274, -1], [222, 1]];
  BABY.forEach(([D, s]) => reedAt(D, s * (W(D) + 0.9), 26));
  K.pines(pines, grp, 0x3d7a5f);
  K.birches(birch, grp);
  K.blobs(bushes, grp, 0x4f7a35);
  {
    const st = K.inst(new THREE.CylinderGeometry(0.03, 0.04, 1, 4), Lam(0x7d9a4a), reeds.length, grp), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    const cats = reeds.filter(x => x.cat), ct = K.inst(new THREE.CylinderGeometry(0.07, 0.07, 0.32, 6), Lam(0x5a3a22), cats.length, grp);
    let ci = 0;
    reeds.forEach((rd, i) => {
      e.set(r(-0.12, 0.12), 0, r(-0.12, 0.12)); q.setFromEuler(e);
      m4.compose(new THREE.Vector3(rd.x, rd.y + rd.s / 2, rd.z), q, new THREE.Vector3(1, rd.s, 1)); st.setMatrixAt(i, m4);
      if (rd.cat) { m4.compose(new THREE.Vector3(rd.x, rd.y + rd.s * 0.86, rd.z), q, new THREE.Vector3(1, 1, 1)); ct.setMatrixAt(ci++, m4); }
    });
  }
  // brua og bygda i det fjerne
  {
    const D = 640, w = W(D), wl = lvl(D), stone = Lam(0xb4b2aa, { map: K.rep(K.TX.rock, 10, 1), bumpMap: K.rep(K.TX.rockBump, 10, 1), bumpScale: 2, roughness: 0.9 }), dark = Lam(0x95938b, { map: K.rep(K.TX.rock, 2, 3), bumpMap: K.rep(K.TX.rockBump, 2, 3), bumpScale: 2, roughness: 0.95 });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(2 * (w + 7), 0.7, 3.6), stone); deck.position.set(cx(D), wl + 3.3, -D); deck.castShadow = deck.receiveShadow = true; grp.add(deck);
    [-1, 1].forEach(s => {
      const x = cx(D) + s * (w + 1.8), gy = h(x, -D), pil = new THREE.Mesh(new THREE.BoxGeometry(1.8, wl + 3.3 - gy + 1.2, 3.6), dark);
      pil.position.set(x, (wl + 3.3 + gy - 1.2) / 2, -D); pil.castShadow = true; grp.add(pil);
      const par = new THREE.Mesh(new THREE.BoxGeometry(2 * (w + 7), 0.6, 0.3), stone); par.position.set(cx(D), wl + 3.95, -D + s * 1.65); grp.add(par);
    });
    const ban = new THREE.Mesh(new THREE.PlaneGeometry(10, 1.6), new THREE.MeshStandardMaterial({ map: K.textTex(['Bygda'], 768, 124, '#f0861f', '#1a1006', 100), side: THREE.DoubleSide }));
    ban.position.set(cx(D), wl + 2.1, -D + 1.85); grp.add(ban);
    const houses = [[700, -22, 0xb8402e], [708, 20, 0xe2b33c], [690, 26, 0xf1ede4], [715, -30, 0x8aa8c2]];
    houses.forEach(([d, xp, c]) => {
      const x = cx(d) + xp, z = -d, y = h(x, z), hs = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(5, 3.4, 4), Lam(c)); body.position.y = 1.7; hs.add(body);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(4, 2.2, 4), Lam(0x3a3a3a)); roof.rotation.y = Math.PI / 4; roof.scale.set(1, 1, 0.8); roof.position.y = 4.5; hs.add(roof);
      hs.position.set(x, y, z); hs.rotation.y = r(-0.4, 0.4); hs.traverse(o => { if (o.isMesh) o.castShadow = true; }); grp.add(hs);
    });
  }
  // skilt
  const signs = () => {
    const sg = K.sign(['Skogselva'], 2.8), x = cx(4) + 6.5; sg.position.set(x, h(x, -4), -4); grp.add(sg);
    const s2 = K.sign(['Beverens demning', 'Snakk med Berta'], 3.2), x2 = cx(282) - 19; s2.position.set(x2, h(x2, -282), -282); grp.add(s2);
  };
  (document.fonts ? Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 1500))]) : Promise.resolve()).then(signs);

  // bjørkegreiner
  const brM = Lam(0xf1efe8), leafM = Lam(0x9cc85a);
  [[150, 13], [185, -11], [215, 0], [240, 22], [262, -17.5]].forEach(([D, xp]) => {
    const x = cx(D) + xp, z = -D, y = K.ground(x, z, 99) + 0.5, g = new THREE.Group();
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.5, 6), brM); stick.rotation.z = Math.PI / 2; g.add(stick);
    [[-0.4, 0.15, 0.1], [0.1, 0.2, -0.1], [0.5, 0.12, 0.08], [0.25, 0.25, 0.15]].forEach(([a, b, c]) => S(leafM, 0.14, 0.09, 0.12, a, b, c, g));
    g.add(K.glow(2.2));
    g.position.set(x, y, z); grp.add(g);
    B.branches.push({ x, y, z, g, on: true });
  });
  // beveren og ungene
  {
    const D = 291, w = W(D), x = cx(D) - (w + 3.5), z = -D, bv = mkBeaver(1.3);
    bv.g.position.set(x, h(x, z), z); bv.g.rotation.y = Math.PI / 2; grp.add(bv.g);
    lv.obs.push({ x, z, r: 0.9, top: h(x, z) + 2.5, kind: 'bever' });
    B.beaver = Object.assign(bv, { x, z });
    const mk = new THREE.Sprite(new THREE.SpriteMaterial({ map: markTex, depthWrite: false })); mk.scale.set(0.9, 0.9, 1); mk.position.set(x, h(x, z) + 3.4, z); grp.add(mk); B.mark = mk;
  }
  BABY.forEach(([D, s], i) => {
    const w = W(D), x = cx(D) + s * (w + 0.9), z = -D, y = Math.max(h(x, z), lvl(D) - 0.2), b = mkBeaver(0.45);
    b.g.position.set(x, y, z); b.g.rotation.y = -s * Math.PI / 2; grp.add(b.g);
    const ang = i * 2.1;
    B.babies.push(Object.assign(b, { hx: x, hy: y, hz: z, tx: B.lodge.x + Math.cos(ang) * 1.6, ty: B.lodge.y - 0.4, tz: B.lodge.z + Math.sin(ang) * 1.6, st: 'hidden', t: 0 }));
  });

  // fisk
  const nearStone = (x, z) => lv.obs.some(o => o.kind === 'stein' && (o.x - x) ** 2 + (o.z - z) ** 2 < 2.2 * 2.2);
  for (let D = 12; D < 636; D += 16) {
    if (D > 286 && D < 312) continue;
    const xp0 = (W(D) - 2.5) * Math.sin(D * 0.07), dir = rg() < 0.5 ? -1 : 1;
    for (let k = 0; k < 4; k++) { const d = D + k * 2.5, xp = Math.max(-(W(d) - 1), Math.min(W(d) - 1, xp0 + dir * k)), x = cx(d) + xp, z = -d; if (!nearStone(x, z)) K.fish(lv, x, z, lvl(d) + 0.2, 'fisk', grp); }
  }
  MUD.forEach(M => { const w = W(M.d); for (let k = 0; k < 4; k++) { const x = cx(M.d) + M.s * (w + 8.5 - k * 2.3), z = -M.d; K.fish(lv, x, z, h(x, z) + 0.9, 'fisk', grp); } });
  [140, 163, 188].forEach((D, i) => K.fish(lv, cx(D) + (i - 1) * 1.5, -D, lvl(D), 'laks', grp, { jump: 3.4 + i * 0.4, dir: Math.PI / 2 }));
  [330, 400, 470, 540, 600].forEach((D, i) => { const x = cx(D) + (i % 2 ? 1 : -1) * (W(D) - 1); K.fish(lv, x, -D, lvl(D) + 0.2, 'laks', grp); });
  [[306, 5, 'w'], [120, -26, 'l'], [641, -8.3, 'w']].forEach(([D, xp, t]) => { const x = cx(D) + xp, z = -D; K.fish(lv, x, z, t === 'w' ? lvl(D) + 0.3 : h(x, z) + 1.1, 'gull', grp); });
  { const D = 120, x0 = cx(D) - 26; [[2.5, 1], [-2, 2.2], [0.5, -2.6]].forEach(([dx, dz]) => { const x = x0 + dx, z = -D + dz; pines.length; lv.obs.push({ x, z, r: 0.45, top: h(x, z) + 9, kind: 'tre' }); }); K.pines([[2.5, 1], [-2, 2.2], [0.5, -2.6]].map(([dx, dz]) => ({ x: x0 + dx, z: -D + dz, y: h(x0 + dx, -D + dz), s: 1.6 })), grp, 0x3d7a5f); }
};

// ---------- oppdrag ----------
const Q = { q: 0, nb: 0, found: 0, remind: 0, near: false, won: false };
lv.reset = () => {
  Object.assign(Q, { q: 0, nb: 0, found: 0, remind: 0, near: false, won: false });
  B.branches.forEach(b => { b.on = true; b.g.visible = true; });
  B.babies.forEach(b => { b.st = 'hidden'; b.t = 0; b.g.visible = false; b.g.position.set(b.hx, b.hy, b.hz); });
  B.slide.visible = false; B.gap.forEach(o => o.on = true);
};
lv.snap = () => ({ q: Q.q, nb: Q.nb, found: Q.found, br: B.branches.map(b => b.on), bb: B.babies.map(b => b.st) });
lv.restore = s => {
  Object.assign(Q, { q: s.q, nb: s.nb, found: s.found });
  (s.br || []).forEach((on, i) => { B.branches[i].on = on; B.branches[i].g.visible = on; });
  (s.bb || []).forEach((st, i) => { const b = B.babies[i]; b.st = st === 'run' ? 'home' : st; b.g.visible = b.st !== 'hidden' || Q.q >= 3; if (b.st === 'home') b.g.position.set(b.tx, b.ty, b.tz); });
  if (Q.q >= 3) B.babies.forEach(b => b.g.visible = true);
  if (Q.q >= 5) buildSlide(true);
};
const NAME = 'Berta Bever';
function buildSlide(quiet) {
  B.slide.visible = true; B.gap.forEach(o => o.on = false);
  if (!quiet) { const p = B.ridePts[1]; K.splash(p[0], p[1], p[2], 30, 1.2); K.sfx('premie'); }
}
function talkBeaver() {
  if (Q.q === 0) {
    K.talk(NAME, ['Hei, Kosebollen! Leter du etter Nuppa?', 'Jeg så henne! Hun suste forbi på et isflak, rett over demningen min og videre ned mot bygda.', 'Jeg kan bygge en sklie over demningen, så du kommer etter henne. Men først trenger jeg fem bjørkegreiner. De ligger spredt langs elva.'], () => { Q.q = 1; if (Q.nb >= 5) Q.q = 2; });
  } else if (Q.q === 1) {
    K.talk(NAME, [`Fem bjørkegreiner, Kosebollen! Du har ${Q.nb}. De lyser litt, så de er lette å se.`]);
  } else if (Q.q === 2) {
    K.talk(NAME, ['Så fine greiner! Tusen takk!', 'Men nå er ungene mine borte. De leker gjemsel i sivet langs elva og rundt dammen. Kan du finne alle tre? De må hjem til middag.'], () => { Q.q = 3; B.babies.forEach(b => b.g.visible = true); });
  } else if (Q.q === 3) {
    K.talk(NAME, [`Ungene gjemmer seg i sivet. Du har funnet ${Q.found} av 3. Lytt etter fnising!`]);
  } else if (Q.q === 4) {
    K.talk(NAME, ['Der er de jo alle sammen! Tusen, tusen takk!', 'Se her, nå bygger jeg sklia over demningen. Svøm bort til den og skli ned.', 'Og ta denne selebuksa. Den har en lomme med plass til fisk!'], () => {
      Q.q = 5; buildSlide(false);
      if (K.unlock('selebukse')) { Q.won = true; K.wear('selebukse'); K.msg('Du vant Selebuksa!', 3); }
    });
  } else {
    K.talk(NAME, ['Sklia er klar! Lykke til med å finne Nuppa!']);
  }
}
lv.quest = () => {
  const D = -O.z;
  if (Q.q === 0) return D > 150 ? 'Mål: finn beveren ved demningen' : 'Mål: følg elva nedover';
  if (Q.q === 1) return `Bjørkegreiner: ${Q.nb} av 5`;
  if (Q.q === 2 || Q.q === 4) return 'Gå tilbake til beveren';
  if (Q.q === 3) return `Beverunger funnet: ${Q.found} av 3`;
  return D > 305 ? 'Svøm videre til Bygda' : 'Skli over demningen';
};

// ---------- per bilde ----------
lv.update = (dt, T) => {
  waterTex.offset.y -= dt * 0.12; B.foam.offset.y -= dt * 0.9; B.waterN.offset.y -= dt * 0.16; B.waterN.offset.x = Math.sin(T * 0.3) * 0.04;
  // beveren
  const bv = B.beaver;
  bv.head.rotation.x = Math.sin(T * 7) * 0.06;
  const slap = (T % 5) < 0.4; bv.tail.rotation.x = slap ? -Math.sin((T % 5) / 0.4 * Math.PI) * 0.9 : 0;
  B.mark.visible = Q.q === 0 || Q.q === 2 || Q.q === 4;
  B.mark.position.y = h(bv.x, bv.z) + 3.4 + Math.sin(T * 3) * 0.15;
  B.branches.forEach((b, i) => { if (!b.on) return; b.g.rotation.y = T * 0.8 + i; b.g.position.y = b.y + Math.sin(T * 2 + i) * 0.12; });
  B.babies.forEach((b, i) => {
    if (b.st === 'hidden' && b.g.visible) { b.head.rotation.y = Math.sin(T * 1.5 + i) * 0.5; b.g.position.y = b.hy + Math.abs(Math.sin(T * 3 + i)) * 0.06; }
    if (b.st === 'run') {
      b.t += dt; const u = Math.min(1, b.t / 1.6);
      b.g.position.set(b.hx + (b.tx - b.hx) * u, b.hy + (b.ty - b.hy) * u + Math.sin(Math.PI * u) * 3, b.hz + (b.tz - b.hz) * u);
      b.g.rotation.y = Math.atan2(b.tx - b.hx, b.tz - b.hz);
      if (u >= 1) b.st = 'home';
    }
    if (b.st === 'home') { b.g.rotation.y += dt * 0.4; b.tail.rotation.x = Math.sin(T * 6 + i) * 0.3; }
  });
  if (dt <= 0 || G.st !== 'play') return;
  // snakk med beveren
  const d = Math.hypot(O.x - bv.x, O.z - bv.z);
  if (d < 3.4 && !Q.near && !O.ride) { Q.near = true; talkBeaver(); }
  else if (d > 5.5) Q.near = false;
  // greiner
  B.branches.forEach(b => {
    if (!b.on) return;
    if (Math.hypot(O.x - b.x, O.z - b.z) < 1.7 && Math.abs(O.y + 0.6 - b.y) < 2) {
      b.on = false; b.g.visible = false; Q.nb++; K.sfx('grein'); K.pop(`Bjørkegrein ${Q.nb}/5`, 'g');
      if (Q.q === 1 && Q.nb >= 5) { Q.q = 2; K.msg('Fem bjørkegreiner! Gå tilbake til beveren.', 3); }
      else if (Q.q === 0 && Q.nb === 1) K.msg('En bjørkegrein! Kanskje noen trenger den?', 2.6);
    }
  });
  // unger
  if (Q.q === 3) B.babies.forEach(b => {
    if (b.st !== 'hidden') return;
    const dd = Math.hypot(O.x - b.hx, O.z - b.hz);
    if (dd < 2.6) { b.st = 'run'; b.t = 0; Q.found++; K.sfx('unge'); K.pop('Tittei! Fant deg!', 'g', { x: b.hx, y: b.hy, z: b.hz }); if (Q.found >= 3) { Q.q = 4; K.msg('Alle ungene er funnet! Gå tilbake til beveren.', 3); } }
    else if (dd < 9 && (T % 2.2) < dt) K.sfx('unge');
  });
  // sklia
  if (Q.q >= 5 && !O.ride) {
    const p = B.ridePts[0];
    if (Math.hypot(O.x - p[0], O.z - p[2]) < 2.2) K.ride(B.ridePts, 1.5, () => { K.splash(O.x, O.y, O.z, 30, 1.2); K.sfx('plask'); K.tip('sklia', 'Wiii! Videre mot Bygda!'); });
  }
};
lv.rules = () => {
  const D = -O.z;
  if (D > -6 && D < 6 && O.mode === 'walk') K.tip('ned', K.isTouch ? 'Trykk Mage og skli ned bakken til elva.' : 'Trykk Shift og skli ned bakken til elva.');
  if (D > 60 && D < 80) K.tip('gjorme', 'Gjørmesklie! Gå opp på haugen og skli ned på magen.');
  if (D > 105 && D < 120) K.tip('stryk', 'Stryk! Strømmen går fort. Pass deg for steinene.');
  if (D > 200 && Q.q === 0) K.tip('bever', 'Beveren Berta står på land ved demningen. Gå bort og snakk med henne.');
  if (D > 286 && Q.q < 5 && Math.abs(O.x - cx(D)) < W(D) + 3) K.tip('stengt', 'Demningen stenger elva. Snakk med beveren på land.');
};
lv.onFinish = () => ({
  title: 'Du kom gjennom Skogselva!', next: 'bygda',
  prize: Q.won ? '<div class="prize"><b>Du vant Selebuksa!</b>Blå selebukse med messingknapper og en fisk i lomma. Han har den på seg nå, og du kan bytte kostyme i menyen.</div>' : '',
  nextText: 'Isflaket med Nuppa har drevet videre mot Bygda, der elva renner gjennom en liten by.'
});
K.levels.skogselva = lv;
}
