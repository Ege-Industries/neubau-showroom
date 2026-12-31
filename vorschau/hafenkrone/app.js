// Turm-Explorer: Turm mit Etagenwahl → Wohnung von oben → Räume auf Augenhöhe.
// Gibt es Fotos (fotos.js), zeigt die Seite Fotos mit Markierungen darüber, sonst die 3D-Ansicht.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Pass } from 'three/addons/postprocessing/Pass.js';
import { baueWelt, STADT_MATS } from './welt.js';
import { bauePanorama } from './panorama.js';
import { baueWohnung, materialien } from './wohnung.js';
import { ladeGehflaeche } from './begehen.js';

const P = window.PROJEKT, T = window.TURM, TY = window.TYPEN, WL = window.WOHNUNGEN, FO = window.FOTOS || {};
const $ = s => document.querySelector(s);
const V3 = THREE.Vector3;
const handy = () => innerWidth < 760;
const touchGeraet = matchMedia('(hover: none)').matches;
const preisTxt = p => p >= 1e6 ? (p / 1e6).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' Mio. €' : p.toLocaleString('de-DE') + ' €';
const m2 = n => Math.round(n).toLocaleString('de-DE') + ' m²';
const STATUS = { frei: 'Frei', reserviert: 'Reserviert', verkauft: 'Verkauft' };
const wohnungAuf = f => WL.find(w => w.etage === f);
// bei Aufnahmen (S.manuell) zählt die Bildzeit, nicht die echte Zeit
const warte = ms => new Promise(r => { if (!(typeof S !== 'undefined' && S.manuell)) return setTimeout(r, ms); const ziel = S.uhr + ms, f = () => (!S.manuell || S.uhr >= ziel) ? r() : setTimeout(f, 4); f(); });
const turmFotoAn = () => !!(FO.turm && FO.turm.bild);
const planFoto = typ => (!P.grundriss3d && FO.plan && FO.plan[typ] && FO.plan[typ].bild) ? FO.plan[typ] : null;
// Schalter aus daten.js: abgeschaltete Teile einfach aus den Daten nehmen
// P.fotoTypen: Wohnungstypen, die schon echte Raumfotos und KI-Clips haben (Ege 17.11.: Residenz A) – die behalten Fotos und Video-Gänge
const fotoTyp = k => (P.fotoTypen || []).includes(k);
for (const [k, t] of Object.entries(TY)) {
  if (P.videos === false) { delete t.fuehrung; t.raeume.forEach(r => delete r.flug); }
  if (P.welten === false) t.raeume.forEach(r => delete r.welt);
  if (P.raumvideos === false && !fotoTyp(k)) delete t.wege;
}
// Alles live aus dem 3D-Modell (Ege 06.11.: „erst alles in 3D so gut wie es geht, dann Genjutsu“): keine Fotos, Videos, Welten
if (P.nur3d) {
  document.getElementById('rAnsicht').remove(); document.body.appendChild(Object.assign(document.createElement('button'), { id: 'rAnsicht', hidden: true }));
  if (!P.turmFoto) delete FO.turm; delete FO.plan;   // P.turmFoto: Startansicht als echtes Foto (Ege 17.11.: „Anfang sieht zu spielerisch aus“)
  for (const [k, t] of Object.entries(TY)) { const f = fotoTyp(k); if (!f) delete t.wege; delete t.fuehrung; t.raeume.forEach(r => { if (!f) delete r.bild; delete r.flug; delete r.welt; }); }
}

// ---------- Texte aus den Daten
$('#mono').textContent = $('#lMono').textContent = P.monogramm;
$('#pname').textContent = P.name; $('#port').textContent = ' · ' + P.ort;
$('#navCta').innerHTML = `<span class="lang">${P.cta}</span><span class="kurz">${P.ctaKurz || 'Termin'}</span>`; $('#fuss').textContent = P.fussnote;
$('#hinweisText').textContent = touchGeraet ? P.hinweisTouch : P.hinweis;
document.title = P.name.charAt(0) + P.name.slice(1).toLowerCase() + ' · Wohnungen';

// ---------- Grafik
const canvas = $('#gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: false });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setClearColor(0x000000, 0);

const scene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(24, 1, 0.1, 6000);
const W0 = baueWelt(renderer, T); scene.add(W0.welt);
const TU = W0.turm;
const PANO = bauePanorama(renderer, P.ausblickFotos || [], innerWidth < 760); W0.welt.add(PANO.mesh);   // echtes Panoramafoto vor den Fenstern
const envRaum = W0.pm.fromScene(new RoomEnvironment(), 0.04).texture;
const hemi = new THREE.HemisphereLight('#c8dbf2', '#3a3027', 0.5); scene.add(hemi);
const sonne = new THREE.DirectionalLight('#ffe4c8', 0.6); sonne.position.set(-200, 300, 400); scene.add(sonne, sonne.target);
sonne.shadow.mapSize.set(2048, 2048); sonne.shadow.bias = -0.0003; sonne.shadow.normalBias = 0.03;

// Tiefenpuffer-Genauigkeit: Ein Bereich von 10 cm bis 6 km ist zu grob (Flächen flackern bei Bewegung).
// Darum zuerst die Umgebung mit eigener Kamera (near 4 m), dann Tiefe löschen und die Wohnung mit near 8 cm darüber.
const camFern = new THREE.PerspectiveCamera();
class Stufen extends Pass {
  constructor() { super(); this.needsSwap = false; }
  render(r, writeBuffer, readBuffer) {
    const ac = r.autoClear; r.autoClear = false;
    r.setRenderTarget(this.renderToScreen ? null : readBuffer); r.clear();
    camFern.copy(cam); camFern.near = 4; camFern.far = 9000; camFern.updateProjectionMatrix();
    const wb = S.wb, wv = !!(wb && wb.group.visible);
    if (wb) wb.group.visible = false;
    r.render(scene, camFern);
    if (wb) wb.group.visible = wv;
    if (wv) { r.clearDepth(); const w = W0.welt.visible; W0.welt.visible = false; r.render(scene, cam); W0.welt.visible = w; }
    r.autoClear = ac;
  }
}
// Nachbearbeitung nur in der Raumansicht: weiche Verschattung in Ecken (GTAO, nicht am Handy) und Glühen der Lampen
const PP = (() => {
  // MSAA im Zwischenbild, sonst hat die Nachbearbeitung keine Kantenglättung (Treppen, flimmernde Kanten)
  const c = new EffectComposer(renderer, new THREE.WebGLRenderTarget(800, 450, { type: THREE.HalfFloatType, samples: 4 })); c.addPass(new Stufen());
  let ao = null;
  if (P.verschattung) {   // GTAO aus: machte Punktmuster an dünnen Teilen (Fernseher, Blätter, Sofa)
    ao = new GTAOPass(scene, cam, 800, 450);
    ao.updateGtaoMaterial({ radius: 0.45, distanceExponent: 1.4, thickness: 1.2, scale: 1.25, samples: 12, distanceFallOff: 1 });
    ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
    ao.blendIntensity = 1.0;
    // Glas, Vorhänge, Himmel und Lichteffekte nicht verschatten
    const u = ao._overrideVisibility ? '_' : '', ov = ao[u + 'overrideVisibility'].bind(ao), rv = ao[u + 'restoreVisibility'].bind(ao), weg = [];
    ao[u + 'overrideVisibility'] = () => { ov(); scene.traverse(o => { if (o.isMesh && o.visible && ((o.material && o.material.transparent) || o.userData.keinAO || o.isInstancedMesh)) { o.visible = false; weg.push(o); } }); };
    ao[u + 'restoreVisibility'] = () => { rv(); weg.forEach(o => { o.visible = true; }); weg.length = 0; };
    c.addPass(ao);
  }
  const bloom = new UnrealBloomPass(new THREE.Vector2(400, 225), 0.45, 0.45, 2.4); c.addPass(bloom);
  c.addPass(new OutputPass());
  return { c, ao, bloom, an: P.nachbearbeitung !== false };
})();

// ---------- Zustand
const S = {
  modus: 'turm', w: null, wb: null, raum: null, busy: false, hover: null, ref: false,
  cam: { pos: new V3(), ziel: new V3(), fov: 24 },
  sel: 0, selZiel: 0, maus: new THREE.Vector2(), mausGl: new THREE.Vector2(),
  planDreh: 0, planNeig: 0, planZug: 0, blickYaw: 0, blickPitch: 0, ziehen: null, t0: performance.now(), raumT: 0, foto: false,
  // gedämpfte Eingaben und Leben in der Szene
  mausW: new THREE.Vector2(),            // Maus am Turm, weich nachgeführt
  planV: 0, planAuto: 0,                 // Grundriss: Drehschwung nach dem Loslassen, langsames Weiterdrehen (läuft weich an)
  planZoom: 1, planZoomIst: 1,           // Grundriss: Mausrad mit Grenzen, weich nachgeführt
  blickYawIst: 0, blickPitchIst: 0,      // Raum: Umsehen, weich nachgeführt
  hell: 1,                               // Helligkeit beim Start (Szene geht auf)
  raumSchnitt: false,                    // Raum über Schwarz betreten: Kamera gleitet beim Aufblenden schon
  still: false,                          // true = kein Gleiten/Schweben (für Vorlagen-Aufnahmen)
};
const cache = {};
function wohnungBau(typ) {
  if (!cache[typ]) {
    const wb = baueWohnung(TY[typ]); wb.sonne = TY[typ].sonne; wb.group.visible = false; scene.add(wb.group);
    cache[typ] = wb;
  }
  return cache[typ];
}

// ---------- Bildausschnitt: Flächen, die von Leisten verdeckt sind, aus der Mitte nehmen
function raender() {
  const h = handy();
  if (S.ref) return S.modus === 'turm' ? { o: 70, u: 60, r: 0 } : { o: 0, u: 0, r: 0 };
  if (S.modus === 'turm') return { o: h ? 60 : 70, u: h ? 150 : 60, r: 0 };
  if (S.modus === 'plan') return h ? { o: 56, u: Math.round(innerHeight * 0.5), r: 0 } : { o: 64, u: 24, r: 400 };
  return { o: 0, u: h ? 110 : 0, r: 0 };
}
function ansicht() {
  const w = innerWidth, h = innerHeight, r = raender();
  renderer.setSize(w, h, false);
  PP.c.setPixelRatio(Math.min(devicePixelRatio, touchGeraet ? 1.5 : 2)); PP.c.setSize(w, h);
  cam.aspect = w / h; cam.setViewOffset(w, h, r.r / 2, (r.u - r.o) / 2, w, h); cam.updateProjectionMatrix();
  layoutFotos();
}
const tanH = fov => Math.tan(fov * Math.PI / 360);

function turmPose() {
  const r = raender(), frei = (innerHeight - r.o - r.u) / innerHeight;
  const hoch = TU.hoehe / (frei * 0.86), breit = (TU.W + 30) / (innerWidth / innerHeight) / 0.92;
  const fov = 24, need = Math.max(hoch, breit), dist = need / 2 / tanH(fov);
  return { pos: new V3(0, 18, dist), ziel: new V3(0, TU.hoehe * 0.5 + 2, 0), fov };
}
function zoomPose(f) {
  // Schub auf die Etage: etwa 1,4-fach, Blick fast genau auf die Etage
  const h = turmPose(), y = TU.fy(f) + T.eh / 2, p = new V3(0, y, 0);
  return { pos: h.pos.clone().lerp(p, 0.36), ziel: h.ziel.clone().lerp(p, 0.8), fov: h.fov };
}
function isoPose(wb, f, extra = 0, weit = 1) {
  const r = raender(), c = new V3(0, TU.fy(f) + 0.9, 0);
  const rad = 0.5 * Math.hypot(wb.UW, wb.UD), fov = 30;
  const fh = (innerHeight - r.o - r.u) / innerHeight, fw = (innerWidth - r.r) / innerWidth;
  const fovH = Math.atan(tanH(fov) * cam.aspect) * 2;
  const dist = Math.max(rad / tanH(fov) / fh, rad / Math.tan(fovH / 2) / fw) * 0.86 * weit;
  const az = Math.PI + 0.42 + extra, el = 0.92;
  return { pos: new V3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(dist).add(c), ziel: c, fov };
}
function raumPose(r, zurueck = 0) {
  const g = S.wb.group, pos = g.localToWorld(r.blick.pos.clone()), ziel = g.localToWorld(r.blick.ziel.clone());
  // kleine Räume (Bäder, Ankleiden) mit Weitwinkel wie in der Immobilienfotografie, sonst sieht man nur eine Wand; `weit` in daten.js = halber Bildwinkel
  const eng = r.weit || (r.art === 'bad' || r.art === 'ankleide' ? 46 : 0);
  const halb = (P.nur3d ? (eng || 39) : r.flaeche < 16 ? 43 : 36) * Math.PI / 180;
  const fovV = THREE.MathUtils.clamp(2 * Math.atan(Math.tan(halb) / cam.aspect) * 180 / Math.PI, 48, P.nur3d ? (eng ? 86 : 80) : 86);
  if (zurueck) pos.add(pos.clone().sub(ziel).setY(0).normalize().multiplyScalar(-zurueck));
  return { pos, ziel, fov: fovV };
}
function setCam(p) { S.cam.pos.copy(p.pos); S.cam.ziel.copy(p.ziel); S.cam.fov = p.fov; }

// ---------- Foto-Ebenen: Bild einpassen, Punkte in Bildkoordinaten (0..1)
function passe(el, art, b) {
  const img = el.querySelector('img'), a = (img.naturalWidth / img.naturalHeight) || 16 / 9;
  let bw, bh; if ((art === 'cover') === (b.w / b.h > a)) { bw = b.w; bh = b.w / a; } else { bh = b.h; bw = b.h * a; }
  Object.assign(el.querySelector('.rahmen').style, { left: b.x + (b.w - bw) / 2 + 'px', top: b.y + (b.h - bh) / 2 + 'px', width: bw + 'px', height: bh + 'px' });
}
function layoutFotos() {
  if (turmFotoAn()) passe($('#turmfoto'), 'cover', { x: 0, y: 0, w: innerWidth, h: innerHeight });
  if (S.w && planFoto(S.w.typ)) passe($('#planfoto'), 'contain', handy() ? { x: 0, y: 50, w: innerWidth, h: innerHeight * 0.5 - 50 } : { x: 0, y: 56, w: innerWidth - 370, h: innerHeight - 70 });
}
function inPoly(u, v, poly) {
  let drin = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > v) !== (yj > v) && u < (xj - xi) * (v - yi) / (yj - yi) + xi) drin = !drin;
  }
  return drin;
}
function zuBild(el, x, y) { const r = el.querySelector('.rahmen').getBoundingClientRect(); return [(x - r.left) / r.width, (y - r.top) / r.height]; }
function vonBild(el, u, v) { const r = el.querySelector('.rahmen').getBoundingClientRect(); return [r.left + u * r.width, r.top + v * r.height]; }
function etagenPoly(f) { return FO.turm && FO.turm.etagen && FO.turm.etagen[f]; }
function zoomEbene(el, uv, s, ms) {
  const r = el.querySelector('.rahmen');
  r.style.transition = ms ? `transform ${ms}ms cubic-bezier(.45,0,.2,1)` : 'none';
  if (uv) r.style.transformOrigin = `${uv[0] * 100}% ${uv[1] * 100}%`;
  r.style.transform = s === 1 ? '' : `scale(${s})`;
  return warte(ms);
}
function mitte(poly) { let u = 0, v = 0; poly.forEach(p => { u += p[0]; v += p[1]; }); return [u / poly.length, v / poly.length]; }

// ---------- Bewegungen
const tweens = [];
// Kurven: „ein“ = wird schneller (in den Schnitt hinein), „aus/roll“ = langes Ausrollen (nach dem Schnitt), „io/quart“ = beides weich
const ease = {
  io: t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2, aus: t => 1 - Math.pow(1 - t, 3), ein: t => t * t * t,
  quart: t => t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2,
  roll: t => 1 - Math.pow(1 - t, 5),                      // kommt schnell an und rollt sehr lange aus
  sinus: t => 0.5 - Math.cos(Math.PI * t) / 2,
  an: t => t * t,                                         // beschleunigt sofort sichtbar (in den Schnitt hinein)
};
function tween(ms, upd, e = ease.io) {
  let tw; const p = new Promise(res => { tw = { t: 0, ms, upd, e, res }; tweens.push(tw); });
  p.stop = () => { const i = tweens.indexOf(tw); if (i >= 0) tweens.splice(i, 1); p.abgebrochen = true; tw.res(); };
  return p;
}
// Kamerafahrt zur Pose z. Es läuft immer nur eine: eine neue bricht die alte ab (z. B. Klick während des Ausrollens).
// bogen = die Kamera schwenkt um ihr Blickziel herum (Kreisbogen) statt auf gerader Linie zu fahren.
function kameraFahrt(z, ms, e, bogen = false) {
  if (S.camTw) S.camTw.stop();
  const a = { pos: S.cam.pos.clone(), ziel: S.cam.ziel.clone(), fov: S.cam.fov };
  const sa = new THREE.Spherical().setFromVector3(a.pos.clone().sub(a.ziel)), sz = new THREE.Spherical().setFromVector3(z.pos.clone().sub(z.ziel));
  const dth = winkelDiff(sa.theta, sz.theta), sp = new THREE.Spherical(), v = new V3();
  const tw = tween(ms, k => {
    S.cam.ziel.lerpVectors(a.ziel, z.ziel, k); S.cam.fov = a.fov + (z.fov - a.fov) * k;
    if (bogen) { sp.set(sa.radius + (sz.radius - sa.radius) * k, sa.phi + (sz.phi - sa.phi) * k, sa.theta + dth * k); S.cam.pos.copy(S.cam.ziel).add(v.setFromSpherical(sp)); }
    else S.cam.pos.lerpVectors(a.pos, z.pos, k);
  }, e);
  S.camTw = tw; tw.then(() => { if (S.camTw === tw) S.camTw = null; });
  return tw;
}
// Schwarzblende wie ein Filmschnitt. Mit Titel steht im Schwarz kurz, wohin es geht (Etage/Wohnung oder Raum).
function blende(an, ms, titel) {
  const b = $('#blende'), bt = $('#bTitel');
  if (an) { bt.style.opacity = 0; $('#bKlein').textContent = titel ? titel[0] : ''; $('#bGross').textContent = titel ? titel[1] : ''; }
  const hat = !!$('#bGross').textContent;
  return tween(ms, k => {
    b.style.opacity = an ? k : 1 - k;
    if (hat && an) { const o = weich(0.5, 1, k); bt.style.opacity = o; bt.style.transform = `translateY(${((1 - o) * 10).toFixed(2)}px)`; }
    if (hat && !an) { bt.style.opacity = 1 - weich(0, 0.42, k); bt.style.transform = `translateY(${(-k * 8).toFixed(2)}px)`; }   // Titel ist weg, bevor das Bild durchscheint
  }, ease.sinus);
}

// Licht der Raumansicht (Abend: warme Lampen innen, kühles Restlicht von draußen); zum Feineinstellen über APP.LICHT
const LICHT = { punkt: 3.6, env: 0.2, exp: 0.95, hemi: 0.3, sonne: 0.45, sonneFarbe: '#a9bde6' };

// ---------- Ansichten umschalten
function setModus(m) {
  S.modus = m; document.body.dataset.modus = m;
  W0.welt.visible = m !== 'plan';
  TU.group.visible = m === 'turm';
  for (const k in cache) cache[k].group.visible = cache[k] === S.wb && m !== 'turm';
  const wb = S.wb;
  if (wb) {
    wb.decke.visible = wb.balkon.visible = wb.deko.visible = m === 'raum';
    wb.group.traverse(o => { const l = o.userData.laub; if (l) o.visible = (l === 'grob') === (m === 'plan'); });
    wb.lichter.forEach(L => { L.intensity = L.userData.basis * (m === 'raum' ? LICHT.punkt : P.grundriss3d ? 2.6 : 1.1); });
    if (m !== 'turm') sonneAuf(wb, m);
    waendeSchneiden(wb, m === 'plan' && P.grundriss3d);
  }
  const sky = P.ausblick === 'skyline' && m === 'raum';   // Skyline wie in Dubai statt der Stadt am Fluss (skyline.js)
  W0.skyline.group.visible = sky; W0.stadtNah.visible = W0.boden.visible = !sky; W0.gegenueber.visible = m === 'raum' && !sky;
  STADT_MATS.forEach(mt => { mt.uniforms.nebel.value.set(m === 'raum' ? '#22324d' : '#6f86a6'); mt.uniforms.basis.value = m === 'raum' ? 0.3 : 0.7; });
  // Himmel: in der Raumansicht späte blaue Stunde (dunkler, Wolken gedämpft)
  const hu = W0.himmel.material.uniforms, nacht = m === 'raum';
  hu.oben.value.set(nacht ? '#0a1530' : '#132a52'); hu.mitte.value.set(nacht ? '#1d3b6e' : '#2c5287'); hu.hor.value.set(nacht ? '#6f8fb8' : '#93abc9'); hu.glut.value.set(nacht ? '#ff9a66' : '#ffa577'); hu.hell.value = nacht ? 0.42 : 0.55; hu.gs.value = sky ? 0.6 : 0.28;
  scene.environment = m === 'turm' ? W0.envHimmel : envRaum;
  scene.environmentIntensity = m === 'turm' ? 1 : m === 'plan' ? (P.grundriss3d ? 0.3 : 0.55) : LICHT.env;
  S.expBasis = m === 'raum' ? LICHT.exp : 1; renderer.toneMappingExposure = S.expBasis * S.hell;
  hemi.color.set(m === 'raum' ? '#ffe0bf' : '#c8dbf2'); hemi.groundColor.set(m === 'raum' ? '#7a5a40' : '#3a3027');
  hemi.intensity = m === 'turm' ? 0.5 : m === 'plan' ? (P.grundriss3d ? 0.28 : 0.6) : LICHT.hemi;
  sonne.castShadow = m === 'plan';
  sonne.intensity = m === 'turm' ? 0.6 : m === 'plan' ? (P.grundriss3d ? 1.0 : 2.4) : LICHT.sonne;
  sonne.color.set(m === 'raum' ? LICHT.sonneFarbe : m === 'plan' && P.grundriss3d ? '#b9c9ea' : '#ffe4c8');   // Grundriss: Abend, kühles Restlicht, warme Lampen
  if (m === 'turm') { sonne.position.set(-200, 300, 400); sonne.target.position.set(0, 50, 0); }
  // Foto-Ebenen
  $('#turmfoto').classList.toggle('an', m === 'turm' && turmFotoAn() && !S.ref);
  const pf = m === 'plan' && S.w && !S.ref && planFoto(S.w.typ);
  document.body.classList.toggle('planfoto', !!pf);
  if (pf) { const img = $('#planfoto img'); if (img.getAttribute('src') !== pf.bild) img.src = pf.bild; }
  if (!document.body.classList.contains('flug')) $('#planfoto').classList.toggle('an', !!pf);
  ansicht();
}
// Grundriss als Puppenhaus: Wände und Glas auf Hüfthöhe abschneiden, damit man von jeder Seite hineinsieht
function waendeSchneiden(wb, an, h = 1.2) {
  for (const w of wb.hohe || []) {
    const top = an ? Math.min(w.y1, h - (w.tiefer || 0)) : w.y1;
    w.m.visible = top > w.y0 + 0.01;
    if (w.m.visible) { w.m.scale.y = (top - w.y0) / (w.y1 - w.y0); w.m.position.y = w.y0 + (top - w.y0) / 2; }
  }
}
// Wände weich hoch- oder herunterfahren (Puppenhaus öffnet/schließt sich)
const WAND = { offen: 1.2, zu: 3.0 };
function waendeFahrt(wb, von, nach, ms, e = ease.io) {
  if (S.wandTw) S.wandTw.stop();
  waendeSchneiden(wb, true, von);
  const tw = tween(ms, k => waendeSchneiden(wb, true, von + (nach - von) * k), e);
  S.wandTw = tw; tw.then(() => { if (S.wandTw === tw) S.wandTw = null; });
  return tw;
}
function sonneAuf(wb, m = 'plan') {
  const c = wb.group.getWorldPosition(new V3()); const s = Math.max(wb.UW, wb.UD) / 2 + 3;
  const d = m === 'raum' && wb.sonne ? new V3(...wb.sonne) : new V3(-9, 20, 12);
  sonne.position.copy(c).add(d); sonne.target.position.copy(c);
  Object.assign(sonne.shadow.camera, { left: -s, right: s, top: s, bottom: -s, near: 1, far: 70 }); sonne.shadow.camera.updateProjectionMatrix();
}
// verdeckt ein Foto die ganze 3D-Ansicht?
const verdeckt = () => !S.ref && ((S.modus === 'turm' && turmFotoAn()) || (S.modus === 'plan' && S.w && planFoto(S.w.typ)) || (S.modus === 'raum' && S.foto && !S.fliegt));

// ---------- Etage markieren
function markiere(f, an) {
  if (f != null) {
    TU.uni.uSel.value = f; TU.rahmen.position.y = TU.fy(f) + 0.16; TU.rahmen.visible = true;
    const p = etagenPoly(f); if (p) $('#etgPoly').setAttribute('points', p.map(q => q.join(',')).join(' '));
  }
  S.selZiel = an ? 1 : 0;
}
function chip(elm, w) { elm.className = 'chip ' + w.status; elm.textContent = w.status === 'frei' ? 'Frei · ab ' + preisTxt(w.preis) : STATUS[w.status]; }
function kurz(w) { const t = TY[w.typ], wb = wohnungBau(w.typ); return `${zahl(t, 'schlaf')} Schlafzimmer · ${zahl(t, 'bad')} Bäder · ${m2(wb.flaeche)}`; }
const zahl = (t, art) => t.raeume.filter(r => r.art === art).length;
function etgTxt(f) { return f === T.etagen ? 'PH' : String(f); }

// Anker rechts neben der Etage (Bildschirmkoordinaten)
function etagenAnker(f, rechts = true) {
  const p = turmFotoAn() && etagenPoly(f);
  if (p) {
    const us = p.map(q => q[0]), vs = p.map(q => q[1]);
    return vonBild($('#turmfoto'), rechts ? Math.max(...us) : Math.min(...us), (Math.min(...vs) + Math.max(...vs)) / 2);
  }
  const a = new V3((rechts ? 1 : -1) * (TU.W / 2 + 1.3), TU.fy(f) + T.eh / 2, TU.D / 2 + 1.1).project(cam);
  return [(a.x + 1) / 2 * innerWidth, (1 - a.y) / 2 * innerHeight];
}
function zeigeTip(f, x, y) {
  const w = wohnungAuf(f); if (!w) return verbergeTip();
  const neu = S.hover == null;   // erste Anzeige: Karte direkt an ihren Platz, danach gleitet sie von Etage zu Etage
  S.hover = f; markiere(f, true);
  $('#tEtg').textContent = etgTxt(f); $('#tName').textContent = TY[w.typ].name; $('#tWerte').textContent = kurz(w); chip($('#tChip'), w);
  const [ax, ay] = etagenAnker(f);
  const tip = $('#tip'), tw = tip.offsetWidth, th = tip.offsetHeight;
  let tx = ax + 46;
  if (tx + tw > innerWidth - 16) tx = Math.max(16, etagenAnker(f, false)[0] - tw - 46);
  const ty = Math.max(70, Math.min(innerHeight - th - 70, ay - th / 2));
  if (neu) tip.style.transition = 'none';
  tip.style.left = tx + 'px'; tip.style.top = ty + 'px';
  if (neu) { void tip.offsetWidth; tip.style.transition = ''; }
  tip.style.transform = 'none';
  const px = x ?? ax - 30, py = y ?? ay;
  Object.assign($('#punkt').style, { left: px + 'px', top: py + 'px', opacity: 1 });
  const lx = tx, ly = ty + th / 2, len = Math.hypot(lx - px, ly - py), ang = Math.atan2(ly - py, lx - px);
  Object.assign($('#linie').style, { left: px + 'px', top: py + 'px', width: len + 'px', transform: `rotate(${ang}rad)`, opacity: 1 });
  tip.style.opacity = handy() ? 0 : 1;
  canvas.style.cursor = $('#turmfoto').style.cursor = 'pointer';
}
function tipAus() { $('#tip').style.opacity = $('#punkt').style.opacity = $('#linie').style.opacity = 0; $('#tip').style.transform = ''; }
function verbergeTip() {
  S.hover = null; markiere(null, false);
  tipAus(); canvas.style.cursor = $('#turmfoto').style.cursor = '';
}
function zeigeKarte(f) {
  const w = wohnungAuf(f); if (!w) return;
  zeigeTip(f, null, null); $('#tip').style.opacity = 0; $('#linie').style.opacity = 0;
  $('#kEtg').textContent = etgTxt(f); $('#kName').textContent = TY[w.typ].name; $('#kWerte').textContent = kurz(w); chip($('#kChip'), w);
  $('#karte').classList.add('auf'); $('#kGo').onclick = () => zuWohnung(w);
  const L = $('#leiste'), r = L.getBoundingClientRect(), k = (T.etagen - f) / (T.etagen - T.erste);
  L.querySelector('span').textContent = etgTxt(f); L.querySelector('span').style.top = L.querySelector('em').style.top = (k * r.height) + 'px';
  L.querySelector('span').style.opacity = L.querySelector('em').style.opacity = 1;
}

// ---------- Seitenleiste, Punkte, Raumleiste
function fuellePanel(w, wb) {
  const t = TY[w.typ];
  $('#pEyebrow').textContent = (w.etage === T.etagen ? 'Oberste Etage' : w.etage + '. Etage') + ' · ' + STATUS[w.status];
  $('#pName').textContent = t.name;
  $('#pWerte').innerHTML = `<div><b>${zahl(t, 'schlaf')}</b><span>Schlafzimmer</span></div><div><b>${zahl(t, 'bad')}</b><span>Bäder</span></div><div><b>${Math.round(wb.flaeche)}</b><span>m²</span></div>`;
  $('#pPreis').textContent = preisTxt(w.preis);
  $('#pText').textContent = t.text + (wb.terrasse ? ` Terrasse ${m2(wb.terrasse)}.` : '');
  const box = $('#pRaeume'); box.innerHTML = '';
  for (const id of t.rundgang) {
    const r = wb.raeume.find(r => r.id === id), b = document.createElement('button');
    b.innerHTML = `${r.name}<span>→</span>`; b.onclick = () => zuRaum(id); box.appendChild(b);
    // Raum in der Liste überfahren = sein Punkt im Modell meldet sich
    const heiss = an => { const p = document.querySelector(`.pin[data-id="${id}"]`); if (p) p.classList.toggle('heiss', an); };
    b.onmouseenter = () => heiss(true); b.onmouseleave = () => heiss(false);
  }
  $('#pFuehrung').style.display = t.rundgang && t.rundgang.length > 1 ? '' : 'none';
  // Punkte für die 3D-Ansicht
  const pins = $('#pins'); pins.innerHTML = '';
  for (const [nr, id] of t.rundgang.entries()) {
    const r = wb.raeume.find(r => r.id === id), p = document.createElement('button');
    p.className = 'pin'; p.dataset.id = id; p.style.setProperty('--i', nr); p.innerHTML = `<b>${r.name.toUpperCase()}</b><i></i>`; p.onclick = () => { if (S.pinGezogen) { S.pinGezogen = false; return; } zuRaum(id); }; pins.appendChild(p);
  }
  // Punkte auf dem Grundriss-Foto
  const pf = planFoto(w.typ), pk = $('#planfoto .punkte'); pk.innerHTML = '';
  if (pf) for (const id of t.rundgang) {
    const r = wb.raeume.find(r => r.id === id), uv = pf.punkte && pf.punkte[id]; if (!uv) continue;
    const p = document.createElement('button'); p.className = 'pk'; p.style.left = uv[0] * 100 + '%'; p.style.top = uv[1] * 100 + '%';
    p.innerHTML = `<b>${r.name.toUpperCase()}</b><i></i>`; p.onclick = () => zuRaum(id); pk.appendChild(p);
  }
}
const fotoBox = $('#foto'), fotoImgs = [...document.querySelectorAll('#foto img')];
function bildVon(id) { return (TY[S.w.typ].raeume.find(q => q.id === id) || {}).bild; }
function vorladen(typ) { for (const r of TY[typ].raeume) { if (r.bild) { const i = new Image(); i.src = r.bild; } if (r.flug) fetch(r.flug).catch(() => {}); } const pf = planFoto(typ); if (pf) { const i = new Image(); i.src = pf.bild; } }
// zeigt das Raumfoto (Überblendung zwischen zwei Bildern); fertig, wenn das Bild geladen ist
function zeigeFoto(id) {
  const b = bildVon(id); S.foto = !!b && S.fotoWunsch !== false;
  const hatWelt = !!(TY[S.w.typ].raeume.find(q => q.id === id) || {}).welt;
  $('#rAnsicht').style.display = b && !hatWelt && P.raum3d !== false ? '' : 'none'; $('#rAnsicht').textContent = S.foto ? '3D' : 'Foto';
  if (!S.foto) { fotoBox.classList.remove('an'); fotoImgs.forEach(i => i.classList.remove('sicht')); return Promise.resolve(); }
  const r = TY[S.w.typ].raeume.find(q => q.id === id);
  const alt = fotoImgs.find(i => i.classList.contains('sicht')), neu = fotoImgs.find(i => i !== alt) || fotoImgs[0];
  neu.style.objectPosition = r.bildPos || '50% 50%';
  return new Promise(res => {
    const los = () => { neu.classList.remove('sicht'); void neu.offsetWidth; neu.classList.add('sicht'); if (alt && alt !== neu) alt.classList.remove('sicht'); fotoBox.classList.add('an'); res(); };
    if (neu.getAttribute('src') === b && neu.complete) los(); else { neu.onload = neu.onerror = los; neu.src = b; }
  });
}
function fuelleRaum(r) {
  const w = S.w, t = TY[w.typ];
  $('#rEtg').textContent = (w.etage === T.etagen ? 'OBERSTE ETAGE' : w.etage + '. ETAGE') + ' · ' + t.name.toUpperCase();
  const rn = $('#rName'), sichtbar = S.modus === 'raum' && +($('#blende').style.opacity || 0) < 0.5;
  clearTimeout(S.nameT);
  if (rn.textContent !== r.name && rn.textContent && sichtbar) {   // sichtbarer Wechsel: alter Name geht, neuer kommt
    rn.parentElement.classList.add('wechsel');
    S.nameT = setTimeout(() => { rn.textContent = r.name; rn.parentElement.classList.remove('wechsel'); }, 330);
  } else { rn.textContent = r.name; rn.parentElement.classList.remove('wechsel'); }
  const box = $('#rTabs'), schluessel = w.typ + ':' + w.etage;
  if (box.dataset.fuer !== schluessel) {
    box.innerHTML = ''; box.dataset.fuer = schluessel;
    for (const id of t.rundgang) {
      const x = S.wb.raeume.find(q => q.id === id), b = document.createElement('button');
      b.textContent = x.name; b.dataset.id = id; b.onclick = () => { stopAuto(); zuRaum(id); }; box.appendChild(b);
    }
  }
  for (const b of box.children) { b.classList.toggle('an', b.dataset.id === r.id); b.classList.remove('lauf'); }
  const an = box.querySelector('.an'); if (an && box.scrollWidth > box.clientWidth) box.scrollTo({ left: an.offsetLeft - box.clientWidth / 2 + an.offsetWidth / 2, behavior: 'smooth' });
}

// ---------- Begehbare Foto-Räume: Marble-Welten (Gaussian Splats) mit Spark
// Je Raum `welt` (SPZ-Datei) in daten.js. Startblick = Richtung 0° der Aufnahme (Blick zum Raumfoto).
const weltSzene = new THREE.Scene();
const weltCam = new THREE.PerspectiveCamera(60, 1, 0.02, 500); weltCam.rotation.order = 'YXZ';
const WE = { lib: null, spark: null, cache: {}, geh: {}, G: null, pfad: null, hover: 0, aktiv: null, yaw: 0, pitch: 0, pos: new V3(), ziel: new V3(), radius: 1.2, hfov: 100, pgrenze: 1.0, tasten: new Set(), zeit: 0, ringBis: 0 };
// Ring auf dem Boden: zeigt, wohin man geht (Maus: beim Darüberfahren, Handy: nach dem Tippen)
const weltRing = new THREE.Mesh(new THREE.RingGeometry(0.12, 0.16, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthTest: false, depthWrite: false }));
weltRing.rotation.x = -Math.PI / 2; weltRing.renderOrder = 10;
const raumDaten = id => S.w && TY[S.w.typ].raeume.find(q => q.id === id);
async function weltLaden(r) {
  if (!WE.lib) WE.lib = await import('@sparkjsdev/spark');
  if (!WE.spark) { WE.spark = new WE.lib.SparkRenderer({ renderer }); weltSzene.add(WE.spark); }
  if (!WE.cache[r.welt]) {
    // Handy: 150k Splats (2–3 MB), Desktop: 500k (7–8 MB). Marble-Koordinaten (OpenCV) → three.js, Einheiten → Meter
    const m = new WE.lib.SplatMesh({ url: r.welt + (touchGeraet ? '-150k.spz' : '-500k.spz') });
    m.quaternion.set(1, 0, 0, 0); m.scale.setScalar(r.weltSkala || 1);
    WE.cache[r.welt] = m.initialized.then(() => m);
    // Gehfläche aus dem Collider-Mesh (Wände, Möbel, Boden)
    WE.geh[r.welt] = ladeGehflaeche(r.welt + '-collider.glb', r.weltSkala || 1, r.weltWeit || 3.5).catch(e => { console.warn('Gehfläche fehlt', e); return null; });
  }
  return WE.cache[r.welt];
}
async function zeigeWelt(id, einlauf = 0.5) {
  const r = raumDaten(id); if (!r || !r.welt) return;
  const b = $('#rWelt'); b.textContent = 'Lädt …';
  try {
    const m = await weltLaden(r); const G = await WE.geh[r.welt];
    if (S.raum !== id || S.modus !== 'raum') return;
    for (const c of [...weltSzene.children]) if (c !== WE.spark) weltSzene.remove(c);
    weltSzene.add(m); weltSzene.add(weltRing); WE.G = G; WE.pfad = null; WE.tasten.clear();
    if (G) weltRing.position.y = G.boden + 0.02;
    WE.aktiv = id; WE.yaw = -(r.weltBlick || 0) * Math.PI / 180; WE.pitch = 0; WE.ziel.set(0, 0, 0); WE.pos.set(Math.sin(WE.yaw) * einlauf, 0, Math.cos(WE.yaw) * einlauf); WE.radius = r.weltRadius || THREE.MathUtils.clamp(Math.min(r.r[0][2] - r.r[0][0], r.r[0][3] - r.r[0][1]) / 2 - 1.0, 0.35, 0.9);
    document.body.classList.add('weltan'); b.textContent = 'Foto';
    const h = $('#welthinweis'); h.innerHTML = touchGeraet ? 'Wischen zum Umsehen<br>Tippen zum Hingehen' : 'Ziehen zum Umsehen<br>Klicken zum Hingehen · WASD';
    if (!WE.hinweis) h.classList.add('an'); WE.hinweis = true; clearTimeout(WE.ht); WE.ht = setTimeout(() => h.classList.remove('an'), 3200);
  } catch (e) { console.warn('Welt konnte nicht geladen werden', e); b.textContent = '360° umsehen'; }
}
function verlasseWelt() { WE.aktiv = null; document.body.classList.remove('weltan'); $('#rWelt').textContent = '360° umsehen'; }
function weltGehen(vor, seit = 0) {
  const f = new V3(-Math.sin(WE.yaw), 0, -Math.cos(WE.yaw)), s = new V3(Math.cos(WE.yaw), 0, -Math.sin(WE.yaw));
  if (WE.pfad) { WE.ziel.copy(WE.pos).setY(0); WE.pfad = null; }
  const nach = WE.ziel.clone().addScaledVector(f, vor).addScaledVector(s, seit);
  if (!WE.G) { if (nach.length() > WE.radius) nach.setLength(WE.radius); WE.ziel.copy(nach); return; }
  // an Wänden entlanggleiten: erst ganz, dann nur x oder nur z
  for (const p of [nach, new V3(nach.x, 0, WE.ziel.z), new V3(WE.ziel.x, 0, nach.z)]) if (WE.G.geht(p.x, p.z)) { WE.ziel.copy(p); return; }
}
// Weg zu einem Bildschirmpunkt: dorthin, wo man hinschaut – um Möbel herum, bis vor Wand oder Möbel
function weltZielBei(x, y) {
  if (!WE.G) return null;
  const ndc = new THREE.Vector2(x / innerWidth * 2 - 1, -(y / innerHeight) * 2 + 1);
  weltCam.updateMatrixWorld(); const h = WE.G.treffer(ndc, weltCam);
  let p;
  if (h) p = new V3(h.point.x, 0, h.point.z);
  else { const d = new V3(); weltCam.getWorldDirection(d); d.y = 0; if (d.lengthSq() < 1e-6) return null; p = WE.pos.clone().addScaledVector(d.normalize(), 3); }
  const w = WE.G.weg(new V3(WE.pos.x, 0, WE.pos.z), p);
  return w && w.length && w[w.length - 1].distanceTo(WE.pos) > 0.08 ? w : null;
}
function weltTippen(x, y) {
  const w = weltZielBei(x, y);
  if (!w) { if (!WE.G) weltGehen(0.5); return; }
  WE.pfad = w; WE.ziel.copy(w[w.length - 1]); weltRing.position.x = WE.ziel.x; weltRing.position.z = WE.ziel.z; WE.ringBis = performance.now() + 1200;
}
function weltKnopf(id) { const r = raumDaten(id); $('#rWelt').style.display = r && r.welt ? '' : 'none'; if (r && r.welt) $('#rAnsicht').style.display = 'none'; }

// ---------- Abläufe
function planNull() { S.planDreh = 0; S.planNeig = 0; S.planV = 0; S.planAuto = 0; S.planZoom = S.planZoomIst = 1; S.planZug = performance.now(); }
function blickNull() { S.blickYaw = S.blickPitch = S.blickYawIst = S.blickPitchIst = 0; }
const raumTitel = r => [TY[S.w.typ].name + ' · ' + (S.w.etage === T.etagen ? 'Oberste Etage' : S.w.etage + '. Etage'), r.name];
async function zuWohnung(w) {
  if (S.busy || !w) return; S.busy = true;
  $('#karte').classList.remove('auf'); tipAus();
  S.w = w; const f = w.etage;
  const titel = [f === T.etagen ? 'Oberste Etage' : f + '. Etage', TY[w.typ].name];
  if (S.modus === 'turm') {
    markiere(f, true);
    if (turmFotoAn() && etagenPoly(f)) { await zoomEbene($('#turmfoto'), mitte(etagenPoly(f)), 1.32, 1000); await blende(1, 650, titel); }
    else {
      // Schnitt in der Bewegung: die Kamera schiebt immer schneller auf die Etage, das Schwarz kommt, bevor sie ankommt
      kameraFahrt(zoomPose(f), 1700, ease.an);
      await warte(1000); await blende(1, 700, titel);
    }
  } else await blende(1, 650, titel);
  const wb = wohnungBau(w.typ); S.wb = wb;
  wb.group.position.set(0, TU.fy(f) + 0.36, 0); wb.group.updateMatrixWorld(true);
  fotoBox.classList.remove('an'); fotoImgs.forEach(i => i.classList.remove('sicht'));
  zoomEbene($('#turmfoto'), null, 1, 0); zoomEbene($('#planfoto'), null, 1, 0);
  setModus('plan'); fuellePanel(w, wb); vorladen(w.typ); markiere(null, false); S.sel = 0;
  planNull();
  const pf = planFoto(w.typ);
  if (pf) {
    const img = $('#planfoto img');
    if (!img.complete) await new Promise(r => { img.onload = img.onerror = r; });
    layoutFotos();
    const e = $('#planfoto'); e.classList.remove('ein'); void e.offsetWidth; e.classList.add('ein');
    blende(0, 380); await warte(1100);
  } else {
    // nach dem Schnitt: Grundriss dreht sich ein und rollt lange aus, die Wände senken sich (das Puppenhaus öffnet sich)
    if (S.camTw) S.camTw.stop();
    setCam(isoPose(wb, f, 0.6, 1.22)); renderer.compile(scene, cam);
    waendeSchneiden(wb, true, WAND.zu);
    await warte(420);
    blende(0, 1200); kameraFahrt(isoPose(wb, f), 3200, ease.aus, true);
    await warte(260); waendeFahrt(wb, WAND.zu, WAND.offen, 1700, ease.quart);
    await warte(1500);   // ab hier bedienbar, die Kamera rollt noch aus
  }
  S.busy = false; history.replaceState(null, '', '#etage-' + f);
}
// Video-Gang zwischen zwei Nachbarräumen. Ruhiges Tempo (0,82), Bildausschnitt gleitet vom einen Raumfoto zum anderen.
// Flüssig auch auf langsamen Rechnern (Ege 17.11.): Clips liegen vorher komplett im Speicher (kein Nachladen während der Fahrt),
// laufen in Originaltempo (verlangsamt wären es nur ~20 Bilder/s), die 3D-Szene rechnet währenddessen nicht (Foto/Video verdeckt sie).
const WEG_TEMPO = 1;
const wegDatei = w => w + (touchGeraet ? '-720.mp4' : '.mp4');
const WEG_BLOB = new Map();   // Datei → Promise<blob-URL>
function wegLaden(datei) {
  if (!WEG_BLOB.has(datei)) WEG_BLOB.set(datei, fetch(datei).then(r => { if (!r.ok) throw new Error(r.status); return r.blob(); }).then(b => URL.createObjectURL(b)).catch(e => { WEG_BLOB.delete(datei); return datei; }));
  return WEG_BLOB.get(datei);
}
function wegeVorladen(id) {
  // Wege ab diesem Raum zuerst, dann alle übrigen der Wohnung
  const alle = Object.entries((S.w && TY[S.w.typ].wege) || {});
  for (const [k, w] of alle) if (k.startsWith(id + '>')) wegLaden(wegDatei(w));
  for (const [, w] of alle) wegLaden(wegDatei(w));
}
async function wegVideo(weg, r, id) {
  const v = $('#wegvideo'), vonR = raumDaten(S.raum), src = await wegLaden(wegDatei(weg));
  const posVon = (vonR && vonR.bildPos) || '50% 50%', posNach = r.bildPos || '50% 50%';
  // das Foto zoomt langsam (Ken Burns): der Clip beginnt mit genau diesem Zoom und gleitet dann auf 1 zurück, so springt nichts
  const alt = fotoImgs.find(i => i.classList.contains('sicht')), tf = alt && getComputedStyle(alt).transform;
  const zoom = tf && tf !== 'none' ? new DOMMatrixReadOnly(tf).a : 1;
  v.style.transition = 'none'; v.style.objectPosition = posVon; v.style.transformOrigin = '50% 55%'; v.style.transform = `scale(${zoom})`;
  if (v.getAttribute('src') !== src) v.src = src;
  try { v.currentTime = 0; } catch (e) {}
  await new Promise(res => { if (v.readyState >= 4) return res(); v.addEventListener('canplaythrough', res, { once: true }); setTimeout(res, 8000); });
  v.playbackRate = WEG_TEMPO; document.body.classList.add('weg');
  try { await v.play(); } catch (e) {}
  v.style.transition = 'opacity .5s'; v.classList.add('an');
  const dauer = (v.duration || 5) / WEG_TEMPO;
  requestAnimationFrame(() => {
    v.style.transition = 'opacity .5s, transform 1.4s cubic-bezier(.3,0,.2,1)' + (posVon !== posNach ? `, object-position ${dauer}s ease-in-out` : '');
    v.style.transform = 'scale(1)'; if (posVon !== posNach) v.style.objectPosition = posNach;
  });
  S.raum = id; fuelleRaum(r);
  await new Promise(res => { const t = () => (v.ended || v.paused || (v.duration && v.duration - v.currentTime < 0.1)) ? res() : requestAnimationFrame(t); t(); });
  setCam(raumPose(r)); await zeigeFoto(id); await warte(60);
  v.classList.remove('an'); await warte(520); v.pause(); document.body.classList.remove('weg');
}
// Kamerafahrt durch die Wohnung auf Augenhöhe wie mit einem Gimbal: der Weg (wb.weg) läuft mittig durch Räume und Türen
// und über niedrige Möbel hinweg; die Blickrichtung ist davon getrennt (blickPlan). Vorlage für spätere Genjutsu-Clips.
const trapez = (t, a = 0.3) => { const v = 1 / (1 - a); if (t < a) return v * t * t / (2 * a); if (t > 1 - a) return 1 - v * (1 - t) * (1 - t) / (2 * a); return v * (t - a / 2); };
const winkelDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
const weich = (a, b, x) => { const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function gangKurve(vonWelt, r) {
  const g = S.wb.group, pfad = S.wb.weg(g.worldToLocal(vonWelt.clone()), r.blick.pos); if (!pfad) return null;
  const roh = pfad.map(p => g.localToWorld(new V3(p.x, r.blick.pos.y, p.z)));
  roh[0].copy(vonWelt); roh[roh.length - 1] = g.localToWorld(r.blick.pos.clone());
  const pts = roh.filter((p, i) => i === 0 || i === roh.length - 1 || p.distanceTo(roh[i - 1]) > 0.08);   // doppelte Punkte machen die Kurve kaputt
  // Kamerahöhe gleitet über den ganzen Weg von der Start- zur Zielhöhe (Bäder werden etwas tiefer gezeigt)
  let ges = 0; const lg = [0]; for (let i = 1; i < pts.length; i++) { ges += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z); lg.push(ges); }
  const y0 = pts[0].y, y1 = pts[pts.length - 1].y; pts.forEach((p, i) => { p.y = y0 + (y1 - y0) * weich(0, 1, ges > 0 ? lg[i] / ges : 1); });
  if (pts.length === 2) return new THREE.LineCurve3(pts[0], pts[1]);
  return new THREE.CatmullRomCurve3(pts, false, 'centripetal');
}
// Blickführung wie ein Kameramann: unterwegs schaut die Kamera nach vorn (Gehrichtung weit vorausschauend und stark geglättet,
// sie folgt also nicht jedem Knick), damit man den Zielraum beim Hineinfahren sieht. Erst im Zielraum, auf den letzten Metern,
// dreht sie sich in den Raumblick, während sie in die Endposition gleitet; Drehung und Bewegung enden zusammen.
// Großen Drehungen (über 150°) gehen über die Seite, auf der man tiefer in den Raum sieht (Glas zählt als Raumgrenze).
// Alles in Wohnungskoordinaten. Ergebnis: Winkel je Wegposition 0…1 plus Anfang/Ende der Drehphasen (für die Neigung).
// Feineinstellung über APP.GANG. tempo = Gehtempo in m/s, acc = Anfahren/Bremsen, dreh = schnellster Schwenk in °/s, zeit = Dauer-Faktor (0.67 = Fahrt 1,5-mal
// so schnell, für Vorlagen). Fahrten, die länger als maxSek dauern, mehr als maxDreh Grad drehen oder weiter als maxWeg Meter führen, werden zum Schnitt mit Titel.
const GANG = { vor: 4.0, glatt: 0.7, nachTuer: 0.5, drehMin: 1.5, dreh: 48, tempo: 1.2, acc: 0.75, eile: 0.7, zeit: 1, maxSek: 8.5, maxDreh: 210, maxWeg: 11, maxWand: 1.0 };   // maxWand = Sekunden mit Wand direkt vor der Linse
function blickPlan(pts, L, w0, w1, raum) {
  const raumZiel = raum.id;
  const wb = S.wb, N = pts.length - 1, ds = Math.max(L, 1e-6) / N, n = m => Math.round(m / ds);
  // Richtung so drehen, dass man dabei möglichst tief in den Raum sieht (nur bei großen Drehungen relevant)
  const drehung = (von, nach, p) => {
    const d = winkelDiff(von, nach); if (Math.abs(d) < 2.95 || !wb.tiefe) return d;   // nur bei fast genau 180°: sonst immer der kurze Weg
    const lang = d - Math.sign(d) * 2 * Math.PI, wert = dd => { let s = 0; for (let i = 1; i < 12; i++) s += Math.min(6, wb.tiefe(p.x, p.z, von + dd * i / 12)); return s; };
    return wert(lang) > wert(d) * 1.15 ? lang : d;
  };
  // 1) Gehrichtung wie ein Kameramann: unterwegs Blick auf die nächste Tür bzw. durch sie hindurch (bis 1,5 m dahinter, soweit
  //    sichtbar) – auch wenn der Weg erst an der Wand entlang läuft. Ohne weitere Tür: entferntester sichtbarer Wegpunkt.
  const H = new Float64Array(N + 1), vN = Math.max(1, n(GANG.vor));
  const sieht = (a, b) => { const d = a.distanceTo(b); return d < 0.35 || !wb.sicht || wb.sicht(a.x, a.z, Math.atan2(b.z - a.z, b.x - a.x), d + 0.2) >= d; };
  const zid = pts.map(p => wb.raumBei ? wb.raumBei(p.x, p.z) : null); for (let i = 1; i <= N; i++) if (!zid[i]) zid[i] = zid[i - 1];
  const tueren = []; for (let i = 1; i <= N; i++) if (zid[i] !== zid[i - 1] && zid[i - 1]) tueren.push(i);
  // Vor der letzten Tür und dahinter: Blick auf den Blickpunkt des Zielraums (Bett, Sofa …), sobald man ihn sieht –
  // so schaut die Kamera beim Hineinfahren in den Raum statt den Weg entlang zur Fensterecke
  const letzte = tueren.length ? tueren[tueren.length - 1] : -1;
  const fokus = [raum.blick.ziel, raum.mitte].map(v => new V3(v.x, 0, v.z));
  // Fokus nur, wenn er vor der Kamera liegt (bis 100° neben der Fahrtrichtung voll, ab 130° gar nicht) und nicht zu nah ist –
  // sonst schwenkt sie beim Vorbeifahren herum (kleine Bäder) oder dreht sich um (Flur mit Blick zurück)
  const aufFokus = p => fokus.find(f => f.distanceTo(p) > 1.5 && sieht(p, f));
  let jv = 0;
  for (let i = 0; i <= N; i++) {
    const c = tueren.find(t => t > i); let j;
    if (c !== undefined) { j = Math.min(N, c + n(1.5)); while (j > c && !sieht(pts[i], pts[j])) j--; }
    else { j = Math.min(N, i + vN); while (j > i + 1 && !sieht(pts[i], pts[j])) j--; }
    jv = Math.max(j, jv);   // Blickziel auf dem Weg läuft nur vorwärts
    const p = pts[i]; let q = pts[jv];
    if (c !== undefined) {   // durch die Tür geradeaus in den nächsten Raum schauen (nicht dem Weg nach auf die Wand dahinter)
      const a = pts[Math.max(0, c - n(0.3))], b = pts[Math.min(N, c + n(0.3))], t = b.clone().sub(a).setY(0);
      if (t.length() > 0.05) { const durch = pts[c].clone().addScaledVector(t.normalize(), 2.5); if (sieht(p, durch)) q = durch; }
    }
    let h = q.distanceTo(p) > 0.3 ? Math.atan2(q.z - p.z, q.x - p.x) : (i ? H[i - 1] : w0);
    const f = (c === letzte || c === undefined) && letzte >= 0 ? aufFokus(p) : null;
    if (f) { const d = winkelDiff(h, Math.atan2(f.z - p.z, f.x - p.x)); h += d * weich(2.27, 1.75, Math.abs(d)); }
    // Nicht an einer nahen Wand entlang starren: läuft der Weg dicht an einer Wand, dreht der Blick bis zu 29° zur offenen Seite
    // (nicht direkt vor einer Tür, dort muss die Kamera hindurchschauen)
    if (wb.sicht) {
      const sl = wb.sicht(p.x, p.z, h + 0.5, 3), sr = wb.sicht(p.x, p.z, h - 0.5, 3), g = weich(0.7, 1.5, c !== undefined ? pts[c].distanceTo(p) : 9);
      if (sl < 1.4 && sr > sl + 0.8) h -= 0.5 * (1.4 - sl) / 1.1 * g; else if (sr < 1.4 && sl > sr + 0.8) h += 0.5 * (1.4 - sr) / 1.1 * g;
    }
    H[i] = h;
  }
  for (let i = 1; i <= N; i++) H[i] = H[i - 1] + winkelDiff(H[i - 1], H[i]);
  const gN = Math.max(1, n(GANG.glatt)); for (let k = 0; k < 3; k++) { const c = H.slice(); for (let i = 0; i <= N; i++) { let su = 0, m = 0; for (let j = Math.max(0, i - gN); j <= Math.min(N, i + gN); j++) { su += c[j]; m++; } H[i] = su / m; } }
  // 2) Zielzone = Raum, in dem die Endposition liegt; Eintritt = letzter Übergang in diese Zone
  const zone = wb.raumBei ? wb.raumBei(pts[N].x, pts[N].z) || raumZiel : raumZiel;
  let iE = 0; if (wb.raumBei) for (let i = N; i > 0; i--) if (wb.raumBei(pts[i - 1].x, pts[i - 1].z) !== zone) { iE = i; break; }
  // 3) Drehphase: kommt die Kamera aus einem anderen Raum, beginnt sie kurz hinter der Tür (erst den Raum sehen) und reicht
  //    über den ganzen restlichen Weg – so schaut sie im Raum nie erst den Weg entlang (z. B. zum Fenster) und dann zurück.
  //    Bleibt sie im selben Raum, ist die ganze Fahrt ein Gleiten mit Drehung. Mindestens GANG.drehMin m für die Drehung.
  let iR = iE > 0 ? iE + n(GANG.nachTuer) : 0; iR = kl(Math.min(iR, N - n(GANG.drehMin)), 0, N);
  // Gleiten im selben Raum nur, wenn die Kamera dabei nicht seitwärts an einer nahen Wand entlangfährt (man sähe sekundenlang nur Wand):
  // dann lieber in Fahrtrichtung drehen, fahren und erst am Ende in den Raumblick eindrehen
  if (iE === 0 && wb.sicht && L > 2.5) {
    const dd = winkelDiff(w0, w1); let wandM = 0;
    for (let i = Math.round(N * 0.15); i < N * 0.85; i++) if (wb.sicht(pts[i].x, pts[i].z, w0 + dd * weich(0, N, i), 3) < 1.7) wandM += ds;
    if (wandM > 1.0) iR = kl(N - n(Math.max(GANG.drehMin, 1.8)), 0, N);
  }
  // 4) Anfang: vom Startblick in die Gehrichtung drehen, während die Kamera anfährt
  //    Keine Kehrtwende, wenn der Weg gleich wieder abbiegt: die Kamera fährt die ersten Meter rückwärts oder seitwärts (wie ein Kameramann,
  //    der aus der Tür zurücktritt) und dreht dabei auf dem kurzen Weg in die Richtung, die sie am Ende des Anfahrens braucht.
  const d0 = drehung(w0, H[0], pts[0]), iS = Math.min(Math.max(1, n(kl(0.8 + Math.abs(d0) * 0.8, 1.0, 3.0))), Math.max(1, Math.round(iR * 0.7)));
  //    Nur wenn der Ausgang hinter der Kamera liegt (über 100°). Sonst dreht sie wie bisher in die Fahrtrichtung – dreht sie zu früh
  //    in die Richtung hinter der nächsten Ecke, schaut sie beim Entlangfahren auf die Wand.
  const zurueck = Math.abs(d0) > 1.75, w0u = zurueck ? H[iS] - drehung(w0, H[iS], pts[0]) : H[0] - d0;
  const A = new Float64Array(N + 1);
  for (let i = 0; i <= N; i++) A[i] = w0u + (H[zurueck ? Math.max(i, iS) : i] - w0u) * weich(0, iS, i);
  const yR = A[iR], mitte = pts[Math.round((iR + N) / 2)], w1u = yR + drehung(yR, w1, mitte);
  for (let i = iR; i <= N; i++) A[i] = yR + (w1u - yR) * weich(iR, N, i);
  // leicht glätten (Enden fest), damit die Übergänge zwischen den Phasen nicht ruckeln
  for (let k = 0; k < 12; k++) { const c = A.slice(); for (let i = 1; i < N; i++) A[i] = (c[i - 1] + 2 * c[i] + c[i + 1]) / 4; }
  const f = s => { const x = kl(s, 0, 1) * N, i = Math.min(N - 1, Math.floor(x)); return A[i] + (A[i + 1] - A[i]) * (x - i); };
  f.sS = iS / N; f.sR = iR / N; f.sE = iE / N; f.zone = zone;
  return f;
}
const kl = THREE.MathUtils.clamp;
function raumGang(r, id, tempo = GANG.tempo, immer = false) {   // immer = Nachbarn im Rundgang: nie Schnitt, immer Fahrt
  const ziel = raumPose(r), start = cam.position.clone(), kurve = gangKurve(start, r); if (!kurve) return null;
  const L = kurve.getLength(); if (L > GANG.maxWeg && !immer) { S.letzterPlan = { schnitt: 'weit', L }; return null; }   // weite Wege: lieber Schnitt mit Titel
  const g = S.wb.group, lok = v => g.worldToLocal(v.clone());
  const d0 = new V3(); cam.getWorldDirection(d0);
  const w0 = Math.atan2(d0.z, d0.x), p0 = Math.asin(kl(d0.y, -1, 1));
  const dz = ziel.ziel.clone().sub(ziel.pos), w1 = Math.atan2(dz.z, dz.x), p1 = Math.atan2(dz.y, Math.hypot(dz.x, dz.z));
  const e0 = g.localToWorld(new V3()), e1 = g.localToWorld(new V3(1, 0, 0)), off = Math.atan2(e1.z - e0.z, e1.x - e0.x);   // Winkel Welt = Wohnung + off
  const N = Math.round(kl(L / 0.05, 24, 320)), pts = []; for (let i = 0; i <= N; i++) pts.push(lok(kurve.getPointAt(i / N)));
  const plan = blickPlan(pts, L, w0 - off, w1 - off, r);
  S.letzterPlan = { sS: plan.sS, sR: plan.sR, sE: plan.sE, zone: plan.zone, L };   // für tools/gangcheck.js
  // Zeitplan: ruhiges Gehtempo mit weichem Anfahren/Abbremsen; nur wo die Kamera schwenkt, wird sie langsamer (höchstens GANG.dreh °/s)
  const om = GANG.dreh * Math.PI / 180, fov0 = S.cam.fov;
  let lauf, ms;
  if (L < 1) {   // kurzer Weg = ruhiger Schwenk
    lauf = t => trapez(t, 0.32);
    let wmax = 0; for (let i = 1; i <= 200; i++) wmax = Math.max(wmax, Math.abs(plan(lauf(i / 200)) - plan(lauf((i - 1) / 200))) * 200);
    ms = kl(Math.max(L / tempo + 0.8, wmax / (om * 1.15)) * 1000, 2400, 19000);
  } else {
    const M = 240, ds = L / M, acc = GANG.acc, dt = new Float64Array(M), T = new Float64Array(M + 1);
    for (let i = 0; i < M; i++) {
      // lange Wege durch schon gezeigte Räume geht die Kamera zügiger (bis 1 + eile mal so schnell ab 12 m)
      const d = Math.min(i + 0.5, M - i - 0.5) * ds, v = Math.min(tempo * (1 + GANG.eile * weich(4, 12, L)), Math.sqrt(2 * acc * d + 0.0025));
      dt[i] = Math.max(ds / v, Math.abs(plan((i + 1) / M) - plan(i / M)) / om);
    }
    for (let k = 0; k < 4; k++) { const c = dt.slice(); for (let i = 0; i < M; i++) { let su = 0, n = 0; for (let j = Math.max(0, i - 5); j <= Math.min(M - 1, i + 5); j++) { su += c[j]; n++; } dt[i] = su / n; } }
    for (let i = 0; i < M; i++) T[i + 1] = T[i] + dt[i];
    ms = kl(T[M] * 1000, 2400, 24000);
    lauf = t => { const z = t * T[M]; let i = 0; while (i < M - 1 && T[i + 1] < z) i++; return (i + kl((z - T[i]) / dt[i], 0, 1)) / M; };
  }
  // zu lang oder zu viel Drehung: kein Gang, zuRaum macht daraus den Schnitt mit Titel
  let dreh = 0; for (let i = 1; i <= 240; i++) dreh += Math.abs(plan(i / 240) - plan((i - 1) / 240)); dreh *= 180 / Math.PI;
  let wand = 0; if (S.wb.sicht) for (let i = 8; i < 92; i++) { const sx = lauf(i / 100), q = lok(kurve.getPointAt(sx)), w = plan(sx);
    let nah = 0; for (const o of [-0.5, -0.25, 0, 0.25, 0.5]) if (S.wb.sicht(q.x, q.z, w + o, 3) < 1.2) nah++;   // mehr als das halbe Bild ist nahe Wand
    if (nah >= 3) wand += ms / 100000; }
  S.letzterPlan.sek = ms / 1000; S.letzterPlan.dreh = dreh; S.letzterPlan.wand = wand;
  if (!immer && (ms / 1000 > GANG.maxSek || dreh > GANG.maxDreh || wand > GANG.maxWand)) { S.letzterPlan.schnitt = ms / 1000 > GANG.maxSek ? 'lang' : dreh > GANG.maxDreh ? 'dreht' : 'Wand vor der Linse'; return null; }
  // Vorlagen für Genjutsu (GANG.kurz): der Preis rundet auf ganze Sekunden, darum Fahrten knapp über x,5 s auf x,40 s kürzen (höchstens 10 % schneller)
  if (GANG.kurz) { const s = ms / 1000, g = Math.floor(s) + 0.4; if (s - Math.floor(s) >= 0.45 && g / s >= 0.9) ms = g * 1000; }
  blickNull(); ms *= GANG.zeit;
  const tw = tween(ms, t => {
    const sx = lauf(t), p = kurve.getPointAt(sx), w = plan(sx) + off;
    const pit = p0 * (1 - weich(0, Math.max(plan.sS, 0.05), sx)) + p1 * weich(Math.min(plan.sR, 0.95), 1, sx);   // Neigung: am Anfang weg, im Eindrehen zum Raumblick
    S.cam.pos.copy(p); S.cam.ziel.set(p.x + Math.cos(w) * Math.cos(pit) * 5, p.y + Math.sin(pit) * 5, p.z + Math.sin(w) * Math.cos(pit) * 5);
    S.cam.fov = fov0 + (ziel.fov - fov0) * weich(0, 1, t);
    if (t > 0.5 && S.raum !== id) { S.raum = id; fuelleRaum(r); }
  }, x => x);
  S.gang = tw;
  return tw.then(() => { S.gang = null; S.raumSchnitt = false; S.raumT = jetzt(); if (!tw.abgebrochen) { setCam(ziel); S.raum = id; fuelleRaum(r); } });
}
// Automatischer Rundgang: Räume nacheinander, je Raum eine ruhige Pause, dazwischen die Video-Gänge
const jetzt = () => S.manuell ? S.uhr : performance.now();
const autoPause = async ms => { const t0 = jetzt(); while (S.auto && jetzt() - t0 < ms) await warte(120); };
function autoKnopf() { const b = $('#rAuto'); if (b) b.textContent = S.auto ? '■  Rundgang stoppen' : '▶  Rundgang'; }
// aktiver Reiter zeigt während der Pause, wie lange es noch dauert
function tabLauf(an) { const b = $('#rTabs .an'); document.querySelectorAll('#rTabs .lauf').forEach(x => x.classList.remove('lauf')); if (an && b) { void b.offsetWidth; b.classList.add('lauf'); } }
function stopAuto() { if (S.auto) { S.auto = false; autoKnopf(); tabLauf(false); } }
async function rundgangStart() {
  if (S.auto || !S.w) return; const ids = TY[S.w.typ].rundgang; S.auto = true; autoKnopf();
  if (S.modus !== 'raum' || S.raum !== ids[0]) { while (S.busy) await warte(100); await zuRaum(ids[0]); }
  for (let i = 1; i < ids.length && S.auto; i++) { tabLauf(true); await autoPause(6500); if (!S.auto) break; tabLauf(false); await zuRaum(ids[i]); }
  if (S.auto) { tabLauf(true); await autoPause(6500); }
  S.auto = false; autoKnopf(); tabLauf(false);
}
async function zuRaum(id) {
  if (S.busy && S.gang) { S.naechster = id; S.gang.stop(); return; }
  if (S.busy || !S.wb) return; S.busy = true;
  const r = S.wb.raeume.find(r => r.id === id), hatFoto = !!bildVon(id) && S.fotoWunsch !== false;
  const pf = planFoto(S.w.typ);
  const flugVid = (TY[S.w.typ].raeume.find(q => q.id === id) || {}).flug;
  if (S.modus === 'plan' && pf && hatFoto && flugVid) {
    // Grundriss-Foto auf volle Größe (= erstes Videobild), Video der Kamerafahrt, Überblendung ins Raumfoto
    document.body.classList.add('flug');
    const v = $('#flugvideo'), rahmen = $('#planfoto .rahmen');
    if (v.getAttribute('src') !== flugVid) v.src = flugVid;
    v.currentTime = 0;
    rahmen.classList.add('gross'); passe($('#planfoto'), 'cover', { x: 0, y: 0, w: innerWidth, h: innerHeight });
    await Promise.all([warte(520), new Promise(res => v.readyState >= 2 ? res() : v.addEventListener('loadeddata', res, { once: true }))]);
    v.playbackRate = 1.6; v.classList.add('an'); try { await v.play(); } catch (e) {}
    await warte(120);
    S.foto = true; S.raum = id; blickNull(); setModus('raum'); fuelleRaum(r); setCam(raumPose(r)); S.raumT = jetzt();
    $('#planfoto').classList.remove('an'); rahmen.classList.remove('gross');
    await new Promise(res => { const t = () => (v.ended || v.paused || v.duration - v.currentTime < 0.3) ? res() : requestAnimationFrame(t); t(); });
    await zeigeFoto(id); await warte(650);
    v.classList.remove('an'); v.pause(); document.body.classList.remove('flug');
  } else if (S.modus === 'plan' && pf && hatFoto) {
    // Flug ins Grundriss-Foto zum Raumpunkt, dann Überblendung ins Raumfoto
    document.body.classList.add('flug');
    const uv = pf.punkte && pf.punkte[id] || [0.5, 0.5];
    const flug = zoomEbene($('#planfoto'), uv, 2.6, 1150);
    await warte(520);
    S.foto = true; S.raum = id; blickNull(); setModus('raum'); fuelleRaum(r); setCam(raumPose(r)); S.raumT = jetzt();
    await zeigeFoto(id); await flug; await warte(250);
    $('#planfoto').classList.remove('an'); zoomEbene($('#planfoto'), null, 1, 0); document.body.classList.remove('flug');
  } else if (S.modus === 'plan') {
    // wie ein Filmschnitt: Kamera fährt auf den Raum zu, kurz schwarz, dann steht man im Raum
    document.body.classList.add('flug'); S.fliegt = true; $('#planfoto').classList.remove('an');
    S.cam.pos.copy(cam.position); planNull();   // gedrehte Ansicht übernehmen, sonst springt die Fahrt
    // Kamera taucht im Bogen auf den Raum ab und wird dabei schneller, die Wände fahren hoch (das Puppenhaus schließt sich), dann der Schnitt
    const m = S.wb.group.localToWorld(r.mitte.clone().setY(0.9));
    const sp = new THREE.Spherical().setFromVector3(S.cam.pos.clone().sub(m)); sp.radius *= 0.34; sp.phi = Math.min(sp.phi + 0.2, 1.25);
    kameraFahrt({ pos: m.clone().add(new V3().setFromSpherical(sp)), ziel: m, fov: S.cam.fov * 0.9 }, 1650, ease.an, true);
    waendeFahrt(S.wb, WAND.offen, WAND.zu, 1350, ease.quart);
    await warte(900); await blende(1, 750, raumTitel(r));
    if (S.camTw) S.camTw.stop(); if (S.wandTw) S.wandTw.stop();
    S.raum = id; blickNull(); setModus('raum'); fuelleRaum(r); setCam(raumPose(r));
    if (hatFoto) await zeigeFoto(id); else S.wb.decke.visible = true;
    S.raumSchnitt = true; S.raumT = jetzt() + 380;   // die Kamera gleitet schon, wenn das Bild aufgeht
    await warte(380); await blende(0, 1300);
    S.fliegt = false; document.body.classList.remove('flug');
  } else if (WE.aktiv && raumDaten(id) && raumDaten(id).welt) {
    // Raum zu Raum in der 360°-Ansicht: abblenden, nächste Welt, hineingleiten wie durch eine Tür
    const lade = weltLaden(raumDaten(id));
    await blende(1, 260);
    S.raum = id; blickNull(); fuelleRaum(r); setCam(raumPose(r)); zeigeFoto(id);
    try { await lade; } catch (e) {}
    await zeigeWelt(id, 0.9); await warte(60); blende(0, 520); await warte(300);
    S.raumT = jetzt();
  } else {
    // Raum zu Raum: Nachbarraum = Video-Gang (Start = Foto hier, Ende = Foto dort); übersprungen = kurz schwarz
    const weg = (TY[S.w.typ].wege || {})[S.raum + '>' + id];
    const rg = TY[S.w.typ].rundgang, nachbar = Math.abs(rg.indexOf(S.raum) - rg.indexOf(id)) === 1;   // im Rundgang zum nächsten Raum: immer Fahrt (Führung)
    const gang = !weg && !S.foto && P.nur3d ? raumGang(r, id, undefined, nachbar) : null;   // 3D: echte Kamerafahrt durch die Wohnung
    if (gang) { await gang; S.raumSchnitt = false; S.raumT = jetzt(); }
    else if (weg && hatFoto && S.foto) { blickNull(); await wegVideo(weg, r, id); S.raumSchnitt = false; S.raumT = jetzt(); }
    else {
      await blende(1, 750, raumTitel(r));   // langsam = hochwertig
      blickNull(); S.raum = id; fuelleRaum(r); setCam(raumPose(r)); if (hatFoto) await zeigeFoto(id); else zeigeFoto(id);
      S.raumSchnitt = true; S.raumT = jetzt() + 350;
      await warte(350); await blende(0, 1250);
    }
  }
  if (S.modus === 'raum') wegeVorladen(id);
  if (S.modus === 'raum') { $('#planfoto').classList.remove('an'); zoomEbene($('#planfoto'), null, 1, 0); }
  weltKnopf(id);
  const rw = raumDaten(id);
  if (WE.aktiv && rw && rw.welt) { if (WE.aktiv !== id) zeigeWelt(id); } else { if (WE.aktiv) verlasseWelt(); if (rw && rw.welt) weltLaden(rw).catch(() => {}); }
  S.busy = false; history.replaceState(null, '', '#etage-' + S.w.etage + '/' + S.raum);
  if (S.naechster) { const n = S.naechster; S.naechster = null; if (n !== S.raum || S.gang === null) zuRaum(n); }
}
async function zumPlan() {
  if (S.busy) return; S.busy = true; verlasseWelt();
  const pf = planFoto(S.w.typ);
  if (pf && S.foto) {
    const uv = pf.punkte && pf.punkte[S.raum] || [0.5, 0.5];
    document.body.classList.add('flug');
    zoomEbene($('#planfoto'), uv, 2.6, 0); $('#planfoto').classList.add('an'); $('#planfoto').classList.remove('ein');
    setModus('plan'); layoutFotos();
    fotoBox.classList.remove('an'); fotoImgs.forEach(i => i.classList.remove('sicht')); S.foto = false;
    await warte(30); await zoomEbene($('#planfoto'), null, 1, 1000);
    document.body.classList.remove('flug');
  } else {
    // Kamera hebt sich aus dem Raum in den Schnitt, danach öffnet sich das Puppenhaus und rollt aus
    if (!pf && !S.foto) { kameraFahrt({ pos: S.cam.pos.clone().add(new V3(0, 0.45, 0)), ziel: S.cam.ziel.clone(), fov: S.cam.fov + 4 }, 900, ease.an); await warte(160); }
    await blende(1, 700); fotoBox.classList.remove('an'); fotoImgs.forEach(i => i.classList.remove('sicht')); S.foto = false;
    if (S.camTw) S.camTw.stop();
    setModus('plan'); planNull();
    if (!pf) {
      setCam(isoPose(S.wb, S.w.etage, -0.5, 1.18)); waendeSchneiden(S.wb, true, WAND.zu);
      await warte(220);
      blende(0, 1100); kameraFahrt(isoPose(S.wb, S.w.etage), 3000, ease.aus, true);
      await warte(220); waendeFahrt(S.wb, WAND.zu, WAND.offen, 1600, ease.quart);
      await warte(1350);
    }
    else { layoutFotos(); blende(0, 380); await warte(400); }
  }
  S.busy = false; history.replaceState(null, '', '#etage-' + S.w.etage);
}
async function zumTurm() {
  if (S.busy) return; S.busy = true; verlasseWelt();
  const f = S.w ? S.w.etage : 18;
  if (S.modus === 'plan' && S.w && !planFoto(S.w.typ)) {   // Grundriss weicht zurück in den Schnitt
    S.cam.pos.copy(cam.position); planNull();
    const c = S.cam.ziel; kameraFahrt({ pos: c.clone().add(S.cam.pos.clone().sub(c).multiplyScalar(1.3)), ziel: c.clone(), fov: S.cam.fov }, 900, ease.an);
    await warte(140);
  }
  await blende(1, 680); fotoBox.classList.remove('an'); fotoImgs.forEach(i => i.classList.remove('sicht')); S.foto = false;
  if (S.camTw) S.camTw.stop();
  setModus('turm'); markiere(f, true);
  if (turmFotoAn() && etagenPoly(f)) {
    zoomEbene($('#turmfoto'), mitte(etagenPoly(f)), 1.32, 0); blende(0, 900); await warte(60);
    await zoomEbene($('#turmfoto'), null, 1, 1300);
  } else {
    // nach dem Schnitt: Kamera zieht von der Etage zurück auf den ganzen Turm und rollt aus; die Etage leuchtet noch nach
    setCam(zoomPose(f)); await warte(160); blende(0, 1000); kameraFahrt(turmPose(), 3200, ease.aus);
    await warte(1700);
  }
  markiere(null, false); S.busy = false; history.replaceState(null, '', location.pathname);
}

// ---------- Eingaben
const ray = new THREE.Raycaster();
function etageBei(x, y) {
  if (turmFotoAn() && FO.turm.etagen) {
    const [u, v] = zuBild($('#turmfoto'), x, y);
    for (const [f, p] of Object.entries(FO.turm.etagen)) if (inPoly(u, v, p)) return +f;
    return null;
  }
  S.mausGl.set(x / innerWidth * 2 - 1, -(y / innerHeight) * 2 + 1);
  ray.setFromCamera(S.mausGl, cam);
  const h = ray.intersectObject(TU.treffer)[0]; if (!h) return null;
  const f = Math.floor((h.point.y - (1 + T.lobby)) / T.eh) + T.erste;
  return f >= T.erste && f <= T.etagen ? f : null;
}
function turmBewegung(e) {
  S.maus.set(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1);
  if (S.modus !== 'turm' || S.busy || S.intro || e.pointerType !== 'mouse') return;
  const f = etageBei(e.clientX, e.clientY);
  if (f) zeigeTip(f, e.clientX, e.clientY); else if (S.hover) verbergeTip();
}
function turmKlick(e) {
  if (S.modus !== 'turm' || S.busy || S.intro) return;
  const f = etageBei(e.clientX, e.clientY);
  if (e.pointerType === 'mouse' || (!e.pointerType && !touchGeraet)) { if (f) zuWohnung(wohnungAuf(f)); }
  else if (f) zeigeKarte(f); else { $('#karte').classList.remove('auf'); verbergeTip(); }
}
for (const el of [canvas, $('#turmfoto')]) {
  el.addEventListener('pointermove', e => { if (!S.ziehen) turmBewegung(e); });
  el.addEventListener('click', turmKlick);
  el.addEventListener('pointerleave', () => { if (S.modus === 'turm' && !handy()) verbergeTip(); });
}
// Ziehen, das auf einem Raumpunkt beginnt, dreht trotzdem das Modell; nur kurzes Tippen öffnet den Raum
$('#pins').addEventListener('pointerdown', e => {
  const p = e.target.closest('.pin'); if (!p || S.modus !== 'plan') return;
  S.ziehen = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t0: performance.now(), pin: true }; S.pinGezogen = false; S.planV = 0; p.setPointerCapture(e.pointerId);
});
$('#pins').addEventListener('pointermove', e => {
  if (!S.ziehen || !S.ziehen.pin) return;
  const dx = e.clientX - S.ziehen.x, dy = e.clientY - S.ziehen.y; S.ziehen.x = e.clientX; S.ziehen.y = e.clientY;
  if (Math.hypot(e.clientX - S.ziehen.x0, e.clientY - S.ziehen.y0) > 8) S.ziehen.weg = true;
  if (S.ziehen.weg) planZiehen(dx, dy);
});
$('#pins').addEventListener('pointerup', () => { if (S.ziehen && S.ziehen.pin) { S.pinGezogen = !!S.ziehen.weg; planLos(S.ziehen); S.ziehen = null; } });
// Grundriss drehen: folgt dem Finger direkt, merkt sich das Tempo und läuft nach dem Loslassen aus
function planZiehen(dx, dy) {
  const jetztT = performance.now(), z = S.ziehen, dtm = Math.max(8, jetztT - (z.tL || jetztT - 16)) / 1000; z.tL = jetztT;
  S.planDreh -= dx * 0.006; S.planNeig = THREE.MathUtils.clamp(S.planNeig - dy * 0.004, -0.55, 0.42); S.planZug = jetztT;
  S.planV = S.planV * 0.55 + (-dx * 0.006 / dtm) * 0.45;
}
function planLos(z) { if (!z || performance.now() - (z.tL || 0) > 90) S.planV = 0; S.planV = THREE.MathUtils.clamp(S.planV * 0.7, -3, 3); S.planZug = performance.now(); }
canvas.addEventListener('pointermove', e => {
  if (!S.ziehen) return;
  const dx = e.clientX - S.ziehen.x, dy = e.clientY - S.ziehen.y; S.ziehen.x = e.clientX; S.ziehen.y = e.clientY;
  if (WE.aktiv) { if (Math.hypot(e.clientX - S.ziehen.x0, e.clientY - S.ziehen.y0) > 8) S.ziehen.weg = true; WE.yaw += dx * 0.0045; WE.pitch = THREE.MathUtils.clamp(WE.pitch + dy * 0.0035, -WE.pgrenze, WE.pgrenze); return; }
  if (S.modus === 'plan' && !S.busy) planZiehen(dx, dy);
  if (S.modus === 'raum') { S.blickYaw = THREE.MathUtils.clamp(S.blickYaw + dx * 0.004, -1.2, 1.2); S.blickPitch = THREE.MathUtils.clamp(S.blickPitch + dy * 0.003, -0.4, 0.4); }
});
canvas.addEventListener('pointerdown', e => {
  const warDrin = !!WE.aktiv;
  if (S.modus === 'raum' && S.foto && !WE.aktiv && !S.busy && raumDaten(S.raum) && raumDaten(S.raum).welt) zeigeWelt(S.raum);
  if (S.modus !== 'turm') { S.ziehen = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t0: performance.now(), drin: warDrin }; canvas.setPointerCapture(e.pointerId); if (S.modus === 'plan') S.planV = 0; }
});
canvas.addEventListener('pointerup', e => {
  const z = S.ziehen; S.ziehen = null; if (S.modus === 'plan') planLos(z);
  // kurzes Tippen/Klicken ohne Ziehen = dorthin gehen
  if (z && z.drin && WE.aktiv && !z.weg && performance.now() - z.t0 < 450) weltTippen(e.clientX, e.clientY);
});
canvas.addEventListener('pointermove', e => {
  if (!WE.aktiv || S.ziehen || e.pointerType !== 'mouse' || !WE.G || WE.pfad) return;
  const t = performance.now(); if (t - WE.hover < 90) return; WE.hover = t;
  const w = weltZielBei(e.clientX, e.clientY);
  if (w) { const z = w[w.length - 1]; weltRing.position.x = z.x; weltRing.position.z = z.z; WE.ringBis = t + 400; }
});
canvas.addEventListener('pointerleave', () => { WE.ringBis = 0; });
// Etagenleiste am Handy
(() => {
  const L = $('#leiste'); let an = false;
  const wahl = e => { const r = L.getBoundingClientRect(); const k = THREE.MathUtils.clamp((e.clientY - r.top) / r.height, 0, 1); zeigeKarte(Math.round(T.etagen - k * (T.etagen - T.erste))); };
  L.addEventListener('pointerdown', e => { an = true; L.setPointerCapture(e.pointerId); wahl(e); });
  L.addEventListener('pointermove', e => { if (an) wahl(e); });
  L.addEventListener('pointerup', () => { an = false; });
})();
canvas.addEventListener('wheel', e => { if (WE.aktiv) { weltGehen(-e.deltaY * 0.0012); return; } if (S.modus === 'plan' && !S.busy) { S.planZoom = THREE.MathUtils.clamp(S.planZoom * Math.exp(THREE.MathUtils.clamp(e.deltaY, -120, 120) * 0.0016), 0.58, 1.4); S.planZug = performance.now(); } }, { passive: true });
$('#pTurm').onclick = () => { stopAuto(); zumTurm(); }; $('#rPlan').onclick = () => { stopAuto(); zumPlan(); };

// ---------- Video-Führung: KI-Clips ohne Schnitt hintereinander (Endbild eines Clips = Startbild des nächsten)
// daten.js: fuehrung: [{ video, raum }, …] je Wohnungstyp. Zwei Videos im Wechsel, das nächste ist schon geladen.
const FU = { clips: [], i: 0, a: 0, v: [...document.querySelectorAll('#fuehrung video')], offen: false };
function fuehrungStart(ab = 0) {
  const t = S.w && TY[S.w.typ]; if (!t || !t.fuehrung) return;
  FU.clips = t.fuehrung; FU.offen = true; verbergeTip && verbergeTip();
  $('#fTitel').textContent = 'Führung · ' + t.name; $('#fEtg').textContent = `${S.w.etage}. ETAGE · ${t.name.toUpperCase()}`;
  const k = $('#fKapitel'); k.innerHTML = '';
  for (const id of [...new Set(FU.clips.map(c => c.raum))]) {
    const r = t.raeume.find(q => q.id === id), b = document.createElement('button');
    b.textContent = r ? r.name : id; b.dataset.id = id; b.onclick = () => fuehrungSpiele(FU.clips.findIndex(c => c.raum === id), true); k.appendChild(b);
  }
  $('#fEnde').classList.remove('an'); $('#fuehrung').classList.add('auf'); fuehrungSpiele(ab, true);
}
function fuehrungSpiele(i, neu = false) {
  const c = FU.clips[i]; if (!c) return; FU.i = i;
  if (neu) { const w = FU.v[1 - FU.a]; w.pause(); w.removeAttribute('src'); w.load(); }
  const v = FU.v[FU.a], n = FU.v[1 - FU.a];
  const datei = x => x.video + (touchGeraet ? '-720.mp4' : '.mp4');   // Handy: 720p (≈1,7 MB je 5 s)
  if (v.getAttribute('src') !== datei(c)) v.src = datei(c);
  v.currentTime = 0; v.play().catch(() => {}); v.classList.add('an'); n.classList.remove('an'); n.pause();
  const t = TY[S.w.typ], r = t.raeume.find(q => q.id === c.raum);
  $('#fName').textContent = r ? r.name : ''; $('#fEnde').classList.remove('an');
  document.querySelectorAll('#fKapitel button').forEach(b => b.classList.toggle('an', b.dataset.id === c.raum));
  const nx = FU.clips[i + 1]; if (nx) { n.src = datei(nx); n.load(); }
  v.onended = () => { if (!FU.offen || FU.i !== i) return; if (FU.clips[i + 1]) { FU.a = 1 - FU.a; fuehrungSpiele(i + 1); } else $('#fEnde').classList.add('an'); };
}
function fuehrungZu() { FU.offen = false; FU.v.forEach(v => v.pause()); $('#fuehrung').classList.remove('auf'); }
$('#pFuehrung').onclick = () => rundgangStart();
$('#rAuto').onclick = () => { if (S.auto) stopAuto(); else rundgangStart(); };
$('#fZu').onclick = fuehrungZu; $('#fPlan').onclick = fuehrungZu; $('#fNochmal').onclick = () => fuehrungStart(0);
(() => {   // unscharfer Hintergrund aus dem laufenden Video (Handy hochkant) + Fortschritt
  const cv = $('#fHinter'), g = cv.getContext('2d');
  const los = () => {
    if (FU.offen) {
      const v = FU.v[FU.a]; if (v.readyState >= 2) { try { g.drawImage(v, 0, 0, cv.width, cv.height); } catch {} }
      const gesamt = FU.clips.length, teil = v.duration ? v.currentTime / v.duration : 0;
      $('#fBalken').style.width = ((FU.i + teil) / gesamt * 100).toFixed(2) + '%';
    }
    requestAnimationFrame(los);
  };
  requestAnimationFrame(los);
})();
$('#rAnsicht').onclick = () => { S.fotoWunsch = !S.foto; zeigeFoto(S.raum); };
$('#rWelt').onclick = () => { if (WE.aktiv) { verlasseWelt(); zeigeFoto(S.raum); } else zeigeWelt(S.raum); };
addEventListener('keyup', e => { const t = { w: 'v', arrowup: 'v', s: 'z', arrowdown: 'z', a: 'l', d: 'r' }[e.key.toLowerCase()]; if (t) WE.tasten.delete(t); });
addEventListener('blur', () => WE.tasten.clear());
addEventListener('keydown', e => {
  if (WE.aktiv) {
    const k = e.key.toLowerCase();
    const t = { w: 'v', arrowup: 'v', s: 'z', arrowdown: 'z', a: 'l', d: 'r' }[k];
    if (t) { WE.tasten.add(t); e.preventDefault(); return; }
  }
  if (e.key === 'Escape' && FU.offen) return fuehrungZu();
  if (e.key === 'Escape') stopAuto();
  if (e.key === 'Escape') { if (document.querySelector('.dialog.auf')) return schliesse(); if (S.modus === 'raum') zumPlan(); else if (S.modus === 'plan') zumTurm(); }
  if (S.modus === 'raum' && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
    const ids = TY[S.w.typ].rundgang, i = ids.indexOf(S.raum); zuRaum(ids[(i + (e.key === 'ArrowRight' ? 1 : ids.length - 1)) % ids.length]);
  }
});

// ---------- Dialoge
const oeffne = id => $(id).classList.add('auf');
function schliesse() { document.querySelectorAll('.dialog.auf').forEach(d => d.classList.remove('auf')); }
document.querySelectorAll('.dialog').forEach(d => d.addEventListener('click', e => { if (e.target === d || e.target.hasAttribute('data-zu')) schliesse(); }));
$('#navAus').onclick = () => { $('#aListe').innerHTML = P.ausstattung.map(a => `<li>${a}</li>`).join(''); oeffne('#dAus'); };
$('#navPh').onclick = () => zuWohnung(wohnungAuf(T.etagen));
$('#navListe').onclick = () => {
  $('#lZeilen').innerHTML = ''; [...WL].reverse().forEach(w => {
    const b = document.createElement('button'); b.className = 'zeile';
    b.innerHTML = `<b>${etgTxt(w.etage)}</b><div>${TY[w.typ].name}<div class="tw" style="margin:2px 0 0">${kurz(w)}</div></div><span class="chip ${w.status}">${w.status === 'frei' ? preisTxt(w.preis) : STATUS[w.status]}</span>`;
    b.onclick = () => { schliesse(); zuWohnung(w); }; $('#lZeilen').appendChild(b);
  });
  oeffne('#dListe');
};
const anfrage = () => { $('#fBetreff').textContent = S.w ? `${TY[S.w.typ].name} · ${etgTxt(S.w.etage)}. Etage` : 'Private Besichtigung'; oeffne('#dAnfrage'); };
$('#navCta').onclick = anfrage; $('#pAnfrage').onclick = anfrage;
$('#fForm').onsubmit = e => {
  e.preventDefault(); const d = new FormData(e.target);
  const text = `Anfrage: ${$('#fBetreff').textContent}\n\nName: ${d.get('name')}\nE-Mail: ${d.get('mail')}\nTelefon: ${d.get('tel')}\n\n${d.get('text')}`;
  location.href = `mailto:${P.mail}?subject=${encodeURIComponent('Anfrage ' + P.name + ' · ' + $('#fBetreff').textContent)}&body=${encodeURIComponent(text)}`;
  schliesse();
};

// ---------- Bildschleife
addEventListener('resize', () => { ansicht(); if (S.modus === 'turm' && !S.busy) setCam(turmPose()); });
// Im versteckten Fenster geladen (Größe 0, z. B. Claude-Browser im Hintergrund): Bildpuffer wären 0 groß und das Bild bliebe schwarz → einmal neu laden, sobald es sichtbar wird
if (!innerWidth || !innerHeight) addEventListener('resize', function neu() { if (innerWidth && innerHeight) { removeEventListener('resize', neu); location.reload(); } });
const tmp = new V3(), tmp2 = new V3();
let letzte = performance.now(), leer = false;
// Aufnahme (tools/aufnahme.mjs): S.manuell = true hält die Schleife an, APP.schritt(ms) rechnet genau ein Bild mit fester Zeit
// Raum-Punkte im 3D-Grundriss: erst NACH dem Kamera-Update dieses Bildes projizieren (vorher lagen sie ein Bild hinterher und
// zitterten beim Drehen), Kamera- und Modell-Matrix frisch rechnen, Lage per transform mit Kommastellen (kein Layout, kein Pixelraster)
function pinsSetzen() {
  cam.updateMatrixWorld(); S.wb.group.updateMatrixWorld();
  for (const p of document.querySelectorAll('.pin')) {
    const r = S.wb.raeume.find(r => r.id === p.dataset.id); if (!r) continue;
    const v = S.wb.group.localToWorld(tmp2.copy(r.mitte).setY(1.4)).project(cam);
    p.style.transform = `translate3d(${((v.x + 1) / 2 * innerWidth).toFixed(2)}px, ${((1 - v.y) / 2 * innerHeight).toFixed(2)}px, 0) translate(-50%, -50%)`;
  }
}
function bild(now) { if (!S.manuell) bildKern(now); requestAnimationFrame(bild); }
function bildKern(now) {
  const echt = Math.min(0.25, (now - letzte) / 1000), dt = Math.min(0.05, echt); letzte = now;
  const nah = r => 1 - Math.exp(-dt * r);   // Anteil je Bild für weiches Nachführen (unabhängig von der Bildrate)
  for (let i = tweens.length - 1; i >= 0; i--) {
    // dt statt echter Zeit: hakt ein Bild, läuft die Bewegung danach weiter statt zu springen
    const tw = tweens[i]; tw.t = Math.min(1, tw.t + dt * 1000 / tw.ms); tw.upd(tw.e(tw.t));
    if (tw.t >= 1) { tweens.splice(i, 1); tw.res(); }
  }
  S.sel += (S.selZiel - S.sel) * nah(S.selZiel ? 9 : 5);   // Etage leuchtet zügig auf und klingt langsamer ab
  TU.uni.uSelAmt.value = S.sel; TU.rm.opacity = S.sel * 0.95; TU.rahmen.visible = S.sel > 0.01;
  $('#etgPoly').style.opacity = S.sel;
  const t = (now - S.t0) / 1000;
  W0.tick(t); renderer.toneMappingExposure = (S.expBasis || 1) * S.hell;
  cam.position.copy(S.cam.pos); cam.fov = S.cam.fov;
  if (S.modus === 'turm') {
    // Maus verschiebt die Kamera leicht (gedämpft), dazu ein sehr langsames Schweben; blendet nach Fahrten weich wieder ein
    S.mausW.lerp(S.maus, nah(2.6));
    S.paraW = (S.paraW || 0) + ((!S.busy && !S.intro && !S.ref ? 1 : 0) - (S.paraW || 0)) * nah(S.busy ? 6 : 1.6);
    if (!S.ref) { cam.position.x += (S.mausW.x * 3 + Math.sin(t * 0.07) * 2) * S.paraW; cam.position.y += (-S.mausW.y * 1.5 + Math.sin(t * 0.045 + 1) * 0.6) * S.paraW; }
    cam.lookAt(S.cam.ziel);
  } else if (S.modus === 'plan') {
    // frei drehen (ganz herum) und neigen: nach dem Loslassen läuft der Schwung aus; nach 3,5 s Ruhe dreht sich das Modell
    // ganz langsam weiter (läuft weich an). Mausrad: weiches Heran-/Wegfahren in festen Grenzen.
    const frei = !S.busy && !S.ref && !S.ziehen;
    if (!S.ziehen) { S.planDreh += S.planV * dt; S.planV *= Math.exp(-dt * 5.5); }
    const autoZiel = frei && now - S.planZug > 3500 ? 1 : 0;
    S.planAuto += (autoZiel - S.planAuto) * nah(autoZiel ? 0.8 : 5);
    S.planDreh += 0.05 * S.planAuto * dt;
    S.planZoomIst += (S.planZoom - S.planZoomIst) * nah(7);
    const d = tmp.copy(S.cam.pos).sub(S.cam.ziel), sph = new THREE.Spherical().setFromVector3(d);
    sph.theta += S.planDreh; sph.phi = THREE.MathUtils.clamp(sph.phi + S.planNeig, 0.22, 1.42); sph.radius *= S.planZoomIst;
    d.setFromSpherical(sph); cam.position.copy(S.cam.ziel).add(d); cam.lookAt(S.cam.ziel);
  } else {
    if (S.testDreh) { S.blickYaw += S.testDreh; S.blickYawIst = S.blickYaw; }   // nur für Messungen (tools/flimmer.mjs)
    // Die Kamera steht nie ganz still: Sie gleitet sehr langsam in den Raum (nach einem Schnitt ist sie beim Aufblenden schon
    // in Bewegung und rollt aus, nach einer Fahrt läuft das Gleiten weich an) und schwebt kaum merklich wie auf einem Gimbal.
    const ruhe = !!(S.gang || S.ref || S.still), tt = ruhe ? 0 : Math.max(0, (now - S.raumT) / 1000);
    // in kleinen Räumen (Bad, Ankleide) nur ein Drittel so weit, sonst fährt die Kamera aus dem gewählten Bildausschnitt heraus
    const rr = S.wb && S.wb.raeume.find(q => q.id === S.raum), vk = rr && (rr.weit || rr.art === 'bad' || rr.art === 'ankleide' || rr.flaeche < 12) ? 0.3 : 1;
    const vor = ruhe ? 0 : vk * (S.raumSchnitt ? 0.42 * (1 - Math.exp(-tt / 3.4)) : 0.4 * weich(0, 18, tt));
    const sw = ruhe ? 0 : weich(0, 5, tt), schwYaw = Math.sin(tt * 0.19) * 0.0042 * sw, schwPit = Math.sin(tt * 0.13 + 1.3) * 0.0018 * sw;
    // Umsehen: der Blick folgt dem Finger weich
    S.blickYawIst += (S.blickYaw - S.blickYawIst) * nah(12); S.blickPitchIst += (S.blickPitch - S.blickPitchIst) * nah(12);
    const d = tmp.copy(S.cam.ziel).sub(S.cam.pos);
    cam.position.addScaledVector(tmp2.copy(d).setY(0).normalize(), vor); cam.position.y += Math.sin(tt * 0.16 + 0.4) * 0.006 * sw;
    d.applyAxisAngle(new V3(0, 1, 0), -(S.blickYawIst + schwYaw)); d.y -= (S.blickPitchIst + schwPit) * d.length();
    cam.lookAt(tmp2.copy(cam.position).add(d));
  }
  if (S.modus === 'plan') { const d = cam.position.distanceTo(S.cam.ziel); cam.near = THREE.MathUtils.clamp(d * 0.04, 0.1, 3); cam.far = d * 3 + 80; }
  else if (S.modus === 'raum' && PP.an) { cam.near = 0.08; cam.far = 300; }   // Umgebung kommt über camFern
  else { cam.near = 4; cam.far = 9000; }
  if (S.ausblick) S.ausblick(cam);   // Werkzeug: eigene Kamera für Panorama-Aufnahmen des Ausblicks (ohne Wohnung)
  cam.updateProjectionMatrix();
  if (S.modus === 'plan' && S.wb && !document.body.classList.contains('planfoto')) pinsSetzen();
  W0.himmel.position.copy(cam.position);
  PANO.pruefe(cam, W0.skyline.group.visible && !S.keinFoto, S.expBasis);
  if (WE.aktiv && S.modus === 'raum') {
    weltCam.aspect = innerWidth / innerHeight;
    // weites Sichtfeld: 100° quer (Querformat), am Handy hochkant bis 95° senkrecht
    weltCam.fov = THREE.MathUtils.clamp(2 * Math.atan(Math.tan(WE.hfov / 2 * Math.PI / 180) / weltCam.aspect) * 180 / Math.PI, 60, 95);
    WE.pitch = THREE.MathUtils.clamp(WE.pitch, -WE.pgrenze, WE.pgrenze);
    const dt = Math.min(0.05, (now - (WE.zeit || now)) / 1000); WE.zeit = now;
    if (WE.tasten.size) { const v = 1.4 * dt; weltGehen(((WE.tasten.has('v') ? 1 : 0) - (WE.tasten.has('z') ? 1 : 0)) * v, ((WE.tasten.has('r') ? 1 : 0) - (WE.tasten.has('l') ? 1 : 0)) * v); }
    // gleichmäßig gehen (max. 2,2 m/s), am Ende sanft abbremsen
    const zp = WE.pfad && WE.pfad.length ? WE.pfad[0] : WE.ziel, weg = tmp.subVectors(zp, WE.pos), rest = weg.length();
    const schritt = dt * THREE.MathUtils.clamp(WE.ziel.distanceTo(WE.pos) * 4, 0.4, 1.8);
    if (rest > schritt) WE.pos.addScaledVector(weg, schritt / rest);
    else { WE.pos.copy(zp); if (WE.pfad) { WE.pfad.shift(); if (!WE.pfad.length) WE.pfad = null; } }
    weltRing.material.opacity = THREE.MathUtils.lerp(weltRing.material.opacity, now < WE.ringBis ? 0.75 : 0, 0.2);
    weltCam.position.copy(WE.pos); weltCam.rotation.set(WE.pitch, WE.yaw, 0); weltCam.updateProjectionMatrix();
    renderer.render(weltSzene, weltCam); leer = false;
  } else if (!verdeckt()) { if (PP.an) { if (PP.ao) PP.ao.enabled = S.modus === 'raum'; PP.bloom.enabled = S.modus !== 'plan'; PP.c.render(dt); } else renderer.render(scene, cam); /* Grundriss ohne Leuchten: das deckte den blauen Hintergrund schwarz zu */ leer = false; }
  else if (!leer) { renderer.clear(); leer = true; }
}

// ---------- Referenzbilder für die Foto-Erzeugung (tools/referenz.mjs)
// Stellt die Kamera fest ein und liefert Etagen-Umrisse bzw. Raumpunkte in Bildkoordinaten (0..1).
function projiziere(v) { const p = v.clone().project(cam); return [+((p.x + 1) / 2).toFixed(4), +((1 - p.y) / 2).toFixed(4)]; }
function huelle(pts) {
  pts = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const kreuz = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], hi = [];
  for (const p of pts) { while (lo.length >= 2 && kreuz(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (const p of pts.slice().reverse()) { while (hi.length >= 2 && kreuz(hi[hi.length - 2], hi[hi.length - 1], p) <= 0) hi.pop(); hi.push(p); }
  return lo.slice(0, -1).concat(hi.slice(0, -1));
}
async function referenz(art, typ) {
  S.ref = true; tweens.length = 0; S.busy = false;
  document.querySelectorAll('#kopf,#hinweis,#fuss,#pins,#panel,#raumui,#karte,#leiste,#tip,#punkt,#linie,#vignette').forEach(e => e.style.visibility = 'hidden');
  if (art === 'turm') {
    S.wb = null; setModus('turm'); setCam(turmPose()); S.maus.set(0, 0); markiere(null, false); S.sel = 0;
    await warte(300); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
    const etagen = {}, a = TU.W / 2 + 1.1, d = TU.D / 2 + 1.1;
    for (let f = T.erste; f <= T.etagen; f++) {
      const y0 = TU.fy(f), y1 = y0 + T.eh, pts = [];
      for (const x of [-a, a]) for (const y of [y0, y1]) for (const z of [-d, d]) pts.push(projiziere(new V3(x, y, z)));
      etagen[f] = huelle(pts);
    }
    return { art, etagen };
  }
  const w = WL.find(q => q.typ === typ), wb = wohnungBau(typ); S.w = w; S.wb = wb;
  wb.group.position.set(0, TU.fy(w.etage) + 0.36, 0); wb.group.updateMatrixWorld(true);
  setModus('plan'); S.planDreh = 0; S.planNeig = 0; setCam(isoPose(wb, w.etage)); await warte(300); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
  const punkte = {};
  for (const id of TY[typ].rundgang) { const r = wb.raeume.find(q => q.id === id); punkte[id] = projiziere(wb.group.localToWorld(r.mitte.clone().setY(1.0))); }
  return { art, typ, punkte };
}

// Rundum-Ansichten eines Raums für 3D-Welten: Standpunkt Raummitte auf 1,5 m, Horizont gerade,
// 90° Bildwinkel, Blickrichtung 0 = zum Ziel des Raumfotos, 90 = rechts, 180 = hinten, 270 = links.
async function rundum(typ, id, az) {
  S.ref = true; tweens.length = 0; S.busy = false; S.fotoWunsch = false; S.foto = false;
  document.querySelectorAll('#kopf,#hinweis,#fuss,#pins,#panel,#raumui,#karte,#leiste,#tip,#punkt,#linie,#vignette').forEach(e => e.style.visibility = 'hidden');
  fotoBox.classList.remove('an'); fotoImgs.forEach(i => i.classList.remove('sicht'));
  const w = WL.find(q => q.typ === typ), wb = wohnungBau(typ); S.w = w; S.wb = wb;
  wb.group.position.set(0, TU.fy(w.etage) + 0.36, 0); wb.group.updateMatrixWorld(true);
  const r = wb.raeume.find(q => q.id === id); S.raum = id; setModus('raum');
  const pos = wb.group.localToWorld(r.mitte.clone().setY(1.5)), ziel = wb.group.localToWorld(r.blick.ziel.clone());
  const dir = ziel.sub(pos).setY(0).normalize();
  const fov = 2 * Math.atan(Math.tan(Math.PI / 4) / cam.aspect) * 180 / Math.PI;
  setCam({ pos, ziel: pos.clone().add(dir), fov }); S.blickYaw = S.blickYawIst = az * Math.PI / 180; S.blickPitch = S.blickPitchIst = 0;
  await warte(500);
  return { typ, id, az, pos: pos.toArray().map(v => +v.toFixed(3)), dir: dir.toArray().map(v => +v.toFixed(3)), fov: +fov.toFixed(2) };
}

// ---------- Start
// Start wie ein Filmanfang: Die Szene geht aus dem Dunkel auf, die Kamera steigt vom Wasser auf und zieht zurück,
// im Turm gehen die Fenster von unten nach oben an, dann erst kommen Kopfzeile und Hinweis.
function intro(nurFahrt = false) {   // nurFahrt: nur die Kamerafahrt, hell und mit leuchtenden Fenstern (Vorlage für Genjutsu)
  const ziel = turmPose(), stufen = T.etagen - T.erste + 1;
  setCam({ pos: new V3(-ziel.pos.z * 0.13, 6, ziel.pos.z * 0.55), ziel: new V3(0, TU.hoehe * 0.4, 0), fov: ziel.fov });
  if (nurFahrt) { S.hell = 1; TU.uni.uAn.value = 99; return kameraFahrt(ziel, 6400, ease.aus, true); }
  S.hell = 0.14; TU.uni.uAn.value = -4; S.intro = true;
  tween(3600, k => { S.hell = 0.14 + 0.86 * k; }, ease.sinus);
  tween(4200, k => { TU.uni.uAn.value = -4 + (stufen + 12) * k; }, ease.sinus).then(() => { TU.uni.uAn.value = 99; });
  kameraFahrt(ziel, 6400, ease.aus, true);
  warte(1100).then(() => document.body.classList.remove('start'));
  warte(3300).then(() => { S.intro = false; document.body.classList.remove('start2'); });
}
const ohneIntro = () => { S.hell = 1; S.intro = false; TU.uni.uAn.value = 99; document.body.classList.remove('start', 'start2'); };
function vorlage(an = true) {
  S.still = an;
  document.querySelectorAll('#kopf,#hinweis,#fuss,#pins,#panel,#raumui,#karte,#leiste,#tip,#punkt,#linie,#vignette,#blende').forEach(e => { e.style.visibility = an ? 'hidden' : ''; });
}
window.APP = { PANO, GANG, LICHT, PP, W0, scene, cam, raumGang, intro, ease, vorlage, MT: materialien(), manuell: an => { S.manuell = an; S.uhr = letzte; }, schritt: ms => { S.uhr += ms; bildKern(S.uhr); }, setModus: m => setModus(m), zuWohnung: f => zuWohnung(wohnungAuf(f)), zuRaum, zumPlan, zumTurm, zeigeTip: f => zeigeTip(f), zeigeKarte, referenz, rundum, S, WE, FU, zeigeWelt, verlasseWelt, rundgangStart, stopAuto, wohnungAuf, setzeAktiv: an => { S.aktiv = an; } };
setModus('turm'); setCam(turmPose());
const start = turmPose();
requestAnimationFrame(bild);
const ladeBilder = [FO.turm && FO.turm.bild].filter(Boolean).map(src => new Promise(r => { const i = $('#turmfoto img'); i.onload = i.onerror = r; i.src = src; }));
Promise.all([document.fonts.ready, new Promise(r => setTimeout(r, 300)), ...ladeBilder]).then(async () => {
  wohnungBau('A'); wohnungBau('SKY');
  // Shader für Grundriss und Räume schon beim Laden übersetzen, sonst hakt der erste Wechsel
  for (const typ of ['A', 'SKY']) {
    S.wb = cache[typ]; S.wb.group.position.set(0, TU.fy(18), 0); S.wb.group.updateMatrixWorld(true);
    for (const m of ['plan', 'raum']) { setModus(m); renderer.compile(scene, cam); }
  }
  S.wb = null; setModus('turm'); layoutFotos();
  $('#laden').style.opacity = 0; setTimeout(() => $('#laden').remove(), 1300);
  const m = location.hash.match(/^#etage-(\d+)(?:\/(\w+))?/);
  if (m && wohnungAuf(+m[1])) { ohneIntro(); setCam(start); await zuWohnung(wohnungAuf(+m[1])); if (m[2]) zuRaum(m[2]); }
  else if (turmFotoAn()) { ohneIntro(); setCam(start); zoomEbene($('#turmfoto'), [0.5, 0.45], 1.08, 0); await warte(50); zoomEbene($('#turmfoto'), null, 1, 2600); }
  else if (new URLSearchParams(location.search).has('ruhig')) ohneIntro();   // ?ruhig = ohne Startfahrt (für Messungen)
  else intro();
});
