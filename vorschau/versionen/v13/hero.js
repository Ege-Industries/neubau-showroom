// Version 13 – „Aufbau“: Aus dem Plan wird das Musterhaus FELDKANTE. Der Grundriss zeichnet sich auf den Navy-Boden,
// Drahtkanten steigen Geschoss für Geschoss hoch, eine Schnittebene fährt nach oben und lässt darunter das echte Haus stehen.
// Danach gehen einige Fenster warm an, die freien Wohnungen leuchten kurz grün und bleiben dezent markiert. Langsame Drehung, ziehbar.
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
// 02.01.2027 (Eges Wunsch, zweite Runde): Boden navy, darüber wieder ein klar sichtbarer Himmel mit derselben weichen Horizontlinie wie
// in der ersten Fassung (Nebel 110–680). Blaue Stunde: oben dunkel, zum Horizont hell, hinter dem Haus warm. Der warme Schein steht fest im
// Bild (nicht in der Welt), damit links hinter dem weißen Satz immer genug Kontrast bleibt.
const HIMMEL = { oben: new THREE.Color('#101c38'), mitte: new THREE.Color('#2b4478'), horizont: new THREE.Color('#6583b8'), warm: new THREE.Color('#f0cdb0') };
const HIMMEL_U = { uOben: { value: HIMMEL.oben }, uMitte: { value: HIMMEL.mitte }, uHorizont: { value: HIMMEL.horizont }, uWarm: { value: HIMMEL.warm },
  uBreite: { value: 1 }, uGlut: { value: new THREE.Vector3(0.75, 0.29, 0.86) }, uTief: { value: 0.085 } };      // uGlut: Mitte, Breite (Anteil der Bildbreite), Stärke
// y = Höhe über dem Horizont: der warme Schein liegt tief und wird nach oben schmaler und schwächer (wie echtes Abendlicht)
const HORIZONT_GLSL = `uniform vec3 uHorizont; uniform vec3 uWarm; uniform vec3 uGlut; uniform float uBreite; uniform float uTief;
    float glut(float y){ float q = (gl_FragCoord.x / uBreite - uGlut.x) / (uGlut.y * (1.0 - 2.2 * min(y, 0.3))); return uGlut.z * exp(-q * q) * exp(-pow(y / uTief, 1.7)); }
    vec3 horizontFarbe(){ return mix(uHorizont, uWarm, glut(0.0)); }`;
const himmel = new THREE.Mesh(new THREE.SphereGeometry(700, 32, 16), new THREE.ShaderMaterial({
  uniforms: HIMMEL_U,
  vertexShader: 'varying vec3 vDir;\nvoid main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform vec3 uOben; uniform vec3 uMitte; varying vec3 vDir;
    ${HORIZONT_GLSL}
    #include <common>
    #include <dithering_pars_fragment>
    void main(){ float y = max(normalize(vDir).y, 0.0);
      vec3 c = mix(uHorizont, uMitte, smoothstep(0.0, 0.13, y)); c = mix(c, uOben, smoothstep(0.06, 0.25, y)); c = mix(c, uWarm, glut(y));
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
// Der Boden läuft in genau die Horizontfarbe des Himmels an dieser Bildstelle aus (auch in den warmen Schein)
BODEN_MAT.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, { uHorizont: HIMMEL_U.uHorizont, uWarm: HIMMEL_U.uWarm, uGlut: HIMMEL_U.uGlut, uBreite: HIMMEL_U.uBreite, uTief: HIMMEL_U.uTief });
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + HORIZONT_GLSL)
    .replace('#include <fog_fragment>', 'gl_FragColor.rgb = mix(gl_FragColor.rgb, sRGBTransferOETF(vec4(horizontFarbe(), 1.0)).rgb, smoothstep(fogNear, fogFar, vFogDepth));'); };
const BODEN_NAH = new THREE.Color('#22376a'), BODEN_FERN = new THREE.Color('#1b2d5a');   // Navy (wird beleuchtet, daher dunkler als der Himmel)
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
  aus('rasen'); aus('feld'); aus('krone'); aus('stamm'); aus('laub'); aus('strasse'); aus('nachbarn'); aus('hecke'); aus('ferne'); aus('weg');   // keine Bäume, Hecken, Nachbarn: nur Haus, Straße, Navy-Boden
  grund.gruppe.add(bodenBauen(BODEN_NAH, BODEN_FERN)); }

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
  if (!BAUM_DATEN.length) return;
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
  const pos = [], nor = [], col = [], idx = [], c = new THREE.Color(), c2 = new THREE.Color(), feldC = BODEN_FERN.clone();
  const viereck = (P, n, f0, f1 = f0) => { const i = pos.length / 3; for (let k = 0; k < 4; k++) { pos.push(...P[k]); nor.push(...n); const f = k === 0 || k === 3 ? f0 : f1; col.push(f.r, f.g, f.b); } idx.push(i, i + 2, i + 1, i, i + 3, i + 2); };
  const flaeche = (x0, z0, x1, z1, y, farbe, aus0 = 0, aus1 = 0) => viereck([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], [0, 1, 0], c.set(farbe).lerp(feldC, aus0).clone(), c2.set(farbe).lerp(feldC, aus1).clone());
  const ausblenden = (x) => THREE.MathUtils.smoothstep(-x, 25, 115);
  for (let x = -160; x < 420; x += 20) { const a0 = ausblenden(x), a1 = ausblenden(x + 20);
    flaeche(x, -29.0, x + 20, -26.6, 0.05, '#aab3c2', a0, a1);                     // Gehweg (Hausseite)
    flaeche(x, -36.2, x + 20, -29.0, 0.03, '#6c7586', a0, a1);                     // Straße
    flaeche(x, -38.6, x + 20, -36.2, 0.05, '#aab3c2', a0, a1); }                   // Gehweg gegenüber
  for (let x = -30; x < 420; x += 9) flaeche(x, -32.7, x + 4.5, -32.5, 0.06, '#e9edf3');   // Mittellinie
  // (Nachbarhäuser entfernt, 02.01.2027)
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx);
  // eigenes Material nur wegen polygonOffset (kein Define) → derselbe Shader wie der Boden
  g.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })));
  // Bäume: Straßenbäume (größer, 6 Teilkronen) + Baumreihen in der Ferne (Luftperspektive), unregelmäßig wie die Bäume des Moduls
  const liste = [];   // keine Bäume mehr (02.01.2027); alte Listen unten bleiben zum Zurückschalten auskommentiert
  if (false) for (let x = 44; x <= 140; x += 16) liste.push([x + (zufall() - 0.5) * 2, -25.2, 2.0 + zufall() * 0.5, 6.2 + zufall() * 0.9, 0.1, 6, 11, 7]);
  if (false) for (let i = 0; i < 72; i++) { const x = -420 + zufall() * 500, z = -95 - zufall() * 210, r = 3.4 + zufall() * 2.6, d = Math.hypot(x, z); liste.push([x, z, r, r * 2.35, 0.5 * THREE.MathUtils.smoothstep(d, 60, 260), 4, 9, 6]); }
  if (false) for (let i = 0; i < 20; i++) { const x = -380 + zufall() * 230, z = -90 + zufall() * 160, r = 3.4 + zufall() * 2.4, d = Math.hypot(x, z); liste.push([x, z, r, r * 2.35, 0.5 * THREE.MathUtils.smoothstep(d, 60, 260), 4, 9, 6]); }
  BAUM_DATEN = baeumeRechnen(liste, 11);
  if (BAUM_DATEN.length) g.add(baumKronen, baumStaemme);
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

// ------------------------------------------------------------------ Bauplan: alle Linien aus der echten Hausgeometrie des Moduls (nichts erfunden)
// Grundriss = Klickquader der EG-Wohnungen + Terrassen, Drahtmodell = Geschosshöhen, Staffel, Dach, Balkonplatten und die Glasflächen der Fenster.
const tv = new THREE.Vector3();
const r3 = (x) => Math.round(x * 1000) / 1000;
haus.gruppe.updateMatrixWorld(true);
const eckenVon = (m) => { const p = m.geometry.attributes.position, L = []; for (let k = 0; k < p.count; k++) L.push(tv.fromBufferAttribute(p, k).applyMatrix4(m.matrixWorld).clone()); return L; };
const kaesten = (m) => { const P = eckenVon(m), L = []; for (let k = 0; k + 24 <= P.length; k += 24) L.push(new THREE.Box3().setFromPoints(P.slice(k, k + 24))); return L; };   // Klickquader: je 24 Ecken
const flaechenVon = (m) => { const P = eckenVon(m), n = m.geometry.attributes.normal, L = [];                                             // Sammler-Flächen: je 4 Ecken
  for (let k = 0; k + 4 <= P.length; k += 4) L.push({ b: new THREE.Box3().setFromPoints(P.slice(k, k + 4)), n: new THREE.Vector3().fromBufferAttribute(n, k) }); return L; };
const teilIn = (gr, name) => gr.children.find((m) => m.name === name || m.userData.rolle === name);
const WOHN = [...haus.wohnungen.values()];
const geschossVon = (w) => w.daten.geschoss;

// Grundriss EG: Wohnungen (hohe Klickquader) und Terrassen (flache Klickquader)
const RECHTECKE = [];
for (const w of WOHN.filter((w) => geschossVon(w) === 0)) for (const b of kaesten(teilIn(w.gruppe, 'klick'))) {
  const hoch = b.max.y - b.min.y > 2; RECHTECKE.push({ x0: b.min.x, x1: b.max.x, z0: b.min.z, z1: b.max.z, art: hoch ? 'w' : 't', id: (hoch ? 'W' : 'T') + w.nr }); }
const HUELLE = RECHTECKE.filter((r) => r.art === 'w').reduce((a, r) => ({ x0: Math.min(a.x0, r.x0), x1: Math.max(a.x1, r.x1), z0: Math.min(a.z0, r.z0), z1: Math.max(a.z1, r.z1) }), { x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 });
const HOEHEN_VOLL = [...new Set(WOHN.filter((w) => geschossVon(w) < 3).flatMap((w) => kaesten(teilIn(w.gruppe, 'klick')).filter((b) => b.max.y - b.min.y > 2).map((b) => r3(b.max.y))))].sort((a, b) => a - b);   // 3,05 · 6,05 · 9,62
// Kanten zwischen verschieden belegten Rasterzellen (Zellen ohne Wohnung innerhalb der Hülle = Treppenhauskern)
function rasterKanten(rechtecke, huelle) {
  const xs = [...new Set(rechtecke.flatMap((r) => [r3(r.x0), r3(r.x1)]))].sort((a, b) => a - b), zs = [...new Set(rechtecke.flatMap((r) => [r3(r.z0), r3(r.z1)]))].sort((a, b) => a - b);
  const KERN = { art: 'k', id: 'kern' };
  const zelle = (i, j) => { if (i < 0 || j < 0 || i >= xs.length - 1 || j >= zs.length - 1) return null; const cx = (xs[i] + xs[i + 1]) / 2, cz = (zs[j] + zs[j + 1]) / 2;
    return rechtecke.find((r) => cx > r.x0 && cx < r.x1 && cz > r.z0 && cz < r.z1) || (huelle && cx > huelle.x0 && cx < huelle.x1 && cz > huelle.z0 && cz < huelle.z1 ? KERN : null); };
  const L = [], art = (A, B) => { const a = A ? A.art : '', b = B ? B.art : '', drin = (q) => q === 'w' || q === 'k';
    return drin(a) && drin(b) ? 'innen' : drin(a) || drin(b) ? 'huelle' : 'terrasse'; };
  const neu = (A, B, p, q) => { if ((A ? A.id : '') !== (B ? B.id : '')) L.push({ a: p, b: q, art: art(A, B) }); };
  for (let i = 0; i < xs.length; i++) for (let j = 0; j < zs.length - 1; j++) neu(zelle(i - 1, j), zelle(i, j), [xs[i], zs[j]], [xs[i], zs[j + 1]]);
  for (let j = 0; j < zs.length; j++) for (let i = 0; i < xs.length - 1; i++) neu(zelle(i, j - 1), zelle(i, j), [xs[i], zs[j]], [xs[i + 1], zs[j]]);
  return L;
}
const PLAN = rasterKanten(RECHTECKE, HUELLE);
// Zeichenzeit je Punkt: wie ein Stift, der an der linken vorderen Hausecke beginnt und sich über alle Linien ausbreitet (kürzeste Wege)
const schl = (p) => p[0] + '|' + p[1];
const planZeiten = (() => {
  const nb = new Map(); for (const k of PLAN) for (const [p, q] of [[k.a, k.b], [k.b, k.a]]) { if (!nb.has(schl(p))) nb.set(schl(p), []); nb.get(schl(p)).push([schl(q), Math.hypot(p[0] - q[0], p[1] - q[1])]); }
  const start = schl([r3(HUELLE.x0), r3(HUELLE.z1)]), d = new Map([[start, 0]]), offen = new Set([start]);
  while (offen.size) { let u = null; for (const s of offen) if (u === null || d.get(s) < d.get(u)) u = s; offen.delete(u);
    for (const [q, l] of nb.get(u) || []) { const n = d.get(u) + l; if (!d.has(q) || n < d.get(q) - 1e-9) { d.set(q, n); offen.add(q); } } }
  const max = Math.max(...d.values()); return (p) => (d.get(schl(p)) ?? max) / max;
})();
// Staffelgeschoss (Lärchenwände über dem Hauptdach), Staffeldach (anthrazit), Höhen
const W13 = WOHN.find((w) => geschossVon(w) === 3), DACH = haus.geschosse[3].children.find((g) => !g.userData.nr);
const STAFFEL = new THREE.Box3().setFromPoints(eckenVon(teilIn(W13.gruppe, 'laerche')).filter((p) => p.y > 9.5));
STAFFEL.min.y = Math.min(...kaesten(teilIn(W13.gruppe, 'klick')).filter((b) => b.max.y - b.min.y > 2).map((b) => b.min.y));   // Fußboden Staffel
const DACHPLATTE = new THREE.Box3().setFromPoints(eckenVon(teilIn(DACH, 'rahmen')).filter((p) => p.y > STAFFEL.max.y - 0.001));
const HAUS_MESHES = []; haus.gruppe.traverse((o) => { if (o.isMesh && o.userData.rolle && o.material) HAUS_MESHES.push(o); });
const HOCH = HAUS_MESHES.reduce((y, m) => Math.max(y, new THREE.Box3().setFromObject(m).max.y), 0) + 0.04;   // oberste Kante (PV)
const G_UNTEN = G.map((g) => { const b = new THREE.Box3(); g.traverse((o) => { if (o.isMesh && o.userData.rolle) b.expandByObject(o); }); return b.min.y; });

// Drahtmodell: achsparallele Strecken [x0,y0,z0,x1,y1,z1, nx,ny,nz]; n = Außenrichtung der Fassade (0 = immer voll sichtbar, z. B. Dachkanten)
const DRAHT = [];
const strecke = (a, b, n = [0, 0, 0]) => DRAHT.push([a[0], a[1], a[2], b[0], b[1], b[2], n[0], n[1], n[2]]);
const kasten = (b) => {   // 12 Kanten; Kanten der Oberseite immer sichtbar (Dachrand), übrige mit der Summe der beiden Flächennormalen
  const X = [b.min.x, b.max.x], Z = [b.min.z, b.max.z], nx = (i) => (i ? 1 : -1);
  for (const [y, oben] of [[b.min.y, false], [b.max.y, true]]) { for (let i = 0; i < 2; i++) { strecke([X[i], y, Z[0]], [X[i], y, Z[1]], oben ? undefined : [nx(i), 0, 0]); strecke([X[0], y, Z[i]], [X[1], y, Z[i]], oben ? undefined : [0, 0, nx(i)]); } }
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) strecke([X[i], b.min.y, Z[j]], [X[i], b.max.y, Z[j]], [nx(i), 0, nx(j)]); };
{ const hue = PLAN.filter((k) => k.art === 'huelle'), oben = HOEHEN_VOLL[HOEHEN_VOLL.length - 1];
  const fassade = (k) => (k.a[0] === k.b[0] ? [Math.abs(k.a[0] - HUELLE.x0) < 0.01 ? -1 : 1, 0, 0] : [0, 0, Math.abs(k.a[1] - HUELLE.z0) < 0.01 ? -1 : 1]);
  for (const h of HOEHEN_VOLL) for (const k of hue) strecke([k.a[0], h, k.a[1]], [k.b[0], h, k.b[1]], h === oben ? undefined : fassade(k));   // Geschosskanten der Hülle
  const richt = new Map(); const merk = (p, r, n) => { const s = schl(p); if (!richt.has(s)) richt.set(s, { p, r: new Set(), n: [0, 0, 0] }); const e = richt.get(s); e.r.add(r); if (!e.r.has('n' + n)) { e.r.add('n' + n); e.n = e.n.map((v, i) => v + n[i]); } };
  for (const k of hue) { const r = k.a[0] === k.b[0] ? 'z' : 'x', n = fassade(k); merk(k.a, r, n); merk(k.b, r, n); }
  for (const k of PLAN.filter((k) => k.art === 'innen')) for (const p of [k.a, k.b]) if (richt.has(schl(p))) richt.get(schl(p)).r.add('innen');
  for (const { p, r, n } of richt.values()) if (r.has('innen') || (r.has('x') && r.has('z'))) strecke([p[0], 0, p[1]], [p[0], oben, p[1]], n); }   // Ecken + Wohnungsgrenzen senkrecht
kasten(STAFFEL); kasten(DACHPLATTE);
// Balkone der Obergeschosse: Plattenoberkante (weiße Platte außerhalb der Hülle) und Geländeroberkante
const draussen = (x, z, t = 0.02) => x < HUELLE.x0 - t || x > HUELLE.x1 + t || z < HUELLE.z0 - t || z > HUELLE.z1 + t;
for (const w of WOHN.filter((w) => geschossVon(w) === 1 || geschossVon(w) === 2)) {
  const platten = flaechenVon(teilIn(w.gruppe, 'weiss')).filter((f) => f.n.y > 0.9 && (draussen(f.b.min.x, f.b.min.z, 0.3) || draussen(f.b.max.x, f.b.max.z, 0.3)));
  if (!platten.length) continue;
  const yP = platten[0].b.max.y, yG = Math.max(...eckenVon(teilIn(w.gruppe, 'laerche')).map((p) => p.y));
  const umriss = rasterKanten(platten.map((f) => ({ x0: f.b.min.x, x1: f.b.max.x, z0: f.b.min.z, z1: f.b.max.z, art: 'b', id: 'b' })), null)
    .filter((k) => draussen((k.a[0] + k.b[0]) / 2, (k.a[1] + k.b[1]) / 2));
  const punkte = new Map(), aussen = (x, z) => [x < HUELLE.x0 ? -1 : x > HUELLE.x1 ? 1 : 0, 0, z < HUELLE.z0 ? -1 : z > HUELLE.z1 ? 1 : 0];
  for (const k of umriss) { const n = aussen((k.a[0] + k.b[0]) / 2, (k.a[1] + k.b[1]) / 2); for (const y of [yP, yG]) strecke([k.a[0], y, k.a[1]], [k.b[0], y, k.b[1]], n); for (const p of [k.a, k.b]) if (draussen(p[0], p[1])) punkte.set(schl(p), p); }
  for (const p of punkte.values()) strecke([p[0], yP, p[1]], [p[0], yG, p[1]], aussen(p[0], p[1]));
}
// Fenster: Glasflächen je Öffnung zusammengefasst (Flügel + Festverglasung = ein Rechteck)
haus.gruppe.traverse((m) => { if (!m.isMesh || m.userData.rolle !== 'glas') return; let lauf = null;
  const ab = () => { if (!lauf) return; const { ax, e, u0, u1, y0, y1, n } = lauf, P = (u, y) => (ax === 'x' ? [e, y, u] : [u, y, e]);
    strecke(P(u0, y0), P(u1, y0), n); strecke(P(u1, y0), P(u1, y1), n); strecke(P(u1, y1), P(u0, y1), n); strecke(P(u0, y1), P(u0, y0), n); lauf = null; };
  for (const f of flaechenVon(m)) { const ax = Math.abs(f.n.x) > 0.5 ? 'x' : 'z', b = f.b;
    const q = { ax, e: ax === 'x' ? b.min.x : b.min.z, u0: ax === 'x' ? b.min.z : b.min.x, u1: ax === 'x' ? b.max.z : b.max.x, y0: b.min.y, y1: b.max.y, n: [Math.round(f.n.x), 0, Math.round(f.n.z)] };
    if (lauf && lauf.ax === ax && Math.abs(lauf.e - q.e) < 0.02 && Math.abs(lauf.y0 - q.y0) < 0.3 && Math.abs(lauf.y1 - q.y1) < 0.3 && q.u0 < lauf.u1 + 0.35 && q.u1 > lauf.u0 - 0.35) {
      lauf.u0 = Math.min(lauf.u0, q.u0); lauf.u1 = Math.max(lauf.u1, q.u1); lauf.y0 = Math.min(lauf.y0, q.y0); lauf.y1 = Math.max(lauf.y1, q.y1); } else { ab(); lauf = q; } }
  ab(); });
// doppelte und überlappende Strecken zusammenlegen (sonst flimmern deckungsgleiche Linien)
function bereinigt(liste) {
  const gruppen = new Map(), rest = [];
  for (const s of liste) { const d = [Math.abs(s[3] - s[0]), Math.abs(s[4] - s[1]), Math.abs(s[5] - s[2])], lang = d.filter((x) => x > 1e-3).length;
    if (lang === 0) continue; if (lang > 1) { rest.push(s); continue; }
    const ax = d.findIndex((x) => x > 1e-3), key = ax + '|' + [0, 1, 2].filter((i) => i !== ax).map((i) => r3(s[i])).join('|');
    if (!gruppen.has(key)) gruppen.set(key, { ax, p: s.slice(0, 3), iv: [] }); gruppen.get(key).iv.push([Math.min(s[ax], s[ax + 3]), Math.max(s[ax], s[ax + 3]), s.slice(6, 9)]); }
  for (const { ax, p, iv } of gruppen.values()) { iv.sort((a, b) => a[0] - b[0]); let [a, b, n] = iv[0]; n = n.slice();
    const raus = () => { const A = p.slice(), B = p.slice(); A[ax] = a; B[ax] = b; rest.push([...A, ...B, ...n]); };
    // deckungsgleiche Strecken: eine „immer sichtbare“ (n = 0) gewinnt, sonst Normalen addieren
    const misch = (m) => { if (!n.some((x) => x) || !m.some((x) => x)) n = [0, 0, 0]; else n = n.map((x, i) => x + m[i]); };
    for (const [c, e, m] of iv.slice(1)) { if (c <= b + 1e-3) { b = Math.max(b, e); misch(m); } else { raus(); a = c; b = e; n = m.slice(); } } raus(); }
  return rest;
}

// ------------------------------------------------------------------ Linien-Shader (EIN Programm für Plan, Drahtmodell und Schnittfläche)
// uZeit/aZeit: Stift zeichnet die Linie; uFront: Drahtkanten wachsen bis zu dieser Höhe; uSchnitt: darunter steht schon das echte Haus.
const LINIE_VS = `attribute float aZeit; attribute vec3 aNormal; uniform float uHoehe; varying float vT; varying float vY; varying vec3 vN; varying vec3 vW;
void main(){ vec4 w = modelMatrix * vec4(position.x, position.y + uHoehe, position.z, 1.0); vY = w.y; vT = aZeit; vN = aNormal; vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const LINIE_FS = `uniform vec3 uFarbe; uniform float uAlpha; uniform float uZeit; uniform float uFront; uniform float uWeich; uniform float uSchnitt; uniform float uGrund; uniform float uSpitze; uniform float uGlanz; uniform float uHinten;
varying float vT; varying float vY; varying vec3 vN; varying vec3 vW;
#include <common>
void main(){
  if (vY < uSchnitt) discard;
  float fertig = step(vT, uZeit), vorn = clamp((uFront - vY) / uWeich, 0.0, 1.0);
  float a = uAlpha * max(fertig, uGrund) * vorn;
  if (dot(vN, vN) > 0.01) a *= mix(uHinten, 1.0, smoothstep(-0.2, 0.15, dot(normalize(vN), normalize(cameraPosition - vW))));   // Rückseite zart
  if (a < 0.003) discard;
  float hell = fertig * uSpitze * (1.0 - smoothstep(0.0, 0.09, uZeit - vT)) + uGlanz * (1.0 - smoothstep(0.0, 1.8, uFront - vY));
  gl_FragColor = vec4(uFarbe * (1.0 + hell), a);
  #include <colorspace_fragment>
}`;
const LINIEN_MATS = [];
function linienMat(farbe, o = {}) {
  const m = new THREE.ShaderMaterial({ vertexShader: LINIE_VS, fragmentShader: LINIE_FS, transparent: true, depthWrite: !!o.deckend, toneMapped: false, fog: false, side: THREE.DoubleSide,
    uniforms: { uFarbe: { value: new THREE.Color(farbe) }, uAlpha: { value: o.alpha ?? 1 }, uZeit: { value: 0 }, uFront: { value: 1e4 }, uWeich: { value: o.weich ?? 1 }, uSchnitt: { value: -1e4 },
      uGrund: { value: o.grund ?? 0 }, uSpitze: { value: o.spitze ?? 0 }, uGlanz: { value: o.glanz ?? 0 }, uHinten: { value: o.hinten ?? 1 }, uHoehe: { value: 0 } } });
  m.userData.alpha = o.alpha ?? 1; LINIEN_MATS.push(m); return m;
}
function linienGeo(segs, zeit) {   // zeit(p) → Zeichenzeit je Endpunkt (optional)
  const pos = [], t = [], n = []; for (const s of segs) { pos.push(...s.slice(0, 6)); t.push(zeit ? zeit([s[0], s[2]]) : 0, zeit ? zeit([s[3], s[5]]) : 0); const q = s.length > 6 ? s.slice(6, 9) : [0, 0, 0]; n.push(...q, ...q); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aZeit', new THREE.Float32BufferAttribute(t, 1)); g.setAttribute('aNormal', new THREE.Float32BufferAttribute(n, 3)); return g;
}
function flaechenGeo(rects) {   // [[x0,x1,z0,z1]] auf y = 0
  const pos = [], idx = []; for (const [x0, x1, z0, z1] of rects) { const i = pos.length / 3; pos.push(x0, 0, z0, x1, 0, z0, x1, 0, z1, x0, 0, z1); idx.push(i, i + 2, i + 1, i, i + 3, i + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aZeit', new THREE.Float32BufferAttribute(new Array(pos.length / 3).fill(0), 1));
  g.setAttribute('aNormal', new THREE.Float32BufferAttribute(new Array(pos.length).fill(0), 3)); g.setIndex(idx); return g;
}
const umrissVon = (b) => [[b.min.x, 0, b.min.z, b.max.x, 0, b.min.z], [b.max.x, 0, b.min.z, b.max.x, 0, b.max.z], [b.max.x, 0, b.max.z, b.min.x, 0, b.max.z], [b.min.x, 0, b.max.z, b.min.x, 0, b.min.z]];

// ------------------------------------------------------------------ Ablauf (Sekunden ab Start), ca. 4 s bis zum fertigen Haus
// plan: Stift zeichnet den Grundriss · blatt: Grundriss wird zur Planfläche · front: Drahtkanten steigen Geschoss für Geschoss ·
// schnitt: Schnittebene fährt hoch, darunter steht das echte Haus · fenster: einige Fenster gehen warm an · glanz: freie Wohnungen grün, Punkte
const ABLAUF = { plan: [0.0, 1.0], blatt: [0.45, 1.0], front: [0.55, 2.45], schnitt: [1.0, 3.5], fenster: [3.0, 4.1], glanz: [3.6, 4.2, 6.1], schwenk: 0, fertig: 6.3 };
const FENSTER_ABEND = 0.46;   // Stärke „Fenster an“ am Ende (uAbend des Moduls, nur die Glas-Uniform; 0 = wie vorher)
const KAPPE = '#27437f', LINIE_HELL = '#f1f6ff', LINIE_INNEN = '#9fbbe9', LINIE_DRAHT = '#b9cff5';
const planZeit = (p) => ABLAUF.plan[0] + planZeiten(p) * (ABLAUF.plan[1] - ABLAUF.plan[0]);
const planSeg = (art) => PLAN.filter((k) => k.art === art).map((k) => [k.a[0], 0, k.a[1], k.b[0], 0, k.b[1]]);
const BAU = new THREE.Group(); BAU.name = 'bauplan';
const bauTeil = (obj, ro) => { obj.renderOrder = ro; obj.frustumCulled = false; BAU.add(obj); return obj; };
const L_TER = bauTeil(new THREE.LineSegments(linienGeo(planSeg('terrasse'), planZeit), linienMat(LINIE_INNEN, { alpha: 0.8, grund: 0.24, spitze: 1.3 })), 4);
const L_INN = bauTeil(new THREE.LineSegments(linienGeo(planSeg('innen'), planZeit), linienMat(LINIE_INNEN, { alpha: 0.75, grund: 0.24, spitze: 1.3 })), 4);
const L_HUE = bauTeil(new THREE.LineSegments(linienGeo(planSeg('huelle'), planZeit), linienMat(LINIE_HELL, { alpha: 1, grund: 0.3, spitze: 1.0 })), 5);
const L_DRAHT = bauTeil(new THREE.LineSegments(linienGeo(bereinigt(DRAHT)), linienMat(LINIE_DRAHT, { alpha: 0.55, weich: 1.5, glanz: 1.1, hinten: 0.16 })), 4);
// Schnittfläche (deckend, verdeckt das offene Innere) in drei Umrissen: Vollgeschosse (Ring + Staffelfeld), Staffelgeschoss, Staffeldach
const S = STAFFEL, H = HUELLE;
const RING = [[H.x0, H.x1, S.max.z, H.z1], [H.x0, S.min.x, H.z0, S.max.z], [S.max.x, H.x1, H.z0, S.max.z]]; if (S.min.z > H.z0 + 1e-3) RING.push([S.min.x, S.max.x, H.z0, S.min.z]);
const K_RING = bauTeil(new THREE.Mesh(flaechenGeo(RING), linienMat(KAPPE, { deckend: true })), 3);
const K_STAFFEL = bauTeil(new THREE.Mesh(flaechenGeo([[S.min.x, S.max.x, S.min.z, S.max.z]]), linienMat(KAPPE, { deckend: true })), 3);
const K_DACH = bauTeil(new THREE.Mesh(flaechenGeo([[DACHPLATTE.min.x, DACHPLATTE.max.x, DACHPLATTE.min.z, DACHPLATTE.max.z]]), linienMat(KAPPE, { deckend: true })), 3);
const L_STAFFEL = bauTeil(new THREE.LineSegments(linienGeo(umrissVon(STAFFEL)), linienMat(LINIE_HELL)), 5);
const L_DACH = bauTeil(new THREE.LineSegments(linienGeo(umrissVon(DACHPLATTE)), linienMat(LINIE_HELL)), 5);
scene.add(BAU); window.__zeiten.bauplan = Math.round(performance.now());

// Schnittebene: Kopien der Hausmaterialien mit einem Verwerfen oberhalb uSchnittY (nur zur Laufzeit; die geteilten Modul-Materialien bleiben unberührt).
// Bewusst per Shader statt clippingPlanes: renderer.compile() kennt den Clipping-Zustand nicht und würde beim ersten Schnittbild nachübersetzen (Ruckler).
const SCHNITT_U = { value: 1e4 };
let ABEND_U = null;                                      // Glas-Uniform uAbend des Moduls (Fensterlicht)
let klone = null, klonAn = false;
function kloneHolen() {
  if (klone) return klone; klone = new Map();
  for (const m of HAUS_MESHES) { const o = m.material; if (klone.has(o)) continue;
    const k = o.clone(), ob = o.onBeforeCompile, eigenerSchluessel = Object.prototype.hasOwnProperty.call(o, 'customProgramCacheKey');
    k.onBeforeCompile = (sh, r) => { ob.call(o, sh, r); if (sh.uniforms.uAbend) ABEND_U = sh.uniforms.uAbend;
      sh.uniforms.uSchnittY = SCHNITT_U;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vSchnittY;').replace('#include <project_vertex>', '#include <project_vertex>\nvSchnittY = (modelMatrix * vec4(transformed, 1.0)).y;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uSchnittY;\nvarying float vSchnittY;').replace('#include <clipping_planes_fragment>', 'if (vSchnittY > uSchnittY) discard;\n#include <clipping_planes_fragment>'); };
    k.customProgramCacheKey = eigenerSchluessel ? () => o.customProgramCacheKey() + '|schnitt' : () => 'fk-schnitt|' + ob.toString();
    klone.set(o, k); }
  return klone;
}
function bauMaterial(an) {
  if (an === klonAn) return; klonAn = an; const K = an ? kloneHolen() : null;
  for (const m of HAUS_MESHES) { if (an) { m.userData.original ||= m.material; m.material = K.get(m.userData.original); } else if (m.userData.original) m.material = m.userData.original; }
}
const abendUniform = () => ABEND_U || (ABEND_U = renderer.properties.get((HAUS_MESHES.find((m) => m.userData.rolle === 'glas').userData.original || HAUS_MESHES.find((m) => m.userData.rolle === 'glas').material)).uniforms?.uAbend || null);
function aufraeumen() {   // nach dem Aufbau: Kopien und Linien freigeben → danach dieselben Programme wie vorher
  bauMaterial(false); if (klone) { for (const k of klone.values()) k.dispose(); klone = null; }
  BAU.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); BAU.visible = false;
}

const glatt = (a, b, t) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return x * x * x * (x * (x * 6 - 15) + 10); };   // weich an beiden Enden
const raus = (a, b, t) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return 1 - Math.pow(1 - x, 3); };                 // weich auslaufend
// Schnitt: ruhig anlaufen, gleichmäßig durch die Geschosse, weich oben ankommen (Anfang knapp unter dem Boden)
function schnittBei(t) { const [a, b] = ABLAUF.schnitt, x = Math.min(1, Math.max(0, (t - a) / (b - a))); const e = 0.5 * x + 0.5 * (0.5 - 0.5 * Math.cos(Math.PI * x)); return -0.25 + e * (HOCH + 0.25); }
function frontBei(t) { const [a, b] = ABLAUF.front, x = Math.min(1, Math.max(0, (t - a) / (b - a))); return -0.6 + (0.55 * x + 0.45 * (1 - Math.pow(1 - x, 2))) * (HOCH + 2.2); }
const setze = (m, werte) => { for (const k in werte) m.material.uniforms[k].value = werte[k]; };
function zustand(t, ohneUi = false) {
  const c = schnittBei(t), bauen = t < ABLAUF.schnitt[1];
  bauMaterial(bauen); SCHNITT_U.value = c; BAU.visible = bauen;
  for (let i = 0; i < 4; i++) G[i].visible = !bauen || c > G_UNTEN[i];
  if (kontakt) kontakt.material.opacity = bauen ? glatt(0, 1.3, c) : 1;
  if (bauen) {
    const cc = Math.max(0, c), blatt = glatt(...ABLAUF.blatt, t), yS0 = STAFFEL.min.y, yS1 = STAFFEL.max.y, yD1 = DACHPLATTE.max.y;
    const ring = 1 - glatt(yS0 - 0.12, yS0, cc), ende = 1 - glatt(yD1, yD1 + 0.1, cc), imDach = cc >= yS1 ? 1 : 0;
    for (const m of LINIEN_MATS) m.uniforms.uZeit.value = t;
    setze(L_TER, { uHoehe: 0.02, uSchnitt: c, uAlpha: L_TER.material.userData.alpha });   // Terrassen bleiben am Boden, bis das echte Haus beginnt
    setze(L_DRAHT, { uSchnitt: c, uFront: frontBei(t), uAlpha: L_DRAHT.material.userData.alpha });
    setze(L_INN, { uHoehe: cc + 0.02, uAlpha: L_INN.material.userData.alpha * ring * ende });   // der Grundriss hebt sich mit der Schnittebene
    setze(L_HUE, { uHoehe: cc + 0.024, uAlpha: ring * ende });
    setze(L_STAFFEL, { uHoehe: cc + 0.024, uAlpha: (1 - ring) * (1 - imDach) * ende });
    setze(L_DACH, { uHoehe: cc + 0.024, uAlpha: imDach * ende });
    setze(K_RING, { uHoehe: cc + 0.006, uAlpha: blatt * ring * ende }); setze(K_STAFFEL, { uHoehe: cc + 0.006, uAlpha: blatt * (1 - imDach) * ende }); setze(K_DACH, { uHoehe: cc + 0.006, uAlpha: imDach * ende });
    for (const o of [L_STAFFEL, L_DACH, K_RING, K_STAFFEL, K_DACH]) o.visible = o.material.uniforms.uAlpha.value > 0.003;
  }
  const au = abendUniform(); if (au) au.value = FENSTER_ABEND * glatt(...ABLAUF.fenster, t);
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
  HIMMEL_U.uBreite.value = renderer.domElement.width; if (R.L === LAYOUT.hoch) HIMMEL_U.uGlut.value.set(0.52, 0.56, 0.84); else HIMMEL_U.uGlut.value.set(0.75, 0.29, 0.86); HIMMEL_U.uTief.value = R.L === LAYOUT.hoch ? 0.066 : 0.085;   // warmer Schein hinter dem Haus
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
let aufgeraeumt = false, bereit = false, laeuft = false, imBild = true, sichtbar = document.visibilityState !== 'hidden', letzte = 0, bilder = 0, tFps = 0;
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
  if (zeit > 0 && zeit < ABLAUF.fertig) window.__zeiten.laengstesBildAufbau = Math.max(window.__zeiten.laengstesBildAufbau || 0, Math.round(roh));
  if (!SOFORT && zeit < ABLAUF.fertig + 1) { zeit += dt; zustand(zeit); if (!window.__zeiten.ersteBewegung) window.__zeiten.ersteBewegung = Math.round(now); if (zeit >= ABLAUF.fertig) window.__fertig = true;
    if (!aufgeraeumt && zeit > ABLAUF.schnitt[1] + 0.3) { aufgeraeumt = true; aufraeumen(); } }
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
// 1) Shader sofort übersetzen lassen, während Texturen noch laden: Endzustand (Originalmaterialien) UND Bauzustand (Schnitt-Kopien + Linien).
// 2) Texturen da → beide Zustände einmal in ein 8×8-Feld zeichnen: lädt Texturen hoch und legt die GPU-Pipelines an, kostet fast keine Pixel.
// 3) Startzustand zeichnen, einblenden, Aufbau läuft im selben Bild los. (Reduzierte Bewegung / ?ende: nur der Endzustand, wie bisher.)
function vorbereitung(bau) {
  if (bau) { zustand(ABLAUF.schnitt[0] + 0.3, true); SCHNITT_U.value = 1e4; for (const g of G) g.visible = true;
    BAU.traverse((o) => { o.visible = true; if (o.material) o.material.uniforms.uAlpha.value = 1; }); }
  else { zustand(99, true); for (const w of FREI) { w.overlay.visible = w.umriss.visible = true; } }
  setzeKamera(R.L.phi); camera.updateMatrixWorld();
}
const uebersetze = () => (renderer.compileAsync ? renderer.compileAsync(scene, camera) : Promise.resolve(renderer.compile(scene, camera))).catch(() => {});
vorbereitung(false); const shaderEnde = uebersetze();
let shaderBau = Promise.resolve(); if (!SOFORT) { vorbereitung(true); shaderBau = uebersetze(); }
window.__zeiten.uebersetztAb = Math.round(performance.now());
const shaderFertig = Promise.all([shaderEnde, shaderBau]).then(() => { window.__zeiten.shader = Math.round(performance.now()); });
zustand(SOFORT ? 99 : 0, true);
Promise.all([haus.bereit, grund.bereit, shaderFertig]).then(() => {
  window.__zeiten.texturen = Math.round(performance.now());
  renderer.setViewport(0, 0, 8, 8);
  vorbereitung(false); renderer.render(scene, camera);
  if (!SOFORT) { vorbereitung(true); renderer.render(scene, camera); }
  renderer.setViewport(0, 0, R.w, R.h);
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

window.__v13 = { get zeit() { return zeit; }, get laeuft() { return laeuft; }, haus, renderer, camera, scene, zustand, rahmen, R, LAYOUT, ABLAUF, BAU, bauMaterial, setzeZeit: (t) => { zeit = t; zustand(t); zeichne(); } };
