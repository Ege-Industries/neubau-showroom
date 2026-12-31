// Version 13 – „Aufbau“: Das Musterhaus FELDKANTE entsteht beim Laden Geschoss für Geschoss
// (Klinker-EG wächst, dann die Putzgeschosse, zuletzt setzt sich das Holz-Staffelgeschoss auf).
// Danach leuchten die freien Wohnungen kurz grün auf und bleiben dezent markiert. Langsame Drehung, mit Finger/Maus ziehbar.
// Haus aus dem gemeinsamen Modul ../gemeinsam3d/feldkante3d.js (Musterprojekt FELDKANTE, frei erfunden).
import * as THREE from 'three';
import { erstelleHaus, erstelleGrundstueck, richteRendererEin, STATUS_FARBEN } from '../gemeinsam3d/feldkante3d.js';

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
scene.fog = new THREE.Fog(HIMMEL.horizont.clone(), 70, 420);

// ------------------------------------------------------------------ Haus + Grundstück
const haus = erstelleHaus({ stil: 'echt' });
const grund = erstelleGrundstueck({ stil: 'echt' });
scene.add(grund.gruppe, haus.gruppe);
// Boden ruhiger: Rasen ums Haus, der weich in ein helles Feld bis zum Horizont übergeht (FELDKANTE = Haus an der Feldkante).
// Ersetzt Rasenscheibe + dunklen Feldring des Moduls (deren Kante sah wie ein Planet aus). Hellere Hecken, keine Low-Poly-Bäume.
const teil = (r) => grund.gruppe.children.find((m) => m.userData.rolle === r);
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
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })); m.name = 'boden'; return m;
}
{ teil('rasen').visible = false; teil('feld').visible = false; teil('krone').visible = false; teil('stamm').visible = false;
  grund.gruppe.add(bodenBauen(new THREE.Color('#8ea86f'), new THREE.Color('#c3c8a6')));
  teil('hecke').material.color.set('#4f7a3c'); }
haus.setzeSonne(206, 36); haus.sonne.intensity = 2.7; haus.hemi.intensity = 1.15;
const G = haus.geschosse;                         // [EG, 1. OG, 2. OG, Staffelgeschoss]
const BASIS = [0, 3.05, 6.05];                    // Unterkante der Geschossbänder (aus dem Modul)
const kontakt = haus.gruppe.getObjectByName('kontaktschatten');
const FREI = [...haus.wohnungen.values()].filter((w) => w.status === 'frei');
const KANTE = new THREE.Color('#7fe0ad');
for (const w of FREI) { w.overlay.material.color.copy(STATUS_FARBEN.frei); w.umriss.material.color.copy(KANTE); }

// Absteckung auf dem Rasen (Schnurgerüst): weiße Linien über die Hausecken hinaus + Pflöcke. Nur am Anfang zu sehen.
const absteckung = (() => {
  const g = new THREE.Group(); const pos = []; const idx = [];
  const band = (ax, az, bx, bz, b = 0.09) => { const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz), nx = -dz / L * b / 2, nz = dx / L * b / 2, i = pos.length / 3;
    pos.push(ax + nx, 0.03, az + nz, ax - nx, 0.03, az - nz, bx - nx, 0.03, bz - nz, bx + nx, 0.03, bz + nz); idx.push(i, i + 2, i + 1, i, i + 3, i + 2); };
  const X = 15, Z = 6.5, U = 2.6;
  band(-X - U, Z, X + U, Z, 0.16); band(-X - U, -Z, X + U, -Z, 0.16); band(-X, -Z - U, -X, Z + U, 0.16); band(X, -Z - U, X, Z + U, 0.16);
  band(-8, -Z, -8, 2.9, 0.1); band(8, -Z, 8, 2.9, 0.1); band(-8, 2.9, 8, 2.9, 0.1);       // Staffelgeschoss (feiner)
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx);
  const mat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.92, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 });
  const linien = new THREE.Mesh(geo, mat); linien.renderOrder = 1; g.add(linien);
  const pflockGeo = new THREE.BoxGeometry(0.09, 0.55, 0.09); pflockGeo.translate(0, 0.275, 0);
  const pfloecke = new THREE.InstancedMesh(pflockGeo, new THREE.MeshStandardMaterial({ color: '#c9a678', roughness: 0.9, transparent: true }), 8);
  [[-X - U, Z], [X + U, Z], [-X - U, -Z], [X + U, -Z], [-X, Z + U], [X, Z + U], [-X, -Z - U], [X, -Z - U]].forEach(([x, z], i) => pfloecke.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, 0, z)));
  g.add(pfloecke);
  // Baufeld: offene Erde unter dem künftigen Haus (weicher Rand über eine kleine Canvas-Textur)
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 64; const cx = cv.getContext('2d');
  cx.fillStyle = '#000'; cx.fillRect(0, 0, 128, 64); cx.filter = 'blur(5px)'; cx.fillStyle = '#fff'; cx.fillRect(10, 10, 108, 44);
  const alpha = new THREE.CanvasTexture(cv);
  const erdeMat = new THREE.MeshStandardMaterial({ color: '#b59d76', roughness: 1, transparent: true, alphaMap: alpha, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
  const erde = new THREE.Mesh(new THREE.PlaneGeometry(36, 20), erdeMat); erde.rotation.x = -Math.PI / 2; erde.position.set(0, 0.01, 0.6); erde.renderOrder = -2; g.add(erde);
  g.userData.setze = (a) => { mat.opacity = 0.92 * a; pfloecke.material.opacity = a; erdeMat.opacity = a; g.visible = a > 0.003; };
  return g;
})();
scene.add(absteckung);

// ------------------------------------------------------------------ Ablauf (Sekunden ab Start)
const glatt = (a, b, t) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return x * x * x * (x * (x * 6 - 15) + 10); };   // weich an beiden Enden
const raus = (a, b, t) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return 1 - Math.pow(1 - x, 3); };                 // weich auslaufend
const ABLAUF = { eg: [0.0, 1.35], og1: [1.0, 2.35], og2: [2.0, 3.35], sg: [3.0, 4.5], glanz: [4.7, 5.5, 7.4], schwenk: 4.4, fertig: 7.6 };
function wachse(gr, basis, s) { const k = Math.max(s, 0.0008); gr.visible = s > 0.0008; gr.scale.y = k; gr.position.y = basis * (1 - k); }
function zustand(t, ohneUi = false) {
  const s = [glatt(...ABLAUF.eg, t), glatt(...ABLAUF.og1, t), glatt(...ABLAUF.og2, t)];
  for (let i = 0; i < 3; i++) wachse(G[i], BASIS[i], s[i]);
  const sg = raus(...ABLAUF.sg, t); G[3].visible = sg > 0; G[3].position.y = 4.2 * (1 - sg);
  if (kontakt) kontakt.material.opacity = s[0];
  absteckung.userData.setze(1 - glatt(0.3, 1.6, t));
  // Freie Wohnungen: kurz kräftig, dann dezent
  const [g0, g1, g2] = ABLAUF.glanz; const auf = raus(g0, g1, t), ab = glatt(g1, g2, t);
  const deck = auf * (0.5 - 0.36 * ab), kante = auf * (0.95 - 0.5 * ab);
  for (const w of FREI) { w.overlay.visible = deck > 0.003; w.overlay.material.opacity = deck; w.umriss.visible = kante > 0.003; w.umriss.material.opacity = kante; }
  if (!ohneUi) hinweis.classList.toggle('an', t >= g0 + 0.3);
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
  const ramp = SOFORT ? 1 : glatt(ABLAUF.schwenk, ABLAUF.schwenk + 3, zeit);
  return R.L.phi + (RUHIG ? 0 : 0.18 * Math.sin(schwenkZeit * 2 * Math.PI / 46) * ramp) + versatz;
}
leinwand.addEventListener('pointerdown', (e) => { if (e.button > 0) return; zieht = true; zx = e.clientX; tempo = 0; try { leinwand.setPointerCapture(e.pointerId); } catch {} starte(); });
leinwand.addEventListener('pointermove', (e) => { if (!zieht) return; const dx = e.clientX - zx; zx = e.clientX; const d = -dx * 0.0042; versatz = THREE.MathUtils.clamp(versatz + d, -0.75, 0.75); tempo = d * 60; if (RUHIG) zeichne(); });
const loslassen = () => { zieht = false; };
leinwand.addEventListener('pointerup', loslassen); leinwand.addEventListener('pointercancel', loslassen);

// ------------------------------------------------------------------ Schleife (pausiert außerhalb des Bildes, im Hintergrund, bei reduzierter Bewegung)
let bereit = false, laeuft = false, imBild = true, sichtbar = document.visibilityState !== 'hidden', letzte = 0, bilder = 0, tFps = 0;
window.__stats = {};
function zeichne() {
  setzeKamera(winkel()); himmel.position.copy(camera.position);
  renderer.render(scene, camera);
}
const brauchtBewegung = () => !RUHIG || zieht || Math.abs(tempo) > 0.002;
function starte() { if (!laeuft && bereit && imBild && sichtbar && brauchtBewegung()) { laeuft = true; letzte = performance.now(); requestAnimationFrame(schleife); } }
function schleife(now) {
  if (!(bereit && imBild && sichtbar && brauchtBewegung())) { laeuft = false; return; }
  const dt = Math.min(0.25, (now - letzte) / 1000); letzte = now;
  if (!SOFORT && zeit < ABLAUF.fertig + 1) { zeit += dt; zustand(zeit); if (zeit >= ABLAUF.fertig) window.__fertig = true; }
  if (!RUHIG) schwenkZeit += dt * (SOFORT ? 1 : glatt(ABLAUF.schwenk, ABLAUF.schwenk + 3, zeit));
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

// ------------------------------------------------------------------ Start: Texturen da → Shader vorbereiten → einblenden → Aufbau
Promise.all([haus.bereit, grund.bereit]).then(async () => {
  zustand(99, true); for (const w of FREI) { w.overlay.visible = w.umriss.visible = true; } absteckung.visible = true; setzeKamera(R.L.phi);   // Endzustand nur zum Vorbereiten der Shader
  try { if (renderer.compileAsync) await renderer.compileAsync(scene, camera); else renderer.compile(scene, camera); } catch {}
  zustand(SOFORT ? 99 : 0);
  if (SOFORT) hinweis.classList.add('an');
  bereit = true; zeichne();
  requestAnimationFrame(() => {
    leinwand.classList.add('an');
    if (FOTO || RUHIG || SOFORT) { zeichne(); setTimeout(() => { window.__fertig = true; }, 900); }
    if (FOTO) return;
    setTimeout(starte, SOFORT ? 0 : 650);
  });
});

window.__v13 = { haus, renderer, camera, scene, zustand, rahmen, R, LAYOUT, setzeZeit: (t) => { zeit = t; zustand(t); zeichne(); } };
