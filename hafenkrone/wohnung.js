// Baut eine Wohnung aus den Grundrissdaten: Böden, Wände, Glas, Türen, Decke, Licht, Möbel.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const H = 2.9;          // lichte Raumhöhe
const TW = 0.12, AW = 0.25;    // Innen-/Außenwand

// ---------- Materialien und Texturen
const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, metalness: 0, ...o });
function leinwand(px, mal) {
  const c = document.createElement('canvas'); c.width = c.height = px;
  mal(c.getContext('2d'), px);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
let zuf = 7;
const rnd = () => ((zuf = (zuf * 16807) % 2147483647) / 2147483647);

function dielen(px, m, breite, farben, fuge) {
  // m = Kantenlänge der Textur in Metern
  return leinwand(px, (g, s) => {
    const k = s / m, bw = breite * k;
    for (let x = 0; x < s; x += bw) {
      let y = -rnd() * 2 * k;
      while (y < s) {
        const l = (1.2 + rnd() * 1.3) * k;
        const f = farben[Math.floor(rnd() * farben.length)];
        g.fillStyle = f; g.fillRect(x, y, bw, l);
        g.globalAlpha = 0.08;
        for (let i = 0; i < 7; i++) { g.fillStyle = rnd() < 0.5 ? '#000' : '#fff'; g.fillRect(x + rnd() * bw, y, 1 + rnd() * 2, l); }
        g.globalAlpha = 1; g.fillStyle = fuge; g.fillRect(x, y, bw, 1.5); g.fillRect(x, y, 1, l);
        y += l;
      }
    }
  });
}
function fliesen(px, m) {
  return leinwand(px, (g, s) => {
    const k = s / m; g.fillStyle = '#d9d3ca'; g.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 0.6 * k) for (let x = 0; x < s; x += 1.2 * k) {
      const v = 200 + rnd() * 16; g.fillStyle = `rgb(${v + 14},${v + 8},${v})`; g.fillRect(x + 1, y + 1, 1.2 * k - 2, 0.6 * k - 2);
      g.globalAlpha = 0.05; for (let i = 0; i < 30; i++) { g.fillStyle = '#7d7468'; g.fillRect(x + rnd() * 1.2 * k, y + rnd() * 0.6 * k, 2 + rnd() * 8, 1); } g.globalAlpha = 1;
    }
  });
}
function bildTextur() {
  return leinwand(512, (g, s) => {
    g.fillStyle = '#efe7da'; g.fillRect(0, 0, s, s);
    const f = ['#c46b3e', '#2f3d4a', '#d9a35b', '#8a9a8c', '#1f1d1b'];
    for (let i = 0; i < 6; i++) { g.fillStyle = f[i % f.length]; g.globalAlpha = 0.85; g.beginPath(); g.arc(rnd() * s, rnd() * s, 40 + rnd() * 150, 0, 7); g.fill(); }
    g.globalAlpha = 1; g.strokeStyle = '#1f1d1b'; g.lineWidth = 6; g.beginPath(); g.moveTo(s * 0.1, s * 0.8); g.bezierCurveTo(s * 0.4, s * 0.2, s * 0.6, s * 0.9, s * 0.9, s * 0.3); g.stroke();
  });
}

// Textur aus Pixeln: f(x, y) → [r, g, b, a] mit x, y in 0..1 (y = 0 oben)
function pixelTextur(bw, bh, f) {
  const c = document.createElement('canvas'); c.width = bw; c.height = bh;
  const g = c.getContext('2d'), d = g.createImageData(bw, bh);
  for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) { const v = f((x + 0.5) / bw, (y + 0.5) / bh), i = (y * bw + x) * 4; d.data[i] = v[0]; d.data[i + 1] = v[1]; d.data[i + 2] = v[2]; d.data[i + 3] = v[3]; }
  g.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const glatt = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function blattTextur() {
  return leinwand(128, (g, s) => {
    g.clearRect(0, 0, s, s); g.fillStyle = '#fff';
    g.beginPath(); g.moveTo(s / 2, s * 0.02); g.bezierCurveTo(s * 0.98, s * 0.32, s * 0.8, s * 0.78, s / 2, s * 0.99); g.bezierCurveTo(s * 0.2, s * 0.78, s * 0.02, s * 0.32, s / 2, s * 0.02); g.fill();
    g.strokeStyle = 'rgba(60,70,40,.35)'; g.lineWidth = 3; g.beginPath(); g.moveTo(s / 2, s * 0.06); g.lineTo(s / 2, s * 0.97); g.stroke();
  });
}
// Lichtkegel eines Downlights an der Wand (oben hell, nach unten breiter und schwächer)
const kegelTextur = () => pixelTextur(64, 160, (x, y) => {
  const b = 0.1 + 0.9 * Math.sqrt(y), dx = Math.abs(x - 0.5) * 2 / b;
  const a = glatt(0.0, 0.06, y) * Math.pow(1 - y, 1.6) * (1 - glatt(0.55, 1.0, dx)) + 0.5 * Math.exp(-Math.pow((y - 0.03) / 0.025, 2)) * Math.exp(-Math.pow((x - 0.5) / 0.08, 2));
  return [255, 255, 255, Math.round(Math.min(1, a) * 255)];
});
const fleckTextur = () => pixelTextur(64, 64, (x, y) => { const d = Math.hypot(x - 0.5, y - 0.5) * 2; return [255, 255, 255, Math.round(Math.pow(Math.max(0, 1 - d), 2) * 255)]; });
const schattenTextur = () => pixelTextur(64, 64, (x, y) => {
  const k = 0.5, dx = Math.max(0, Math.abs(x - 0.5) * 2 - k) / (1 - k), dy = Math.max(0, Math.abs(y - 0.5) * 2 - k) / (1 - k);
  return [0, 0, 0, Math.round((1 - glatt(0, 1, Math.hypot(dx, dy))) * 255)];
});

let M = null;
export function materialien() {
  if (M) return M;
  M = {
    wand: mat('#ece7e0', { roughness: 0.93 }),
    beton: mat('#e4e1dc', { roughness: 0.85 }),
    decke: mat('#e6e1d9', { roughness: 1 }),
    holz: mat('#9a7048', { roughness: 0.5 }),
    holzHell: mat('#d2b48c', { roughness: 0.6 }),
    holzDunkel: mat('#4e3b2e', { roughness: 0.55 }),
    teak: mat('#8a6446', { roughness: 0.7 }),
    stoff: mat('#ece6dc', { roughness: 0.98 }),
    stoff2: mat('#d6c9b5', { roughness: 0.98 }),
    stoff3: mat('#9b8a74', { roughness: 0.98 }),
    stoffAussen: mat('#e4ded3', { roughness: 0.98 }),
    leder: mat('#7a5137', { roughness: 0.55 }),
    travertin: mat('#dbcdb7', { roughness: 0.45 }),
    marmor: mat('#f2efeb', { roughness: 0.3 }),   // geschliffen statt poliert: kein greller Spot-Glanz bei der Fahrt
    marmorDunkel: mat('#262527', { roughness: 0.32 }),
    messing: mat('#c9a66b', { metalness: 1, roughness: 0.3 }),
    schwarz: mat('#1a1a1c', { roughness: 0.5 }),
    weiss: mat('#f4f3f0', { roughness: 0.45 }),
    keramik: mat('#fbfbfa', { roughness: 0.3 }),
    spiegel: mat('#aeb9c1', { metalness: 0.55, roughness: 0.1 }),
    glas: new THREE.MeshStandardMaterial({ color: '#cfe3ee', transparent: true, opacity: 0.12, roughness: 0.04, depthWrite: false, side: THREE.DoubleSide }),
    glasBalkon: new THREE.MeshStandardMaterial({ color: '#b9cfdc', transparent: true, opacity: 0.045, roughness: 0.04, depthWrite: false }),   // Brüstung: als Kasten mit Glas-Material lagen vier Schichten übereinander und machten den Ausblick grau
    glasDusche: new THREE.MeshStandardMaterial({ color: '#e3f0f5', transparent: true, opacity: 0.2, roughness: 0.04, depthWrite: false, side: THREE.DoubleSide }),
    rahmen: mat('#2c2925', { roughness: 0.4, metalness: 0.5 }),
    gruen: mat('#4f6b45', { roughness: 0.85, flatShading: true }),
    gruen2: mat('#6c8656', { roughness: 0.85, flatShading: true }),
    olive: mat('#8a9a74', { roughness: 0.9, flatShading: true }),
    topf: mat('#d6cec2', { roughness: 0.75 }),
    teppich: mat('#ddd3c3', { roughness: 1 }),
    teppich2: mat('#c2b39c', { roughness: 1 }),
    bildschirm: mat('#0b0c0e', { roughness: 0.38, metalness: 0.2 }),
    tvGlas: mat('#07080a', { roughness: 0.12, metalness: 0 }),   // ausgeschalteter Fernseher: tiefschwarz mit leichtem Glanz
    licht: new THREE.MeshStandardMaterial({ color: '#fff4e2', emissive: '#ffd49a', emissiveIntensity: 4.5, roughness: 0.6 }),
    lichtSchwach: new THREE.MeshStandardMaterial({ color: '#fff4e2', emissive: '#ffcf8f', emissiveIntensity: 1.6, roughness: 0.6 }),
    wasser: new THREE.MeshStandardMaterial({ color: '#5ab2c8', emissive: '#14657c', emissiveIntensity: 0.55, roughness: 0.04, metalness: 0.1 }),
    bettwaesche: mat('#f5f2ed', { roughness: 0.97 }),
    plaid: mat('#b4a083', { roughness: 0.98 }),
    kissen: mat('#c7b496', { roughness: 0.98 }),
    buch: [mat('#7d3b2a'), mat('#2f4152'), mat('#c9b58f'), mat('#5c6b4f'), mat('#1f1f22'), mat('#a8462f')],
  };
  M.eiche = mat('#ffffff', { map: dielen(1024, 2.4, 0.19, ['#a8794d', '#9f7046', '#b08255', '#976a42', '#a57650'], 'rgba(50,32,18,.4)'), roughness: 0.55 });
  M.stein = mat('#ffffff', { map: fliesen(1024, 2.4), roughness: 0.35 });
  M.deck = mat('#ffffff', { map: dielen(1024, 2.4, 0.14, ['#7e5b40', '#76553b', '#86614a', '#6f4f37'], 'rgba(20,12,6,.8)'), roughness: 0.8 });
  M.bild = mat('#ffffff', { map: bildTextur(), roughness: 0.9 });
  M.blatt = new THREE.MeshStandardMaterial({ color: '#ffffff', map: blattTextur(), alphaTest: 0.5, side: THREE.DoubleSide, vertexColors: true, roughness: 0.75 });
  M.blattPlan = M.blatt.clone(); M.blattPlan.alphaToCoverage = true;
  M.sockel = mat('#2a2826', { roughness: 0.9 });
  M.krone = new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.92 });
  M.rinde = mat('#5b4a3a', { roughness: 0.95 });
  M.erde = mat('#2e261f', { roughness: 1 });
  M.vorhang = new THREE.MeshStandardMaterial({ color: '#f1ebe1', roughness: 1, transparent: true, opacity: 0.78, side: THREE.DoubleSide });
  const add = (map, farbe, op) => new THREE.MeshBasicMaterial({ map, color: farbe, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  M.kegel = add(kegelTextur(), '#ffc58a', 0.55);
  M.fleck = add(fleckTextur(), '#ffcf98', 0.16);
  M.schatten = new THREE.MeshBasicMaterial({ map: schattenTextur(), transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  return M;
}

// ---------- kleine Bauhelfer
function rbox(w, h, d, m, r = 0.02) {
  const rr = Math.min(r, w / 2 - 0.002, h / 2 - 0.002, d / 2 - 0.002);
  const g = rr > 0.004 ? new RoundedBoxGeometry(w, h, d, 3, rr) : new THREE.BoxGeometry(w, h, d);
  const me = new THREE.Mesh(g, m); me.castShadow = me.receiveShadow = true; return me;
}
// Quader mit Unterkante y0
function q(p, w, h, d, m, x, y0, z, r = 0.015) { const me = rbox(w, h, d, m, r); me.position.set(x, y0 + h / 2, z); p.add(me); return me; }
function zyl(p, rt, rb, h, m, x, y0, z, seg = 32) {
  const me = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m); me.position.set(x, y0 + h / 2, z); me.castShadow = me.receiveShadow = true; p.add(me); return me;
}
const G = () => new THREE.Group();
// zufälliger Punkt in einem Ellipsoid (dichter am Rand wie eine Baumkrone)
function kugelPunkt(x, y, z, r, ry) { const a = rnd() * 6.283, b = Math.acos(2 * rnd() - 1), k = Math.cbrt(0.35 + 0.65 * rnd()); return [x + Math.sin(b) * Math.cos(a) * r * k, y + Math.cos(b) * ry * k, z + Math.sin(b) * Math.sin(a) * r * k]; }
// viele kleine Blätter als ein einziges Mesh; Blattspitze zeigt von der Kronenmitte weg
function laub(n, o) {
  // fein = einzelne Blätter (Räume); grob = weiche Kugelkrone für den Grundriss von oben (Blätter flimmern dort)
  // kern = dunklere Innenkrone hinter den Blättern (Lücken zeigen Grün statt Himmel → kaum Flimmern)
  const g = new THREE.Group(), fein = laubStufe(n, o), grob = kroneKugeln(o), kern = kroneKugeln(o, 0.72, 0.78);
  fein.userData.laub = 'fein'; kern.userData.laub = 'kern'; grob.userData.laub = 'grob'; grob.visible = false; g.add(fein, kern, grob); return g;
}
function kroneKugeln(o, faktor = 1, hell = 1) {
  const teile = [], c = new THREE.Color(), pts = []; for (let i = 0; i < 60; i++) pts.push(o.ort());
  let mx = 0, my = 0, mz = 0; pts.forEach(p => { mx += p[0] / 60; my += p[1] / 60; mz += p[2] / 60; });
  let r = 0; pts.forEach(p => { r = Math.max(r, Math.hypot(p[0] - mx, p[2] - mz)); });
  for (let i = 0; i < 14; i++) {
    const p = pts[i * 4], k = r * (0.32 + rnd() * 0.18) * faktor, geo = new THREE.IcosahedronGeometry(k, 2);
    geo.scale(1, 0.8, 1); geo.translate(mx + (p[0] - mx) * 0.6 * faktor, my + (p[1] - my) * 0.6 * faktor, mz + (p[2] - mz) * 0.6 * faktor);
    c.set(o.farben[i % o.farben.length]).multiplyScalar((0.75 + rnd() * 0.25) * hell);
    const col = new Float32Array(geo.attributes.position.count * 3); for (let j = 0; j < geo.attributes.position.count; j++) c.toArray(col, j * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); teile.push(geo);
  }
  const m = new THREE.Mesh(mergeGeometries(teile), M.krone); m.castShadow = true; m.receiveShadow = true; return m;
}
function laubStufe(n, o) {
  const teile = [], c = new THREE.Color(), basis = new THREE.PlaneGeometry(1, 1, 1, 2); basis.translate(0, 0.5, 0);
  let mx = 0, my = 0, mz = 0; const orte = []; for (let i = 0; i < n; i++) { const p = o.ort(); orte.push(p); mx += p[0] / n; my += p[1] / n; mz += p[2] / n; }
  for (const [x, y, z] of orte) {
    const geo = basis.clone(), w = o.w * (0.7 + rnd() * 0.6), l = o.l * (0.7 + rnd() * 0.6);
    geo.scale(w, l, 1);
    const p = geo.attributes.position; for (let k = 0; k < p.count; k++) { const t = p.getY(k) / l; p.setZ(k, t * t * l * 0.3); }
    geo.rotateX(o.kipp[0] + rnd() * (o.kipp[1] - o.kipp[0]));
    geo.rotateY(Math.atan2(x - mx, z - mz) + (rnd() - 0.5) * 1.2);
    geo.translate(x, y, z);
    c.set(o.farben[Math.floor(rnd() * o.farben.length)]).multiplyScalar(0.8 + rnd() * 0.35);
    const col = new Float32Array(p.count * 3); for (let k = 0; k < p.count; k++) c.toArray(col, k * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); teile.push(geo);
  }
  const m = new THREE.Mesh(mergeGeometries(teile), M.blatt); m.castShadow = true; m.receiveShadow = true; return m;
}
// gebogener Ast/Stamm durch Punkte
function stamm(p, pts, r) {
  const kurve = new THREE.CatmullRomCurve3(pts.map(a => new THREE.Vector3(...a)));
  const m = new THREE.Mesh(new THREE.TubeGeometry(kurve, 12, r, 7), M.rinde); m.castShadow = true; p.add(m); return m;
}

// ---------- Möbel. Ursprung = Mitte am Boden, Vorderseite zeigt nach +z.
const F = {
  sofa(o = {}) {
    const g = G(), l = o.l || 2.6, d = 0.95, s = o.aussen ? M.stoffAussen : M.stoff;
    q(g, l, 0.12, d - 0.06, M.holzDunkel, 0, 0, 0, 0.01);
    q(g, l, 0.3, d, s, 0, 0.1, 0, 0.06);
    q(g, l, 0.42, 0.24, s, 0, 0.38, -d / 2 + 0.12, 0.08);
    for (const sx of [-1, 1]) q(g, 0.22, 0.24, d, s, sx * (l / 2 - 0.11), 0.38, 0, 0.08);
    const n = l > 2.4 ? 3 : 2, w = (l - 0.44) / n;
    for (let i = 0; i < n; i++) {
      const x = -l / 2 + 0.22 + w * (i + 0.5);
      q(g, w - 0.02, 0.13, d - 0.3, s, x, 0.4, 0.12, 0.06);
      q(g, w - 0.04, 0.4, 0.17, s, x, 0.5, -d / 2 + 0.31, 0.07);
    }
    for (const sx of [-1, 1]) { const k = q(g, 0.44, 0.4, 0.13, sx < 0 ? M.kissen : M.stoff3, sx * (l / 2 - 0.5), 0.52, -d / 2 + 0.43, 0.06); k.rotation.z = sx * 0.12; }
    return g;
  },
  sofaRund() {
    const g = G(), C = 0.9, n = 8, a0 = -1.15, a1 = 1.15;
    for (let i = 0; i < n; i++) {
      const t = a0 + (a1 - a0) * (i + 0.5) / n, da = (a1 - a0) / n;
      for (const [rr, w, h, y0, dd, m] of [[1.35, 0, 0.42, 0, 0.9, M.stoff], [1.78, 0, 0.36, 0.42, 0.26, M.stoff]]) {
        const b = rbox(rr * da * 1.08, h, dd, m, 0.09);
        b.position.set(Math.sin(t) * rr, y0 + h / 2, C - Math.cos(t) * rr); b.rotation.y = -t; g.add(b);
      }
    }
    for (const sx of [-1, 1]) { const k = rbox(0.42, 0.38, 0.13, sx < 0 ? M.kissen : M.stoff3, 0.06); k.position.set(sx * 0.7, 0.62, C - 1.55); k.rotation.y = sx * 0.4; g.add(k); }
    return g;
  },
  sessel(o = {}) {
    const g = G(), s = o.aussen ? M.stoffAussen : M.stoff2;
    q(g, 0.82, 0.4, 0.82, s, 0, 0.04, 0, 0.1);
    q(g, 0.82, 0.38, 0.2, s, 0, 0.42, -0.31, 0.08);
    for (const sx of [-1, 1]) q(g, 0.16, 0.22, 0.82, s, sx * 0.33, 0.42, 0, 0.07);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) q(g, 0.035, 0.05, 0.035, M.holzDunkel, sx * 0.33, 0, sz * 0.33, 0);
    return g;
  },
  couchtisch(o = {}) {
    const g = G();
    if (o.eckig) { q(g, 1.4, 0.06, 0.8, M.travertin, 0, 0.3, 0, 0.02); q(g, 1.2, 0.3, 0.6, M.travertin, 0, 0, 0, 0.02); }
    else { zyl(g, 0.5, 0.5, 0.06, M.travertin, 0, 0.32, 0, 48); zyl(g, 0.3, 0.34, 0.32, M.travertin, 0, 0, 0, 40); }
    q(g, 0.3, 0.05, 0.22, M.stoff3, 0.12, 0.38, 0.05, 0.005); zyl(g, 0.06, 0.05, 0.22, M.keramik, -0.18, 0.38, -0.05);
    return g;
  },
  teppich(o) { const g = G(); const m = q(g, o.l, 0.012, o.d, o.dunkel ? M.teppich2 : M.teppich, 0, 0, 0, 0); m.castShadow = false; return g; },
  tv(o = {}) {
    const g = G(), l = o.l || 2;
    q(g, l, 0.38, 0.42, M.holz, 0, 0.16, 0, 0.01);
    q(g, 1.66, 0.96, 0.03, M.schwarz, 0, 0.99, -0.18, 0.004); q(g, 1.63, 0.93, 0.012, M.tvGlas, 0, 1.005, -0.16, 0.002);   // Rahmen + Glas
    zyl(g, 0.07, 0.06, 0.26, M.keramik, l / 2 - 0.25, 0.54, 0); q(g, 0.32, 0.06, 0.24, M.stoff3, -l / 2 + 0.3, 0.54, 0.02, 0.005);
    return g;
  },
  stuhl() {
    const g = G();
    q(g, 0.48, 0.08, 0.48, M.stoff2, 0, 0.42, 0, 0.03);
    q(g, 0.46, 0.42, 0.06, M.stoff2, 0, 0.48, -0.21, 0.03);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) q(g, 0.035, 0.43, 0.035, M.holzDunkel, sx * 0.2, 0, sz * 0.2, 0);
    return g;
  },
  esstisch(o = {}) {
    const g = G(), l = o.l || 2.4, d = o.d || 1, n = o.n || 8;
    q(g, l, 0.05, d, M.holz, 0, 0.71, 0, 0.012);
    for (const sx of [-1, 1]) q(g, 0.08, 0.71, d - 0.25, M.holzDunkel, sx * (l / 2 - 0.35), 0, 0, 0.01);
    const k = n / 2;
    for (let i = 0; i < k; i++) {
      const x = -l / 2 + l / k * (i + 0.5);
      for (const sz of [-1, 1]) { const s = F.stuhl(); s.position.set(x, 0, sz * (d / 2 + 0.3)); s.rotation.y = sz > 0 ? Math.PI : 0; g.add(s); }
    }
    zyl(g, 0.08, 0.06, 0.3, M.keramik, 0.2, 0.76, 0); q(g, 0.5, 0.02, 0.3, M.leder, -0.3, 0.76, 0.05, 0.005);
    return g;
  },
  pendel(o = {}) {
    const g = G(), l = o.l || 1.6;
    q(g, l, 0.05, 0.09, M.messing, 0, 1.78, 0, 0.02);
    q(g, l - 0.1, 0.012, 0.05, M.licht, 0, 1.768, 0, 0);
    for (const sx of [-1, 1]) q(g, 0.008, H - 1.83, 0.008, M.schwarz, sx * (l / 2 - 0.15), 1.83, 0, 0);
    return g;
  },
  kueche(o = {}) {
    const g = G(), l = o.l || 3.6, tw = 1.2, bw = l - tw, cx = -l / 2 + tw + bw / 2, dunkel = o.dunkel;
    q(g, tw, 2.36, 0.62, M.holz, -l / 2 + tw / 2, 0, 0, 0.006);
    for (const i of [0, 1]) q(g, 0.54, 0.54, 0.02, M.bildschirm, -l / 2 + 0.3 + i * 0.6, 0.86, 0.31, 0.004);
    q(g, bw, 0.08, 0.55, M.schwarz, cx, 0, -0.03, 0);
    q(g, bw, 0.8, 0.6, M.holz, cx, 0.08, 0, 0.006);
    for (let x = -l / 2 + tw + 0.6; x < l / 2 - 0.1; x += 0.6) q(g, 0.006, 0.76, 0.004, M.holzDunkel, x, 0.1, 0.302, 0);
    q(g, bw + 0.02, 0.04, 0.64, dunkel ? M.marmorDunkel : M.marmor, cx, 0.88, 0.01, 0.004);
    q(g, bw, 0.62, 0.02, dunkel ? M.marmorDunkel : M.marmor, cx, 0.92, -0.3, 0);
    q(g, 0.62, 0.006, 0.5, M.bildschirm, cx + bw * 0.22, 0.92, 0.02, 0);
    q(g, 0.55, 0.006, 0.38, M.schwarz, cx - bw * 0.25, 0.92, 0.04, 0);
    q(g, 0.025, 0.32, 0.025, M.messing, cx - bw * 0.25, 0.92, -0.2, 0);
    q(g, bw, 0.7, 0.36, M.weiss, cx, 1.54, -0.13, 0.004);
    q(g, bw - 0.1, 0.01, 0.04, M.licht, cx, 1.53, 0.0, 0);
    return g;
  },
  insel(o = {}) {
    const g = G(), l = o.l || 2.6, d = o.d || 1, n = o.hocker || 3;
    q(g, l - 0.1, 0.86, d - 0.1, M.holz, 0, 0.02, 0, 0.01);
    q(g, l + 0.06, 0.05, d + 0.06, o.dunkel ? M.marmorDunkel : M.marmor, 0, 0.88, 0, 0.01);
    zyl(g, 0.11, 0.08, 0.2, M.keramik, -l / 4, 0.93, -0.1); q(g, 0.4, 0.06, 0.3, M.holzHell, l / 5, 0.93, -0.15, 0.02);
    for (let i = 0; i < n; i++) {
      const x = -l / 2 + l / n * (i + 0.5);
      zyl(g, 0.2, 0.2, 0.07, M.leder, x, 0.66, d / 2 + 0.38);
      for (const [dx, dz] of [[-0.13, -0.13], [0.13, -0.13], [-0.13, 0.13], [0.13, 0.13]]) q(g, 0.025, 0.66, 0.025, M.schwarz, x + dx, 0, d / 2 + 0.38 + dz, 0);
    }
    return g;
  },
  bett(o = {}) {
    const g = G(), b = o.b || 1.8, l = o.l || 2.1;
    q(g, b + 0.1, 0.3, l, M.stoff2, 0, 0.04, 0, 0.04);
    q(g, b, 0.22, l - 0.06, M.bettwaesche, 0, 0.32, 0.02, 0.06);
    q(g, b + 0.08, 0.08, l * 0.62, M.bettwaesche, 0, 0.5, l / 2 - l * 0.31, 0.05);
    q(g, b + 0.12, 0.03, 0.55, M.plaid, 0, 0.575, l / 2 - 0.38, 0.012);
    for (const sx of [-1, 1]) { q(g, b / 2 - 0.12, 0.16, 0.44, M.bettwaesche, sx * b / 4, 0.54, -l / 2 + 0.3, 0.07); q(g, b / 2 - 0.35, 0.14, 0.14, M.kissen, sx * b / 5, 0.6, -l / 2 + 0.55, 0.05); }
    q(g, b + 0.5, 1.2, 0.1, M.stoff2, 0, 0.04, -l / 2 - 0.05, 0.05);
    return g;
  },
  nacht() {
    const g = G();
    q(g, 0.5, 0.42, 0.4, M.holz, 0, 0.12, 0, 0.01);
    zyl(g, 0.07, 0.09, 0.28, M.messing, 0.08, 0.54, -0.04);
    zyl(g, 0.13, 0.17, 0.22, M.lichtSchwach, 0.08, 0.82, -0.04);
    return g;
  },
  schrank(o = {}) {
    const g = G(), l = o.l || 2.4, h = o.h || 2.5, d = 0.6;
    q(g, l, h, d, o.weiss ? M.weiss : M.holz, 0, 0, 0, 0.004);
    for (let x = -l / 2 + 0.6; x < l / 2 - 0.05; x += 0.6) q(g, 0.008, h - 0.1, 0.004, M.holzDunkel, x, 0.05, d / 2 + 0.002, 0);
    for (let x = -l / 2 + 0.6; x < l / 2 + 0.05; x += 1.2) q(g, 0.015, 0.5, 0.02, M.messing, x - 0.04, 0.9, d / 2 + 0.012, 0);
    return g;
  },
  regal(o = {}) {
    const g = G(), l = o.l || 3, h = 2.2, d = 0.35;
    for (let y = 0; y <= h; y += 0.44) q(g, l, 0.03, d, M.holzDunkel, 0, y, 0, 0);
    for (let x = -l / 2; x <= l / 2 + 0.01; x += l / Math.ceil(l)) q(g, 0.03, h, d, M.holzDunkel, x, 0, 0, 0);
    for (let y = 0.03; y < h - 0.3; y += 0.44) for (let x = -l / 2 + 0.06; x < l / 2 - 0.1;) {
      const w = 0.03 + rnd() * 0.03, hh = 0.24 + rnd() * 0.1; q(g, w, hh, 0.22, M.buch[Math.floor(rnd() * 6)], x, y, 0, 0); x += w + (rnd() < 0.15 ? 0.25 : 0.003);
    }
    return g;
  },
  schreibtisch(o = {}) {
    const g = G(), l = o.l || 1.4, d = 0.7;
    q(g, l, 0.04, d, M.holz, 0, 0.72, 0, 0.01);
    for (const sx of [-1, 1]) q(g, 0.04, 0.72, d - 0.1, M.schwarz, sx * (l / 2 - 0.06), 0, 0, 0);
    q(g, 0.34, 0.015, 0.24, M.schwarz, 0, 0.76, 0.05, 0.005);
    zyl(g, 0.06, 0.07, 0.04, M.messing, l / 2 - 0.2, 0.76, -0.2); zyl(g, 0.12, 0.08, 0.14, M.lichtSchwach, l / 2 - 0.2, 1.12, -0.2); q(g, 0.012, 0.36, 0.012, M.messing, l / 2 - 0.2, 0.78, -0.2, 0);
    return g;
  },
  wanne() {
    const g = G();
    q(g, 1.75, 0.58, 0.82, M.keramik, 0, 0, 0, 0.2);
    q(g, 1.52, 0.04, 0.6, mat('#e3ecef', { roughness: 0.05 }), 0, 0.55, 0, 0.18);
    q(g, 0.035, 0.98, 0.035, M.messing, 0.98, 0, 0, 0); q(g, 0.2, 0.025, 0.025, M.messing, 0.9, 0.96, 0, 0);
    return g;
  },
  waschtisch(o = {}) {
    const g = G(), l = o.l || 1.4, n = o.becken || 1;
    q(g, l, 0.4, 0.48, M.holz, 0, 0.44, 0, 0.008);
    q(g, l + 0.02, 0.03, 0.5, M.marmor, 0, 0.84, 0, 0.004);
    for (let i = 0; i < n; i++) {
      const x = -l / 2 + l / n * (i + 0.5);
      q(g, 0.42, 0.12, 0.34, M.keramik, x, 0.87, 0.02, 0.05);
      q(g, 0.02, 0.02, 0.16, M.messing, x, 1.06, -0.17, 0);
      const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.02, 48), M.spiegel); sp.rotation.x = Math.PI / 2; sp.position.set(x, 1.66, -0.235); g.add(sp);
      const ra = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.015, 48), M.messing); ra.rotation.x = Math.PI / 2; ra.position.set(x, 1.66, -0.245); g.add(ra);
    }
    q(g, 0.06, 0.24, 0.06, M.licht, -l / 2 - 0.08, 1.55, -0.21, 0.02); q(g, 0.06, 0.24, 0.06, M.licht, l / 2 + 0.08, 1.55, -0.21, 0.02);
    return g;
  },
  dusche(o = {}) {
    const g = G(), l = o.l || 1.2, d = o.d || 1;
    q(g, l, 0.03, d, M.travertin, 0, 0, 0, 0.005);
    q(g, l * 0.62, 2.0, 0.012, M.glasDusche, l * 0.19, 0.03, d / 2, 0).castShadow = false;
    q(g, 0.012, 2.0, 0.012, M.messing, l * 0.5 - 0.006, 0.03, d / 2, 0);
    zyl(g, 0.15, 0.15, 0.012, M.messing, 0, 2.15, -0.1); q(g, 0.02, 0.02, d / 2 - 0.1, M.messing, 0, 2.17, -d / 4 - 0.05, 0);
    return g;
  },
  wc() {
    const g = G();
    q(g, 0.37, 0.34, 0.54, M.keramik, 0, 0.22, 0, 0.12);
    q(g, 0.22, 0.15, 0.01, M.weiss, 0, 1.0, -0.26, 0.004);
    return g;
  },
  waschmaschine() {
    const g = G(); q(g, 0.6, 0.85, 0.6, M.weiss, 0, 0, 0, 0.02);
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.03, 40), mat('#c9ccd0', { metalness: 0.8, roughness: 0.3 })); ring.rotation.x = Math.PI / 2; ring.position.set(0, 0.46, 0.3); g.add(ring);
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.035, 40), mat('#3a4048', { metalness: 0.3, roughness: 0.08 })); t.rotation.x = Math.PI / 2; t.position.set(0, 0.46, 0.305); g.add(t);
    q(g, 0.5, 0.06, 0.01, M.schwarz, 0, 0.74, 0.3, 0.004);
    return g;
  },
  pflanze(o = {}) {
    const g = G(), h = o.h || 1.5, klein = h < 1.3;
    zyl(g, 0.24, 0.19, 0.44, M.topf, 0, 0, 0, 40); zyl(g, 0.21, 0.21, 0.02, M.erde, 0, 0.43, 0, 32);
    if (klein) {   // Buschpflanze mit großen Blättern
      for (let i = 0; i < 5; i++) { const s = q(g, 0.02, h * (0.45 + rnd() * 0.3), 0.02, M.holzDunkel, (rnd() - 0.5) * 0.12, 0.4, (rnd() - 0.5) * 0.12, 0); s.rotation.set((rnd() - 0.5) * 0.5, 0, (rnd() - 0.5) * 0.5); }
      g.add(laub(90, { w: 0.11, l: 0.24, kipp: [0.5, 1.4], farben: ['#3f5a32', '#4c6a3a', '#567543', '#36502b'], ort: () => kugelPunkt(0, 0.45 + h * 0.45, 0, 0.32, h * 0.32) }));
    } else {       // Olivenbaum im Topf
      stamm(g, [[0, 0.42, 0], [0.03, h * 0.35, 0.02], [-0.02, h * 0.6, 0.03]], 0.035);
      for (let i = 0; i < 4; i++) { const a = i * 1.7 + rnd(), r = 0.18 + rnd() * 0.12; stamm(g, [[-0.02, h * 0.55, 0.03], [Math.cos(a) * r * 0.6, h * 0.66, Math.sin(a) * r * 0.6], [Math.cos(a) * r, h * 0.78, Math.sin(a) * r]], 0.014); }
      g.add(laub(950, { w: 0.038, l: 0.12, kipp: [0.9, 2.2], farben: ['#5f6f4a', '#6f7d55', '#7f8c66', '#55633f', '#8a9670'], ort: () => kugelPunkt(0, h * 0.8, 0, 0.42, 0.32) }));
    }
    return g;
  },
  olive() {
    const g = G();
    q(g, 1.0, 0.62, 1.0, M.beton, 0, 0, 0, 0.03);
    q(g, 0.9, 0.02, 0.9, M.erde, 0, 0.61, 0, 0);
    stamm(g, [[0, 0.6, 0], [0.12, 1.3, 0.05], [0.02, 1.9, -0.08], [0.1, 2.3, 0]], 0.09);
    stamm(g, [[0.08, 1.2, 0.04], [-0.3, 1.8, 0.2], [-0.45, 2.3, 0.3]], 0.05);
    for (let i = 0; i < 5; i++) { const a = i * 1.3 + rnd(), r = 0.5 + rnd() * 0.3; stamm(g, [[0.05, 2.0, -0.04], [Math.cos(a) * r * 0.5, 2.35, Math.sin(a) * r * 0.5], [Math.cos(a) * r, 2.6 + rnd() * 0.3, Math.sin(a) * r]], 0.025); }
    g.add(laub(2200, { w: 0.045, l: 0.14, kipp: [1.0, 2.3], farben: ['#7e8c6c', '#8f9b7c', '#6d7a5b', '#9aa588', '#62704f'], ort: () => kugelPunkt(0, 2.65, 0, 1.0, 0.65) }));
    return g;
  },
  liege() {
    const g = G();
    q(g, 0.72, 0.26, 2.0, M.teak, 0, 0, 0, 0.02);
    q(g, 0.68, 0.07, 1.35, M.stoffAussen, 0, 0.26, 0.3, 0.03);
    const r = rbox(0.68, 0.07, 0.7, M.stoffAussen, 0.03); r.position.set(0, 0.5, -0.62); r.rotation.x = -0.6; g.add(r);
    return g;
  },
  pool(o = {}) {
    const g = G(), l = o.l || 6, d = o.d || 2.6;
    q(g, l + 0.6, 0.42, d + 0.6, M.travertin, 0, 0, 0, 0.02);
    const w = q(g, l, 0.02, d, M.wasser, 0, 0.41, 0, 0); w.castShadow = false;
    return g;
  },
  konsole(o = {}) {
    const g = G(), l = o.l || 1.2;
    q(g, l, 0.05, 0.36, M.marmorDunkel, 0, 0.76, 0, 0.01);
    for (const sx of [-1, 1]) q(g, 0.04, 0.76, 0.3, M.messing, sx * (l / 2 - 0.08), 0, 0, 0);
    zyl(g, 0.09, 0.06, 0.34, M.keramik, l / 2 - 0.25, 0.81, 0); q(g, 0.3, 0.08, 0.22, M.holzHell, -l / 4, 0.81, 0, 0.01);
    return g;
  },
  kunst(o = {}) { const g = G(); q(g, o.w || 1.4, o.h || 1, 0.04, M.bild, 0, o.y || 1.2, 0.03, 0.004); return g; },
  skulptur() {
    const g = G(); q(g, 0.45, 0.9, 0.45, M.weiss, 0, 0, 0, 0.01);
    const k = new THREE.Mesh(new THREE.SphereGeometry(0.21, 32, 16), M.messing); k.position.set(0, 1.11, 0); k.castShadow = true; g.add(k);
    return g;
  },
  bank(o = {}) { const g = G(), l = o.l || 1.4; q(g, l, 0.4, 0.42, M.stoff2, 0, 0.04, 0, 0.05); q(g, l - 0.1, 0.04, 0.36, M.holzDunkel, 0, 0, 0, 0); return g; },
  stehlampe() {
    const g = G(); zyl(g, 0.16, 0.16, 0.02, M.messing, 0, 0, 0); q(g, 0.025, 1.5, 0.025, M.messing, 0, 0.02, 0, 0);
    zyl(g, 0.18, 0.22, 0.3, M.lichtSchwach, 0, 1.45, 0); return g;
  },
};

// ---------- Grundriss auswerten: Wandsegmente aus den Raumrechtecken
export function analysiere(typ) {
  const R = typ.raeume, [UW, UD] = typ.groesse, e = 0.02;
  const raumBei = (u, v) => R.find(r => r.r.some(([a, b, c, d]) => u > a && u < c && v > b && v < d)) || null;
  const us = new Set([0, UW]), vs = new Set([0, UD]);
  R.forEach(r => r.r.forEach(([a, b, c, d]) => { us.add(a); us.add(c); vs.add(b); vs.add(d); }));
  const U = [...us].sort((x, y) => x - y), V = [...vs].sort((x, y) => x - y);
  const inWand = (u, v) => (typ.wand || []).some(([a, b, c, d]) => u >= a && u <= c && v >= b && v <= d);
  const segs = [];
  const art = (A, B, u, v) => {
    if (A && B) { const ta = A.art === 'terrasse', tb = B.art === 'terrasse'; return ta && tb ? null : ta || tb ? 'glas' : 'innen'; }
    const X = A || B; if (X.art === 'terrasse') return 'gelaender';
    return inWand(u, v) ? 'wand' : 'glas';
  };
  for (const v of V) for (let i = 0; i < U.length - 1; i++) {
    const a = U[i], b = U[i + 1], m = (a + b) / 2, A = raumBei(m, v - e), B = raumBei(m, v + e);
    if (A === B) continue; const t = art(A, B, m, v); if (t) segs.push({ ax: 'h', k: v, a, b, t, A, B });
  }
  for (const u of U) for (let i = 0; i < V.length - 1; i++) {
    const a = V[i], b = V[i + 1], m = (a + b) / 2, A = raumBei(u - e, m), B = raumBei(u + e, m);
    if (A === B) continue; const t = art(A, B, u, m); if (t) segs.push({ ax: 'v', k: u, a, b, t, A, B });
  }
  // gleiche Nachbarn auf derselben Linie zusammenfassen
  segs.sort((x, y) => (x.ax > y.ax ? 1 : x.ax < y.ax ? -1 : x.k - y.k || x.a - y.a));
  const zs = [];
  for (const s of segs) {
    const p = zs[zs.length - 1];
    if (p && p.ax === s.ax && p.k === s.k && Math.abs(p.b - s.a) < 1e-6 && p.t === s.t && p.A === s.A && p.B === s.B) p.b = s.b;
    else zs.push({ ...s, luecken: [] });
  }
  for (const [ra, rb, pos, br, wie] of typ.tueren || []) {
    const kand = zs.filter(s => (s.t === 'innen' || (wie === 'schiebe' && s.t === 'glas')) && ((s.A?.id === ra && s.B?.id === rb) || (s.A?.id === rb && s.B?.id === ra)));
    if (!kand.length) { console.warn('Tür ohne gemeinsame Wand', ra, rb); continue; }
    const s = (pos != null && kand.find(s => pos > s.a && pos < s.b)) || kand.sort((x, y) => (y.b - y.a) - (x.b - x.a))[0];
    const w = Math.min(br || 0.9, s.b - s.a - 0.2), c = Math.max(s.a + w / 2 + 0.08, Math.min(s.b - w / 2 - 0.08, pos ?? (s.a + s.b) / 2));
    s.luecken.push({ c, w, wie: wie || 'tuer' });
  }
  if (typ.eingang) {
    const { u, v } = typ.eingang;
    const s = zs.find(s => s.t === 'wand' && ((s.ax === 'h' && Math.abs(s.k - v) < 0.01 && u > s.a && u < s.b) || (s.ax === 'v' && Math.abs(s.k - u) < 0.01 && v > s.a && v < s.b)));
    if (s) s.luecken.push({ c: s.ax === 'h' ? u : v, w: 1.0, wie: 'eingang' });
  }
  return { segs: zs, UW, UD, raumBei };
}

// ---------- Wohnung bauen
export function baueWohnung(typ) {
  materialien();
  zuf = 7;
  const { segs, UW, UD } = analysiere(typ);
  const grp = G(), decke = G(), balkon = G(), deko = G(), frontWand = [], lichter = [], hohe = [];
  const kegel = [], schatten = [], moebelBox = [], vorhangBox = [];   // Lichtkegel, Kontaktschatten, Grundflächen von Möbeln und Vorhängen
  const X = u => u - UW / 2, Z = v => v - UD / 2;

  // Grundplatte
  const platte = q(grp, UW + 0.2, 0.36, UD + 0.2, M.sockel, 0, -0.36, 0, 0.01);   // dunkel: helle Kante flimmerte vor dem dunklen Hintergrund platte.castShadow = false;

  // Böden
  const raeume = typ.raeume.map(r => {
    const bm = r.boden === 'stein' ? M.stein : r.boden === 'deck' ? M.deck : M.eiche;
    let fl = 0, gross = r.r[0];
    for (const [a, b, c, d] of r.r) {
      fl += (c - a) * (d - b); if ((c - a) * (d - b) > (gross[2] - gross[0]) * (gross[3] - gross[1])) gross = [a, b, c, d];
      const geo = new THREE.PlaneGeometry(c - a, d - b); geo.rotateX(-Math.PI / 2); geo.translate(X((a + c) / 2), 0.004, Z((b + d) / 2));
      const pos = geo.attributes.position, uv = geo.attributes.uv;
      for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / 2.4, -pos.getZ(i) / 2.4);
      const m = new THREE.Mesh(geo, bm); m.receiveShadow = true; grp.add(m);
      if (r.art !== 'terrasse') {
        const dg = new THREE.PlaneGeometry(c - a, d - b); dg.rotateX(Math.PI / 2); dg.translate(X((a + c) / 2), H, Z((b + d) / 2));
        const dm = new THREE.Mesh(dg, M.decke); decke.add(dm);
        for (let x = a + 0.8; x < c - 0.5; x += 1.6) for (let y = b + 0.8; y < d - 0.5; y += 1.6) {
          const sp = new THREE.Mesh(new THREE.CircleGeometry(0.045, 20), M.licht); sp.rotation.x = Math.PI / 2; sp.position.set(X(x), H - 0.004, Z(y)); decke.add(sp);
        }
      }
    }
    const mitte = new THREE.Vector3(X((gross[0] + gross[2]) / 2), 0, Z((gross[1] + gross[3]) / 2));
    let blick = null;
    if (r.blick) { const [pu, pv, tu, tv, ty = 1.22, py = 1.5] = r.blick; blick = { pos: new THREE.Vector3(X(pu), py, Z(pv)), ziel: new THREE.Vector3(X(tu), ty, Z(tv)) }; }   // 5. Wert = Höhe des Blickziels, 6. Wert = Kamerahöhe
    else blick = { pos: new THREE.Vector3(X(gross[0] + 0.5), 1.5, Z(gross[3] - 0.5)), ziel: new THREE.Vector3(X(gross[2] - 0.5), 1.2, Z(gross[1] + 0.5)) };
    return { id: r.id, name: r.name, art: r.art, flaeche: fl, mitte, blick, weit: r.weit };
  });

  // Licht je Innenraum (feste Anzahl, damit die Shader gleich bleiben)
  const innen = [...raeume.filter(r => r.art !== 'terrasse'), ...raeume.filter(r => r.art === 'terrasse')];
  for (let i = 0; i < 10; i++) {
    // breiter Strahler von der Decke nach unten (Decke bleibt abends dunkler, Boden und Möbel bekommen warmes Licht)
    const L = new THREE.SpotLight('#ffd2a0', 0, 0, 1.3, 1, 2); const r = innen[i];
    if (r) { L.position.set(r.mitte.x, H - 0.08, r.mitte.z); L.target.position.set(r.mitte.x, 0, r.mitte.z); L.userData.basis = 2 + Math.min(r.flaeche, 40) * 0.2; }
    else L.userData.basis = 0;
    grp.add(L, L.target); lichter.push(L);
  }

  // Wände, Glas, Geländer
  for (const s of segs) {
    const len = s.b - s.a, aussen = !s.A || !s.B, auf = s.A ? 1 : -1; // auf: Richtung nach außen (+ bei A innen)
    const off = s.t === 'wand' ? (s.A ? 1 : -1) * (AW / 2 - 0.01) : 0;
    const stueck = (a, b, y0, y1, dick, m, ext = 0, o = off) => {
      const L = b - a + ext; if (L <= 0.01) return null;
      const c = (a + b) / 2, me = rbox(s.ax === 'h' ? L : dick, y1 - y0, s.ax === 'h' ? dick : L, m, 0);
      me.position.set(s.ax === 'h' ? X(c) : X(s.k) + o, y0 + (y1 - y0) / 2, s.ax === 'h' ? Z(s.k) + o : Z(c)); grp.add(me);
      if (y1 > 1.3) hohe.push({ m: me, y0, y1, tiefer: m === M.rahmen ? 0.015 : 0 });   // im Grundriss auf Hüfthöhe abschneiden (Puppenhaus)
      return me;
    };
    if (s.t === 'innen' || s.t === 'wand') {
      const dick = s.t === 'wand' ? AW : TW;
      const lk = [...s.luecken].sort((x, y) => x.c - y.c); let p = s.a;
      const teile = [];
      for (const l of lk) { teile.push([p, l.c - l.w / 2]); p = l.c + l.w / 2; }
      teile.push([p, s.b]);
      teile.forEach(([a, b], i) => {
        const ea = i === 0 ? (s.t === 'wand' ? AW : dick / 2) : 0, eb = i === teile.length - 1 ? (s.t === 'wand' ? AW : dick / 2) : 0;
        const w = stueck(a - ea, b + eb, 0, H, dick, M.wand, 0); if (w && s.t === 'wand') frontWand.push(w);
      });
      for (const l of lk) {
        const oben = l.wie === 'offen' ? 2.45 : 2.15;
        const st = stueck(l.c - l.w / 2, l.c + l.w / 2, oben, H, dick, M.wand); if (st && s.t === 'wand') frontWand.push(st);
        if (l.wie === 'eingang') {
          const tb = stueck(l.c - l.w / 2 + 0.04, l.c + l.w / 2 - 0.04, 0, oben, 0.05, M.holzDunkel);
          if (tb) frontWand.push(tb);
        }
      }
    } else if (s.t === 'glas') {
      const lk = [...s.luecken].sort((x, y) => x.c - y.c); let p0 = s.a; const felder = [];
      for (const l of lk) { felder.push([p0, l.c - l.w / 2]); p0 = l.c + l.w / 2; } felder.push([p0, s.b]);
      const scheibe = (a, b, o = 0) => {
        const L = b - a; if (L < 0.05) return;
        const pm = new THREE.Mesh(new THREE.PlaneGeometry(L, H), M.glas); pm.renderOrder = 2;
        if (s.ax === 'h') pm.position.set(X((a + b) / 2), H / 2, Z(s.k) + o); else { pm.rotation.y = Math.PI / 2; pm.position.set(X(s.k) + o, H / 2, Z((a + b) / 2)); }
        grp.add(pm); hohe.push({ m: pm, y0: 0, y1: H });
      };
      for (const [a, b] of felder) {
        const L = b - a; if (L < 0.05) continue; scheibe(a, b);
        const n = Math.max(1, Math.ceil(L / 1.6));
        for (let i = 0; i <= n; i++) stueck(a + L * i / n - 0.025, a + L * i / n + 0.025, 0, H, 0.09, M.rahmen);
        stueck(a, b, 0, 0.05, 0.1, M.rahmen);
      }
      for (const l of lk) {   // offener Schiebeflügel: Glas mit Rahmen, 6 cm versetzt vor dem Nachbarfeld
        const a = l.c + l.w / 2, b = Math.min(s.b, a + l.w), o = (s.A && s.A.art !== 'terrasse' ? -1 : 1) * 0.07;
        scheibe(a, b, o);
        for (const x of [a, b]) { const m = stueck(x - 0.025, x + 0.025, 0, H - 0.07, 0.05, M.rahmen, 0, o); }
      }
      stueck(s.a, s.b, H - 0.07, H, 0.1, M.rahmen);
      // Balkon und Decke darüber vor Außenglas (nur in der Raumansicht sichtbar)
      if (aussen) {
        const o = 1.5, sign = s.A ? 1 : -1, off = sign * o / 2;
        for (const y0 of [-0.335, H + 0.02]) {
          const b = rbox(s.ax === 'h' ? len + 2 * o : o, 0.32, s.ax === 'h' ? o : len + 2 * o, M.beton, 0);
          b.position.set(s.ax === 'h' ? X((s.a + s.b) / 2) : X(s.k) + off, y0 + 0.16, s.ax === 'h' ? Z(s.k) + off : Z((s.a + s.b) / 2)); balkon.add(b);
        }
        const gl = rbox(s.ax === 'h' ? len + 2 * o : 0.02, 1.05, s.ax === 'h' ? 0.02 : len + 2 * o, M.glasBalkon, 0);
        gl.position.set(s.ax === 'h' ? X((s.a + s.b) / 2) : X(s.k) + sign * o, 0.525, s.ax === 'h' ? Z(s.k) + sign * o : Z((s.a + s.b) / 2)); gl.castShadow = false; balkon.add(gl);
      }
    } else if (s.t === 'gelaender') {
      const g1 = stueck(s.a, s.b, 0, 1.05, 0.02, M.glas); if (g1) { g1.castShadow = false; g1.renderOrder = 2; }
      stueck(s.a, s.b, 1.03, 1.07, 0.05, M.rahmen);
    }
  }

  // Vorhänge (Stapel an beiden Enden jeder Glasfront) und Lichtkegel der Wand-Downlights – nur in der Raumansicht
  const innenRaum = R => R && R.art !== 'terrasse';
  for (const s of segs) {
    const len = s.b - s.a;
    if (s.t === 'glas' && len > 2.4) {
      const R = innenRaum(s.A) ? s.A : innenRaum(s.B) ? s.B : null; if (!R) continue;
      const seite = R === s.A ? -1 : 1, ab = 0.17;
      for (const c of [s.a + 0.6, s.b - 0.6]) {
        const v = new THREE.Mesh(vorhangGeo(0.6, H - 0.06, 4), M.vorhang); v.castShadow = false; v.receiveShadow = true;
        if (s.ax === 'h') v.position.set(X(c), 0.02, Z(s.k) + seite * ab); else { v.rotation.y = Math.PI / 2; v.position.set(X(s.k) + seite * ab, 0.02, Z(c)); }
        deko.add(v);
        const z = s.ax === 'h' ? Z(s.k) + seite * ab : null, x = s.ax === 'v' ? X(s.k) + seite * ab : null;
        vorhangBox.push(s.ax === 'h' ? { x0: X(c) - 0.3, x1: X(c) + 0.3, z0: z - 0.08, z1: z + 0.08 } : { x0: x - 0.08, x1: x + 0.08, z0: Z(c) - 0.3, z1: Z(c) + 0.3 });
      }
      const sch = rbox(s.ax === 'h' ? len - 0.1 : 0.03, 0.03, s.ax === 'h' ? 0.03 : len - 0.1, M.rahmen, 0);
      sch.position.set(s.ax === 'h' ? X((s.a + s.b) / 2) : X(s.k) + seite * ab, H - 0.035, s.ax === 'h' ? Z(s.k) + seite * ab : Z((s.a + s.b) / 2)); deko.add(sch);
    }
    if (s.t === 'innen' || s.t === 'wand') {
      // Seiten mit Raum: A liegt auf der kleineren Koordinate. Wandfläche: Innenwand ±6 cm, Außenwand 1 cm vor der Linie
      const seiten = [];
      if (innenRaum(s.A)) seiten.push([-1, s.t === 'wand' ? 0.01 : TW / 2]);
      if (innenRaum(s.B)) seiten.push([1, s.t === 'wand' ? 0.01 : TW / 2]);
      const lk = [...s.luecken].sort((x, y) => x.c - y.c); let p = s.a; const teile = [];
      for (const l of lk) { teile.push([p, l.c - l.w / 2]); p = l.c + l.w / 2; } teile.push([p, s.b]);
      for (const [a, b] of teile) {
        const L = b - a - 0.9; if (L < 0.2) continue;
        const n = Math.max(1, Math.round(L / 1.45));
        for (let i = 0; i < n; i++) {
          const c = a + 0.45 + L * (i + 0.5) / n, breit = Math.min(1.05, 2 * (c - a - 0.16), 2 * (b - c - 0.16));
          if (breit < 0.4) continue;
          for (const [sg, d] of seiten) {
            const f = d + 0.012;
            kegel.push(s.ax === 'h' ? [X(c), Z(s.k) + sg * f, 0, sg, breit] : [X(s.k) + sg * f, Z(c), 1, sg, breit]);
            const sp = new THREE.Mesh(new THREE.CircleGeometry(0.04, 20), M.licht); sp.rotation.x = Math.PI / 2;
            sp.position.set(s.ax === 'h' ? X(c) : X(s.k) + sg * (d + 0.32), H - 0.004, s.ax === 'h' ? Z(s.k) + sg * (d + 0.32) : Z(c)); decke.add(sp);
          }
        }
      }
    }
  }
  if (kegel.length) {
    const gs = kegel.map(([x, z, achse, sg, breit]) => {
      const g = new THREE.PlaneGeometry(breit, 2.2); g.translate(0, H - 0.02 - 1.1, 0);
      if (achse === 0) g.rotateY(sg > 0 ? 0 : Math.PI); else g.rotateY(sg > 0 ? Math.PI / 2 : -Math.PI / 2);
      g.translate(x, 0, z); return g;
    });
    const m = new THREE.Mesh(mergeGeometries(gs), M.kegel); m.renderOrder = 3; deko.add(m);
  }

  // Möbel
  for (const [name, u, v, r, o] of typ.moebel || []) {
    const f = F[name]; if (!f) { console.warn('Möbel unbekannt', name); continue; }
    const opt = { ...(o || {}) }; if (typ.marmor === 'dunkel' && (name === 'kueche' || name === 'insel')) opt.dunkel = true;
    const m = f(opt);
    const lb = new THREE.Box3().setFromObject(m), dreh = (r || 0) * Math.PI / 180;
    m.position.set(X(u), 0.012, Z(v)); m.rotation.y = dreh; grp.add(m);
    // Grundfläche in Wohnungskoordinaten (für die Wegsuche) und weicher Schatten darunter
    const ecken = [[lb.min.x, lb.min.z], [lb.max.x, lb.min.z], [lb.max.x, lb.max.z], [lb.min.x, lb.max.z]].map(([x, z]) => [X(u) + x * Math.cos(dreh) + z * Math.sin(dreh), Z(v) - x * Math.sin(dreh) + z * Math.cos(dreh)]);
    moebelBox.push({ name, x0: Math.min(...ecken.map(e => e[0])), x1: Math.max(...ecken.map(e => e[0])), z0: Math.min(...ecken.map(e => e[1])), z1: Math.max(...ecken.map(e => e[1])), y0: lb.min.y, y1: lb.max.y });
    if (!['teppich', 'pendel', 'kunst', 'pool', 'dusche'].includes(name)) {
      const b = moebelBox[moebelBox.length - 1], R = typ.raeume.find(q => q.r.some(([a, bb, c, d]) => u > a && u < c && v > bb && v < d));
      const rr = R && R.r.find(([a, bb, c, d]) => u > a && u < c && v > bb && v < d);
      const x0 = b.x0 - 0.18, x1 = b.x1 + 0.18, z0 = b.z0 - 0.18, z1 = b.z1 + 0.18;
      // nur innerhalb des eigenen Raumrechtecks (minus halbe Wand); UV vom ganzen Schatten, damit der Verlauf bleibt
      const cx0 = rr ? Math.max(x0, X(rr[0]) + 0.07) : x0, cx1 = rr ? Math.min(x1, X(rr[2]) - 0.07) : x1;
      const cz0 = rr ? Math.max(z0, Z(rr[1]) + 0.07) : z0, cz1 = rr ? Math.min(z1, Z(rr[3]) - 0.07) : z1;
      if (cx1 > cx0 && cz1 > cz0) {
        const g = new THREE.PlaneGeometry(cx1 - cx0, cz1 - cz0).rotateX(-Math.PI / 2).translate((cx0 + cx1) / 2, 0.028, (cz0 + cz1) / 2);
        const p = g.attributes.position, uv = g.attributes.uv;
        for (let k = 0; k < p.count; k++) uv.setXY(k, (p.getX(k) - x0) / (x1 - x0), 1 - (p.getZ(k) - z0) / (z1 - z0));
        schatten.push(g);
      }
    }
  }
  if (schatten.length) { const m = new THREE.Mesh(mergeGeometries(schatten), M.schatten); m.renderOrder = 1; grp.add(m); }

  decke.visible = false; balkon.visible = false; deko.visible = false;
  grp.add(decke, balkon, deko);
  const { weg, sicht, tiefe, abstand } = wegsuche(typ, segs, UW, UD, moebelBox, vorhangBox);
  // Türen und Durchgänge in Wohnungskoordinaten: Mitte, Achse der Wand ('h' = Wand läuft entlang u), Breite, die beiden Räume (a = kleinere Koordinate)
  const tueren = []; for (const s of segs) for (const l of s.luecken) if (l.wie !== 'eingang') tueren.push({ x: s.ax === 'h' ? X(l.c) : X(s.k), z: s.ax === 'h' ? Z(s.k) : Z(l.c), ax: s.ax, w: l.w, wie: l.wie, a: s.A && s.A.id, b: s.B && s.B.id });
  const raumBei = (x, z) => { for (const r of typ.raeume) for (const [a, b, c, d] of r.r) if (x >= X(a) && x <= X(c) && z >= Z(b) && z <= Z(d)) return r.id; return null; };
  const flaeche = raeume.filter(r => r.art !== 'terrasse').reduce((s, r) => s + r.flaeche, 0);
  const terrasse = raeume.filter(r => r.art === 'terrasse').reduce((s, r) => s + r.flaeche, 0);
  return { group: grp, raeume, decke, balkon, deko, frontWand, lichter, hohe, UW, UD, flaeche, terrasse, weg, sicht, tiefe, abstand, tueren, raumBei, moebel: moebelBox };
}

// Vorhang: Stoffbahn mit Falten, Unterkante bei y = 0
function vorhangGeo(breite, hoehe, falten) {
  const g = new THREE.PlaneGeometry(breite, hoehe, falten * 8, 1), p = g.attributes.position;
  for (let k = 0; k < p.count; k++) p.setZ(k, Math.sin((p.getX(k) / breite + 0.5) * falten * Math.PI * 2) * 0.045);
  g.computeVertexNormals(); g.translate(0, hoehe / 2, 0); return g;
}

// ---------- Wegsuche für Kamerafahrten. Raster 10 cm: gesperrt sind Wände (außer Türen), alles außerhalb der Räume,
// hohe Möbel, Pflanzen und Vorhänge (über niedrige Möbel schwebt die Kamera hinweg). Aus dem Abstand zum nächsten Hindernis entsteht ein Kostenfeld: Wege laufen mittig durch Räume
// und gerade durch Türen. Liefert Punkte in Wohnungskoordinaten. sicht(): wie weit man von einem Punkt aus sieht.
// Einstellungen der Wegsuche (zum Ausprobieren vor dem Laden: window.WEG_CFG = { … }):
// rad = so nah kommt die Kamera höchstens an Wände und Möbel, weit/stark = ab welchem Abstand und wie stark Nähe Kosten macht,
// glatt/glattEnde = Mindestabstand beim Abkürzen (Geradeziehen) unterwegs bzw. an Start und Ziel.
export const WEG = { rad: 0.33, weit: 1.0, stark: 5, glatt: 0.45, glattEnde: 0.28 };
function wegsuche(typ, segs, UW, UD, moebel, vorhaenge) {
  const C = Object.assign({}, WEG, (typeof window !== 'undefined' && window.WEG_CFG) || {});
  const RES = 0.1, nx = Math.ceil(UW / RES), ny = Math.ceil(UD / RES), N = nx * ny;
  const X = u => u - UW / 2, Z = v => v - UD / 2;
  const frei = new Uint8Array(N), opak = new Uint8Array(N), huelle = new Uint8Array(N);
  const fuell = (x0, z0, x1, z1, f) => {
    const i0 = Math.max(0, Math.round((x0 + UW / 2) / RES)), i1 = Math.min(nx - 1, Math.round((x1 + UW / 2) / RES) - 1);
    const j0 = Math.max(0, Math.round((z0 + UD / 2) / RES)), j1 = Math.min(ny - 1, Math.round((z1 + UD / 2) / RES) - 1);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) f(j * nx + i);
  };
  for (const r of typ.raeume) for (const [a, b, c, d] of r.r) fuell(X(a), Z(b), X(c), Z(d), k => { frei[k] = 1; });
  for (const s of segs) {
    const lk = [...s.luecken].sort((x, y) => x.c - y.c); let p = s.a; const teile = [];
    for (const l of lk) { teile.push([p, l.c - l.w / 2 + 0.05]); p = l.c + l.w / 2 - 0.05; } teile.push([p, s.b]);
    const zu = s.t === 'innen' || s.t === 'wand';
    for (const [a, b] of teile) {
      if (b <= a) continue; const q = 0.1;   // Wanddicke quer; längs nicht verlängern, sonst werden Türen zu schmal
      const f = k => { frei[k] = 0; huelle[k] = 1; if (zu) opak[k] = 1; };
      if (s.ax === 'h') fuell(X(a), Z(s.k) - q, X(b), Z(s.k) + q, f); else fuell(X(s.k) - q, Z(a), X(s.k) + q, Z(b), f);
    }
  }
  // Die Kamera schwebt auf 1,5 m: über niedrige Möbel (Bett, Sofa, Sessel, Wanne) darf sie hinweg, nur etwas teurer als freier Boden.
  // Gesperrt sind alles ab 1 m (Tische mit Vasen, Insel, Nachttische mit Lampen, WC), hohe Möbel und Pflanzen.
  const niedrig = new Uint8Array(N);
  for (const b of moebel) {
    if (['teppich', 'pendel'].includes(b.name) || b.y0 > 1.6) continue;
    if ((b.y1 < 1.0 || b.name === 'bett') && !['pflanze', 'stehlampe'].includes(b.name)) { fuell(b.x0, b.z0, b.x1, b.z1, k => { niedrig[k] = 1; }); continue; }
    fuell(b.x0, b.z0, b.x1, b.z1, k => { frei[k] = 0; if (b.y1 > 1.3) opak[k] = 1; });
  }
  for (const b of vorhaenge) fuell(b.x0, b.z0, b.x1, b.z1, k => { frei[k] = 0; opak[k] = 1; });
  // Abstand zum nächsten Hindernis (Chamfer, in Metern)
  const D = new Float32Array(N); for (let k = 0; k < N; k++) D[k] = frei[k] ? 1e9 : 0;
  const a1 = RES, a2 = RES * Math.SQRT2;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; let d = D[k]; if (!d) continue;
    if (i > 0) d = Math.min(d, D[k - 1] + a1); if (j > 0) { d = Math.min(d, D[k - nx] + a1); if (i > 0) d = Math.min(d, D[k - nx - 1] + a2); if (i < nx - 1) d = Math.min(d, D[k - nx + 1] + a2); }
    if (i === 0 || j === 0 || i === nx - 1 || j === ny - 1) d = Math.min(d, RES); D[k] = d; }
  for (let j = ny - 1; j >= 0; j--) for (let i = nx - 1; i >= 0; i--) { const k = j * nx + i; let d = D[k]; if (!d) continue;
    if (i < nx - 1) d = Math.min(d, D[k + 1] + a1); if (j < ny - 1) { d = Math.min(d, D[k + nx] + a1); if (i < nx - 1) d = Math.min(d, D[k + nx + 1] + a2); if (i > 0) d = Math.min(d, D[k + nx - 1] + a2); } D[k] = d; }
  const RAD = C.rad;   // so nah kommt die Kamera höchstens an Wände und Möbel
  const K = new Float32Array(N); for (let k = 0; k < N; k++) { const d = D[k]; K[k] = d < RAD ? Infinity : 1 + C.stark * Math.pow(Math.max(0, Math.min(1, (C.weit - d) / (C.weit - RAD))), 2) + (niedrig[k] ? 0.4 : 0); }
  const zelle = v => [Math.min(nx - 1, Math.max(0, Math.floor((v.x + UW / 2) / RES))), Math.min(ny - 1, Math.max(0, Math.floor((v.z + UD / 2) / RES)))];
  const idx = v => { const [i, j] = zelle(v); return j * nx + i; };
  const mitteVon = k => new THREE.Vector3((k % nx + 0.5) * RES - UW / 2, 0, (Math.floor(k / nx) + 0.5) * RES - UD / 2);
  const naechsteFreie = k0 => {
    if (K[k0] < Infinity) return k0;
    const i0 = k0 % nx, j0 = Math.floor(k0 / nx);
    for (let r = 1; r < 20; r++) { let best = -1, bd = 1e9;
      for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) { if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
        const i = i0 + di, j = j0 + dj; if (i < 0 || j < 0 || i >= nx || j >= ny) continue; const k = j * nx + i; if (K[k] < Infinity && di * di + dj * dj < bd) { bd = di * di + dj * dj; best = k; } }
      if (best >= 0) return best; }
    return -1;
  };
  const sichtfrei = (a, b, grenze) => {   // gerade Linie hält überall mindestens „grenze“ Abstand
    const n = Math.ceil(a.distanceTo(b) / (RES * 0.4));
    for (let i = 0; i <= n; i++) if (D[idx(new THREE.Vector3().lerpVectors(a, b, i / n))] < grenze) return false;
    return true;
  };
  const weg = (von, nach) => {
    const s0 = naechsteFreie(idx(von)), z0 = naechsteFreie(idx(nach)); if (s0 < 0 || z0 < 0) return null;
    const g = new Float32Array(N).fill(Infinity), vor = new Int32Array(N).fill(-1), zu = new Uint8Array(N);
    const heap = [], push = (k, f) => { heap.push([f, k]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top[1]; };
    const zx = z0 % nx, zy = Math.floor(z0 / nx), h = k => { const dx = Math.abs(k % nx - zx), dy = Math.abs(Math.floor(k / nx) - zy); return Math.max(dx, dy) + 0.414 * Math.min(dx, dy); };
    g[s0] = 0; push(s0, h(s0));
    while (heap.length) {
      const k = pop(); if (zu[k]) continue; zu[k] = 1; if (k === z0) break;
      const i = k % nx, j = Math.floor(k / nx);
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue; const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= nx || jj >= ny) continue;
        const n = jj * nx + ii; if (K[n] === Infinity || zu[n]) continue;
        const ng = g[k] + (di && dj ? 1.414 : 1) * K[n]; if (ng < g[n]) { g[n] = ng; vor[n] = k; push(n, ng + h(n)); }
      }
    }
    if (vor[z0] < 0 && z0 !== s0) return null;
    const zellen = []; for (let k = z0; k >= 0; k = vor[k]) { zellen.push(k); if (k === s0) break; }
    zellen.reverse();
    // glätten: von jedem Punkt so weit wie möglich geradeaus, solange 45 cm Abstand bleiben (bzw. so viel wie an den Enden)
    const pts = [von.clone().setY(0), ...zellen.map(mitteVon), nach.clone().setY(0)], aus = [pts[0]];
    let i = 0;
    while (i < pts.length - 1) {
      let j = pts.length - 1;
      // am Start und am Ziel darf die Gerade näher an Wandecken vorbei (28 cm), sonst macht der Weg vor Standpunkten neben einer Tür einen Haken
      const frei0 = i === 0 || j === pts.length - 1 ? C.glattEnde : C.glatt;
      while (j > i + 1 && !sichtfrei(pts[i], pts[j], Math.max(0.15, Math.min(frei0, D[idx(pts[i])], D[idx(pts[j])])))) { j--; }
      aus.push(pts[j]); i = j;
    }
    return aus;
  };
  // Sichtweite in Metern (Wände und hohe Möbel halten den Blick auf, Glas nicht)
  const sicht = (x, z, w, max = 8) => {
    for (let d = 0.3; d < max; d += 0.1) { const px = x + Math.cos(w) * d, pz = z + Math.sin(w) * d, i = Math.floor((px + UW / 2) / RES), j = Math.floor((pz + UD / 2) / RES);
      if (i < 0 || j < 0 || i >= nx || j >= ny) return max; if (opak[j * nx + i]) return d; }
    return max;
  };
  // Raumtiefe: wie sicht(), aber Glas hält den Blick auch auf (für „schaut die Kamera in den Raum oder aus dem Fenster“)
  const tiefe = (x, z, w, max = 8) => {
    for (let d = 0.3; d < max; d += 0.1) { const px = x + Math.cos(w) * d, pz = z + Math.sin(w) * d, i = Math.floor((px + UW / 2) / RES), j = Math.floor((pz + UD / 2) / RES);
      if (i < 0 || j < 0 || i >= nx || j >= ny) return d; const k = j * nx + i; if (opak[k] || huelle[k]) return d; }
    return max;
  };
  // Abstand zum nächsten Hindernis (Wand, hohes Möbel, Pflanze, Vorhang) in Metern; 0 = gesperrt oder außerhalb
  const abstand = (x, z) => D[idx({ x, z })];
  return { weg, sicht, tiefe, abstand };
}
