// Neubaublick – Haus mit gebackenem Licht (three.js). Daten kommen aus raeume3d/skripte/backen_haus.py.
//   import { ladeHausEcht } from './haus-echt.js';
//   const haus = await ladeHausEcht({ basis: './feldkante-echt/', klein: innerWidth < 700, renderer });
//   scene.add(haus.gruppe); await haus.vorbereiten(renderer, scene, kamera); haus.setzeLampen(1); haus.setzeSchnitt(null);
// Koordinaten wie feldkante3d.js: x = Osten, y = oben, z = Süden (Meter), Hausmitte im Ursprung, Boden auf y = 0.
// Farbe je Bildpunkt = Oberfläche × (Himmelslicht + t × Lampenlicht) + Spiegelung des Himmels. Keine Lichter, keine Schattenkarten nötig.
// Eigene Tonwertkurve im Material (Blenders AgX, als Formel angepasst), unabhängig von renderer.toneMapping; Nebel und clippingPlanes von three.js wirken normal.
import * as THREE from 'three';

const GLSL_TON = /* glsl */`
uniform float uEv;
vec3 nbAgx(vec3 c){
  c = mat3(0.2603489,0.0119144,0.0261434, 0.0825591,0.337793,0.045173, 0.019621,0.0274319,0.2926162) * (c * uEv); c = clamp((log2(max(c, 1e-10)) + 12.47393) / 16.5, 0.1, 1.0);      // unter 0.1 (fast schwarz) stiege die Formel wieder an
  c = (((((((-216.5528571 * c + 784.5041687) * c + -1124.2645265) * c + 806.3542004) * c + -305.0127298) * c + 61.2662497) * c + -5.5583843) * c + 0.2063016);
  return clamp(pow(max(mat3(1.3454148,-0.0069907,-0.1325868, -0.2526095,0.9586015,-0.1578087, -0.0899037,0.0442436,1.2916395) * c, 0.0), vec3(2.4)), 0.0, 1.0);
}
vec3 nbLicht(sampler2D t, vec2 uv, vec2 k){ return pow(texture2D(t, uv).rgb, vec3(k.y)) * k.x; }`;
// Umgebung für Spiegelungen: derselbe Himmelsverlauf wie auf der Seite (ohne Textur), unter dem Horizont der Navy-Boden. Werte vor der Tonwertkurve.
const GLSL_UMG = /* glsl */`
uniform vec3 uOben; uniform vec3 uMitte; uniform vec3 uHorizont; uniform vec3 uWarm; uniform vec3 uGrund; uniform vec2 uWarmRicht;
vec3 nbHimmel(vec3 d, float w){
  float y = d.y;
  vec3 c = mix(uHorizont, uMitte, smoothstep(0.0 - w, 0.13 + w, y)); c = mix(c, uOben, smoothstep(0.06 - w, 0.25 + w, y));
  float g = smoothstep(0.55 - w, 1.0, dot(normalize(d.xz + 1e-5), uWarmRicht)) * (1.0 - smoothstep(0.0, 0.16 + w, abs(y)));
  c = mix(c, uWarm, g * 0.86);
  return mix(mix(uGrund, c, 0.25 * exp(-abs(y) * 9.0)), c, smoothstep(-0.02 - w, 0.02 + w, y));
}`;
const VERT_KOPF = 'attribute vec2 nb;\ncentroid varying vec2 vUvA; varying vec2 vNb; varying vec3 vN; varying vec3 vW; varying vec3 vMitte;\n#include <common>';
const VERT_KOPF_LATTE = 'attribute float lauf; varying float vLauf; uniform float uFern;\n';
const VERT_ENDE = '#include <project_vertex>\nvUvA = uv; vNb = nb; vN = mat3(modelMatrix) * normal; vW = (modelMatrix * vec4(transformed, 1.0)).xyz; vMitte = modelMatrix[3].xyz;';

function inBild(blob) {
  if (self.createImageBitmap) return createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }).catch(() => alsImg(blob));
  return alsImg(blob);
}
function alsImg(blob) { return new Promise((ja, nein) => { const i = new Image(), u = URL.createObjectURL(blob); i.onload = () => { URL.revokeObjectURL(u); ja(i); }; i.onerror = nein; i.src = u; }); }
async function hole(url) { const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`); return r; }

/** Binärdatei lesen: Kopf (JSON) + Byte-Ebenen mit Differenzen, siehe geo() im Backskript. */
const bildpause = () => new Promise((ja) => (globalThis.document?.visibilityState === 'hidden' || !globalThis.requestAnimationFrame ? setTimeout(ja, 4) : requestAnimationFrame(() => setTimeout(ja, 0))));
async function leseHaus(url, sanft = false) {
  const r = await hole(url); let b = await r.arrayBuffer(); const v = new Uint8Array(b);
  if (v[0] === 0x1f && v[1] === 0x8b) b = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const d = new DataView(b), n = d.getUint32(4, true), kopf = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 8, n))), B = new Uint8Array(b); let o = 8 + n;
  const lo = kopf.min, sp = kopf.max.map((m, i) => (m - lo[i]) / 65535), teile = {};
  for (const g of kopf.gruppen) {
    if (sanft) await bildpause();
    const E = g.ecken, pos = new Float32Array(E * 3), uv = new Uint16Array(E * 2), nor = new Int8Array(E * 4), nb = new Uint8Array(E * 2);
    for (let s = 0; s < 5; s++) { let a = 0; const l = o, h = o + E; for (let i = 0; i < E; i++) { a = (a + B[l + i] + (B[h + i] << 8)) & 65535; if (s < 3) pos[i * 3 + s] = lo[s] + a * sp[s]; else uv[i * 2 + s - 3] = a; } o += 2 * E; }
    const lauf = g.name === 'latten' ? new Float32Array(E) : null; if (lauf) { let a = 0; for (let i = 0; i < E; i++) { a = (a + B[o + i] + (B[o + E + i] << 8)) & 65535; lauf[i] = a / 64; } o += 2 * E; }
    for (let s = 0; s < 5; s++) { let a = 0; for (let i = 0; i < E; i++) { a = (a + B[o + i]) & 255; if (s < 3) nor[i * 4 + s] = a > 127 ? a - 256 : a; else nb[i * 2 + s - 3] = a; } o += E; }
    const I = g.dreiecke * 3, idx = E > 65535 ? new Uint32Array(I) : new Uint16Array(I); let a = 0;
    for (let i = 0; i < I; i++) { const z = B[o + i] + (B[o + I + i] << 8) + (B[o + 2 * I + i] << 16); a += (z >>> 1) ^ -(z & 1); idx[i] = a; } o += 3 * I;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2, true)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); geo.setAttribute('nb', new THREE.BufferAttribute(nb, 2, true));
    if (lauf) geo.setAttribute('lauf', new THREE.BufferAttribute(lauf, 1));
    geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.computeBoundingSphere(); geo.computeBoundingBox(); teile[g.name] = geo;
  }
  return { kopf, teile };
}

// Anzeigefarbe → Szenenhelligkeit vor AgX (gleiche Rechnung wie agx_rueck im Backskript), damit gespiegelte Farben wie auf der Seite aussehen
const mul = (M, v) => [0, 1, 2].map((i) => M[i][0] * v[0] + M[i][1] * v[1] + M[i][2] * v[2]);
const AGX_A = [[0.2603489, 0.0825591, 0.019621], [0.0119144, 0.337793, 0.0274319], [0.0261434, 0.045173, 0.2926162]], AGX_B = [[1.3454148, -0.2526095, -0.0899037], [-0.0069907, 0.9586015, 0.0442436], [-0.1325868, -0.1578087, 1.2916395]], AGX_K = [0.2063016, -5.5583843, 61.2662497, -305.0127298, 806.3542004, -1124.2645265, 784.5041687, -216.5528571];
function agx(c) {
  const y = mul(AGX_A, c).map((v) => { const x = Math.min(1, Math.max(0.1, (Math.log2(Math.max(v, 1e-10)) + 12.47393) / 16.5)); return AGX_K.reduceRight((s, q) => s * x + q, 0); });
  return mul(AGX_B, y).map((v) => Math.min(1, Math.max(0, v) ** 2.4));
}
function agxRueck(farbe, ev) {
  const z = [farbe.r, farbe.g, farbe.b], u = z.map((v) => Math.log(Math.max(v, 1e-4)));
  for (let n = 0; n < 200; n++) { const a = agx(u.map(Math.exp)); for (let i = 0; i < 3; i++) u[i] = Math.min(4, Math.max(-14, u[i] + Math.max(-0.5, Math.min(0.5, 0.7 * Math.log(Math.max(z[i], 1e-5) / Math.max(a[i], 1e-5)))))); }
  return new THREE.Color(Math.exp(u[0]) / 2 ** ev, Math.exp(u[1]) / 2 ** ev, Math.exp(u[2]) / 2 ** ev);
}

/** Kantenglättung über die Auflösung: etwas feiner rechnen als der Bildschirm zeigt (zusätzlich zu antialias: true). wert(w, h) -> für renderer.setPixelRatio;
 *  takt(ms) je Bild mit der Zeit seit dem letzten Bild aufrufen: kommt das Gerät nicht mit, rechnet es gröber und gibt true zurück (dann Größe neu setzen).
 *  Wird es dadurch nicht schneller (z. B. Stromsparmodus mit festen 30 Bildern), geht es auf die Schärfe davor zurück und bleibt dabei.
 *  erholen = true: läuft es nach einer Bremsung wieder flüssig, wird nach 8 s probehalber schärfer gerechnet (klappt es nicht, erst nach 16, 32 … s wieder). */
export function glaettung(klein = false, { erholen = false } = {}) {
  let stufe = 1, start = true, fest = false, zahl = 0, lang = 0, zeit = 0, davor = 0, vorstufe = 1, ruhe = 0, warten = 8000, probe = false;
  const neu = () => { zahl = lang = zeit = 0; };
  return {
    /** 1 = volle Schärfe, kleiner = gerade gebremst */
    get stufe() { return stufe; },
    wert(w, h) { const n = globalThis.devicePixelRatio || 1, z = klein ? Math.min(n, 2.5) : Math.min(2.8, Math.max(2, n * 1.41)); return Math.min(z, Math.sqrt((klein ? 2.6e6 : 7.5e6) / (w * h))) * stufe; },
    takt(ms) {
      if (ms > 250) return false; if (fest) { if (!erholen || (ruhe += ms) < warten) return false; fest = false; ruhe = 0; }
      zahl++; zeit += ms; if (ms > 19.5) lang++;
      if (start) { if (zahl >= 40 || zeit > 1500) { start = false; neu(); } return false; }      // Laden und Übersetzen zählen nicht
      if (zahl < 60 && zeit < 1200) return false;
      const mittel = zeit / zahl, langsam = lang > zahl / 2; neu();
      if (davor && mittel > davor * 0.9) { stufe = vorstufe; fest = true; davor = ruhe = 0; warten = Math.min(120000, warten * 2); return true; }
      davor = 0;
      if (!langsam) { probe = false; if (!erholen || stufe >= 1 || (ruhe += mittel * 60) < warten) return false; ruhe = 0; probe = true; stufe = Math.min(1, stufe * 1.3); return true; }
      ruhe = 0; if (stufe <= 0.5) return false; if (probe) { probe = false; warten = Math.min(120000, warten * 2); }
      davor = mittel; vorstufe = stufe; stufe = Math.max(0.5, stufe * Math.min(0.85, Math.max(0.6, Math.sqrt(15 / mittel)))); return true;
    },
  };
}

/**
 * @param {{basis?: string, klein?: boolean, renderer?: THREE.WebGLRenderer, boden?: boolean, sanft?: boolean}} opt
 *   klein = Handy-Satz (halbe Kantenlänge aller Texturen). renderer = Texturen schon beim Laden auf die Grafikkarte bringen (kein Ruckler beim ersten Bild).
 *   sanft = Einlesen und Hochladen auf mehrere Bilder verteilen, wenn währenddessen schon eine Animation läuft.
 */
export async function ladeHausEcht({ basis = './feldkante-echt/', klein = false, renderer = null, boden = true, sanft = false } = {}) {
  if (!basis.endsWith('/')) basis += '/';
  const namen = ['aussen-farbe', 'aussen-himmel', 'aussen-lampen', 'innen-farbe', 'innen-himmel', 'innen-lampen', ...(boden ? ['boden'] : [])];
  const aniso = renderer ? Math.min(klein ? 4 : 8, renderer.capabilities.getMaxAnisotropy()) : 4;
  const bildLaden = (n) => hole(`${basis}${n}${klein ? '-klein' : ''}.webp`).then((r) => r.blob()).then(inBild);
  const [{ kopf, teile }, ...bilder] = await Promise.all([leseHaus(basis + 'haus.bin', sanft), ...namen.map(bildLaden)]);
  const T = {};
  for (const [i, b] of bilder.entries()) {
    if (sanft) await bildpause();
    const t = new THREE.Texture(b); t.flipY = false; t.premultiplyAlpha = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
    t.anisotropy = namen[i].endsWith('farbe') ? aniso : Math.min(2, aniso); t.colorSpace = namen[i].endsWith('farbe') ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.needsUpdate = true; T[namen[i]] = t;
    if (renderer) { renderer.initTexture(t); b.close?.(); }
  }
  // Safari wirft den Grafikspeicher im Hintergrund gern weg: dann die Bilder (aus dem Browser-Cache) neu holen, sonst bliebe das Haus schwarz
  const wieder = () => namen.forEach((n) => bildLaden(n).then((b) => { if (T[n]) { T[n].dispose(); T[n].source = new THREE.Source(b); T[n].needsUpdate = true; } }).catch(() => {}));
  renderer?.domElement.addEventListener('webglcontextrestored', wieder);
  const ev = kopf.ev ?? 0, F = (h) => agxRueck(new THREE.Color(h), ev), S = kopf.seite, az = THREE.MathUtils.degToRad(S.warm_az);
  const U = {   // gemeinsame Regler aller Materialien
    uEv: { value: 2 ** ev }, uT: { value: 1 }, uTag: { value: 1 }, uSchnitt: { value: 1e9 }, uSchnittFarbe: { value: new THREE.Color('#2a3350') },
    uOben: { value: F(S.oben) }, uMitte: { value: F(S.mitte) }, uHorizont: { value: F(S.horizont) }, uWarm: { value: F(S.warm) }, uGrund: { value: F(S.boden) }, uWarmRicht: { value: new THREE.Vector2(Math.sin(az), -Math.cos(az)) },
    uSonne: { value: new THREE.Vector3(...(kopf.sonne || [-0.652, 0.225, 0.724])) }, uFern: { value: 0 }, uDurch: { value: 0.80 },
    uBodenfarbe: { value: new THREE.Color(S.boden) }, uSpiegel: { value: 1 }, uSchein: { value: 1 }, uBlatt: { value: 1 },      // uBlatt: Stärke von Schatten und Lichtschein auf dem Seitenboden (0–1)
  };
  const V = (n) => ({ value: new THREE.Vector2(...kopf.karten[n]) }), eigene = [];
  function material(art, schnitt) {
    const latten = art === 'latten', aussen = art === 'aussen' || latten, at = aussen ? 'aussen' : 'innen', glas = art.startsWith('glas'), mult = art === 'glas-dunkel';
    const m = new THREE.MeshBasicMaterial({ toneMapped: false, dithering: true, transparent: glas || art === 'voile', depthWrite: !(glas || art === 'voile'), side: schnitt || glas ? THREE.DoubleSide : THREE.FrontSide });
    // Glas in zwei Durchgängen (nur ~260 Dreiecke): erst das Bild dahinter je Farbkanal abdunkeln, dann die Spiegelung addieren. So kommt fast
    // dasselbe heraus wie beim Mischen in linearem Licht, und warme Zimmer bleiben warm, obwohl die Seite schon fertige Anzeigefarben schreibt.
    if (glas) Object.assign(m, { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: mult ? THREE.ZeroFactor : THREE.OneFactor, blendDst: mult ? THREE.SrcColorFactor : THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
    m.name = `haus-${art}${schnitt ? '-schnitt' : ''}`; m.defines = schnitt ? { NB_SCHNITT: '' } : {};
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U); if (!glas) Object.assign(sh.uniforms, { tF: { value: T[at + '-farbe'] }, tH: { value: T[at + '-himmel'] }, tL: { value: T[at + '-lampen'] }, kH: V(at + '_himmel'), kL: V(at + '_lampen') });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', (latten ? VERT_KOPF_LATTE : aussen ? 'uniform float uFern;\n' : '') + VERT_KOPF)
        .replace('#include <project_vertex>', VERT_ENDE + (latten ? '\nvLauf = lauf; if (uFern < 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);' : aussen ? '\nif (uFern > 0.5 && nb.y * 255.0 > 1.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);' : art === 'innen' ? '\nmvPosition.xyz *= 1.0 - 0.005 / min(mvPosition.z, -0.5); gl_Position = projectionMatrix * mvPosition;      // 5 mm tiefer: Kanten der Innenwände stechen sonst als Punkte durch die Außenwand' : ''));
      const koerper = glas ? /* glsl */`
        vec3 n = normalize(vN), d = normalize(vW - cameraPosition); float drin = step(0.0, dot(n, d) * dot(n.xz, vW.xz - vMitte.xz)); if (dot(n, d) > 0.0) n = -n;      // drin: Scheibe von der Zimmerseite gesehen (Blick quer durchs Eckzimmer)
        float x = vNb.x * 255.0 + 0.01, art = floor(x / 64.0), frei = clamp((x - art * 64.0) / 63.0, 0.0, 1.0), z = vNb.y, hellR = 0.0; if (art < 0.5) { hellR = step(0.5, z) * smoothstep(0.25, 0.9, uT); z = fract(z * 255.0 / 128.0); }                                         // 0 klar, 1 satiniert (frei = Licht im Raum, z = Einschaltpunkt), 2 Geländer
        vec3 q = vW * 0.62 + z * vec3(31.7, 0.0, 17.1);                                // Isolierglas: jede Scheibe biegt sich etwas anders
        vec3 w = vec3(sin(q.y * 2.1 + q.x) + sin(q.x * 2.7 + q.z * 1.9), sin(q.x * 2.3 + q.z * 2.0) + sin(q.y * 3.1), sin(q.z * 2.2 + q.y * 1.3) + sin(q.x * 1.7));
        n = normalize(n + (w - dot(w, n) * n) * (0.0035 + 0.0055 * z));
        float c = clamp(-dot(n, d), 0.0, 1.0), f = 0.043 + 0.957 * pow(1.0 - c, 5.0);
        vec3 r = nbHimmel(reflect(d, n), art > 0.5 && art < 1.5 ? 0.25 : 0.01);
        if (art < 0.5) r = mix(vec3(0.075, 0.055, 0.045) * uTag + vec3(0.05, 0.026, 0.01) * uT, r, smoothstep(0.1, 0.9, frei));      // im Balkon spiegeln sich Holz und Terrasse statt Himmel
        float klar = min(1.6 * f + 0.085, 1.0), gel = min((1.7 * f + 0.11) * 0.62, 0.4);
        float a = art > 1.5 ? gel : klar; a *= uSpiegel;
        vec3 farbe = r * a;
        if (art > 0.5 && art < 1.5) { farbe = r * klar * 0.6 + vec3(0.020, 0.022, 0.028) * uTag + vec3(0.72, 0.285, 0.075) * frei * smoothstep(z, z + 0.38, uT); a = 0.62; }      // satiniert: streut das Zimmerlicht (frei = Raum beleuchtet)
        float zi = drin * step(art, 0.5); farbe = mix(farbe, vec3(0.085, 0.045, 0.030) * hellR + vec3(0.012, 0.012, 0.016) * uTag, zi);                        // dort spiegelt sich das beleuchtete Zimmer, nicht der Himmel
        if (art > 1.5) farbe += vec3(0.036, 0.040, 0.036) * (0.55 + 2.2 * f) * uTag;      // kühler Schleier, sonst verschwindet das Geländer vor dem dunklen Boden
        nbHell = hellR * (1.0 - zi); nbMitte = art > 1.5 ? vec3(0.5) : mix(vec3(0.24, 0.24, 0.30), vec3(0.66, 0.47, 0.31), art < 0.5 ? hellR : 0.0); diffuseColor.rgb = farbe; nbA = art < 0.5 ? mix(0.9, 0.55, zi) : (1.0 - a) * 0.95;`     // klare Scheiben: Durchlass steckt großteils schon im Zimmerlicht (uDurch)
      : /* glsl */`
        vec3 farbe = texture2D(tF, vUvA, -0.5).rgb;
        float an = ${aussen ? 'uT' : 'smoothstep(vNb.x, vNb.x + 0.38, uT)'};
        vec3 dH = nbLicht(tH, vUvA, kH), dL = nbLicht(tL, vUvA, kL);
        // WebP speichert Farbe nur halb so fein wie Helligkeit: an winzigen Inseln läuft Farbe vom Nachbarn ein. Auf mögliche Lichtfarben begrenzen (Lampen nie kühl, Himmel nie grell).
        dL.g = min(dL.g, dL.r * 0.62); dL.b = min(dL.b, dL.g * 0.6); dH.b = min(dH.b, 1.9 * max(dH.r, dH.g)); dH.g = min(dH.g, 1.15 * max(dH.r, dH.b));
        vec3 licht = dH * uTag + dL * an;
        vec3 c0 = farbe * licht${aussen ? '' : ' * uDurch'};
        ${latten ? /* glsl */`float w = max(fwidth(vLauf) * 1.4, 1e-4), g = vNb.x, a0 = vLauf - 0.5 * w, a1 = vLauf + 0.5 * w;      // Fugen exakt über den Bildpunkt gemittelt
          float fuge = (floor(a1) * g + max(fract(a1) - (1.0 - g), 0.0) - floor(a0) * g - max(fract(a0) - (1.0 - g), 0.0)) / w; c0 *= 1.0 - 0.66 * clamp(fuge, 0.0, 1.0);` : ''}
        ${art === 'aussen' ? `if (vNb.x > 0.01) { vec3 n = normalize(vN), d = normalize(vW - cameraPosition); float c = clamp(-dot(n, d), 0.0, 1.0), pv = step(0.5, vNb.y * 255.0) * step(vNb.y * 255.0, 1.5), f = 0.04 + mix(vNb.x * vNb.x, 0.9, pv) * pow(1.0 - c, 5.0), verd = clamp(dot(licht, vec3(0.4)), 0.0, 1.0), auf = step(0.9, n.y) * step(0.35, vNb.x) * (1.0 - pv);
          c0 *= 1.0 - 0.45 * auf; c0 += (dL * an * 0.45 - farbe * dH * uTag * 0.22) * step(0.9, n.y) * (1.0 - pv) * (1.0 - auf) * pow(1.0 - c, 3.0);                     // waagerechtes Blech, flach gesehen: weniger matte Farbe, Himmel nur schwach
          c0 += nbHimmel(reflect(d, n), mix(0.2, 0.06, pv)) * f * mix(vNb.x, 0.55, pv) * uSpiegel * mix(verd, 1.0, pv) * (1.0 - 0.45 * auf);
          float so = clamp((dH.r - 0.75 * dH.b) * 2.2, 0.0, 1.0) * (1.0 - pv);                     // Schein der tiefen Sonne auf Metall und Rahmen, nur wo sie wirklich hinkommt
          c0 += vec3(1.0, 0.45, 0.06) * so * uTag * uSpiegel * vNb.x * 0.30 * pow(max(dot(reflect(d, n), uSonne), 0.0), 24.0); }` : ''}
        ${art === 'innen' ? `float oben = step(0.9, normalize(vN).y), ci = clamp(normalize(cameraPosition - vW).y, 0.0, 1.0); c0 += licht * uDurch * vec3(0.62, 0.56, 0.48) * oben * 0.55 * (0.03 + 0.97 * pow(1.0 - ci, 5.0));      // Parkett und Tische spiegeln flach gesehen die hellen Wände` : ''}
        diffuseColor.rgb = c0; ${art === 'voile' ? 'diffuseColor.a = 0.82;' : ''}`;
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\ncentroid varying vec2 vUvA; varying vec2 vNb; varying vec3 vN; varying vec3 vW; varying vec3 vMitte;\n${latten ? 'varying float vLauf;' : ''}\nuniform vec3 uSonne; uniform float uDurch; uniform float uT; uniform float uTag; uniform float uSpiegel; uniform float uSchnitt; uniform vec3 uSchnittFarbe;\n${glas ? 'float nbA, nbHell; vec3 nbMitte;' : 'uniform sampler2D tF; uniform sampler2D tH; uniform sampler2D tL; uniform vec2 kH; uniform vec2 kL;'}\n${GLSL_TON}\n${GLSL_UMG}`)
        .replace('#include <map_fragment>', `#ifdef NB_SCHNITT\nif (vW.y > uSchnitt) discard;\n#endif\n${koerper}`)
        .replace('#include <tonemapping_fragment>', `gl_FragColor.rgb = nbAgx(gl_FragColor.rgb);\n#ifdef NB_SCHNITT\n${glas ? '' : `if (!gl_FrontFacing) { if (${aussen ? 'vNb.x > 0.002 && vNb.x < 0.006' : 'vNb.y > 0.002'}) discard; gl_FragColor.rgb = uSchnittFarbe; }`}\n#endif`);
      if (glas) sh.fragmentShader = sh.fragmentShader.replace('#include <fog_fragment>', /* glsl */`float weg = 0.0;
        #ifdef USE_FOG
          #ifdef FOG_EXP2
            weg = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
          #else
            weg = smoothstep(fogNear, fogFar, vFogDepth);
          #endif
        #endif
// Mischung wie in linearem Licht: je Farbkanal eine Gerade durch zwei typische Helligkeiten des Bildes dahinter (warm beleuchtetes Zimmer oder dunkles Zimmer)
        vec3 s = pow(gl_FragColor.rgb, vec3(2.2)), h1 = mix(nbMitte, nbMitte * 1.25, nbHell), h0 = h1 * 0.45, e0 = pow(nbA * pow(h0, vec3(2.2)) + s, vec3(0.4545)), k = min((pow(nbA * pow(h1, vec3(2.2)) + s, vec3(0.4545)) - e0) / (h1 - h0), 1.0);
        ${mult ? 'gl_FragColor = vec4(mix(k, vec3(1.0), weg), 1.0);' : 'gl_FragColor = vec4(max(e0 - k * h0, 0.0) * (1.0 - weg), 1.0);'}`);
    };
    m.customProgramCacheKey = () => m.name; eigene.push(m); return m;
  }
  const gruppe = new THREE.Group(); gruppe.name = 'haus-echt'; const netze = [];
  for (const art of ['aussen', 'latten', 'innen', 'voile', 'glas']) {
    if (!teile[art]) continue; const n = new THREE.Mesh(teile[art], material(art, false)); n.name = art; n.renderOrder = { aussen: 0, latten: 0, innen: 1, voile: 3, glas: 4 }[art]; n.userData.normal = n.material; n.userData.art = art; gruppe.add(n); netze.push(n);
  }
  if (teile.glas) { const n = new THREE.Mesh(teile.glas, material('glas-dunkel', false)); n.name = 'glas-dunkel'; n.renderOrder = 3.5; n.userData.normal = n.material; n.userData.art = 'glas-dunkel'; gruppe.add(n); netze.push(n); }
  // Fern/Nah-Umschaltung der Latten: ab etwa 10 Bildpunkten je Latte stehen die echten da
  const ort = new THREE.Vector3(), masse = new THREE.Vector2();
  netze[0].onBeforeRender = (r, sz, kam) => { const h = r.getRenderTarget()?.height ?? r.getDrawingBufferSize(masse).y; ort.setFromMatrixPosition(kam.matrixWorld); const d = kam.isPerspectiveCamera ? Math.max(1, gruppe.worldToLocal(ort).length() - 12) : 2; U.uFern.value = kam.projectionMatrix.elements[5] * h * 0.5 / d * 0.085 < 10 ? 1 : 0; };
  let blatt = null;
  if (boden) {   // liegt auf dem Seitenboden: dunkelt ihn im Schatten ab und legt das warme Licht darauf; außen ohne Kante
    const [x0, z0, x1, z1, y] = kopf.boden, g = new THREE.PlaneGeometry(1, 1);
    g.setAttribute('position', new THREE.Float32BufferAttribute([x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z1], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.computeBoundingSphere();
    const m = new THREE.MeshBasicMaterial({ toneMapped: false, depthWrite: false, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, dithering: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U, { tB: { value: T.boden }, kL: V('boden_lampen') });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', 'centroid varying vec2 vUvA;\n#include <common>').replace('#include <project_vertex>', '#include <project_vertex>\nvUvA = uv;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\ncentroid varying vec2 vUvA; uniform sampler2D tB; uniform vec2 kL; uniform float uT; uniform float uSchein; uniform float uBlatt; uniform vec3 uBodenfarbe;`)
        .replace('#include <tonemapping_fragment>', '').replace('#include <colorspace_fragment>', '').replace('#include <fog_fragment>', /* glsl */`
          vec3 v = texture2D(tB, vec2(vUvA.x, clamp(vUvA.y, 0.002, 0.998) * 0.5)).rgb; vec3 l = pow(texture2D(tB, vec2(vUvA.x, 0.5 + clamp(vUvA.y, 0.002, 0.998) * 0.5)).rgb, vec3(kL.y)) * kL.x;
          float s = dot(v, vec3(0.3, 0.5, 0.2)); s = pow(s, 1.5);                     // Kontaktschatten etwas kräftiger, sonst geht er auf dunklem Navy unter
          vec3 a = uBodenfarbe * s, b; float h = dot(l, vec3(0.5, 0.4, 0.1)); h = h * h / (h + 0.03); h = 5.0 * h / (1.0 + 3.5 * h);      // Lichtschein eng ums Haus, hell gedeckelt
          b = a + vec3(1.0, 0.60, 0.26) * h * uT * uSchein * 0.10;   // warmes Gold statt Violett auf dem Navy
          float weg = 0.0;
          #ifdef USE_FOG
            #ifdef FOG_EXP2
              weg = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
            #else
              weg = smoothstep(fogNear, fogFar, vFogDepth);
            #endif
          #endif
          weg = 1.0 - (1.0 - weg) * uBlatt;
          vec3 sa = sRGBTransferOETF(vec4(a, 1.0)).rgb, sb = sRGBTransferOETF(vec4(min(b, 1.0), 1.0)).rgb, sg = sRGBTransferOETF(vec4(uBodenfarbe, 1.0)).rgb;
          float k = clamp(dot(sa, vec3(1.0)) / dot(sg, vec3(1.0)), 0.0, 1.0);
          gl_FragColor = vec4((sb - sa) * (1.0 - weg), mix(k, 1.0, weg));`);
    };
    m.customProgramCacheKey = () => 'haus-boden'; eigene.push(m); blatt = new THREE.Mesh(g, m); blatt.name = 'boden-licht'; blatt.renderOrder = 2; blatt.userData.art = 'boden'; gruppe.add(blatt);
  }
  const mitSchnitt = (n) => (n.userData.schnitt ||= material(n.userData.art, true));
  return {
    gruppe, regler: U, kopf,
    /** Glasscheiben je Wohnung: { WE01: [[x,y,z, x,y,z, x,y,z, x,y,z], …] } in denselben Koordinaten (für Markierungen freier Wohnungen). */
    fenster: kopf.fenster || {},
    /** 0 = alles aus, 1 = alle Lampen an; dazwischen gehen die Räume nacheinander an. */
    setzeLampen(t) { U.uT.value = Math.min(1, Math.max(0, t)); },
    /** Stärke des Himmelslichts (1 = wie gebacken). */
    setzeTageslicht(t) { U.uTag.value = t; },
    /** Alles oberhalb von y (Meter) ausblenden, null = ganzes Haus. Schnittflächen erscheinen einfarbig. */
    setzeSchnitt(y) {
      U.uSchnitt.value = y ?? 1e9;
      for (const n of netze) n.material = y != null ? mitSchnitt(n) : n.userData.normal;
      if (blatt) blatt.visible = y == null || y > 0.3;
    },
    /** Shader vorab übersetzen (auch die Schnitt-Fassung), damit weder das erste Bild noch der erste Schnitt ruckelt. Nach scene.add(gruppe) aufrufen. */
    async vorbereiten(r, scene, kamera) {
      await (r.compileAsync?.(scene, kamera) ?? r.compile(scene, kamera));
      for (const n of netze) n.material = mitSchnitt(n);
      const warten = r.compileAsync?.(scene, kamera) ?? r.compile(scene, kamera); for (const n of netze) n.material = n.userData.normal; await warten;
    },
    /** Farben der Spiegelung an einen anderen Seitenhimmel anpassen (Anzeigefarben), warmAz = Himmelsrichtung des Abendscheins in Grad. */
    setzeUmgebung({ oben, mitte, horizont, warm, boden: b, warmAz } = {}) {
      if (oben) U.uOben.value = F(oben); if (mitte) U.uMitte.value = F(mitte); if (horizont) U.uHorizont.value = F(horizont); if (warm) U.uWarm.value = F(warm);
      if (b) { U.uGrund.value = F(b); U.uBodenfarbe.value = new THREE.Color(b); } if (warmAz != null) { const a = THREE.MathUtils.degToRad(warmAz); U.uWarmRicht.value.set(Math.sin(a), -Math.cos(a)); }
    },
    entsorge() { renderer?.domElement.removeEventListener('webglcontextrestored', wieder); gruppe.removeFromParent(); for (const k in teile) teile[k].dispose(); blatt?.geometry.dispose(); eigene.forEach((m) => m.dispose()); for (const k in T) { T[k].dispose(); delete T[k]; } },
  };
}
