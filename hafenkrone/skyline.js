// Ausblick aus den Wohnungen (nur Raumansicht): Skyline wie in Dubai zur blauen Stunde.
// Lagune vor dem Turm, Hochhäuser ringsum, Nadelturm und Hochhaus-Gruppen in der Ferne, Autobahn, Lichterteppich bis zum
// Horizont, auf der Meerseite Insel mit Riesenrad und Palmeninsel. Alles steht fest in der 3D-Welt: Jeder Raum und jede
// Fahrt sieht dieselbe Stadt aus der richtigen Richtung (wichtig für Raumfotos und Genjutsu-Clips).
// Schalter: PROJEKT.ausblick = 'skyline' in daten.js (sonst die alte Stadt am Fluss).
import * as THREE from 'three';

const NOISE = `
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float s=0., a=.5; for(int i=0;i<4;i++){ s+=a*n2(p); p*=2.03; a*=.5; } return s; }
`;
function rng(s) { return () => ((s = (s * 16807) % 2147483647) / 2147483647); }

// Lagune (Ellipse) und Straßen: dieselben Zahlen stehen im Boden-Shader
const LAG = { x: 0, z: -235, a: 310, b: 150 };
const QUER = [-52, -640, -1150, -1700, -2300, -2850];          // Straßen entlang der Küste (z), -640 = Autobahn
const LAENGS = 330, LAENGS0 = 165;                      // Straßen landeinwärts: x = 165 + 330·k
const NADEL = { x: 1170, z: -2200 }, MARINA = { x: -920, z: -1310 };   // Wahrzeichen: Nadelturm rechts, Marina-Gruppe links
const inLag = (x, z, m = 0) => ((x - LAG.x) / (LAG.a + m)) ** 2 + ((z - LAG.z) / (LAG.b + m)) ** 2 < 1;
const anStrasse = (x, z, r) => QUER.some(q => Math.abs(z - q) < r + (q === -640 ? 34 : 13)) || Math.abs((((x % LAENGS) + LAENGS) % LAENGS) - LAENGS0) < r + 12;

// ---------- Stadtplan: Liste aller Bauteile und Lichtpunkte
function stadtplan() {
  const R = rng(20261110), B = [], Z = [], L = [], tuerme = [];   // B Quader, Z Zylinder: [x,y,z,w,h,d,rot,seed,stil,krone,akzent]; L Lichter: [x,y,z,r,g,b,größe]
  const frei = (x, z, r, ab = 12) => !inLag(x, z, r + 16) && !(Math.abs(x) < 95 && z > -95) && !anStrasse(x, z, r) && tuerme.every(t => Math.hypot(t.x - x, t.z - z) > r + t.r + ab);
  const mast = (x, y, z, h, seed, akz) => { B.push([x, y, z, 1.8, h, 1.8, 0, seed, 4, 0, akz]); return h; };
  const etagen = h => Math.round(h / 3.6) * 3.6;

  function hochhaus(x, z, h, o = {}) {
    const seed = R(), s2 = R(), akz = R(), form = o.form || (s2 < 0.34 ? 'box' : s2 < 0.6 ? 'stufen' : s2 < 0.76 ? 'rund' : s2 < 0.9 ? 'platte' : 'zwilling');
    const stil = o.stil ?? (seed < 0.5 ? 0 : seed < 0.8 ? 1 : 2), rot = o.rot ?? (R() < 0.65 ? 0 : (R() - 0.5) * 1.3);
    let w = o.w || 24 + R() * 14, d = o.d || 22 + R() * 10; const ph = 10 + Math.round(R() * 2) * 5, hs = etagen(h - ph);
    if (form === 'platte') { w = 56 + R() * 16; d = 18 + R() * 5; }
    const r = Math.hypot(w, d) * 0.5 + 6;
    if (!o.fest && !frei(x, z, r, o.ab)) return false;
    let top = ph + hs;
    B.push([x, 0, z, w + 20, ph, d + 18, rot, seed, 3, 0, akz]);
    if (form === 'box' || form === 'platte') { B.push([x, ph, z, w, hs, d, rot, seed, stil, R() < 0.38 ? 3.6 : 0, akz]); if (form === 'box' && R() < 0.5) top += mast(x, top, z, h * (0.08 + R() * 0.12), seed, akz); }
    else if (form === 'stufen') {
      const h1 = etagen(hs * 0.62), h2 = etagen(hs * 0.25), h3 = hs - h1 - h2;
      B.push([x, ph, z, w, h1, d, rot, seed, stil, 0, akz], [x, ph + h1, z, w * 0.74, h2, d * 0.74, rot, seed, stil, 0, akz], [x, ph + h1 + h2, z, w * 0.5, h3, d * 0.5, rot, seed, stil, 7.2, akz]);
      top += mast(x, top, z, h * (0.1 + R() * 0.14), seed, akz);
    } else if (form === 'rund') {
      const dm = Math.max(w, d), h1 = etagen(hs * 0.86);
      Z.push([x, ph, z, dm, h1, dm, 0, seed, stil, 0, akz], [x, ph + h1, z, dm * 0.7, hs - h1, dm * 0.7, 0, seed, stil, 7.2, akz]);
      if (R() < 0.6) top += mast(x, top, z, h * (0.08 + R() * 0.1), seed, akz);
    } else if (form === 'zwilling') {
      const c = Math.cos(rot), s = Math.sin(rot), a = w * 0.36;
      for (const k of [-1, 1]) B.push([x + c * a * k, ph, z - s * a * k, w * 0.55, hs * (k < 0 ? 1 : 0.9), d, rot, seed, stil, 7.2, akz]);
    } else if (form === 'dreh') {
      const n = Math.round(hs / 10.8), st = 1.5 / n;
      for (let i = 0; i < n; i++) B.push([x, ph + i * 10.8, z, w, 10.8, w, rot + i * st, seed, stil, i === n - 1 ? 5 : 0, akz]);
    }
    if (top > 150) L.push([x, top + 1.5, z, 1, 0.1, 0.06, 3.2]);   // Flugwarnlicht
    tuerme.push({ x, z, r }); return true;
  }

  // Nadelturm (ca. 760 m) als Wahrzeichen in der Ferne
  { const x = NADEL.x, z = NADEL.z, seed = 0.37; let y = 0;
    B.push([x, 0, z, 150, 16, 150, 0.4, seed, 3, 0, 0.1]);
    [[60, 80], [53, 78], [46, 74], [40, 70], [34, 64], [28, 58], [22, 50], [16, 42], [11, 34]].forEach(([dm, hh], i) => { const a = i * 2.1, v = (60 - dm) * 0.16; Z.push([x + Math.cos(a) * v, y, z + Math.sin(a) * v, dm, hh, dm, 0, seed, 5, 0, 0.1]); y += hh; });
    Z.push([x, y, z, 5.5, 62, 5.5, 0, seed, 4, 0, 0.1]); y += 62; Z.push([x, y, z, 2.4, 36, 2.4, 0, seed, 4, 0, 0.1]); y += 36;
    L.push([x, y + 2, z, 1, 0.1, 0.06, 5]); tuerme.push({ x, z, r: 95 }); }
  // Feste Wahrzeichen: gedrehter Turm, schlanke Riesen an der Marina, Zwillinge
  hochhaus(MARINA.x + 70, MARINA.z + 130, 318, { form: 'dreh', w: 34, stil: 1, fest: 1 });
  [[-330, -110, 392], [-200, -190, 425], [-80, -90, 368], [200, -130, 380], [320, -20, 352]].forEach(([x, z, h]) => hochhaus(MARINA.x + x, MARINA.z + z, h, { form: 'stufen', w: 32, d: 32, fest: 1 }));
  hochhaus(NADEL.x - 290, NADEL.z + 200, 356, { form: 'zwilling', w: 60, d: 30, stil: 1, fest: 1 }); hochhaus(NADEL.x + 310, NADEL.z + 120, 330, { form: 'rund', w: 40, fest: 1 });
  hochhaus(NADEL.x + 160, NADEL.z - 250, 300, { form: 'stufen', fest: 1 }); hochhaus(NADEL.x - 250, NADEL.z - 200, 280, { form: 'box', fest: 1 });

  // Ring um die Lagune: Seiten und Rückseite, zum Turm hin bleibt es offen
  for (let t = 0.12; t < Math.PI * 2; t += 0.2 + R() * 0.07) {
    const s = Math.sin(t), c = Math.cos(t); if (s > 0.42) continue;
    const k = 62 + R() * 26, x = LAG.x + c * (LAG.a + k), z = LAG.z + s * (LAG.b + k);
    const hinten = s < -0.55, seite = Math.abs(c) > 0.78, h = hinten ? 52 + R() * 50 : seite ? 125 + R() * 85 : 80 + R() * 55;   // hinten niedrig: freier Blick auf die Skyline
    hochhaus(x, z, h, { rot: (R() - 0.5) * 0.5, ab: 6 });
  }
  // Feld dahinter und Küstenstreifen
  const gauss = (x, z, cx, cz, s) => Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (2 * s * s));
  for (let i = 0; i < 5200; i++) {
    const x = (R() * 2 - 1) * 3800, z = -64 - R() * 2950, weit = Math.hypot(x, z);
    const g1 = gauss(x, z, NADEL.x, NADEL.z, 430), g2 = gauss(x, z, MARINA.x, MARINA.z, 390), g3 = gauss(x, z, -160, -1950, 300), g = Math.max(g1, g2, g3), kueste = z > -430;
    const p = 0.14 + 0.86 * g + (kueste ? 0.5 : z > -900 ? 0.2 : 0) - (z < -2400 ? 0.06 : 0);
    if (R() > p) continue;
    let h = 58 + R() * R() * 150 + g1 * (110 + R() * 170) + g2 * (120 + R() * 190) + g3 * (90 + R() * 150);
    h = Math.min(h, 66 + 0.165 * weit);                       // je näher, desto niedriger: nichts verstellt die Skyline
    if (kueste) h = Math.abs(x) < 330 ? 40 + R() * 36 : Math.min(120 + R() * 80, 40 + 0.28 * Math.abs(x));
    hochhaus(x, z, h, kueste && R() < 0.5 ? { form: 'platte', rot: 0 } : h > 300 ? { w: 32 + R() * 12, d: 30 + R() * 10 } : {});
  }
  // Flachbauten dazwischen (Sockel-Stil), mit Dachterrassen und Pools
  const flach = [];
  for (let i = 0; i < 2600; i++) {
    const x = (R() * 2 - 1) * 3800, z = -64 - R() * 2950, w = 30 + R() * 44, d = 26 + R() * 34, r = Math.hypot(w, d) * 0.5;
    if (inLag(x, z, r + 22) || (Math.abs(x) < 95 && z > -95) || anStrasse(x, z, r - 4) || tuerme.some(t => Math.hypot(t.x - x, t.z - z) < r + t.r + 4) || flach.some(t => Math.abs(t.x - x) < (t.w + w) / 2 + 6 && Math.abs(t.z - z) < (t.d + d) / 2 + 6)) continue;
    flach.push({ x, z, w, d }); B.push([x, 0, z, w, 7 + R() * 22, d, 0, R(), 3, 0, R()]);
  }

  // Lichter: Promenade um die Lagune, Straßenlaternen, Autobahn, Boote
  const warm = [1, 0.7, 0.4], weiss = [1, 0.93, 0.82];
  for (let t = 0; t < Math.PI * 2; t += 0.0075) { const x = LAG.x + Math.cos(t) * (LAG.a + 9), z = LAG.z + Math.sin(t) * (LAG.b + 9); L.push([x, 5, z, ...warm, 1.5]); }
  for (const q of QUER) for (let x = -3800; x <= 3800; x += q === -640 ? 34 : 30) { if (q === -52 && Math.abs(x) < 20) continue; const b = q === -640 ? 30 : 9; L.push([x, 10, q - b, ...(q === -640 ? weiss : warm), 1.7], [x + 15, 10, q + b, ...(q === -640 ? weiss : warm), 1.7]); }
  for (let k = -12; k <= 11; k++) { const x = LAENGS0 + LAENGS * k; for (let z = -70; z > -3000; z -= 32) { if (inLag(x, z, 14)) continue; L.push([x - 8, 10, z, ...warm, 1.6], [x + 8, 10, z - 16, ...warm, 1.6]); } }
  for (let x = -3800; x < 3800; x += 9 + R() * 34) { const sp = Math.floor(R() * 4); L.push([x, 1.6, -640 - 6 - sp * 4.2, 1, 0.95, 0.85, 1.5]); if (R() < 0.85) L.push([x + R() * 20, 1.6, -640 + 6 + sp * 4.2, 1, 0.08, 0.05, 1.4]); }
  for (let i = 0; i < 16; i++) { const t = R() * 6.283, k = Math.sqrt(R()) * 0.86; L.push([LAG.x + Math.cos(t) * LAG.a * k, 2.2, LAG.z + Math.sin(t) * LAG.b * k, ...(R() < 0.5 ? weiss : warm), 1.8]); }

  // ---------- Meerseite: Insel mit Riesenrad, Palmeninsel mit Hotel, Boote
  const insel = { x: -860, z: 470, r: 170 }, palme = { x: 640, z: 1950, r: 820 };
  for (let i = 0; i < 9; i++) { const t = i / 9 * 6.283, k = 70 + R() * 60; const x = insel.x + Math.cos(t) * k, z = insel.z + 40 + Math.sin(t) * k * 0.6; if (Math.hypot(x - insel.x + 40, z - insel.z + 60) < 60) continue; B.push([x, 1, z, 26 + R() * 16, 14 + R() * 30, 20 + R() * 10, R(), R(), R() < 0.5 ? 0 : 3, 0, R()]); }
  for (let t = 0; t < 6.283; t += 0.05) L.push([insel.x + Math.cos(t) * (insel.r - 6), 5, insel.z + Math.sin(t) * (insel.r - 6) * 0.8, ...warm, 1.5]);
  // Palmeninsel: Stamm, Wedel und Halbmond als Lichterketten, flache Villen als Lichtpunkte
  for (let z = 30; z < palme.z - 420; z += 22) L.push([palme.x - 9, 6, z, ...warm, 1.8], [palme.x + 9, 6, z + 11, ...warm, 1.8]);
  for (let k = 0; k < 8; k++) for (const s of [-1, 1]) { const z0 = palme.z - 420 + k * 95, len = 520 - Math.abs(k - 3.5) * 70; for (let u = 30; u < len; u += 13) L.push([palme.x + s * u, 4, z0 + u * 0.42, ...(R() < 0.75 ? warm : weiss), 1.5]); }
  for (let t = -0.25; t < Math.PI + 0.25; t += 0.008) { const x = palme.x + Math.cos(t) * palme.r, z = palme.z + Math.sin(t) * palme.r * 0.9; L.push([x, 5, z, ...warm, 1.9]); if (R() < 0.12) B.push([x, 1, z + 14, 40 + R() * 40, 16 + R() * 26, 22, 0, R(), 0, 0, R()]); }
  { const x = palme.x, z = palme.z + palme.r * 0.9 + 30, s = 0.61;   // großes Hotel mit Torbogen am Scheitel
    B.push([x - 95, 1, z, 130, 96, 34, 0, s, 0, 7.2, 0.5], [x + 95, 1, z, 130, 96, 34, 0, s, 0, 7.2, 0.5], [x, 70, z, 64, 27, 34, 0, s, 1, 7.2, 0.5], [x - 95, 97, z, 36, 28, 30, 0, s, 0, 7.2, 0.5], [x + 95, 97, z, 36, 28, 30, 0, s, 0, 7.2, 0.5]); }
  for (let i = 0; i < 46; i++) { const x = (R() * 2 - 1) * 2600, z = 90 + R() * 2200; if (Math.hypot(x - insel.x, z - insel.z) < insel.r + 30) continue; L.push([x, 2.5, z, ...(R() < 0.6 ? weiss : warm), 2.0]); if (R() < 0.4) L.push([x + 6, 2.2, z + 2, 0.2, 1, 0.3, 1.2]); }
  return { B, Z, L, insel, palme };
}

// ---------- Materialien
function turmMaterial(rund) {
  return new THREE.ShaderMaterial({
    defines: rund ? { RUND: 1 } : {},
    uniforms: { nebel: { value: new THREE.Color('#34456a') }, hell: { value: 1 }, licht: { value: 0.85 } },
    vertexShader: `attribute vec4 aI; varying vec3 vL, vN, vWN, vW, vSc; varying vec4 vI;
      void main(){ vSc = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        vL = position*vSc; vN = normal; vI = aI; vWN = normalize(mat3(modelMatrix*instanceMatrix)*normal);
        vec4 w = modelMatrix*instanceMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform vec3 nebel; uniform float hell, licht; varying vec3 vL, vN, vWN, vW, vSc; varying vec4 vI; ${NOISE}
      vec3 akzent(float a){ return a < 0.34 ? vec3(1.0,0.95,0.86) : a < 0.54 ? vec3(0.55,0.8,1.0) : a < 0.76 ? vec3(1.0,0.76,0.42) : a < 0.9 ? vec3(0.5,0.92,0.88) : vec3(0.9,0.58,0.86); }
      void main(){
        float seed = vI.x, stil = vI.y, krone = vI.z; vec3 akz = akzent(vI.w);
        float dach = step(0.5, vN.y), wand = 1. - dach;
        #ifdef RUND
          float rad = vSc.x*0.5, along = atan(vL.z, vL.x)*rad, breite = 6.2832*rad, kante = 99.;
        #else
          float xs = step(0.5, abs(vN.x)), along = mix(vL.x, vL.z, xs), breite = mix(vSc.x, vSc.z, xs), kante = breite*0.5 - abs(along);
        #endif
        float fh = 3.6, bw = mix(1.2, 2.2, h21(vec2(seed, 3.1)));
        if (stil > 2.5 && stil < 3.5) { fh = 3.4; bw = 2.2; }
        if (stil > 4.5) { bw = 1.4; }
        vec2 g = vec2((along + breite*0.5)/bw, vL.y/fh), cell = floor(g), f = fract(g), fw = fwidth(g);
        float pm = fwidth(along), fein = smoothstep(0.22, 0.55, max(fw.x, fw.y)), grob = smoothstep(0.25, 0.6, max(fw.x*4., fw.y*3.));
        float mb = mix(mix(0.3, 1.7, h21(floor(g/vec2(4.,3.)) + seed*13.)), 1., grob);   // Lichtflecken in mittlerer Entfernung
        // Glaskörper: dunkle Silhouette vor dem Abendhimmel, oben etwas heller, zur Glut hin warm
        float glut = max(dot(normalize(vWN.xz + 1e-4), normalize(vec2(0.35,-1.))), 0.) * wand;
        vec3 ton = mix(vec3(0.74,0.88,1.12), vec3(1.0,0.88,0.74), step(0.8, h21(vec2(seed, 9.7))));
        vec3 c = mix(vec3(0.015,0.022,0.040), vec3(0.066,0.090,0.145), smoothstep(0., 440., vW.y)) * ton * (0.8 + 0.2*abs(vWN.x)) * hell;
        c *= 0.72 + 0.56*fbm(vec2(along*0.03 + seed*17., vL.y*0.011));   // Glas spiegelt Himmel und Nachbarn ungleichmäßig
        c *= mix(1., 0.78, step(0.86, f.y)*wand*(1. - fein));             // Deckenbänder
        c += vec3(0.30,0.14,0.07) * glut * 0.22 * hell; c *= 1. - dach*0.45;
        vec3 em = vec3(0.);
        if (stil < 0.5) {                      // Wohnturm: einzelne warme Fenster, Balkonbänder
          float p = mix(0.18, 0.42, h21(vec2(seed, 7.3)));
          float win = step(0.14,f.x)*step(f.x,0.86)*step(0.22,f.y)*step(f.y,0.72);
          vec3 wf = mix(vec3(1.0,0.55,0.25), vec3(1.0,0.80,0.55), h21(cell*1.7 + seed)); wf = mix(wf, vec3(0.78,0.9,1.0), step(0.92, h21(cell*2.3 + seed*3.)));
          float hb = 0.2 + 1.1*pow(h21(cell*0.37 + seed*5.), 2.);
          vec3 det = win * step(1.-p, h21(cell + seed*91.7)) * wf * hb;
          em = mix(det, 0.36*p*vec3(1.0,0.70,0.42)*0.57*mb, fein);
        } else if (stil < 1.5) {               // Büro oder Hotel: Lichtbänder je Etage
          vec3 wf = mix(vec3(0.80,0.90,1.0), vec3(1.0,0.90,0.74), h21(vec2(seed, 5.5)));
          vec2 ab = vec2(floor(g.x/5.), cell.y);
          vec3 det = step(0.26,f.y)*step(f.y,0.74) * step(0.5, h21(vec2(cell.y, seed*57.3))) * step(0.35, h21(ab + seed*7.)) * step(0.1, f.x) * wf * mix(0.3, 0.95, h21(ab*1.3 + seed)) * 0.8;
          em = mix(det, 0.48*0.5*0.65*0.9*0.62*0.8*wf*mb, fein);
        } else if (stil < 2.5) {               // dunkles Glas mit Lichtlinien an den Kanten
          float win = step(0.14,f.x)*step(f.x,0.86)*step(0.22,f.y)*step(f.y,0.72);
          em = mix(win*step(0.88, h21(cell + seed*91.7))*vec3(1.0,0.78,0.52)*0.8, 0.36*0.12*vec3(1.0,0.78,0.52)*0.8*mb, fein);
          float lw = max(0.9, pm*1.6);
          em += akz * (1. - smoothstep(lw*0.5, lw, kante)) * (0.9/lw) * 0.95;
          em += akz * step(mod(cell.y, 14.), 0.5) * step(0.25,f.y)*step(f.y,0.75) * 0.7 * (1. - fein);
        } else if (stil < 3.5) {               // Sockel und Flachbau: Läden, Lobby, auf dem Dach Terrasse und Pool
          float win = step(0.10,f.x)*step(f.x,0.90)*step(0.2,f.y)*step(f.y,0.75);
          vec3 wf = mix(vec3(1.0,0.58,0.28), vec3(1.0,0.82,0.58), h21(cell*1.7 + seed));
          em = mix(win*step(0.66, h21(cell + seed*91.7))*wf*(0.2 + 0.7*h21(cell*0.4 + seed)), 0.44*0.34*vec3(1.0,0.70,0.42)*0.55*mb, fein);
          vec2 q = vL.xz/vSc.xz;
          float pool = step(abs(q.x - 0.14), 0.2)*step(abs(q.y + 0.12), 0.11) * step(0.5, h21(vec2(seed, 2.2))) * dach;
          float rand = dach * (1. - step(abs(q.x), 0.47)*step(abs(q.y), 0.47));
          c = mix(c, vec3(0.05,0.048,0.045)*hell, dach*0.7);
          em = em*wand + pool*vec3(0.08,0.72,0.78)*0.9 + rand*vec3(1.0,0.72,0.42)*0.35*(1. - fein);
        } else if (stil < 4.5) {               // Mast: leuchtet in der Akzentfarbe
          em = akz * 1.1;
        } else {                               // Nadelturm: feines, fast durchgehend weißes Licht
          float win = step(0.2,f.x)*step(f.x,0.8)*step(0.2,f.y)*step(f.y,0.75);
          vec3 wf = mix(vec3(0.85,0.93,1.0), vec3(1.0,0.92,0.8), h21(cell*1.3));
          em = mix(win*step(0.3, h21(cell + 7.1))*wf, 0.36*0.7*vec3(0.93,0.93,0.92)*mix(0.8,1.2,mb*0.6), fein) * 2.1;
          em += vec3(0.8,0.9,1.0) * 0.16 * (0.4 + 0.6*smoothstep(0., vSc.y, vL.y));   // angestrahlte Fassade
        }
        if (stil < 2.5 || stil > 4.5) em *= wand;
        if (krone > 0.) { em += akz * 0.13 * smoothstep(vSc.y*0.9, vSc.y, vL.y) * wand; em = mix(em, akz*0.9, step(vSc.y - krone, vL.y)*wand*step(0.2, f.y)); }
        float d = length(vW - cameraPosition);
        vec3 col = mix(c, nebel, 1. - exp(-d/4200.)) + em * exp(-d/6500.) * licht;
        gl_FragColor = vec4(col, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

function bodenMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { nebel: { value: new THREE.Color('#34456a') }, hell: { value: 1 }, licht: { value: 1 } },
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform vec3 nebel; uniform float hell, licht; varying vec3 vW; ${NOISE}
      float linie(float d, float b){ float w = fwidth(d); return 1. - smoothstep(b - w, b + w, d); }
      void main(){
        vec2 p = vW.xz; float d = length(vW - cameraPosition); vec3 V = normalize(cameraPosition - vW);
        float e = length(vec2((p.x - ${LAG.x.toFixed(1)})/${LAG.a.toFixed(1)}, (p.y - ${LAG.z.toFixed(1)})/${LAG.b.toFixed(1)})), ew = fwidth(e);
        float wasser = 1. - smoothstep(1. - ew, 1. + ew, e), steg = (1. - smoothstep(1.1 - ew, 1.1 + ew, e)) * (1. - wasser);
        vec3 c = mix(vec3(0.016,0.021,0.024), vec3(0.030,0.036,0.036), fbm(p*0.03)) * hell, em = vec3(0.);
        // Straßen: Asphalt und warmer Lichtschein der Laternen
        float dq = 1e4; ${QUER.map(q => `dq = min(dq, abs(p.y - (${q.toFixed(1)})) - ${q === -640 ? '24.' : '0.'});`).join(' ')}
        float dl = abs(mod(p.x, ${LAENGS.toFixed(1)}) - ${LAENGS0.toFixed(1)}) + step(-60., p.y)*1e4;
        float ds = min(max(dq, 0.), dl);
        float asph = linie(ds, 9.) * (1. - step(e, 1.12));
        c = mix(c, vec3(0.040,0.041,0.046)*hell, asph);
        em += vec3(1.0,0.66,0.36) * exp(-ds/20.) * 0.085 * (1. - step(e, 1.1));
        // Autobahn: Lichtband aus Scheinwerfern, zerfällt in der Nähe in einzelne Wagen (die sind Punkte)
        float ab = abs(p.y + 640.); em += (p.y > -640. ? vec3(1.0,0.12,0.06) : vec3(1.0,0.95,0.85)) * linie(ab, 20.) * (1. - linie(ab, 3.)) * 0.10 * smoothstep(500., 1500., d);
        // Garten und Pool vor dem eigenen Turm
        vec2 gp = abs(p - vec2(0., -30.)); float pool = linie(max(gp.x - 26., gp.y - 7.), 0.), deck = linie(max(gp.x - 40., gp.y - 16.), 0.) * (1. - pool);
        c = mix(c, vec3(0.09,0.08,0.07)*hell, deck); em += pool * vec3(0.08,0.70,0.78) * 0.8 + deck * vec3(1.0,0.7,0.4) * 0.05;
        // Promenade um die Lagune
        c = mix(c, vec3(0.06,0.055,0.05)*hell, steg); em += steg * vec3(1.0,0.7,0.42) * 0.05;
        // Lichterteppich: flache Viertel bis zum Horizont
        vec2 gz = p/24., cz = floor(gz), fz = fract(gz) - 0.5; float fwz = max(fwidth(gz.x), fwidth(gz.y)), feinz = smoothstep(0.2, 0.6, fwz);
        float viertel = smoothstep(0.3, 0.7, fbm(p*0.0014 + 11.));
        float pk = step(0.78, h21(cz)) * (1. - smoothstep(0.08, 0.2, length(fz)));
        vec3 tf = mix(vec3(1.0,0.66,0.36), vec3(1.0,0.9,0.76), h21(cz*1.3));
        em += tf * mix(pk*2.2, 0.035*2.2*mix(0.4, 1.8, fbm(p*0.006)), feinz) * (0.35 + 0.65*viertel) * (1. - wasser) * (1. - asph) * (1. - deck - pool) * (1. - steg);
        // Wasser der Lagune: dunkel, spiegelt den Himmel flach und die Lichter als lange Streifen
        float fres = pow(1. - max(V.y, 0.), 5.);
        vec3 wc = mix(vec3(0.006,0.014,0.026), vec3(0.05,0.075,0.13), fres) * hell;
        float lx = (p.x - ${LAG.x.toFixed(1)})/${LAG.a.toFixed(1)}, zs = ${LAG.z.toFixed(1)} - ${LAG.b.toFixed(1)}*sqrt(max(1. - lx*lx, 0.)), abst = max(p.y - zs, 0.);   // Meter vom anderen Ufer
        vec2 rel = p - cameraPosition.xz; float wk = atan(rel.x, -rel.y)/0.0035, sp1 = floor(wk), spf = fract(wk);
        float sp = pow(h21(vec2(sp1, 3.)), 9.) * smoothstep(0., 0.4, spf) * smoothstep(1., 0.6, spf) * (1. - smoothstep(0.3, 0.8, fwidth(wk))) * smoothstep(0.25, 0.6, n2(vec2(sp1*3.7, length(rel)*0.045)));
        float wl = length(rel)*0.55 + n2(p*0.1)*6.283, well = mix(0.6, 0.6 + 0.4*sin(wl), 1. - smoothstep(0.08, 0.3, fwidth(wl)));
        vec3 wem = mix(vec3(1.0,0.66,0.36), vec3(0.8,0.9,1.0), step(0.75, h21(vec2(sp1, 9.)))) * sp * exp(-abst/85.) * well * 1.1;
        c = mix(c, wc, wasser); em = mix(em, wem, wasser);
        vec3 col = mix(c, nebel, 1. - exp(-d/4200.)) + em * exp(-d/6500.) * licht;
        gl_FragColor = vec4(col, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

function punktMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { hoehe: { value: 1080 }, licht: { value: 1 } },
    vertexShader: `attribute vec3 farbe; attribute float gr; uniform float hoehe; varying vec3 vF; varying float vA;
      void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); float s = gr * projectionMatrix[1][1] * hoehe * 0.5 / max(-mv.z, 1.), sm = clamp(s, 2.0, 26.);
        vA = min(1., s*s/(sm*sm) * 2.5 + 0.12) * exp(mv.z/7000.); gl_PointSize = sm; vF = farbe; gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `uniform float licht; varying vec3 vF; varying float vA;
      void main(){ float r = length(gl_PointCoord - 0.5)*2.; float a = smoothstep(1., 0.15, r);
        gl_FragColor = vec4(vF * a * vA * licht * 1.3, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

// ---------- Aufbau
export function baueSkyline() {
  const grp = new THREE.Group(), { B, Z, L, insel, palme } = stadtplan(), mats = [];
  const instanzen = (liste, geo, rund) => {
    const m = turmMaterial(rund); mats.push(m);
    const im = new THREE.InstancedMesh(geo, m, liste.length), o = new THREE.Object3D(), aI = new Float32Array(liste.length * 4);
    liste.forEach(([x, y, z, w, h, d, rot, seed, stil, krone, akz], i) => { o.position.set(x, y + 1, z); o.rotation.set(0, rot, 0); o.scale.set(w, h, d); o.updateMatrix(); im.setMatrixAt(i, o.matrix); aI.set([seed, stil, krone, akz], i * 4); });
    geo.setAttribute('aI', new THREE.InstancedBufferAttribute(aI, 4)); im.frustumCulled = false; grp.add(im);
  };
  instanzen(B, new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), false);
  instanzen(Z, new THREE.CylinderGeometry(0.5, 0.5, 1, 32, 1).translate(0, 0.5, 0), true);

  // Boden auf der Landseite (ersetzt in der Raumansicht die graue Platte)
  const bm = bodenMaterial(); mats.push(bm);
  const boden = new THREE.Mesh(new THREE.PlaneGeometry(16000, 8000).rotateX(-Math.PI / 2).translate(0, 1.0, 23.4 - 4000), bm); boden.frustumCulled = false; grp.add(boden);

  // Inseln im Meer
  const im = new THREE.MeshBasicMaterial({ color: '#0b0d10' });
  const i1 = new THREE.Mesh(new THREE.CylinderGeometry(insel.r, insel.r, 1.2, 48).scale(1, 1, 0.8).translate(insel.x, 0.5, insel.z), im); grp.add(i1);
  const stamm = new THREE.Mesh(new THREE.BoxGeometry(36, 1.2, palme.z - 420).translate(palme.x, 0.5, 24 + (palme.z - 420) / 2), im); grp.add(stamm);
  const mond = new THREE.Mesh(new THREE.RingGeometry(palme.r - 24, palme.r + 30, 96, 1, -0.3, Math.PI + 0.6).rotateX(-Math.PI / 2).scale(1, 1, -0.9).translate(palme.x, 1.0, palme.z), new THREE.MeshBasicMaterial({ color: '#0b0d10', side: THREE.DoubleSide })); grp.add(mond);

  // Riesenrad auf der Insel: leuchtender Ring mit Speichen
  const rad = new THREE.Group(), R0 = 118, hell = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 0.75, 1.35) }), stahl = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 0.42, 0.55) });
  rad.add(new THREE.Mesh(new THREE.TorusGeometry(R0, 1.5, 8, 120), hell));
  for (let i = 0; i < 16; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(0.5, R0 * 2, 0.5), stahl); s.rotation.z = i / 16 * Math.PI; rad.add(s); }
  for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(5, R0 + 22, 5).translate(0, -(R0 + 22) / 2, 0), new THREE.MeshBasicMaterial({ color: '#1a1c22' })); b.rotation.z = s * 0.3; rad.add(b); }
  rad.position.set(insel.x - 40, R0 + 16, insel.z - 60); rad.rotation.y = Math.atan2(-rad.position.x, -rad.position.z); grp.add(rad);

  // Lichtpunkte
  const pg = new THREE.BufferGeometry(), n = L.length, pos = new Float32Array(n * 3), far = new Float32Array(n * 3), gr = new Float32Array(n);
  L.forEach(([x, y, z, r, g, b, s], i) => { pos.set([x, y + 1, z], i * 3); far.set([r, g, b], i * 3); gr[i] = s; });
  pg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); pg.setAttribute('farbe', new THREE.BufferAttribute(far, 3)); pg.setAttribute('gr', new THREE.BufferAttribute(gr, 1));
  const pm = punktMaterial(), punkte = new THREE.Points(pg, pm); punkte.frustumCulled = false; mats.push(pm);
  punkte.onBeforeRender = r => { const rt = r.getRenderTarget(); pm.uniforms.hoehe.value = rt ? rt.height : r.domElement.height; };
  grp.add(punkte);
  grp.userData.zahl = { quader: B.length, zylinder: Z.length, lichter: n };
  return { group: grp, mats };
}
