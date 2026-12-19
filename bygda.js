// Oterdalen, del 3: Bygda
// Elva renner gjennom en liten by. Hunder på tur drar oteren på magen, biler kjører på veiene
// (rørene under veien er den trygge veien), torget, lekeplassen, hundeløpet og fiskebrygga.
{
const K = window.Oter;
const { SM, Lam, S, O, G, clamp } = K;
const rg = K.rng(31), r = (a, b) => a + (b - a) * rg(), pick = a => a[(rg() * a.length) | 0];
const PI = Math.PI;
const tone = (...a) => { if (K.tone) K.tone(...a); };
const SND = {
  voff: () => { tone(330, 200, 0.11, 'square', 0.09); tone(300, 190, 0.12, 'square', 0.09, 0.16); },
  tut: () => { tone(415, 405, 0.45, 'sawtooth', 0.07); tone(523, 515, 0.45, 'sawtooth', 0.06); },
  pip: () => tone(880, 880, 0.12, 'square', 0.06),
  start: () => tone(1320, 1320, 0.35, 'square', 0.07),
  bein: () => [660, 990].forEach((f, i) => tone(f, f * 1.2, 0.1, 'triangle', 0.14, i * 0.07)),
  bom: () => tone(200, 90, 0.2, 'triangle', 0.15)
};

const LEN = 780, FINISH = 712;
const ROADS = [140, 330, 495];
const PIPES = [-3.2, 0, 3.2];
const STAIRS = [[-10, -1], [58, -1], [58, 1], [152, -1], [214, 1], [300, -1], [342, -1], [420, 1], [452, -1], [507, -1], [580, 1], [662, -1], [705, -1]];
const DOGW = 3.2, LANE = 6, RACE0 = 518, RACE1 = 643;
const PD0 = 687, PD1 = 693, PA0 = 9.5; // brygga

function cx(D) { return 6 * Math.sin(D * 0.008) + 3 * Math.sin(D * 0.019 + 2) - 3 * Math.sin(2); }
function dcx(D) { return 0.048 * Math.cos(D * 0.008) + 0.057 * Math.cos(D * 0.019 + 2); }
function W(D) { return 5 + 17 * SM(648, 672, D) * (1 - SM(724, 748, D)); }
const base = D => -0.018 * Math.max(0, D);
const lvl = D => base(D) - 1.05, bed = D => lvl(D) - 1.4;
const roadOf = D => ROADS.find(d => Math.abs(D - d) < 4.6);
const laneX = (D, off) => cx(D) - (W(D) + off);
function fwd(D) { const dx = dcx(D), n = Math.hypot(dx, 1); return { x: dx / n, z: -1 / n }; }
const FD = 192, FX = cx(FD) - (W(FD) + 14), FZ = -FD, FY = base(FD);

function h(x, z) {
  const D = -z, c = cx(D), xp = x - c, a = Math.abs(xp), w = W(D), sd = xp < 0 ? -1 : 1;
  const rd = roadOf(D), top = rd !== undefined ? base(rd) : base(D);
  if (a >= w) {
    let y = top;
    if (rd === undefined && a > w + 28) { const m = a - w - 28; y += m * m * 0.035; }
    if (D < -22) y += 0.02 * (-D - 22) ** 2;
    if (Math.hypot(x - FX, z - FZ) < 3.3) y = FY - 0.25;
    return y;
  }
  let st = 0;
  for (const [d, s] of STAIRS) if (s === sd) { const k = 1 - SM(1.2, 2.2, Math.abs(D - d)); if (k > st) st = k; }
  const tw = 0.3 + 2.4 * st, b = bed(D);
  return b + (top - b) * clamp((a - (w - tw)) / tw, 0, 1);
}
function water(x, z) {
  const D = -z; if (D < -60) return null;
  if (Math.abs(x - cx(D)) < W(D) + 0.05) return lvl(D);
  if (Math.hypot(x - FX, z - FZ) < 3.25) return FY + 0.4;
  return null;
}
function current(x, z) {
  const D = -z;
  if (Math.hypot(x - FX, z - FZ) < 4) return { x: 0, z: 0 };
  const a = Math.abs(x - cx(D)), w = W(D);
  let m = 1.1 - 0.8 * SM(650, 672, D) * (1 - SM(724, 748, D));
  if (roadOf(D) !== undefined) m *= 1.5;
  const f = Math.max(0, 1 - (a / (w + 1)) ** 2) * 0.7 + 0.3, dx = dcx(D), n = Math.hypot(dx, 1);
  return { x: dx / n * m * f, z: -1 / n * m * f };
}

const lv = {
  id: 'bygda', name: 'Bygda',
  story: 'Nuppa har drevet videre gjennom Bygda. Bit deg fast i hundebåndene for å få fart, pass deg for bilene og finn de ti gullfiskene. Bjarne Bever trenger hjelp til å rydde elva.',
  hello: 'Velkommen til Bygda! Følg promenaden langs elva.',
  labels: ['Brua', 'Fiskebrygga'], d0: -14, finish: FINISH, zMin: -(LEN - 15), zMax: 30,
  start: { x: laneX(-14, DOGW), z: 14, hd: PI },
  sky: [0xe9efe4, 0x6aa8dc, 80, 360, 0x7d8f6a],
  h, cx, water, current, goldN: 10, fishView: 100,
  crashText: { benk: 'Au! Rett i benken.', lykt: 'Au! Rett i lyktestolpen.', tre: 'Au! Rett i treet.', kasse: 'Au! Rett i kassa.', potte: 'Au! Rett i blomsterpotta.', 'rør': 'Au! Rett i betongen.', hus: 'Au! Rett i husveggen.', baat: 'Au! Rett i båten.' }
};
const TOWHIT = { benk: 1, lykt: 1, tre: 1, kasse: 1, potte: 1, hus: 1, folk: 0 };

// ---------- teksturer ----------
const SRGB = true;
// plankegulv: 8 planker per flis, forskjøvne endefuger, årer og spikerhoder
function planks(seed) {
  const draw = (x, s, bump) => {
    const q = K.rng(seed), n = 8, ph = s / n;
    x.fillStyle = bump ? '#101010' : '#3a2616'; x.fillRect(0, 0, s, s);
    for (let j = 0; j < n; j++) {
      const y0 = j * ph, cut = (q() * 0.6 + 0.2) * s;
      [[0, cut], [cut, s]].forEach(([a, b]) => {
        const l = 0.82 + q() * 0.3;
        x.fillStyle = bump ? '#c8c8c8' : `rgb(${168 * l | 0},${118 * l | 0},${74 * l | 0})`; x.fillRect(a + 1, y0 + 2, b - a - 2, ph - 4);
        x.strokeStyle = bump ? 'rgba(90,90,90,.5)' : 'rgba(70,40,20,.28)'; x.lineWidth = 1;
        for (let k = 0; k < 4; k++) { const yy = y0 + 4 + q() * (ph - 8); x.beginPath(); x.moveTo(a + 2, yy); x.bezierCurveTo(a + (b - a) * 0.3, yy + q() * 3 - 1.5, a + (b - a) * 0.7, yy + q() * 3 - 1.5, b - 2, yy); x.stroke(); }
        x.fillStyle = bump ? '#404040' : '#2b2b2b'; [a + 5, b - 6].forEach(nx => { x.fillRect(nx, y0 + 6, 2, 2); x.fillRect(nx, y0 + ph - 8, 2, 2); });
      });
    }
  };
  return [K.drawTex(256, (x, s) => draw(x, s, false), SRGB), K.drawTex(256, (x, s) => draw(x, s, true), false)];
}
function cobbles(seed, big) {
  const draw = (x, s, bump) => {
    const q = K.rng(seed), n = big ? 6 : 8, cs = s / n;
    x.fillStyle = bump ? '#202020' : '#77716a'; x.fillRect(0, 0, s, s);
    for (let j = 0; j < n; j++) for (let i = 0; i < n + 1; i++) {
      const ox = (j % 2) * cs / 2, px = i * cs - ox + q() * 3, py = j * cs + q() * 3, l = 0.78 + q() * 0.3;
      x.fillStyle = bump ? `rgb(${170 + q() * 60 | 0},${170 + q() * 60 | 0},${170 + q() * 60 | 0})` : `rgb(${190 * l | 0},${180 * l | 0},${166 * l | 0})`;
      const rr2 = cs * 0.22; x.beginPath(); x.roundRect ? x.roundRect(px + 2, py + 2, cs - 5, cs - 5, rr2) : x.rect(px + 2, py + 2, cs - 5, cs - 5); x.fill();
    }
  };
  return [K.drawTex(256, (x, s) => draw(x, s, false), SRGB), K.drawTex(256, (x, s) => draw(x, s, true), false)];
}
const asphalt = K.drawTex(256, (x, s) => {
  const q = K.rng(4); x.fillStyle = '#3d4045'; x.fillRect(0, 0, s, s);
  for (let i = 0; i < 2600; i++) { const v = 50 + q() * 40 | 0; x.fillStyle = `rgb(${v},${v},${v + 4})`; x.fillRect(q() * s, q() * s, 2, 2); }
  x.fillStyle = '#eeeeea'; x.fillRect(10, 0, 6, s); x.fillRect(s - 16, 0, 6, s);
  x.fillStyle = '#f2c230'; x.fillRect(s / 2 - 3, 0, 6, s * 0.55);
}, SRGB);
const zebra = K.drawTex(128, (x, s) => { x.clearRect(0, 0, s, s); x.fillStyle = 'rgba(246,246,240,0.95)'; for (let i = 0; i < 7; i++) x.fillRect(i * s / 7 + 3, 0, s / 14, s); }, SRGB);
const tiles = K.drawTex(128, (x, s) => { x.fillStyle = '#5a5e66'; x.fillRect(0, 0, s, s); for (let j = 0; j < 8; j++) { x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(0, j * 16 + 13, s, 3); for (let i = 0; i < 8; i++) { x.fillStyle = 'rgba(0,0,0,.2)'; x.fillRect(i * 16 + (j % 2) * 8, j * 16, 2, 16); } } }, false);
const waterTex = K.drawTex(128, (x, s) => {
  const q = K.rng(8); x.fillStyle = '#cfe2e8'; x.fillRect(0, 0, s, s);
  for (let i = 0; i < 70; i++) { x.strokeStyle = `rgba(255,255,255,${0.3 + q() * 0.5})`; x.lineWidth = 1 + q() * 2; const px = q() * s, py = q() * s, l = 6 + q() * 16; x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + l / 2, py - 2, px + l, py); x.stroke(); }
}, SRGB);
const stripeTex = (a, b) => K.drawTex(128, (x, s) => { for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? b : a; x.fillRect(i * s / 8, 0, s / 8, s); } }, SRGB);
const bubbleTex = (txt, bg = '#f0861f') => { const t = K.drawTex(256, (x, s) => { x.clearRect(0, 0, s, s); x.fillStyle = bg; x.beginPath(); x.roundRect ? x.roundRect(14, 40, s - 28, s - 110, 40) : x.rect(14, 40, s - 28, s - 110); x.fill(); x.beginPath(); x.moveTo(s / 2 - 26, s - 72); x.lineTo(s / 2, s - 30); x.lineTo(s / 2 + 26, s - 72); x.fill(); x.fillStyle = '#fff'; x.font = '800 78px "Baloo 2", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, s / 2, s / 2 - 16); }, SRGB); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t; };
function figTex(green) {
  const t = K.drawTex(64, (x, s) => {
    x.fillStyle = '#111'; x.fillRect(0, 0, s, s);
    x.fillStyle = green ? '#3dff6a' : '#ff3b30'; x.strokeStyle = x.fillStyle; x.lineWidth = 6; x.lineCap = 'round';
    x.beginPath(); x.arc(32, 14, 6, 0, 7); x.fill();
    x.beginPath();
    if (green) { x.moveTo(32, 22); x.lineTo(30, 40); x.lineTo(20, 56); x.moveTo(30, 40); x.lineTo(42, 54); x.moveTo(31, 27); x.lineTo(20, 36); x.moveTo(31, 27); x.lineTo(44, 34); }
    else { x.moveTo(32, 22); x.lineTo(32, 42); x.lineTo(26, 58); x.moveTo(32, 42); x.lineTo(38, 58); x.moveTo(32, 26); x.lineTo(22, 40); x.moveTo(32, 26); x.lineTo(42, 40); }
    x.stroke();
  }, SRGB);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t;
}
const flagTex = K.drawTex(128, (x, s) => {
  const hh = s * 0.73; x.fillStyle = '#ba0c2f'; x.fillRect(0, 0, s, hh);
  x.fillStyle = '#fff'; x.fillRect(s * 0.27, 0, s * 0.18, hh); x.fillRect(0, hh * 0.375, s, hh * 0.25);
  x.fillStyle = '#00205b'; x.fillRect(s * 0.31, 0, s * 0.09, hh); x.fillRect(0, hh * 0.44, s, hh * 0.12);
}, SRGB);

// ---------- figurer ----------
const eyeMat = K.Phys({ color: 0x050505, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.02 });
const whiteM = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
const noseM = K.Phys({ color: 0x1a1210, roughness: 0.3, clearcoat: 0.8 });
const furMat = (c, sh = 0.4, bump = 0.6) => K.Phys({ color: c, roughness: 0.82, sheen: 1, sheenColor: new THREE.Color(c).lerp(new THREE.Color(0xffffff), sh), sheenRoughness: 0.5, bumpMap: K.TX.fur, bumpScale: bump });
function eyes(parent, x, y, z, s = 1) { [-1, 1].forEach(k => { const e = new THREE.Group(); e.position.set(k * x, y, z); parent.add(e); S(eyeMat, 0.05 * s, 0.055 * s, 0.035 * s, 0, 0, 0, e); S(whiteM, 0.017 * s, 0.017 * s, 0.01 * s, -0.012 * s, 0.02 * s, 0.03 * s, e); }); }

function mkDog(o) {
  const g = new THREE.Group(), root = new THREE.Group(); g.add(root);
  const fur = furMat(o.c), fur2 = furMat(o.c2 || o.c), dark = furMat(o.c3 || o.c);
  const L = o.legs || 0.5, BL = o.long || 0.5;
  S(fur, 0.3, 0.3, BL, 0, L + 0.28, 0, root);
  S(fur2, 0.25, 0.25, 0.3, 0, L + 0.24, BL * 0.55, root);
  const legs = [];
  [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([sx, sz], i) => {
    const lg = new THREE.Group(); lg.position.set(sx * 0.17, L + 0.12, sz * BL * 0.62); root.add(lg);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.065, L + 0.12, 8), i < 2 ? fur2 : fur); m.position.y = -(L + 0.12) / 2; m.castShadow = true; lg.add(m);
    S(fur2, 0.09, 0.06, 0.12, 0, -(L + 0.1), 0.04, lg);
    legs.push(lg);
  });
  const head = new THREE.Group(); head.position.set(0, L + 0.52, BL + 0.12); root.add(head);
  S(fur, 0.25, 0.24, 0.26, 0, 0, 0, head);
  S(fur2, 0.13, 0.11, 0.19, 0, -0.07, 0.24, head);
  S(noseM, 0.055, 0.045, 0.045, 0, -0.03, 0.42, head);
  eyes(head, 0.1, 0.06, 0.2);
  const tongue = S(Lam(0xff7f8f, { roughness: 0.5 }), 0.05, 0.02, 0.08, 0, -0.15, 0.36, head);
  if (o.ear === 'up') [-1, 1].forEach(k => { const e = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.2, 8), dark); e.position.set(k * 0.13, 0.25, -0.02); e.rotation.z = -k * 0.2; e.castShadow = true; head.add(e); });
  else [-1, 1].forEach(k => { const e = S(dark, 0.08, 0.17, 0.05, k * 0.22, -0.04, -0.02, head); e.rotation.z = k * 0.35; });
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.035, 8, 18), Lam(o.collar || 0xd6403a, { roughness: 0.5 }));
  collar.position.set(0, L + 0.43, BL + 0.02); collar.rotation.x = PI / 2 - 0.5; root.add(collar);
  const att = new THREE.Object3D(); att.position.set(0, L + 0.32, BL + 0.12); root.add(att);
  const tail = new THREE.Group(); tail.position.set(0, L + 0.42, -BL + 0.02); root.add(tail);
  const tm = S(o.curl ? fur2 : fur, 0.06, 0.06, 0.26, 0, 0.12, -0.18, tail); tm.rotation.x = o.curl ? -1.2 : -0.5;
  if (o.spots) for (let i = 0; i < 9; i++) S(Lam(0x1a1a1a), 0.07, 0.05, 0.07, r(-0.22, 0.22), L + 0.28 + r(0, 0.26), r(-BL, BL) * 0.8, root);
  g.scale.setScalar(o.sz || 1);
  g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return { g, root, legs, head, tail, tongue, att, ph: rg() * 6 };
}
function mkPerson(o) {
  const g = new THREE.Group();
  const cloth = Lam(o.shirt, { roughness: 0.9 }), pants = Lam(o.pants || 0x34495e, { roughness: 0.9 }), skin = Lam(o.skin || 0xf1c7a3, { roughness: 0.7 }), hair = Lam(o.hair || 0x5a3a22, { roughness: 0.8 });
  const cap = (rad, len, m, x, y, z, p = g) => { const c = new THREE.Mesh(new THREE.CapsuleGeometry(rad, len, 4, 10), m); c.position.set(x, y, z); c.castShadow = true; p.add(c); return c; };
  [-1, 1].forEach(k => cap(0.15, 0.75, pants, k * 0.17, 0.55, 0));
  cap(0.36, 0.62, cloth, 0, 1.42, 0);
  const arms = [-1, 1].map(k => { const a = new THREE.Group(); a.position.set(k * 0.47, 1.82, 0); g.add(a); cap(0.1, 0.6, cloth, 0, -0.38, 0, a); S(skin, 0.1, 0.1, 0.1, 0, -0.78, 0, a); return a; });
  const head = new THREE.Group(); head.position.y = 2.34; g.add(head);
  S(skin, 0.3, 0.32, 0.29, 0, 0, 0, head);
  eyes(head, 0.11, 0.04, 0.26, 1.2);
  S(Lam(0xff9aa8, { transparent: true, opacity: 0.6 }), 0.06, 0.035, 0.02, -0.17, -0.07, 0.24, head); S(Lam(0xff9aa8, { transparent: true, opacity: 0.6 }), 0.06, 0.035, 0.02, 0.17, -0.07, 0.24, head);
  if (o.hat === 'sydvest') {
    const y = Lam(0xf2c11a, { roughness: 0.35 });
    const d = new THREE.Mesh(new THREE.SphereGeometry(0.33, 18, 10, 0, PI * 2, 0, PI / 2), y); d.position.y = 0.06; head.add(d);
    const br = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.5, 0.04, 24), y); br.scale.z = 1.25; br.position.set(0, 0.06, -0.08); br.rotation.x = -0.22; head.add(br);
  } else if (o.hat === 'cap') {
    const c = new THREE.Mesh(new THREE.SphereGeometry(0.32, 18, 10, 0, PI * 2, 0, PI / 2), Lam(o.capC || 0x2f6fd2)); c.position.y = 0.06; head.add(c);
    const v = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.03, 0.22), Lam(o.capC || 0x2f6fd2)); v.position.set(0, 0.08, 0.34); head.add(v);
  } else { const hc = new THREE.Mesh(new THREE.SphereGeometry(0.32, 18, 10, 0, PI * 2, 0, PI * 0.55), hair); hc.position.y = 0.03; hc.rotation.x = -0.25; head.add(hc); if (o.bun) S(hair, 0.14, 0.14, 0.14, 0, 0.26, -0.22, head); }
  const hand = new THREE.Object3D(); hand.position.set(0, -0.8, 0.05); arms[1].add(hand);
  g.traverse(m => { if (m.isMesh) m.castShadow = true; });
  return { g, arms, head, hand, ph: rg() * 6 };
}
function mkBeaver(sc, capC) {
  const g = new THREE.Group(), fur = furMat(0x7a5232), dark = furMat(0x4a3020), belly = furMat(0xb08a62), mz = furMat(0xc9a57c);
  S(fur, 0.58, 0.64, 0.52, 0, 0.64, 0, g); S(belly, 0.42, 0.48, 0.2, 0, 0.6, 0.34, g);
  const tail = new THREE.Group(); tail.position.set(0, 0.15, -0.4); g.add(tail); S(dark, 0.32, 0.07, 0.6, 0, 0, -0.5, tail);
  [-1, 1].forEach(s => S(dark, 0.17, 0.1, 0.26, s * 0.25, 0.08, 0.15, g));
  const arms = [-1, 1].map(s => { const a = new THREE.Group(); a.position.set(s * 0.4, 0.95, 0.18); g.add(a); S(dark, 0.12, 0.24, 0.12, 0, -0.2, 0, a); a.rotation.x = -0.6; return a; });
  const head = new THREE.Group(); head.position.y = 1.15; g.add(head);
  S(fur, 0.48, 0.42, 0.45, 0, 0.32, 0, head); S(mz, 0.3, 0.2, 0.2, 0, 0.18, 0.34, head);
  [-1, 1].forEach(s => S(fur, 0.1, 0.1, 0.07, s * 0.36, 0.62, -0.02, head));
  eyes(head, 0.18, 0.4, 0.36, 1.9);
  S(noseM, 0.09, 0.06, 0.06, 0, 0.3, 0.52, head);
  const teeth = Lam(0xf0a030, { roughness: 0.4 });
  [-1, 1].forEach(s => { const t = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.13, 0.03), teeth); t.position.set(s * 0.04, 0.06, 0.52); head.add(t); });
  if (capC) { const c = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 10, 0, PI * 2, 0, PI / 2), Lam(capC)); c.position.y = 0.55; c.scale.y = 0.7; head.add(c); const v = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.04, 0.3), Lam(capC)); v.position.set(0, 0.6, 0.45); head.add(v); }
  g.scale.setScalar(sc); g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return { g, head, tail, arms };
}
function mkCar(color) {
  const g = new THREE.Group();
  const paint = K.Phys({ color, metalness: 0.45, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.08 });
  const glass = K.Phys({ color: 0x1c2a38, metalness: 0.2, roughness: 0.05, clearcoat: 1 });
  const add = (geo, m, x, y, z) => { const e = new THREE.Mesh(geo, m); e.position.set(x, y, z); e.castShadow = true; g.add(e); return e; };
  add(CARG.body, paint, 0, 0.72, 0);
  add(CARG.cab, glass, -0.25, 1.38, 0);
  add(CARG.roof, paint, -0.3, 1.72, 0);
  [[1.3, 0.85], [1.3, -0.85], [-1.3, 0.85], [-1.3, -0.85]].forEach(([x, z]) => add(CARG.wheel, CARG.rub, x, 0.38, z).rotation.x = PI / 2);
  [-0.6, 0.6].forEach(z => { add(CARG.lamp, CARG.head, 2.01, 0.85, z); add(CARG.lamp, CARG.tail, -2.01, 0.85, z); });
  g.children.forEach((e, i) => { if (i > 1) e.castShadow = false; }); // bare kropp og kupé kaster skygge
  return g;
}
const CARG = {
  body: new THREE.BoxGeometry(4, 0.72, 1.9), cab: new THREE.BoxGeometry(2.1, 0.6, 1.74), roof: new THREE.BoxGeometry(1.9, 0.08, 1.66),
  wheel: new THREE.CylinderGeometry(0.38, 0.38, 0.3, 16), lamp: new THREE.BoxGeometry(0.06, 0.16, 0.36),
  rub: Lam(0x1b1b1d, { roughness: 0.9 }), head: new THREE.MeshBasicMaterial({ color: 0xfff6d8, toneMapped: false }), tail: new THREE.MeshBasicMaterial({ color: 0xff2a1a, toneMapped: false })
};
function mkBoat(len, col) {
  const g = new THREE.Group(), wd = len * 0.36;
  const hull = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 10, 0, PI * 2, PI / 2, PI / 2), K.Phys({ color: col, roughness: 0.4, clearcoat: 0.6, side: THREE.DoubleSide }));
  hull.scale.set(wd / 2, 0.9, len / 2); hull.position.y = 0.45; hull.castShadow = true; g.add(hull);
  const deck = new THREE.Mesh(new THREE.CircleGeometry(1, 24), K.woodM); deck.rotation.x = -PI / 2; deck.scale.set(wd / 2 * 0.95, len / 2 * 0.95, 1); deck.position.y = 0.44; g.add(deck);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.06, 6, 30), Lam(0xf3efe4)); rim.rotation.x = PI / 2; rim.scale.set(wd / 2, len / 2, 1); rim.position.y = 0.46; g.add(rim);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(wd * 0.6, 0.8, len * 0.25), Lam(0xf3efe4)); cab.position.set(0, 0.85, -len * 0.12); cab.castShadow = true; g.add(cab);
  return g;
}

// ---------- hus (instanser) ----------
const HCOL = ['#b8392b', '#f3efe4', '#e7b544', '#7ea6c8', '#9dba7b', '#d98b5d', '#f0d9b5'];
function facadeTex(col, door) {
  return K.drawTex(256, (x, s) => {
    x.fillStyle = col; x.fillRect(0, 0, s, s);
    x.globalAlpha = 0.16; x.fillStyle = '#000'; for (let i = 0; i < s; i += 14) x.fillRect(i, 0, 2, s); x.globalAlpha = 1;
    const win = (wx, wy, ww, wh) => { x.fillStyle = '#fbfbf6'; x.fillRect(wx - 6, wy - 6, ww + 12, wh + 12); const g = x.createLinearGradient(wx, wy, wx + ww, wy + wh); g.addColorStop(0, '#2b4b66'); g.addColorStop(0.5, '#8fb2cc'); g.addColorStop(1, '#203a52'); x.fillStyle = g; x.fillRect(wx, wy, ww, wh); x.fillStyle = '#fbfbf6'; x.fillRect(wx + ww / 2 - 2, wy, 4, wh); x.fillRect(wx, wy + wh / 2 - 2, ww, 4); };
    win(40, 40, 52, 62); win(164, 40, 52, 62);
    if (door) { win(26, 156, 46, 56); x.fillStyle = '#5a3a24'; x.fillRect(102, 146, 52, 110); x.fillStyle = '#7a5236'; x.fillRect(108, 152, 40, 44); x.fillStyle = '#f0c040'; x.fillRect(142, 200, 6, 6); win(184, 156, 46, 56); }
    else { win(40, 154, 52, 62); win(164, 154, 52, 62); }
    const g2 = x.createLinearGradient(0, 0, 0, 26); g2.addColorStop(0, 'rgba(0,0,0,.35)'); g2.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g2; x.fillRect(0, 0, s, 26);
  }, SRGB);
}
const prismG = (() => { const sh = new THREE.Shape(); sh.moveTo(-0.5, 0); sh.lineTo(0.5, 0); sh.lineTo(0, 1); sh.closePath(); const g = new THREE.ExtrudeGeometry(sh, { depth: 1, bevelEnabled: false }); g.translate(0, 0, -0.5); return g; })();
const boxG = new THREE.BoxGeometry(1, 1, 1);
function buildHouses(list, grp) {
  const M = new THREE.Matrix4(), L = new THREE.Matrix4(), q = new THREE.Quaternion(), qz = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), Y = new THREE.Vector3(0, 1, 0);
  const byC = HCOL.map(() => []);
  list.forEach(hs => byC[hs.ci].push(hs));
  const roofMats = [Lam(0x4a4d55, { map: K.rep(tiles, 3, 2), roughness: 0.8 }), Lam(0x9a3d2c, { map: K.rep(tiles, 3, 2), roughness: 0.8 })];
  const roofs = roofMats.map(m => K.inst(boxG, m, list.filter(hs => roofMats.indexOf(m) === hs.ri).length * 2, grp));
  const rc = [0, 0];
  const chim = K.inst(boxG, Lam(0x9b4a3a, { roughness: 0.9 }), list.length, grp);
  let ci = 0;
  byC.forEach((hl, c) => {
    if (!hl.length) return;
    const plain = Lam(HCOL[c], { bumpMap: K.TX.woodBump, bumpScale: 0.4, roughness: 0.85 });
    const side = Lam(0xffffff, { map: facadeTex(HCOL[c], false), roughness: 0.8 }), front = Lam(0xffffff, { map: facadeTex(HCOL[c], true), roughness: 0.8 });
    const body = K.inst(boxG, [side, side, plain, plain, front, side], hl.length, grp), gab = K.inst(prismG, plain, hl.length, grp);
    hl.forEach((hs, i) => {
      q.setFromAxisAngle(Y, hs.rot); M.compose(p.set(hs.x, hs.y, hs.z), q, s.set(1, 1, 1));
      const put = (inst, idx, lx, ly, lz, sx, sy, sz, rz = 0) => { qz.setFromAxisAngle(Z, rz); L.compose(p.set(lx, ly, lz), qz, s.set(sx, sy, sz)); L.premultiply(M); inst.setMatrixAt(idx, L); };
      put(body, i, 0, hs.hgt / 2, 0, hs.w, hs.hgt, hs.d);
      put(gab, i, 0, hs.hgt - 0.01, 0, hs.w, hs.rh, hs.d);
      const al = Math.atan(hs.rh / (hs.w / 2)), ex = hs.w / 2 + 0.35, ey = hs.hgt - 0.35 * Math.tan(al), top = hs.hgt + hs.rh, len = Math.hypot(ex, top - ey) + 0.14;
      [-1, 1].forEach(k => put(roofs[hs.ri], rc[hs.ri]++, k * ex / 2 + k * Math.sin(al) * 0.08, (top + ey) / 2 + Math.cos(al) * 0.08, 0, len, 0.16, hs.d + 0.7, -k * al));
      put(chim, ci++, hs.w * 0.22, hs.hgt + hs.rh * 0.56 + 0.4, -hs.d * 0.18, 0.5, 1.3, 0.5);
    });
  });
}

// ---------- tilstand ----------
const B = { cull: [], dogs: [], cars: [], lights: [], trash: [], bones: [], cones: [], people: [], flags: [], swings: [], leash: [] };
const RACE = { st: 'idle', cd: 0, t: 0, boost: 0, slow: 0, won: false, place: 0, rivals: [] };
lv._dbg = { B, RACE }; // for testing
const Q = { met: false, trash: 0, near: {}, bjEnd: false, superWon: false, skipWon: false, fridaN: 0, bj1: 0 };
const gset = () => { const sv = K.SAVE; sv.gf = sv.gf || {}; sv.gf.bygda = sv.gf.bygda || []; return sv.gf.bygda; };
const goldTot = () => gset().length;

// ---------- bygging ----------
lv.build = function (grp) {
  const obs = (x, z, rad, top, kind, bot) => { const o = { x, z, r: rad, top, kind }; if (bot !== undefined) o.bot = bot; lv.obs.push(o); return o; };
  const plat = (x, z, rad, top) => { const p = { x, z, r: rad, top }; lv.plats.push(p); return p; };
  const posA = (D, a) => [cx(D) + a, -D]; // a med fortegn: negativ = venstre (promenaden)

  // terreng
  {
    const TL = LEN + 110, g = new THREE.PlaneGeometry(220, TL, 176, Math.round(TL / 1.25));
    g.rotateX(-PI / 2); g.translate(0, 0, 60 - TL / 2);
    const P = g.attributes.position;
    for (let i = 0; i < P.count; i++) P.setY(i, h(P.getX(i), P.getZ(i)));
    g.computeVertexNormals();
    const col = new Float32Array(P.count * 3);
    const C = { grass: [0.4, 0.58, 0.28], grass2: [0.5, 0.64, 0.33], pave: [0.7, 0.67, 0.62], wall: [0.6, 0.58, 0.54], bed: [0.4, 0.38, 0.31], asph: [0.25, 0.26, 0.28], sand: [0.86, 0.77, 0.56], plaza: [0.66, 0.6, 0.52] };
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), z = P.getZ(i), y = P.getY(i), D = -z, xp = x - cx(D), a = Math.abs(xp), w = W(D);
      const n = 0.5 + 0.25 * Math.sin(x * 0.9 + z * 0.5) * Math.sin(z * 1.3 - x * 0.3) + 0.25 * Math.sin(x * 0.21 - z * 0.27);
      let c;
      if (a < w) c = y < bed(D) + 0.25 ? C.bed : C.wall;
      else if (roadOf(D) !== undefined && a < w + 60) c = C.asph;
      else if (xp < 0 && D > 148 && D < 238 && a < w + 27) c = C.plaza;
      else if (xp < 0 && D > 250 && D < 302 && a > w + 8 && a < w + 27) c = C.sand;
      else if (D > 648 && a < w + 12) c = C.pave;
      else if (a < (xp < 0 ? (D > 512 && D < 652 ? w + 0.4 : w + 7.6) : w + 3.6)) c = C.pave;
      else c = C.grass.map((v, k) => v + (C.grass2[k] - v) * n);
      c = c.map(v => v * (0.93 + 0.14 * n));
      col.set(c.map(K.lin), i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, bumpMap: K.rep(K.TX.needle, 70, 270), bumpScale: 0.6 }));
    m.receiveShadow = true; grp.add(m);
  }
  // promenade, torg, kantstein
  const [cob, cobB] = cobbles(3, false), [cob2, cob2B] = cobbles(7, true);
  const ovl = (map, bump, f = -1) => Lam(0xffffff, { map, bumpMap: bump, bumpScale: 1.6, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: f, polygonOffsetUnits: f });
  const promM = ovl(cob, cobB), plazaM = ovl(cob2, cob2B);
  const strip = (D0, D1, a0, a1, mat, lift = 0.02, uvs = 2) => K.grid(Math.round((D1 - D0) / 1.5), Math.max(2, Math.round(Math.abs(a1 - a0) / 2)), (u, v) => { const D = D0 + (D1 - D0) * v, a = a0 + (a1 - a0) * u, w = W(D); return [cx(D) + Math.sign(a) * (w + Math.abs(a)), -D]; }, h, lift, mat, grp, [Math.abs(a1 - a0) / uvs, (D1 - D0) / uvs]);
  strip(-45, 512, -7.5, -0.3, promM); // venstre side: u må gå mot elva, ellers vender flaten ned
  strip(-45, 648, 0.3, 3.5, promM);
  K.grid(60, 18, (u, v) => { const D = 148 + 90 * v, a = 27 - 19.5 * u; return [cx(D) - (W(D) + a), -D]; }, h, 0.025, plazaM, grp, [6, 30]);
  const kerbM = Lam(0xb9b5ac, { map: K.rep(K.TX.rock, 2, 30), bumpMap: K.TX.rockBump, bumpScale: 1, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  [-1, 1].forEach(sd => K.grid(Math.round((LEN + 50) / 1.5), 1, (u, v) => { const D = -50 + (LEN + 50) * v, a = W(D) - 0.05 + (sd > 0 ? u : 1 - u) * 0.4; return [cx(D) + sd * a, -D]; }, null, (x, z) => { const D = -z, rd = roadOf(D); return (rd !== undefined ? base(rd) : base(D)) + 0.05; }, kerbM, grp, [1, 200]));
  // brygga på kaia
  const [plk, plkB] = planks(11); [plk, plkB].forEach(t => t.repeat.set(5.5, 50));
  K.grid(70, 6, (u, v) => { const D = 648 + 100 * v, a = 11.4 - 11 * u; return [cx(D) - (W(D) + a), -D]; }, h, 0.03, Lam(0xffffff, { map: plk, bumpMap: plkB, bumpScale: 1.4, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), grp);

  // vann
  const wMat = K.Phys({ color: 0x2e7f86, roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.05, ior: 1.33, map: waterTex, transparent: true, opacity: 0.86, side: THREE.DoubleSide });
  K.grid(Math.round((LEN + 60) / 1.2), 10, (u, v) => { const D = -60 + (LEN + 60) * v; return [cx(D) + (u - 0.5) * 2 * (W(D) + 0.25), -D]; }, null, (x, z) => lvl(-z), wMat, grp, [3, (LEN + 60) / 7]);

  // veier, rør og biler
  const concM = Lam(0xa8a59c, { map: K.rep(K.TX.rock, 0.3, 0.3), bumpMap: K.rep(K.TX.rockBump, 0.3, 0.3), bumpScale: 1.2, roughness: 0.92 });
  const ringM = Lam(0x6d7177, { metalness: 0.6, roughness: 0.45 });
  const roadM = Lam(0xffffff, { map: asphalt, roughness: 0.92, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  const zebM = Lam(0xffffff, { map: zebra, transparent: true, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 });
  const carCols = [0xd23b2f, 0x2f6fd2, 0xf2c230, 0xeeeeee, 0x3a9a5b, 0x2a2c30, 0xe07a2b];
  ROADS.forEach((Dr, ri) => {
    const w = W(Dr), top = base(Dr), wl = lvl(Dr), b = bed(Dr) - 0.1, hw = w + 0.45, c = cx(Dr);
    const sh = new THREE.Shape(); sh.moveTo(-hw, b); sh.lineTo(hw, b); sh.lineTo(hw, top); sh.lineTo(-hw, top); sh.closePath();
    PIPES.forEach(px => { const p = new THREE.Path(); p.absarc(px, wl - 0.05, 1.0, 0, PI * 2, true); sh.holes.push(p); });
    const cg = new THREE.ExtrudeGeometry(sh, { depth: 8.4, bevelEnabled: false, curveSegments: 24 }); cg.translate(0, 0, -4.2);
    const cm = new THREE.Mesh(cg, concM); cm.position.set(c, 0, -Dr); cm.castShadow = cm.receiveShadow = true; grp.add(cm);
    PIPES.forEach(px => [-4.22, 4.22].forEach(dz => { const t = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.09, 8, 28), ringM); t.position.set(c + px, wl - 0.05, -Dr + dz); grp.add(t); }));
    for (let dz = -4.2; dz <= 4.21; dz += 0.7) { [-1.6, 1.6].forEach(px => obs(c + px, -Dr + dz, 0.55, wl + 0.9, 'rør', wl - 3)); [-4.95, 4.95].forEach(px => obs(c + px, -Dr + dz, 0.7, wl + 0.9, 'rør', wl - 3)); }
    for (let xp = -w; xp <= w + 0.01; xp += 0.9) for (let dz = -4; dz <= 4.01; dz += 0.9) plat(c + xp, -Dr + dz, 0.66, top);
    // asfalt og gangfelt
    K.grid(124, 2, (u, v) => [c - 62 + 124 * v, -Dr + (u - 0.5) * 8], null, (x, z) => Math.abs(x - c) < w + 0.4 ? top + 0.03 : h(x, z) + 0.04, roadM, grp, [1, 124 / 8]);
    const xc = c - (w + 3.6);
    K.grid(2, 6, (u, v) => [xc - 3.6 + 7.2 * u, -Dr - (v - 0.5) * 7.6], null, () => top + 0.07, zebM, grp);
    // lysregulering for gangfeltet
    const lg = new THREE.Group(); lg.position.set(xc - 4.3, top, -Dr + 4.9); grp.add(lg);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 3, 8), ringM); pole.position.y = 1.5; lg.add(pole);
    const hd = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.0, 0.3), Lam(0x2b2b2b)); hd.position.y = 2.7; lg.add(hd);
    const redM = new THREE.MeshBasicMaterial({ map: figTex(false), toneMapped: false }), grnM = new THREE.MeshBasicMaterial({ map: figTex(true), toneMapped: false });
    const pr = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.4), redM); pr.position.set(0, 2.95, 0.16); lg.add(pr);
    const pg = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.4), grnM); pg.position.set(0, 2.47, 0.16); lg.add(pg);
    obs(xc - 4.3, -Dr + 4.9, 0.15, top + 3, 'lykt');
    B.lights.push({ Dr, redM, grnM, xc, ph: ri * 3.7, green: false });
    // bilene
    [[-1, -Dr - 1.9], [1, -Dr + 1.9]].forEach(([dir, lz], li) => {
      for (let k = 0; k < 3; k++) {
        const car = mkCar(pick(carCols)); car.rotation.y = dir > 0 ? 0 : PI; grp.add(car);
        B.cars.push({ g: car, Dr, dir, z: lz, x: c - dir * (60 - k * 42) + r(-4, 4), v: 9, vmax: r(8.5, 11.5), xc, top, li });
      }
    });
    // skilt
    const sg = K.sign(['Bilvei!', 'Vent på grønn mann'], 3.2); sg.position.set(c - (w + 9.6), top, -Dr + 7.5); sg.rotation.y = 0.5; grp.add(sg);
  });

  // trapper fra vannet (synlige trinn)
  const stepM = Lam(0xb3afa6, { map: K.rep(K.TX.rock, 0.5, 0.5), bumpMap: K.TX.rockBump, bumpScale: 1, roughness: 0.9 });
  const steps = K.inst(boxG, stepM, STAIRS.length * 6, grp); steps.castShadow = false;
  STAIRS.forEach(([D, sd], si) => {
    for (let k = 0; k < 6; k++) {
      const a = W(D) - 2.55 + k * 0.45, x = cx(D) + sd * (a + 0.2), z = -D, y = h(x, z);
      qq.setFromAxisAngle(YV, Math.atan(dcx(D))); m4.compose(v3.set(x, y - 0.05, z), qq, v3b.set(0.46, 0.25, 2.6)); steps.setMatrixAt(si * 6 + k, m4);
    }
    const rl = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 3.4, 6), ringM); rl.rotation.z = sd * -0.75; rl.position.set(cx(D) + sd * (W(D) - 1.2), lvl(D) + 1.3, -D + 1.5); grp.add(rl);
  });

  // hus
  const houses = [];
  const busy = (D, sd, a) => {
    if (ROADS.some(d => Math.abs(D - d) < 9)) return true;
    if (D > 640) return true;
    if (sd < 0 && a < 26) { if (D > 144 && D < 240) return true; if (D > 246 && D < 304) return true; if (D > 392 && D < 408) return true; if (D > 508) return true; }
    if (D < -18 && a < 22) return false;
    return false;
  };
  for (const [sd, a0] of [[-1, 9], [1, 4.5], [-1, 21], [1, 17]]) {
    for (let D = -40; D < 650;) {
      const w = r(6, 8.2), d = r(6, 7.5), front = W(D) + a0 + (a0 > 10 ? r(0, 3) : 0), a = front + d / 2;
      if (!busy(D, sd, front)) {
        const x = cx(D) + sd * a, z = -D, y = h(x, z);
        houses.push({ x, y, z, rot: sd < 0 ? PI / 2 : -PI / 2, w, d, hgt: r(4.4, 6), rh: w * r(0.38, 0.48), ci: (rg() * HCOL.length) | 0, ri: rg() < 0.6 ? 0 : 1 });
        if (a0 < 10) {
          // hindringer langs husveggene (u langs elva, v på tvers)
          for (let u = -w / 2; u <= w / 2 + 0.01; u += 1.3) for (const v of [-d / 2, d / 2]) obs(x + v, z + u, 0.75, y + 8, 'hus');
          for (let v = -d / 2; v <= d / 2 + 0.01; v += 1.3) for (const u of [-w / 2, w / 2]) obs(x + v, z + u, 0.75, y + 8, 'hus');
        }
      }
      D += w + r(1.4, 3.2);
    }
  }
  // torget og lekeplassen har en husrekke lenger bak
  for (const [D0, D1] of [[144, 240], [246, 304], [508, 640]]) for (let D = D0 + 4; D < D1 - 4;) { const w = r(6, 8), d = r(6, 7), a = W(D) + 30 + d / 2, x = cx(D) - a, z = -D; houses.push({ x, y: h(x, z), z, rot: PI / 2, w, d, hgt: r(4.4, 6), rh: w * 0.42, ci: (rg() * HCOL.length) | 0, ri: rg() < 0.6 ? 0 : 1 }); D += w + r(1.5, 3); }
  // naust på kaia
  for (let D = 652; D < 745;) { const w = r(5, 6), d = r(7, 8), a = W(D) + 12.5 + d / 2, x = cx(D) - a, z = -D, y = h(x, z); houses.push({ x, y, z, rot: PI / 2, w, d, hgt: 3.2, rh: w * 0.5, ci: rg() < 0.75 ? 0 : 1, ri: 0 }); for (let u = -w / 2; u <= w / 2 + 0.01; u += 1.3) obs(x + d / 2, z - u, 0.75, y + 8, 'hus'); D += w + r(1, 2.5); }
  for (let D = 652; D < 745;) { const w = r(6, 8), d = r(6, 7), a = W(D) + 5 + d / 2, x = cx(D) + a, z = -D; houses.push({ x, y: h(x, z), z, rot: -PI / 2, w, d, hgt: r(4.4, 6), rh: w * 0.42, ci: (rg() * HCOL.length) | 0, ri: rg() < 0.6 ? 0 : 1 }); D += w + r(1.5, 3); }
  buildHouses(houses, grp);

  // lykter og benker
  const lamps = [], benches = [];
  for (let D = -30; D < 648; D += 16) {
    if (roadOf(D) !== undefined || Math.abs(D - (roadOf(D + 5) ?? 1e9)) < 6 || STAIRS.some(([d]) => Math.abs(D - d) < 3)) continue;
    lamps.push([D, -1]); if (D < 640) lamps.push([D + 8, 1]);
  }
  const lampPole = K.inst(new THREE.CylinderGeometry(0.07, 0.1, 4.2, 8), ringM, lamps.length, grp), lampHead = K.inst(new THREE.SphereGeometry(0.26, 14, 10), Lam(0xfff3d0, { emissive: 0xffd98a, emissiveIntensity: 0.9, roughness: 0.3 }), lamps.length, grp);
  {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
    lamps.forEach(([D, sd], i) => {
      const x = cx(D) + sd * (W(D) + 0.35), z = -D, y = h(x, z);
      m.compose(p.set(x, y + 2.1, z), q, s); lampPole.setMatrixAt(i, m);
      m.compose(p.set(x, y + 4.3, z), q, s); lampHead.setMatrixAt(i, m);
      obs(x, z, 0.15, y + 4.3, 'lykt');
    });
  }
  for (let D = 12; D < 505; D += r(22, 30)) { if (roadOf(D) !== undefined || Math.abs(D - (roadOf(D + 6) ?? 1e9)) < 8 || (D > 146 && D < 240)) continue; benches.push([cx(D) - (W(D) + 6.5), -D, -PI / 2]); }
  [[184, 9], [200, 9], [192, 19.5]].forEach(([D, a]) => benches.push([cx(D) - (W(D) + a), -D, a > 15 ? -PI / 2 : PI / 2]));
  {
    const seat = K.inst(new THREE.BoxGeometry(1.9, 0.1, 0.5), K.woodM, benches.length, grp), back = K.inst(new THREE.BoxGeometry(1.9, 0.45, 0.08), K.woodM, benches.length, grp), legs = K.inst(new THREE.BoxGeometry(0.1, 0.5, 0.5), ringM, benches.length * 2, grp);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), off = new THREE.Vector3();
    benches.forEach(([x, z, rot], i) => {
      const y = h(x, z); q.setFromAxisAngle(Y, rot);
      m.compose(p.set(x, y + 0.5, z), q, s); seat.setMatrixAt(i, m);
      off.set(0, 0.8, -0.24).applyQuaternion(q); m.compose(p.set(x + off.x, y + off.y, z + off.z), q, s); back.setMatrixAt(i, m);
      [-0.8, 0.8].forEach((u, k) => { off.set(u, 0.25, 0).applyQuaternion(q); m.compose(p.set(x + off.x, y + off.y, z + off.z), q, s); legs.setMatrixAt(i * 2 + k, m); obs(x + off.x, z + off.z, 0.5, y + 1.05, 'benk'); });
    });
  }

  // trær: bjørker i plantekasser langs promenaden, skog i liene
  const birch = [], pines = [], planters = [];
  for (let D = 6; D < 505; D += r(13, 19)) { if (roadOf(D) !== undefined || ROADS.some(d => Math.abs(D - d) < 7) || (D > 146 && D < 240)) continue; const x = cx(D) - (W(D) + 7.4), z = -D, y = h(x, z); birch.push({ x, z, y: y + 0.45, s: r(1.1, 1.4) }); planters.push([x, y, z]); obs(x, z, 0.7, y + 6, 'tre'); }
  for (let D = -40; D < LEN + 20; D += 3) for (const sd of [-1, 1]) {
    if (rg() > 0.6) continue;
    const a = W(D) + r(31, 75), x = cx(D) + sd * a, z = -D;
    if (ROADS.some(d => Math.abs(D - d) < 6)) continue;
    (rg() < 0.35 ? birch : pines).push({ x, z, y: h(x, z), s: r(1.3, 2.2) });
  }
  K.pines(pines, grp, 0x3d7a5f); K.birches(birch, grp);
  { const pm = K.inst(new THREE.BoxGeometry(1.5, 0.5, 1.5), K.woodM, planters.length, grp), m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3(); planters.forEach(([x, y, z], i) => { m.compose(p.set(x, y + 0.25, z), q, s); pm.setMatrixAt(i, m); }); }

  // velkomstport og skilt
  {
    const D = -4, a0 = W(D) + 0.6, a1 = W(D) + 7.2, y = base(D);
    [a0, a1].forEach(a => { const [x, z] = posA(D, -a); const p = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 4.6, 10), K.woodM); p.position.set(x, y + 2.3, z); p.castShadow = true; grp.add(p); obs(x, z, 0.2, y + 4.6, 'lykt'); });
    const [bx, bz] = posA(D, -(a0 + a1) / 2);
    const ban = new THREE.Mesh(new THREE.PlaneGeometry(a1 - a0 + 0.6, 1.3), Lam(0xffffff, { map: K.textTex(['Velkommen til Bygda'], 1024, 180, '#c4462f', '#fff6e8', 120), side: THREE.DoubleSide, roughness: 0.7 }));
    ban.position.set(bx, y + 4.1, bz); ban.rotation.y = 0; grp.add(ban);
  }
  const signs = () => {
    const put = (lines, D, a, w = 3, rot = 0.5) => { const sg = K.sign(lines, w), [x, z] = posA(D, a); sg.position.set(x, h(x, z), z); sg.rotation.y = rot; grp.add(sg); };
    put(['Torget'], 150, -(W(150) + 8.2), 2.6);
    put(['Lekeplass', 'med rørsklie'], 252, -(W(252) + 8.5), 3);
    put(['Hundeløpet', 'Bit i båndet til Lyn'], RACE0 - 6, -(W(RACE0) + 13.2), 3.4);
    put(['Fiskebrygga'], 650, -(W(650) + 9.5), 3);
  };
  (document.fonts ? Promise.race([document.fonts.ready, new Promise(ok => setTimeout(ok, 1500))]) : Promise.resolve()).then(signs);

  // torget: fontene, boder, flagg
  {
    const stone = Lam(0xc9c3b6, { map: K.rep(K.TX.rock, 2, 1), bumpMap: K.TX.rockBump, bumpScale: 1, roughness: 0.75 });
    const lathe = (pts, y) => { const m = new THREE.Mesh(new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(a, b)), 48), stone); m.position.set(FX, y, FZ); m.castShadow = m.receiveShadow = true; grp.add(m); return m; };
    lathe([[3.0, -0.3], [3.0, 0.55], [3.12, 0.66], [3.45, 0.66], [3.56, 0.55], [3.56, -0.1]], FY);
    lathe([[0.42, 0], [1.6, 0.18], [1.95, 0.36], [1.88, 0.42], [1.5, 0.3], [0.4, 0.3]], FY + 1.1);
    lathe([[0.3, 0], [0.9, 0.12], [1.05, 0.28], [0.98, 0.32], [0.3, 0.24]], FY + 2.08);
    const pil = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.5, 1.4, 16), stone); pil.position.set(FX, FY + 0.45, FZ); grp.add(pil);
    const pil2 = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 0.8, 14), stone); pil2.position.set(FX, FY + 1.7, FZ); grp.add(pil2);
    const sp = S(stone, 0.2, 0.3, 0.2, FX, FY + 2.6, FZ, grp);
    const wd = new THREE.Mesh(new THREE.CircleGeometry(3.02, 40), wMat); wd.rotation.x = -PI / 2; wd.position.set(FX, FY + 0.4, FZ); grp.add(wd);
    for (let i = 0; i < 26; i++) { const a = i / 26 * PI * 2, x = FX + Math.cos(a) * 3.28, z = FZ + Math.sin(a) * 3.28; plat(x, z, 0.42, FY + 0.66); obs(x, z, 0.36, FY + 0.66, 'stein'); }
    plat(FX, FZ, 1.9, FY + 1.48); obs(FX, FZ, 0.5, FY + 1.48, 'stein');
    plat(FX, FZ, 1.0, FY + 2.38);
    B.fountain = { x: FX, y: FY + 2.8, z: FZ };
    // boder
    const stalls = [[158, 'fisk', '#2f6fd2'], [169, 'frukt', '#d23b2f'], [181, 'blomst', '#3a9a5b']];
    stalls.forEach(([D, kind, c]) => {
      const a = W(D) + 21, x = cx(D) - a, z = -D, y = h(x, z), g = new THREE.Group(); g.position.set(x, y, z); grp.add(g);
      B.cull.push({ g });
      const ctr = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.0, 3.0), K.woodM); ctr.position.y = 0.5; ctr.castShadow = ctr.receiveShadow = true; g.add(ctr);
      [[-0.6, -1.45], [-0.6, 1.45], [0.8, -1.45], [0.8, 1.45]].forEach(([px, pz]) => { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.7, 6), ringM); p.position.set(px, 1.35, pz); g.add(p); });
      const aw = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.1, 3.4), [Lam(0xffffff), Lam(0xffffff), Lam(0xffffff, { map: stripeTex('#ffffff', c) }), Lam(0xffffff), Lam(0xffffff), Lam(0xffffff)]); aw.position.set(0.1, 2.62, 0); aw.rotation.z = 0.12; aw.castShadow = true; g.add(aw);
      for (let k = -1; k <= 1; k++) { obs(x, z + k * 1.05, 0.6, y + 1.0, 'kasse'); plat(x, z + k * 1.05, 0.7, y + 1.0); }
      plat(x + 0.1, z, 1.5, y + 2.68);
      if (kind === 'fisk') { const ice = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.08, 2.7), Lam(0xe8f4fb, { roughness: 0.2 })); ice.position.y = 1.04; g.add(ice); for (let k = 0; k < 4; k++) K.fish(lv, x + 0.1, z - 1.0 + k * 0.66, y + 1.28, 'fisk', grp); }
      else for (let k = 0; k < 14; k++) S(Lam(kind === 'frukt' ? pick([0xd8322a, 0xf0a020, 0x9bc93a]) : pick([0xff5fa2, 0xffd23a, 0xb87cff, 0xff7a3a]), { roughness: 0.5 }), 0.12, 0.12, 0.12, r(-0.4, 0.4), 1.12, r(-1.2, 1.2), g);
    });
    // kasser for å klatre opp på taket av blomsterboden
    {
      const D = 186.5, a1 = W(D) + 17.6, x1 = cx(D) - a1, z1 = -D, y1 = h(x1, z1);
      const crate = (x, z, y0, s) => { const c = new THREE.Mesh(boxG, Lam(0xb8874e, { map: K.TX.wood, bumpMap: K.TX.woodBump, bumpScale: 1, roughness: 0.8 })); c.scale.setScalar(s); c.position.set(x, y0 + s / 2, z); c.castShadow = c.receiveShadow = true; grp.add(c); plat(x, z, s * 0.62, y0 + s); obs(x, z, s * 0.5, y0 + s, 'kasse'); };
      crate(x1, z1, y1, 0.85);
      crate(x1 - 1.4, z1 + 0.3, y1, 0.85); crate(x1 - 1.4, z1 + 0.3, y1 + 0.85, 0.85);
      K.fish(lv, cx(181) - (W(181) + 20.9), -181, h(cx(181) - (W(181) + 21), -181) + 3.4, 'gull', grp, { gi: 2 });
    }
    // flaggstenger og vimpler
    [[176, 25], [208, 25]].forEach(([D, a]) => {
      const x = cx(D) - (W(D) + a), z = -D, y = h(x, z);
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 9, 8), Lam(0xf4f4f0, { roughness: 0.4 })); p.position.set(x, y + 4.5, z); p.castShadow = true; grp.add(p);
      S(Lam(0xf2c230, { metalness: 0.8, roughness: 0.3 }), 0.12, 0.12, 0.12, x, y + 9.05, z, grp);
      const fg = new THREE.Group(); fg.position.set(x, y + 8.2, z); grp.add(fg);
      const f = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.6, 8, 1), Lam(0xffffff, { map: flagTex, side: THREE.DoubleSide, roughness: 0.8 })); f.position.x = 1.1; fg.add(f);
      B.flags.push({ g: fg, m: f, base: f.geometry.attributes.position.array.slice() });
      obs(x, z, 0.12, y + 9, 'lykt');
    });
  }

  // lekeplassen med rørsklie
  {
    const TD = 268, ta = W(TD) + 16, tx = cx(TD) - ta, tz = -TD, gy = h(tx, tz), top = gy + 3.3;
    const wood = K.woodM, red = K.Phys({ color: 0xe8492e, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.1, side: THREE.DoubleSide }), yel = Lam(0xf2c230, { roughness: 0.5 });
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([i, j]) => { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 4.6, 8), wood); p.position.set(tx + i * 1.1, gy + 2.3, tz + j * 1.1); p.castShadow = true; grp.add(p); obs(tx + i * 1.1, tz + j * 1.1, 0.12, gy + 3.2, 'lykt'); });
    const pf = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.2, 2.4), wood); pf.position.set(tx, top - 0.1, tz); pf.castShadow = pf.receiveShadow = true; grp.add(pf);
    plat(tx, tz, 1.25, top);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.9, 1.3, 4), yel); roof.rotation.y = PI / 4; roof.position.set(tx, top + 1.95, tz); roof.castShadow = true; grp.add(roof);
    [[-1, 0], [1, 0]].forEach(([i]) => { const rl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.6, 2.4), yel); rl.position.set(tx + i * 1.15, top + 0.35, tz); grp.add(rl); });
    // klatreklosser
    const blk = (z, tp, col) => { const b = new THREE.Mesh(boxG, Lam(col, { roughness: 0.5 })); b.scale.set(1.2, tp - gy, 1.2); b.position.set(tx, (tp + gy) / 2, z); b.castShadow = b.receiveShadow = true; grp.add(b); plat(tx, z, 0.78, tp); obs(tx, z, 0.62, tp, 'kasse'); };
    blk(tz + 3.4, gy + 1.0, 0x3a9ad9); blk(tz + 2.05, gy + 2.15, 0x9bc93a);
    K.fish(lv, tx, tz, top + 0.9, 'gull', grp, { gi: 3 });
    // sklia: spiral nedover på nedstrømssiden
    const R = 2.2, C = { x: tx, z: tz - (1.1 + R) }, N = 32, pts = [[tx, top, tz - 0.4]];
    for (let k = 0; k <= N; k++) { const th = k / N * 2.5 * PI, y = top - 0.15 - (top - 0.15 - (gy + 0.5)) * (k / N); pts.push([C.x + R * Math.sin(th), y, C.z + R * Math.cos(th)]); }
    pts.push([C.x + R, gy + 0.25, C.z - 1.6], [C.x + R, gy + 0.08, C.z - 3.6]);
    B.slidePts = pts; B.slideTop = { x: tx, z: tz - 0.9, y: top };
    const curve = new THREE.CatmullRomCurve3(pts.slice(1).map(p => new THREE.Vector3(p[0], p[1], p[2])));
    { // halvrør
      const n = 120, M = 12, rad = 0.62, pos = [], idx = [], P = new THREE.Vector3(), T = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), sd = new THREE.Vector3(), ul = new THREE.Vector3();
      for (let i = 0; i <= n; i++) {
        curve.getPointAt(i / n, P); curve.getTangentAt(i / n, T);
        sd.crossVectors(T, up).normalize(); ul.crossVectors(sd, T).normalize();
        const cxx = P.x + ul.x * rad, cy = P.y + ul.y * rad, cz = P.z + ul.z * rad;
        for (let j = 0; j <= M; j++) { const ph = -1.8 + 3.6 * j / M, c = Math.cos(ph), s = Math.sin(ph); pos.push(cxx + rad * (-ul.x * c + sd.x * s), cy + rad * (-ul.y * c + sd.y * s), cz + rad * (-ul.z * c + sd.z * s)); }
      }
      for (let i = 0; i < n; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
      const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); hg.setIndex(idx); hg.computeVertexNormals();
      const hm = new THREE.Mesh(hg, red); hm.castShadow = hm.receiveShadow = true; grp.add(hm);
      const cp = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, top - gy, 8), yel); cp.position.set(C.x, (top + gy) / 2, C.z); grp.add(cp); obs(C.x, C.z, 0.18, top, 'lykt');
    }
    [6, 12, 18, 24].forEach(k => { const p = pts[k + 1]; K.fish(lv, p[0], p[2], p[1] + 0.65, 'fisk', grp); });
    // husker og sandkasse
    {
      const sD = 290, sa = W(sD) + 18, sx = cx(sD) - sa, sz = -sD, sy = h(sx, sz);
      [-1.6, 1.6].forEach(dz => [-1, 1].forEach(k => { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.3, 8), wood); l.position.set(sx + k * 0.9, sy + 1.5, sz + dz); l.rotation.x = k * 0.0; l.rotation.z = k * 0.28; grp.add(l); }));
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.6, 8), wood); bar.rotation.x = PI / 2; bar.position.set(sx, sy + 3.1, sz); grp.add(bar);
      [-0.8, 0.8].forEach((dz, i) => { const sg = new THREE.Group(); sg.position.set(sx, sy + 3.05, sz + dz); grp.add(sg); [-0.25, 0.25].forEach(k => { const rp = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 2.4, 4), ringM); rp.position.set(k, -1.2, 0); sg.add(rp); }); const st = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.06, 0.3), i ? red : yel); st.position.y = -2.4; sg.add(st); B.swings.push({ g: sg, ph: i * 1.3 }); });
      obs(sx, sz - 1.6, 0.4, sy + 3, 'lykt'); obs(sx, sz + 1.6, 0.4, sy + 3, 'lykt');
      const bx = cx(258) - (W(258) + 13), bz = -258, by = h(bx, bz);
      const box = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.35, 3.4), wood); box.position.set(bx, by + 0.17, bz); grp.add(box);
      const sand = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.36, 3.1), Lam(0xe8d4a0, { bumpMap: K.TX.snowBump, bumpScale: 2, roughness: 1 })); sand.position.set(bx, by + 0.19, bz); grp.add(sand);
      S(Lam(0xd23b2f, { roughness: 0.4 }), 0.25, 0.25, 0.25, bx + 0.6, by + 0.45, bz - 0.4, grp);
    }
  }

  // hagen med gullfisk (smug mellom husene)
  {
    const D = 400, a = W(D) + 19.5, x = cx(D) - a, z = -D, y = h(x, z);
    const fence = [];
    for (let t = 0; t < 26; t++) { const ang = t / 26 * PI * 2, fx = x + Math.cos(ang) * 4.2, fz = z + Math.sin(ang) * 4.2; if (Math.cos(ang) > 0.85) continue; fence.push([fx, fz]); obs(fx, fz, 0.18, y + 1.1, 'kasse'); }
    const fp = K.inst(new THREE.BoxGeometry(0.14, 1.1, 0.14), Lam(0xf3efe4), fence.length, grp), m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
    fence.forEach(([fx, fz], i) => { m.compose(p.set(fx, y + 0.55, fz), q, s); fp.setMatrixAt(i, m); });
    K.birches([{ x: x - 2, z: z + 1.5, y, s: 1.3 }], grp); obs(x - 2, z + 1.5, 0.4, y + 6, 'tre');
    for (let k = 0; k < 8; k++) S(Lam(0xd8322a, { roughness: 0.35 }), 0.1, 0.1, 0.1, x - 2 + r(-1.2, 1.2), y + 5.2 + r(-0.6, 0.6), z + 1.5 + r(-1.2, 1.2), grp);
    const gn = new THREE.Group(); gn.position.set(x + 1.5, y, z - 1.8); grp.add(gn);
    S(Lam(0x2f6fd2), 0.22, 0.28, 0.2, 0, 0.3, 0, gn); S(Lam(0xf1c7a3), 0.15, 0.15, 0.15, 0, 0.66, 0, gn); S(Lam(0xf3f3f3), 0.14, 0.12, 0.1, 0, 0.57, 0.08, gn);
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.42, 12), Lam(0xd23b2f)); hat.position.y = 0.95; gn.add(hat);
    K.fish(lv, x + 0.5, z, y + 0.9, 'gull', grp, { gi: 5 });
  }

  // båter
  const boat = (D, xp, len, col, gold) => {
    const x = cx(D) + xp, z = -D, b = mkBoat(len, col), wl = lvl(D); b.position.set(x, wl + 0.05, z); b.rotation.y = Math.atan(dcx(D)); grp.add(b); // dekket ca. 0,5 m over vannet
    for (let k = -1; k <= 1; k++) { const zz = z + k * len * 0.3; obs(x, zz, len * 0.17, wl + 0.4, 'baat', wl - 2.5); plat(x, zz, len * 0.2, wl + 0.5); }
    B.boats = B.boats || []; B.boats.push({ g: b, y: wl + 0.05, ph: rg() * 6 });
    B.cull.push({ g: b });
    if (gold !== undefined) K.fish(lv, x, z + len * 0.25, wl + 1.2, 'gull', grp, { gi: gold });
  };
  boat(430, 3.2, 5, 0x2f6fd2, 6);
  boat(232, -3.0, 4.4, 0xf3efe4);
  boat(675, 12, 7, 0xd23b2f); boat(705, 10, 6, 0x3a9a5b); boat(720, -6, 6.5, 0xf3efe4);

  // brygga
  {
    const D = (PD0 + PD1) / 2, y = base(D), wl = lvl(D), c = cx(D), a1 = W(D) + 0.5;
    const deck = new THREE.Mesh(new THREE.BoxGeometry(a1 - PA0, 0.25, PD1 - PD0), Lam(0x9c6e44, { map: K.rep(K.TX.wood, 4, 2), bumpMap: K.rep(K.TX.woodBump, 4, 2), bumpScale: 1, roughness: 0.8 }));
    deck.position.set(c - (PA0 + a1) / 2, y - 0.12, -D); deck.castShadow = deck.receiveShadow = true; grp.add(deck);
    for (let a = PA0; a <= a1; a += 1.0) for (let dz = PD0; dz <= PD1; dz += 1.0) plat(c - a, -dz, 0.72, y);
    for (let a = PA0 + 0.3; a <= a1; a += 2.2) [PD0 + 0.2, PD1 - 0.2].forEach(dz => { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 3, 8), K.woodM); p.position.set(c - a, wl - 0.8, -dz); grp.add(p); obs(c - a, -dz, 0.2, wl + 0.85, 'kasse', wl - 3); });
    K.fish(lv, c - 15, -D, wl + 0.1, 'gull', grp, { gi: 9 });
    for (let k = 0; k < 3; k++) K.fish(lv, c - 12 - k * 2.5, -D, wl + 0.1, 'fisk', grp);
    B.pier = { x: c, D, y };
  }

  // hundeløpet
  {
    const lineM = Lam(0xf6f6f2, { roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    [1.2, 4.3, 7.7, 10.8].forEach(off => K.grid(90, 1, (u, v) => { const D = RACE0 - 4 + (RACE1 - RACE0 + 10) * v; return [laneX(D, off) + (u - 0.5) * 0.16, -D]; }, h, 0.03, lineM, grp));
    const chk = K.drawTex(64, (x, s) => { for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { x.fillStyle = (i + j) % 2 ? '#111' : '#fff'; x.fillRect(i * 8, j * 8, 8, 8); } }, SRGB);
    [[RACE0, lineM], [RACE1, Lam(0xffffff, { map: chk, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })]].forEach(([D, m]) => K.grid(1, 8, (u, v) => [laneX(D, 10.8 - 9.6 * u), -(D - 0.4 + 0.8 * v)], h, 0.035, m, grp, [8, 1]));
    [[RACE0, 'START'], [RACE1, 'MÅL']].forEach(([D, t]) => {
      const y = base(D);
      [0.6, 11.4].forEach(off => { const x = laneX(D, off), p = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 4.4, 10), Lam(0xf4f4f0)); p.position.set(x, y + 2.2, -D); p.castShadow = true; grp.add(p); obs(x, -D, 0.2, y + 4.4, 'lykt'); });
      const ban = new THREE.Mesh(new THREE.PlaneGeometry(11.4, 1.2), Lam(0xffffff, { map: K.textTex([t], 1024, 110, '#2f6fd2', '#ffffff', 92), side: THREE.DoubleSide })); ban.position.set(laneX(D, 6), y + 3.9, -D); grp.add(ban);
    });
    // godbiter og kjegler
    const boneM = Lam(0xf3e6c8, { roughness: 0.6 }), coneM = Lam(0xf06a1c, { roughness: 0.5 }), stripeM = Lam(0xffffff, { roughness: 0.5 });
    // godbitene ligger to og to på samme side; kjeglene står utenfor den rette linjen mellom dem
    [[535, 1.7], [552, 1.7], [568, -1.7], [585, -1.7], [602, 1.7], [618, 1.7], [633, 0]].forEach(([D, lat]) => {
      const x = laneX(D, LANE) + lat, z = -D, y = h(x, z) + 0.7, g = new THREE.Group(); g.position.set(x, y, z); grp.add(g);
      const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.6, 8), boneM); sh.rotation.z = PI / 2; g.add(sh);
      [[-0.3, 0.07], [-0.3, -0.07], [0.3, 0.07], [0.3, -0.07]].forEach(([bx, by]) => S(boneM, 0.1, 0.1, 0.1, bx, by, 0, g));
      g.add(K.glow(1.6));
      B.bones.push({ g, x, y, z, on: true }); const bn = B.bones[B.bones.length - 1]; B.cull.push({ g, on: () => bn.on });
    });
    [[544, -1.3], [552, -0.6], [560, 2.4], [577, 1.3], [585, 0.6], [593, -2.4], [610, -1.3], [626, -1.4]].forEach(([D, lat]) => {
      const x = laneX(D, LANE) + lat, z = -D, y = h(x, z), g = new THREE.Group(); g.position.set(x, y, z); grp.add(g);
      const cm = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.75, 16), coneM); cm.position.y = 0.38; cm.castShadow = true; g.add(cm);
      const st = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.19, 0.12, 16), stripeM); st.position.y = 0.42; g.add(st);
      const bs = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.06, 0.6), coneM); bs.position.y = 0.03; g.add(bs);
      B.cones.push({ g, x, y, z, on: true, fall: 0 }); B.cull.push({ g });
    });
    K.fish(lv, laneX(600, LANE) - 2.45, -600, h(laneX(600, LANE) - 2.45, -600) + 0.9, 'gull', grp, { gi: 8 });
    // tilskuere
    for (let k = 0; k < 7; k++) { const D = 540 + k * 15 + r(-3, 3), p = mkPerson({ shirt: pick([0xd23b2f, 0x2f6fd2, 0xf2c230, 0x3a9a5b, 0xb87cff]), hair: pick([0x5a3a22, 0xe0b060, 0x2a1a10, 0xa0522d]), bun: rg() < 0.4, hat: rg() < 0.3 ? 'cap' : null, capC: pick([0xd23b2f, 0x2f6fd2]) }); const x = laneX(D, 13.5 + r(0, 1.5)), z = -D; p.g.position.set(x, h(x, z), z); p.g.rotation.y = PI / 2; grp.add(p.g); obs(x, z, 0.5, h(x, z) + 2.6, 'folk'); B.people.push(Object.assign(p, { cheer: true })); }
  }

  // hunder og eiere
  const DOGS = [
    { name: 'Bamse', d0: 22, d1: 128, off: DOGW, vmax: 16, look: { c: 0xd9a05b, c2: 0xe9c08b, c3: 0xb87f3f, sz: 1.15 }, owner: { name: 'Mia', shirt: 0xd23b2f, hair: 0x5a3a22, bun: true } },
    { name: 'Pelle', d0: 206, d1: 316, off: DOGW, vmax: 17, look: { c: 0x7a3e1c, c2: 0x9a5a2c, c3: 0x5a2c12, legs: 0.28, long: 0.75, sz: 1.0 }, owner: { name: 'Ola', shirt: 0x3a9a5b, hair: 0xe0b060, hat: 'cap', capC: 0xf2c230 } },
    { name: 'Tassen', d0: 345, d1: 483, off: DOGW, vmax: 18, look: { c: 0x7d858f, c2: 0xf2f2f2, c3: 0x4a5058, ear: 'up', curl: true, sz: 1.2 }, owner: { name: 'Siri', shirt: 0xb87cff, hair: 0x2a1a10 } },
    { name: 'Lyn', d0: RACE0, d1: 650, off: LANE, vmax: 14, race: true, look: { c: 0xc9c5c0, c2: 0xf2f0ec, c3: 0xa8a29c, legs: 0.62, long: 0.52, sz: 1.1, collar: 0x2f6fd2 } }
  ];
  const leashM = Lam(0xd6403a, { roughness: 0.6 }), leashG = new THREE.CylinderGeometry(0.035, 0.035, 1, 6); leashG.translate(0, 0.5, 0);
  DOGS.forEach(o => {
    const d = Object.assign(mkDog(o.look), o, { st: 'wait', D: o.d0, x: laneX(o.d0, o.off), z: -o.d0, hd: PI, v: 0, run: 0 });
    grp.add(d.g);
    d.leash = K.inst(leashG, leashM, 12, grp); d.leash.castShadow = false;
    d.bub = new THREE.Sprite(new THREE.SpriteMaterial({ map: bubbleTex('Bit!'), depthWrite: false })); d.bub.scale.set(1.3, 1.3, 1); d.bub.visible = false; grp.add(d.bub);
    if (o.owner) { const p = mkPerson(o.owner); const x = laneX(o.d1 + 2.6, o.off - 1.4), z = -(o.d1 + 2.6); p.g.position.set(x, h(x, z), z); p.g.rotation.y = 0; grp.add(p.g); obs(x, z, 0.5, h(x, z) + 2.6, 'folk'); d.owner = p; B.people.push(p); }
    B.dogs.push(d);
  });
  B.lyn = B.dogs[3];
  B.people.forEach(p => B.cull.push({ g: p.g })); B.dogs.forEach(d => B.cull.push({ g: d.g }));
  [[0x2a2a2c, 0x3a3a3c, 2.6, 'Rapp', 15.2], [0xf4f4f0, 0xffffff, 9.4, 'Kvikk', 14.7]].forEach(([c, c2, off, name, vmax], i) => {
    const d = Object.assign(mkDog({ c, c2, c3: c, legs: 0.58, sz: 1.1, spots: i === 1, ear: i ? 'flop' : 'flop', collar: i ? 0xd23b2f : 0xf2c230 }), { name, off, vmax, s: RACE0, v: 0, D: RACE0, ph: i * 2 });
    grp.add(d.g); RACE.rivals.push(d); B.cull.push({ g: d.g });
  });
  // Turid ved mål, Fiskar-Frida og Bjarne
  {
    const t = mkPerson({ shirt: 0xf06a1c, hair: 0xa0522d, bun: true }), D = RACE1 + 3, x = laneX(D, 13), z = -D; t.g.position.set(x, h(x, z), z); t.g.rotation.y = PI / 2 + 0.4; grp.add(t.g); obs(x, z, 0.5, h(x, z) + 2.6, 'folk'); B.turid = Object.assign(t, { x, z }); B.people.push(t);
    const pod = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.6, 1.4), Lam(0xf2c230, { roughness: 0.4 })); const px = laneX(D, 11.4), pz = -D - 2.5; pod.position.set(px, h(px, pz) + 0.3, pz); grp.add(pod); plat(px, pz, 0.85, h(px, pz) + 0.6); obs(px, pz, 0.7, h(px, pz) + 0.6, 'kasse');
  }
  {
    const D = PD0 - 1.5, x = cx(D) - (W(D) + 2.6), z = -D, f = mkPerson({ shirt: 0xf2c11a, pants: 0x2a3a4a, hat: 'sydvest' }); f.g.position.set(x, h(x, z), z); f.g.rotation.y = PI / 2; grp.add(f.g); obs(x, z, 0.5, h(x, z) + 2.6, 'folk'); B.frida = Object.assign(f, { x, z }); B.people.push(f);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 3.2, 6), K.woodM); rod.position.set(0.1, 1.2, 0.9); rod.rotation.x = 0.9; f.arms[1].add(rod); rod.position.set(0, -0.8, 0.9);
    const b1 = mkBeaver(1.0, 0xd23b2f), bD = 2, bx = cx(bD) - (W(bD) + 1.6), bz = -bD; b1.g.position.set(bx, h(bx, bz), bz); b1.g.rotation.y = PI / 2 + 0.6; grp.add(b1.g); B.bj1 = Object.assign(b1, { x: bx, z: bz, y: h(bx, bz), leave: 0 }); obs(bx, bz, 0.6, h(bx, bz) + 1.8, 'folk');
    B.bj1obs = lv.obs[lv.obs.length - 1];
    const b2 = mkBeaver(1.0, 0xd23b2f), ex = B.pier.x - (PA0 + 0.9), ez = -B.pier.D; b2.g.position.set(ex, B.pier.y, ez); b2.g.rotation.y = PI / 2; grp.add(b2.g); B.bj2 = Object.assign(b2, { x: ex, z: ez }); obs(ex, ez, 0.6, B.pier.y + 1.8, 'folk');
    B.cull.push({ g: b2.g }, { g: b1.g, on: () => B.bj1.leave < 1 }, { g: f.g }, { g: B.turid.g });
  }
  // mål
  {
    const D = FINISH, a0 = W(D) + 1, a1 = W(D) + 11.5, y = base(D);
    [a0, a1].forEach(a => { const [x, z] = posA(D, -a); const p = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 4.6, 10), K.woodM); p.position.set(x, y + 2.3, z); grp.add(p); obs(x, z, 0.2, y + 4.6, 'lykt'); });
    const [bx, bz] = posA(D, -(a0 + a1) / 2);
    const ban = new THREE.Mesh(new THREE.PlaneGeometry(a1 - a0 + 0.6, 1.3), Lam(0xffffff, { map: K.textTex(['Mot Den store demningen'], 1024, 160, '#7a4a2a', '#fff6e8', 100), side: THREE.DoubleSide, roughness: 0.7 }));
    ban.position.set(bx, y + 4.1, bz); grp.add(ban);
  }

  // boss
  const TR = [[45, 2, 1, 'flaske'], [96, -(W(96) + 5.2), 0, 'boks'], [176, -1.5, 1, 'pose'], [228, -(W(228) + 22), 0, 'boks'], [286, 2.5, 1, 'stovel'], [375, -2, 1, 'flaske'], [458, -(W(458) + 4.8), 0, 'pose'], [600, 3, 1, 'boks']];
  TR.forEach(([D, xp, wet, kind]) => {
    const x = cx(D) + xp, z = -D, g = new THREE.Group(); grp.add(g);
    if (kind === 'flaske') { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.55, 12), K.Phys({ color: 0x3f8f4f, roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.8, clearcoat: 1, depthWrite: false })); b.rotation.z = PI / 2; g.add(b); const nk = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.2, 8), b.material); nk.rotation.z = PI / 2; nk.position.x = 0.36; g.add(nk); }
    else if (kind === 'boks') { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.3, 14), K.Phys({ color: 0xd23b2f, metalness: 0.8, roughness: 0.3 })); b.rotation.z = 1.2; g.add(b); }
    else if (kind === 'pose') { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 1), Lam(0xf4f4f4, { flatShading: true, transparent: true, opacity: 0.9, roughness: 0.4 })); b.scale.set(1, 0.6, 0.9); g.add(b); }
    else { const b = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.45, 0.5), Lam(0x2f5a2a, { roughness: 0.5 })); g.add(b); const t = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.18, 0.4), b.material); t.position.set(0, -0.16, 0.38); g.add(t); g.rotation.z = 1.3; }
    g.traverse(m => { if (m.isMesh) m.castShadow = true; });
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: K.glowTex, color: 0x9fe8ff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); sp.scale.set(1.6, 1.6, 1); g.add(sp);
    const y = wet ? lvl(D) + 0.05 : h(x, z) + 0.3;
    g.position.set(x, y, z);
    B.trash.push({ g, x, y, z, wet, on: true, ph: rg() * 6 });
    const tr = B.trash[B.trash.length - 1]; B.cull.push({ g, on: () => tr.on });
  });

  // blomsterpotter midt i hundesporet: må styres rundt
  {
    const pots = [], potM = Lam(0xb5603a, { roughness: 0.8 }), soil = Lam(0x4a3020);
    for (const d of DOGS) if (!d.race) for (let D = d.d0 + 24, k = 0; D < d.d1 - 12; D += 19, k++) {
      const x = laneX(D, d.off) + (k % 2 ? 1.1 : -1.1), z = -D, y = h(x, z), g = new THREE.Group(); g.position.set(x, y, z); grp.add(g);
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.32, 0.6, 14), potM); p.position.y = 0.3; p.castShadow = true; g.add(p);
      const s = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.04, 14), soil); s.position.y = 0.58; g.add(s);
      for (let i = 0; i < 6; i++) S(Lam(pick([0xff5fa2, 0xffd23a, 0xb87cff, 0xff7a3a, 0xffffff])), 0.12, 0.1, 0.12, r(-0.25, 0.25), 0.72 + r(0, 0.15), r(-0.25, 0.25), g);
      S(Lam(0x5f9a3a, { roughness: 0.8 }), 0.3, 0.12, 0.3, 0, 0.64, 0, g);
      obs(x, z, 0.42, y + 0.9, 'potte'); pots.push(g); B.cull.push({ g });
    }
  }
  // fisk
  for (const d of DOGS) if (!d.race) for (let D = d.d0 + 9; D < d.d1 - 6; D += 3.2) { if ((((D - d.d0) / 3.2) | 0) % 7 > 4) continue; const lat = 2.1 * Math.sin((D - d.d0) * 0.1), x = laneX(D, d.off) + lat, z = -D; if (lv.obs.some(o => o.kind === 'potte' && (o.x - x) ** 2 + (o.z - z) ** 2 < 1.6)) continue; K.fish(lv, x, z, h(x, z) + 0.85, 'fisk', grp); }
  for (let D = 8; D < 700; D += 22) { if (ROADS.some(d => Math.abs(D - d) < 8)) continue; const xp0 = (W(D) - 1.6) * Math.sin(D * 0.05); for (let k = 0; k < 3; k++) { const d = D + k * 2.2; K.fish(lv, cx(d) + xp0, -d, lvl(d) + 0.15, 'fisk', grp); } }
  ROADS.forEach((Dr, i) => { const c = cx(Dr), wl = lvl(Dr); K.fish(lv, c, -Dr, wl + 0.1, 'gull', grp, { gi: [0, 4, 7][i] }); [-3.2, 3.2].forEach(px => [-2, 2].forEach(dz => K.fish(lv, c + px, -Dr + dz, wl + 0.1, 'fisk', grp))); });
  [70, 190, 262, 400, 470, 560, 620].forEach((D, i) => K.fish(lv, cx(D) + (i % 2 ? 2 : -2), -D, lvl(D) + 0.15, 'laks', grp));
  [668, 690, 712].forEach((D, i) => K.fish(lv, cx(D) + (i - 1) * 4, -D, lvl(D), 'laks', grp, { jump: 3.6 + i * 0.4, dir: PI / 2 }));
  K.fish(lv, FX, FZ, FY + 3.2, 'gull', grp, { gi: 1 });
  for (let k = 0; k < 4; k++) K.fish(lv, FX + Math.cos(k * 1.57) * 2.2, FZ + Math.sin(k * 1.57) * 2.2, FY + 0.5, 'fisk', grp);
  // små ting tegnes bare når oteren er i nærheten: jo mindre, jo kortere avstand
  {
    const skip = new Set([...B.cull.map(c => c.g), ...lv.fishes.map(f => f.m), ...B.cars.map(c => c.g)]), box = new THREE.Box3(), sz = new THREE.Vector3(), ctr = new THREE.Vector3();
    grp.updateMatrixWorld(true);
    grp.children.forEach(o => {
      if (o.isInstancedMesh || skip.has(o)) return;
      box.setFromObject(o); if (box.isEmpty()) return;
      box.getSize(sz); const s = sz.length(); if (s > 40) return;
      box.getCenter(ctr); B.cull.push({ g: o, x: ctr.x, z: ctr.z, d: 85 + s * 6 });
    });
    B.cars.forEach(c => B.cull.push({ g: c.g, d: 140 }));
    // småbiter (øyne, knapper, nese …) kaster ikke skygge: sparer mange tegnekall i skyggepasset
    const ws = new THREE.Vector3();
    grp.traverse(o => {
      if (!o.isMesh || o.isInstancedMesh || !o.castShadow) return;
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      o.getWorldScale(ws);
      if (o.geometry.boundingSphere.radius * Math.max(ws.x, ws.y, ws.z) < 0.14) o.castShadow = false;
    });
  }
};

// ---------- hjelpere for spillet ----------
const v3 = new THREE.Vector3(), v3b = new THREE.Vector3(), m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), YV = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
const wet = () => O.mode === 'swim' || O.mode === 'back';
function drawLeash(d, ex, ey, ez, sag) {
  d.att.getWorldPosition(v3);
  const sx = v3.x, sy = v3.y, sz = v3.z, n = 12;
  let px = sx, py = sy, pz = sz;
  for (let i = 1; i <= n; i++) {
    const t = i / n, x = sx + (ex - sx) * t, z = sz + (ez - sz) * t, y = sy + (ey - sy) * t - sag * 4 * t * (1 - t);
    v3b.set(x - px, y - py, z - pz); const len = v3b.length() || 0.001; v3b.divideScalar(len);
    qq.setFromUnitVectors(YV, v3b); m4.compose(v3.set(px, py, pz), qq, one.set(1, len, 1)); d.leash.setMatrixAt(i - 1, m4);
    px = x; py = y; pz = z;
  }
  one.set(1, 1, 1);
  d.leash.instanceMatrix.needsUpdate = true;
}
function placeDog(d, D, off, dt, run) {
  const f = fwd(D); d.D = D; d.x = laneX(D, off); d.z = -D; d.hd = Math.atan2(f.x, f.z);
  d.g.position.set(d.x, h(d.x, d.z), d.z); d.g.rotation.y = d.hd;
  animDog(d, dt, run);
}
function animDog(d, dt, run) {
  d.ph += dt * (run ? 3 + run * 0.9 : 0);
  const sw = run ? Math.sin(d.ph) : 0;
  d.legs.forEach((l, i) => l.rotation.x = (i < 2 ? sw : -sw) * (i % 2 ? 1 : 0.8) * 0.9);
  d.root.position.y = run ? Math.abs(Math.sin(d.ph)) * 0.08 : 0;
  d.tail.rotation.y = Math.sin(performance.now() / 1000 * (run ? 16 : 11) + d.ph) * 0.6;
  d.head.rotation.x = run ? -0.15 : Math.sin(performance.now() / 700 + d.ph) * 0.08;
  d.head.rotation.z = run ? 0 : Math.sin(performance.now() / 900 + d.ph) * 0.15;
  d.tongue.visible = !!run;
}
function mouth() { K.OT.head.getWorldPosition(v3); const f = Math.sin(O.hd), g = Math.cos(O.hd); return [v3.x + f * 0.45, v3.y + 0.1, v3.z + g * 0.45]; }

// ---------- å bli dratt av hunden ----------
function bite(d) {
  const f = fwd(d.D), hd = Math.atan2(f.x, f.z), rx = -Math.cos(hd), rz = Math.sin(hd);
  const lat = clamp((O.x - d.x) * rx + (O.z - d.z) * rz, -2.2, 2.2);
  O.tow = { dog: d, s: d.D, v: 0, lat, race: !!d.race };
  O.mode = 'slide'; O.ws = 0; d.st = 'run';
  SND.voff(); K.sfx('flop'); K.pop('Voff!', '', { x: d.x, y: d.g.position.y, z: d.z });
  if (d.race) { RACE.st = 'count'; RACE.cd = 3.2; RACE.t = 0; RACE.boost = RACE.slow = 0; RACE.won = false; RACE.rivals.forEach(rv => { rv.s = RACE0; rv.v = 0; }); B.bones.forEach(b => { b.on = true; b.g.visible = true; }); B.cones.forEach(c => { c.on = true; c.fall = 0; c.g.rotation.set(0, 0, 0); c.g.position.y = c.y; }); K.msg('Hundeløpet! Gjør deg klar...', 1.4); }
  else K.tip('tow', K.isTouch ? 'Wiii! Styr med spaken for å fange fisk. Trykk Mage for å slippe.' : 'Wiii! Styr med piltastene for å fange fisk. Trykk Shift for å slippe.');
}
function release(atEnd) {
  const t = O.tow; if (!t) return; O.tow = null;
  const d = t.dog, sp = Math.hypot(O.vx, O.vz), cap = t.v + 1;
  if (sp > cap) { O.vx *= cap / sp; O.vz *= cap / sp; }
  O.mode = 'slide'; O.slideT = 0; O.vy = 0;
  if (!t.race) {
    d.st = atEnd ? 'done' : 'alone';
    if (atEnd) { G.score += 50; K.pop('+50 Hundevenn!', 'g'); if (d.owner) setTimeout(() => K.pop(`${d.name}! Flink bisk!`, '', { x: d.owner.g.position.x, y: d.owner.g.position.y + 1.2, z: d.owner.g.position.z }), 300); }
  }
}
lv.tow = function (dt, inp) {
  const t = O.tow, d = t.dog;
  let vmax = d.vmax;
  if (t.race) {
    if (RACE.st === 'count') vmax = 0;
    else vmax = d.vmax + (RACE.boost > 0 ? 5.5 : 0) - (RACE.slow > 0 ? 7 : 0);
    RACE.boost -= dt; RACE.slow -= dt;
  }
  const left = d.d1 - t.s, brake = Math.sqrt(Math.max(0, left) * 2 * 8);
  t.v += clamp(Math.min(vmax, brake + 0.4) - t.v, -14 * dt, 7 * dt);
  t.s += t.v * dt;
  placeDog(d, t.s, d.off, dt, t.v);
  const f = fwd(t.s), hd = d.hd, rx = -Math.cos(hd), rz = Math.sin(hd);
  t.lat = clamp(t.lat + inp.turn * 5.5 * dt, -2.2, 2.2);
  const nx = d.x - f.x * 2.9 + rx * t.lat, nz = d.z - f.z * 2.9 + rz * t.lat, k = Math.min(1, 12 * dt);
  const ox = O.x, oz = O.z;
  O.x += (nx - O.x) * k; O.z += (nz - O.z) * k;
  O.vx = (O.x - ox) / Math.max(dt, 1e-3); O.vz = (O.z - oz) / Math.max(dt, 1e-3);
  O.y = K.ground(O.x, O.z, O.y + 0.5); O.vy = 0; O.gr = true; O.mode = 'slide'; O.slideT += dt;
  O.hd = Math.atan2(d.x - O.x, d.z - O.z);
  if (!t.race) for (const ob of lv.obs) {
    if (!TOWHIT[ob.kind] || ob.on === false) continue;
    const dx = O.x - ob.x, dz = O.z - ob.z;
    if (Math.abs(dx) > ob.r + 1 || Math.abs(dz) > ob.r + 1) continue;
    if (dx * dx + dz * dz < (ob.r + 0.45) ** 2 && O.y < ob.top) { release(false); O.vx *= -0.3; O.vz *= -0.3; K.crash(ob.kind, lv.crashText[ob.kind]); return; }
  }
  if (t.race) raceTick(dt);
  if (t.s >= d.d1 - 0.05) { release(true); if (t.race) raceEnd(); }
};
lv.action = kind => {
  if (O.tow) {
    if (O.tow.race) { if (RACE.st !== 'count') K.msg('Hold fast! Løpet er ikke ferdig.', 1.2); return true; }
    release(false); if (kind === 'jump') { O.vy = 7; O.gr = false; K.sfx('hopp'); }
    return true;
  }
  if (kind !== 'belly' || wet()) return false;
  const d = nearDog(); if (!d) return false;
  bite(d); return true;
};
function nearDog() {
  for (const d of B.dogs) {
    if (d.race ? RACE.st !== 'idle' || Q.superWon : d.st !== 'wait') continue;
    const f = fwd(d.D), ex = d.x - f.x * 1.8, ez = d.z - f.z * 1.8;
    if (Math.hypot(O.x - ex, O.z - ez) < 3.2 || Math.hypot(O.x - d.x, O.z - d.z) < 3.0) return d;
  }
  return null;
}

// ---------- hundeløpet ----------
function raceTick(dt) {
  RACE.t += dt;
  if (RACE.st === 'count') {
    const b = Math.ceil(RACE.cd); RACE.cd -= dt; const a = Math.ceil(RACE.cd);
    if (a !== b) { if (a > 0 && a <= 3) { K.msg(String(a), 0.8); SND.pip(); } else if (a <= 0) { K.msg('Kjør!', 1.2); SND.start(); RACE.st = 'run'; } }
  }
  RACE.rivals.forEach(rv => {
    if (RACE.st === 'count') { rv.s = RACE0; rv.v = 0; }
    else { const brake = Math.sqrt(Math.max(0, 650 - rv.s) * 16); rv.v += clamp(Math.min(rv.vmax + 0.5 * Math.sin(RACE.t * 1.3 + rv.ph), brake + 0.3) - rv.v, -14 * dt, 7 * dt); rv.s += rv.v * dt; }
    placeDog(rv, rv.s, rv.off, dt, rv.v);
  });
  if (RACE.st === 'run' || RACE.st === 'fin') {
    B.bones.forEach(b => { if (b.on && Math.hypot(O.x - b.x, O.z - b.z) < 1.6) { b.on = false; b.g.visible = false; RACE.boost = 2.2; SND.bein(); K.pop('Godbit! Fart!', 'g'); } });
    B.cones.forEach(c => { if (c.on && Math.hypot(O.x - c.x, O.z - c.z) < 1.05) { c.on = false; c.fall = 0.001; RACE.slow = 0.9; SND.bom(); K.pop('Oi! Kjegle'); } });
  }
  if (RACE.st === 'run' && O.tow && O.tow.s >= RACE1) {
    RACE.st = 'fin'; RACE.place = 1 + RACE.rivals.filter(rv => rv.s >= RACE1).length; RACE.won = RACE.place === 1;
    K.msg(RACE.won ? 'Lyn og Kosebollen vant!' : `Nummer ${RACE.place}!`, 2);
    if (RACE.won) K.sfx('maal');
  }
}
function raceEnd() {
  RACE.st = 'done';
  const T = 'Turid';
  if (RACE.won && !Q.superWon) {
    Q.superWon = true;
    K.talk(T, ['For et løp! Lyn og du kom først i mål!', 'Vinneren får superkappen. Den blafrer så fint når du suser av gårde!'], () => { if (K.unlock('superoter')) { K.wear('superoter'); K.save(); } K.sfx('premie'); K.msg('Du vant Superoteren!', 3); });
  } else if (!RACE.won) {
    const who = RACE.rivals.slice().sort((a, b) => b.s - a.s)[0].name;
    K.talk(T, [`Så nære! ${who} kom først denne gangen.`, 'Tips: styr mot godbitene, så løper Lyn fortere. Unngå kjeglene.', 'Vil du prøve igjen?'], () => resetRace(true), { yes: 'Prøv igjen', no: 'Nei takk', onNo: () => { RACE.st = 'over'; } });
  }
}
function resetRace(teleport) {
  RACE.st = 'idle'; RACE.boost = RACE.slow = 0;
  const l = B.lyn; l.st = 'wait'; placeDog(l, RACE0, LANE, 0, 0);
  RACE.rivals.forEach(rv => { rv.s = RACE0; rv.v = 0; placeDog(rv, RACE0, rv.off, 0, 0); });
  B.bones.forEach(b => { b.on = true; b.g.visible = true; });
  B.cones.forEach(c => { c.on = true; c.fall = 0; c.g.rotation.set(0, 0, 0); c.g.position.y = c.y; });
  if (teleport) { const D = RACE0 - 6; O.x = laneX(D, LANE); O.z = -D; O.y = K.ground(O.x, O.z, 99); O.vx = O.vz = O.vy = 0; O.mode = 'walk'; O.ws = 0; O.hd = PI; O.tow = null; K.camSnap(); }
}

// ---------- samtaler ----------
function talkBjarne1() {
  K.talk('Bjarne Bever', ['Hei! Du må være Kosebollen. Kusine Berta har fortalt om deg!', 'Nuppa suste forbi her på isflaket sitt. Hun er på vei mot Den store demningen, der bestemor Bever bor.', 'Men kan du hjelpe meg? Folk har kastet boss i elva, og det tetter til demningene våre. Plukk opp det du finner. Det er åtte biter. Jeg venter på Fiskebrygga!'], () => { Q.met = true; B.bj1.leave = 0.001; });
}
function talkBjarne2() {
  Q.bjEnd = true;
  const n = Q.trash;
  const lines = n >= 8 ? ['Du fant alt bosset! Elva er helt ren. Tusen takk, Kosebollen!', 'Her, ta noen fisker fra lageret mitt. Du er en ekte ryddehelt.'] : [`Du fant ${n} av 8 bossbiter. Takk for hjelpen!`];
  lines.push('Nuppa drev videre mot Den store demningen. Bestemor Bever passer på henne til du kommer. Følg elva!');
  K.talk('Bjarne Bever', lines, () => { if (n >= 8) { G.score += 1000; K.pop('+1000 Ryddehelt!', 'g'); K.sfx('premie'); } });
}
function talkFrida() {
  const tot = goldTot();
  Q.fridaN++;
  if (tot >= 10 && !K.SAVE.unlocked.includes('skipper')) {
    K.talk('Fiskar-Frida', ['Hva ser jeg! Du har funnet alle ti gullfiskene i Bygda!', 'Da er du en ekte fiskeskipper. Ta sydvesten og regnjakka mi. De holder deg tørr i all slags vær!'], () => { if (K.unlock('skipper')) { Q.skipWon = true; K.wear('skipper'); K.save(); } K.sfx('premie'); K.msg('Du vant Fiskeskipperen!', 3); });
  } else if (K.SAVE.unlocked.includes('skipper')) K.talk('Fiskar-Frida', ['Ahoi, skipper! Fint vær for fisking i dag.']);
  else if (Q.fridaN === 1) K.talk('Fiskar-Frida', ['Ahoi! Jeg er Fiskar-Frida.', `Det finnes ti gullfisk her i Bygda. Du har funnet ${tot} av dem så langt.`, 'Finner du alle ti, får du sydvesten og regnjakka mi! Se i rørene under veiene, på høye steder, i hager og under brygga. Du kan lete over flere turer.']);
  else K.talk('Fiskar-Frida', [`Du har funnet ${tot} av ti gullfisk. Se i rørene under veiene, på høye steder, i hager og under brygga!`]);
}

// ---------- oppdrag og tekst ----------
lv.onCatch = f => {
  if (f.gi === undefined) return null;
  const s = gset(), fresh = !s.includes(f.gi);
  if (fresh) { s.push(f.gi); K.save(); }
  const tot = s.length;
  if (fresh && tot >= 10) return 'Alle ti gullfiskene! Gå til Fiskar-Frida på brygga.';
  return fresh ? `Gullfisk! ${tot} av 10 funnet` : `Gullfisk! (Den har du funnet før. ${tot} av 10)`;
};
lv.goldText = () => goldTot() + '/10';
lv.quest = () => {
  const D = -O.z, gt = ` · Gullfisk ${goldTot()}/10`;
  if (RACE.st === 'count' || RACE.st === 'run') return 'Hundeløp! Godbiter gir fart';
  if (!Q.met && !Q.bjEnd) return D < 10 ? 'Snakk med beveren ved elva' : 'Mål: følg elva gjennom Bygda' + gt;
  if (Q.bjEnd) return 'Mål: følg elva mot demningen' + gt;
  if (Q.trash >= 8) return 'Gå til Bjarne på Fiskebrygga' + gt;
  return `Boss ${Q.trash}/8` + gt;
};
lv.ceil = () => {
  const D = -O.z; if (O.y > lvl(D) + 0.4) return null;
  const a = Math.abs(O.x - cx(D));
  if (ROADS.some(d => Math.abs(D - d) < 6.5) && a < W(D)) return lvl(D) + 0.85;
  if (D > PD0 - 2 && D < PD1 + 2 && a > PA0 - 1.5 && a < W(D) + 0.5) return lvl(D) + 0.85;
  return null;
};

// ---------- per bilde ----------
lv.update = (dt, T) => {
  waterTex.offset.y -= dt * 0.1;
  const near = (x, z, d) => (x - O.x) ** 2 + (z - O.z) ** 2 < d * d;
  // figurer langt unna tegnes ikke (sparer tegnekall på nettbrett)
  B.cf = (B.cf || 0) + 1;
  if (B.cf % 6 === 1) B.cull.forEach(c => { const p = c.g.position; c.g.visible = (!c.on || c.on()) && near(c.x ?? p.x, c.z ?? p.z, c.d || 120); });
  // fontene
  if (dt > 0 && near(FX, FZ, 70)) for (let i = 0; i < 3; i++) { const a = K.rr(0, 6.28); K.emit(FX, FY + 2.75, FZ, Math.cos(a) * K.rr(0.4, 1), K.rr(2.5, 3.5), Math.sin(a) * K.rr(0.4, 1)); const b = K.rr(0, 6.28); K.emit(FX + Math.cos(b) * 1.9, FY + 1.5, FZ + Math.sin(b) * 1.9, Math.cos(b) * 0.4, 0.2, Math.sin(b) * 0.4); }
  // flagg
  B.flags.forEach((f, i) => { const p = f.m.geometry.attributes.position, a = p.array, b0 = f.base; for (let k = 0; k < p.count; k++) { const x = b0[k * 3] + 1.1; a[k * 3 + 2] = Math.sin(x * 2.2 - T * 5 + i) * 0.12 * x; } p.needsUpdate = true; f.g.rotation.y = Math.sin(T * 0.3 + i) * 0.3 + 0.6; });
  B.swings.forEach(s => s.g.rotation.z = Math.sin(T * 1.6 + s.ph) * 0.35);
  (B.boats || []).forEach(b => { b.g.position.y = b.y + Math.sin(T * 1.4 + b.ph) * 0.05; b.g.rotation.z = Math.sin(T * 1.1 + b.ph) * 0.03; });
  // lys og biler
  B.lights.forEach(l => { const g = ((T + l.ph) % 11) > 7; l.green = g; l.grnM.color.setScalar(g ? 1 : 0.15); l.redM.color.setScalar(g ? 0.15 : 1); });
  B.cars.forEach(c => {
    const L = B.lights.find(l => l.Dr === c.Dr), seen = near(c.x, c.z, 130);
    c.g.visible = seen;
    if (dt <= 0) return;
    const stop = c.xc - c.dir * (3.6 + 1.2 + 2.1), before = (stop - c.x) * c.dir;
    let tgt = c.vmax;
    if (L.green && before > -0.2 && before < 14) tgt = Math.min(tgt, Math.max(0, before - 0.1) * 1.4);
    for (const o of B.cars) if (o !== c && o.Dr === c.Dr && o.li === c.li) { const gap = (o.x - c.x) * c.dir; if (gap > 0 && gap < 9) tgt = Math.min(tgt, Math.max(0, gap - 5.4) * 1.5); }
    c.v += clamp(tgt - c.v, -16 * dt, 5 * dt); c.v = Math.max(0, c.v);
    c.x += c.dir * c.v * dt;
    const cc = cx(c.Dr); if ((c.x - cc) * c.dir > 66) c.x = cc - c.dir * (66 + K.rr(0, 30));
    c.g.position.set(c.x, c.top + 0.04, c.z);
    // treffer oteren?
    if (G.st === 'play' && !wet() && !O.ride && O.y > c.top - 0.5 && O.y < c.top + 1.6 && Math.abs(O.z - c.z) < 1.35 && Math.abs(O.x - c.x) < 2.5 && c.v > 0.6 && O.tumble <= 0) {
      const sd = O.z > -c.Dr ? 1 : -1; O.z = -c.Dr + sd * 5.0; O.vx = O.vz = 0; O.ws = 0; O.tow = null;
      O.tumble = 1.1; O.shake = 0.4; G.combo = 1; SND.tut(); K.sfx('krasj');
      K.msg('Tuuut! Vent på grønn mann, eller svøm gjennom rørene under veien.', 3.2);
    }
  });
  // hunder
  B.dogs.forEach(d => {
    if (O.tow && O.tow.dog === d) { drawLeash(d, ...mouth(), 0.05); d.bub.visible = false; return; }
    if (d.race) { if (RACE.st === 'idle' || RACE.st === 'over') placeDog(d, RACE0, LANE, dt, 0); else if (RACE.st === 'done') animDog(d, dt, 0); }
    else if (d.st === 'wait') placeDog(d, d.d0, d.off, dt, 0);
    else if (d.st === 'alone') { d.D = Math.min(d.d1, d.D + 12 * dt); placeDog(d, d.D, d.off, dt, d.D < d.d1 ? 12 : 0); if (d.D >= d.d1) d.st = 'done'; }
    else if (d.st === 'done') { placeDog(d, d.d1, d.off, dt, 0); }
    // båndet
    if (d.owner && d.st === 'done') { d.owner.hand.getWorldPosition(v3); drawLeash(d, v3.x, v3.y, v3.z, 0.25); }
    else { const f = fwd(d.D); const ex = d.x - f.x * 1.9, ez = d.z - f.z * 1.9; drawLeash(d, ex, h(ex, ez) + 0.06, ez, d.st === 'alone' ? 0.1 : 0.05); }
    const can = d.race ? (RACE.st === 'idle' && !Q.superWon) : d.st === 'wait';
    d.bub.visible = can && near(d.x, d.z, 9);
    if (d.bub.visible) d.bub.position.set(d.x, d.g.position.y + 2.2 + Math.sin(T * 3) * 0.1, d.z);
  });
  if (!(O.tow && O.tow.race) && (RACE.st === 'idle' || RACE.st === 'over')) RACE.rivals.forEach(rv => placeDog(rv, RACE0, rv.off, dt, 0));
  else if (RACE.st === 'done') RACE.rivals.forEach(rv => animDog(rv, dt, 0));
  B.dogs.forEach(d => { if (d.race && RACE.st !== 'idle' && RACE.st !== 'over' && !(O.tow && O.tow.dog === d)) { const f = fwd(d.D), ex = d.x - f.x * 1.9, ez = d.z - f.z * 1.9; drawLeash(d, ex, h(ex, ez) + 0.06, ez, 0.05); } });
  // folk
  B.people.forEach(p => {
    p.ph += dt;
    const cheer = p.cheer && (RACE.st === 'run' || RACE.st === 'fin');
    p.arms[0].rotation.z = cheer ? -2.6 + Math.sin(p.ph * 9) * 0.3 : -0.1; p.arms[1].rotation.z = cheer ? 2.6 + Math.sin(p.ph * 9 + 1) * 0.3 : 0.1;
    if (!cheer) p.arms[1].rotation.z = 0.1 + Math.max(0, Math.sin(p.ph * 0.7)) * 0.2;
    p.head.rotation.y = Math.sin(p.ph * 0.5) * 0.3;
  });
  // boss, godbiter, kjegler
  B.trash.forEach(t => { if (!t.on) return; t.g.position.y = t.y + (t.wet ? Math.sin(T * 2 + t.ph) * 0.06 : Math.sin(T * 2 + t.ph) * 0.1); t.g.rotation.y = T * 0.6 + t.ph; });
  B.bones.forEach((b, i) => { if (b.on) { b.g.rotation.y = T * 2 + i; b.g.position.y = b.y + Math.sin(T * 3 + i) * 0.1; } });
  B.cones.forEach(c => { if (c.fall > 0 && c.fall < 1) { c.fall = Math.min(1, c.fall + dt * 3); c.g.rotation.z = c.fall * 1.4; } });
  // bjarne
  const b1 = B.bj1;
  b1.head.rotation.x = Math.sin(T * 7) * 0.05; b1.tail.rotation.x = (T % 4) < 0.4 ? -Math.sin((T % 4) / 0.4 * PI) * 0.9 : 0;
  if (b1.leave > 0 && b1.leave < 1) {
    b1.leave = Math.min(1, b1.leave + dt * 0.8); const u = b1.leave, tx = cx(2) - 1.5;
    b1.g.position.set(b1.x + (tx - b1.x) * u, b1.y + Math.sin(PI * u) * 1.5 - u * 1.6, b1.z);
    if (u >= 1) { b1.g.visible = false; B.bj1obs.on = false; K.splash(tx, lvl(2), b1.z, 24); K.sfx('plask'); }
  }
  B.bj2.tail.rotation.x = (T % 5) < 0.4 ? -Math.sin((T % 5) / 0.4 * PI) * 0.9 : 0; B.bj2.head.rotation.x = Math.sin(T * 6) * 0.05;
  if (dt <= 0 || G.st !== 'play') return;
  // samtaler
  const talkNear = (id, x, z, rad, fn) => { const d = Math.hypot(O.x - x, O.z - z); if (d < rad && !Q.near[id] && !O.ride && !O.tow) { Q.near[id] = true; fn(); } else if (d > rad + 3) Q.near[id] = false; };
  if (!Q.met && b1.leave === 0) talkNear('bj1', b1.x, b1.z, 3.4, talkBjarne1);
  if (!Q.bjEnd) talkNear('bj2', B.bj2.x, B.bj2.z, 3.0, talkBjarne2);
  talkNear('frida', B.frida.x, B.frida.z, 3.4, talkFrida);
  if (RACE.st === 'over') talkNear('turid', B.turid.x, B.turid.z, 3.4, () => K.talk('Turid', ['Vil du prøve hundeløpet en gang til?'], () => resetRace(true), { yes: 'Ja!', no: 'Nei takk' }));
  // boss
  B.trash.forEach(t => {
    if (!t.on) return;
    if (Math.hypot(O.x - t.x, O.z - t.z) < 1.8 && Math.abs(O.y + 0.5 - t.y) < 1.8) {
      t.on = false; t.g.visible = false; Q.trash++; G.score += 100; K.sfx('grein');
      K.pop(`+100 Boss ${Q.trash}/8`, 'g');
      if (Q.trash === 1 && !Q.met) K.msg('Boss i elva! Bjarne Bever blir glad om du rydder.', 2.6);
      if (Q.trash >= 8) K.msg('Alt bosset er ryddet! Gå til Bjarne på Fiskebrygga.', 3);
    }
  });
  // rørsklia
  const st = B.slideTop;
  if (!O.ride && !O.tow && O.y > st.y - 0.35 && Math.hypot(O.x - st.x, O.z - st.z) < 0.8) K.ride(B.slidePts, 3.0, () => { K.sfx('plask'); K.tip('sklia', 'Wiii! Klatre opp igjen og ta en tur til!'); });
};
lv.rules = () => {
  const D = -O.z;
  if (D > -14 && D < 0) K.tip('start', 'Bygda! Følg promenaden langs elva. Beveren der framme vil visst si noe.');
  for (const d of B.dogs) if (!d.race && d.st === 'wait' && Math.hypot(O.x - d.x, O.z - d.z) < 8) K.tip('hund' + d.name, K.isTouch ? `${d.name} vil løpe til eieren sin! Gå bort til båndet og trykk Mage for å bite deg fast.` : `${d.name} vil løpe til eieren sin! Gå bort til båndet og trykk Shift for å bite deg fast.`);
  if (!wet() && ROADS.some(d => D > d - 14 && D < d - 5)) K.tip('vei', 'Bilvei! Vent på grønn mann ved gangfeltet, eller hopp i elva og svøm gjennom rørene under veien.');
  if (D > 150 && D < 175) K.tip('torg', 'Torget! Hopp opp i fontenen. Noe glitrer på toppen.');
  if (D > 250 && D < 262) K.tip('lek', 'Lekeplassen! Klatre opp i tårnet og ta rørsklia.');
  if (D > RACE0 - 14 && D < RACE0 && RACE.st === 'idle' && !Q.superWon) K.tip('lop', K.isTouch ? 'Hundeløpet! Bit i båndet til Lyn (Mage) og styr mot godbitene for ekstra fart.' : 'Hundeløpet! Bit i båndet til Lyn (Shift) og styr mot godbitene for ekstra fart.');
  if (D > 655 && D < 670) K.tip('brygge', 'Fiskebrygga! Fiskar-Frida står på kaia, og Bjarne venter ytterst på brygga.');
};
lv.reset = () => {
  Object.assign(Q, { met: false, trash: 0, near: {}, bjEnd: false, superWon: K.SAVE.unlocked.includes('superoter'), skipWon: false, fridaN: 0 });
  Q.superWon = false;
  B.trash.forEach(t => { t.on = true; t.g.visible = true; });
  B.dogs.forEach(d => { d.st = 'wait'; if (!d.race) placeDog(d, d.d0, d.off, 0, 0); });
  if (B.bj1) { B.bj1.leave = 0; B.bj1.g.visible = true; B.bj1.g.position.set(B.bj1.x, B.bj1.y, B.bj1.z); B.bj1obs.on = true; }
  O.tow = null;
  resetRace(false);
};
lv.snap = () => ({ met: Q.met, trash: Q.trash, bjEnd: Q.bjEnd, superWon: Q.superWon, tr: B.trash.map(t => t.on), dogs: B.dogs.map(d => d.st), race: RACE.st === 'done' || RACE.st === 'over' ? RACE.st : 'idle' });
lv.restore = s => {
  Object.assign(Q, { met: s.met, trash: s.trash, bjEnd: s.bjEnd, superWon: s.superWon });
  (s.tr || []).forEach((on, i) => { B.trash[i].on = on; B.trash[i].g.visible = on; });
  (s.dogs || []).forEach((st, i) => { const d = B.dogs[i]; if (!d || d.race) return; d.st = st === 'run' || st === 'alone' ? 'done' : st; });
  if (Q.met) { B.bj1.leave = 1; B.bj1.g.visible = false; B.bj1obs.on = false; }
  RACE.st = s.race === 'over' ? 'over' : 'idle';
};
lv.onFinish = () => {
  const tot = goldTot();
  if (tot >= 10 && K.unlock('skipper')) Q.skipWon = true;
  let prize = '';
  if (Q.superWon && RACE.won) prize += '<div class="prize"><b>Du vant Superoteren!</b>En oransje superkappe som blafrer bakover når han suser av gårde. Han har den på seg nå.</div>';
  if (Q.skipWon) prize += '<div class="prize"><b>Du vant Fiskeskipperen!</b>Gul sydvest og regnjakke, som en ekte fisker fra kysten. Det plasker ekstra når han hopper i vannet.</div>';
  return {
    title: 'Du kom gjennom Bygda!', next: 'demningen', prize,
    nextText: `Boss ryddet: ${Q.trash} av 8. Gullfisk funnet: ${tot} av 10${tot < 10 ? ' (de du har funnet, huskes til neste gang)' : ''}. Nuppa er på vei mot Den store demningen, der Bestemor Bever passer på henne.`
  };
};
K.levels.bygda = lv;
}
