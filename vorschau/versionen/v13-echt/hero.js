// Version 13 mit Echtlicht-Haus: gleicher Ablauf wie v13. Der Grundriss zeichnet sich auf den Navy-Boden, Drahtkanten steigen Geschoss für Geschoss
// hoch, eine Schnittebene fährt nach oben und lässt darunter das fertige Haus stehen. Danach gehen die Lampen an, die freien Wohnungen leuchten
// kurz grün und bleiben markiert. Langsame Drehung, ziehbar.
// Unterschied zu v13: Haus mit in Blender gerechnetem Licht (../gemeinsam3d/haus-echt.js + feldkante-echt/). Es wird nachgeladen: Plan und
// Drahtkanten laufen sofort, die Schnittebene startet erst, wenn das Haus da ist. Der Schnitt ist wie in v13 mit der Planfläche zugedeckt,
// Flure und Bäder sind deshalb nie zu sehen. Zeichnung und grüne Flächen: bauplan.js.
import * as THREE from 'three';
import { ladeHausEcht, glaettung } from '../gemeinsam3d/haus-echt.js';
import { HUELLE, STAFFEL, DACH, RING, PLAN, DRAHT, FREI } from './bauplan.js';

window.__zeiten = { skript: Math.round(performance.now()) };
const Q = new URLSearchParams(location.search);
const FOTO = Q.get('foto');                       // Test: 'start' | 'ende' → Standbild aus der Szene erzeugen
const RUHIG = matchMedia('(prefers-reduced-motion: reduce)').matches || Q.has('ruhig');
const SOFORT = RUHIG || Q.has('ende') || FOTO === 'ende';
const KLEIN = matchMedia('(max-width:700px), (max-height:480px)').matches;      // Handy-Satz (1,2 statt 3,4 MB); dieselbe Bedingung steht an den preload-Zeilen in index.html
const buehne = document.getElementById('buehne');
const block = buehne.closest('[data-block="start"]');
const hinweis = document.getElementById('hinweis');

let aus = false;      // 3D abgeschaltet (kein WebGL, Haus nicht ladbar): fertiges Standbild statt Szene
function ohne3d() { aus = true; document.documentElement.classList.add('ohne3d'); buehne.querySelector('canvas')?.classList.remove('an'); pinsBox.classList.remove('an'); hinweis.classList.add('an'); window.__fertig = true; }
const pinsBox = document.getElementById('pins');

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, stencil: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!FOTO });
  if (!renderer.getContext()) throw new Error('kein WebGL');
} catch (e) { ohne3d(); throw e; }
renderer.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); ohne3d(); });
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.06;      // gilt für Boden und Straße; das Haus bringt seine eigene Tonwertkurve mit
renderer.debug.checkShaderErrors = Q.has('debug');   // keine synchronen Shader-Rückfragen beim ersten Bild (schneller); ?debug = an
const leinwand = renderer.domElement;
leinwand.setAttribute('aria-hidden', 'true');
buehne.appendChild(leinwand);

// ------------------------------------------------------------------ Szene, Himmel, Nebel (unverändert aus v13)
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(27, 1, 0.5, 1600);
// Himmel ohne Tone-Mapping: Nebel wird in three.js nach dem Tone-Mapping gemischt, so passen Horizont und Boden genau zusammen.
// Blaue Stunde: oben dunkel, zum Horizont hell, hinter dem Haus warm. Der warme Schein steht fest im Bild (nicht in der Welt), damit links hinter
// dem weißen Satz immer genug Kontrast bleibt.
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

// ------------------------------------------------------------------ Boden und Straße (unverändert aus v13, samt Licht, damit das Navy gleich bleibt)
{ const a = 206 * Math.PI / 180, e = 36 * Math.PI / 180, hemi = new THREE.HemisphereLight('#dde7f3', '#8b7d62', 1.15), sonne = new THREE.DirectionalLight('#ffe8c8', 2.7);
  sonne.position.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)).multiplyScalar(60); scene.add(hemi, sonne); }      // wirkt nur auf Boden und Straße, das Haus hat sein Licht eingebacken
const BODEN_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
// Der Boden läuft in genau die Horizontfarbe des Himmels an dieser Bildstelle aus (auch in den warmen Schein)
BODEN_MAT.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, { uHorizont: HIMMEL_U.uHorizont, uWarm: HIMMEL_U.uWarm, uGlut: HIMMEL_U.uGlut, uBreite: HIMMEL_U.uBreite, uTief: HIMMEL_U.uTief });
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + HORIZONT_GLSL)
    .replace('#include <fog_fragment>', 'gl_FragColor.rgb = mix(gl_FragColor.rgb, sRGBTransferOETF(vec4(horizontFarbe(), 1.0)).rgb, smoothstep(fogNear, fogFar, vFogDepth));'); };
const BODEN_NAH = new THREE.Color('#22376a'), BODEN_FERN = new THREE.Color('#1b2d5a');   // Navy (wird beleuchtet, daher dunkler als der Himmel)
function bodenBauen(nah, fern) {
  // Ein Mesh, ohne Textur: Ringe (Ellipse längs zum Haus), Farbe je Ecke von „nah“ zu „fern“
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
function strasseBauen() {   // ein Mesh, Farbe je Ecke; läuft nach Westen (hinter dem Satz) weich ins Feld aus
  const pos = [], nor = [], col = [], idx = [], c = new THREE.Color(), c2 = new THREE.Color(), feldC = BODEN_FERN.clone();
  const flaeche = (x0, z0, x1, z1, y, farbe, aus0 = 0, aus1 = 0) => { const f0 = c.set(farbe).lerp(feldC, aus0).clone(), f1 = c2.set(farbe).lerp(feldC, aus1).clone(), i = pos.length / 3;
    [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]].forEach((p, k) => { pos.push(...p); nor.push(0, 1, 0); const f = k === 0 || k === 3 ? f0 : f1; col.push(f.r, f.g, f.b); }); idx.push(i, i + 2, i + 1, i, i + 3, i + 2); };
  const ausblenden = (x) => THREE.MathUtils.smoothstep(-x, 25, 115);
  for (let x = -160; x < 420; x += 20) { const a0 = ausblenden(x), a1 = ausblenden(x + 20);
    flaeche(x, -29.0, x + 20, -26.6, 0.05, '#aab3c2', a0, a1);                     // Gehweg (Hausseite)
    flaeche(x, -36.2, x + 20, -29.0, 0.03, '#6c7586', a0, a1);                     // Straße
    flaeche(x, -38.6, x + 20, -36.2, 0.05, '#aab3c2', a0, a1); }                   // Gehweg gegenüber
  for (let x = -30; x < 420; x += 9) flaeche(x, -32.7, x + 4.5, -32.5, 0.06, '#e9edf3');   // Mittellinie
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx);
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })); m.name = 'strasse'; return m;
}
scene.add(bodenBauen(BODEN_NAH, BODEN_FERN), strasseBauen());

// ------------------------------------------------------------------ Linien-Shader (EIN Programm für Plan, Drahtmodell und Schnittfläche, wie v13)
// uZeit/aZeit: Stift zeichnet die Linie; uFront: Drahtkanten wachsen bis zu dieser Höhe; uSchnitt: darunter steht schon das echte Haus.
// Jede Linie ist ein schmales Rechteck (aAnder = anderes Ende, aSeite = ±1), damit sie trotz feinerer Auflösung so kräftig ist wie in v13. Flächen: aSeite = 0.
const LINIE_VS = `attribute float aZeit; attribute vec3 aNormal; attribute vec3 aAnder; attribute float aSeite; uniform float uHoehe; uniform vec3 uBild; varying float vT; varying float vY; varying vec3 vN; varying vec3 vW;
void main(){ vec4 w = modelMatrix * vec4(position.x, position.y + uHoehe, position.z, 1.0); vY = w.y; vT = aZeit; vN = aNormal; vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w;
  if (aSeite != 0.0) { vec4 b = projectionMatrix * viewMatrix * modelMatrix * vec4(aAnder.x, aAnder.y + uHoehe, aAnder.z, 1.0); vec2 d = (b.xy / b.w - gl_Position.xy / gl_Position.w) * uBild.xy; d /= max(length(d), 1e-5);
    gl_Position.xy += vec2(-d.y, d.x) * aSeite * uBild.z / uBild.xy * gl_Position.w; } }`;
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
const LINIEN_MATS = [], BILD_U = { value: new THREE.Vector3(1, 1, 1) };      // Bildbreite, Bildhöhe, Linienbreite in Gerätepunkten
function linienMat(farbe, o = {}) {
  const m = new THREE.ShaderMaterial({ vertexShader: LINIE_VS, fragmentShader: LINIE_FS, transparent: true, depthWrite: !!o.deckend, toneMapped: false, fog: false, side: THREE.DoubleSide,
    uniforms: { uFarbe: { value: new THREE.Color(farbe) }, uAlpha: { value: o.alpha ?? 1 }, uZeit: { value: 0 }, uFront: { value: 1e4 }, uWeich: { value: o.weich ?? 1 }, uSchnitt: { value: -1e4 },
      uGrund: { value: o.grund ?? 0 }, uSpitze: { value: o.spitze ?? 0 }, uGlanz: { value: o.glanz ?? 0 }, uHinten: { value: o.hinten ?? 1 }, uHoehe: { value: 0 }, uBild: BILD_U } });
  m.userData.alpha = o.alpha ?? 1; LINIEN_MATS.push(m); return m;
}
const geo = (pos, t, n, ander, seite, idx) => { const g = new THREE.BufferGeometry(); for (const [name, a, k] of [['position', pos, 3], ['aZeit', t, 1], ['aNormal', n, 3], ['aAnder', ander, 3], ['aSeite', seite, 1]]) g.setAttribute(name, new THREE.Float32BufferAttribute(a, k)); g.setIndex(idx); return g; };
function linienGeo(segs) {   // [x0,y0,z0,x1,y1,z1, nx,ny,nz, Zeit0, Zeit1]
  const pos = [], t = [], n = [], ander = [], seite = [], idx = [];
  for (const s of segs) { const A = s.slice(0, 3), B = s.slice(3, 6), N = s.length > 6 ? s.slice(6, 9) : [0, 0, 0], i = pos.length / 3; idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
    for (const [p, q, z, u] of [[A, B, s[9], 1], [A, B, s[9], -1], [B, A, s[10], 1], [B, A, s[10], -1]]) { pos.push(...p); ander.push(...q); t.push(z ?? 0); n.push(...N); seite.push(u); } }
  return geo(pos, t, n, ander, seite, idx);
}
function flaechenGeo(rects) {   // [[x0,x1,z0,z1]] auf y = 0
  const pos = [], idx = []; for (const [x0, x1, z0, z1] of rects) { const i = pos.length / 3; pos.push(x0, 0, z0, x1, 0, z0, x1, 0, z1, x0, 0, z1); idx.push(i, i + 2, i + 1, i, i + 3, i + 2); }
  const E = pos.length / 3, null1 = new Array(E).fill(0), null3 = new Array(E * 3).fill(0); return geo(pos, null1, null3, null3, null1, idx);
}
const umrissVon = ({ min: a, max: b }) => [[a[0], 0, a[2], b[0], 0, a[2]], [b[0], 0, a[2], b[0], 0, b[2]], [b[0], 0, b[2], a[0], 0, b[2]], [a[0], 0, b[2], a[0], 0, a[2]]];

// ------------------------------------------------------------------ Freie Wohnungen: grüne Fläche + Umriss + Punkt (HTML, scharf auch am Handy)
const GRUEN = new THREE.Color('#16b15e'), KANTE = new THREE.Color('#47f59a');
const UMRISS_MAT = linienMat(KANTE, { alpha: 0 });
const FLAECHE_MAT = new THREE.MeshBasicMaterial({ color: GRUEN, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, toneMapped: false, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc });
// Zwei Lagen: erst färben (Ergebnis = 2 × Farbe × Bild, so bleiben Rahmen dunkel und Putz und Latten behalten ihre Struktur), dann ein Hauch Grün darüber.
// Putz und Klinker werden nur getönt, Holz bekommt deutlich weniger Rot und mehr Grün, sonst wird es oliv.
const toenung = () => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, toneMapped: false, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc,
  blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.DstColorFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
const TOENUNG = [{ mat: toenung(), stark: [0.58, 1, 0.76], ruhig: [0.73, 1, 0.84] }, { mat: toenung(), stark: [0.25, 1.35, 0.95], ruhig: [0.43, 1.22, 0.98] }];      // Putz/Klinker, Holz: Faktor je Farbkanal beim Aufleuchten und danach
const markierung = new THREE.Group(); markierung.visible = false; scene.add(markierung);
{ const pos = [], idx = [], linien = [];      // alle sechs Wohnungen zusammen
  const holz = [], stein = [];      // Holz = Staffelgeschoss und alles, was vor der Fassade hängt (Balkonbrüstungen)
  for (const w of FREI) { const i0 = pos.length / 3; pos.push(...w.flaeche); for (const i of w.ecken) idx.push(i0 + i);
    for (let i = 0; i < w.ecken.length; i += 3) { const e = w.ecken.slice(i, i + 3), mitte = (a) => (w.flaeche[e[0] * 3 + a] + w.flaeche[e[1] * 3 + a] + w.flaeche[e[2] * 3 + a]) / 3;
      (mitte(1) > 9.3 || (mitte(1) > 2.9 && (mitte(2) > 6.7 || Math.abs(mitte(0)) > 15.2)) ? holz : stein).push(...e.map((k) => i0 + k)); }
    for (let i = 0; i < w.umriss.length; i += 6) linien.push(w.umriss.slice(i, i + 6)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const teil = (liste) => { const t = new THREE.BufferGeometry(); t.setAttribute('position', g.attributes.position); t.setIndex(liste); return t; };
  [[teil(stein), TOENUNG[0].mat, 4.95], [teil(holz), TOENUNG[1].mat, 4.95], [g, FLAECHE_MAT, 5], [linienGeo(linien), UMRISS_MAT, 6]].forEach(([geom, mat, ro]) => { const m = new THREE.Mesh(geom, mat); m.renderOrder = ro; markierung.add(m); }); }
const PINS = FREI.map((w) => ({ el: pinsBox.appendChild(document.createElement('i')), p: new THREE.Vector3(...w.punkt) }));
// Fensterscheiben der freien Wohnungen aussparen: die Fassade wird grün, das Licht in den Zimmern bleibt warm
function scheibenAussparen(fenster) {
  const pos = [], idx = []; for (const w of FREI) for (const q of fenster[w.nr.replace(' ', '')] || []) { const i = pos.length / 3; pos.push(...q); idx.push(i, i + 1, i + 2, i, i + 2, i + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide, transparent: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, stencilWrite: true, stencilRef: 1, stencilZPass: THREE.ReplaceStencilOp }));
  m.renderOrder = 4.9; markierung.add(m);
}
const pv = new THREE.Vector3();
function setzePins() { if (!pinsBox.classList.contains('an')) return; for (const { el, p } of PINS) { pv.copy(p).project(camera);
  el.style.transform = `translate(${((pv.x + 1) / 2 * R.w).toFixed(1)}px, ${((1 - pv.y) / 2 * R.h).toFixed(1)}px)`; } }

// ------------------------------------------------------------------ Ablauf (Sekunden ab Start), Zeiten wie v13
// plan: Stift zeichnet den Grundriss · blatt: Grundriss wird zur Planfläche · front: Drahtkanten steigen Geschoss für Geschoss ·
// schnitt: Schnittebene fährt hoch, darunter steht das echte Haus · fenster: die Lampen gehen an · glanz: freie Wohnungen grün, Punkte
const ABLAUF = { plan: [0.0, 1.0], blatt: [0.45, 1.0], front: [0.55, 2.45], schnitt: [1.0, 3.5], fenster: [3.0, 4.3], glanz: [3.6, 4.2, 6.1], schwenk: 0, fertig: 6.3 };
const KAPPE = '#27437f', LINIE_HELL = '#f1f6ff', LINIE_INNEN = '#9fbbe9', LINIE_DRAHT = '#b9cff5';
const planZeit = (z) => ABLAUF.plan[0] + z * (ABLAUF.plan[1] - ABLAUF.plan[0]);
const planSeg = (art) => PLAN.filter((k) => k[4] === art).map((k) => [k[0], 0, k[1], k[2], 0, k[3], 0, 0, 0, planZeit(k[5]), planZeit(k[6])]);      // Art: 0 Hülle, 1 innen, 2 Terrasse
const BAU = new THREE.Group(); BAU.name = 'bauplan';
const bauTeil = (obj, ro) => { obj.renderOrder = ro; obj.frustumCulled = false; BAU.add(obj); return obj; };
const L_TER = bauTeil(new THREE.Mesh(linienGeo(planSeg(2)), linienMat(LINIE_INNEN, { alpha: 0.8, grund: 0.24, spitze: 1.3 })), 4);
const L_INN = bauTeil(new THREE.Mesh(linienGeo(planSeg(1)), linienMat(LINIE_INNEN, { alpha: 0.75, grund: 0.24, spitze: 1.3 })), 4);
const L_HUE = bauTeil(new THREE.Mesh(linienGeo(planSeg(0)), linienMat(LINIE_HELL, { alpha: 1, grund: 0.3, spitze: 1.0 })), 5);
const L_DRAHT = bauTeil(new THREE.Mesh(linienGeo(DRAHT), linienMat(LINIE_DRAHT, { alpha: 0.55, weich: 1.5, glanz: 1.1, hinten: 0.16 })), 4);
// Schnittfläche (deckend, verdeckt das offene Innere) in drei Umrissen: Vollgeschosse (Ring + Staffelfeld), Staffelgeschoss, Staffeldach
const rechteck = ({ min, max }) => [[min[0], max[0], min[2], max[2]]];
const K_RING = bauTeil(new THREE.Mesh(flaechenGeo(RING), linienMat(KAPPE, { deckend: true })), 3);
const K_STAFFEL = bauTeil(new THREE.Mesh(flaechenGeo(rechteck(STAFFEL)), linienMat(KAPPE, { deckend: true })), 3);
const K_DACH = bauTeil(new THREE.Mesh(flaechenGeo(rechteck(DACH)), linienMat(KAPPE, { deckend: true })), 3);
const L_STAFFEL = bauTeil(new THREE.Mesh(linienGeo(umrissVon(STAFFEL)), linienMat(LINIE_HELL)), 5);
const L_DACH = bauTeil(new THREE.Mesh(linienGeo(umrissVon(DACH)), linienMat(LINIE_HELL)), 5);
scene.add(BAU);
function aufraeumen() { BAU.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); BAU.visible = false; }

let haus = null, HOCH = 13.1;      // HOCH = oberste Kante (Solarmodule), wird mit dem Haus genau gesetzt
const glatt = (a, b, t) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return x * x * x * (x * (x * 6 - 15) + 10); };   // weich an beiden Enden
const raus = (a, b, t) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return 1 - Math.pow(1 - x, 3); };                 // weich auslaufend
// Schnitt: ruhig anlaufen, gleichmäßig durch die Geschosse, weich oben ankommen (Anfang knapp unter dem Boden)
function schnittBei(t) { const [a, b] = ABLAUF.schnitt, x = Math.min(1, Math.max(0, (t - a) / (b - a))); const e = 0.5 * x + 0.5 * (0.5 - 0.5 * Math.cos(Math.PI * x)); return -0.25 + e * (HOCH + 0.25); }
function frontBei(t) { const [a, b] = ABLAUF.front, x = Math.min(1, Math.max(0, (t - a) / (b - a))); return -0.6 + (0.55 * x + 0.45 * (1 - Math.pow(1 - x, 2))) * (HOCH + 2.2); }
const setze = (m, werte) => { for (const k in werte) m.material.uniforms[k].value = werte[k]; };
// t = Zeit seit dem Start (Plan, Drahtkanten) · th = Zeit des Hauses: bleibt bei 1,0 s stehen, bis das Haus geladen ist
function zustand(t, th = t, ohneUi = false) {
  const c = schnittBei(th), bauen = th < ABLAUF.schnitt[1];
  BAU.visible = bauen;
  if (haus) { haus.gruppe.visible = !bauen || c > -0.2; haus.setzeSchnitt(bauen ? c : null); haus.regler.uBlatt.value = bauen ? glatt(0, 1.3, c) : 1; haus.setzeLampen(glatt(...ABLAUF.fenster, th)); }
  if (bauen) {
    const cc = Math.max(0, c), blatt = glatt(...ABLAUF.blatt, t), yS0 = STAFFEL.min[1], yS1 = STAFFEL.max[1], yD1 = DACH.max[1];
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
  // Freie Wohnungen: kurz kräftig, dann dezent
  const [g0, g1, g2] = ABLAUF.glanz, auf = raus(g0, g1, th), ab = glatt(g1, g2, th);
  FLAECHE_MAT.opacity = auf * (0.66 - 0.57 * ab); for (const { mat, stark, ruhig } of TOENUNG) { const f = (i) => (1 + (stark[i] + (ruhig[i] - stark[i]) * ab - 1) * auf) / 2; mat.color.setRGB(f(0), f(1), f(2), THREE.SRGBColorSpace); } UMRISS_MAT.uniforms.uAlpha.value = auf * (1 - 0.15 * ab); markierung.visible = auf > 0.004;
  if (!ohneUi) { hinweis.classList.toggle('an', th >= g0 + 0.3); const pinsAn = th >= g0 + 0.25; if (pinsAn !== pinsBox.classList.contains('an')) { pinsBox.classList.toggle('an', pinsAn); setzePins(); } }
}

// ------------------------------------------------------------------ Kamera: natürliche Brennweite, Haus groß, Ausschnitt je Format
const ECKEN = []; { const a = [-16.8, 0, -7.0], b = [16.8, 12.9, 9.6]; for (let i = 0; i < 8; i++) ECKEN.push(new THREE.Vector3(i & 1 ? b[0] : a[0], i & 2 ? b[1] : a[1], i & 4 ? b[2] : a[2])); }
// quer: Text links, Haus rechts; hoch: Satz oben, Haus in der Mitte, Knopf unten. Im Hochformat füllt das Haus die Breite bis auf den Rand.
const LAYOUT = {
  quer: { fov: 26, phi: 0.66, hoehe: 0.13, ziel: new THREE.Vector3(-0.5, 4.6, 1.0), breite: 0.575, hoch: 0.66, mx: 0.37, my: -0.15 },
  hoch: { fov: 40, phi: 0.74, hoehe: 0.15, ziel: new THREE.Vector3(0, 4.6, 1.0), rand: 9, hoch: 0.5, tief: 0.6, my: -0.07 },      // rand = Luft links und rechts in Pixeln, tief = Anteil der freien Höhe über dem Haus
};
const R = { w: 1, h: 1, L: LAYOUT.quer, d: 60, dir: new THREE.Vector3(), off: [0, 0] };
const v = new THREE.Vector3();
function projiziere() { let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const p of ECKEN) { v.copy(p).project(camera); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); } return { x0, x1, y0, y1 }; }
// Hochformat: beim Drehen wird das Haus verschieden breit und wandert zur Seite. Abstand und Mitte laufen deshalb mit dem Winkel mit (Tabelle aus den
// echten Hauskanten), damit auch beim Ziehen nie eine Ecke abgeschnitten wird.
const DREH = { n: 48, von: 0, bis: 1, d: [], cx: [], an: false };
const KANTEN = (() => { const m = new Map(), z = (x, y, q) => m.set(x + '|' + y + '|' + q, new THREE.Vector3(x, y, q)); for (const k of DRAHT) { z(k[0], k[1], k[2]); z(k[3], k[4], k[5]); } for (const k of PLAN) { z(k[0], 0, k[1]); z(k[2], 0, k[3]); } return [...m.values()]; })();
let AUSSEN = null;      // nur die Punkte, die bei irgendeinem Winkel am Rand liegen
function umfang(punkte, merken) { let x0 = 9, x1 = -9, y0 = 9, y1 = -9, a, b, c, d; for (const p of punkte) { v.copy(p).project(camera); if (v.x < x0) { x0 = v.x; a = p; } if (v.x > x1) { x1 = v.x; b = p; } if (v.y < y0) { y0 = v.y; c = p; } if (v.y > y1) { y1 = v.y; d = p; } } if (merken) for (const p of [a, b, c, d]) merken.add(p); return { x0, x1, y0, y1 }; }
function rahmenHoch(L, oben, unten) {
  const breite = 1 - 2 * L.rand / R.w, stelle = (phi, d) => { R.d = d; DREH.an = false; setzeKamera(phi); camera.updateMatrixWorld(); };
  if (!AUSSEN) { const m = new Set(); for (let i = 0; i <= 64; i++) { stelle(L.phi - 1 + i / 32, 90); umfang(KANTEN, m); } AUSSEN = [...m]; }
  const passend = (phi, hoehe) => { let d = 90; for (let k = 0; k < 7; k++) { stelle(phi, d); const b = umfang(AUSSEN); d *= Math.max((b.x1 - b.x0) / 2 / breite, hoehe ? (b.y1 - b.y0) / 2 / hoehe : 0); } return d; };
  const d0 = passend(L.phi, Math.min(L.hoch, (unten - oben) / R.h)); DREH.von = L.phi - 0.93; DREH.bis = L.phi + 0.93;
  for (let i = 0; i <= DREH.n; i++) { const phi = DREH.von + (DREH.bis - DREH.von) * i / DREH.n, d = passend(phi, 0); DREH.d[i] = 0.5 * (d0 + d + Math.hypot(d0 - d, 0.004 * d0)); stelle(phi, DREH.d[i]); const b = umfang(AUSSEN); DREH.cx[i] = (b.x0 + b.x1) / 2; }
  stelle(L.phi, d0); const b = umfang(AUSSEN), haus = (b.y1 - b.y0) / 2 * R.h, kopf = oben + (unten - oben - haus) * L.tief;      // kopf = Bildzeile der Dachkante
  R.off = [0, (1 - b.y1) / 2 * R.h - kopf]; DREH.an = true; setzeKamera(L.phi); camera.updateMatrixWorld();
}
function setzeKamera(phi) {
  if (DREH.an) { const t = THREE.MathUtils.clamp((phi - DREH.von) / (DREH.bis - DREH.von), 0, 1) * DREH.n, i = Math.min(DREH.n - 1, Math.floor(t)), f = t - i;
    R.d = DREH.d[i] + (DREH.d[i + 1] - DREH.d[i]) * f; R.off[0] = (DREH.cx[i] + (DREH.cx[i + 1] - DREH.cx[i]) * f) / 2 * R.w; camera.setViewOffset(R.w, R.h, R.off[0], R.off[1], R.w, R.h); }
  const L = R.L; const dir = R.dir.set(Math.sin(phi) * Math.cos(L.hoehe), Math.sin(L.hoehe), Math.cos(phi) * Math.cos(L.hoehe));
  camera.position.copy(L.ziel).addScaledVector(dir, R.d); camera.lookAt(L.ziel);
}
// Handy: freies Band zwischen Satz (oben) und Hinweis/Knopf (unten) aus der Seite messen, damit nie Text auf dem Haus liegt
function freiesBand() {
  const r = block.getBoundingClientRect(); const oben = block.querySelector('h1').getBoundingClientRect().bottom - r.top + 14;
  const unten = hinweis.getBoundingClientRect().top - r.top - 10; return unten - oben > 120 ? { oben, unten } : null;
}
function rahmen() {
  const a = R.w / R.h; R.L = a < 0.9 ? LAYOUT.hoch : LAYOUT.quer; const L = R.L, hochAnteil = L.hoch, my = L.my; DREH.an = false;
  camera.aspect = a; camera.fov = L.fov; camera.clearViewOffset(); camera.updateProjectionMatrix();
  if (L === LAYOUT.hoch) { const band = freiesBand() || { oben: R.h * 0.3, unten: R.h * 0.78 }; rahmenHoch(L, band.oben, band.unten); return; }
  R.d = 60;
  for (let k = 0; k < 8; k++) { setzeKamera(L.phi); camera.updateMatrixWorld(); const b = projiziere(); R.d *= Math.max((b.x1 - b.x0) / 2 / L.breite, (b.y1 - b.y0) / 2 / hochAnteil); }
  setzeKamera(L.phi); camera.updateMatrixWorld(); const b = projiziere();
  const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
  R.off = [(cx - L.mx) / 2 * R.w, -(cy - my) / 2 * R.h];
  camera.setViewOffset(R.w, R.h, R.off[0], R.off[1], R.w, R.h);
  camera.updateProjectionMatrix(); camera.updateMatrixWorld();
}

// ------------------------------------------------------------------ Größe, Pixel (feiner gerechnet als angezeigt; auf schwachen Geräten bremst fein.takt)
const fein = glaettung(KLEIN, { erholen: true });
let schaerfe = SOFORT ? 1 : 0.75;      // während des Aufbaus etwas gröber (alles bewegt sich), danach volle Schärfe
function groesse() {
  const w = buehne.clientWidth, h = buehne.clientHeight; if (!w || !h) return;
  renderer.setPixelRatio(fein.wert(w, h) * schaerfe);
  renderer.setSize(w, h, false); R.w = w; R.h = h; rahmen();
  BILD_U.value.set(leinwand.width, leinwand.height, Math.max(1, renderer.getPixelRatio() / Math.min(window.devicePixelRatio || 1, 2)));
  HIMMEL_U.uBreite.value = renderer.domElement.width; if (R.L === LAYOUT.hoch) HIMMEL_U.uGlut.value.set(0.52, 0.56, 0.84); else HIMMEL_U.uGlut.value.set(0.75, 0.29, 0.86); HIMMEL_U.uTief.value = R.L === LAYOUT.hoch ? 0.066 : 0.085;   // warmer Schein hinter dem Haus
  if (bereit && !laeuft) zeichne();
}

// ------------------------------------------------------------------ Drehen (langsam von selbst, ziehbar)
let zeit = SOFORT ? 99 : 0, hausZeit = zeit, schwenkZeit = 0, versatz = 0, tempo = 0, zieht = false, zx = 0;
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
  setzeKamera(winkel()); camera.updateMatrixWorld(); himmel.position.copy(camera.position); setzePins();      // erst die Kamera auffrischen, sonst hängen die Punkte ein Bild hinterher
  renderer.render(scene, camera);
}
const brauchtBewegung = () => !aus && (!RUHIG || zieht || Math.abs(tempo) > 0.002);
function starte() { if (!laeuft && bereit && imBild && sichtbar && brauchtBewegung()) { laeuft = true; letzte = performance.now(); requestAnimationFrame(schleife); } }
function schleife(now) {
  if (!(bereit && imBild && sichtbar && brauchtBewegung())) { laeuft = false; return; }
  const roh = now - letzte; const dt = Math.min(0.25, roh / 1000); letzte = now;
  if (zeit > 0 && hausZeit < ABLAUF.fertig) window.__zeiten.laengstesBildAufbau = Math.max(window.__zeiten.laengstesBildAufbau || 0, Math.round(roh));
  if (!SOFORT && hausZeit < ABLAUF.fertig + 1) { zeit += dt; hausZeit = haus ? hausZeit + dt : Math.min(hausZeit + dt, ABLAUF.schnitt[0]); zustand(zeit, hausZeit);
    if (!window.__zeiten.ersteBewegung) window.__zeiten.ersteBewegung = Math.round(now); if (hausZeit >= ABLAUF.fertig) window.__fertig = true;
    if (!aufgeraeumt && hausZeit > ABLAUF.schnitt[1] + 0.3) { aufgeraeumt = true; aufraeumen(); } }
  if (!RUHIG) schwenkZeit += dt * (SOFORT ? 1 : glatt(ABLAUF.schwenk, ABLAUF.schwenk + 2.5, zeit));
  if (!zieht && Math.abs(tempo) > 0.002) { versatz = THREE.MathUtils.clamp(versatz + tempo * dt, -0.75, 0.75); tempo *= Math.exp(-dt * 3.5); }
  if (fein.takt(roh)) { groesse(); (window.__stufen ||= []).push([Math.round(zeit * 10) / 10, leinwand.width, +fein.stufe.toFixed(2)]); } else if (schaerfe < 1 && hausZeit > ABLAUF.fertig && fein.stufe >= 1) { schaerfe = 1; groesse(); }      // nicht schärfer stellen, solange die Bremse greift
  zeichne();
  bilder++; if (now - tFps > 1000) { const i = renderer.info; window.__stats = { drawCalls: i.render.calls, dreiecke: i.render.triangles, fps: Math.round(bilder * 1000 / (now - tFps)), texturen: i.memory.textures, programme: i.programs.length, pixel: renderer.getPixelRatio(), klein: KLEIN }; bilder = 0; tFps = now; }
  requestAnimationFrame(schleife);
}
new IntersectionObserver(([e]) => { imBild = e.isIntersecting; starte(); }).observe(block);
document.addEventListener('visibilitychange', () => { sichtbar = document.visibilityState !== 'hidden'; starte(); });
new ResizeObserver(groesse).observe(buehne);
groesse();
document.fonts?.ready.then(() => { rahmen(); if (bereit && !laeuft) zeichne(); });   // Satzhöhe steht erst mit der Schrift fest

// ------------------------------------------------------------------ Start
// 1) Himmel, Boden und Plan zeichnen sofort (kein Haus nötig), der Ablauf läuft los. 2) Das Haus lädt daneben, wird in ein 8×8-Feld vorgezeichnet
// (Texturen und GPU-Pipelines fertig, kein Ruckler) und dann freigegeben. Bei reduzierter Bewegung / ?ende: gleich der Endzustand, sobald das Haus da ist.
const uebersetze = () => (renderer.compileAsync ? renderer.compileAsync(scene, camera) : Promise.resolve(renderer.compile(scene, camera))).catch(() => {});
const bild = () => new Promise((ja) => (document.visibilityState === 'hidden' ? setTimeout(ja, 30) : requestAnimationFrame(ja)));
function zeigen() {
  if (aus) return;
  bereit = true; zeichne();
  requestAnimationFrame(() => {
    if (aus) return; leinwand.classList.add('an'); window.__zeiten.erstes3D = Math.round(performance.now());
    if (FOTO || RUHIG || SOFORT) { zeichne(); setTimeout(() => { window.__fertig = true; }, 900); }
    if (!FOTO) starte();
  });
}
function vorzeichnen(bau) {      // 8×8 Bildpunkte: lädt hoch und übersetzt, kostet fast nichts. Danach steht wieder der laufende Zustand.
  if (bau) zustand(ABLAUF.schnitt[0] + 1, undefined, true); else zustand(99, undefined, true);
  renderer.setViewport(0, 0, 8, 8); setzeKamera(R.L.phi); renderer.render(scene, camera); renderer.setViewport(0, 0, R.w, R.h);
  zustand(zeit, hausZeit, true);
}
async function hausHolen() {
  const h = await ladeHausEcht({ basis: '../gemeinsam3d/feldkante-echt/', klein: KLEIN, renderer, sanft: !SOFORT }); window.__zeiten.hausGeladen = Math.round(performance.now());
  h.gruppe.visible = false; scene.add(h.gruppe); scheibenAussparen(h.fenster); await h.vorbereiten(renderer, scene, camera);
  h.gruppe.updateMatrixWorld(true); HOCH = h.kopf.max[1] + 0.04; if (!SOFORT) await bild();
  haus = h; vorzeichnen(false); haus = null; h.gruppe.visible = false; if (!SOFORT) { await bild(); haus = h; vorzeichnen(true); }
  haus = h; window.__zeiten.hausBereit = Math.round(performance.now());
}
const shaderFertig = uebersetze();
if (SOFORT) Promise.all([hausHolen(), shaderFertig]).then(() => { zustand(99); hinweis.classList.add('an'); zeigen(); }, ohne3d);
else { zustand(0); shaderFertig.then(zeigen); hausHolen().catch(ohne3d); }      // Haus nicht ladbar: fertiges Standbild zeigen

window.__v13e = { get zeit() { return zeit; }, get hausZeit() { return hausZeit; }, get haus() { return haus; }, renderer, camera, scene, zustand, rahmen, R, LAYOUT, ABLAUF, BAU, fein, drehe: (d) => { versatz = d; zeichne(); }, setzeZeit: (t) => { zeit = hausZeit = t; zustand(t); zeichne(); } };
