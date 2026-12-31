// Version 16 – „Abend“: Das Musterhaus FELDKANTE im Tageslicht. Ein großer Regler (beim Laden läuft er von selbst)
// dreht die Zeit auf Abend: Der Himmel wird blau-orange, die freien Wohnungen leuchten warm, verkaufte bleiben dunkel.
// Antippen bzw. Zeigen auf eine Wohnung zeigt ihre Karte. Haus aus ../gemeinsam3d/feldkante3d.js (Musterprojekt, frei erfunden).
import * as THREE from 'three';
import { erstelleHaus, erstelleGrundstueck, richteRendererEin } from '../gemeinsam3d/feldkante3d.js';

window.__zeiten = { skript: Math.round(performance.now()) };
const Q = new URLSearchParams(location.search);
const FOTO = Q.get('foto');                       // Test: 'tag' | 'abend' → Standbild aus der Szene erzeugen
const RUHIG = matchMedia('(prefers-reduced-motion: reduce)').matches || Q.has('ruhig');
const ENDE = RUHIG || FOTO === 'abend' || Q.has('ende');
const AUTO = !ENDE && !FOTO;
const buehne = document.getElementById('buehne');
const block = buehne.closest('[data-block="start"]');
const regler = document.getElementById('tageszeit');
const zaehler = document.getElementById('zaehler');
const karte = document.getElementById('karte');

function ohne3d() { document.documentElement.classList.add('ohne3d'); window.__fertig = true; }
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!FOTO });
  if (!renderer.getContext()) throw new Error('kein WebGL');
} catch (e) { ohne3d(); throw e; }
renderer.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); ohne3d(); });
richteRendererEin(renderer);
renderer.debug.checkShaderErrors = Q.has('debug');   // keine synchronen Shader-Rückfragen beim ersten Bild (schneller); ?debug = an
const leinwand = renderer.domElement;
leinwand.setAttribute('aria-hidden', 'true');
buehne.appendChild(leinwand);

// ------------------------------------------------------------------ Szene + Himmel (ohne Tone-Mapping, damit Nebel und Horizont genau passen)
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 1600);
const U = { uOben: { value: new THREE.Color() }, uMitte: { value: new THREE.Color() }, uHorizont: { value: new THREE.Color() }, uGlut: { value: new THREE.Color() },
  uGlutDir: { value: new THREE.Vector3(-0.9, 0, -0.42).normalize() }, uGlutStaerke: { value: 0 } };
const himmel = new THREE.Mesh(new THREE.SphereGeometry(700, 48, 24), new THREE.ShaderMaterial({
  uniforms: U,
  vertexShader: 'varying vec3 vDir;\nvoid main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform vec3 uOben; uniform vec3 uMitte; uniform vec3 uHorizont; uniform vec3 uGlut; uniform vec3 uGlutDir; uniform float uGlutStaerke; varying vec3 vDir;
    #include <common>
    #include <dithering_pars_fragment>
    void main(){ vec3 d = normalize(vDir); float y = max(d.y, 0.0);
      vec3 c = mix(uHorizont, uMitte, smoothstep(0.0, 0.13, y)); c = mix(c, uOben, smoothstep(0.09, 0.42, y));
      vec3 h = normalize(vec3(d.x, 0.0, d.z) + 1e-5);
      float g = pow(max(dot(h, uGlutDir), 0.0), 2.6) * (1.0 - smoothstep(0.0, 0.42, y));
      c = mix(c, uGlut, clamp(g * uGlutStaerke, 0.0, 1.0));
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
      #include <dithering_fragment>
    }`,
  side: THREE.BackSide, depthWrite: false, fog: false, dithering: true, toneMapped: false,
}));
himmel.renderOrder = -10; himmel.frustumCulled = false; scene.add(himmel);
scene.fog = new THREE.Fog(new THREE.Color(), 70, 430);

// ------------------------------------------------------------------ Haus + Grundstück (ruhiger Boden, Bäume am Horizont)
const haus = erstelleHaus({ stil: 'echt' });
// Umgebung des Moduls (Straße, Nachbarn, Baumkante) aus: diese Seite hat eine eigene, auf Kamera und Text abgestimmte Umgebung.
// Die verbesserten Hecken des Moduls bleiben.
const grund = erstelleGrundstueck({ stil: 'echt', umgebung: false }); window.__zeiten.hausGebaut = Math.round(performance.now());
scene.add(grund.gruppe, haus.gruppe);
const teil = (r) => grund.gruppe.children.find((m) => m.userData.rolle === r);
function bodenBauen(nah, fern) {
  const RAD = [0, 6, 12, 18, 24, 30, 38, 48, 62, 85, 130, 220, 420, 900], N = 96, pos = [], col = [], idx = [];
  const c = new THREE.Color();
  for (let r = 0; r < RAD.length; r++) {
    c.copy(nah).lerp(fern, THREE.MathUtils.smoothstep(RAD[r], 16, 60));
    for (let k = 0; k < N; k++) { const a = k / N * Math.PI * 2; pos.push(Math.cos(a) * RAD[r] * 1.35, -0.02, Math.sin(a) * RAD[r]); col.push(c.r, c.g, c.b); }
  }
  for (let r = 0; r < RAD.length - 1; r++) for (let k = 0; k < N; k++) { const a = r * N + k, b = r * N + (k + 1) % N, c2 = (r + 1) * N + k, d = (r + 1) * N + (k + 1) % N; idx.push(a, b, c2, b, d, c2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })); m.name = 'boden'; return m;   // gleicher Shader wie die Dachpflanzen
}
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
function baumreihe() {
  // Baumreihen weit hinten, unregelmäßig wie die Bäume des Moduls (Blatttextur + Rinde des Moduls), am Abend Silhouetten; hinter dem Haus frei
  let s = 11; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const liste = [];
  for (let i = 0; i < 110; i++) { const x = -420 + rnd() * 840, z = -150 - rnd() * 200; const r = 4 + rnd() * 3.5; if (Math.abs(x - (0.6 + 0.172 * (1 - z))) < 0.27 * (75 - z)) continue;
    liste.push([x, z, r, r * (2.2 + rnd() * 0.4), 0.35 * THREE.MathUtils.smoothstep(Math.hypot(x, z), 120, 320), 4, 9, 6]); }
  for (let i = 0; i < 22; i++) { const sx = rnd() < 0.5 ? -1 : 1, x = sx * (190 + rnd() * 230), z = -130 + rnd() * 80; const r = 4 + rnd() * 3; liste.push([x, z, r, r * 2.35, 0.35, 4, 9, 6]); }
  const daten = baeumeRechnen(liste, 23);
  const g = new THREE.Group(); g.name = 'baeume';
  const kroneMat = (teil('krone') || teil('hecke')).material, stammMat = (teil('stamm') || teil('hecke')).material;   // Materialien des Moduls → kein neuer Shader
  g.add(new THREE.Mesh(zusammen(daten.map((d) => d.K)), kroneMat), new THREE.Mesh(zusammen(daten.map((d) => d.S)), stammMat));
  return g;
}
{ const aus = (r) => { const m = teil(r); if (m) m.visible = false; };      // robust, falls das Modul Teile umbenennt
  aus('rasen'); aus('feld'); aus('krone'); aus('stamm'); aus('laub'); aus('strasse'); aus('nachbarn');   // Bäume des Moduls stünden hier hinter dem Satz bzw. vor dem Haus
  grund.gruppe.add(bodenBauen(new THREE.Color('#8ea86f'), new THREE.Color('#c0c7a3')), baumreihe());
  const h = teil('hecke'); if (h && !h.material.map && h.material.color.r < 0.06) h.material.color.set('#4f7a3c'); }   // nur die alten, sehr dunklen Hecken aufhellen

// ------------------------------------------------------------------ Fenster je Wohnung: freie leuchten am Abend warm, verkaufte/reservierte bleiben dunkel
const WOHN = [...haus.wohnungen.values()];
const FREI = WOHN.filter((w) => w.status === 'frei');
zaehler.querySelector('span').textContent = `${FREI.length} von ${WOHN.length} frei`;
const GLAS = [], GLAS_TH = [];
for (const w of WOHN) {
  const mesh = w.gruppe.children.find((c) => c.userData.rolle === 'glas'); if (!mesh) continue;
  const u = { uLicht: { value: 0 }, uAus: { value: 0.2 }, uAn: { value: 2.3 } };
  const mat = mesh.material.clone();
  if (w.status === 'frei') mat.emissive.set('#ffcf97');
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aSchwelle;\nvarying float vSchwelle;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSchwelle = aSchwelle;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uLicht;\nuniform float uAus;\nuniform float uAn;\nvarying float vSchwelle;')
      .replace('#include <emissivemap_fragment>', `#ifdef USE_EMISSIVEMAP
        vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
        float st = clamp( vSchwelle, 0.0, 1.0 ) * 0.45;
        totalEmissiveRadiance *= emissiveColor.rgb * mix( uAus, uAn, smoothstep( st, st + 0.4, uLicht ) );
      #endif`);
  };
  mat.customProgramCacheKey = () => 'v16-glas';
  mesh.material = mat; GLAS.push({ w, u, mat });
}
{ // übriges Glas (Treppenhaus) auf denselben Shader wie die Wohnungsfenster; geht am Abend gestaffelt an
  const schon = new Set(GLAS.map((g) => g.mat)); const u = { uLicht: { value: 0 }, uAus: { value: 0.2 }, uAn: { value: 1.6 } }; let mat = null;
  haus.gruppe.traverse((o) => { if (o.userData?.rolle !== 'glas' || schon.has(o.material)) return;
    if (!mat) { mat = o.material.clone(); mat.onBeforeCompile = GLAS[0].mat.onBeforeCompile; mat.customProgramCacheKey = () => 'v16-glas'; GLAS_TH.push({ u, mat });
      const alt = mat.onBeforeCompile; mat.onBeforeCompile = (sh) => { alt(sh); Object.assign(sh.uniforms, u); }; }
    o.material = mat; }); }
// Weniger Shader-Varianten: Glasgeländer in einem Durchgang, Dachpflanzen weich (= Boden-Shader), Raffstore ohne Spiegelung (= Platten-Shader)
haus.gruppe.traverse((o) => { const m = o.material; if (!m || !o.userData) return;
  if (o.userData.rolle === 'glasgel' && !m.forceSinglePass) { m.forceSinglePass = true; m.needsUpdate = true; }
  if (o.userData.rolle === 'pflanze' && m.flatShading) { m.flatShading = false; m.needsUpdate = true; }
  if (o.userData.rolle === 'raff' && m.envMap) { m.envMap = null; m.needsUpdate = true; } });
const WARM = new THREE.Color('#ffb562');
for (const w of FREI) { w.overlay.material.color.copy(WARM); }

// ------------------------------------------------------------------ Tag → goldene Stunde → Abend (Stützstellen)
const K = [
  { t: 0, oben: '#7da7d6', mitte: '#b9d1e9', hor: '#e6edf0', glut: '#fff1d6', gs: 0, nebel: '#e6edf0', az: 205, h: 40, si: 2.7, sc: '#fff1dc', hi: 1.15, hs: '#dde7f3', hb: '#8b7d62', bel: 1.06 },
  { t: 0.45, oben: '#5b82c0', mitte: '#a7b8d8', hor: '#f2cfa6', glut: '#ffbe7a', gs: 0.55, nebel: '#d9cbb7', az: 238, h: 13, si: 2.3, sc: '#ffcf98', hi: 0.95, hs: '#c0cbe2', hb: '#6d5a49', bel: 1.06 },
  { t: 1, oben: '#121b3d', mitte: '#2f3c6c', hor: '#b57d84', glut: '#ff9c55', gs: 1, nebel: '#2c2f47', az: 258, h: 3, si: 0.45, sc: '#ff9a5a', hi: 0.78, hs: '#6a84c6', hb: '#26232f', bel: 1.12 },
].map((k) => { const o = { ...k }; for (const key of ['oben', 'mitte', 'hor', 'glut', 'nebel', 'sc', 'hs', 'hb']) o[key] = new THREE.Color(k[key]); return o; });
const tmp = new THREE.Color();
const ls = (a, b, x) => THREE.MathUtils.smoothstep(x, a, b);
function zwischen(t, feld, ziel) {
  const i = t <= K[1].t ? 0 : 1; const a = K[i], b = K[i + 1]; const f = THREE.MathUtils.smoothstep(t, a.t, b.t);
  if (ziel) return ziel.copy(a[feld]).lerp(b[feld], f);
  return a[feld] + (b[feld] - a[feld]) * f;
}
let T = -1;
function setzeZeit(t, ohneUi = false) {
  t = THREE.MathUtils.clamp(t, 0, 1); if (Math.abs(t - T) < 1e-4) return; T = t;
  haus.setzeAbend(t);
  U.uOben.value.copy(zwischen(t, 'oben', tmp)); U.uMitte.value.copy(zwischen(t, 'mitte', tmp)); U.uHorizont.value.copy(zwischen(t, 'hor', tmp));
  U.uGlut.value.copy(zwischen(t, 'glut', tmp)); U.uGlutStaerke.value = zwischen(t, 'gs');
  scene.fog.color.copy(zwischen(t, 'nebel', tmp));
  haus.setzeSonne(zwischen(t, 'az'), zwischen(t, 'h')); haus.sonne.intensity = zwischen(t, 'si'); haus.sonne.color.copy(zwischen(t, 'sc', tmp));
  haus.hemi.intensity = zwischen(t, 'hi'); haus.hemi.color.copy(zwischen(t, 'hs', tmp)); haus.hemi.groundColor.copy(zwischen(t, 'hb', tmp));
  renderer.toneMappingExposure = zwischen(t, 'bel');
  const nacht = ls(0.2, 1, t), licht = ls(0.42, 0.95, t);
  for (const g of GLAS) { g.u.uAus.value = THREE.MathUtils.lerp(0.2, 0.025, nacht); g.u.uLicht.value = g.w.status === 'frei' ? licht : 0; g.mat.envMapIntensity = THREE.MathUtils.lerp(1, 0.3, nacht); }
  for (const g of GLAS_TH) { g.u.uAus.value = THREE.MathUtils.lerp(0.2, 0.03, nacht); g.u.uLicht.value = ls(0.35, 0.8, t); g.mat.envMapIntensity = THREE.MathUtils.lerp(1, 0.3, nacht); }
  const glanz = 0.12 * ls(0.55, 1, t);
  for (const w of FREI) { w.overlay.visible = glanz > 0.003; w.overlay.material.opacity = glanz; }
  if (ohneUi) return;
  block.classList.toggle('nacht', t > 0.6);          // Schrift wechselt hell/dunkel (weich per CSS), nie ein graues Dazwischen
  zaehler.classList.toggle('an', t > 0.62);
  if (!zieheRegler) regler.value = Math.round(t * 1000);
}

// ------------------------------------------------------------------ Kamera: waagrecht (senkrechte Kanten bleiben gerade), Ausschnitt per Objektiv-Verschiebung
const ECKEN = []; { const a = [-16.8, 0, -7.0], b = [16.8, 12.9, 9.4]; for (let i = 0; i < 8; i++) ECKEN.push(new THREE.Vector3(i & 1 ? b[0] : a[0], i & 2 ? b[1] : a[1], i & 4 ? b[2] : a[2])); }
const LAYOUT = {
  quer: { fov: 30, phi: -0.17, hoehe: 5.2, ziel: new THREE.Vector3(0.6, 0, 1.0), breite: 0.62, hoch: 0.46, mx: 0, my: -0.16 },
  hoch: { fov: 44, phi: -0.72, hoehe: 6.0, ziel: new THREE.Vector3(1.0, 0, 1.0), breite: 1.0, hoch: 0.5, mx: 0.0, my: -0.12 },
};
const R = { w: 1, h: 1, L: LAYOUT.quer, d: 60 };
const v = new THREE.Vector3();
function projiziere() { let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const p of ECKEN) { v.copy(p).project(camera); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); } return { x0, x1, y0, y1 }; }
function setzeKamera(phi) {
  const L = R.L; camera.position.set(L.ziel.x + Math.sin(phi) * R.d, L.hoehe, L.ziel.z + Math.cos(phi) * R.d);
  camera.lookAt(L.ziel.x, L.hoehe, L.ziel.z);
}
// Freies Band für das Haus aus der Seite messen: unter Satz/Knopf, über Zähler + Regler (so überlappt nie Text das Haus)
function freiesBand() {
  const r = block.getBoundingClientRect(); const hoch = R.L === LAYOUT.hoch;
  const oben = (hoch ? block.querySelector('h1') : block.querySelector('.text .knopf')).getBoundingClientRect().bottom - r.top + (hoch ? 18 : 26);
  const unten = zaehler.getBoundingClientRect().top - r.top - (hoch ? 10 : 14);
  return unten - oben > 120 ? { oben, unten } : null;
}
function rahmen() {
  const a = R.w / R.h; R.L = a < 0.9 ? LAYOUT.hoch : LAYOUT.quer; const L = R.L;
  let hochAnteil = L.hoch, my = L.my; const band = freiesBand();
  if (band) { hochAnteil = Math.min(L.hoch, (band.unten - band.oben) / R.h); my = 1 - (band.oben + band.unten) / R.h; }
  camera.aspect = a; camera.fov = L.fov; camera.clearViewOffset(); camera.updateProjectionMatrix(); R.d = 60;
  for (let k = 0; k < 8; k++) { setzeKamera(L.phi); camera.updateMatrixWorld(); const b = projiziere(); R.d *= Math.max((b.x1 - b.x0) / 2 / L.breite, (b.y1 - b.y0) / 2 / hochAnteil); }
  setzeKamera(L.phi); camera.updateMatrixWorld(); const b = projiziere();
  if (band && R.L === LAYOUT.hoch) { const hPx = (b.y1 - b.y0) / 2 * R.h; const mitte = (band.oben + band.unten) / 2; my = 1 - 2 * (mitte + Math.max(0, band.unten - hPx / 2 - 0.03 * R.h - mitte) * 0.6) / R.h; }   // Handy: Haus steht unten im Band
  camera.setViewOffset(R.w, R.h, ((b.x0 + b.x1) / 2 - L.mx) / 2 * R.w, -((b.y0 + b.y1) / 2 - my) / 2 * R.h, R.w, R.h);
}
function groesse() {
  const w = buehne.clientWidth, h = buehne.clientHeight; if (!w || !h) return;
  renderer.setPixelRatio(Math.min(Math.min(window.devicePixelRatio || 1, 2), Math.sqrt(3.4e6 / (w * h))));
  renderer.setSize(w, h, false); R.w = w; R.h = h; rahmen();
  if (bereit && !laeuft) zeichne();
}

// ------------------------------------------------------------------ Wohnungskarte (Zeigen am Desktop, Antippen am Handy)
const ray = new THREE.Raycaster(), zeiger = new THREE.Vector2(); let gewaehlt = null;
const KANTE = new THREE.Color('#ffd7a1');
const euro = (n) => n.toLocaleString('de-DE') + ' €';
function treffer(x, y) {
  const r = leinwand.getBoundingClientRect(); zeiger.set((x - r.left) / r.width * 2 - 1, -(y - r.top) / r.height * 2 + 1);
  ray.setFromCamera(zeiger, camera); const h = ray.intersectObjects(haus.klickflaechen, false)[0]; return h ? haus.wohnungen.get(h.object.userData.nr) : null;
}
function waehle(w) {
  if (w === gewaehlt) return; if (gewaehlt) gewaehlt.umriss.visible = false; gewaehlt = w;
  if (w) {
    w.umriss.material.color.copy(KANTE); w.umriss.material.opacity = 0.9; w.umriss.visible = true;
    const d = w.daten; karte.innerHTML = w.status === 'frei'
      ? `<b>${w.nr}</b> · <em>frei</em><small>${d.zimmer} Zimmer · ${d.flaeche.toLocaleString('de-DE')} m² · ${euro(d.preis)}</small>`
      : `<b>${w.nr}</b> · ${w.status}<small>${d.zimmer} Zimmer · ${d.flaeche.toLocaleString('de-DE')} m²</small>`;
    karte.classList.add('an'); setzeKarte();
  } else karte.classList.remove('an');
  leinwand.style.cursor = w ? 'pointer' : '';
  starte(); if (!laeuft) zeichne();
}
function setzeKarte() {
  if (!gewaehlt) return; v.copy(gewaehlt.aussen); v.y += 1.2; haus.gruppe.localToWorld(v); v.project(camera);
  karte.style.left = ((v.x + 1) / 2 * R.w).toFixed(1) + 'px'; karte.style.top = ((1 - v.y) / 2 * R.h).toFixed(1) + 'px';
}
let unten = null;
leinwand.addEventListener('pointermove', (e) => {
  if (unten) { const dx = e.clientX - unten.x; unten.x = e.clientX; if (Math.abs(e.clientX - unten.x0) > 6) unten.zog = true; versatz = THREE.MathUtils.clamp(versatz - dx * 0.0035, -0.5, 0.5); tempo = -dx * 0.0035 * 60; starte(); return; }
  if (e.pointerType === 'mouse') waehle(treffer(e.clientX, e.clientY));
});
leinwand.addEventListener('pointerdown', (e) => { if (e.button > 0) return; unten = { x: e.clientX, x0: e.clientX, y0: e.clientY, zog: false }; tempo = 0; });
leinwand.addEventListener('pointerup', (e) => { const u = unten; unten = null; if (u && !u.zog && Math.hypot(e.clientX - u.x0, e.clientY - u.y0) < 8) { const w = treffer(e.clientX, e.clientY); waehle(w === gewaehlt && e.pointerType !== 'mouse' ? null : w); } });
leinwand.addEventListener('pointercancel', () => { unten = null; });
leinwand.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') waehle(null); });

// ------------------------------------------------------------------ Regler + Selbstlauf
let zieheRegler = false, auto = null;
const stoppeAuto = () => { auto = null; };
regler.addEventListener('pointerdown', () => { zieheRegler = true; stoppeAuto(); });
regler.addEventListener('pointerup', () => { zieheRegler = false; });
regler.addEventListener('input', () => { stoppeAuto(); setzeZeit(+regler.value / 1000); starte(); if (!laeuft) zeichne(); });
regler.addEventListener('keydown', stoppeAuto);
// bewegt sich sofort (kein langsames Anlaufen), läuft weich aus: Fenster gehen in ruhigem Tempo an
const weich = (x) => { const k = Math.min(1, Math.max(0, x)); return 1 - Math.pow(1 - k, 2.1); };

// ------------------------------------------------------------------ Schleife (pausiert außerhalb des Bildes, im Hintergrund, bei reduzierter Bewegung)
let bereit = false, laeuft = false, imBild = true, sichtbar = document.visibilityState !== 'hidden', letzte = 0, uhr = 0, versatz = 0, tempo = 0, bilder = 0, tFps = 0;
window.__stats = {};
function zeichne() { setzeKamera(R.L.phi + (RUHIG ? 0 : 0.05 * Math.sin(uhr * 2 * Math.PI / 52)) + versatz); himmel.position.copy(camera.position); setzeKarte(); renderer.render(scene, camera); }
const brauchtBewegung = () => !RUHIG || auto || unten || Math.abs(tempo) > 0.002;
function starte() { if (!laeuft && bereit && imBild && sichtbar && brauchtBewegung()) { laeuft = true; letzte = performance.now(); requestAnimationFrame(schleife); } }
function schleife(now) {
  if (!(bereit && imBild && sichtbar && brauchtBewegung())) { laeuft = false; return; }
  const roh = now - letzte; const dt = Math.min(0.25, roh / 1000); letzte = now;
  if (auto && auto.zeit > 0 && auto.zeit < 3) window.__zeiten.laengstesBild = Math.max(window.__zeiten.laengstesBild || 0, Math.round(roh));
  if (auto) { auto.zeit += dt; const k = (auto.zeit - auto.warte) / auto.dauer; if (k >= 0) { setzeZeit(weich(k)); if (!window.__zeiten.ersteBewegung && k > 0) window.__zeiten.ersteBewegung = Math.round(now); } if (k >= 1) { auto = null; setTimeout(() => { window.__fertig = true; }, 300); } }
  if (!RUHIG) uhr += dt;
  if (!unten && Math.abs(tempo) > 0.002) { versatz = THREE.MathUtils.clamp(versatz + tempo * dt, -0.5, 0.5); tempo *= Math.exp(-dt * 3.5); }
  zeichne();
  bilder++; if (now - tFps > 1000) { const i = renderer.info; window.__stats = { drawCalls: i.render.calls, dreiecke: i.render.triangles, fps: Math.round(bilder * 1000 / (now - tFps)), texturen: i.memory.textures, programme: i.programs.length, pixel: +renderer.getPixelRatio().toFixed(2) }; bilder = 0; tFps = now; }
  requestAnimationFrame(schleife);
}
new IntersectionObserver(([e]) => { imBild = e.isIntersecting; starte(); }).observe(block);
document.addEventListener('visibilitychange', () => { sichtbar = document.visibilityState !== 'hidden'; starte(); });
new ResizeObserver(groesse).observe(buehne);
setzeZeit(ENDE ? 1 : 0); groesse();
document.fonts?.ready.then(() => { rahmen(); if (bereit && !laeuft) zeichne(); });   // Satzhöhe steht erst mit der Schrift fest

// ------------------------------------------------------------------ Start (schnell zum ersten 3D-Bild):
// 1) Shader sofort übersetzen, während die Texturen noch laden (Abend-Zustand, damit alle Varianten dabei sind).
// 2) Texturen da → Abend-Zustand einmal in ein 8×8-Feld zeichnen: Texturen hochgeladen, GPU-Pipelines angelegt (kein Ruckler, wenn die Fenster angehen).
// 3) Tag zeichnen, einblenden, Regler läuft im selben Bild los.
function abendFuerVorbereitung() { T = -1; setzeZeit(1, true); for (const w of FREI) w.overlay.visible = true; setzeKamera(R.L.phi); camera.updateMatrixWorld(); }
abendFuerVorbereitung();
const shaderFertig = (renderer.compileAsync ? renderer.compileAsync(scene, camera) : Promise.resolve(renderer.compile(scene, camera))).catch(() => {}).then(() => { window.__zeiten.shader = Math.round(performance.now()); });
T = -1; setzeZeit(ENDE ? 1 : 0, true);
Promise.all([haus.bereit, grund.bereit, shaderFertig]).then(() => {
  window.__zeiten.texturen = Math.round(performance.now());
  abendFuerVorbereitung();
  renderer.setViewport(0, 0, 8, 8); renderer.render(scene, camera); renderer.setViewport(0, 0, R.w, R.h);
  T = -1; setzeZeit(ENDE ? 1 : 0);
  bereit = true; zeichne();
  requestAnimationFrame(() => {
    leinwand.classList.add('an'); window.__zeiten.erstes3D = Math.round(performance.now());
    if (FOTO || ENDE) { zeichne(); setTimeout(() => { window.__fertig = true; }, 900); }
    if (FOTO) return;
    if (AUTO) auto = { zeit: 0, warte: 0, dauer: 6.2 };     // keine Startverzögerung: Regler läuft mit dem ersten 3D-Bild los
    starte();
  });
});

window.__v16 = { haus, renderer, camera, scene, LAYOUT, R, rahmen, setzeZeit: (t) => { setzeZeit(t); zeichne(); }, waehle: (nr) => waehle(nr ? haus.wohnungen.get(nr) : null), get laeuft() { return laeuft; } };
