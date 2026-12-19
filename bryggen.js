// Oterdalen, del 6: Bryggen i Bergen
// Familien er på tur til Bergen, og det regner ikke. Kosebollen svømmer eller går inn Vågen, forbi trehusene på Bryggen,
// seilskuta og ferja, helt inn til Fisketorget. Der kaster selen Sigurd fisk, og ti fangster gir forkle og sixpence.
{
const K = window.Oter;
const { SM, Lam, S, O, G, clamp, lerpAng } = K;
const PI = Math.PI;
const rg = K.rng(606), r = (a, b) => a + (b - a) * rg();
const tg = K.rng(607);
const rr = (a, b) => a + (b - a) * K.R(); // tilfeldig under spillet

// ---------- geometri ----------
// Vågen er rett: vann for x mellom XL og XR, til Torget ved D = TORG. Kaiene ligger QY over vannet.
const XL = -16, XR = 18, QY = 0.9, TORG = 290, FIN = 330, ZEND = 326;
const SEAL = { x: 1, D: 315.4 }, FERRY = { D: 215, y: 0.8 }, SHIP = { x: XL + 5.1, D: 168, L: 17, W: 3.6, deck: 2.2 };
const cx = () => 0;
const nz = (x, z) => 0.5 * Math.sin(x * 0.17 + z * 0.11) * Math.sin(z * 0.13 - x * 0.07) + 0.25 * Math.sin(x * 0.5 + z * 0.37);
const bed = (x, z) => -4.5 + 0.35 * nz(x, z);
function h(x, z) {
  const D = -z;
  if (x > XL && x < XR && D < TORG) return bed(x, z);
  const eL = -40 - x, eR = x - 42, eE = D - 344;
  const hl = eL > 0 ? Math.min(55, eL * 0.55 + Math.max(0, eL - 15) ** 2 * 0.012) : 0; // fjellsiden bak Bryggen
  const hr = eR > 0 ? Math.min(26, eR * 0.32 + Math.max(0, eR - 20) ** 2 * 0.01) : 0;
  const he = eE > 0 ? Math.min(45, eE * 0.6 + Math.max(0, eE - 10) ** 2 * 0.015) : 0;
  const hm = Math.max(hl, hr, he);
  return QY + hm + (hm > 0.3 ? nz(x, z) * Math.min(1, hm * 0.3) : 0);
}
const water = (x, z) => (x > XL && x < XR && -z < TORG) ? 0 : null;

const lv = {
  id: 'bryggen', name: 'Bryggen i Bergen',
  story: 'Hele familien er på tur til Bergen, og det regner ikke! Svøm inn Vågen eller gå langs kaia, forbi festningen, de fargerike trehusene på Bryggen og den store seilskuta, helt inn til Fisketorget. Der selger selen Sigurd fisk, og han kaster dem til den som er rask nok.',
  hello: 'Velkommen til Bergen! Sola skinner, og det skjer nesten aldri.',
  labels: ['Festningen', 'Fisketorget'], d0: -8, finish: FIN, zMin: -ZEND, zMax: 14,
  start: { x: XL - 2.5, z: 6, hd: PI },
  sky: [0xe4f0f8, 0x4a8ad8, 110, 440, 0x6f8a78],
  light: { sun: 2.5, hemi: 0.55, env: 0.9, exp: 1.0 },
  h, cx, water, goldN: 3, fishView: 62,
  crashText: { hus: 'Au! Rett i husveggen.', kai: 'Au! Rett i kaikanten.', baat: 'Au! Rett i båten.', ferje: 'Au! Pass deg for ferja!', stolpe: 'Au! Rett i lyktestolpen.', disk: 'Au! Rett i disken.' }
};

// ---------- teksturer ----------
const tex = (w, ht, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = ht; draw(c.getContext('2d'), w, ht); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; };
const rgba = (a) => `rgba(0,0,0,${a})`;
function boards(x, w, H, step, vert = true) { for (let i = 0; i < (vert ? w : H); i += step) { x.fillStyle = rgba(0.16); vert ? x.fillRect(i, 0, 2, H) : x.fillRect(0, i, w, 2); x.fillStyle = 'rgba(255,255,255,0.07)'; vert ? x.fillRect(i + 3, 0, 3, H) : x.fillRect(0, i + 3, w, 3); } for (let i = 0; i < 700; i++) { x.fillStyle = rgba(0.03 + tg() * 0.05); vert ? x.fillRect(tg() * w, tg() * H, 1, 5 + tg() * 18) : x.fillRect(tg() * w, tg() * H, 5 + tg() * 18, 1); } }
function drawWin(x, px, py, ww, wh, trim) {
  x.fillStyle = trim; x.fillRect(px - ww / 2 - 5, py - wh / 2 - 5, ww + 10, wh + 10);
  const g = x.createLinearGradient(0, py - wh / 2, 0, py + wh / 2); g.addColorStop(0, '#1d3247'); g.addColorStop(1, '#5a86a6');
  x.fillStyle = g; x.fillRect(px - ww / 2, py - wh / 2, ww, wh);
  x.fillStyle = trim; x.fillRect(px - 2, py - wh / 2, 4, wh); x.fillRect(px - ww / 2, py - 2, ww, 4);
  x.fillStyle = 'rgba(255,255,255,0.35)'; x.fillRect(px - ww / 2 + 3, py - wh / 2 + 3, Math.max(2, ww / 2 - 6), 5);
}
// gavlfasaden: formen er 1 bred og 1 høy, veggen går til 0,62 av høyden og gavlen opp til 1 (lerretet er 256 x 512)
function bryggeTex(col, trim) {
  return tex(256, 512, (x, w, H) => {
    x.fillStyle = col; x.fillRect(0, 0, w, H); boards(x, w, H, 11);
    const ey = 195;
    x.fillStyle = trim; x.fillRect(0, ey - 6, w, 9); x.fillRect(0, ey, 8, H - ey); x.fillRect(w - 8, ey, 8, H - ey);
    [250, 335].forEach(py => [62, 128, 194].forEach(px => drawWin(x, px, py, 30, 42, trim)));
    x.fillStyle = trim; x.fillRect(95, 410, 66, 102); x.fillStyle = '#4a2e1c'; x.fillRect(102, 417, 52, 95); x.fillStyle = rgba(0.3); for (let i = 0; i < 6; i++) x.fillRect(104 + i * 9, 417, 2, 95); x.fillStyle = '#e0b040'; x.fillRect(142, 462, 5, 5);
    drawWin(x, 46, 445, 34, 40, trim); drawWin(x, 210, 445, 34, 40, trim);
    // loftsluke med heisebjelke, og et rundt vindu øverst
    x.fillStyle = trim; x.fillRect(103, 98, 50, 70); x.fillStyle = '#3a2416'; x.fillRect(109, 104, 38, 64); x.fillStyle = 'rgba(255,255,255,0.14)'; x.fillRect(127, 104, 2, 64);
    x.beginPath(); x.arc(128, 62, 13, 0, 7); x.fillStyle = trim; x.fill(); x.beginPath(); x.arc(128, 62, 8, 0, 7); x.fillStyle = '#25384a'; x.fill();
  });
}
// veggene mot smauene: bordkledning og små vinduer (lerretets x er høyden på veggen)
function sideTex(col, trim) {
  const t = tex(256, 256, (x, w, H) => { x.fillStyle = col; x.fillRect(0, 0, w, H); boards(x, w, H, 12, false); x.save(); [[90, 70], [175, 70], [90, 190], [175, 190]].forEach(([px, py]) => { x.save(); x.translate(px, py); x.rotate(-PI / 2); drawWin(x, 0, 0, 26, 30, trim); x.restore(); }); x.restore(); });
  t.repeat.set(1 / 0.62, 3); return t;
}
// murhusene på Strandkaien: fire etasjer med vinduer og butikkvinduer nederst
function murTex(col, trim) {
  return tex(256, 256, (x, w, H) => {
    x.fillStyle = col; x.fillRect(0, 0, w, H);
    for (let i = 0; i < 500; i++) { x.fillStyle = `rgba(90,80,60,${tg() * 0.05})`; x.fillRect(tg() * w, tg() * H, 3 + tg() * 14, 1 + tg() * 3); }
    x.fillStyle = rgba(0.12); x.fillRect(0, 0, w, 10); x.fillStyle = trim; x.fillRect(0, 10, w, 4); x.fillRect(0, 196, w, 5);
    [40, 88, 136, 180].forEach((py, k) => { if (k === 3) return; [26, 77, 128, 179, 230].forEach(px => { drawWin(x, px, py, 22, 30, trim); x.fillStyle = trim; x.fillRect(px - 17, py - 21, 34, 3); }); });
    x.fillStyle = '#e9e4da'; x.fillRect(0, 201, w, 55);
    [[14, 80], [92, 72], [176, 66]].forEach(([px, ww], k) => { x.fillStyle = ['#2f5d8a', '#9a3b2c', '#3b6a4a'][k]; x.fillRect(px, 205, ww, 9); x.fillStyle = '#1e3346'; x.fillRect(px + 4, 218, ww - 8, 34); x.fillStyle = 'rgba(255,255,255,0.25)'; x.fillRect(px + 8, 221, 10, 26); });
    x.fillStyle = '#5a3a24'; x.fillRect(150, 214, 20, 42);
  });
}
// festningen: grå steinblokker med høye buevinduer
function stoneDraw(x, w, H) { x.fillStyle = '#8f8c84'; x.fillRect(0, 0, w, H); for (let y = 0, k = 0; y < H; y += 18, k++) for (let i = -(k % 2) * 16; i < w; i += 32) { const v = 118 + tg() * 48; x.fillStyle = `rgb(${v},${v - 3},${v - 10})`; x.fillRect(i + 1, y + 1, 30, 16); } }
const stoneT = tex(256, 256, (x, w, H) => stoneDraw(x, w, H)), stoneVT = tex(256, 256, (x, w, H) => { x.save(); x.translate(w, 0); x.rotate(PI / 2); stoneDraw(x, H, w); x.restore(); }); // stoneVT: for sideveggene, der høyden går langs x
const hallT = tex(256, 512, (x, w, H) => { stoneDraw(x, w, H); const arch = (px, py, ww, wh) => { x.fillStyle = '#d8d2c4'; x.beginPath(); x.roundRect(px - ww / 2 - 5, py - wh / 2 - 5, ww + 10, wh + 10, [ww / 2 + 5, ww / 2 + 5, 0, 0]); x.fill(); x.fillStyle = '#22303c'; x.beginPath(); x.roundRect(px - ww / 2, py - wh / 2, ww, wh, [ww / 2, ww / 2, 0, 0]); x.fill(); }; [64, 128, 192].forEach(px => { arch(px, 300, 22, 66); arch(px, 410, 22, 60); }); arch(128, 150, 26, 60); arch(128, 470, 40, 84); });
const cobT = tex(256, 256, (x, w, H) => { x.fillStyle = '#6f6a62'; x.fillRect(0, 0, w, H); for (let y = 0, k = 0; y < H; y += 16, k++) for (let i = -(k % 2) * 8; i < w; i += 16) { const v = 128 + tg() * 46; x.fillStyle = `rgb(${v},${v - 5},${v - 12})`; x.beginPath(); x.roundRect(i + 1, y + 1, 14, 14, 4); x.fill(); } });
const tileT = tex(128, 128, (x, w, H) => { x.fillStyle = '#ffffff'; x.fillRect(0, 0, w, H); for (let i = 0; i < w; i += 16) { const g = x.createLinearGradient(i, 0, i + 16, 0); g.addColorStop(0, rgba(0.45)); g.addColorStop(0.25, rgba(0)); g.addColorStop(1, rgba(0.18)); x.fillStyle = g; x.fillRect(i, 0, 16, H); for (let j = (i / 16 % 2) * 8; j < H; j += 16) { x.fillStyle = rgba(0.12 + tg() * 0.1); x.fillRect(i, j, 16, 2); } } });
const plankT = tex(256, 256, (x, w, H) => { x.fillStyle = '#a97b4c'; x.fillRect(0, 0, w, H); for (let i = 0; i < w; i += 21) { const v = tg(); x.fillStyle = `rgba(${v > 0.5 ? '255,230,180' : '60,30,10'},${0.05 + tg() * 0.14})`; x.fillRect(i, 0, 21, H); x.fillStyle = rgba(0.45); x.fillRect(i, 0, 2, H); for (let k = 0; k < 14; k++) { x.fillStyle = rgba(0.05 + tg() * 0.08); x.fillRect(i + 3 + tg() * 16, tg() * H, 1, 10 + tg() * 50); } const j = tg() * H; x.fillStyle = rgba(0.4); x.fillRect(i, j, 21, 2); } }); // planker
const stripeT = (a, b, n = 8) => tex(128, 128, (x, w, H) => { x.fillStyle = a; x.fillRect(0, 0, w, H); x.fillStyle = b; for (let i = 0; i < n; i += 2) x.fillRect(i * w / n, 0, w / n, H); });

// ---------- felles geometrier ----------
const GB = { ex: 0.62 };
const gableG = (() => { const s = new THREE.Shape(); s.moveTo(-0.5, 0); s.lineTo(0.5, 0); s.lineTo(0.5, GB.ex); s.lineTo(0, 1); s.lineTo(-0.5, GB.ex); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }); g.translate(0, 0, -1); g.rotateY(PI / 2); return g; })(); // fronten peker mot +x, huset går bakover
const roofG = (() => { const s = new THREE.Shape(); [[-0.57, 0.567], [0, 1.0], [0.57, 0.567], [0.57, 0.602], [0, 1.035], [-0.57, 0.602]].forEach(([a, b], i) => i ? s.lineTo(a, b) : s.moveTo(a, b)); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: 1.05, bevelEnabled: false }); g.translate(0, 0, -1.025); g.rotateY(PI / 2); return g; })();
const boxG = new THREE.BoxGeometry(1, 1, 1); boxG.translate(0, 0.5, 0);
const hipG = (() => { const g = new THREE.ConeGeometry(Math.SQRT1_2, 1, 4, 1); g.rotateY(PI / 4); g.translate(0, 0.5, 0); return g; })();

// ---------- figurer og båter ----------
const taper = z => z > 0 ? 1 - 0.6 * z * z : 1; // spiss baug mot +z
function mkHull(W, dep, L, mat) {
  const geo = new THREE.SphereGeometry(1, 28, 12, 0, PI * 2, PI / 2, PI / 2), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * taper(p.getZ(i)));
  geo.computeVertexNormals(); const m = new THREE.Mesh(geo, mat); m.scale.set(W, dep, L); m.castShadow = m.receiveShadow = true; return m;
}
function mkDeck(W, L, mat) {
  const g = new THREE.CircleGeometry(1, 36); g.rotateX(-PI / 2); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * taper(p.getZ(i)));
  const m = new THREE.Mesh(g, mat); m.scale.set(W * 0.97, 1, L * 0.97); m.receiveShadow = true; return m;
}
// småbåt: dekket ligger i gruppens nullpunkt, skroget stikker 1 m ned. Legg gruppen 0,5 m over vannet.
const BOAT_Y = 0.5;
function mkBoat(len, col) {
  const g = new THREE.Group(), W = len * 0.18;
  g.add(mkHull(W, 1.0, len / 2, K.Phys({ color: col, roughness: 0.4, clearcoat: 0.6, side: THREE.DoubleSide })));
  const dk = mkDeck(W, len / 2, Lam(0xffffff, { map: plankT, roughness: 0.8 })); dk.position.y = -0.08; g.add(dk);
  const wh = Lam(0xf6f3ea, { roughness: 0.5 }), cab = new THREE.Mesh(new THREE.BoxGeometry(W * 1.1, 1.1, len * 0.24), wh); cab.position.set(0, 0.5, -len * 0.14); cab.castShadow = true; g.add(cab);
  const win = new THREE.Mesh(new THREE.BoxGeometry(W * 1.12, 0.35, len * 0.25), Lam(0x24384a, { roughness: 0.2 })); win.position.set(0, 0.72, -len * 0.14); g.add(win);
  const top = new THREE.Mesh(new THREE.BoxGeometry(W * 1.25, 0.08, len * 0.28), Lam(col)); top.position.set(0, 1.08, -len * 0.14); g.add(top);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 2.4, 6), Lam(0xd8c8a0)); mast.position.set(0, 1.2, len * 0.12); g.add(mast);
  return g;
}
const seaM = K.Phys({ color: 0xe8ebee, roughness: 0.45, clearcoat: 0.4 });
function mkGull() {
  const g = new THREE.Group(), gM = Lam(0x98a2ac, { roughness: 0.7 });
  S(seaM, 0.18, 0.16, 0.42, 0, 0, 0, g); S(seaM, 0.13, 0.13, 0.13, 0, 0.1, 0.38, g); S(K.eyeM, 0.025, 0.025, 0.02, 0.08, 0.13, 0.47, g); S(K.eyeM, 0.025, 0.025, 0.02, -0.08, 0.13, 0.47, g);
  const bk = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.16, 6), Lam(0xf2b01e)); bk.rotation.x = PI / 2; bk.position.set(0, 0.08, 0.55); g.add(bk);
  const wings = [-1, 1].map(s => { const w = new THREE.Group(); w.position.x = s * 0.12; g.add(w); const a = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.03, 0.26), seaM); a.position.x = s * 0.38; w.add(a); const b = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.025, 0.2), gM); b.position.set(s * 0.95, 0, -0.04); w.add(b); return w; });
  return { g, wings };
}
// Sigurd Sel: prikkete pels, kjempestore øyne, stripete forkle og sixpence
function mkSeal() {
  const g = new THREE.Group();
  const spotT = K.drawTex(128, (x, s) => { x.fillStyle = '#9a9790'; x.fillRect(0, 0, s, s); for (let i = 0; i < 110; i++) { x.fillStyle = `rgba(48,46,42,${0.25 + tg() * 0.4})`; x.beginPath(); x.ellipse(tg() * s, tg() * s, 2 + tg() * 5, 2 + tg() * 4, tg() * 3, 0, 7); x.fill(); } }, true, [2, 2]);
  const fur = K.Phys({ color: 0xffffff, map: spotT, roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.3, sheen: 0.4, sheenColor: 0xd8d8d8 });
  const light = K.Phys({ color: 0xcfc8ba, roughness: 0.45, clearcoat: 0.5 });
  const eyeMat = K.Phys({ color: 0x010101, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.04 }), whM = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  S(fur, 0.68, 0.95, 0.6, 0, 0.92, 0, g); S(light, 0.5, 0.68, 0.32, 0, 0.88, 0.34, g);
  [-1, 1].forEach(s => { const f = S(fur, 0.36, 0.09, 0.22, s * 0.32, 0.08, -0.5, g); f.rotation.y = s * 0.6; });
  const arms = [-1, 1].map(s => { const a = new THREE.Group(); a.position.set(s * 0.56, 1.3, 0.15); g.add(a); S(fur, 0.13, 0.46, 0.22, 0, -0.38, 0, a); a.rotation.set(-0.5, 0, s * 0.25); return a; });
  const head = new THREE.Group(); head.position.y = 1.78; g.add(head);
  S(fur, 0.52, 0.47, 0.5, 0, 0.32, 0, head); S(light, 0.29, 0.21, 0.25, 0, 0.18, 0.38, head);
  S(K.Phys({ color: 0x1a1412, roughness: 0.25, clearcoat: 1 }), 0.1, 0.065, 0.06, 0, 0.29, 0.62, head);
  const eyes = [-1, 1].map(s => { const e = new THREE.Group(); e.position.set(s * 0.22, 0.46, 0.38); head.add(e); S(eyeMat, 0.15, 0.17, 0.1, 0, 0, 0, e); S(whM, 0.055, 0.055, 0.03, -0.055, 0.06, 0.085, e); S(whM, 0.025, 0.025, 0.02, 0.05, -0.05, 0.09, e); return e; });
  const wp = []; [-1, 1].forEach(s => wp.push(s * 0.14, 0.2, 0.58, s * 0.5, 0.26, 0.52, s * 0.14, 0.16, 0.58, s * 0.5, 0.12, 0.52, s * 0.14, 0.12, 0.57, s * 0.45, 0.0, 0.5));
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3)); head.add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: 0x3a3430 })));
  const apM = K.Phys({ color: 0xffffff, map: stripeT('#f7f7f2', '#2f5d9a'), roughness: 0.7, side: THREE.DoubleSide });
  const apr = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 14, PI * 0.18, PI * 0.64, 0.95, 1.6), apM); apr.scale.set(0.75, 1.0, 0.72); apr.position.y = 0.92; apr.castShadow = true; g.add(apr);
  const capM = K.Phys({ color: 0x34506e, roughness: 0.9, sheen: 1, sheenColor: 0x9ab4d8, bumpMap: K.TX.knit, bumpScale: 1.2 });
  const cd = new THREE.Mesh(new THREE.SphereGeometry(1, 22, 10, 0, PI * 2, 0, PI / 2), capM); cd.scale.set(0.55, 0.3, 0.54); cd.position.set(0, 0.6, -0.05); cd.rotation.x = -0.08; cd.castShadow = true; head.add(cd);
  const cb = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.035, 20, 1, false, -PI / 2, PI), capM); cb.position.set(0, 0.73, 0.36); cb.scale.z = 0.8; cb.rotation.x = -0.02; head.add(cb);
  return { g, head, arms, eyes };
}

// ---------- tilstand ----------
const B = { toss: [], gulls: [], perch: [], stallFish: [] };
const Q = { met: false, game: false, done: false, won: false, n: 0, caught: 0, t: 0, next: 0, swing: 0, away: true, fin: 0 };
lv._dbg = { B, Q }; // for testing
const N_TOSS = 15, N_WIN = 10;

// ---------- bygging ----------
lv.build = function (grp) {
  const M4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  const put = (im, i, x, y, z, ry, sx, sy, sz) => { q.setFromAxisAngle(UP, ry); im.setMatrixAt(i, M4.compose(v.set(x, y, z), q, sc.set(sx, sy, sz))); };
  const obs = (x, z, rad, top, kind, bot) => lv.obs.push({ x, z, r: rad, top, kind, bot });
  const plat = (x, z, rad, top) => { const p = { x, z, r: rad, top }; lv.plats.push(p); return p; };
  const row = (x, D0, D1, R, kind = 'hus', top = 20) => { for (let D = D0; D <= D1; D += R * 0.62) obs(x, -D, R, top, kind); }; // sammenhengende vegg av store sirkler

  // terreng i fire deler, så kaikantene blir helt loddrette
  {
    const C = { g1: [0.42, 0.58, 0.26], g2: [0.56, 0.62, 0.3], pave: [0.56, 0.54, 0.5], pave2: [0.48, 0.47, 0.45], r1: [0.4, 0.39, 0.37], r2: [0.55, 0.52, 0.47], bed: [0.36, 0.4, 0.34], bed2: [0.22, 0.28, 0.28] };
    const mix = (a, b, t) => a.map((c, k) => c + (b[k] - c) * t);
    const tM = K.terrainM({ detail: 0.8, bump: 2 });
    const piece = (x0, x1, D0, D1, step, hfn, sea) => {
      const nj = Math.round((x1 - x0) / step), ni = Math.round((D1 - D0) / step);
      const m = K.grid(ni, nj, (u, vv) => [x0 + (x1 - x0) * u, -(D0 + (D1 - D0) * vv)], hfn, 0, tM, grp);
      const P = m.geometry.attributes.position, N = m.geometry.attributes.normal, col = new Float32Array(P.count * 3), spl = new Float32Array(P.count * 4);
      for (let i = 0; i < P.count; i++) {
        const x = P.getX(i), y = P.getY(i), z = P.getZ(i), n = 0.5 + 0.5 * Math.sin(x * 0.7 + z * 0.45) * Math.sin(z * 0.9 - x * 0.3);
        let c, s;
        if (sea) { c = mix(C.bed, C.bed2, n); s = [0, 0, 1, 0]; }
        else if (y < QY + 0.2) { c = mix(C.pave, C.pave2, n); s = [0, 0.4, 0, 0.6]; }
        else { c = mix(C.g1, C.g2, n); s = [1, 0, 0, 0]; const st = SM(0.66, 0.5, N.getY(i)) * 0.85; c = mix(c, mix(C.r1, C.r2, n), st); s = [1 - st, 0, 0, st]; }
        col.set(c.map(K.lin), i * 3); spl.set(s, i * 4);
      }
      m.geometry.setAttribute('color', new THREE.BufferAttribute(col, 3)); m.geometry.setAttribute('splat', new THREE.BufferAttribute(spl, 4));
    };
    piece(XL, XR, -150, TORG, 2, bed, true);
    piece(-150, XL, -150, 430, 2, h); piece(XR, 150, -150, 430, 2, h); piece(XL, XR, TORG, 430, 2, h);
  }
  // kaiene: brostein på toppen og store steinblokker ned i vannet
  {
    const wallM = (u, vv) => Lam(0xffffff, { map: K.rep(stoneT, u, vv), bumpMap: K.rep(stoneT, u, vv), bumpScale: 1.5, roughness: 0.95 });
    const paveM = (u, vv) => Lam(0xffffff, { map: K.rep(cobT, u, vv), bumpMap: K.rep(cobT, u, vv), bumpScale: 1.2, roughness: 0.9 });
    const quay = (x0, x1, D0, D1, f, side, pu, pv) => { // f: hvilken sideflate som vender mot vannet
      const g = new THREE.BoxGeometry(x1 - x0, 6, D1 - D0), mats = [0, 1, 2, 3, 4, 5].map(k => k === 2 ? paveM(pu, pv) : k === f ? side : wallM(1, 1));
      const m = new THREE.Mesh(g, mats); m.position.set((x0 + x1) / 2, QY + 0.02 - 3, -(D0 + D1) / 2); m.receiveShadow = true; grp.add(m);
    };
    quay(XL - 5, XL, -150, TORG + 40, 0, wallM(110, 1.5), 1.6, 150);
    quay(XR, XR + 5, -150, TORG + 40, 1, wallM(110, 1.5), 1.6, 150);
    quay(XL, XR, TORG, TORG + 40, 4, wallM(8.5, 1.5), 11, 13);
    // kantstein langs vannet
    const curb = Lam(0xcfcabf, { roughness: 0.8 });
    [[XL - 0.2, 0.4, TORG + 150, TORG / 2 - 75], [XR + 0.2, 0.4, TORG + 150, TORG / 2 - 75]].forEach(([x, w, l, D]) => { const c = new THREE.Mesh(new THREE.BoxGeometry(w, 0.16, l), curb); c.position.set(x, QY + 0.05, -D); c.receiveShadow = true; grp.add(c); });
    const c3 = new THREE.Mesh(new THREE.BoxGeometry(XR - XL, 0.16, 0.4), curb); c3.position.set((XL + XR) / 2, QY + 0.05, -(TORG + 0.2)); grp.add(c3);
  }
  // vannet i Vågen
  {
    const wN = K.rep(K.TX.waterN, 8, 70); B.waterN = wN;
    const wM = K.Phys({ color: 0x2b6f80, roughness: 0.08, specularIntensity: 0.75, envMapIntensity: 0.8, ior: 1.33, clearcoat: 0.4, clearcoatRoughness: 0.12, normalMap: wN, normalScale: new THREE.Vector2(0.4, 0.4), transparent: true, opacity: 0.84, side: THREE.DoubleSide });
    const g = new THREE.PlaneGeometry(XR - XL, TORG + 150, 4, 40); g.rotateX(-PI / 2); g.translate((XL + XR) / 2, 0, -(TORG - 150) / 2);
    const m = new THREE.Mesh(g, wM); m.receiveShadow = true; grp.add(m);
  }

  // ---------- Bryggen: gavlhus i tre, to og to, med smau imellom ----------
  const PAL = [['#b23a2c', '#f2ece0'], ['#e0a53a', '#ffffff'], ['#f0e8d8', '#7a2a1e'], ['#d4732e', '#f6efe2'], ['#8c3a2a', '#f0e2c8'], ['#e6c458', '#ffffff']];
  const ORD = [0, 1, 2, 0, 3, 1, 4, 2, 0, 5, 3, 0, 2, 1, 4, 0, 5, 3, 2, 0, 1, 4, 3, 0, 2, 5];
  const houses = [], fx = XL - 5, alleys = [];
  let D = 27, k = 0;
  for (; k < 14; k++) { const w = r(4.7, 5.8); houses.push({ D: D + w / 2, w, H: r(10, 12.5), dep: 15, x: fx + r(-0.25, 0.2), c: ORD[k] }); D += w; if (k % 2 === 1 && k < 13) { alleys.push({ D: D + 1.2, w: 2.4 }); D += 2.4; } }
  const D_HANSA = D + 1; // et stort, hvitt steinhus
  for (D = 150; D < 203; k++) { const w = r(4.8, 6.2); houses.push({ D: D + w / 2, w, H: r(9.5, 12.5), dep: 14, x: fx + r(-0.25, 0.2), c: ORD[k % ORD.length], row: true }); D += w; }
  houses.forEach(b => {
    if (b.row) return;
    const R = b.w / 2 - 0.1;
    for (let dx = R; dx < b.dep - 0.4; dx += R * 0.85) obs(b.x - dx, -b.D, R, b.H, 'hus');
    obs(b.x - b.dep + R, -b.D, R, b.H, 'hus');
    [-1, 1].forEach(s => { obs(b.x - 0.65, -b.D + s * (b.w / 2 - 0.65), 0.65, b.H, 'hus'); obs(b.x - b.dep + 0.65, -b.D + s * (b.w / 2 - 0.65), 0.65, b.H, 'hus'); });
  });
  row(fx - 7.4, 152, 203, 7.4);
  {
    const roofM = [Lam(0x8f3d2b, { map: K.rep(tileT, 3, 6), roughness: 0.75 }), Lam(0x4a4c52, { map: K.rep(tileT, 3, 6), roughness: 0.75 })];
    PAL.forEach(([col, trim], c) => {
      const hs = houses.filter(b => b.c === c); if (!hs.length) return;
      const im = K.inst(gableG, [Lam(0xffffff, { map: bryggeTex(col, trim), roughness: 0.8 }), Lam(0xffffff, { map: sideTex(col, trim), roughness: 0.85 })], hs.length, grp);
      hs.forEach((b, i) => put(im, i, b.x, QY, -b.D, 0, b.dep, b.H, b.w));
    });
    const rf = roofM.map((m, j) => { const hs = houses.filter((b, i) => i % 4 === 3 ? j === 1 : j === 0); const im = K.inst(roofG, m, hs.length, grp); hs.forEach((b, i) => put(im, i, b.x, QY, -b.D, 0, b.dep, b.H, b.w)); return im; });
    const beam = K.inst(new THREE.BoxGeometry(1, 1, 1), Lam(0x3a2616, { roughness: 0.9 }), houses.length, grp);
    houses.forEach((b, i) => put(beam, i, b.x + 0.4, QY + b.H * 0.9, -b.D, 0, 1.2, 0.22, 0.22));
    // tregolv i smauene
    const planks = K.inst(new THREE.BoxGeometry(1, 1, 1), Lam(0xd8b890, { map: K.rep(plankT, 5, 1), roughness: 0.85 }), alleys.length, grp);
    alleys.forEach((a, i) => put(planks, i, fx - 8, QY + 0.02, -a.D, 0, 16, 0.06, a.w + 0.4));
    // gullfisk innerst i det tredje smauet
    const a = alleys[2]; K.fish(lv, fx - 13.5, -a.D, QY + 1.0, 'gull', grp);
    for (let i = 0; i < 4; i++) K.fish(lv, fx - 3 - i * 2.6, -alleys[4].D, QY + 0.8, 'fisk', grp);
  }

  // ---------- murhusene på Strandkaien, og rundt Torget ----------
  {
    const MC = [['#f1ece1', '#ffffff'], ['#efdcae', '#ffffff'], ['#e7cfc0', '#ffffff'], ['#dde2e6', '#ffffff'], ['#f3e6c7', '#b8a070']];
    const mur = [];
    let i = 0;
    const line = (D0, D1, front, s) => { for (let DD = D0; DD < D1 - 5;) { const w = Math.min(r(9, 13), D1 - DD); mur.push({ x: front - s * 6.2, D: DD + w / 2, w, H: r(11, 17), dep: 12.4, c: i++ % MC.length }); DD += w; } };
    line(24, 330, XR + 5, -1); row(XR + 5 + 8, 26, 330, 8);
    line(D_HANSA, 146, fx, 1); row(fx - 8, D_HANSA + 4, 146, 8);
    line(206, 330, fx, 1); row(fx - 8, 210, 330, 8);
    // bak Torget
    for (let x = -46; x < 52;) { const w = r(9, 13); mur.push({ x: x + w / 2, D: 340, w: 12.4, H: r(12, 17), dep: w, c: i++ % MC.length }); x += w; }
    MC.forEach(([col, trim], c) => { const ms = mur.filter(m => m.c === c), im = K.inst(boxG, Lam(0xffffff, { map: murTex(col, trim), roughness: 0.9 }), ms.length, grp); im.castShadow = false; ms.forEach((m, j) => put(im, j, m.x, QY, -m.D, 0, m.dep, m.H, m.w)); }); // ingen skygge: de lange skyggene ble kuttet rett av på vannet
    const rM = [Lam(0x5a5e66, { map: K.rep(tileT, 4, 4), roughness: 0.75 }), Lam(0x9a4632, { map: K.rep(tileT, 4, 4), roughness: 0.75 })];
    rM.forEach((m, j) => { const ms = mur.filter((b, n) => (n % 3 === 1) === (j === 1)), im = K.inst(hipG, m, ms.length, grp); im.castShadow = false; ms.forEach((b, n) => put(im, n, b.x, QY + b.H, -b.D, 0, b.dep + 0.5, 3.2, b.w + 0.5)); });
  }

  // ---------- festningen ved innseilingen ----------
  {
    const hall = new THREE.Mesh(gableG, [Lam(0xffffff, { map: hallT, roughness: 0.95 }), Lam(0xffffff, { map: K.rep(stoneVT, 6, 6), roughness: 0.95 })]);
    hall.position.set(fx - 1, QY, -11); hall.scale.set(20, 17, 12); hall.castShadow = hall.receiveShadow = true; grp.add(hall);
    const hr = new THREE.Mesh(roofG, Lam(0x4e525a, { map: K.rep(tileT, 4, 10), roughness: 0.75 })); hr.position.copy(hall.position); hr.scale.copy(hall.scale); hr.castShadow = true; grp.add(hr);
    row(fx - 9, 8, 15, 6.6);
    const tw = new THREE.Mesh(boxG, Lam(0xffffff, { map: K.rep(stoneT, 2, 4), bumpMap: K.rep(stoneT, 2, 4), bumpScale: 1.5, roughness: 0.95 })); tw.position.set(fx - 6, QY, 8); tw.scale.set(9, 17, 9); tw.castShadow = true; grp.add(tw);
    const tr = new THREE.Mesh(hipG, Lam(0x4e525a, { map: K.rep(tileT, 3, 3), roughness: 0.75 })); tr.position.set(fx - 6, QY + 17, 8); tr.scale.set(10, 7, 10); tr.castShadow = true; grp.add(tr);
    const wM = new THREE.MeshStandardMaterial({ color: 0x202c36, roughness: 0.3 });
    [[4.5, 5, 0], [4.5, 9, 0], [4.5, 13, 0], [-4.5, 9, 0]].forEach(([dx, y, dz]) => { const w = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.5, 0.7), wM); w.position.set(fx - 6 + dx, QY + y, 8 + dz); grp.add(w); });
    obs(fx - 6, 8, 6, 24, 'hus'); obs(fx - 2.2, 5.2, 1.4, 24, 'hus'); obs(fx - 2.2, 10.8, 1.4, 24, 'hus');
    // flagg på tårnet
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 5, 6), Lam(0xf4f4f0)); pole.position.set(fx - 6, QY + 26, 8); grp.add(pole);
    const fT = tex(220, 160, (x, w, H) => { x.fillStyle = '#ba0c2f'; x.fillRect(0, 0, w, H); x.fillStyle = '#fff'; x.fillRect(60, 0, 40, H); x.fillRect(0, 60, w, 40); x.fillStyle = '#00205b'; x.fillRect(70, 0, 20, H); x.fillRect(0, 70, w, 20); });
    const fG = new THREE.PlaneGeometry(2.6, 1.9, 12, 1); fG.translate(1.3, 0, 0);
    B.flag = new THREE.Mesh(fG, new THREE.MeshStandardMaterial({ map: fT, side: THREE.DoubleSide, roughness: 0.8 })); B.flag.position.set(fx - 6, QY + 27.6, 8); grp.add(B.flag);
    B.flagX = fG.attributes.position.array.slice();
  }

  // ---------- seilskuta med landgang ----------
  {
    const g = new THREE.Group(); g.position.set(SHIP.x, SHIP.deck, -SHIP.D); grp.add(g); B.ship = g;
    const hullT = tex(16, 256, (x, w, H) => { const b = (v0, v1, c) => { x.fillStyle = c; x.fillRect(0, (1 - v1) * H, w, (v1 - v0) * H); }; b(0, 0.315, '#7a1f1a'); b(0.315, 0.5, '#18222e'); b(0.425, 0.455, '#f4efe2'); b(0.5, 1, '#18222e'); });
    g.add(mkHull(SHIP.W, 4, SHIP.L, K.Phys({ color: 0xffffff, map: hullT, roughness: 0.4, clearcoat: 0.5, side: THREE.DoubleSide })));
    const dk = mkDeck(SHIP.W, SHIP.L, Lam(0xffffff, { map: plankT, roughness: 0.8 })); dk.position.y = -0.04; g.add(dk);
    const rail = [], N = 40; for (let i = 0; i <= N; i++) { const a = i / N * PI * 2, z = Math.cos(a), x = Math.sin(a) * taper(z); rail.push(new THREE.Vector3(x * SHIP.W * 0.98, 0.85, z * SHIP.L * 0.98)); }
    const rM = Lam(0x7a4a26, { roughness: 0.6 }); g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rail, true), 90, 0.07, 6, true), rM));
    const posts = K.inst(new THREE.CylinderGeometry(0.05, 0.05, 0.85, 5), rM, N, g); for (let i = 0; i < N; i++) put(posts, i, rail[i].x, 0.42, rail[i].z, 0, 1, 1, 1);
    const mM = Lam(0xb5813f, { roughness: 0.6 }), sailM = Lam(0xf6f0e0, { roughness: 0.9 });
    const rope = [];
    [[9, 22], [0.5, 25], [-9, 20]].forEach(([z, ht], mi) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.26, ht, 10), mM); m.position.set(0, ht / 2, z); m.castShadow = true; g.add(m);
      const yards = mi === 2 ? [[9, 6.5], [13, 5]] : [[7.5, 9], [11.5, 7.5], [15.5, 6], [19, 4.4]];
      yards.forEach(([y, len]) => { if (y > ht - 1) return; const yd = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, len, 6), mM); yd.rotation.z = PI / 2; yd.position.set(0, y, z + 0.2); g.add(yd); S(sailM, len * 0.45, 0.24, 0.26, 0, y - 0.2, z + 0.25, g); });
      [-1, 1].forEach(s => { for (let d = -1.6; d <= 1.6; d += 1.6) rope.push(0, ht * 0.8, z, s * 3.4 * taper(Math.max(0, z / SHIP.L)), 0.85, z + d); });
      rope.push(0, ht - 0.5, z, 0, ht * 0.6, z + (mi < 2 ? 8 : -6));
      obs(SHIP.x, -SHIP.D + z, 0.35, 40, 'stolpe');
    });
    const bow = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.16, 7, 8), mM); bow.position.set(0, 1.4, SHIP.L + 2.2); bow.rotation.x = PI / 2 - 0.3; g.add(bow);
    rope.push(0, 2.4, SHIP.L + 5.3, 0, 21, 9, 0, 1.6, SHIP.L + 3, 0, 15, 9);
    const rg2 = new THREE.BufferGeometry(); rg2.setAttribute('position', new THREE.Float32BufferAttribute(rope, 3)); g.add(new THREE.LineSegments(rg2, new THREE.LineBasicMaterial({ color: 0x3a3028 })));
    const pen = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.5), new THREE.MeshStandardMaterial({ color: 0xd62f2f, side: THREE.DoubleSide })); pen.position.set(0.8, 25.3, 0.5); g.add(pen);
    // dekk (plattformer) og skrog (hindre)
    for (let z = -SHIP.L + 1.2; z <= SHIP.L - 1.4; z += 1.5) { const Z = z / SHIP.L, hw = SHIP.W * Math.sqrt(1 - Z * Z) * taper(Z); for (const x of [-2.2, 0, 2.2]) if (Math.abs(x) < hw - 0.4 || x === 0) plat(SHIP.x + x, -SHIP.D + z, 1.25, SHIP.deck); }
    for (let i = 0; i < 44; i++) { const a = i / 44 * PI * 2, z = Math.cos(a), x = Math.sin(a) * taper(z); const wx = x * SHIP.W * 0.8, wz = z * SHIP.L * 0.94; if (wx < 0 && Math.abs(wz - 2) < 1.4) continue; obs(SHIP.x + wx, -SHIP.D + wz, 0.75, SHIP.deck + 0.05, 'baat', -3); }
    // landgangen fra kaia
    const gx0 = XL - 1.6, gx1 = SHIP.x - SHIP.W + 0.9, gD = SHIP.D - 2, n = 10, len = Math.hypot(gx1 - gx0, SHIP.deck - QY), ang = Math.atan2(SHIP.deck - QY, gx1 - gx0);
    for (let i = 0; i <= n; i++) plat(gx0 + (gx1 - gx0) * i / n, -gD, 0.6, QY + (SHIP.deck - QY) * Math.min(1, i / (n - 1)));
    const lg = new THREE.Group(); lg.position.set((gx0 + gx1) / 2, (QY + SHIP.deck) / 2, -gD); lg.rotation.z = ang; grp.add(lg);
    const lb = new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, 1.1), Lam(0xd8b890, { map: K.rep(plankT, 2, 1), roughness: 0.85 })); lb.position.y = -0.02; lb.castShadow = true; lg.add(lb);
    [-0.5, 0.5].forEach(z => { const b = new THREE.Mesh(new THREE.BoxGeometry(len, 0.05, 0.05), rM); b.position.set(0, 0.75, z); lg.add(b); for (let i = 0; i < 5; i++) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.75, 0.05), rM); p.position.set(-len / 2 + 0.1 + i * (len - 0.2) / 4, 0.38, z); lg.add(p); } });
    K.fish(lv, SHIP.x, -SHIP.D + SHIP.L - 3, SHIP.deck + 1.0, 'gull', grp);
    for (let i = 0; i < 4; i++) K.fish(lv, SHIP.x + (i % 2 ? 1.2 : -1.2), -SHIP.D + 5 - i * 3.2, SHIP.deck + 0.8, 'fisk', grp);
  }

  // ---------- småbåter, flytebrygge og ferje ----------
  B.boats = [];
  const boat = (x, DD, len, col, ry = 0) => { const b = mkBoat(len, col); b.position.set(x, BOAT_Y, -DD); b.rotation.y = ry; grp.add(b); for (let j = -1; j <= 1; j++) { const o = j * len * 0.28, px = x + Math.sin(ry) * o, pz = -DD + Math.cos(ry) * o; obs(px, pz, len * 0.16, BOAT_Y - 0.1, 'baat', -2); plat(px, pz, len * 0.19, BOAT_Y); } B.boats.push({ g: b, ph: rg() * 6, ry }); };
  boat(XR - 1.9, 58, 7, 0x2f6fd2); boat(XR - 1.8, 72, 6, 0xd23b2f); boat(XR - 1.9, 110, 7.5, 0x2e7a4e); boat(XL + 1.8, 128, 6, 0xf3efe4, 0.05); boat(XL + 1.8, 236, 6.5, 0xe0a030); boat(XR - 1.7, 150, 5.5, 0x8a3a8a); boat(4, 96, 6, 0xf3efe4, 2.4);
  {
    const y = 0.35, PX = XR - 2.1, D0 = 244, D1 = 262, dm = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.5, D1 - D0), Lam(0xe0c8a0, { map: K.rep(plankT, 1, 4), roughness: 0.85 }));
    dm.position.set(PX, y - 0.25, -(D0 + D1) / 2); dm.castShadow = dm.receiveShadow = true; grp.add(dm);
    for (let DD = D0 + 0.6; DD < D1; DD += 1.1) for (const o of [-1.1, 0, 1.1]) plat(PX + o, -DD, 0.95, y);
    for (let i = 0; i < 4; i++) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 2.6, 8), Lam(0x5a4632)); p.position.set(PX - 1.9, 0.3, -(D0 + 1 + i * 5.3)); grp.add(p); }
    boat(PX - 3.9, 249, 5.5, 0xd23b2f); boat(PX - 3.9, 257, 5, 0x2f6fd2);
    K.fish(lv, PX - 0.6, -(D1 - 1.5), y + 1.0, 'gull', grp);
    B.pontRamp = { x: PX, D: D0 + 2 };
  }
  {
    const g = new THREE.Group(); grp.add(g); const b = new THREE.Group(); b.rotation.y = PI / 2; g.add(b);
    b.add(mkHull(2.2, 1.4, 4.2, K.Phys({ color: 0xf4f4f0, roughness: 0.4, clearcoat: 0.6, side: THREE.DoubleSide })));
    const st = mkHull(2.23, 1.44, 4.24, K.Phys({ color: 0xd23b2f, roughness: 0.4, side: THREE.DoubleSide })); st.scale.y = 0.75; st.position.y = -0.5; b.add(st);
    const dk = mkDeck(2.2, 4.2, Lam(0xffffff, { map: plankT, roughness: 0.8 })); dk.position.y = -0.03; b.add(dk);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.3, 1.8), Lam(0xf6f3ea)); cab.position.set(1.25, 0.65, -0.4); cab.castShadow = true; b.add(cab);
    const cw = new THREE.Mesh(new THREE.BoxGeometry(1.14, 0.4, 1.84), Lam(0x24384a, { roughness: 0.2 })); cw.position.set(1.25, 0.9, -0.4); b.add(cw);
    const rf = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.1, 2.2), Lam(0xd23b2f)); rf.position.set(1.25, 1.36, -0.4); b.add(rf);
    const ty = K.inst(new THREE.TorusGeometry(0.28, 0.09, 8, 18), Lam(0x2a2a2a, { roughness: 0.9 }), 6, b); for (let i = 0; i < 6; i++) { const s = i < 3 ? -1 : 1; M4.makeRotationY(PI / 2); M4.setPosition(s * 2.2, -0.35, -2 + (i % 3) * 1.6); ty.setMatrixAt(i, M4); }
    const ob = [-2.4, 0, 2.4].map(() => { const o = { x: 0, z: -FERRY.D, r: 1.8, top: FERRY.y - 0.05, bot: -2, kind: 'ferje' }; lv.obs.push(o); return o; }), cabO = { x: 0, z: -FERRY.D - 1.25, r: 0.7, top: 2, bot: FERRY.y - 0.2, kind: 'ferje' }; lv.obs.push(cabO);
    const pl = [-3, -1, 1, 3].flatMap(o => [-0.9, 0.9].map(s => Object.assign(plat(0, -FERRY.D + s, 1.35, FERRY.y), { o })));
    B.ferry = { g, x: XL + 4.3, dir: 1, wait: 3, ob, cabO, pl };
  }
  // steintrapper ned i vannet
  // fysikken tar trinn på ca. 15 cm: usynlige små trinn under de store steintrinnene
  const ramp = (x0, z0, y0, x1, z1, y1, wx, wz) => { const n = Math.ceil((y1 - y0) / 0.11); for (let i = 0; i <= n; i++) { const t = i / n; for (const o of [-1, 0, 1]) plat(x0 + (x1 - x0) * t + o * wx, z0 + (z1 - z0) * t + o * wz, 0.62, y0 + (y1 - y0) * t); } };
  const stairs = (x, DD, s) => { const sm = Lam(0xb8b2a6, { roughness: 0.9 }); [0.65, 0.4, 0.15, -0.12].forEach((y, i) => { const px = x + s * (0.45 + i * 0.75), m = new THREE.Mesh(new THREE.BoxGeometry(0.75, y + 5, 3), sm); m.position.set(px, (y - 5) / 2, -DD); m.receiveShadow = true; grp.add(m); }); ramp(x + s * 3.1, -DD, -0.12, x - s * 0.1, -DD, QY, 0, 0.9); };
  stairs(XL, 12, 1); stairs(XL, 142, 1); stairs(XR, 40, -1); stairs(XR, 180, -1);
  [-6, 6].forEach(x => { const sm = Lam(0xb8b2a6, { roughness: 0.9 }); [0.65, 0.4, 0.15, -0.12].forEach((y, i) => { const DD = TORG - 0.45 - i * 0.75, m = new THREE.Mesh(new THREE.BoxGeometry(4, y + 5, 0.75), sm); m.position.set(x + 1, (y - 5) / 2, -DD); m.receiveShadow = true; grp.add(m); }); ramp(x + 1, -(TORG - 3.1), -0.12, x + 1, -(TORG + 0.1), QY, 1.3, 0); });
  { const p = B.pontRamp, x1 = XR + 0.3; ramp(p.x, -p.D, 0.35, x1, -p.D, QY, 0, 0.6); const len = Math.hypot(x1 - p.x, QY - 0.35), m = new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, 1.8), Lam(0xd8b890, { map: K.rep(plankT, 1, 1), roughness: 0.85 })); m.position.set((p.x + x1) / 2, (0.35 + QY) / 2 + 0.03, -p.D); m.rotation.z = Math.atan2(QY - 0.35, x1 - p.x); grp.add(m); } // rampe fra flytebrygga opp på kaia

  // ---------- lyktestolper og pullerter ----------
  {
    const spots = []; for (let DD = 16; DD < 285; DD += 18) { spots.push([XL - 1.1, DD]); if (Math.abs(DD - FERRY.D) > 4) spots.push([XR + 1.1, DD + 6]); }
    const pM = Lam(0x23292c, { roughness: 0.5 }), po = K.inst(new THREE.CylinderGeometry(0.07, 0.11, 4, 8), pM, spots.length, grp), hd = K.inst(new THREE.SphereGeometry(0.26, 14, 10), new THREE.MeshStandardMaterial({ color: 0xfff4d6, emissive: 0xffe2a0, emissiveIntensity: 0.25, roughness: 0.4 }), spots.length, grp);
    spots.forEach(([x, DD], i) => { put(po, i, x, QY + 2, -DD, 0, 1, 1, 1); put(hd, i, x, QY + 4.2, -DD, 0, 1, 1, 1); obs(x, -DD, 0.15, QY + 4, 'stolpe'); });
    const bl = K.inst(new THREE.CylinderGeometry(0.16, 0.2, 0.5, 10), pM, 56, grp); let j = 0; for (let DD = 5; DD < 285 && j < 56; DD += 10) { put(bl, j++, XL - 0.45, QY + 0.25, -DD, 0, 1, 1, 1); put(bl, j++, XR + 0.45, QY + 0.25, -DD, 0, 1, 1, 1); } bl.count = j;
    [[XL - 1.1, 52], [XL - 1.1, 124], [XR + 1.1, 94], [XR + 1.1, 202]].forEach(([x, DD]) => { const s = spots.find(p => p[0] === x && Math.abs(p[1] - DD) < 10); if (!s) return; const gl = mkGull(); gl.g.position.set(s[0], QY + 4.55, -s[1]); gl.g.rotation.y = r(0, 6); gl.wings.forEach((w, i) => { w.scale.x = 0.35; w.rotation.z = (i ? 1 : -1) * 0.2; }); grp.add(gl.g); B.perch.push(gl); });
  }
  // måker som sirkler over Vågen
  [[0, 40], [2, 130], [-2, 225], [6, 285]].forEach(([x, DD], i) => { const gl = mkGull(); grp.add(gl.g); B.gulls.push(Object.assign(gl, { cx: x, cz: -DD, R: 11 + i * 2, y: 14 + i * 1.5, ph: i * 1.9 })); });

  // ---------- Fisketorget ----------
  {
    const torg = new THREE.Group(); grp.add(torg); B.torg = torg; // skjules når oteren er langt unna
    const cols = [['#f4f4f0', '#c8342c'], ['#f4f4f0', '#2f5d9a'], ['#f4f4f0', '#2e7a4e']], wood = Lam(0xc09468, { map: plankT, roughness: 0.8 }), ice = K.Phys({ color: 0xe8f6ff, roughness: 0.25, clearcoat: 0.6 });
    const fishM = K.Phys({ color: 0xa9bcc8, metalness: 0.4, roughness: 0.3, clearcoat: 0.8 }), laksM = K.Phys({ color: 0xf08a6a, roughness: 0.4, clearcoat: 0.6 }), rekM = Lam(0xff8a70, { roughness: 0.5 });
    const fishes = [], laks = [], rek = [];
    const stall = (x, DD, w, c, main) => {
      const z = -DD, box = new THREE.Mesh(new THREE.BoxGeometry(w, 0.95, 1.5), [wood, wood, ice, wood, Lam(0xffffff, { map: K.rep(stripeT(...cols[c]), w / 2, 1) }), wood]); box.position.set(x, QY + 0.48, z); box.castShadow = box.receiveShadow = true; torg.add(box);
      for (const s of [-1, 1]) { [-1.1, 1.3].forEach(dz => { const ph = main ? 4.1 : 2.9, p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, ph, 6), Lam(0xe8e4da)); p.position.set(x + s * (w / 2 - 0.1), QY + ph / 2, z + dz); p.castShadow = true; torg.add(p); }); }
      const aw = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, 0.08, 3), Lam(0xffffff, { map: K.rep(stripeT(...cols[c]), (w + 0.6) / 1.6, 1) })); aw.position.set(x, QY + (main ? 4.15 : 2.85), z + (main ? -0.2 : 0.25)); aw.rotation.x = main ? 0.1 : 0.2; aw.castShadow = true; torg.add(aw);
      for (let i = 0; i < w * 3.2; i++) { const fx2 = x - w / 2 + 0.3 + rg() * (w - 0.6), fz = z - 0.5 + rg() * 1.0; (i % 3 === 0 ? laks : fishes).push([fx2, QY + 1.02, fz, rg() * 0.6 - 0.3]); }
      for (let i = 0; i < w * 10; i++) rek.push([x + w / 2 - 0.9 + rg() * 0.7, QY + 1.02 + rg() * 0.12, z - 0.5 + rg(), rg() * 6]);
      for (let o = -w / 2 + 0.5; o <= w / 2 - 0.5; o += 1) obs(x + o, z, 0.8, QY + 2.4, 'disk');
    };
    stall(-10, 311.5, 5, 0); stall(SEAL.x, 313, 5.5, 1, true); stall(11.5, 311.5, 5, 2);
    obs(SEAL.x, -SEAL.D, 0.8, QY + 3, 'disk');
    // kasser med fisk foran disken
    const crate = K.inst(boxG, wood, 6, torg), ci = K.inst(boxG, ice, 6, torg);
    [[-12.5, 309], [-8.6, 309.2], [8.6, 309], [13.6, 309.3], [-15.2, 313], [16, 313.6]].forEach(([x, DD], i) => { put(crate, i, x, QY, -DD, 0.1 * i, 1.2, 0.45, 0.8); put(ci, i, x, QY + 0.4, -DD, 0.1 * i, 1.05, 0.12, 0.66); obs(x, -DD, 0.5, QY + 0.7, 'disk'); for (let k2 = 0; k2 < 4; k2++) fishes.push([x - 0.3 + k2 * 0.2, QY + 0.58, -DD + (rg() - 0.5) * 0.3, rg() - 0.5]); });
    const ellG = new THREE.SphereGeometry(1, 12, 8), tG = new THREE.ConeGeometry(0.5, 0.8, 4); tG.rotateZ(PI / 2); tG.scale(1, 1, 0.3);
    const lay = (list, m, len) => { const im = K.inst(ellG, m, list.length, torg), it = K.inst(tG, m, list.length, torg); im.castShadow = it.castShadow = false; list.forEach(([x, y, z, a], i) => { put(im, i, x, y, z, a, len, 0.07, 0.1); put(it, i, x - Math.cos(a) * len * 1.05, y, z + Math.sin(a) * len * 1.05, a, 0.18, 0.08, 0.3); }); };
    lay(fishes, fishM, 0.28); lay(laks, laksM, 0.36);
    const rk = K.inst(new THREE.SphereGeometry(0.055, 8, 6), rekM, rek.length, torg); rk.castShadow = false; rek.forEach(([x, y, z, a], i) => put(rk, i, x, y, z, a, 1.3, 0.9, 0.8));
    // Sigurd bak den midterste disken
    const sl = mkSeal(); sl.g.position.set(SEAL.x, QY + 0.35, -SEAL.D); sl.g.scale.setScalar(1.15); grp.add(sl.g); B.seal = sl;
    // fiskene han kaster: samme fisk som ellers, men området flytter dem selv
    const ringG = new THREE.RingGeometry(0.75, 1.0, 32); ringG.rotateX(-PI / 2);
    for (let i = 0; i < 4; i++) { const f = K.fish(lv, 0, 0, -50, 'fisk', grp, { free: true, toss: true }); f.on = false; f.m.visible = false; const rM = new THREE.MeshBasicMaterial({ color: 0xffd23a, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide }); const ring = new THREE.Mesh(ringG, rM); ring.visible = false; grp.add(ring); f.ring = ring; B.toss.push(f); }

  }

  // ---------- skilt, hus og trær i fjellsiden, fisk ----------
  const signs = () => {
    const put2 = (s, x, DD, ry) => { s.position.set(x, QY, -DD); s.rotation.y = ry; grp.add(s); lv.obs.push({ x, z: -DD, r: 0.25, top: QY + 2.6, kind: 'stolpe' }); };
    put2(K.sign(['Bryggen'], 3), XL - 4.2, 22, 0.4);
    put2(K.sign(['Seilskuta', 'Opp landgangen!'], 2.8), XL - 4.3, 148, 0.5);
    put2(K.sign(['Fisketorget', 'Fersk fisk kvar dag'], 3.4), XR + 3.8, 287, -0.6);
    put2(K.sign(['Ferja', 'Går heile dagen'], 2.8), XL - 4.2, 212, 0.4);
  };
  (document.fonts ? Promise.race([document.fonts.ready, new Promise(res => setTimeout(res, 1500))]) : Promise.resolve()).then(signs);
  {
    const list = []; const place = (x, DD, s) => { const z = -DD, y = Math.min(h(x, z), h(x + 3, z), h(x - 3, z), h(x, z + 3), h(x, z - 3)); if (y < QY + 1.5) return; list.push({ x, z, y: y - 0.4, s: r(5, 7), ry: r(-0.4, 0.4) + (x > 0 ? PI : 0) }); };
    for (let i = 0; i < 110; i++) place(-62 - rg() * 55, r(-10, 330));
    for (let i = 0; i < 45; i++) place(50 + rg() * 60, r(-10, 340));
    for (let i = 0; i < 40; i++) place(r(-60, 70), 352 + rg() * 45);
    const T1 = bryggeTex('#f4f1ea', '#8aa0b0'), im = K.inst(gableG, [Lam(0xffffff, { map: T1 }), Lam(0xf0ece2)], list.length, grp); list.forEach((b, i) => put(im, i, b.x, b.y, b.z, b.ry, b.s * 1.2, b.s * 1.05, b.s));
    [0x9a4632, 0x4e525a].forEach((c, j) => { const l2 = list.filter((b, i) => i % 2 === j), rm = K.inst(roofG, Lam(c, { map: K.rep(tileT, 2, 3) }), l2.length, grp); l2.forEach((b, i) => put(rm, i, b.x, b.y, b.z, b.ry, b.s * 1.2, b.s * 1.05, b.s)); });
    const birch = [], pines = [];
    for (let i = 0; i < 420; i++) { const x = rg() < 0.65 ? -43 - rg() * 90 : 46 + rg() * 70, DD = r(-20, 400), y = h(x, -DD); if (y < QY + 1 || list.some(b => Math.hypot(b.x - x, b.z + DD) < 6)) continue; (rg() < 0.6 ? birch : pines).push({ x, z: -DD, y, s: r(0.9, 1.5) }); }
    K.birches(birch, grp, 0x7ab04a); K.pines(pines, grp, 0x3d7a5f);
  }
  {
    const near = (DD, s) => (s < 0 && DD > 146 && DD < 190) || (s > 0 && DD > 240 && DD < 264) || Math.abs(DD - FERRY.D) < 5 || (s > 0 && [58, 72, 110, 150].some(b => Math.abs(DD - b) < 5)) || (s < 0 && [128, 236].some(b => Math.abs(DD - b) < 5));
    for (let DD = 8; DD < 284; DD += 8) [-1, 1].forEach(s => { if (!near(DD, s)) K.fish(lv, s < 0 ? XL + 1.5 : XR - 1.5, -DD, -0.15, 'fisk', grp); });
    for (let DD = 20; DD < 280; DD += 24) { const x0 = r(-6, 6); if (Math.abs(DD - 96) < 8) continue; for (let i = 0; i < 4; i++) K.fish(lv, x0 + Math.cos(i * 1.57) * 1.1, -(DD + Math.sin(i * 1.57) * 1.1), -0.15, 'fisk', grp); }
    [[6, 34], [-5, 84], [2, 188], [-3, 268]].forEach(([x, DD], i) => K.fish(lv, x, -DD, 0, 'laks', grp, { jump: 3.0 + i * 0.3, dir: r(0, PI) }));
    for (let DD = 34; DD < 282; DD += 13) { if (Math.abs(DD - 166) < 5 || Math.abs(DD - FERRY.D) < 4) continue; K.fish(lv, XL - 3, -DD, QY + 0.8, 'fisk', grp); }
  }
};

// ---------- fisken flyr: Sigurd kaster ----------
function throwFish() {
  const f = B.toss.find(f => !f.fl && !f.flop); if (!f) return;
  const a = rr(0, PI * 2), d = rr(2.2, 4.2);
  const tx = clamp(O.x + Math.sin(a) * d, XL + 2, XR - 2), tD = clamp(-O.z + Math.cos(a) * d, 294, 307);
  f.fl = { x0: SEAL.x + 0.6, y0: QY + 2.9, z0: -SEAL.D + 0.4, x1: tx, y1: QY + 0.55, z1: -tD, t: 0, T: 1.45 + rr(0, 0.25), top: 2.6 + rr(0, 0.8) };
  f.on = true; f.hidden = false; f.m.visible = true;
  f.ring.position.set(tx, QY + 0.1, -tD); f.ring.visible = true;
  Q.swing = 0.45; K.sfx('hopp');
}
function tossTick(dt, T) {
  for (const f of B.toss) {
    if (f.fl) {
      const l = f.fl; l.t += dt; const u = Math.min(1, l.t / l.T);
      f.x = l.x0 + (l.x1 - l.x0) * u; f.z = l.z0 + (l.z1 - l.z0) * u; f.y = l.y0 + (l.y1 - l.y0) * u + 4 * l.top * u * (1 - u);
      f.m.position.set(f.x, f.y, f.z); f.m.rotation.set(0, -Math.atan2(l.z1 - l.z0, l.x1 - l.x0), T * 9 % (PI * 2));
      f.ring.scale.setScalar(1.5 - 0.6 * u + Math.sin(T * 10) * 0.05); f.ring.material.opacity = 0.4 + 0.5 * u;
      if (!f.on) { f.fl = null; f.ring.visible = false; continue; } // fanget
      if (u >= 1) { f.fl = null; f.flop = 0.6; K.tone(220, 140, 0.12, 'sine', 0.1); }
    } else if (f.flop) {
      f.flop -= dt; f.y = QY + 0.15 + Math.abs(Math.sin(T * 14)) * 0.35; f.m.rotation.z = Math.sin(T * 20) * 0.6; f.m.position.y = f.y;
      if (!f.on || f.flop <= 0) { f.flop = 0; f.on = false; f.m.visible = false; f.ring.visible = false; if (Q.game) for (let i = 0; i < 5; i++) K.emit(f.x, QY + 0.3, f.z, rr(-1, 1), rr(1, 2), rr(-1, 1)); }
    }
  }
}
function startGame() { Object.assign(Q, { game: true, n: 0, caught: 0, t: 0, next: 2.2 }); B.toss.forEach(f => { f.fl = null; f.flop = 0; f.on = false; f.m.visible = false; f.ring.visible = false; }); K.msg('Gjør deg klar ... her kommer fisken!', 2); K.sfx('start'); }
function finishSoon() { Q.done = true; Q.fin = 2.2; }
function endGame() {
  Q.game = false; const c = Q.caught;
  if (c >= N_WIN) {
    Q.won = true; Q.fresh = K.unlock('fiskehandler'); G.score += 500; K.sfx('premie'); K.pop('+500 Rask oter!', 'g');
    for (let i = 0; i < 30; i++) K.emit(O.x + rr(-2, 2), O.y + 1.5, O.z + rr(-2, 2), rr(-3, 3), rr(3, 6), rr(-3, 3));
    K.talk('Sigurd Sel', [`Heilt konge! Du fanget ${c} av ${N_TOSS}. Så rask oter har eg ikkje sett før!`, 'Her e forkleet mitt og lua mi. Nå e du en ekte fiskehandler på Torget!', 'Og husk: boss skal i bossbøtta, ikkje i Vågen!'], finishSoon);
  } else K.talk('Sigurd Sel', [c >= 5 ? `Du fanget ${c} av ${N_TOSS}. Det va ikkje dårlig!` : `Du fanget ${c} av ${N_TOSS}. Oi, det va glatte fisker i dag!`, `Men du må fange ${N_WIN} for å få forkleet mitt. Ska vi prøve igjen?`], startGame, { yes: 'Ja, kast igjen!', no: 'Nei takk', onNo: finishSoon });
}

// ---------- oppdrag og tilstand ----------
lv.onCatch = f => { if (f.toss) Q.caught++; return null; };
lv.quest = () => {
  if (Q.done) return 'Ha det, Bergen!';
  if (Q.game) return `Fang fisken! ${Q.caught} av ${Q.n} (trenger ${N_WIN})`;
  if (-O.z > 284) return Q.met ? 'Gå til Sigurd Sel for å prøve igjen' : 'Snakk med Sigurd Sel bak disken';
  return 'Mål: kom deg inn til Fisketorget';
};
lv.reset = () => {
  Object.assign(Q, { met: false, game: false, done: false, won: false, n: 0, caught: 0, t: 0, next: 0, swing: 0, away: true, fin: 0, fresh: false });
  lv.finish = FIN; Object.assign(B.ferry, { x: XL + 4.3, dir: 1, wait: 3 });
  B.toss.forEach(f => { f.fl = null; f.flop = 0; f.on = false; f.m.visible = false; f.ring.visible = false; });
};
lv.snap = () => ({ met: Q.met, won: Q.won });
lv.restore = s => { Q.met = !!s.met; Q.won = !!s.won; };
lv.onFinish = () => ({
  title: Q.won ? 'Du er fiskehandler på Torget!' : 'En fin dag i Bergen!', next: null,
  prize: Q.won ? `<div class="prize"><b>${Q.fresh ? 'Du har vunnet Fiskehandleren!' : 'Fiskehandleren'}</b>Stripete forkle og blå sixpence, akkurat som selen Sigurd.</div>` : '',
  nextText: (Q.won ? '' : 'Kom tilbake og fang ti fisker, så får du forkleet og lua til Sigurd. ') + 'Takk for at du spilte Oterdalen! Alle områdene kan spilles igjen, for å finne gullfisk og vinne kostymene du mangler.'
});

// ---------- per bilde ----------
const wet = () => O.mode === 'swim' || O.mode === 'back' || O.mode === 'dive';
lv.update = (dt, T) => {
  B.waterN.offset.y -= dt * 0.03; B.waterN.offset.x = Math.sin(T * 0.2) * 0.03;
  B.boats.forEach(b => { b.g.visible = Math.abs(b.g.position.z - O.z) < 105; if (!b.g.visible) return; b.g.position.y = BOAT_Y + Math.sin(T * 1.3 + b.ph) * 0.05; b.g.rotation.z = Math.sin(T * 1.1 + b.ph) * 0.03; });
  B.ship.position.y = SHIP.deck + Math.sin(T * 0.8) * 0.03; B.ship.rotation.z = Math.sin(T * 0.6) * 0.006;
  { const p = B.flag.geometry.attributes.position, o = B.flagX; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(o[i * 3] * 2.4 - T * 5) * 0.2 * o[i * 3] / 2.6); p.needsUpdate = true; }
  B.gulls.forEach(g => { const a = T * 0.28 + g.ph; g.g.position.set(g.cx + Math.cos(a) * g.R, g.y + Math.sin(T * 0.7 + g.ph) * 1.2, g.cz + Math.sin(a) * g.R); g.g.rotation.y = -a; g.g.rotation.z = -0.25; g.wings.forEach((w, i) => w.rotation.z = (i ? 1 : -1) * Math.sin(T * 5 + g.ph) * 0.35); });
  B.ship.visible = Math.abs(O.z + SHIP.D) < 190; if (B.torg) B.torg.visible = -O.z > 150;
  B.perch.forEach((g, i) => { g.g.visible = Math.abs(g.g.position.z - O.z) < 60; g.g.rotation.x = Math.sin(T * 1.2 + i) > 0.9 ? 0.4 : 0; });
  // Sigurd: nikker, vinker eller kaster
  {
    const s = B.seal, near = Math.hypot(O.x - SEAL.x, O.z + SEAL.D) < 45; s.g.visible = Math.hypot(O.x - SEAL.x, O.z + SEAL.D) < 160;
    s.g.rotation.y = lerpAng(s.g.rotation.y, near ? Math.atan2(O.x - SEAL.x, O.z + SEAL.D) : 0, Math.min(1, 4 * dt)); s.head.rotation.x = Math.sin(T * 1.4) * 0.06; s.head.rotation.z = Math.sin(T * 0.9) * 0.08;
    const bl = Math.sin(T * 0.7) > 0.985 ? 0.12 : 1; s.eyes.forEach(e => e.scale.y = bl);
    Q.swing = Math.max(0, Q.swing - dt);
    const thr = Q.swing > 0 ? Math.sin((0.45 - Q.swing) / 0.45 * PI) : 0;
    s.arms[1].rotation.x = Q.game ? -0.5 - thr * 2.4 : near && !Q.met ? -2.6 + Math.sin(T * 7) * 0.4 : -0.5; s.arms[0].rotation.x = -0.5 + Math.sin(T * 1.1) * 0.1;
  }
  // ferja: står litt ved hver kai, og tar med seg oteren når han står på dekket
  {
    const F = B.ferry; let dx = 0;
    if (dt > 0) { if (F.wait > 0) F.wait -= dt; else { const tx = F.dir > 0 ? XR - 4.3 : XL + 4.3, sp = 2.4 * Math.min(1, Math.abs(tx - F.x) / 4 + 0.2); dx = clamp(tx - F.x, -sp * dt, sp * dt); F.x += dx; if (Math.abs(tx - F.x) < 0.02) { F.wait = 4; F.dir *= -1; } } }
    F.g.position.set(F.x, FERRY.y + Math.sin(T * 1.2) * 0.03, -FERRY.D); F.g.rotation.x = Math.sin(T * 0.9) * 0.015;
    F.ob.forEach((o, i) => o.x = F.x + (i - 1) * 2.4); F.cabO.x = F.x - 0.4; F.pl.forEach(p => p.x = F.x + p.o);
    if (dx && O.gr && !wet() && Math.abs(O.z + FERRY.D) < 2.3 && Math.abs(O.x - F.x) < 4.4 && Math.abs(O.y - FERRY.y) < 0.3) { O.x += dx; K.tip('ferje', 'Du er med ferja! Den går fram og tilbake over Vågen.'); }
    if (dt > 0 && dx && K.R() < 0.5) K.emit(F.x - Math.sign(dx) * 4.2, 0.1, -FERRY.D + rr(-0.6, 0.6), rr(-0.5, 0.5), rr(0.5, 1.2), rr(-0.5, 0.5));
  }
  if (dt <= 0 || G.st !== 'play') return;
  tossTick(dt, T);
  if (Q.game) {
    Q.t += dt;
    if (Q.n < N_TOSS && Q.t >= Q.next) { throwFish(); Q.n++; Q.next += Q.n < 5 ? 2.2 : 1.8; }
    else if (Q.n >= N_TOSS && Q.t > Q.next + 1.4 && B.toss.every(f => !f.fl && !f.flop)) endGame();
  } else if (!Q.done) {
    const dS = Math.hypot(O.x - SEAL.x, O.z + SEAL.D - 2.5); // foran disken
    if (dS > 9) Q.away = true;
    if (dS < 4.2 && Q.away && !wet()) {
      Q.away = false;
      const ask = { yes: 'Ja, kast!', no: 'Ikkje enda', onNo: () => {} };
      if (!Q.met) { Q.met = true; K.talk('Sigurd Sel', ['Nei, men se! En oter på Torget! Ka e det du heter? Kosebollen? Kjempekjekt!', 'Eg e Sigurd Sel, og eg selger den ferskeste fisken i heile Bergen. Reker har eg også!', `Vet du ka? Eg kaster ${N_TOSS} fisker, og du fanger dei. Se etter den gule ringen, der lander fisken. Fanger du ${N_WIN}, får du forkleet og lua mi.`, 'Ska vi prøve?'], startGame, ask); }
      else K.talk('Sigurd Sel', ['Hei igjen! Ska eg kaste fisk til deg?'], startGame, ask);
    }
  }
  if (Q.done && Q.fin > 0) { Q.fin -= dt; if (Q.fin <= 0) lv.finish = -O.z - 0.01; }
};
lv.rules = () => {
  const D = -O.z;
  if (D < 6) K.tip('start', K.isTouch ? 'Velkommen til Bergen! Svøm i Vågen eller gå langs Bryggen, helt inn til Fisketorget.' : 'Velkommen til Bergen! Svøm i Vågen eller gå langs Bryggen, helt inn til Fisketorget. Hopp for å komme opp på kaia.');
  if (D > 12 && D < 20) K.tip('festning', 'Festningen! Den har passet på Bergen i mange hundre år.');
  if (D > 26 && D < 60) K.tip('bryggen', 'Bryggen! Mellom husene er det trange smau. Kanskje det gjemmer seg noe innerst?');
  if (D > 120 && D < 140 && O.x < XL + 8) K.tip('skute', 'En stor seilskute! Gå opp landgangen og se deg om på dekket.');
  if (Math.abs(D - FERRY.D) < 14 && O.x < XL + 3) K.tip('ferjetips', 'Ferja går over Vågen. Hopp på når den ligger til kai!');
  if (D > 235 && D < 245) K.tip('brygge', 'En flytebrygge på andre siden, med småbåter!');
  if (D > 270 && D < 284) K.tip('torg', 'Fisketorget! Selen Sigurd står bak disken i midten.');
};
K.levels.bryggen = lv;
}
