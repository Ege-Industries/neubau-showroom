/**
 * feldkante3d.js – Musterhaus FELDKANTE (Musterprojekt, frei erfunden) prozedural in Three.js.
 * Gemeinsames Modul für alle Neubaublick-Startseiten, damit überall dasselbe Haus steht.
 * Maße und Fensterraster stammen aus dem Blender-Modell (raeume3d/skripte/bauen_feldkante.py).
 *
 * Einbinden (Importmap der Seite):
 *   { "imports": { "three": "/vendor/three/build/three.module.min.js", "three/addons/": "/vendor/three/addons/" } }
 *
 *   import * as THREE from 'three';
 *   import { erstelleHaus, erstelleGrundstueck, richteRendererEin, WOHNUNGEN, KAMERAS } from '../gemeinsam3d/feldkante3d.js';
 *   richteRendererEin(renderer);                         // Farbraum, Tone-Mapping, Belichtung
 *   const haus = erstelleHaus({ stil: 'echt' });          // 'echt' | 'modell' (weißes Architekturmodell, ohne Texturen)
 *   scene.add(haus.gruppe);                               // enthält Licht (Himmel + Sonne) und Kontaktschatten
 *   await haus.bereit;                                    // Texturen geladen (bei 'modell' sofort)
 *   scene.add(erstelleGrundstueck({ stil: 'echt' }).gruppe);   // optional; { umgebung: true } mit Straße, Nachbarn, Baumkanten
 *
 * Rückgabe von erstelleHaus():
 *   gruppe        THREE.Group  – das ganze Haus (Ursprung Hausmitte am Boden)
 *   wohnungen     Map 'WE 01' … 'WE 13' → { gruppe, nr, etage, typ, zimmer, flaeche, preis, status, mitte: Vector3, aussen: Vector3, daten }
 *                 Jede Wohnung ist eine eigene Gruppe (Fassadenfläche, Fenster, Balkon/Terrasse, Overlay, Klickfläche).
 *                 gruppe.position ist anfangs (0,0,0) – die Geometrie liegt in Hauskoordinaten.
 *                 Herausfahren z. B.: w.gruppe.position.z = 4 (4 m nach Süden). mitte/aussen: Punkte für Beschriftungen.
 *   geschosse     [EG, OG1, OG2, SG] – Gruppen; Wohnungen und Treppenhaus-Teile hängen im jeweiligen Geschoss.
 *   licht         Gruppe mit HemisphereLight + DirectionalLight (Sonne). Eigene Lichter? haus.licht.removeFromParent().
 *   klickflaechen Meshes für den Raycaster (unsichtbar), userData.nr = 'WE 08'.
 *   setzeAbend(t)          0 = Tag … 1 = Abend: Sonne sinkt, Himmel wird blau, Fenster gehen nach und nach an.
 *   setzeStatusFarben(an)  frei grün, reserviert gelb, verkauft grau – dezentes Fassaden-Overlay je Wohnung.
 *   hebeHervor(nr|null, farbe?)  eine Wohnung hervorheben (Overlay + Umriss), null = aus.
 *   setzeStil(stil)        zwischen 'echt' und 'modell' umschalten (gleiche Geometrie, andere Materialien).
 *   setzeSonne(azimutGrad, hoeheGrad)   Kompass: 0 = Nord, 90 = Ost, 180 = Süd, 270 = West.
 *   himmelFarbe(t)         passende Hintergrundfarbe für scene.background / Nebel.
 *   bereit        Promise, erfüllt sobald alle Texturen geladen sind.
 *   entsorge()    Geometrien, Materialien und Texturen freigeben.
 *
 * Koordinaten: Meter. Ursprung = Hausmitte am Boden (Gelände ±0,00).
 *   +X = Osten, −X = Westen, +Y = oben, +Z = Süden (Gartenseite mit Balkonen), −Z = Norden (Straße, Eingang, Treppenhaus).
 *   (So ist das System rechtshändig wie Three.js; von Süden betrachtet liegt Westen links wie auf v2-quer.jpg.)
 *   Haus 30 × 13 m (X −15…15, Z −6,5…6,5), Attika +9,62 m, Staffelgeschoss X −8…8, Z −6,5…2,9, Dach bis +12,62 m.
 *   Je Vollgeschoss von West nach Ost: Typ C (West-Ecke), A, A* (Mitte, Süd), B (Ost-Ecke).
 *   EG = WE 01–04, 1. OG = WE 05–08, 2. OG = WE 09–12, Staffelgeschoss = WE 13.
 */
import * as THREE from 'three';

// ============================================================================ Daten (FELDKANTE.md)
const we = (nr, etage, geschoss, typ, lage, zimmer, flaeche, aussen, status, preis, preisProQm) =>
  Object.freeze({ nr, etage, geschoss, typ, lage, zimmer, flaeche, aussen, status, preis, preisProQm });
/** Alle 13 Wohnungen (Musterprojekt, alle Preise erfunden). geschoss: 0 EG, 1 1. OG, 2 2. OG, 3 Staffelgeschoss. */
export const WOHNUNGEN = Object.freeze([
  we('WE 01', 'EG', 0, 'C', 'West-Ecke', 4, 95.6, 'Garten ca. 140 m² + Terrasse', 'verkauft', 472900, 4947),
  we('WE 02', 'EG', 0, 'A', 'Süd', 2, 56.4, 'Garten ca. 70 m² + Terrasse', 'frei', 306900, 5441),
  we('WE 03', 'EG', 0, 'A*', 'Süd', 2, 56.4, 'Garten ca. 75 m² + Terrasse', 'reserviert', 306900, 5441),
  we('WE 04', 'EG', 0, 'B', 'Ost-Ecke', 3, 79.2, 'Garten ca. 120 m² + Terrasse', 'verkauft', 403900, 5100),
  we('WE 05', '1. OG', 1, 'C', 'West-Ecke', 4, 95.6, 'Balkon 13,6 m²', 'frei', 482900, 5051),
  we('WE 06', '1. OG', 1, 'A', 'Süd', 2, 56.4, 'Balkon 10 m²', 'verkauft', 312900, 5548),
  we('WE 07', '1. OG', 1, 'A*', 'Süd', 2, 56.4, 'Balkon 10 m²', 'frei', 312900, 5548),
  we('WE 08', '1. OG', 1, 'B', 'Ost-Ecke', 3, 79.2, 'Balkon 12 m²', 'frei', 411900, 5201),
  we('WE 09', '2. OG', 2, 'C', 'West-Ecke', 4, 95.6, 'Balkon 13,6 m²', 'reserviert', 491900, 5145),
  we('WE 10', '2. OG', 2, 'A', 'Süd', 2, 56.4, 'Balkon 10 m²', 'verkauft', 318900, 5654),
  we('WE 11', '2. OG', 2, 'A*', 'Süd', 2, 56.4, 'Balkon 10 m²', 'frei', 318900, 5654),
  we('WE 12', '2. OG', 2, 'B', 'Ost-Ecke', 3, 79.2, 'Balkon 12 m²', 'verkauft', 419900, 5302),
  we('WE 13', 'Staffelgeschoss', 3, 'P', 'Süd, West, Ost', 3, 127.4, 'Dachterrasse 90 m²', 'frei', 776900, 6098),
]);
/** Statusfarben fürs Overlay (dürfen vor setzeStatusFarben() geändert werden). */
export const STATUS_FARBEN = { frei: new THREE.Color('#2fb36b'), reserviert: new THREE.Color('#f2b01e'), verkauft: new THREE.Color('#8b9096') };
/** Hervorhebung (Standard). */
export const HERVOR_FARBE = new THREE.Color('#ff8a1f');
/** Himmelsrichtungen im Hauskoordinatensystem. */
export const RICHTUNG = Object.freeze({ norden: new THREE.Vector3(0, 0, -1), sueden: new THREE.Vector3(0, 0, 1), osten: new THREE.Vector3(1, 0, 0), westen: new THREE.Vector3(-1, 0, 0) });
/** Wichtige Maße in Metern. */
export const MASSE = Object.freeze({ laenge: 30, tiefe: 13, attika: 9.62, staffelOberkante: 12.62, geschosshoehe: 3.0, ffb: [0.30, 3.30, 6.30, 9.30] });
/**
 * Kameras wie auf den Blender-Bildern. pos/ziel in Hauskoordinaten, fov = vertikal (bei 16:9), versatzY = Lens-Shift
 * aus Blender (Anteil der Bildbreite; mit camera.setViewOffset nachbilden, sonst einfach weglassen),
 * sonne = [Azimut, Höhe] wie im Blender-Bild → haus.setzeSonne(...K.sonne).
 *  garten  = v2-quer.jpg (Südansicht, alle 13 Wohnungen)   strasse = v1-quer.jpg (Nordost, Eingang/Treppenhaus)
 */
export const KAMERAS = Object.freeze({
  garten: blenderKamera([12.5, -47.0, 8.5], 2.75, 46, -0.103, [218, 28]),
  strasse: blenderKamera([44.0, 37.6, 1.65], 209.5, 28, 0.172, [52, 16]),
  gartenSchraeg: blenderKamera([-12.0, -19.0, 2.2], 43.2, 28, 0.086, [218, 28]),
  suedost: blenderKamera([40.0, -19.0, 2.2], -41.0, 28, 0.115, [218, 28]),
});
function blenderKamera(p, az, mm, sy, sonne) {
  const a = az * Math.PI / 180; const pos = new THREE.Vector3(p[0] - 15, p[2], 6.5 - p[1]);
  const ziel = pos.clone().add(new THREE.Vector3(Math.sin(a), 0, -Math.cos(a)).multiplyScalar(30));
  const fov = 2 * Math.atan(18 / mm * 9 / 16) * 180 / Math.PI;
  return Object.freeze({ pos, ziel, fov, versatzY: sy, mm, sonne: Object.freeze(sonne) });
}

// ============================================================================ Hausdaten (Blender-Koordinaten: x 0…30 W→O, y 0…13 S→N, z oben)
const HX = 30, HY = 13, T = 0.30, FT = 0.19, RAFF = 0.20, H_T = 2.35;
const FFB = [0.30, 3.30, 6.30, 9.30];
const BAND = [[-0.15, 3.05], [3.05, 6.05], [6.05, 9.62]];
const Z_KLINKER = 3.05, Z_ATTIKA = 9.62, Z_DACH = 9.28;
const SG = { x0: 7.0, x1: 23.0, y0: 3.6, y1: 13.0, ffb: 9.30, z1: 12.02, ok: 12.62 };
const OEFF_VOLL = [
  ['S', 'bt', 1.00, 2.26], ['S', 'ft', 4.30, 1.26], ['S', 'fk', 6.90, 1.26], ['S', 'ft', 10.20, 1.26], ['S', 'bt', 12.25, 2.26],
  ['S', 'bt', 15.49, 2.26], ['S', 'ft', 18.54, 1.26], ['S', 'fk', 21.84, 1.26], ['S', 'ft', 24.44, 1.26], ['S', 'bt', 26.74, 2.26],
  ['W', 'ft', 1.20, 1.26], ['W', 'ft', 5.40, 1.26], ['W', 'f', 9.70, 1.26],
  ['E', 'ft', 1.20, 1.26], ['E', 'ft', 5.40, 1.26], ['E', 'f', 9.70, 1.26],
  ['N', 'ft', 1.60, 1.26], ['N', 'ft', 4.60, 1.26], ['N', 'fb', 7.20, 0.76], ['N', 'fk', 10.00, 1.26],
  ['N', 'fsk', 16.05, 0.95], ['N', 'fk', 18.74, 1.26], ['N', 'fb', 22.04, 0.76], ['N', 'f', 24.14, 1.26], ['N', 'ft', 27.14, 1.26],
];
const OEFF_SG = [
  ['S', 'fs', 7.90, 4.00], ['S', 'fs', 12.40, 4.00], ['S', 'ft', 17.10, 1.26], ['S', 'fs', 19.40, 2.80],
  ['W', 'fs', 4.40, 2.40], ['W', 'ft', 9.60, 1.00],
  ['E', 'ft', 4.60, 1.26], ['E', 'fb', 9.40, 1.26],
  ['N', 'f', 8.60, 1.26], ['N', 'fst', 16.00, 0.90], ['N', 'fb', 19.00, 1.26],
];
const TYPMASSE = { bt: [0, H_T], ft: [0, H_T], f: [0.90, 1.45], fk: [1.00, 1.35], fb: [1.35, 1.00], fst: [0.90, 1.45], fs: [0, 2.55], tuer: [0, 2.30], fsk: [0, 2.98] };
const EINHEITEN = [{ typ: 'C', x0: 0, x1: 8.8 }, { typ: 'A', x0: 8.8, x1: 15 }, { typ: 'A*', x0: 15, x1: 21.2 }, { typ: 'B', x0: 21.2, x1: 30 }];
const NORD = [[0, 8.8], [8.8, 12.6], [17.4, 21.2], [21.2, 30]];
const KERN_X = [12.6, 17.4];
const BALKONE = [ // je Einheit: Rechtecke + Geländerpfad (Blender)
  { e: 0, rects: [[-1.6, -1.6, 5.9, 0], [-1.6, 0, 0, 3.9]], pfad: [[5.9, 0], [5.9, -1.6], [-1.6, -1.6], [-1.6, 3.9], [0, 3.9]] },
  { e: 1, rects: [[9.9, -2.0, 15.0, 0]], pfad: [[9.9, 0], [9.9, -2.0], [15.0, -2.0]], trenn: 15.0 },
  { e: 2, rects: [[15.0, -2.0, 20.1, 0]], pfad: [[15.0, -2.0], [20.1, -2.0], [20.1, 0]] },
  { e: 3, rects: [[24.1, -1.6, 31.6, 0], [30.0, 0, 31.6, 3.9]], pfad: [[24.1, 0], [24.1, -1.6], [31.6, -1.6], [31.6, 3.9], [30.0, 3.9]] },
];
const TERRASSEN = [
  { e: 0, rects: [[-2.6, -2.8, 6.3, 0], [-2.6, 0, 0, 4.4]] }, { e: 1, rects: [[9.6, -3.0, 15.0, 0]], trenn: 15.0 },
  { e: 2, rects: [[15.0, -3.0, 20.4, 0]] }, { e: 3, rects: [[23.7, -2.8, 32.6, 0], [30.0, 0, 32.6, 4.4]] },
];
const FALLROHRE = [['S', 9.15], ['S', 20.85], ['N', 0.35], ['N', 29.65], ['N', 12.38], ['N', 17.62]];
const FAS = { S: { achse: 'x', aussen: 0, innen: 1 }, N: { achse: 'x', aussen: HY, innen: -1 }, W: { achse: 'y', aussen: 0, innen: 1 }, E: { achse: 'y', aussen: HX, innen: -1 } };
const FAS_SG = { S: { achse: 'x', aussen: SG.y0, innen: 1 }, N: { achse: 'x', aussen: SG.y1, innen: -1 }, W: { achse: 'y', aussen: SG.x0, innen: 1 }, E: { achse: 'y', aussen: SG.x1, innen: -1 } };
// Flächen eines Quaders je Fassade: aussen / innen / uMin / uMax  (Buchstaben = Quaderflächen s n w o t b)
const FL_FAS = { S: { aussen: 's', innen: 'n', uMin: 'w', uMax: 'o' }, N: { aussen: 'n', innen: 's', uMin: 'w', uMax: 'o' },
  W: { aussen: 'w', innen: 'o', uMin: 's', uMax: 'n' }, E: { aussen: 'o', innen: 'w', uMin: 's', uMax: 'n' } };
// Geschlossene Raffstores wie auf den Blender-Bildern: [seite, u0, geschoss, Anteil]
const RAFFSTORES = [['S', 10.20, 2, 1.0], ['S', 1.00, 1, 0.45], ['N', 18.74, 0, 0.55], ['E', 5.40, 1, 1.0], ['N', 24.14, 2, 0.35]];
// Textur-Kachelgrößen (Meter)
const UV = { putz: [1 / 3, 1 / 3], klinker: [1 / 3.2, 1 / 3.2], laercheG: [1 / 0.68, 1 / 2.6], laercheSG: [1 / 0.896, 1 / 2.6], deck: [1 / 1.184, 1 / 2.6], platten: [1 / 1.2, 1 / 1.2] };

const FARB_ROLLEN = new Set(['putz', 'klinker', 'laerche', 'pflanze', 'laub']);
const nrVon = (g, e) => 'WE ' + String(g * 4 + e + 1).padStart(2, '0');

// ============================================================================ Zufall (fest, damit jede Seite gleich aussieht)
function zufallsquelle(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ============================================================================ Geometrie-Sammler (ein Mesh je Material und Gruppe)
class Sammler {
  constructor(opt = {}) { this.p = []; this.n = []; this.u = []; this.i = []; this.c = opt.farben ? [] : null; this.s = opt.schwelle ? [] : null; this.anz = 0; this.farbe = [1, 1, 1]; this.schwelle = 2; this.farbFn = null; }
  v(x, y, z, nx, ny, nz, u, w) {
    this.p.push(x, y, z); this.n.push(nx, ny, nz); this.u.push(u, w);
    if (this.c) { if (this.farbFn) { const h = this.farbFn(x, y, z); this.c.push(h, h, h); } else this.c.push(this.farbe[0], this.farbe[1], this.farbe[2]); }
    if (this.s) this.s.push(this.schwelle);
    return this.anz++;
  }
  leer() { return this.i.length === 0; }
  geometrie() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    if (this.c) g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    if (this.s) g.setAttribute('aSchwelle', new THREE.Float32BufferAttribute(this.s, 1));
    g.setIndex(this.i); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
  }
}
const ECKEN = {
  s: (a) => [[a[0], a[2], a[5]], [a[1], a[2], a[5]], [a[1], a[3], a[5]], [a[0], a[3], a[5]]],
  n: (a) => [[a[1], a[2], a[4]], [a[0], a[2], a[4]], [a[0], a[3], a[4]], [a[1], a[3], a[4]]],
  o: (a) => [[a[1], a[2], a[5]], [a[1], a[2], a[4]], [a[1], a[3], a[4]], [a[1], a[3], a[5]]],
  w: (a) => [[a[0], a[2], a[4]], [a[0], a[2], a[5]], [a[0], a[3], a[5]], [a[0], a[3], a[4]]],
  t: (a) => [[a[0], a[3], a[5]], [a[1], a[3], a[5]], [a[1], a[3], a[4]], [a[0], a[3], a[4]]],
  b: (a) => [[a[1], a[2], a[5]], [a[0], a[2], a[5]], [a[0], a[2], a[4]], [a[1], a[2], a[4]]],
};
const NORMALE = { s: [0, 0, 1], n: [0, 0, -1], o: [1, 0, 0], w: [-1, 0, 0], t: [0, 1, 0], b: [0, -1, 0] };
const WELT_UV = { s: (p) => [p[0], p[1]], n: (p) => [-p[0], p[1]], o: (p) => [-p[2], p[1]], w: (p) => [p[2], p[1]], t: (p) => [p[0], -p[2]], b: (p) => [p[0], p[2]] };
const FLACH_UV = [[0, 0], [1, 0], [1, 1], [0, 1]];
/** Blender-Quader → Three-AABB [X0, X1, Y0, Y1, Z0, Z1] */
function aabb(x0, y0, z0, x1, y1, z1) { return [Math.min(x0, x1) - 15, Math.max(x0, x1) - 15, Math.min(z0, z1), Math.max(z0, z1), 6.5 - Math.max(y0, y1), 6.5 - Math.min(y0, y1)]; }
function flaeche(s, a, f, opt) {
  const E = ECKEN[f](a), N = NORMALE[f], su = opt && opt.uv ? opt.uv[0] : 1, sv = opt && opt.uv ? opt.uv[1] : 1, flach = opt && opt.flach;
  const i0 = s.anz;
  for (let k = 0; k < 4; k++) { const uv = flach ? FLACH_UV[k] : WELT_UV[f](E[k]); s.v(E[k][0], E[k][1], E[k][2], N[0], N[1], N[2], uv[0] * su, uv[1] * sv); }
  s.i.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
}
/** Quader in Blender-Koordinaten. opt.ohne = 'snwotb' (weggelassene Flächen), opt.uv = Maßstab, opt.ziel = { f: andererSammler } */
function quader(s, x0, y0, z0, x1, y1, z1, opt = {}) {
  if (Math.abs(x1 - x0) < 1e-5 || Math.abs(y1 - y0) < 1e-5 || Math.abs(z1 - z0) < 1e-5) return;
  const a = aabb(x0, y0, z0, x1, y1, z1); const ohne = opt.ohne || '';
  for (const f of 'snwotb') { if (ohne.includes(f)) continue; flaeche((opt.ziel && opt.ziel[f]) || s, a, f, opt); }
}
function l2w(f, u, d, z) { const q = f.aussen + f.innen * d; return f.achse === 'x' ? [u, q, z] : [q, u, z]; }
/** Quader in Fassadenkoordinaten (u entlang, d nach innen, z hoch). ohne: Liste aus 'aussen','innen','uMin','uMax','oben','unten' */
function lquader(s, seite, f, u0, u1, d0, d1, z0, z1, opt = {}) {
  const a = l2w(f, u0, d0, z0), b = l2w(f, u1, d1, z1);
  let ohne = ''; for (const k of (opt.ohneL || [])) ohne += k === 'oben' ? 't' : k === 'unten' ? 'b' : FL_FAS[seite][k];
  let ziel = null; if (opt.zielL) { ziel = {}; for (const k in opt.zielL) ziel[k === 'oben' ? 't' : k === 'unten' ? 'b' : FL_FAS[seite][k]] = opt.zielL[k]; }
  quader(s, a[0], a[1], a[2], b[0], b[1], b[2], { ohne: ohne + (opt.ohne || ''), uv: opt.uv, flach: opt.flach, ziel });
}
const p3 = (x, y, z) => [x - 15, z, 6.5 - y];
/** freies Viereck (Three-Koordinaten), Wicklung wird nach der Normale ausgerichtet */
function viereck(s, P, nrm, uvs = FLACH_UV) {
  const ax = P[1][0] - P[0][0], ay = P[1][1] - P[0][1], az = P[1][2] - P[0][2], bx = P[2][0] - P[0][0], by = P[2][1] - P[0][1], bz = P[2][2] - P[0][2];
  const cx = ay * bz - az * by, cy = az * bx - ax * bz, cz = ax * by - ay * bx;
  if (cx * nrm[0] + cy * nrm[1] + cz * nrm[2] < 0) { P = [P[0], P[3], P[2], P[1]]; uvs = [uvs[0], uvs[3], uvs[2], uvs[1]]; }
  const i0 = s.anz; for (let k = 0; k < 4; k++) s.v(P[k][0], P[k][1], P[k][2], nrm[0], nrm[1], nrm[2], uvs[k][0], uvs[k][1]);
  s.i.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
}
/** fertige BufferGeometry (beliebig) mit Matrix anhängen */
function anhaengen(s, geo, m) {
  const g = geo.index ? geo : geo; const pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv;
  const nm = new THREE.Matrix3().getNormalMatrix(m); const v = new THREE.Vector3(), n = new THREE.Vector3(); const i0 = s.anz;
  for (let k = 0; k < pos.count; k++) {
    v.fromBufferAttribute(pos, k).applyMatrix4(m); n.fromBufferAttribute(nor, k).applyMatrix3(nm).normalize();
    s.v(v.x, v.y, v.z, n.x, n.y, n.z, uv ? uv.getX(k) : 0, uv ? uv.getY(k) : 0);
  }
  if (g.index) for (let k = 0; k < g.index.count; k++) s.i.push(i0 + g.index.getX(k)); else for (let k = 0; k < pos.count; k++) s.i.push(i0 + k);
}
/** gedrehter Quader (Three-Koordinaten): Mitte, Größe [x,y,z], Drehung als Euler */
const _bg = new THREE.BoxGeometry(1, 1, 1);
function quaderGedreht(s, mitte, groesse, euler) {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(...mitte), new THREE.Quaternion().setFromEuler(euler), new THREE.Vector3(...groesse)); anhaengen(s, _bg, m);
}
/** senkrechtes Rohr (Prisma) von z0 bis z1 an Blender-Punkt (x,y) */
function rohr(s, x, y, z0, z1, r, seg = 6) {
  const i0 = s.anz;
  for (let k = 0; k <= seg; k++) { const a = k / seg * Math.PI * 2; const c = Math.cos(a), sn = Math.sin(a); const q = p3(x + c * r, y + sn * r, 0);
    s.v(q[0], z0, q[2], c, 0, -sn, k / seg, 0); s.v(q[0], z1, q[2], c, 0, -sn, k / seg, 1); }
  for (let k = 0; k < seg; k++) { const a = i0 + k * 2; s.i.push(a, a + 2, a + 3, a, a + 3, a + 1); }
}

// ============================================================================ Öffnungen
function oeffnungen() {
  const L = [];
  const neu = (seite, typ, u0, w, ffb, g, sg) => { const [bru, h] = TYPMASSE[typ]; const zb = ffb + bru, zt = zb + h;
    const o = { seite, typ, u0, u1: u0 + w, w, ffb, bru, h, g, sg, zb, zt, ztO: zt + ((typ === 'fs' || typ === 'tuer' || typ === 'fsk' || sg) ? 0 : RAFF), fas: sg ? FAS_SG[seite] : FAS[seite] };
    o.nr = weNr(o); L.push(o); return o; };
  for (let g = 0; g < 3; g++) {
    for (const [s, typ, u0, w] of OEFF_VOLL) neu(s, typ, u0, w, FFB[g], g, false);
    if (g === 0) { const o = neu('N', 'tuer', 13.40, 2.10, FFB[0] - 0.28, 0, false); o.zt = o.zb + 2.58; o.ztO = o.zt; o.h = 2.58; }
  }
  for (const [s, typ, u0, w] of OEFF_SG) neu(s, typ, u0, w, SG.ffb, 3, true);
  const rnd = zufallsquelle(2028);
  for (const o of L) {
    o.variante = Math.floor(rnd() * 4);
    const r = rnd(); o.schwelle = o.nr === 'TH' ? 0.32 : (r < 0.3 ? 2 : 0.18 + rnd() * 0.75);
    if (o.typ === 'fb') o.schwelle = rnd() < 0.5 ? 2 : 0.6 + rnd() * 0.3;
    o.raff = 0; for (const [s, u0, g, t] of RAFFSTORES) if (s === o.seite && Math.abs(u0 - o.u0) < 0.01 && g === o.g && !o.sg) o.raff = t;
    if (o.raff >= 1) o.schwelle = 2;
  }
  return L;
}
function weNr(o) {
  if (o.sg) return o.typ === 'fst' ? 'TH' : 'WE 13';
  const uc = o.u0 + o.w / 2;
  if (o.seite === 'N' && uc >= 12.6 && uc <= 17.4) return 'TH';
  const e = o.seite === 'W' ? 0 : o.seite === 'E' ? 3 : (uc < 8.8 ? 0 : uc < 15 ? 1 : uc < 21.2 ? 2 : 3);
  return nrVon(o.g, e);
}

// ============================================================================ Bauteile
/** Gebackener Schatten (Ecken-Helligkeit) unter Balkonen und dem Staffeldach: [seite, u0, u1, zOberkante, Tiefe, Stärke] */
const SCHATTEN_VOLL = [];
for (const g of [1, 2]) { const z = FFB[g] - 0.24;
  for (const [u0, u1] of [[0, 5.9], [9.9, 20.1], [24.1, 30]]) SCHATTEN_VOLL.push({ seite: 'S', u0, u1, z, tief: 1.7, a: 0.42 });
  SCHATTEN_VOLL.push({ seite: 'W', u0: 0, u1: 3.9, z, tief: 1.7, a: 0.42 }, { seite: 'E', u0: 0, u1: 3.9, z, tief: 1.7, a: 0.42 }); }
const SCHATTEN_SG = [{ seite: 'S', u0: SG.x0, u1: SG.x1, z: SG.z1, tief: 1.3, a: 0.38 }, { seite: 'W', u0: SG.y0, u1: SG.y1, z: SG.z1, tief: 0.7, a: 0.2 }, { seite: 'E', u0: SG.y0, u1: SG.y1, z: SG.z1, tief: 0.7, a: 0.2 }];
function schattenWert(z, regs) { let f = 1; for (const r of regs) if (z < r.z + 1e-4) { const t = Math.min(1, Math.max(0, (r.z - z) / r.tief)); f *= 1 - r.a * (1 - t) * (1 - t); } return f; }
/**
 * Wandstück einer Fassade mit Öffnungen. Gebaut als Raster aus Zellen, deren Kanten an allen Öffnungs- und
 * Schattengrenzen der ganzen Fassadenseite liegen – so gibt es keine T-Stöße (keine hellen Haarrisse) zwischen
 * Nachbarstücken und Wohnungen. Laibungen entstehen als Seitenflächen der Zellen neben leeren Zellen.
 */
function wand(teile, rolle, rolleLaibung, seite, f, u0, u1, z0, z1, dicke, oeff, opt = {}) {
  const s = teile(rolle), sl = teile(rolleLaibung || rolle); const vor = opt.vor || 0; const E5 = 1e-4;
  const alle = oeff.filter(o => o.seite === seite && o.ztO > z0 + E5 && o.zb < z1 - E5);
  const imU = alle.filter(o => o.u0 < u1 - E5 && o.u1 > u0 + E5);
  const sch = (opt.schatten || []).filter(r => r.seite === seite);
  const rund = (v) => Math.round(v * 1e4) / 1e4; const sortiert = (set) => [...new Set([...set].map(rund))].sort((a, b) => a - b);
  const zs = [z0, z1]; for (const o of alle) zs.push(Math.max(z0, o.zb), Math.min(z1, o.ztO));
  for (const r of sch) for (const z of [r.z, r.z - r.tief * 0.35, r.z - r.tief]) if (z > z0 + E5 && z < z1 - E5) zs.push(z);
  const us = [u0, u1]; for (const o of imU) us.push(Math.max(u0, o.u0), Math.min(u1, o.u1));
  for (const r of sch) for (const u of [r.u0, r.u1]) if (u > u0 + E5 && u < u1 - E5) us.push(u);
  const Z = sortiert(zs), U = sortiert(us); const nI = U.length - 1, nK = Z.length - 1;
  const leer = (i, k) => { if (i < 0 || k < 0 || i >= nI || k >= nK) return false; const um = (U[i] + U[i + 1]) / 2, zm = (Z[k] + Z[k + 1]) / 2;
    return imU.some(o => um > o.u0 && um < o.u1 && zm > o.zb && zm < o.ztO); };
  const eL = opt.endeMin ? 1 : 0, eR = opt.endeMax ? 1 : 0, eO = opt.oben ? 1 : 0, eU = opt.unten ? 1 : 0;
  for (let i = 0; i < nI; i++) {
    const um = (U[i] + U[i + 1]) / 2; const regs = sch.filter(r => um > r.u0 && um < r.u1);
    const fn = regs.length ? (x, y) => schattenWert(y, regs) : null; if (s.c) s.farbFn = fn; if (sl.c) sl.farbFn = fn;
    for (let k = 0; k < nK; k++) {
      if (leer(i, k)) continue;
      const ohne = []; const ziel = {}; if (!opt.innen) ohne.push('innen');
      const seiteFl = (name, code) => { if (code === 0) ohne.push(name); else if (code === 2) ziel[name] = sl; };
      seiteFl('uMin', i === 0 ? eL : (leer(i - 1, k) ? 2 : 0)); seiteFl('uMax', i === nI - 1 ? eR : (leer(i + 1, k) ? 2 : 0));
      seiteFl('unten', k === 0 ? eU : (leer(i, k - 1) ? 2 : 0)); seiteFl('oben', k === nK - 1 ? eO : (leer(i, k + 1) ? 2 : 0));
      lquader(s, seite, f, U[i], U[i + 1], opt.d0 ?? -vor, dicke, Z[k], Z[k + 1], { ohneL: ohne, zielL: ziel, uv: opt.uv });
    }
  }
  s.farbFn = null; sl.farbFn = null;
}
/** Fenster/Tür: Rahmen, Flügel, Glas, Fensterbank, Raffstore-Kasten (alles anthrazit) */
function fenster(teile, o) {
  const r = teile('rahmen'), gl = teile('glas'); const f = o.fas, s = o.seite; const u0 = o.u0, u1 = o.u1, zb = o.zb, zt = o.zt;
  const d0 = o.sg ? 0.10 : FT, d1 = d0 + 0.08, rb = 0.07; const typ = o.typ;
  let felder;
  if (typ === 'bt') felder = [[u0, u0 + 0.98, true], [u0 + 0.98, u1, false]];
  else if (typ === 'fs') { const n = o.w <= 3.0 ? 2 : 3; felder = []; for (let i = 0; i < n; i++) felder.push([u0 + i * o.w / n, u0 + (i + 1) * o.w / n, i === 1]); }
  else if (typ === 'tuer') felder = [[u0, u0 + 1.25, true], [u0 + 1.25, u1, false]];
  else felder = [[u0, u1, true]];
  const zu = 0.05; const ohneR = ['innen'];
  lquader(r, s, f, u0, u1, d0, d1, zt - rb, zt, { ohneL: [...ohneR, 'oben'] });
  lquader(r, s, f, u0, u1, d0, d1, zb, zb + (o.bru > 0 ? rb : zu), { ohneL: [...ohneR, 'unten'] });
  lquader(r, s, f, u0, u0 + rb, d0, d1, zb, zt, { ohneL: [...ohneR, 'uMin', 'oben', 'unten'] });
  lquader(r, s, f, u1 - rb, u1, d0, d1, zb, zt, { ohneL: [...ohneR, 'uMax', 'oben', 'unten'] });
  const zbi = zb + (o.bru > 0 ? rb : zu), zti = zt - rb;
  gl.schwelle = o.schwelle;
  felder.forEach(([a, b, fl], i) => {
    const ai = a + (i === 0 ? rb : 0.045), bi = b - (i === felder.length - 1 ? rb : 0.045);
    if (i > 0) lquader(r, s, f, a - 0.045, a + 0.045, d0, d1, zbi, zti, { ohneL: [...ohneR, 'oben', 'unten'] });
    let ga = ai, gb = bi, g0 = zbi, g1 = zti;
    if (fl) { const sb = 0.062, dd0 = d0 + 0.012;
      lquader(r, s, f, ai, bi, dd0, d1, zti - sb, zti, { ohneL: [...ohneR, 'oben', 'uMin', 'uMax'] });
      lquader(r, s, f, ai, bi, dd0, d1, zbi, zbi + sb, { ohneL: [...ohneR, 'unten', 'uMin', 'uMax'] });
      lquader(r, s, f, ai, ai + sb, dd0, d1, zbi + sb, zti - sb, { ohneL: [...ohneR, 'oben', 'unten', 'uMin'] });
      lquader(r, s, f, bi - sb, bi, dd0, d1, zbi + sb, zti - sb, { ohneL: [...ohneR, 'oben', 'unten', 'uMax'] });
      ga = ai + sb; gb = bi - sb; g0 = zbi + sb; g1 = zti - sb; }
    const dg = d0 + 0.04, w = 0.25, va = ((o.variante + i) % 4) * w;
    const P = [l2w(f, ga, dg, g0), l2w(f, gb, dg, g0), l2w(f, gb, dg, g1), l2w(f, ga, dg, g1)].map(q => p3(...q));
    const nb = { S: [0, 0, 1], N: [0, 0, -1], W: [-1, 0, 0], E: [1, 0, 0] }[s];
    const spiegel = s === 'N' || s === 'W';
    const uvs = [[va + (spiegel ? w : 0), 0], [va + (spiegel ? 0 : w), 0], [va + (spiegel ? 0 : w), 1], [va + (spiegel ? w : 0), 1]];
    viereck(gl, P, nb, uvs);
  });
  if (o.bru > 0) {
    lquader(r, s, f, u0 - 0.005, u1 + 0.005, -0.06, d0 + 0.01, zb - 0.03, zb, { ohneL: ['innen'] });
    lquader(r, s, f, u0 - 0.005, u1 + 0.005, -0.066, -0.057, zb - 0.07, zb - 0.03, { ohneL: ['innen', 'oben'] });
  }
  if (!(typ === 'fs' || typ === 'tuer' || typ === 'fsk') && !o.sg) {
    lquader(r, s, f, u0, u1, 0.025, d0 + 0.02, zt, zt + RAFF, { ohneL: ['innen', 'oben', 'uMin', 'uMax'] });
    lquader(r, s, f, u0, u0 + 0.028, 0.035, 0.085, zb, zt, { ohneL: ['innen', 'uMin', 'oben'] });
    lquader(r, s, f, u1 - 0.028, u1, 0.035, 0.085, zb, zt, { ohneL: ['innen', 'uMax', 'oben'] });
    if (o.raff > 0.02) { const z = zt - o.raff * (zt - zb); teile('raff'); lquader(teile('raff'), s, f, u0 + 0.03, u1 - 0.03, 0.03, 0.09, z, zt, { ohneL: ['innen', 'oben'], uv: [1, 1 / 0.072] }); }
  }
  // französischer Balkon (bodentief, ohne Balkon, nicht EG)
  if (o.franz) { lquader(r, s, f, u0 + 0.03, u1 - 0.03, 0.035, 0.075, zb + 0.06, zb + 0.12, { ohneL: ['innen'] });
    lquader(r, s, f, u0 + 0.035, u1 - 0.035, 0.04, 0.07, zb + 0.995, zb + 1.02, { ohneL: ['innen'] });
    const P = [l2w(f, u0 + 0.04, 0.055, zb + 0.12), l2w(f, u1 - 0.04, 0.055, zb + 0.12), l2w(f, u1 - 0.04, 0.055, zb + 0.995), l2w(f, u0 + 0.04, 0.055, zb + 0.995)].map(q => p3(...q));
    viereck(teile('glasgel'), P, { S: [0, 0, 1], N: [0, 0, -1], W: [-1, 0, 0], E: [1, 0, 0] }[s]); }
}
function imBalkon(o) {
  if (o.sg || o.g === 0 || o.seite === 'N') return false; const uc = o.u0 + o.w / 2;
  const q = o.seite === 'S' ? [uc, -0.8] : o.seite === 'W' ? [-0.8, uc] : [HX + 0.8, uc];
  return BALKONE.some(B => B.rects.some(([x0, y0, x1, y1]) => q[0] >= x0 && q[0] <= x1 && q[1] >= y0 && q[1] <= y1));
}

// ============================================================================ Texturen
const TEX_CACHE = new Map();
function texturLaden(datei, srgb, manager) {
  if (TEX_CACHE.has(datei)) return TEX_CACHE.get(datei);
  const t = new THREE.TextureLoader(manager).load(new URL('./tex/' + datei, import.meta.url).href);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  TEX_CACHE.set(datei, t); return t;
}
let _fensterTex = null, _himmelTex = null, _raffTex = null;
/** Innenraum-Leuchtbild hinter den Fenstern (4 Varianten nebeneinander), prozedural */
function fensterTextur() {
  if (_fensterTex) return _fensterTex;
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d');
  const V = [
    { d: '#f6d9a8', w: '#b58a5c', b: '#3b281a', l: [64, 70], v: 'l', m: 1 }, { d: '#f3e2c4', w: '#a88563', b: '#2e2218', l: null, v: 'r', m: 2 },
    { d: '#ffd59a', w: '#c0915f', b: '#45301d', l: [40, 60], v: '', m: 0 }, { d: '#ead7bb', w: '#9c7f63', b: '#2a2018', l: [80, 78], v: 'lr', m: 1 }];
  V.forEach((v, k) => {
    x.save(); x.translate(k * 128, 0); x.beginPath(); x.rect(0, 0, 128, 256); x.clip();
    const g = x.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, v.d); g.addColorStop(0.35, v.w); g.addColorStop(0.72, v.w); g.addColorStop(0.74, v.b); g.addColorStop(1, '#1a130d');
    x.fillStyle = g; x.fillRect(0, 0, 128, 256); x.fillStyle = 'rgba(40,25,15,0.25)'; x.fillRect(18, 40, 92, 150);
    if (v.l) { const [lx, ly] = v.l; const rg = x.createRadialGradient(lx, ly, 2, lx, ly, 60); rg.addColorStop(0, 'rgba(255,240,200,1)'); rg.addColorStop(0.25, 'rgba(255,210,140,0.65)'); rg.addColorStop(1, 'rgba(255,200,120,0)');
      x.fillStyle = rg; x.fillRect(0, 0, 128, 256); x.fillStyle = '#fff3d6'; x.beginPath(); x.ellipse(lx, ly, 11, 6, 0, 0, Math.PI * 2); x.fill(); x.fillStyle = 'rgba(60,40,25,0.8)'; x.fillRect(lx - 1, 0, 2, ly - 6); }
    if (v.m === 1) { x.fillStyle = 'rgba(35,26,20,0.92)'; x.fillRect(10, 168, 80, 28); x.fillRect(10, 150, 14, 46); }
    if (v.m === 2) { x.fillStyle = 'rgba(30,22,16,0.9)'; x.fillRect(70, 110, 46, 86); x.fillStyle = 'rgba(210,170,120,0.5)'; for (let i = 0; i < 4; i++) x.fillRect(74, 116 + i * 20, 38, 3); }
    for (const sd of v.v) { const x0 = sd === 'l' ? 0 : 94; const vg = x.createLinearGradient(x0, 0, x0 + 34, 0);
      for (let i = 0; i <= 6; i++) vg.addColorStop(i / 6, i % 2 ? 'rgba(245,236,220,0.92)' : 'rgba(215,200,180,0.92)'); x.fillStyle = vg; x.fillRect(x0, 0, 34, 230); }
    x.restore();
  });
  _fensterTex = new THREE.CanvasTexture(c); _fensterTex.colorSpace = THREE.SRGBColorSpace; _fensterTex.anisotropy = 4; return _fensterTex;
}
/** Himmel als kleine Equirect-Textur (nur für Spiegelungen in Glas/PV) */
function himmelTextur() {
  if (_himmelTex) return _himmelTex;
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, '#3f6aa8'); g.addColorStop(0.3, '#7397c8'); g.addColorStop(0.46, '#b4c4d4'); g.addColorStop(0.5, '#c9d2da'); g.addColorStop(0.52, '#5f6656'); g.addColorStop(0.7, '#454a3c'); g.addColorStop(1, '#26281f');
  x.fillStyle = g; x.fillRect(0, 0, 256, 128);
  x.fillStyle = 'rgba(255,255,255,0.35)'; for (let i = 0; i < 9; i++) { x.beginPath(); x.ellipse(20 + i * 29, 30 + (i % 3) * 9, 22, 6, 0, 0, Math.PI * 2); x.fill(); }
  _himmelTex = new THREE.CanvasTexture(c); _himmelTex.mapping = THREE.EquirectangularReflectionMapping; _himmelTex.colorSpace = THREE.SRGBColorSpace; return _himmelTex;
}
/** Lamellen für geschlossene Raffstores */
function raffTextur() {
  if (_raffTex) return _raffTex;
  const c = document.createElement('canvas'); c.width = 8; c.height = 32; const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 32); g.addColorStop(0, '#5d6266'); g.addColorStop(0.75, '#3a3e42'); g.addColorStop(0.8, '#1c1f21'); g.addColorStop(1, '#2a2d30');
  x.fillStyle = g; x.fillRect(0, 0, 8, 32); _raffTex = new THREE.CanvasTexture(c); _raffTex.wrapS = _raffTex.wrapT = THREE.RepeatWrapping; _raffTex.colorSpace = THREE.SRGBColorSpace; return _raffTex;
}

// ============================================================================ Materialien
const lin = (r, g, b) => new THREE.Color().setRGB(r, g, b, THREE.LinearSRGBColorSpace);
function glasMaterial(farbe, metall, rau, env, uniforms) {
  const m = new THREE.MeshStandardMaterial({ color: farbe, metalness: metall, roughness: rau, envMap: env, envMapIntensity: 1, emissive: new THREE.Color('#ffe2bd'), emissiveMap: fensterTextur(), emissiveIntensity: 1 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uAbend = uniforms.uAbend; sh.uniforms.uAus = uniforms.uAus; sh.uniforms.uAn = uniforms.uAn;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aSchwelle;\nvarying float vSchwelle;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSchwelle = aSchwelle;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uAbend;\nuniform float uAus;\nuniform float uAn;\nvarying float vSchwelle;')
      .replace('#include <emissivemap_fragment>', `#ifdef USE_EMISSIVEMAP
        vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );
        float fkAn = smoothstep( vSchwelle, vSchwelle + 0.12, uAbend );
        totalEmissiveRadiance *= emissiveColor.rgb * mix( uAus * ( vSchwelle < 0.42 ? 1.7 : ( vSchwelle < 1.0 ? 0.55 : 0.3 ) ), uAn, fkAn );
      #endif`);
  };
  m.customProgramCacheKey = () => 'feldkante-glas';
  return m;
}
function materialSatz(stil, uniforms) {
  const env = himmelTextur(); const M = {};
  const manager = new THREE.LoadingManager(); let fertig; let laedt = false;
  const bereit = new Promise(r => { fertig = r; });
  manager.onStart = () => { laedt = true; }; manager.onLoad = () => fertig(); manager.onError = (u) => console.warn('FELDKANTE: Textur fehlt', u);
  const std = (o) => new THREE.MeshStandardMaterial(o);
  if (stil === 'modell') {
    M.putz = std({ color: '#f3f1ec', roughness: 0.95, vertexColors: true });
    M.klinker = std({ color: '#dcd8d0', roughness: 0.95, vertexColors: true });
    M.weiss = std({ color: '#faf9f6', roughness: 0.9 });
    M.rahmen = std({ color: '#b9b4ab', roughness: 0.8 });
    M.raff = std({ color: '#a39e95', roughness: 0.8 });
    M.glas = glasMaterial(new THREE.Color('#8ea1ab'), 0.35, 0.22, env, uniforms);
    M.laerche = std({ color: '#d9bb8e', roughness: 0.85, vertexColors: true });
    M.platten = std({ color: '#e4e0d8', roughness: 0.95 });
    M.sedum = std({ color: '#d6cfbd', roughness: 1 });
    M.kies = std({ color: '#ebe8e1', roughness: 1 });
    M.pv = std({ color: '#9a9da2', roughness: 0.6 });
    M.pflanze = std({ color: '#ebe7de', roughness: 0.9 });
    M.laub = std({ visible: false });
    M.glasgel = std({ color: '#ffffff', transparent: true, opacity: 0.22, roughness: 0.1, depthWrite: false, side: THREE.DoubleSide });
    M.lampe = std({ color: '#cccccc', emissive: '#ffc27a', emissiveIntensity: 0.2 });
  } else {
    const kl = texturLaden('klinker.webp', true, manager), kln = texturLaden('klinker_n.webp', false, manager);
    M.putz = std({ color: lin(0.84, 0.82, 0.79), map: texturLaden('putz.webp', true, manager), roughness: 0.93, vertexColors: true });
    M.klinker = std({ color: lin(0.50, 0.44, 0.42), map: kl, normalMap: kln, normalScale: new THREE.Vector2(1.1, 1.1), roughness: 0.88, vertexColors: true });
    M.weiss = std({ color: lin(0.70, 0.70, 0.68), roughness: 0.85 });
    M.rahmen = std({ color: lin(0.022, 0.025, 0.029), roughness: 0.5, metalness: 0.1, envMap: env, envMapIntensity: 0.3 });
    M.raff = std({ color: '#ffffff', map: raffTextur(), roughness: 0.5, metalness: 0.2, envMap: env, envMapIntensity: 0.4 });
    M.glas = glasMaterial(lin(0.075, 0.085, 0.10), 0.9, 0.08, env, uniforms);
    M.laerche = std({ color: lin(0.97, 1.0, 1.1), map: texturLaden('laerche.webp', true, manager), roughness: 0.78, vertexColors: true });
    M.platten = std({ color: lin(0.72, 0.72, 0.72), map: texturLaden('platten.webp', true, manager), roughness: 0.92 });
    M.sedum = std({ color: lin(0.10, 0.12, 0.05), roughness: 1 });
    M.kies = std({ color: lin(0.50, 0.49, 0.46), roughness: 1 });
    M.pv = std({ color: lin(0.012, 0.016, 0.03), roughness: 0.22, metalness: 0.5, envMap: env });
    M.pflanze = std({ color: '#ffffff', vertexColors: true, map: texturLaden('hecke.webp', true, manager), roughness: 0.95 });
    M.laub = std({ color: '#ffffff', vertexColors: true, map: texturLaden('laub.webp', true, manager), alphaTest: 0.42, roughness: 0.9 });
    M.glasgel = std({ color: lin(0.75, 0.85, 0.82), transparent: true, opacity: 0.16, roughness: 0.05, envMap: env, depthWrite: false, side: THREE.DoubleSide });
    M.lampe = std({ color: '#222222', emissive: '#ffc27a', emissiveIntensity: 0.2 });
  }
  if (stil === 'modell') M.pflanze.vertexColors = false;
  M.schnitt = M.weiss;
  for (const k in M) M[k].name = 'feldkante-' + stil + '-' + k;
  if (!laedt) fertig();
  Object.defineProperty(M, 'bereit', { value: bereit, enumerable: false });
  return M;
}

// ============================================================================ Kontaktschatten (weich, als Textur)
function kontaktSchatten() {
  const BX0 = -7, BX1 = 37, BY0 = -9, BY1 = 20; const W = 256, H = Math.round(W * (BY1 - BY0) / (BX1 - BX0));
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const sx = W / (BX1 - BX0), sy = H / (BY1 - BY0); const px = (bx) => (bx - BX0) * sx, py = (by) => (BY1 - by) * sy;
  const schatten = (blur, alpha, rects, dx = 0, dy = 0) => { x.save(); x.shadowColor = `rgba(0,0,0,${alpha})`; x.shadowBlur = blur; x.shadowOffsetX = 2000; x.fillStyle = '#000';
    for (const [x0, y0, x1, y1] of rects) x.fillRect(px(x0 + dx) - 2000, py(y1 + dy), (x1 - x0) * sx, (y1 - y0) * sy); x.restore(); };
  const haus = [[0, 0, 30, 13]]; const ter = TERRASSEN.flatMap(t => t.rects);
  schatten(34, 0.42, haus, 2.0, 2.5);
  schatten(16, 0.5, haus);
  schatten(4, 0.55, haus);
  schatten(5, 0.28, ter);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, toneMapped: false });
  // alphaMap liest den Grünkanal: Schwarz mit Alpha → in Graustufen umrechnen
  const d = x.getImageData(0, 0, W, H); for (let i = 0; i < d.data.length; i += 4) { const a = d.data[i + 3]; d.data[i] = d.data[i + 1] = d.data[i + 2] = a; d.data[i + 3] = 255; } x.putImageData(d, 0, 0); t.needsUpdate = true;
  t.colorSpace = THREE.NoColorSpace;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(BX1 - BX0, BY1 - BY0), m);
  mesh.rotation.x = -Math.PI / 2; mesh.position.set((BX0 + BX1) / 2 - 15, 0.015, 6.5 - (BY0 + BY1) / 2); mesh.renderOrder = -1; mesh.name = 'kontaktschatten';
  return mesh;
}

// ============================================================================ Licht
function sonnenRichtung(az, h) { const a = az * Math.PI / 180, e = h * Math.PI / 180; return new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); }
const TAG = { himmel: new THREE.Color('#dde7f3'), boden: new THREE.Color('#8b7d62'), sonne: new THREE.Color('#ffe8c8'), hg: new THREE.Color('#bcd2ea') };
const NACHT = { himmel: new THREE.Color('#5c7bbd'), boden: new THREE.Color('#33384a'), sonne: new THREE.Color('#ff9a5c'), hg: new THREE.Color('#1c2744') };
/** Hintergrundfarbe passend zu setzeAbend(t) */
export function himmelFarbe(t, ziel = new THREE.Color()) { return ziel.copy(TAG.hg).lerp(NACHT.hg, THREE.MathUtils.smoothstep(t, 0, 1)); }
/** Renderer-Grundeinstellungen für FELDKANTE (Farbraum, Tone-Mapping, Belichtung). */
export function richteRendererEin(renderer, opt = {}) {
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = opt.toneMapping ?? THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = opt.belichtung ?? 1.1;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  return renderer;
}

// ============================================================================ Haus
/**
 * Baut das Haus FELDKANTE.
 * @param {{stil?: 'echt'|'modell', licht?: boolean, schatten?: boolean}} [opt]
 */
export function erstelleHaus(opt = {}) {
  let stil = opt.stil === 'modell' ? 'modell' : 'echt';
  const uniforms = { uAbend: { value: 0 }, uAus: { value: 0.2 }, uAn: { value: 1.6 } };
  const saetze = {}; const satz = (s) => (saetze[s] ||= materialSatz(s, uniforms));
  const bereit = satz(stil).bereit;
  const OE = oeffnungen(); for (const o of OE) o.franz = (o.typ === 'ft' && !imBalkon(o) && o.g > 0 && !o.sg);
  const OE_VOLL = OE.filter(o => !o.sg), OE_SG = OE.filter(o => o.sg);
  const gruppe = new THREE.Group(); gruppe.name = 'FELDKANTE';
  const geschosse = ['EG', '1. OG', '2. OG', 'Staffelgeschoss'].map((n, i) => { const g = new THREE.Group(); g.name = n; g.userData.geschoss = i; gruppe.add(g); return g; });
  const meshes = []; const wohnungen = new Map(); const klickflaechen = [];
  const overlayMat = () => new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, toneMapped: false });
  const klickMat = new THREE.MeshBasicMaterial({ visible: false });

  const neueTeile = () => { const m = new Map(); const f = (rolle) => { if (!m.has(rolle)) m.set(rolle, new Sammler({ farben: FARB_ROLLEN.has(rolle), schwelle: rolle === 'glas' })); return m.get(rolle); }; f.map = m; return f; };
  const ablegen = (teile, ziel, versatz) => {
    for (const [rolle, s] of teile.map) { if (s.leer()) continue; const g = s.geometrie(); if (versatz) g.translate(-versatz.x, -versatz.y, -versatz.z);
      const mesh = new THREE.Mesh(g, satz(stil)[rolle]); mesh.userData.rolle = rolle; mesh.name = rolle; mesh.matrixAutoUpdate = false; mesh.updateMatrix();
      if (rolle === 'glasgel') mesh.renderOrder = 2; ziel.add(mesh); meshes.push(mesh); }
  };

  // ---------------------------------------------------------------- Wohnungen der Vollgeschosse
  for (let g = 0; g < 3; g++) for (let e = 0; e < 4; e++) {
    const nr = nrVon(g, e), E = EINHEITEN[e]; const teile = neueTeile(); const ov = new Sammler(), kl = new Sammler();
    const [z0, z1] = BAND[g]; const wr = g === 0 ? 'klinker' : 'putz'; const uvW = g === 0 ? UV.klinker : UV.putz;
    const meine = OE.filter(o => o.nr === nr);
    const zw = g === 2 ? Z_ATTIKA : z1; const wo = { oben: g === 2, innen: g === 2, uv: uvW, schatten: SCHATTEN_VOLL };
    // Stirnflächen nur an den Hausecken; an inneren Grenzen stattdessen zurückgesetzte Schnittflächen (sonst flimmert eine Haarlinie)
    wand(teile, wr, wr, 'S', FAS.S, E.x0, E.x1, z0, zw, T, OE_VOLL, { ...wo, endeMin: E.x0 === 0, endeMax: E.x1 === HX });
    wand(teile, wr, wr, 'N', FAS.N, NORD[e][0], NORD[e][1], z0, zw, T, OE_VOLL, { ...wo, endeMin: NORD[e][0] === 0, endeMax: NORD[e][1] === HX });
    // Hinterlegung der Fugen zu den Nachbarwohnungen (2 cm hinter der Fassade, gleiches Material): falls die GPU an der
    // gemeinsamen Kante ein Pixel offen lässt, sieht man dieselbe Wand statt einer dunklen Linie
    for (const [s, a, b] of [['S', E.x0, E.x1], ['N', NORD[e][0], NORD[e][1]]]) {
      if (a > 0) wand(teile, wr, wr, s, FAS[s], a - 0.01, a + 0.06, z0, zw, 0.025, OE_VOLL, { d0: 0.02, uv: uvW, schatten: SCHATTEN_VOLL });
      if (b < HX) wand(teile, wr, wr, s, FAS[s], b - 0.06, b + 0.01, z0, zw, 0.025, OE_VOLL, { d0: 0.02, uv: uvW, schatten: SCHATTEN_VOLL });
    }
    const sz0 = g === 0 ? 0 : z0, sz1 = g === 2 ? 9.2 : z1;
    // Schnittflächen zu den Nachbarn: eigenes Mesh, nur sichtbar, wenn die Wohnung verschoben ist (sonst Flimmern an der Fassadenkante)
    const schnitt = (x, nx, y0, y1, za, zb) => viereck(teile('schnitt'), [p3(x, y0, za), p3(x, y1, za), p3(x, y1, zb), p3(x, y0, zb)], [nx, 0, 0]);
    for (const [x, nx] of [[E.x0, -1], [E.x1, 1]]) { if (x === 0 || x === HX) continue;
      schnitt(x, nx, 0.0, HY, sz0, sz1);
      if (g === 2) { schnitt(x, nx, 0.0, T, sz1, Z_ATTIKA); if (x <= KERN_X[0] || x >= KERN_X[1]) schnitt(x, nx, HY - T, HY, sz1, Z_ATTIKA); } }
    if (e === 0) wand(teile, wr, wr, 'W', FAS.W, T, HY - T, z0, zw, T, OE_VOLL, wo);
    if (e === 3) wand(teile, wr, wr, 'E', FAS.E, T, HY - T, z0, zw, T, OE_VOLL, wo);
    // Attika-Abdeckung bzw. Sockelprofil
    const segs = [['S', E.x0, E.x1], ['N', NORD[e][0], NORD[e][1]]]; if (e === 0) segs.push(['W', T + 0.02, HY - T - 0.02]); if (e === 3) segs.push(['E', T + 0.02, HY - T - 0.02]);
    for (const [s, a0, a1] of segs) {
      const a = (s === 'S' || s === 'N') && a0 === 0 ? -0.03 : a0, b = (s === 'S' || s === 'N') && a1 === HX ? HX + 0.03 : a1;
      if (g === 2) { lquader(teile('rahmen'), s, FAS[s], a, b, -0.035, T + 0.02, Z_ATTIKA, Z_ATTIKA + 0.014, { ohneL: ['unten'] });
        lquader(teile('rahmen'), s, FAS[s], a, b, -0.035, -0.028, Z_ATTIKA - 0.06, Z_ATTIKA, { ohneL: ['oben', 'innen'] }); }
      if (g === 0) lquader(teile('weiss'), s, FAS[s], a, b, -0.012, 0.0, Z_KLINKER - 0.012, Z_KLINKER + 0.006, { ohneL: ['innen'] });
    }
    // Kern (innen, weiß) – sichtbar nur beim Herausfahren
    const kx0 = E.x0 + (e === 0 ? T + 0.01 : 0.01), kx1 = E.x1 - (e === 3 ? T + 0.01 : 0.01); const kz0 = g === 0 ? 0 : z0, kz1 = g === 2 ? 9.2 : z1;
    quader(teile('weiss'), kx0, T + 0.01, kz0, kx1, HY - T - 0.01, kz1);
    for (const o of meine) fenster(teile, o);
    // Balkon bzw. Terrasse
    const ffb = FFB[g];
    if (g > 0) {
      const B = BALKONE[e];
      for (const [x0, y0, x1, y1] of B.rects) {
        quader(teile('weiss'), x0 - 0.05, y0 - 0.05, ffb - 0.24, x1 + 0.05, y1 + 0.05, ffb - 0.03);
        quader(teile('platten'), x0 + 0.03, y0 + 0.03, ffb - 0.03, x1 - 0.03, y1, ffb - 0.02, { ohne: 'b', uv: UV.platten });
        ov && overlayBalkon(ov, x0, y0, x1, y1, ffb - 0.26, ffb + 1.05, B.trenn);
        quader(kl, x0 - 0.1, y0 - 0.1, ffb - 0.3, x1 + 0.1, y1 + 0.05, ffb + 1.1);
      }
      for (let i = 0; i < B.pfad.length - 1; i++) {
        const [ax, ay] = B.pfad[i], [bx, by] = B.pfad[i + 1]; const L = Math.hypot(bx - ax, by - ay); const dx = (bx - ax) / L, dy = (by - ay) / L; const nx = dy, ny = -dx;
        // Lärchenbrüstung (Latten als Textur), Handlauf und Pfosten anthrazit
        const q0 = [ax + nx * 0.02, ay + ny * 0.02], q1 = [bx + nx * 0.042, by + ny * 0.042];
        const ex = Math.abs(dx) > 0.5 ? 0.021 * Math.sign(dx) : 0, ey = Math.abs(dy) > 0.5 ? 0.021 * Math.sign(dy) : 0;
        quader(teile('laerche'), q0[0] - ex, q0[1] - ey, ffb - 0.03, q1[0] + ex, q1[1] + ey, ffb + 1.0, { uv: UV.laercheG });
        const h0 = [ax + nx * 0.0, ay + ny * 0.0], h1 = [bx + nx * 0.06, by + ny * 0.06];
        quader(teile('rahmen'), h0[0] - ex, h0[1] - ey, ffb + 1.0, h1[0] + ex, h1[1] + ey, ffb + 1.02, { ohne: 'b' });
        for (let sp = 0.4; sp < L - 0.1; sp += 1.25) { const px = ax + dx * sp + nx * 0.06, py = ay + dy * sp + ny * 0.06;
          quader(teile('rahmen'), px - 0.03, py - 0.03, ffb - 0.05, px + 0.03, py + 0.03, ffb + 1.0, { ohne: 'tb' }); }
      }
      if (B.trenn) { const x = B.trenn, y0 = B.rects[0][1];
        // Sichtschutz zwischen den Balkonen: Rahmen (Pfosten + Riegel) mit satinierter Füllung
        quader(teile('rahmen'), x - 0.03, y0 + 0.05, ffb - 0.03, x + 0.03, y0 + 0.11, ffb + 1.85, { ohne: 'b' });
        quader(teile('rahmen'), x - 0.03, y0 + 0.11, ffb + 1.79, x + 0.03, -0.02, ffb + 1.85, { ohne: 'b' });
        quader(teile('weiss'), x - 0.008, y0 + 0.11, ffb - 0.02, x + 0.008, -0.02, ffb + 1.79, { ohne: 'tb' }); }
    } else {
      const Tt = TERRASSEN[e];
      for (const [x0, y0, x1, y1] of Tt.rects) {
        quader(teile('platten'), x0, y0, -0.12, x1, y1, FFB[0] - 0.02, { ohne: 'b', uv: UV.platten });
        viereck(ov, [p3(x0 + 0.1, y0 + 0.1, 0.31), p3(x1 - 0.1, y0 + 0.1, 0.31), p3(x1 - 0.1, y1 - 0.1, 0.31), p3(x0 + 0.1, y1 - 0.1, 0.31)], [0, 1, 0]);
        quader(kl, x0, y0, -0.12, x1, y1, 0.5);
      }
      if (Tt.trenn) { const x = Tt.trenn, y0 = Tt.rects[0][1];
        quader(teile('laerche'), x - 0.02, y0 + 0.15, FFB[0] - 0.02, x + 0.02, -0.1, FFB[0] + 1.78, { uv: [1 / 0.68, 1 / 2.6] });
        quader(teile('rahmen'), x - 0.04, y0 + 0.08, FFB[0] - 0.02, x + 0.04, y0 + 0.14, FFB[0] + 1.80); }
    }
    // Fassaden-Overlay (Status / Hervorhebung)
    const oz0 = (g === 0 ? 0.0 : z0) + 0.08, oz1 = (g === 2 ? Z_ATTIKA : z1) - 0.08;
    const ovFas = (s, a, b) => { const f = FAS[s]; const P = [l2w(f, a, -0.035, oz0), l2w(f, b, -0.035, oz0), l2w(f, b, -0.035, oz1), l2w(f, a, -0.035, oz1)].map(q => p3(...q));
      viereck(ov, P, { S: [0, 0, 1], N: [0, 0, -1], W: [-1, 0, 0], E: [1, 0, 0] }[s]); };
    ovFas('S', E.x0 + (e === 0 ? -0.03 : 0.08), E.x1 - (e === 3 ? -0.03 : 0.08));
    ovFas('N', NORD[e][0] + (e === 0 ? -0.03 : 0.08), NORD[e][1] - (e === 3 ? -0.03 : 0.08));
    if (e === 0) ovFas('W', -0.03, HY + 0.03); if (e === 3) ovFas('E', -0.03, HY + 0.03);
    // Klickfläche
    if (e === 1 || e === 2) { quader(kl, E.x0, 0, z0, E.x1, 9.0, zw); quader(kl, e === 1 ? E.x0 : KERN_X[1], 9.0, z0, e === 1 ? KERN_X[0] : E.x1, HY, zw); }
    else quader(kl, E.x0, 0, z0, E.x1, HY, zw);
    const mitte = new THREE.Vector3((E.x0 + E.x1) / 2 - 15, (z0 + zw) / 2, 0);
    const aussen = new THREE.Vector3(mitte.x, mitte.y, 6.5 + (g > 0 ? 2.1 : 0.2));
    registriere(nr, g, teile, ov, kl, mitte, aussen);
  }

  function overlayBalkon(s, x0, y0, x1, y1, za, zb, trenn) {
    const d = 0.09; const X0 = x0 - d, X1 = x1 + d, Y0 = y0 - d, Y1 = y1 + d;
    const istFas = (v, achse) => achse === 'y' ? Math.abs(v) < 1e-3 || Math.abs(v - HY) < 1e-3 : Math.abs(v) < 1e-3 || Math.abs(v - HX) < 1e-3;
    const tr = (v) => trenn !== undefined && Math.abs(v - trenn) < 1e-3;
    const ins = (v, t) => tr(v) ? -0.08 * t : 0;
    const a = (xx0, xx1) => [xx0 + (tr(x0) ? 0.08 + d : 0), xx1 - (tr(x1) ? 0.08 + d : 0)];
    void ins;
    if (!istFas(y0, 'y')) { const [u0, u1] = a(X0, X1); viereck(s, [p3(u0, Y0, za), p3(u1, Y0, za), p3(u1, Y0, zb), p3(u0, Y0, zb)], [0, 0, 1]); }
    if (!istFas(y1, 'y') && y1 > 0) { const [u0, u1] = a(X0, X1); viereck(s, [p3(u0, Y1, za), p3(u1, Y1, za), p3(u1, Y1, zb), p3(u0, Y1, zb)], [0, 0, -1]); }
    if (!istFas(x0, 'x') && !tr(x0)) viereck(s, [p3(X0, Y0, za), p3(X0, Math.min(Y1, y1 <= 0 ? 0 : Y1), za), p3(X0, Math.min(Y1, y1 <= 0 ? 0 : Y1), zb), p3(X0, Y0, zb)], [-1, 0, 0]);
    if (!istFas(x1, 'x') && !tr(x1)) viereck(s, [p3(X1, Y0, za), p3(X1, Math.min(Y1, y1 <= 0 ? 0 : Y1), za), p3(X1, Math.min(Y1, y1 <= 0 ? 0 : Y1), zb), p3(X1, Y0, zb)], [1, 0, 0]);
  }

  function registriere(nr, g, teile, ov, kl, mitte, aussen) {
    const daten = WOHNUNGEN.find(w => w.nr === nr);
    // Gruppe bleibt im Hausursprung: so liegen gemeinsame Kanten benachbarter Wohnungen bitgenau aufeinander (keine Haarrisse)
    const wg = new THREE.Group(); wg.name = nr; wg.userData.nr = nr;
    ablegen(teile, wg);
    const sm = wg.children.find(m => m.userData.rolle === 'schnitt'), wm = wg.children.find(m => m.userData.rolle === 'putz' || m.userData.rolle === 'klinker' || m.userData.rolle === 'laerche');
    if (sm) { sm.visible = false; if (wm) wm.onBeforeRender = () => { sm.visible = wg.position.lengthSq() > 1e-6 || wg.scale.x !== 1 || wg.quaternion.w < 0.99999; }; }
    const og = ov.geometrie();
    const ovMesh = new THREE.Mesh(og, overlayMat()); ovMesh.visible = false; ovMesh.renderOrder = 5; ovMesh.name = 'overlay'; ovMesh.userData.nr = nr; wg.add(ovMesh);
    const kanten = new THREE.LineSegments(new THREE.EdgesGeometry(og, 30), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false, toneMapped: false }));
    kanten.visible = false; kanten.renderOrder = 6; kanten.name = 'umriss'; wg.add(kanten);
    const kg = kl.geometrie();
    const kMesh = new THREE.Mesh(kg, klickMat); kMesh.visible = false; kMesh.name = 'klick'; kMesh.userData.nr = nr; wg.add(kMesh); klickflaechen.push(kMesh);
    geschosse[g].add(wg);
    wohnungen.set(nr, { gruppe: wg, nr, etage: daten.etage, typ: daten.typ, zimmer: daten.zimmer, flaeche: daten.flaeche, preis: daten.preis, status: daten.status,
      mitte: mitte.clone(), aussen: aussen.clone(), daten, overlay: ovMesh, umriss: kanten });
  }

  // ---------------------------------------------------------------- Treppenhaus (je Geschoss eine Scheibe) + Gemeinsames
  for (let g = 0; g < 3; g++) {
    const teile = neueTeile(); const [z0, z1] = BAND[g]; const zk = g === 2 ? Z_ATTIKA + 0.10 : z1;
    const th = OE.filter(o => o.nr === 'TH' && !o.sg);
    wand(teile, 'klinker', 'klinker', 'N', FAS.N, KERN_X[0], KERN_X[1], z0, zk, T, OE_VOLL, { vor: 0.14, oben: g === 2, uv: UV.klinker });
    for (const [x, nx] of [[KERN_X[0], -1], [KERN_X[1], 1]]) { const s0 = teile('klinker'); s0.farbe = [1, 1, 1];
      const P = [p3(x, HY, z0), p3(x, HY + 0.14, z0), p3(x, HY + 0.14, zk), p3(x, HY, zk)];
      const uvs = P.map(q => [q[2] * UV.klinker[0] * nx, q[1] * UV.klinker[1]]); viereck(s0, P, [nx, 0, 0], uvs); }
    for (const o of th.filter(o => o.g === g)) fenster(teile, o);
    if (g === 2) lquader(teile('rahmen'), 'N', FAS.N, KERN_X[0] - 0.03, KERN_X[1] + 0.03, -0.175, T, zk, zk + 0.012, { ohneL: ['unten'] });
    if (g === 0) {
      quader(teile('rahmen'), 12.3, HY + 0.14, 2.86, 17.7, HY + 1.95, 2.98);
      for (const x of [13.6, 16.4]) quader(teile('lampe'), x - 0.06, HY + 1.14, 2.85, x + 0.06, HY + 1.26, 2.86, { ohne: 't' });
      quader(teile('lampe'), 12.95, HY + 0.14, 1.85, 13.13, HY + 0.24, 2.10, { ohne: 's' });
    }
    // Fallrohre
    for (const [s, u] of FALLROHRE) { const f = FAS[s]; const q = l2w(f, u, -0.075, 0); const za = Math.max(z0, 0), zb = Math.min(z1, Z_ATTIKA - 0.45);
      if (zb > za) rohr(teile('rahmen'), q[0], q[1], za, zb, 0.05);
      if (g === 2) { lquader(teile('rahmen'), s, f, u - 0.13, u + 0.13, -0.20, 0, Z_ATTIKA - 0.45, Z_ATTIKA - 0.12, { ohneL: ['innen'] }); } }
    const tg = new THREE.Group(); tg.name = 'Treppenhaus ' + ['EG', '1. OG', '2. OG'][g]; ablegen(teile, tg); geschosse[g].add(tg);
  }

  // ---------------------------------------------------------------- Staffelgeschoss (WE 13) + Dach
  {
    const nr = 'WE 13'; const teile = neueTeile(); const ov = new Sammler(), kl = new Sammler();
    const meine = OE.filter(o => o.sg && o.nr === nr); const zs0 = SG.ffb - 0.06, zs1 = SG.z1;
    const sg = { uv: UV.laercheSG, schatten: SCHATTEN_SG };
    wand(teile, 'laerche', 'weiss', 'S', FAS_SG.S, SG.x0, SG.x1, zs0, zs1, T, OE_SG, { ...sg, endeMin: true, endeMax: true });
    wand(teile, 'laerche', 'weiss', 'N', FAS_SG.N, SG.x0, SG.x1, Z_ATTIKA + 0.014, zs1, T, OE_SG, { ...sg, endeMin: true, endeMax: true, unten: true });
    wand(teile, 'laerche', 'weiss', 'W', FAS_SG.W, SG.y0 + T, SG.y1 - T, zs0, zs1, T, OE_SG, sg);
    wand(teile, 'laerche', 'weiss', 'E', FAS_SG.E, SG.y0 + T, SG.y1 - T, zs0, zs1, T, OE_SG, sg);
    quader(teile('weiss'), SG.x0 + T + 0.01, SG.y0 + T + 0.01, SG.ffb, SG.x1 - T - 0.01, SG.y1 - T - 0.01, SG.z1 - 0.05);
    for (const o of meine) fenster(teile, o);
    // Dachterrasse (Holzdeck) gehört zu WE 13
    for (const [x0, y0, x1, y1] of [[4.5, 0.62, 25.5, SG.y0], [4.5, SG.y0, SG.x0, 9.0], [SG.x1, SG.y0, 25.5, 9.0]])
      quader(teile('laerche'), x0, y0, Z_DACH - 0.02, x1, y1, Z_DACH + 0.02, { ohne: 'b', uv: UV.deck });
    // Overlay + Klick
    const oz0 = SG.ffb + 0.05, oz1 = SG.z1 - 0.05;
    for (const s of ['S', 'N', 'W', 'E']) { const f = FAS_SG[s]; const L0 = f.achse === 'x' ? SG.x0 : SG.y0, L1 = f.achse === 'x' ? SG.x1 : SG.y1;
      const P = [l2w(f, L0 - 0.03, -0.035, oz0), l2w(f, L1 + 0.03, -0.035, oz0), l2w(f, L1 + 0.03, -0.035, oz1), l2w(f, L0 - 0.03, -0.035, oz1)].map(q => p3(...q));
      viereck(ov, P, { S: [0, 0, 1], N: [0, 0, -1], W: [-1, 0, 0], E: [1, 0, 0] }[s]); }
    for (const [x0, y0, x1, y1] of [[4.6, 0.72, 25.4, SG.y0 - 0.04], [4.6, SG.y0 - 0.04, SG.x0 - 0.04, 8.9], [SG.x1 + 0.04, SG.y0 - 0.04, 25.4, 8.9]])
      viereck(ov, [p3(x0, y0, Z_DACH + 0.04), p3(x1, y0, Z_DACH + 0.04), p3(x1, y1, Z_DACH + 0.04), p3(x0, y1, Z_DACH + 0.04)], [0, 1, 0]);
    quader(kl, SG.x0 - 0.2, SG.y0 - 1.3, SG.ffb, SG.x1 + 0.2, SG.y1, SG.ok); quader(kl, 4.5, 0.6, Z_DACH - 0.1, 25.5, 9.0, Z_DACH + 0.4);
    const mitte = new THREE.Vector3(0, (SG.ffb + SG.ok) / 2, 6.5 - (SG.y0 + SG.y1) / 2); const aussen = new THREE.Vector3(0, mitte.y, 6.5 - SG.y0 + 0.3);
    registriere(nr, 3, teile, ov, kl, mitte, aussen);

    const d = neueTeile();
    // Hauptdach: Gründach, Kies, Glasgeländer, PV
    quader(d('sedum'), T, T, Z_DACH - 0.1, HX - T, HY - T, Z_DACH - 0.04, { ohne: 'bsnwo' });
    for (const [x0, y0, x1, y1] of [[T, T, HX - T, 0.62], [T, 0.62, 1.0, HY - T], [HX - 1.0, 0.62, HX - T, HY - T]]) quader(d('kies'), x0, y0, Z_DACH - 0.06, x1, y1, Z_DACH - 0.01, { ohne: 'b' });
    const zo = SG.ffb + 1.0;
    for (const [a, b] of [[[0.15, 0.15], [HX - 0.15, 0.15]], [[0.15, 0.15], [0.15, HY - 0.6]], [[HX - 0.15, 0.15], [HX - 0.15, HY - 0.6]]]) {
      const P = [p3(a[0], a[1], Z_ATTIKA + 0.02), p3(b[0], b[1], Z_ATTIKA + 0.02), p3(b[0], b[1], zo), p3(a[0], a[1], zo)];
      const nrm = a[1] === b[1] ? [0, 0, 1] : (a[0] < 1 ? [-1, 0, 0] : [1, 0, 0]); viereck(d('glasgel'), P, nrm);
      quader(d('rahmen'), Math.min(a[0], b[0]) - 0.02, Math.min(a[1], b[1]) - 0.02, zo, Math.max(a[0], b[0]) + 0.02, Math.max(a[1], b[1]) + 0.02, zo + 0.03);
      quader(d('rahmen'), Math.min(a[0], b[0]) - 0.03, Math.min(a[1], b[1]) - 0.03, Z_ATTIKA + 0.01, Math.max(a[0], b[0]) + 0.03, Math.max(a[1], b[1]) + 0.03, Z_ATTIKA + 0.08, { ohne: 'b' });
    }
    for (const x0 of [0.9, 26.0]) for (let j = 0; j < 4; j++) for (let k = 0; k < 2; k++)
      quaderGedreht(d('pv'), p3(x0 + 0.85 + k * 1.15, 2.0 + j * 2.6, Z_DACH + 0.25), [1.05, 0.035, 1.7], new THREE.Euler(-12 * Math.PI / 180, 0, 0));
    // Staffeldach (anthrazit, Untersicht weiß) mit PV-Sheds
    const x0 = 6.6, x1 = 23.4, y0 = 2.4, y1 = 13.0;
    quader(d('rahmen'), x0, y0, SG.z1, x1, y1, SG.ok + 0.012, { ohne: 'b' });
    quader(d('weiss'), x0 + 0.02, y0 + 0.02, SG.z1 - 0.005, x1 - 0.02, y1, SG.z1, { ohne: 'tsnwo' });
    for (const x of [9.5, 13.5, 16.5, 20.5]) quader(d('lampe'), x - 0.05, 2.95, SG.z1 - 0.012, x + 0.05, 3.05, SG.z1 - 0.005, { ohne: 't' });
    for (let i = 0; i < 7; i++) for (let j = 0; j < 3; j++) for (const sg2 of [-1, 1])
      quaderGedreht(d('pv'), p3(8.2 + i * 2.1 + sg2 * 0.52, 4.6 + j * 2.6, SG.ok + 0.22), [1.0, 0.035, 1.7], new THREE.Euler(0, 0, sg2 * 10 * Math.PI / 180));
    // Pflanzkübel mit kleinen Bäumchen auf der Dachterrasse
    const rnd = zufallsquelle(7);
    for (const [x, y] of [[5.3, 1.3], [24.6, 1.3], [5.3, 8.0]]) {
      quader(d('rahmen'), x - 0.4, y - 0.4, Z_DACH, x + 0.4, y + 0.4, Z_DACH + 0.75, { ohne: 'b' });
      const q = p3(x, y, 0);
      baumBauen({ stamm: d('rahmen'), krone: d('pflanze'), laub: d('laub') }, q[0], q[2], { rnd, basis: Z_DACH + 0.75, hoehe: 2.0, r: 0.7, teile: 5, karten: 45, aeste: 3, segU: 10, segV: 7, farbe: KRONEN_TOENE[0] });
    }
    // Treppenhausfenster im Staffelgeschoss
    for (const o of OE.filter(o => o.sg && o.nr === 'TH')) fenster(d, o);
    const dg = new THREE.Group(); dg.name = 'Dach'; ablegen(d, dg); geschosse[3].add(dg);
  }

  // ---------------------------------------------------------------- Licht + Kontaktschatten
  const licht = new THREE.Group(); licht.name = 'Licht';
  const hemi = new THREE.HemisphereLight(TAG.himmel, TAG.boden, 1.0);
  const sonne = new THREE.DirectionalLight(TAG.sonne, 3.0); const ziel = new THREE.Object3D(); sonne.target = ziel;
  licht.add(hemi, sonne, ziel); if (opt.licht !== false) gruppe.add(licht);
  let sonnenAz = 218, sonnenH = 28;
  const setzeSonne = (az, h) => { sonnenAz = az; sonnenH = h; sonne.position.copy(sonnenRichtung(az, h)).multiplyScalar(60); };
  setzeSonne(sonnenAz, sonnenH);
  if (opt.schatten !== false) gruppe.add(kontaktSchatten());

  // ---------------------------------------------------------------- Steuerung
  let abend = 0, statusAn = false, hervor = null, hervorFarbe = HERVOR_FARBE.clone();
  function setzeAbend(t) {
    abend = THREE.MathUtils.clamp(t, 0, 1); const s = THREE.MathUtils.smoothstep(abend, 0, 1);
    uniforms.uAbend.value = abend; uniforms.uAus.value = THREE.MathUtils.lerp(0.2, 0.035, s);
    sonne.intensity = THREE.MathUtils.lerp(3.0, 0.25, THREE.MathUtils.smoothstep(abend, 0, 0.8)); sonne.color.copy(TAG.sonne).lerp(NACHT.sonne, s);
    hemi.intensity = THREE.MathUtils.lerp(1.0, 1.25, s); hemi.color.copy(TAG.himmel).lerp(NACHT.himmel, s); hemi.groundColor.copy(TAG.boden).lerp(NACHT.boden, s);
    for (const st in saetze) { const M = saetze[st]; M.glas.envMapIntensity = THREE.MathUtils.lerp(1, 0.25, s); M.lampe.emissiveIntensity = THREE.MathUtils.lerp(0.2, 4, THREE.MathUtils.smoothstep(abend, 0.2, 0.7));
      if (M.pv.envMap) M.pv.envMapIntensity = THREE.MathUtils.lerp(1, 0.2, s); if (M.rahmen.envMap) M.rahmen.envMapIntensity = THREE.MathUtils.lerp(0.3, 0.06, s); }
  }
  function aktualisiereOverlays() {
    for (const [nr, w] of wohnungen) {
      const ist = nr === hervor; w.overlay.visible = statusAn || ist; w.umriss.visible = ist;
      if (ist) { w.overlay.material.color.copy(hervorFarbe); w.overlay.material.opacity = 0.5; w.umriss.material.color.copy(hervorFarbe).lerp(new THREE.Color(1, 1, 1), 0.5); }
      else { w.overlay.material.color.copy(STATUS_FARBEN[w.status] || STATUS_FARBEN.frei); w.overlay.material.opacity = 0.34; }
    }
  }
  function setzeStatusFarben(an) { statusAn = !!an; aktualisiereOverlays(); }
  function hebeHervor(nr, farbe) { hervor = nr && wohnungen.has(nr) ? nr : null; if (farbe) hervorFarbe.set(farbe); aktualisiereOverlays(); }
  function setzeStil(neu) {
    stil = neu === 'modell' ? 'modell' : 'echt'; const M = satz(stil);
    for (const m of meshes) m.material = M[m.userData.rolle]; setzeAbend(abend); return M.bereit;
  }
  function entsorge() {
    gruppe.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material && !Object.values(saetze).some(M => Object.values(M).includes(o.material))) o.material.dispose(); });
    for (const st in saetze) for (const k in saetze[st]) saetze[st][k].dispose();
    gruppe.removeFromParent();
  }
  setzeAbend(0);
  return { gruppe, wohnungen, geschosse, licht, sonne, hemi, klickflaechen, setzeAbend, setzeStatusFarben, hebeHervor, setzeStil, setzeSonne,
    himmelFarbe, bereit, entsorge, get stil() { return stil; }, get abend() { return abend; } };
}

// ============================================================================ Pflanzen (Bäume, Büsche, Hecken)
const DUNST = new THREE.Color('#aebfc9');
const KRONEN_TOENE = [[1.55, 1.65, 1.25], [1.35, 1.6, 1.05], [1.7, 1.7, 1.15], [1.25, 1.5, 1.2], [1.6, 1.55, 1.0]];
function rausch3(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi;
  const h = (a, b, c) => { const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return v - Math.floor(v); };
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf); const l = (a, b, t) => a + (b - a) * t;
  return l(l(l(h(xi, yi, zi), h(xi + 1, yi, zi), u), l(h(xi, yi + 1, zi), h(xi + 1, yi + 1, zi), u), v),
    l(l(h(xi, yi, zi + 1), h(xi + 1, yi, zi + 1), u), l(h(xi, yi + 1, zi + 1), h(xi + 1, yi + 1, zi + 1), u), v), w);
}
const fbm = (x, y, z) => rausch3(x, y, z) * 0.65 + rausch3(x * 2.3 + 7.1, y * 2.3 + 3.3, z * 2.3 - 5.7) * 0.35;
const klemme = (v, a, b) => Math.min(b, Math.max(a, v));
/** Luftperspektive: Farbe Richtung Dunst mischen (k 0…1) */
function dunstig(c, k) { const f = 0.36; return k > 0 ? [c[0] + (DUNST.r * f - c[0]) * k, c[1] + (DUNST.g * f - c[1]) * k, c[2] + (DUNST.b * f - c[2]) * k] : c; }
function kronenFarbe(t, py, kc, R, dist, dunst, n) {
  const ao = 0.48 + 0.62 * klemme((py - (kc[1] - R)) / (1.8 * R), 0, 1); const innen = 0.68 + 0.32 * klemme(dist / R, 0, 1);
  const v = ao * innen * (0.88 + 0.24 * n); return dunstig([t[0] * v, t[1] * v, t[2] * v], dunst);
}
/** verformte Teilkrone (Kugel mit Rauschen), weiche Normalen Richtung Kronenmitte, UV für die Blatttextur */
function teilKrone(s, c, r, segU, segV, kc, R, t, dunst, seed, quetsch = 0.7) {
  const i0 = s.anz; const tu = Math.max(1, Math.round(2 * Math.PI * r / 1.1)), tv = Math.max(1, Math.round(Math.PI * r / 1.1));
  for (let iy = 0; iy <= segV; iy++) { const th = iy / segV * Math.PI;
    for (let ix = 0; ix <= segU; ix++) { const ph = ix / segU * Math.PI * 2;
      const dx = Math.sin(th) * Math.cos(ph), dy = Math.cos(th), dz = Math.sin(th) * Math.sin(ph);
      const n = fbm(dx * 1.8 + seed, dy * 1.8 + seed * 0.37, dz * 1.8 - seed); const rr = r * (1 + 0.24 * (n - 0.5) * 2);
      const px = c[0] + dx * rr, py = c[1] + (dy < 0 ? dy * quetsch : dy) * rr, pz = c[2] + dz * rr;
      let nx = (px - kc[0]) / R * 0.6 + dx * 0.4, ny = (py - kc[1]) / R * 0.6 + dy * 0.4, nz = (pz - kc[2]) / R * 0.6 + dz * 0.4; const nl = Math.hypot(nx, ny, nz) || 1;
      if (s.c) s.farbe = kronenFarbe(t, py, kc, R, Math.hypot(px - kc[0], py - kc[1], pz - kc[2]), dunst, n);
      s.v(px, py, pz, nx / nl, ny / nl, nz / nl, ix / segU * tu, iy / segV * tv);
    } }
  for (let iy = 0; iy < segV; iy++) for (let ix = 0; ix < segU; ix++) { const a = i0 + iy * (segU + 1) + ix, b = a + segU + 1; s.i.push(a, a + 1, b, a + 1, b + 1, b); }
}
/** Blattkarte (zweiseitig, Alpha-Test), Normalen weich Richtung Kronenmitte */
function karte(s, m, dir, g, rot, idx, kc, R, t, dunst) {
  const ax = Math.abs(dir[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  let t1 = [dir[1] * ax[2] - dir[2] * ax[1], dir[2] * ax[0] - dir[0] * ax[2], dir[0] * ax[1] - dir[1] * ax[0]]; const l1 = Math.hypot(...t1); t1 = t1.map(v => v / l1);
  const t2 = [dir[1] * t1[2] - dir[2] * t1[1], dir[2] * t1[0] - dir[0] * t1[2], dir[0] * t1[1] - dir[1] * t1[0]];
  const c = Math.cos(rot), sn = Math.sin(rot), h = g / 2; const a = t1.map((v, i) => (v * c + t2[i] * sn) * h), b = t1.map((v, i) => (-v * sn + t2[i] * c) * h);
  const P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [m[0] + a[0] * i + b[0] * j, m[1] + a[1] * i + b[1] * j, m[2] + a[2] * i + b[2] * j]);
  const u0 = (idx % 2) * 0.5, v0 = idx < 2 ? 0.5 : 0; const UVs = [[u0, v0], [u0 + 0.5, v0], [u0 + 0.5, v0 + 0.5], [u0, v0 + 0.5]];
  for (const rueck of [false, true]) { const i0 = s.anz;
    for (let k = 0; k < 4; k++) { const q = P[k]; let nx = (q[0] - kc[0]) / R * 0.7 + dir[0] * 0.3, ny = (q[1] - kc[1]) / R * 0.7 + dir[1] * 0.3, nz = (q[2] - kc[2]) / R * 0.7 + dir[2] * 0.3; const nl = Math.hypot(nx, ny, nz) || 1;
      if (s.c) s.farbe = kronenFarbe(t, q[1], kc, R, Math.hypot(q[0] - kc[0], q[1] - kc[1], q[2] - kc[2]), dunst, 0.55);
      s.v(q[0], q[1], q[2], nx / nl, ny / nl, nz / nl, UVs[k][0], UVs[k][1]); }
    if (rueck) s.i.push(i0, i0 + 2, i0 + 1, i0, i0 + 3, i0 + 2); else s.i.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
  }
}
/** Ast/Stamm: verjüngter Zylinder zwischen zwei Punkten */
function ast(s, p0, p1, r0, r1, seg) {
  const d = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]]; const L = Math.hypot(...d); const dn = d.map(v => v / L);
  const ax = Math.abs(dn[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  let u = [dn[1] * ax[2] - dn[2] * ax[1], dn[2] * ax[0] - dn[0] * ax[2], dn[0] * ax[1] - dn[1] * ax[0]]; const lu = Math.hypot(...u); u = u.map(v => v / lu);
  const w = [dn[1] * u[2] - dn[2] * u[1], dn[2] * u[0] - dn[0] * u[2], dn[0] * u[1] - dn[1] * u[0]];
  const i0 = s.anz; const tu = Math.max(1, Math.round(2 * Math.PI * r0 / 0.5));
  for (let k = 0; k <= seg; k++) { const a = k / seg * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a); const n = [u[0] * ca + w[0] * sa, u[1] * ca + w[1] * sa, u[2] * ca + w[2] * sa];
    s.v(p0[0] + n[0] * r0, p0[1] + n[1] * r0, p0[2] + n[2] * r0, n[0], n[1], n[2], k / seg * tu, 0);
    s.v(p1[0] + n[0] * r1, p1[1] + n[1] * r1, p1[2] + n[2] * r1, n[0], n[1], n[2], k / seg * tu, L / 1.2); }
  for (let k = 0; k < seg; k++) { const A = i0 + k * 2, B = A + 1, C = A + 2, D = A + 3; s.i.push(A, C, D, A, D, B); }
}
function zufallsRichtung(rnd) { const z = rnd() * 2 - 1, a = rnd() * Math.PI * 2, q = Math.sqrt(1 - z * z); return [q * Math.cos(a), z, q * Math.sin(a)]; }
const norm3 = (v) => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
/**
 * Laubbaum: Stamm mit Ästen, Krone als lockere Wolke aus verformten Teilkronen + Blattkarten.
 * T = { stamm, krone, laub } (Sammler, einzelne dürfen fehlen); x/z in Hauskoordinaten.
 */
function baumBauen(T, x, z, o) {
  const rnd = o.rnd, R = o.r, B = o.basis || 0, H = o.hoehe, dunst = o.dunst || 0, t = o.farbe || KRONEN_TOENE[0];
  const kc = [x, B + H - R * 0.88, z];
  if (T.stamm) {
    const r0 = o.stammR || (0.08 + R * 0.045); if (T.stamm.c) T.stamm.farbe = dunstig(o.stammFarbe || [1.0, 0.95, 0.9], dunst);
    const top = [x + (rnd() - 0.5) * R * 0.15, kc[1] + R * 0.15, z + (rnd() - 0.5) * R * 0.15];
    ast(T.stamm, [x, B - 0.05, z], top, r0, r0 * 0.4, o.seg || 7);
    const na = o.aeste ?? 4;
    for (let i = 0; i < na; i++) { const a = i / na * Math.PI * 2 + rnd() * 1.2, el = 0.45 + rnd() * 0.55, len = R * (0.6 + rnd() * 0.35); const h0 = B + (kc[1] - B) * (0.55 + rnd() * 0.3);
      ast(T.stamm, [x, h0, z], [x + Math.cos(a) * Math.cos(el) * len, h0 + Math.sin(el) * len, z + Math.sin(a) * Math.cos(el) * len], r0 * 0.42, r0 * 0.12, 5); }
  }
  const subs = [[kc[0], kc[1], kc[2], R * 0.62]]; const nt = o.teile || 6;
  for (let i = 1; i < nt; i++) { const a = (i / (nt - 1)) * Math.PI * 2 + (rnd() - 0.5) * 1.1, e = rnd() * 0.95 - 0.42, d = R * (0.5 + rnd() * 0.22);
    subs.push([kc[0] + Math.cos(a) * Math.cos(e) * d, kc[1] + Math.sin(e) * d * 0.75, kc[2] + Math.sin(a) * Math.cos(e) * d, R * (0.38 + rnd() * 0.17)]); }
  // Kern dunkler (Innenschatten), Blattkarten heller darüber: so bestimmen die Blätter Umriss und Oberfläche
  const kern = T.laub && (o.karten ?? 60) > 0 ? 0.72 : 1; const tk = [t[0] * kern, t[1] * kern, t[2] * kern];
  if (T.krone) for (const [cx, cy, cz, r] of subs) teilKrone(T.krone, [cx, cy, cz], r * (T.laub && (o.karten ?? 60) > 0 ? 0.88 : 1), o.segU || 12, o.segV || 8, kc, R, tk, dunst, rnd() * 50, 0.6);
  if (T.laub) for (let i = 0; i < (o.karten ?? 60); i++) {
    const sc = subs[(rnd() * subs.length) | 0]; const aus = norm3([sc[0] - kc[0], sc[1] - kc[1], sc[2] - kc[2]]); const zr = zufallsRichtung(rnd);
    const dir = norm3(sc === subs[0] ? zr : [aus[0] * 0.8 + zr[0], aus[1] * 0.8 + zr[1], aus[2] * 0.8 + zr[2]]); if (dir[1] < -0.55) dir[1] *= 0.5;
    const f = sc[3] * (0.72 + rnd() * 0.45); const m = [sc[0] + dir[0] * f, sc[1] + dir[1] * f * 0.9, sc[2] + dir[2] * f];
    const zr2 = zufallsRichtung(rnd); const blick = norm3([dir[0] + zr2[0] * 0.5, dir[1] + zr2[1] * 0.5, dir[2] + zr2[2] * 0.5]);
    karte(T.laub, m, blick, R * (0.36 + rnd() * 0.24), rnd() * Math.PI * 2, (rnd() * 4) | 0, kc, R, t, dunst);
  }
}
/** Busch: zwei, drei bodennahe Teilkronen + Blattkarten */
function buschBauen(T, x, z, r, rnd, t) {
  const kc = [x, r * 0.72, z]; const subs = [[x, r * 0.7, z, r * 0.75]];
  for (let i = 0; i < 2; i++) { const a = rnd() * Math.PI * 2; subs.push([x + Math.cos(a) * r * 0.45, r * (0.55 + rnd() * 0.25), z + Math.sin(a) * r * 0.45, r * (0.5 + rnd() * 0.15)]); }
  for (const [cx, cy, cz, rr] of subs) teilKrone(T.krone, [cx, cy, cz], rr, 10, 7, kc, r, t, 0, rnd() * 50, 0.45);
  if (T.laub) for (let i = 0; i < 9; i++) { const d = zufallsRichtung(rnd); d[1] = Math.abs(d[1]) * 0.8 + 0.1; const dn = norm3(d);
    karte(T.laub, [x + dn[0] * r * 0.8, r * 0.7 + dn[1] * r * 0.7, z + dn[2] * r * 0.8], dn, r * (0.75 + rnd() * 0.3), rnd() * 6.28, (rnd() * 4) | 0, kc, r, t, 0); }
}
/** Hecke: gerundeter Block mit unregelmäßiger, blättriger Oberfläche (Verschiebung nach Rauschen) + Blattkarten an der Oberkante */
function heckeBauen(s, sl, x0, y0, x1, y1, h, rnd, t) {
  const A = aabb(x0, y0, 0, x1, y1, h); const cx = (A[0] + A[1]) / 2, cz = (A[4] + A[5]) / 2, hx = (A[1] - A[0]) / 2, hz = (A[5] - A[4]) / 2;
  const r = Math.min(0.26, hz * 0.85, hx * 0.85), ix = hx - r, iz = hz - r, iy = h - r;
  const punkt = (px, py, pz) => {
    const qx = klemme(px, -ix, ix), qy = Math.min(py, iy), qz = klemme(pz, -iz, iz); let nx = px - qx, ny = py - qy, nz = pz - qz; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const bx = cx + qx + nx * r, by = qy + ny * r, bz = cz + qz + nz * r; const n = fbm(bx * 1.7, by * 1.7, bz * 1.7); const d = 0.11 * (n - 0.45) * 2 * klemme(py / 0.25, 0.2, 1);
    return { p: [bx + nx * d, by + ny * d, bz + nz * d], n: [nx, ny, nz], w: n };
  };
  const flaechen = [ // Ursprung, Richtung u, Richtung v, Länge u, Länge v, Normale
    [[-hx, 0, hz], [1, 0, 0], [0, 1, 0], 2 * hx, h, [0, 0, 1]], [[hx, 0, -hz], [-1, 0, 0], [0, 1, 0], 2 * hx, h, [0, 0, -1]],
    [[hx, 0, hz], [0, 0, -1], [0, 1, 0], 2 * hz, h, [1, 0, 0]], [[-hx, 0, -hz], [0, 0, 1], [0, 1, 0], 2 * hz, h, [-1, 0, 0]],
    [[-hx, h, hz], [1, 0, 0], [0, 0, -1], 2 * hx, 2 * hz, [0, 1, 0]]];
  for (const [o, du, dv, lu, lv, fn] of flaechen) {
    const nu = Math.max(2, Math.ceil(lu / 0.22)), nv = Math.max(2, Math.ceil(lv / 0.2)); const i0 = s.anz;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const px = o[0] + du[0] * lu * i / nu + dv[0] * lv * j / nv, py = o[1] + du[1] * lu * i / nu + dv[1] * lv * j / nv, pz = o[2] + du[2] * lu * i / nu + dv[2] * lv * j / nv;
      const q = punkt(px, py, pz); const ao = (0.5 + 0.55 * klemme(q.p[1] / h, 0, 1)) * (0.8 + 0.4 * q.w) * (fn[1] > 0.5 ? 1.08 : 1);
      if (s.c) s.farbe = [t[0] * ao, t[1] * ao, t[2] * ao];
      const uv = fn[1] > 0.5 ? [q.p[0], q.p[2]] : (Math.abs(fn[0]) > 0.5 ? [q.p[2], q.p[1]] : [q.p[0], q.p[1]]);
      s.v(q.p[0], q.p[1], q.p[2], q.n[0], q.n[1], q.n[2], uv[0] / 0.9, uv[1] / 0.9);
    }
    // Wicklung nach außen
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = i0 + j * (nu + 1) + i, b = a + nu + 1;
      const cr = [du[1] * dv[2] - du[2] * dv[1], du[2] * dv[0] - du[0] * dv[2], du[0] * dv[1] - du[1] * dv[0]];
      if (cr[0] * fn[0] + cr[1] * fn[1] + cr[2] * fn[2] > 0) s.i.push(a, a + 1, b + 1, a, b + 1, b); else s.i.push(a, b + 1, a + 1, a, b, b + 1); }
  }
  if (sl) { const kc = [cx, h * 0.5, cz]; const lang = hx >= hz; const L = lang ? 2 * hx : 2 * hz; const n = Math.floor(L / 0.5);
    for (let k = 0; k < n; k++) for (const seite of [-1, 1]) { if (rnd() < 0.45) continue; const u = -L / 2 + (k + 0.5 + (rnd() - 0.5) * 0.6) * L / n;
      const q = punkt(lang ? u : seite * hx, h - 0.05 - rnd() * 0.35, lang ? seite * hz : u);
      const dir = norm3([q.n[0] + (rnd() - 0.5) * 0.6, q.n[1] + 0.25 + rnd() * 0.4, q.n[2] + (rnd() - 0.5) * 0.6]);
      karte(sl, [q.p[0] + dir[0] * 0.05, q.p[1] + dir[1] * 0.05, q.p[2] + dir[2] * 0.05], dir, 0.32 + rnd() * 0.16, rnd() * 6.28, (rnd() * 4) | 0, kc, Math.max(hz, 0.6), [t[0] * 0.85, t[1] * 0.85, t[2] * 0.85], 0); } }
}

// ============================================================================ Grundstück
/**
 * Grundstück: Rasen, Feld, Vorplatz + Weg, Gartenwege, Hecken, Bäume und Büsche; optional eine ruhige Umgebung.
 * @param {{stil?: 'echt'|'modell', radius?: number, umgebung?: boolean, strasse?: boolean, nachbarn?: boolean, baumkante?: boolean}} [opt]
 *   Umgebung: strasse (Musterstraße mit Gehweg und Straßenbäumen im Norden, Feldweg im Süden), nachbarn (helle Nachbarhäuser
 *   in 35–120 m), baumkante (Baumreihen am Horizont mit Luftperspektive). Standard: nur baumkante. umgebung:true schaltet
 *   alle drei an, umgebung:false alle aus; einzelne Schalter haben Vorrang.
 * @returns {{gruppe: THREE.Group, setzeStil: (stil: string) => Promise<void>, bereit: Promise<void>}}
 */
export function erstelleGrundstueck(opt = {}) {
  let stil = opt.stil === 'modell' ? 'modell' : 'echt'; const R = opt.radius || 42;
  // Standard: nur die fernen Baumkanten. umgebung:true = alles an, umgebung:false = alles aus; einzelne Schalter gehen vor.
  // (Straße und Nachbarn sind bewusst aus: v17 hat eine eigene Straße und fliegt durch diese Gegend.)
  const wahl = (k, std) => opt[k] !== undefined ? !!opt[k] : (opt.umgebung === true ? true : opt.umgebung === false ? false : std);
  const mitStrasse = wahl('strasse', false), mitNachbarn = wahl('nachbarn', false), mitBaumkante = wahl('baumkante', true);
  const saetze = {};
  const satz = (st) => {
    if (saetze[st]) return saetze[st];
    const manager = new THREE.LoadingManager(); let fertig, laedt = false; const bereit = new Promise(r => { fertig = r; });
    manager.onStart = () => { laedt = true; }; manager.onLoad = () => fertig();
    const std = (o) => new THREE.MeshStandardMaterial(o); let M;
    if (st === 'modell') M = {
      rasen: std({ color: '#ecebe6', roughness: 1 }), feld: std({ color: '#dddad2', roughness: 1 }), weg: std({ color: '#d2cec6', roughness: 1 }),
      hecke: std({ color: '#dfe3d8', roughness: 1, vertexColors: false }), stamm: std({ color: '#cfae7c', roughness: 0.9 }),
      krone: std({ color: '#f4f2ec', roughness: 0.95 }), laub: std({ visible: false }), strasse: std({ color: '#d6d2ca', roughness: 1 }), ferne: std({ color: '#eeece6', roughness: 1 }),
      nachbarn: std({ color: '#efede8', roughness: 1 }),
    }; else M = {
      rasen: std({ color: lin(0.26, 0.50, 0.13), map: texturLaden('rasen.webp', true, manager), roughness: 1, vertexColors: true }),
      feld: std({ color: lin(0.075, 0.115, 0.032), roughness: 1 }),
      weg: std({ color: lin(0.85, 0.84, 0.82), map: texturLaden('pflaster.webp', true, manager), roughness: 0.95 }),
      hecke: std({ color: '#ffffff', vertexColors: true, map: texturLaden('hecke.webp', true, manager), roughness: 1 }),
      stamm: std({ color: '#ffffff', vertexColors: true, map: texturLaden('rinde.webp', true, manager), roughness: 1 }),
      krone: std({ color: '#ffffff', vertexColors: true, map: texturLaden('hecke.webp', true, manager), roughness: 0.95 }),
      laub: std({ color: '#ffffff', vertexColors: true, map: texturLaden('laub.webp', true, manager), alphaTest: 0.42, roughness: 0.9 }),
      strasse: std({ color: '#ffffff', vertexColors: true, roughness: 0.95 }),
      nachbarn: std({ color: '#ffffff', vertexColors: true, roughness: 0.95 }),
      ferne: std({ color: '#ffffff', vertexColors: true, roughness: 1 }),
    };
    if (!laedt) fertig(); Object.defineProperty(M, 'bereit', { value: bereit, enumerable: false }); return (saetze[st] = M);
  };
  const bereit = satz(stil).bereit;
  const gruppe = new THREE.Group(); gruppe.name = 'Grundstück'; const meshes = [];
  const add = (geo, rolle) => { const m = new THREE.Mesh(geo, satz(stil)[rolle]); m.userData.rolle = rolle; m.name = rolle; gruppe.add(m); meshes.push(m); return m; };
  const rnd = zufallsquelle(31);
  // Boden: EINE Scheibe (r 420 m) auf Höhe 0 – Rasen geht über Vertex-Farben weich ins Feld über (keine Kante, keine Lücke)
  { const RINGE = [0, 6, 12, 18, 24, 30, R - 8, R - 4, R, R + 4, R + 8, R + 14, 70, 100, 140, 190, 260, 340, 420].filter((r, i, a) => i === 0 || r > a[i - 1]);
    const SEG = 96, bs = new Sammler({ farben: true }); const FELD = [1.25, 1.12, 0.86];
    for (let k = 0; k < RINGE.length; k++) { const r = RINGE[k]; const f = THREE.MathUtils.smoothstep(r, R - 8, R + 14);
      bs.farbe = [1 + (FELD[0] - 1) * f, 1 + (FELD[1] - 1) * f, 1 + (FELD[2] - 1) * f];
      for (let j = 0; j <= SEG; j++) { const a = j / SEG * Math.PI * 2; const x = Math.cos(a) * r, z = -Math.sin(a) * r; bs.v(x, 0, z, 0, 1, 0, x / 4, -z / 4); } }
    for (let k = 0; k < RINGE.length - 1; k++) for (let j = 0; j < SEG; j++) { const a = k * (SEG + 1) + j, b = a + SEG + 1; bs.i.push(a, b, b + 1, a, b + 1, a + 1); }
    add(bs.geometrie(), 'rasen'); }
  // Vorplatz + geschwungener Weg (aus dem Blender-Modell), Gartenwege
  const w = new Sammler();
  quader(w, 11.0, HY + 0.15, 0.0, 20.2, 17.2, 0.02, { ohne: 'b', uv: [0.5, 0.5] });
  const st = [[17.2, 16.2], [24.0, 19.6], [31.0, 22.7], [37.6, 26.4], [42.2, 31.6], [44.4, 37.2]]; const pts = [];
  for (let i = 0; i < st.length - 1; i++) { const P0 = st[Math.max(i - 1, 0)], P1 = st[i], P2 = st[i + 1], P3 = st[Math.min(i + 2, st.length - 1)];
    for (let k = 0; k < 6; k++) { const tt = k / 6, t2 = tt * tt, t3 = t2 * tt; pts.push([0, 1].map(j => 0.5 * (2 * P1[j] + (-P0[j] + P2[j]) * tt + (2 * P0[j] - 5 * P1[j] + 4 * P2[j] - P3[j]) * t2 + (-P0[j] + 3 * P1[j] - 3 * P2[j] + P3[j]) * t3))); } }
  pts.push(st[st.length - 1]);
  let acc = 0;
  for (let i = 0; i < pts.length - 1; i++) { const [ax, ay] = pts[i], [bx, by] = pts[i + 1]; const L = Math.hypot(bx - ax, by - ay); const nx = -(by - ay) / L, ny = (bx - ax) / L;
    const P = [p3(ax - nx, ay - ny, 0.015), p3(ax + nx, ay + ny, 0.015), p3(bx + nx, by + ny, 0.015), p3(bx - nx, by - ny, 0.015)];
    viereck(w, P, [0, 1, 0], [[0, acc / 2], [1, acc / 2], [1, (acc + L) / 2], [0, (acc + L) / 2]]); acc += L; }
  for (const x of [4.6, 12.3, 17.7, 27.2]) quader(w, x - 0.45, -8.6, 0.0, x + 0.45, -3.2, 0.02, { ohne: 'b', uv: [0.5, 0.5] });
  if (mitStrasse) quader(w, -400, 37.6, 0.0, 430, 39.4, 0.05, { ohne: 'b', uv: [0.5, 0.5] });   // Gehweg Nord
  add(w.geometrie(), 'weg');
  // Hecken (blättrig, gerundet) mit Blattkarten an der Oberkante
  const hs = new Sammler({ farben: true }), lb = new Sammler({ farben: true }), kr = new Sammler({ farben: true }), sm = new Sammler({ farben: true });
  const ht = [0.85, 1.0, 0.72];
  for (const [a, b] of [[-5.0, 3.9], [5.3, 11.6], [13.1, 16.9], [18.5, 26.4], [28.0, 35.0]]) heckeBauen(hs, lb, a, -9.2, b, -8.6, 1.1, rnd, ht);
  for (const x of [8.8, 15.0, 21.2]) heckeBauen(hs, lb, x - 0.3, -8.6, x + 0.3, -3.3, 1.0, rnd, ht);
  heckeBauen(hs, lb, -5.6, -9.2, -5.0, 6.0, 1.1, rnd, ht); heckeBauen(hs, lb, 35.0, -9.2, 35.6, 6.0, 1.1, rnd, ht);
  add(hs.geometrie(), 'hecke');
  // Bäume in der Nähe (Stamm mit Ästen, lockere Krone) + Straßenbäume
  const T = { stamm: sm, krone: kr, laub: lb }; let ti = 0;
  const baum = (bx, by, hh, r, extra = {}) => { const q = p3(bx, by, 0); baumBauen(T, q[0], q[2], { rnd, hoehe: hh, r, farbe: KRONEN_TOENE[ti++ % KRONEN_TOENE.length], teile: 8, karten: 160, ...extra }); };
  for (const [bx, by, hh, r] of [[-8.5, 5, 11.5, 4.6], [-9.5, -13, 8.5, 3.4], [-7.5, 16.5, 10.5, 4.0], [2, 29, 9.5, 3.8], [24, 33, 8.5, 3.3], [-15, 26, 9.5, 3.8]]) baum(bx, by, hh, r);
  if (mitStrasse) for (const bx of [-34, -6, 62, 88]) baum(bx, 48.5, 9, 3.2, { teile: 6, karten: 110 });
  // Kugelbüsche an den Terrassen
  for (const [x, y] of [[-1.8, -3.4], [3, -3.4], [7.6, -3.6], [10.3, -3.6], [14, -3.6], [16.2, -3.6], [19.9, -3.6], [22.6, -3.4], [26.5, -3.4], [31.6, -3.4], [33.2, 1.5], [-3.2, 1.5]]) {
    const q = p3(x, y, 0); buschBauen(T, q[0], q[2], 0.42 + rnd() * 0.12, rnd, KRONEN_TOENE[(rnd() * 5) | 0]); }
  // Baumkanten am Horizont (Luftperspektive: je weiter, desto heller und blauer)
  if (mitBaumkante) {
    // eigene, untexturierte Kronen: so wirkt die Luftperspektive auf die echte Farbe (Textur würde sie abdunkeln)
    const fs = new Sammler({ farben: true }); const TF = { stamm: fs, krone: fs, laub: null };
    const FERN = [[0.050, 0.085, 0.028], [0.058, 0.090, 0.030], [0.045, 0.078, 0.032], [0.062, 0.088, 0.026]];
    const reihe = (xa, ya, xb, yb, abst) => { const L = Math.hypot(xb - xa, yb - ya); const n = Math.floor(L / abst);
      for (let i = 0; i <= n; i++) { const f = i / n; const bx = xa + (xb - xa) * f + (rnd() - 0.5) * abst * 0.6, by = ya + (yb - ya) * f + (rnd() - 0.5) * abst * 0.6;
        const q = p3(bx, by, 0); const d = Math.hypot(q[0], q[2]); const dunst = 0.55 * THREE.MathUtils.smoothstep(d, 40, 260); const r = 4.2 + rnd() * 2.4;
        baumBauen(TF, q[0], q[2], { rnd, hoehe: r * 1.6 + 0.3 + rnd() * 1.6, r, teile: 5, karten: 0, aeste: 0, segU: 9, segV: 6, seg: 5, dunst, farbe: FERN[(rnd() * 4) | 0], stammFarbe: [0.06, 0.05, 0.04], stammR: 0.25 }); } };
    reihe(-110, -150, -110, 80, 6.5); reihe(-95, -180, 170, -180, 6.5); reihe(168, -140, 168, 35, 6.5); reihe(-80, 132, 130, 132, 7);
    add(fs.geometrie(), 'ferne');
  }
  add(sm.geometrie(), 'stamm'); add(kr.geometrie(), 'krone'); add(lb.geometrie(), 'laub');
  // Straße (Asphalt) im Norden, Feldweg im Süden
  if (mitStrasse) { const ss = new Sammler({ farben: true });
    ss.farbe = [0.11, 0.115, 0.12]; quader(ss, -400, 39.4, 0.0, 430, 45.6, 0.03, { ohne: 'b' });
    ss.farbe = [0.55, 0.55, 0.53]; quader(ss, -400, 45.6, 0.0, 430, 46.0, 0.08, { ohne: 'b' }); quader(ss, -400, 39.25, 0.0, 430, 39.45, 0.09, { ohne: 'b' });
    ss.farbe = [0.36, 0.31, 0.24]; quader(ss, -400, -11.8, 0.0, 430, -10.2, 0.012, { ohne: 'b' });
    add(ss.geometrie(), 'strasse'); }
  // Helle Nachbarhäuser (Satteldach), weit genug weg, dass sie die Kameras nicht stören
  if (mitNachbarn) { const nb = new Sammler({ farben: true });
    const haus = (bx, by, b, tf, tr, fi, quer, hell = 0.7) => {
      const q = p3(bx, by, 0); const d = Math.hypot(q[0], q[2]); const k = 0.8 * THREE.MathUtils.smoothstep(d, 25, 200);
      const [hx, hy] = quer ? [tf / 2, b / 2] : [b / 2, tf / 2];
      nb.farbe = dunstig([hell, hell * 0.98, hell * 0.94], k); quader(nb, bx - hx, by - hy, 0, bx + hx, by + hy, tr, { ohne: 'bt' });
      const dach = dunstig([0.16, 0.12, 0.10], k); const giebel = nb.farbe;
      const ue = 0.4; const X0 = bx - hx - (quer ? 0 : ue), X1 = bx + hx + (quer ? 0 : ue), Y0 = by - hy - (quer ? ue : 0), Y1 = by + hy + (quer ? ue : 0);
      if (!quer) { // First entlang x
        const L = Math.hypot(hy, fi - tr); nb.farbe = dach; viereck(nb, [p3(X0, Y0, tr), p3(X1, Y0, tr), p3(X1, by, fi), p3(X0, by, fi)], [0, hy / L, (fi - tr) / L]);
        viereck(nb, [p3(X0, Y1, tr), p3(X1, Y1, tr), p3(X1, by, fi), p3(X0, by, fi)], [0, hy / L, -(fi - tr) / L]);
        nb.farbe = giebel; viereck(nb, [p3(bx - hx, by - hy, tr), p3(bx - hx, by + hy, tr), p3(bx - hx, by, fi), p3(bx - hx, by, fi)], [-1, 0, 0]);
        viereck(nb, [p3(bx + hx, by - hy, tr), p3(bx + hx, by + hy, tr), p3(bx + hx, by, fi), p3(bx + hx, by, fi)], [1, 0, 0]);
      } else { // First entlang y
        const L = Math.hypot(hx, fi - tr); nb.farbe = dach; viereck(nb, [p3(X0, Y0, tr), p3(X0, Y1, tr), p3(bx, Y1, fi), p3(bx, Y0, fi)], [-(fi - tr) / L, hx / L, 0]);
        viereck(nb, [p3(X1, Y0, tr), p3(X1, Y1, tr), p3(bx, Y1, fi), p3(bx, Y0, fi)], [(fi - tr) / L, hx / L, 0]);
        nb.farbe = giebel; viereck(nb, [p3(bx - hx, by - hy, tr), p3(bx + hx, by - hy, tr), p3(bx, by - hy, fi), p3(bx, by - hy, fi)], [0, 0, 1]);
        viereck(nb, [p3(bx - hx, by + hy, tr), p3(bx + hx, by + hy, tr), p3(bx, by + hy, fi), p3(bx, by + hy, fi)], [0, 0, -1]);
      }
    };
    for (const h of [[-52, 64, 11, 10, 6.0, 9.2, false], [-26, 68, 10, 9, 5.8, 8.8, true, 0.74], [58, 66, 11, 10, 6.0, 9.4, false], [82, 63, 10, 9, 5.8, 8.8, true, 0.74],
      [106, 67, 12, 10, 6.2, 9.6, false], [128, 64, 10, 9, 5.8, 8.8, false, 0.74], [64, 24, 11, 10, 6.0, 9.2, true], [88, 29, 10, 9, 5.8, 8.8, false, 0.74],
      [-46, 27, 11, 10, 6.0, 9.2, false], [-68, 22, 10, 9, 5.8, 8.8, true, 0.74], [-14, 96, 11, 10, 6.0, 9.2, false], [30, 100, 12, 10, 6.4, 9.8, false, 0.74], [72, 94, 10, 9, 5.8, 9.0, true]]) haus(...h);
    add(nb.geometrie(), 'nachbarn'); }
  function setzeStil(neu) { stil = neu === 'modell' ? 'modell' : 'echt'; const M = satz(stil); for (const m of meshes) m.material = M[m.userData.rolle]; return M.bereit; }
  return { gruppe, setzeStil, bereit };
}
