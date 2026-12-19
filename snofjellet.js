// Oterdalen, del 1: Snøfjellet
{
const K = window.Oter;
const { SM, rr, R, Lam, S, SG, O, G } = K;
const rng7 = K.rng(7), r7 = (a, b) => a + (b - a) * rng7();

const FINISH = 880, LEN = 960, TREELINE = 820, RACE = 700;
const RAMPS = [[100, 0], [215, -6], [345, 5], [500, 0], [640, -4], [775, 3]].map(([d, o]) => ({ d, o }));
const ICE = [[130, 172, 3], [262, 300, -4], [400, 440, 2], [560, 600, -3], [700, 745, 4]].map(([d0, d1, o]) => ({ d0, d1, o, w: 9 }));
const HILLS = [250, 610];

function slope(D) {
  let s = 0.08 + 0.18 * (1 - Math.cos(D * 0.03));
  for (const c of HILLS) s -= 0.34 * Math.exp(-(((D - c) / 7) ** 2));
  return s * (1 - 0.88 * SM(848, 872, D));
}
const TB = new Float32Array(LEN * 2 + 82);
{ let y = 0; for (let i = 0; i < TB.length; i++) { TB[i] = y; y -= slope(i / 2 + 0.25) * 0.5; } }
function base(D) { if (D <= 0) return 0; const f = Math.min(D * 2, TB.length - 1.001), i = f | 0; return TB[i] + (TB[i + 1] - TB[i]) * (f - i); }
function cx(D) { D = Math.max(0, D); return 16 * Math.sin(D * 0.011) + 7 * Math.sin(D * 0.027); }
function h(x, z) {
  const D = -z, xp = x - cx(D), a = Math.abs(xp);
  let y = base(D) + 0.004 * xp * xp;
  if (a > 22) { const m = Math.min(a - 22, 14); y += 0.25 * m * m + Math.max(0, a - 36) * 1.2; }
  if (D < -24) y += 0.35 * (-D - 24) ** 2;
  y += 0.3 * Math.sin(x * 0.21 + D * 0.13) * Math.sin(D * 0.07 + x * 0.05);
  for (const r of RAMPS) { const u = D - r.d; if (u > 0 && u < 9) y += 2.4 * (u / 9) * (1 - SM(4, 5.5, Math.abs(xp - r.o))); }
  return y;
}
function surf(x, z) {
  const D = -z;
  for (const c of ICE) if (D > c.d0 && D < c.d1) {
    const t = (D - c.d0) / (c.d1 - c.d0), half = c.w / 2 * Math.sqrt(Math.sin(Math.PI * t));
    if (Math.abs(x - cx(D) - c.o) < half) return 'ice';
  }
  return null;
}
const nearRamp = (D, m) => RAMPS.some(r => D > r.d - m && D < r.d + 9 + m);

const lv = {
  id: 'snofjellet', name: 'Snøfjellet', snow: true,
  story: 'Lillesøster Nuppa har sklidd avgårde på et isflak! Skli på magen nedover fjellet etter henne. Fang fisk, hopp over steiner og pass deg for ørneskyggen.',
  hello: K.isTouch ? 'Styr med spaken. Gå mot bakken!' : 'Gå med piltastene eller WASD. Gå mot bakken!',
  labels: ['Hiet', 'Tregrensa'], d0: 0, finish: FINISH, zMin: -LEN + 25, zMax: 36,
  start: { x: -5, z: 8, hd: Math.PI },
  sky: [0xd3e9f5, 0x58a6dc, 70, 330, 0xe8f0f6],
  light: { sun: 2.5, hemi: 0.45, env: 1.1, exp: 0.95 },
  h, cx, surf, trees: []
};

lv.build = function (grp) {
  // terreng
  {
    const TL = LEN + 60, g = new THREE.PlaneGeometry(200, TL, 130, Math.round(TL / 1.25));
    g.rotateX(-Math.PI / 2); g.translate(0, 0, 40 - TL / 2);
    const P = g.attributes.position;
    for (let i = 0; i < P.count; i++) P.setY(i, h(P.getX(i), P.getZ(i)));
    g.computeVertexNormals();
    const N = g.attributes.normal, col = new Float32Array(P.count * 3);
    const snow = [0.8, 0.86, 0.93], rock = [0.4, 0.42, 0.48], blue = [0.66, 0.76, 0.88];
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), z = P.getZ(i), t = SM(0.52, 0.8, N.getY(i));
      const n = 0.5 + 0.25 * Math.sin(x * 1.7 + z * 0.9) * Math.sin(z * 2.3 - x * 0.4) + 0.25 * Math.sin(x * 0.37 - z * 0.53);
      const sh = SM(0.97, 0.88, N.getX(i) * 0.6 + N.getY(i) * 0.8);
      for (let k = 0; k < 3; k++) { const s = snow[k] + (blue[k] - snow[k]) * (n * 0.45 + sh * 0.5); col[i * 3 + k] = K.lin(rock[k] + (s - rock[k]) * t); }
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    // snø: vertex-farger for skygger og fjell, bump for dumper og fnugg, ruhetskart med glitrende krystaller
    const TX = K.TX, ru = 200 / 5, rv = TL / 5;
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, roughnessMap: K.rep(TX.snowRough, ru, rv), bumpMap: K.rep(TX.snowBump, ru, rv), bumpScale: 1.4 }));
    m.receiveShadow = true; grp.add(m);
  }
  // is: blank lakk (clearcoat), brytningsindeks som is, sprekker og slier i teksturen
  const iceMat = K.Phys({ color: 0xa6dcf2, map: K.TX.ice, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.04, ior: 1.31, specularIntensity: 1, transparent: true, opacity: 0.9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide });
  ICE.forEach(c => K.grid(Math.ceil(c.d1 - c.d0), 6, (u, v) => { const D = c.d0 + (c.d1 - c.d0) * v, w = c.w * (Math.sqrt(Math.sin(Math.PI * v)) + 0.001); return [cx(D) + c.o + (u - 0.5) * w, -D]; }, h, 0.04, iceMat, grp, [1.2, (c.d1 - c.d0) / 8]));
  // hoppkanter: hardpakket, litt blankere snø
  const rampMat = K.snowM({ color: 0xe7f2fa, roughness: 0.7, bumpMap: K.rep(K.TX.snowBump, 2, 2), bumpScale: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide });
  const poleMat = K.Phys({ color: 0xf0861f, roughness: 0.35, clearcoat: 0.6 }), poleG = new THREE.CylinderGeometry(0.08, 0.08, 1.6, 10); poleG.translate(0, 0.8, 0);
  RAMPS.forEach(r => {
    K.grid(9, 6, (u, v) => { const D = r.d + 8.9 * v; return [cx(D) + r.o + (u - 0.5) * 8, -D]; }, h, 0.03, rampMat, grp, [2, 2]);
    [-1, 1].forEach(s => { const D = r.d + 8.6, x = cx(D) + r.o + s * 4.6, p = new THREE.Mesh(poleG, poleMat); p.position.set(x, h(x, -D), -D); p.castShadow = true; grp.add(p); });
  });

  // steiner, trær
  const rocks = [];
  const tree = (x, z, s, coll = true) => { const t = { x, z, y: h(x, z), s, coll }; lv.trees.push(t); if (coll) lv.obs.push({ x, z, r: 0.45, top: t.y + 6 * s, kind: 'tre' }); };
  const rock = (x, z, r) => { const y = h(x, z); rocks.push({ x, z, y, r }); lv.obs.push({ x, z, r: r * 0.95, top: y + r * 1.1, kind: 'stein' }); };
  for (let D = 60; D < 860; D += r7(18, 34)) { if (nearRamp(D, 14)) continue; rock(cx(D) + r7(-14, 14), -D, r7(0.8, 1.3)); }
  let side = 1;
  for (let D = 50; D < 790; D += r7(34, 52)) {
    if (nearRamp(D, 12)) continue;
    side = -side; const xp = side * r7(9, 17);
    tree(cx(D) + xp, -D, r7(1.2, 1.8));
    if (rng7() < 0.45) tree(cx(D + 4) + xp + side * r7(2.5, 4), -(D + r7(2, 5)), r7(1, 1.5));
  }
  [[296, -17], [304, -17.5], [300, -15.6]].forEach(([D, xp]) => tree(cx(D) + xp, -D, 1.5));
  for (let D = 790; D < 975; D += 2.1) {
    const dens = SM(790, 835, D);
    for (const s of [-1, 1]) if (rng7() < dens * 0.85) tree(cx(D) + s * r7(8.5, 36), -D, r7(1.2, 2.2), true);
    if (D > FINISH + 18 && rng7() < 0.35) tree(cx(D) + r7(-7, 7), -D, r7(1.2, 2));
  }
  [[-17, 9, 1.3], [12, 18, 1.5], [15, 5, 1.2], [-15, 22, 1.6]].forEach(([x, z, s]) => tree(x, z, s));
  for (let i = 0; i < 70; i++) { const D = r7(380, 960), s = rng7() < 0.5 ? -1 : 1; tree(cx(D) + s * r7(27, 44), -D, r7(1.3, 2.2), false); }
  K.pines(lv.trees, grp);
  K.rocks(rocks, grp, 0xf4f9fc);

  // bakgrunnsfjell
  {
    const mat = Lam(0xe3ecf3, { flatShading: true, roughness: 0.95, bumpMap: K.rep(K.TX.rockBump, 3, 3), bumpScale: 3 });
    for (let i = 0; i < 22; i++) {
      const z = r7(60, -1150), s = i % 2 ? 1 : -1, ht = r7(120, 260), r = r7(90, 150);
      const m = new THREE.Mesh(new THREE.ConeGeometry(r, ht, 7), mat);
      m.position.set(s * r7(170, 330), base(-z) + ht / 2 - 60, z); m.rotation.y = rng7() * 6; grp.add(m);
    }
    const peak = new THREE.Mesh(new THREE.ConeGeometry(160, 300, 8), mat); peak.position.set(10, 120, 230); grp.add(peak);
  }
  // hiet
  {
    const x = -10, z = 16, y = h(x, z);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(3.2, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), K.snowM({ roughnessMap: K.rep(K.TX.snowRough, 3, 2), bumpMap: K.rep(K.TX.snowBump, 3, 2) }));
    dome.position.set(x, y - 0.3, z); dome.castShadow = dome.receiveShadow = true; grp.add(dome);
    const door = new THREE.Mesh(SG, Lam(0x1d2a33, { roughness: 1 })); door.scale.set(1.15, 1.25, 0.6); door.position.set(x, y + 0.2, z - 2.75); grp.add(door);
  }
  // skilt
  const place = (g, x, z, ry) => { g.position.set(x, h(x, z), z); g.rotation.y = ry; grp.add(g); };
  const signs = () => {
    place(K.sign(['Kosebollens hi'], 2.8), -14.2, 13.2, Math.PI - 0.35); // ikke bak oteren: der står kameraet ved start
    place(K.sign(['Snøfjellet', 'Legg deg på magen!'], 3.2), cx(0) + 7.5, 2, 0);
    place(K.sign(['Siste etappe', 'Skli fra ørnen!'], 3.2), cx(RACE - 12) + 10, -(RACE - 12), 0);
    const D = FINISH;
    [-1, 1].forEach(s => { const x = cx(D) + s * 9, p = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 6, 8), K.woodM); p.position.set(x, h(x, -D) + 3, -D); p.castShadow = true; grp.add(p); });
    const y = Math.max(h(cx(D) - 9, -D), h(cx(D) + 9, -D)) + 5;
    const ban = new THREE.Mesh(new THREE.PlaneGeometry(18, 2.4), Lam(0xffffff, { map: K.textTex(['Tregrensa'], 1024, 140, '#f0861f', '#1a1006', 110), roughness: 0.9, side: THREE.DoubleSide }));
    ban.position.set(cx(D), y, -D); grp.add(ban);
  };
  (document.fonts ? Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 1500))]) : Promise.resolve()).then(signs);

  // fisk
  const nearRock = (x, z) => rocks.some(r => (r.x - x) ** 2 + (r.z - z) ** 2 < 2.4 * 2.4);
  for (let D = 36; D < 860; D += 24) {
    if (nearRamp(D, 6) || RAMPS.some(r => D > r.d && D < r.d + 30)) continue;
    const o0 = 10 * Math.sin(D * 0.045) + r7(-3, 3), dir = rng7() < 0.5 ? -1 : 1, n = rng7() < 0.3 ? 3 : 5;
    for (let k = 0; k < n; k++) { const d = D + k * 3, x = cx(d) + o0 + dir * k * 1.2, z = -d; if (!nearRock(x, z)) K.fish(lv, x, z, h(x, z) + 0.9, 'fisk', grp); }
  }
  RAMPS.forEach(r => {
    const de = r.d + 8.9, top = h(cx(de) + r.o, -de);
    for (let k = 0; k < 6; k++) { const d = de + 1.5 + k * 3.2, t = (d - de) / 20, x = cx(d) + r.o, z = -d; K.fish(lv, x, z, Math.max(h(x, z) + 0.9, top + 1.0 + 5.3 * t - 11 * t * t), 'fisk', grp); }
  });
  for (let D = 60; D < 860; D += r7(95, 125)) { if (nearRamp(D, 8)) D += 20; const x = cx(D) + (rng7() < 0.5 ? -1 : 1) * r7(14, 18); K.fish(lv, x, -D, h(x, -D) + 0.9, 'laks', grp); }
  [[-10, 22.5], [cx(300) - 20, -300], [cx(845) + 22, -845]].forEach(([x, z]) => K.fish(lv, x, z, h(x, z) + 1.1, 'gull', grp));

  // ørnen
  const feather = (c, sh) => K.Phys({ color: c, roughness: 0.7, sheen: 0.6, sheenColor: sh, sheenRoughness: 0.5, bumpMap: K.TX.fur, bumpScale: 0.6 });
  const g = new THREE.Group(), br = feather(0x4a2f1c, 0x9a7050), wh = feather(0xf6f2ea, 0xffffff), ye = K.Phys({ color: 0xf2b01e, roughness: 0.35, clearcoat: 0.5 });
  S(br, 0.45, 0.38, 1.05, 0, 0, 0, g);
  S(wh, 0.36, 0.34, 0.38, 0, 0.15, 0.95, g);
  const bk = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.36, 8), ye); bk.rotation.x = Math.PI / 2; bk.position.set(0, 0.08, 1.38); g.add(bk);
  [-1, 1].forEach(s => S(K.eyeM, 0.05, 0.05, 0.05, s * 0.17, 0.25, 1.18, g));
  const wings = [-1, 1].map(s => { const w = new THREE.Group(); w.position.set(s * 0.35, 0.1, 0); g.add(w); const a = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.08, 1.0), br); a.position.x = s * 1.3; w.add(a); const b = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.07, 0.7), br); b.position.set(s * 2.9, 0, -0.15); w.add(b); return w; });
  const tl = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.06, 0.6), wh); tl.position.z = -1.25; g.add(tl);
  g.scale.setScalar(1.3); grp.add(g);
  lv.EG = { g, wings };
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  x.fillStyle = 'rgba(10,20,30,.55)'; x.beginPath();
  x.moveTo(128, 60); x.quadraticCurveTo(150, 100, 250, 110); x.quadraticCurveTo(170, 140, 140, 150); x.lineTo(150, 205); x.lineTo(106, 205); x.lineTo(116, 150);
  x.quadraticCurveTo(86, 140, 6, 110); x.quadraticCurveTo(106, 100, 128, 60); x.fill();
  const shG = new THREE.PlaneGeometry(2, 2); shG.rotateX(-Math.PI / 2);
  const shT = new THREE.CanvasTexture(c); shT.colorSpace = THREE.SRGBColorSpace;
  lv.shadow = new THREE.Mesh(shG, new THREE.MeshBasicMaterial({ map: shT, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
  lv.shadow.visible = false; grp.add(lv.shadow);
};

// ---------- ørnelogikk ----------
const E = { st: 'circle', t0: 0, next: 30, ang: 0, x: 0, y: 30, z: 0, sx: 0, sz: 0, ss: 1, final: false, hide: 0, raceDone: false };
lv.E = E;
lv.reset = () => { Object.assign(E, { st: 'circle', next: 30, hide: 0, final: false, raceDone: false }); lv.shadow.visible = false; };
function nearTree() { for (const t of lv.trees) { if (!t.coll) continue; const dx = t.x - O.x, dz = t.z - O.z, r = 1.9 + t.s * 0.6; if (dx * dx + dz * dz < r * r) return true; } return false; }
function startHunt(final) {
  E.st = 'hunt'; E.t0 = G.t; E.final = final; E.hide = 0;
  const a = O.hd + (R() < 0.5 ? -0.7 : 0.7);
  E.sx = O.x + Math.sin(a) * 15; E.sz = O.z + Math.cos(a) * 15; E.ss = 1.5;
  E.x = E.sx; E.z = E.sz; E.y = h(E.sx, E.sz) + 26;
  lv.shadow.visible = true; K.$('warn').classList.remove('hide'); K.sfx('orn');
  if (final) K.tip('race2', 'Siste etappe! Skli ned til tregrensa før ørnen tar deg!');
}
function endHunt(text) {
  E.st = 'leave'; E.t0 = G.t; lv.shadow.visible = false; K.$('warn').classList.add('hide');
  if (text) K.msg(text, 2.6);
  E.next = G.t + (E.final ? 4 : rr(20, 32));
}
function eagle(dt) {
  const D = -O.z;
  if (G.st !== 'play' && E.st === 'hunt') { endHunt(''); return; }
  if (E.st === 'circle') {
    if (G.st === 'play' && G.t > E.next && D > 120 && D < TREELINE && O.carry <= 0) startHunt(D > RACE && !E.raceDone);
    else if (G.st === 'play' && D > RACE && D < TREELINE && !E.raceDone && !G.tips.race) { G.tips.race = 1; E.next = G.t; }
  } else if (E.st === 'hunt') {
    const ht = G.t - E.t0;
    E.ss = Math.min(4.5, 1.5 + ht * 0.6);
    const dx = O.x - E.sx, dz = O.z - E.sz, d = Math.hypot(dx, dz), sp = (E.final ? 14 : 12.5) * dt;
    if (d > 0.01) { E.sx += dx / d * Math.min(d, sp); E.sz += dz / d * Math.min(d, sp); }
    const hid = nearTree();
    E.hide = hid ? E.hide + dt : 0;
    if (D >= TREELINE) { E.raceDone = true; endHunt('Du nådde tregrensa! Her finner ikke ørnen deg.'); }
    else if (E.hide > 0.8) endHunt('Ørnen ser deg ikke under treet.');
    else if (!E.final && ht > 14) endHunt('Puh! Ørnen ga opp.');
    else if (ht > 2 && d < 1 + E.ss * 0.25 && !hid) {
      E.st = 'dive'; E.t0 = G.t; K.$('warn').classList.add('hide');
      const lose = Math.min(G.score, 80); G.score -= lose; G.combo = 1;
      if (lose) K.pop('-' + lose, 'm');
      K.msg('Ørnen tok noen av fiskene dine! Den slapp deg heldigvis.', 2.8); K.sfx('orn');
    }
  } else if (E.st === 'dive') {
    const t = (G.t - E.t0) / 0.6;
    E.x += (O.x - E.x) * Math.min(1, t); E.y += (O.y + 1.8 - E.y) * Math.min(1, t); E.z += (O.z - E.z) * Math.min(1, t);
    if (t >= 1) { E.st = 'carry'; E.t0 = G.t; O.carry = 1.2; O.vy = 0; lv.shadow.visible = false; }
  } else if (E.st === 'carry') {
    O.carry -= dt;
    E.y += 4 * dt; E.x += Math.sin(O.hd) * 6 * dt; E.z += Math.cos(O.hd) * 6 * dt;
    O.x = E.x; O.z = E.z; O.y = E.y - 1.8; O.gr = false;
    if (O.carry <= 0) { O.carry = 0; O.vx = Math.sin(O.hd) * 3; O.vz = Math.cos(O.hd) * 3; endHunt(''); }
  } else if (E.st === 'leave') {
    if (G.t - E.t0 > 3.5) E.st = 'circle';
  }
}
const _n = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
function eagleAnim(dt, T) {
  const EG = lv.EG; let tx, ty, tz;
  if (E.st === 'circle' || E.st === 'leave') {
    E.ang += 0.45 * dt;
    tx = O.x + Math.cos(E.ang) * 24; ty = O.y + (E.st === 'leave' ? 40 : 28); tz = O.z + Math.sin(E.ang) * 24 - 10;
  } else if (E.st === 'hunt') {
    tx = E.sx; tz = E.sz; ty = h(E.sx, E.sz) + Math.max(10, 26 - (G.t - E.t0) * 1.6);
  }
  if (tx !== undefined) {
    const k = Math.min(1, 1.8 * dt), px = E.x, pz = E.z;
    E.x += (tx - E.x) * k; E.y += (ty - E.y) * k; E.z += (tz - E.z) * k;
    const vx = E.x - px, vz = E.z - pz;
    if (vx * vx + vz * vz > 1e-6) EG.g.rotation.y = K.lerpAng(EG.g.rotation.y, Math.atan2(vx, vz), Math.min(1, 4 * dt));
  }
  EG.g.position.set(E.x, E.y, E.z);
  const flap = E.st === 'dive' ? -0.9 : Math.sin(T * (E.st === 'carry' ? 14 : 5)) * 0.45;
  EG.wings[0].rotation.z = -flap; EG.wings[1].rotation.z = flap;
  const sh = lv.shadow;
  if (sh.visible) {
    const y = h(E.sx, E.sz), gx = h(E.sx + 0.5, E.sz) - h(E.sx - 0.5, E.sz), gz = h(E.sx, E.sz + 0.5) - h(E.sx, E.sz - 0.5);
    sh.position.set(E.sx, y + 0.08, E.sz);
    sh.quaternion.setFromUnitVectors(_up, _n.set(-gx, 1, -gz).normalize());
    sh.rotateY(EG.g.rotation.y + Math.PI);
    sh.scale.setScalar(E.ss);
  }
}
lv.update = (dt, T) => { if (dt > 0) eagle(dt); eagleAnim(dt, T); };
lv.rules = () => {
  const D = -O.z;
  if (D > -2 && O.mode === 'walk') K.tip('mage', K.isTouch ? 'Trykk Mage for å skli på magen!' : 'Trykk Shift for å skli på magen!');
  if (D > ICE[0].d0 - 6) K.tip('is', 'Is! Her går det ekstra fort.');
  if (D > RAMPS[0].d - 14) K.tip('hopp', 'Hoppkant! Fisken henger i lufta.');
  if (D > HILLS[0] - 18) K.tip('bakke', 'En bakke opp. Trykk fram for å padle med potene.');
  if (D > 105 && !G.tips.orn0) { G.tips.orn0 = 1; E.next = Math.min(E.next, G.t + 6); }
};
lv.onFinish = () => {
  if (E.st === 'hunt') endHunt('');
  const first = K.unlock('vinter');
  if (first) K.wear('vinter');
  return {
    title: 'Du kom ned fra Snøfjellet!', next: 'skogselva',
    prize: first ? '<div class="prize"><b>Du vant Vinteroteren!</b>Lue med dusk og stripete skjerf. Han har den på seg nå, og du kan bytte kostyme i menyen.</div>' : '',
    nextText: 'Nuppa er fortsatt et sted nedover elva. Neste område er Skogselva.'
  };
};
lv.snap = () => ({});
K.levels.snofjellet = lv;
}
