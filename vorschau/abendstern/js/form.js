// Turmform ABENDSTERN: zwei weich gerundete, versetzte Schalen mit Lichtspalt. Gleiche Zahlen wie in raeume3d/skripte/backen_abendstern.py
import { sanft, misch, klemm, GRAD, TAU, handy } from './kern.js';
export const Y0 = 12, STOCK = 4.2, HX = 7.6, HZ = 12, POT = 3;            // erste Etage, Stockwerkshöhe, halbe Breite und Tiefe einer Schale, Rundung (Superellipse)
export const KRONE = 9.4, ETAGEN = 34;                                    // Höhe der runden Kappe, Etagen der hohen Schale
/* dreh: um 180 Grad gedreht; garten: erste der beiden Etagen eines Himmelsgartens */
export const SCHALEN = [
  { x: -9.05, z: 3.1, s: 1, n: 34, garten: [8, 17, 26] },
  { x: 9.05, z: -3.1, s: -1, n: 27, garten: [5, 13, 21] },
];
for (const s of SCHALEN) { s.dach = Y0 + s.n * STOCK; s.hoch = s.dach + KRONE; }
export const SPITZE = SCHALEN[0].hoch;
/* Skalierung der Grundform über die Höhe (leichte Schwellung) und Einzug der Kappe in Metern */
export const masstab = (y, s) => { const t = klemm(y / s.hoch, 0, 1); return 1 + .05 * Math.sin(Math.PI * Math.min(1, t * 1.15)) - .045 * t; };
export const einzug = (y, s) => { const q = klemm((y - s.dach + 1) / (KRONE + 1), 0, 1); return 5.6 * (1 - Math.sqrt(Math.max(0, 1 - q * q))); };
const hoch = (v, p) => Math.sign(v) * Math.pow(Math.abs(v), p);
/* gleichmäßig verteilte Punkte auf dem Umriss: Ort, Normale, Laufmeter. Beginn in der Mitte der Spaltseite (+x in Schalenkoordinaten) */
export function umriss(N, hx = HX, hz = HZ, p = POT) {
  const M = 4000, L = [0], Q = []; for (let i = 0; i <= M; i++) { const a = i / M * TAU + Math.PI / 2; Q.push([hx * hoch(Math.sin(a), 2 / p), hz * hoch(Math.cos(a), 2 / p)]); if (i) L.push(L[i - 1] + Math.hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1])); }
  const um = L[M], o = []; let k = 0; for (let i = 0; i <= N; i++) { const z = Math.min(um, um * i / N); while (k < M - 1 && L[k + 1] < z) k++; const t = (z - L[k]) / (L[k + 1] - L[k] || 1), x = misch(Q[k][0], Q[k + 1][0], t), zz = misch(Q[k][1], Q[k + 1][1], t); let nx = p / hx * hoch(x / hx, p - 1), nz = p / hz * hoch(zz / hz, p - 1); const l = Math.hypot(nx, nz); o.push({ x, z: zz, nx: nx / l, nz: nz / l, u: z }); } o.um = um; return o;
}
/* Punkt in der Welt: Schale s, Umrisspunkt q, Höhe y, Versatz nach außen */
export const welt = (s, q, y, aus = 0) => { const m = masstab(y, s), e = aus - einzug(y, s); return [s.x + s.s * (q.x * m + q.nx * e), y, s.z + s.s * (q.z * m + q.nz * e)]; };
export const ETAGE = n => Y0 + (n - 1) * STOCK;                           // Fußboden der Etage n
export const istGarten = (s, e) => s.garten.some(g => e === g || e === g + 1);   // e ab 0 gezählt
/* Anteil Steinschale (Spaltseite) und Balkontiefe an einem Umrisspunkt */
export const stein = q => sanft(.50, .62, q.nx);
export const balkon = q => .34 + 1.36 * sanft(.22, -.12, q.nx);
export const BECKEN = [[-41, 41], [80, 161], [199, 280]].map(b => b.map(v => v * GRAD));
