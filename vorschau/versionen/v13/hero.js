// Version 13 – „Aufbau“: Das Musterhaus FELDKANTE entsteht beim Laden Geschoss für Geschoss
// (Klinker-EG wächst, dann die Putzgeschosse, zuletzt setzt sich das Holz-Staffelgeschoss auf).
// Danach leuchten die freien Wohnungen kurz grün auf und bleiben dezent markiert. Langsame Drehung, mit Finger/Maus ziehbar.
// Haus aus dem gemeinsamen Modul ../gemeinsam3d/feldkante3d.js (Musterprojekt FELDKANTE, frei erfunden).
import * as THREE from 'three';
import { erstelleHaus, erstelleGrundstueck, richteRendererEin, STATUS_FARBEN } from '../gemeinsam3d/feldkante3d.js';

window.__zeiten = { skript: Math.round(performance.now()) };
const Q = new URLSearchParams(location.search);
const FOTO = Q.get('foto');                       // Test: 'start' | 'ende' → Standbild aus der Szene erzeugen
const RUHIG = matchMedia('(prefers-reduced-motion: reduce)').matches || Q.has('ruhig');
const SOFORT = RUHIG || Q.has('ende') || FOTO === 'ende';
const buehne = document.getElementById('buehne');
const block = buehne.closest('[data-block="start"]');
const hinweis = document.getElementById('hinweis');

function ohne3d() { document.documentElement.classList.add('ohne3d'); hinweis.classList.add('an'); window.__fertig = true; }

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!FOTO });
  if (!renderer.getContext()) throw new Error('kein WebGL');
} catch (e) { ohne3d(); throw e; }
renderer.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); ohne3d(); });
richteRendererEin(renderer);
renderer.toneMappingExposure = 1.06;
renderer.debug.checkShaderErrors = Q.has('debug');   // keine synchronen Shader-Rückfragen beim ersten Bild (schneller); ?debug = an
const leinwand = renderer.domElement;
leinwand.setAttribute('aria-hidden', 'true');
buehne.appendChild(leinwand);

// ------------------------------------------------------------------ Szene, Himmel, Nebel
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(27, 1, 0.5, 1600);
// Himmel ohne Tone-Mapping: Nebel wird in three.js nach dem Tone-Mapping gemischt, so passen Horizont und Boden genau zusammen
const HIMMEL = { oben: new THREE.Color('#8fb4dd'), mitte: new THREE.Color('#c3d7ea'), horizont: new THREE.Color('#e9eeee') };
const himmel = new THREE.Mesh(new THREE.SphereGeometry(700, 32, 16), new THREE.ShaderMaterial({
  uniforms: { uOben: { value: HIMMEL.oben }, uMitte: { value: HIMMEL.mitte }, uHorizont: { value: HIMMEL.horizont } },
  vertexShader: 'varying vec3 vDir;\nvoid main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform vec3 uOben; uniform vec3 uMitte; uniform vec3 uHorizont; varying vec3 vDir;
    #include <common>
    #include <dithering_pars_fragment>
    void main(){ float y = max(vDir.y, 0.0);
      vec3 c = mix(uHorizont, uMitte, smoothstep(0.0, 0.16, y)); c = mix(c, uOben, smoothstep(0.12, 0.62, y));
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
      #include <dithering_fragment>
    }`,
  side: THREE.BackSide, depthWrite: false, fog: false, dithering: true, toneMapped: false,
}));
himmel.renderOrder = -10; himmel.frustumCulled = false; scene.add(himmel);
scene.fog = new THREE.Fog(HIMMEL.horizont.clone(), 110, 680);

// ------------------------------------------------------------------ Haus + Grundstück
const haus = erstelleHaus({ stil: 'echt' });
// Umgebung des Moduls (Straße, Nachbarn, Baumkante) aus: diese Seite hat eine eigene, auf Kamera und Text abgestimmte Umgebung.
// Die verbesserten Hecken des Moduls bleiben.
const grund = erstelleGrundstueck({ stil: 'echt', umgebung: false }); window.__zeiten.hausGebaut = Math.round(performance.now());
scene.add(grund.gruppe, haus.gruppe);
// Boden ruhiger: Rasen ums Haus, der weich in ein helles Feld bis zum Horizont übergeht (FELDKANTE = Haus an der Feldkante).
// Ersetzt Rasenscheibe + dunklen Feldring des Moduls (deren Kante sah wie ein Planet aus). Hellere Hecken, keine Low-Poly-Bäume.
const teil = (r) => grund.gruppe.children.find((m) => m.userData.rolle === r);
// EIN Material für alle Flächen mit Farbe je Ecke (Boden, Gärten, Straße, Nachbarhäuser) = ein Shader
const BODEN_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
function bodenBauen(nah, fern) {
  // Ein Mesh, ohne Textur: Ringe (Ellipse längs zum Haus), Farbe je Ecke von „nah“ (Gärten) zu „fern“ (helles Feld)
  const RAD = [0, 6, 12, 18, 24, 30, 38, 48, 62, 85, 130, 220, 420, 900], N = 96, pos = [], col = [], idx = [];
  const c0 = nah.clone(), c1 = fern.clone(), c = new THREE.Color();
  for (let r = 0; r < RAD.length; r++) {
    c.copy(c0).lerp(c1, THREE.MathUtils.smoothstep(RAD[r], 16, 60));
    for (let k = 0; k < N; k++) { const a = k / N * Math.PI * 2; pos.push(Math.cos(a) * RAD[r] * 1.35, -0.02, Math.sin(a) * RAD[r]); col.push(c.r, c.g, c.b); }
  }
  for (let r = 0; r < RAD.length - 1; r++) for (let k = 0; k < N; k++) { const a = r * N + k, b = r * N + (k + 1) % N, c2 = (r + 1) * N + k, d = (r + 1) * N + (k + 1) % N; idx.push(a, b, c2, b, d, c2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, BODEN_MAT); m.name = 'boden'; return m;
}
{ const aus = (r) => { const m = teil(r); if (m) m.visible = false; };      // robust, falls das Modul Teile umbenennt
  aus('rasen'); aus('feld'); aus('krone'); aus('stamm'); aus('laub'); aus('strasse'); aus('nachbarn');   // Bäume des Moduls stünden hier hinter dem Satz bzw. vor dem Haus
  grund.gruppe.add(bodenBauen(new THREE.Color('#9db27c'), new THREE.Color('#cdcba8')));
  const h = teil('hecke'); if (h && !h.material.map && h.material.color.r < 0.06) h.material.color.set('#4f7a3c'); }   // nur die alten, sehr dunklen Hecken aufhellen

// ------------------------------------------------------------------ Bäume im Stil des Moduls (unregelmäßige Krone aus verformten Teilkronen,
// Blatttextur und Rinde des Moduls). Alles in EIN Kronen- und EIN Stamm-Mesh, mit den Materialien des Moduls → keine zusätzlichen Shader.
const TOENE = [[1.55, 1.65, 1.25], [1.35, 1.6, 1.05], [1.7, 1.7, 1.15], [1.25, 1.5, 1.2], [1.6, 1.55, 1.0]];
const DUNST_C = new THREE.Color('#aebfc9');
function rausch3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi;
  const h = (a, b, c) => { const q = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return q - Math.floor(q); };
  const u = xf * xf * (3 - 2 * xf), w = yf * yf * (3 - 2 * yf), e = zf * zf * (3 - 2 * zf), l = (a, b, t) => a + (b - a) * t;
  return l(l(l(h(xi, yi, zi), h(xi + 1, yi, zi), u), l(h(xi, yi + 1, zi), h(xi + 1, yi + 1, zi), u), w), l(l(h(xi, yi, zi + 1), h(xi + 1, yi, zi + 1), u), l(h(xi, yi + 1, zi + 1), h(xi + 1, yi + 1, zi + 1), u), w), e);
}
const fbm = (x, y, z) => rausch3(x, y, z) * 0.65 + rausch3(x * 2.3 + 7.1, y * 2.3 + 3.3, z * 2.3 - 5.7) * 0.35;
const kl = (q, a, b) => Math.min(b, Math.max(a, q));
const dunstig = (c, k) => (k > 0 ? [c[0] + (DUNST_C.r * 0.36 - c[0]) * k, c[1] + (DUNST_C.g * 0.36 - c[1]) * k, c[2] + (DUNST_C.b * 0.36 - c[2]) * k] : c);
const sammler = () => ({ p: [], n: [], uv: [], c: [], i: [], anz: 0, v(px, py, pz, nx, ny, nz, u, w, f) { this.p.push(px, py, pz); this.n.push(nx, ny, nz); this.uv.push(u, w); this.c.push(f[0], f[1], f[2]); this.anz++; } });
function teilKrone(s, c, r, segU, segV, kc, R, t, dunst, seed) {
  const i0 = s.anz, tu = Math.max(1, Math.round(2 * Math.PI * r / 1.1)), tv = Math.max(1, Math.round(Math.PI * r / 1.1));
  for (let iy = 0; iy <= segV; iy++) { const th = iy / segV * Math.PI;
    for (let ix = 0; ix <= segU; ix++) { const ph = ix / segU * Math.PI * 2, dx = Math.sin(th) * Math.cos(ph), dy = Math.cos(th), dz = Math.sin(th) * Math.sin(ph);
      const n = fbm(dx * 1.8 + seed, dy * 1.8 + seed * 0.37, dz * 1.8 - seed), rr = r * (1 + 0.48 * (n - 0.5));
      const px = c[0] + dx * rr, py = c[1] + (dy < 0 ? dy * 0.8 : dy * 1.12) * rr, pz = c[2] + dz * rr;
      let nx = (px - kc[0]) / R * 0.6 + dx * 0.4, ny = (py - kc[1]) / R * 0.6 + dy * 0.4, nz = (pz - kc[2]) / R * 0.6 + dz * 0.4; const nl = Math.hypot(nx, ny, nz) || 1;
      const ao = 0.48 + 0.62 * kl((py - (kc[1] - R)) / (1.8 * R), 0, 1), innen = 0.68 + 0.32 * kl(Math.hypot(px - kc[0], py - kc[1], pz - kc[2]) / R, 0, 1), k = ao * innen * (0.88 + 0.24 * n);
      s.v(px, py, pz, nx / nl, ny / nl, nz / nl, ix / segU * tu, iy / segV * tv, dunstig([t[0] * k, t[1] * k, t[2] * k], dunst)); } }
  for (let iy = 0; iy < segV; iy++) for (let ix = 0; ix < segU; ix++) { const a = i0 + iy * (segU + 1) + ix, b = a + segU + 1; s.i.push(a, a + 1, b, a + 1, b + 1, b); }
}
function stamm(s, p0, p1, r0, r1, seg, f) {
  const i0 = s.anz, L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]);
  for (let k = 0; k <= seg; k++) { const a = k / seg * Math.PI * 2, nx = Math.cos(a), nz = Math.sin(a);
    s.v(p0[0] + nx * r0, p0[1], p0[2] + nz * r0, nx, 0, nz, k / seg * 2, 0, f); s.v(p1[0] + nx * r1, p1[1], p1[2] + nz * r1, nx, 0, nz, k / seg * 2, L / 1.2, f); }
  for (let k = 0; k < seg; k++) { const A = i0 + k * 2, B = A + 1, C = A + 2, D = A + 3; s.i.push(A, D, C, A, B, D); }
}
// liste: [x, z, Radius, Höhe, Dunst 0…1, Teilkronen, segU, segV]; liefert je Baum fertige Daten (einmal gerechnet, schnell zusammenzufügen)
function baeumeRechnen(liste, seed) {
  let s0 = seed; const rnd = () => { s0 = (s0 * 16807) % 2147483647; return s0 / 2147483647; };
  return liste.map(([x, z, R, H, dunst = 0, nt = 4, segU = 9, segV = 6], bi) => {
    const K = sammler(), S = sammler(), t = TOENE[bi % TOENE.length], kc = [x, H - R * 1.0, z], r0 = 0.08 + R * 0.045;
    stamm(S, [x, -0.05, z], [x + (rnd() - 0.5) * R * 0.12, kc[1], z + (rnd() - 0.5) * R * 0.12], r0 * 1.15, r0 * 0.5, 6, dunstig([1, 0.95, 0.9], dunst));
    const subs = [[kc[0], kc[1], kc[2], R * 0.7]];   // volle, eher hohe Krone (Laubbaum), nicht schirmförmig
    for (let i = 1; i < nt; i++) { const a = i / (nt - 1) * Math.PI * 2 + (rnd() - 0.5) * 1.1, e = rnd() * 1.25 - 0.45, d = R * (0.4 + rnd() * 0.2);
      subs.push([kc[0] + Math.cos(a) * Math.cos(e) * d, kc[1] + Math.sin(e) * d * 1.05, kc[2] + Math.sin(a) * Math.cos(e) * d, R * (0.45 + rnd() * 0.16)]); }
    for (const [cx, cy, cz, r] of subs) teilKrone(K, [cx, cy, cz], r, segU, segV, kc, R, t, dunst, rnd() * 50);
    return { K, S, spitze: new THREE.Vector3(x, H, z), fuss: new THREE.Vector3(x, 0, z) };
  });
}
function zusammen(teile) {
  const p = [], n = [], uv = [], c = [], idx = []; let off = 0;
  for (const s of teile) { p.push(...s.p); n.push(...s.n); uv.push(...s.uv); c.push(...s.c); for (const i of s.i) idx.push(i + off); off += s.anz; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(idx); return g;
}

// ------------------------------------------------------------------ Umgebung: Gartenrasen, Gehweg + Straße, helle Nachbarhäuser, Bäume
let _s = 7; const zufall = () => { _s = (_s * 16807) % 2147483647; return _s / 2147483647; };
const kroneMat = (teil('krone') || teil('hecke')).material, stammMat = (teil('stamm') || teil('hecke')).material;   // Materialien des Moduls
const baumKronen = new THREE.Mesh(new THREE.BufferGeometry(), kroneMat), baumStaemme = new THREE.Mesh(new THREE.BufferGeometry(), stammMat);
baumKronen.frustumCulled = baumStaemme.frustumCulled = false;
let BAUM_DATEN = [], baumSchluessel = '';
const bv = new THREE.Vector3();
// Bäume, die (im Querformat) hinter dem Satz/Knopf landen würden, weglassen – der Text steht immer auf ruhigem Grund
function textFreiHalten() {
  const kasten = R.L === LAYOUT.quer ? block.querySelector('.text').getBoundingClientRect() : null, r0 = block.getBoundingClientRect();
  const sichtbar = BAUM_DATEN.map((e) => { if (!kasten) return true; bv.copy(e.spitze).project(camera); const x = (bv.x + 1) / 2 * R.w, y1 = (1 - bv.y) / 2 * R.h;
    bv.copy(e.fuss).project(camera); const y2 = (1 - bv.y) / 2 * R.h; return !(x < kasten.right - r0.left + 60 && y2 > kasten.top - r0.top - 30 && y1 < kasten.bottom - r0.top + 30); });
  const schluessel = sichtbar.map((b) => (b ? 1 : 0)).join(''); if (schluessel === baumSchluessel) return; baumSchluessel = schluessel;
  const auswahl = BAUM_DATEN.filter((e, i) => sichtbar[i]);
  baumKronen.geometry.dispose(); baumStaemme.geometry.dispose();
  baumKronen.geometry = zusammen(auswahl.map((e) => e.K)); baumStaemme.geometry = zusammen(auswahl.map((e) => e.S));
}
function umgebungBauen() {
  const g = new THREE.Group(); g.name = 'umgebung';
  // flache Flächen + Nachbarhäuser in EINEM Mesh (Farbe je Ecke). Die Straße läuft nach Westen (hinter dem Satz) weich ins Feld aus.
  const pos = [], nor = [], col = [], idx = [], c = new THREE.Color(), c2 = new THREE.Color(), feldC = new THREE.Color('#cdcba8');
  const viereck = (P, n, f0, f1 = f0) => { const i = pos.length / 3; for (let k = 0; k < 4; k++) { pos.push(...P[k]); nor.push(...n); const f = k === 0 || k === 3 ? f0 : f1; col.push(f.r, f.g, f.b); } idx.push(i, i + 2, i + 1, i, i + 3, i + 2); };
  const flaeche = (x0, z0, x1, z1, y, farbe, aus0 = 0, aus1 = 0) => viereck([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], [0, 1, 0], c.set(farbe).lerp(feldC, aus0).clone(), c2.set(farbe).lerp(feldC, aus1).clone());
  const ausblenden = (x) => THREE.MathUtils.smoothstep(-x, 25, 115);
  flaeche(-20.3, 0.2, 20.3, 15.4, 0.012, '#86aa62');                               // Gärten (innerhalb der Hecken)
  for (let x = -160; x < 420; x += 20) { const a0 = ausblenden(x), a1 = ausblenden(x + 20);
    flaeche(x, -29.0, x + 20, -26.6, 0.05, '#dcd6ca', a0, a1);                     // Gehweg (Hausseite)
    flaeche(x, -36.2, x + 20, -29.0, 0.03, '#a6a6a1', a0, a1);                     // Straße
    flaeche(x, -38.6, x + 20, -36.2, 0.05, '#dcd6ca', a0, a1); }                   // Gehweg gegenüber
  for (let x = -30; x < 420; x += 9) flaeche(x, -32.7, x + 4.5, -32.5, 0.06, '#f4f2ec');   // Mittellinie
  // helle Nachbarhäuser wie Klötze eines Architekturmodells: [x, z, Breite, Tiefe, Traufhöhe, Dachhöhe]
  const wand = new THREE.Color('#f2eee7'), dach = new THREE.Color('#d9d2c7');
  for (const [x, z, w, d, h, dh] of [[-30, -57, 13, 10, 6, 3.4], [-3, -59, 16, 11, 8.5, 0], [24, -56, 12, 10, 6, 3.2], [50, -58, 14, 10, 6.5, 3.4], [78, -56, 12, 10, 6, 3.2], [106, -59, 16, 11, 8.5, 0],
    [12, -81, 14, 10, 6.5, 3.4], [42, -79, 12, 10, 6, 3.2], [72, -81, 15, 11, 8, 0]]) {
    const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2;
    viereck([[x0, 0, z1], [x1, 0, z1], [x1, h, z1], [x0, h, z1]], [0, 0, 1], wand); viereck([[x1, 0, z0], [x0, 0, z0], [x0, h, z0], [x1, h, z0]], [0, 0, -1], wand);
    viereck([[x0, 0, z0], [x0, 0, z1], [x0, h, z1], [x0, h, z0]], [-1, 0, 0], wand); viereck([[x1, 0, z1], [x1, 0, z0], [x1, h, z0], [x1, h, z1]], [1, 0, 0], wand);
    if (dh > 0) { const L = Math.hypot(d / 2, dh), ue = 0.3;
      viereck([[x0 - ue, h, z1 + ue], [x1 + ue, h, z1 + ue], [x1 + ue, h + dh, z], [x0 - ue, h + dh, z]], [0, d / 2 / L, dh / L], dach);
      viereck([[x1 + ue, h, z0 - ue], [x0 - ue, h, z0 - ue], [x0 - ue, h + dh, z], [x1 + ue, h + dh, z]], [0, d / 2 / L, -dh / L], dach);
      viereck([[x0, h, z0], [x0, h, z1], [x0, h + dh, z], [x0, h + dh, z]], [-1, 0, 0], wand); viereck([[x1, h, z1], [x1, h, z0], [x1, h + dh, z], [x1, h + dh, z]], [1, 0, 0], wand);
    } else viereck([[x0, h, z1], [x1, h, z1], [x1, h, z0], [x0, h, z0]], [0, 1, 0], dach);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx);
  // eigenes Material nur wegen polygonOffset (kein Define) → derselbe Shader wie der Boden
  g.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })));
  // Bäume: Straßenbäume (größer, 6 Teilkronen) + Baumreihen in der Ferne (Luftperspektive), unregelmäßig wie die Bäume des Moduls
  const liste = [];
  for (let x = 44; x <= 140; x += 16) liste.push([x + (zufall() - 0.5) * 2, -25.2, 2.0 + zufall() * 0.5, 6.2 + zufall() * 0.9, 0.1, 6, 11, 7]);
  for (let i = 0; i < 72; i++) { const x = -420 + zufall() * 500, z = -95 - zufall() * 210, r = 3.4 + zufall() * 2.6, d = Math.hypot(x, z); liste.push([x, z, r, r * 2.35, 0.5 * THREE.MathUtils.smoothstep(d, 60, 260), 4, 9, 6]); }
  for (let i = 0; i < 20; i++) { const x = -380 + zufall() * 230, z = -90 + zufall() * 160, r = 3.4 + zufall() * 2.4, d = Math.hypot(x, z); liste.push([x, z, r, r * 2.35, 0.5 * THREE.MathUtils.smoothstep(d, 60, 260), 4, 9, 6]); }
  BAUM_DATEN = baeumeRechnen(liste, 11);
  g.add(baumKronen, baumStaemme);
  return g;
}
scene.add(umgebungBauen());

haus.setzeSonne(206, 36); haus.sonne.intensity = 2.7; haus.hemi.intensity = 1.15;
// Weniger Shader-Varianten: Glasgeländer in einem Durchgang (statt zwei), Dachpflanzen weich schattiert (= gleicher Shader wie der Boden)
haus.gruppe.traverse((o) => { const m = o.material; if (!m || !o.userData) return;
  if (o.userData.rolle === 'glasgel' && !m.forceSinglePass) { m.forceSinglePass = true; m.needsUpdate = true; }
  if (o.userData.rolle === 'pflanze' && m.flatShading) { m.flatShading = false; m.needsUpdate = true; }
  if (o.userData.rolle === 'raff' && m.envMap) { m.envMap = null; m.needsUpdate = true; } });   // Raffstore-Lamellen ohne Himmelsspiegelung = Shader der Bodenplatten
const G = haus.geschosse;                         // [EG, 1. OG, 2. OG, Staffelgeschoss]
const BASIS = [0, 3.05, 6.05];                    // Unterkante der Geschossbänder (aus dem Modul)
const kontakt = haus.gruppe.getObjectByName('kontaktschatten');
const FREI = [...haus.wohnungen.values()].filter((w) => w.status === 'frei');
const GRUEN = new THREE.Color('#16b15e'), KANTE = new THREE.Color('#47f59a');
for (const w of FREI) { w.overlay.material.color.copy(GRUEN); w.umriss.material.color.copy(KANTE); }
// Markierung je freier Wohnung: grüner Punkt mit weißem Rand (HTML, scharf auch am Handy), springt beim Aufleuchten auf
const pinsBox = document.getElementById('pins');
const PINS = FREI.map((w) => { const el = document.createElement('i'); pinsBox.appendChild(el); const p = w.aussen.clone(); if (w.etage === 'EG') p.y = 1.9; return { w, el, p }; });
const pv = new THREE.Vector3();
function setzePins() { if (!pinsBox.classList.contains('an')) return; for (const { el, p } of PINS) { pv.copy(p); haus.gruppe.localToWorld(pv); pv.project(camera);
  el.style.transform = `translate(${((pv.x + 1) / 2 * R.w).toFixed(1)}px, ${((1 - pv.y) / 2 * R.h).toFixed(1)}px)`; } }

// Absteckung auf dem Rasen (Schnurgerüst): weiße Linien über die Hausecken hinaus + Pflöcke. Nur am Anfang zu sehen.
const absteckung = (() => {
  const g = new THREE.Group(); const pos = []; const idx = [];
  const band = (ax, az, bx, bz, b = 0.09) => { const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz), nx = -dz / L * b / 2, nz = dx / L * b / 2, i = pos.length / 3;
    pos.push(ax + nx, 0.03, az + nz, ax - nx, 0.03, az - nz, bx - nx, 0.03, bz - nz, bx + nx, 0.03, bz + nz); idx.push(i, i + 2, i + 1, i, i + 3, i + 2); };
  const X = 15, Z = 6.5, U = 2.6;
  band(-X - U, Z, X + U, Z, 0.16); band(-X - U, -Z, X + U, -Z, 0.16); band(-X, -Z - U, -X, Z + U, 0.16); band(X, -Z - U, X, Z + U, 0.16);
  band(-8, -Z, -8, 2.9, 0.1); band(8, -Z, 8, 2.9, 0.1); band(-8, 2.9, 8, 2.9, 0.1);       // Staffelgeschoss (feiner)
  const pflock = (x, z) => { const b2 = 0.05, hh = 0.6; for (const [ax, az, bx, bz] of [[x - b2, z + b2, x + b2, z + b2], [x + b2, z - b2, x - b2, z - b2], [x - b2, z - b2, x - b2, z + b2], [x + b2, z + b2, x + b2, z - b2]]) {
    const i = pos.length / 3; pos.push(ax, 0, az, bx, 0, bz, bx, hh, bz, ax, hh, az); idx.push(i, i + 1, i + 2, i, i + 2, i + 3); } };   // weiße Absteckpflöcke
  for (const [x, z] of [[-X - U, Z], [X + U, Z], [-X - U, -Z], [X + U, -Z], [-X, Z + U], [X, Z + U], [-X, -Z - U], [X, -Z - U]]) pflock(x, z);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx);
  const mat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.92, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 });
  const linien = new THREE.Mesh(geo, mat); linien.renderOrder = 1; g.add(linien);
  // Baufeld: offene Erde (unbeleuchtet wie der Kontaktschatten des Moduls → derselbe Shader), weicher Rand über eine kleine Canvas-Textur
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 64; const cx = cv.getContext('2d');
  cx.fillStyle = '#000'; cx.fillRect(0, 0, 128, 64); cx.filter = 'blur(5px)'; cx.fillStyle = '#fff'; cx.fillRect(10, 10, 108, 44);
  const alpha = new THREE.CanvasTexture(cv);
  const erdeMat = new THREE.MeshBasicMaterial({ color: '#c3aa82', alphaMap: alpha, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  const erde = new THREE.Mesh(new THREE.PlaneGeometry(36, 20), erdeMat); erde.rotation.x = -Math.PI / 2; erde.position.set(0, 0.01, 0.6); erde.renderOrder = -2; g.add(erde);
  g.userData.setze = (a) => { mat.opacity = 0.92 * a; erdeMat.opacity = a; g.visible = a > 0.003; };
  return g;
})();
scene.add(absteckung);

// ------------------------------------------------------------------ Ablauf (Sekunden ab Start)
const glatt = (a, b, t) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return x * x * x * (x * (x * 6 - 15) + 10); };   // weich an beiden Enden
const raus = (a, b, t) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return 1 - Math.pow(1 - x, 3); };                 // weich auslaufend
// Startet sofort mit sichtbarer Bewegung (Ege/Prüfung: am Handy sonst nur Wiese). Wachsen: schneller Anfang, weiches Ende.
const ABLAUF = { eg: [0.0, 1.15], og1: [0.75, 1.9], og2: [1.5, 2.65], sg: [2.3, 3.6], glanz: [3.7, 4.3, 6.2], schwenk: 0, fertig: 6.4 };
const wachsK = (a, b, t) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return 1 - Math.pow(1 - x, 2.6); };
function wachse(gr, basis, s) { const k = Math.max(s, 0.0008); gr.visible = s > 0.0008; gr.scale.y = k; gr.position.y = basis * (1 - k); }
function zustand(t, ohneUi = false) {
  const s = [wachsK(...ABLAUF.eg, t), wachsK(...ABLAUF.og1, t), wachsK(...ABLAUF.og2, t)];
  for (let i = 0; i < 3; i++) wachse(G[i], BASIS[i], s[i]);
  const sg = raus(...ABLAUF.sg, t); G[3].visible = sg > 0; G[3].position.y = 4.2 * (1 - sg);
  if (kontakt) kontakt.material.opacity = s[0];
  absteckung.userData.setze(1 - glatt(0.15, 1.2, t));
  // Freie Wohnungen: kurz kräftig, dann dezent
  const [g0, g1, g2] = ABLAUF.glanz; const auf = raus(g0, g1, t), ab = glatt(g1, g2, t);
  const deck = auf * (0.72 - 0.46 * ab), kante = auf * (1 - 0.15 * ab);
  for (const w of FREI) { w.overlay.visible = deck > 0.003; w.overlay.material.opacity = deck; w.umriss.visible = kante > 0.003; w.umriss.material.opacity = kante; }
  if (!ohneUi) { hinweis.classList.toggle('an', t >= g0 + 0.3); const pinsAn = t >= g0 + 0.25; if (pinsAn !== pinsBox.classList.contains('an')) { pinsBox.classList.toggle('an', pinsAn); setzePins(); } }
}

// ------------------------------------------------------------------ Kamera: natürliche Brennweite, Haus groß, Ausschnitt je Format
const ECKEN = []; { const a = [-16.8, 0, -7.0], b = [16.8, 12.9, 9.6]; for (let i = 0; i < 8; i++) ECKEN.push(new THREE.Vector3(i & 1 ? b[0] : a[0], i & 2 ? b[1] : a[1], i & 4 ? b[2] : a[2])); }
// quer: Text links, Haus rechts; hoch: Satz oben, Haus in der Mitte, Knopf unten
const LAYOUT = {
  quer: { fov: 26, phi: 0.66, hoehe: 0.13, ziel: new THREE.Vector3(-0.5, 4.6, 1.0), breite: 0.575, hoch: 0.66, mx: 0.37, my: -0.15 },
  hoch: { fov: 40, phi: 0.74, hoehe: 0.15, ziel: new THREE.Vector3(0, 4.6, 1.0), breite: 1.04, hoch: 0.5, mx: 0.0, my: -0.07 },
};
const R = { w: 1, h: 1, L: LAYOUT.quer, d: 60, dir: new THREE.Vector3(), off: [0, 0] };
const v = new THREE.Vector3();
function projiziere() { let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const p of ECKEN) { v.copy(p).project(camera); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); } return { x0, x1, y0, y1 }; }
function setzeKamera(phi) {
  const L = R.L; const dir = R.dir.set(Math.sin(phi) * Math.cos(L.hoehe), Math.sin(L.hoehe), Math.cos(phi) * Math.cos(L.hoehe));
  camera.position.copy(L.ziel).addScaledVector(dir, R.d); camera.lookAt(L.ziel);
}
// Handy: freies Band zwischen Satz (oben) und Hinweis/Knopf (unten) aus der Seite messen, damit nie Text auf dem Haus liegt
function freiesBand() {
  const r = block.getBoundingClientRect(); const oben = block.querySelector('h1').getBoundingClientRect().bottom - r.top + 14;
  const unten = hinweis.getBoundingClientRect().top - r.top - 10; return unten - oben > 120 ? { oben, unten } : null;
}
function rahmen() {
  const a = R.w / R.h; R.L = a < 0.9 ? LAYOUT.hoch : LAYOUT.quer; const L = R.L;
  let hochAnteil = L.hoch, my = L.my; const band = R.L === LAYOUT.hoch ? freiesBand() : null;
  if (band) { hochAnteil = Math.min(L.hoch, (band.unten - band.oben) / R.h); my = 1 - (band.oben + band.unten) / R.h; }
  camera.aspect = a; camera.fov = L.fov; camera.clearViewOffset(); camera.updateProjectionMatrix();
  R.d = 60;
  for (let k = 0; k < 8; k++) { setzeKamera(L.phi); camera.updateMatrixWorld(); const b = projiziere(); R.d *= Math.max((b.x1 - b.x0) / 2 / L.breite, (b.y1 - b.y0) / 2 / hochAnteil); }
  setzeKamera(L.phi); camera.updateMatrixWorld(); const b = projiziere();
  const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
  R.off = [(cx - L.mx) / 2 * R.w, -(cy - my) / 2 * R.h];
  camera.setViewOffset(R.w, R.h, R.off[0], R.off[1], R.w, R.h);
  camera.updateProjectionMatrix(); camera.updateMatrixWorld(); textFreiHalten();
}

// ------------------------------------------------------------------ Größe, Pixel
function groesse() {
  const w = buehne.clientWidth, h = buehne.clientHeight; if (!w || !h) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(Math.min(dpr, Math.sqrt(3.4e6 / (w * h))));
  renderer.setSize(w, h, false); R.w = w; R.h = h; rahmen();
  if (bereit && !laeuft) zeichne();
}

// ------------------------------------------------------------------ Drehen (langsam von selbst, ziehbar)
let zeit = SOFORT ? 99 : 0, schwenkZeit = 0, versatz = 0, tempo = 0, zieht = false, zx = 0;
function winkel() {
  const ramp = SOFORT ? 1 : glatt(ABLAUF.schwenk, ABLAUF.schwenk + 2.5, zeit);
  return R.L.phi + (RUHIG ? 0 : 0.16 * Math.sin(schwenkZeit * 2 * Math.PI / 46) * ramp) + versatz;
}
leinwand.addEventListener('pointerdown', (e) => { if (e.button > 0) return; zieht = true; zx = e.clientX; tempo = 0; try { leinwand.setPointerCapture(e.pointerId); } catch {} starte(); });
leinwand.addEventListener('pointermove', (e) => { if (!zieht) return; const dx = e.clientX - zx; zx = e.clientX; const d = -dx * 0.0042; versatz = THREE.MathUtils.clamp(versatz + d, -0.75, 0.75); tempo = d * 60; if (RUHIG) zeichne(); });
const loslassen = () => { zieht = false; };
leinwand.addEventListener('pointerup', loslassen); leinwand.addEventListener('pointercancel', loslassen);

// ------------------------------------------------------------------ Schleife (pausiert außerhalb des Bildes, im Hintergrund, bei reduzierter Bewegung)
let bereit = false, laeuft = false, imBild = true, sichtbar = document.visibilityState !== 'hidden', letzte = 0, bilder = 0, tFps = 0;
window.__stats = {};
function zeichne() {
  setzeKamera(winkel()); himmel.position.copy(camera.position); setzePins();
  renderer.render(scene, camera);
}
const brauchtBewegung = () => !RUHIG || zieht || Math.abs(tempo) > 0.002;
function starte() { if (!laeuft && bereit && imBild && sichtbar && brauchtBewegung()) { laeuft = true; letzte = performance.now(); requestAnimationFrame(schleife); } }
function schleife(now) {
  if (!(bereit && imBild && sichtbar && brauchtBewegung())) { laeuft = false; return; }
  const roh = now - letzte; const dt = Math.min(0.25, roh / 1000); letzte = now;
  if (zeit > 0 && zeit < 3) window.__zeiten.laengstesBild = Math.max(window.__zeiten.laengstesBild || 0, Math.round(roh));
  if (!SOFORT && zeit < ABLAUF.fertig + 1) { zeit += dt; zustand(zeit); if (!window.__zeiten.ersteBewegung) window.__zeiten.ersteBewegung = Math.round(now); if (zeit >= ABLAUF.fertig) window.__fertig = true; }
  if (!RUHIG) schwenkZeit += dt * (SOFORT ? 1 : glatt(ABLAUF.schwenk, ABLAUF.schwenk + 2.5, zeit));
  if (!zieht && Math.abs(tempo) > 0.002) { versatz = THREE.MathUtils.clamp(versatz + tempo * dt, -0.75, 0.75); tempo *= Math.exp(-dt * 3.5); }
  zeichne();
  bilder++; if (now - tFps > 1000) { const i = renderer.info; window.__stats = { drawCalls: i.render.calls, dreiecke: i.render.triangles, fps: Math.round(bilder * 1000 / (now - tFps)), texturen: i.memory.textures, programme: i.programs.length, pixel: renderer.getPixelRatio() }; bilder = 0; tFps = now; }
  requestAnimationFrame(schleife);
}
new IntersectionObserver(([e]) => { imBild = e.isIntersecting; starte(); }).observe(block);
document.addEventListener('visibilitychange', () => { sichtbar = document.visibilityState !== 'hidden'; starte(); });
new ResizeObserver(groesse).observe(buehne);
groesse();
document.fonts?.ready.then(() => { rahmen(); if (bereit && !laeuft) zeichne(); });   // Satzhöhe steht erst mit der Schrift fest

// ------------------------------------------------------------------ Start (schnell zum ersten 3D-Bild):
// 1) Shader sofort übersetzen lassen, während Texturen noch laden (Endzustand sichtbar, damit alle Varianten dabei sind).
// 2) Texturen da → Endzustand einmal in ein 8×8-Feld zeichnen: lädt Texturen hoch und legt die GPU-Pipelines an, kostet fast keine Pixel.
// 3) Startzustand zeichnen, einblenden, Aufbau läuft im selben Bild los.
function endzustandFuerVorbereitung() { zustand(99, true); for (const w of FREI) { w.overlay.visible = w.umriss.visible = true; } absteckung.visible = true; setzeKamera(R.L.phi); camera.updateMatrixWorld(); }
endzustandFuerVorbereitung();
const shaderFertig = (renderer.compileAsync ? renderer.compileAsync(scene, camera) : Promise.resolve(renderer.compile(scene, camera))).catch(() => {}).then(() => { window.__zeiten.shader = Math.round(performance.now()); });
zustand(SOFORT ? 99 : 0, true);
Promise.all([haus.bereit, grund.bereit, shaderFertig]).then(() => {
  window.__zeiten.texturen = Math.round(performance.now());
  endzustandFuerVorbereitung();
  renderer.setViewport(0, 0, 8, 8); renderer.render(scene, camera); renderer.setViewport(0, 0, R.w, R.h);
  zustand(SOFORT ? 99 : 0);
  if (SOFORT) hinweis.classList.add('an');
  bereit = true; zeichne();
  requestAnimationFrame(() => {
    leinwand.classList.add('an'); window.__zeiten.erstes3D = Math.round(performance.now());
    if (FOTO || RUHIG || SOFORT) { zeichne(); setTimeout(() => { window.__fertig = true; }, 900); }
    if (FOTO) return;
    starte();                                       // keine Startverzögerung: Aufbau beginnt mit dem ersten 3D-Bild
  });
});

window.__v13 = { haus, renderer, camera, scene, zustand, rahmen, R, LAYOUT, setzeZeit: (t) => { zeit = t; zustand(t); zeichne(); } };
