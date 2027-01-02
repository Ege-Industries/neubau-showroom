// Musterhafen: Küste, Straßen, Häuser, Laternen, Verkehr. Alles aus Zahlen erzeugt, nichts geladen.
import { THREE, U, V3, klemm, misch, sanft, TAU, wuerfel, GLSL_RAUSCH, GLSL_NEBEL, handy } from './kern.js';

/* ---------- Küstenlinie ---------- */
const KUESTE = [[-3300, -150], [-2500, -330], [-1800, -250], [-1250, -350], [-820, -300], [-520, -250], [-330, -215], [-205, -140], [-150, -40], [-122, 48], [-66, 104], [0, 122], [66, 104], [122, 48], [150, -36], [200, -130], [300, -185], [440, -170], [560, -80], [640, 60], [700, 250], [820, 400], [1020, 470], [1280, 560], [1650, 620], [2300, 820], [3300, 900]];
const GEGEN = [[-3300, 1900], [-2300, 1760], [-1500, 1520], [-950, 1210], [-380, 985], [200, 930], [780, 1060], [1350, 1390], [1950, 1720], [3300, 1900]];
function glatt(p, n = 10) { const o = []; for (let i = 0; i < p.length - 1; i++) { const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)]; for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t; o.push([0, 1].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3))); } } o.push(p[p.length - 1]); return o; }
export const kueste = glatt(KUESTE), gegen = glatt(GEGEN, 6);
const landPoly = [...kueste, [3300, -3300], [-3300, -3300]], gegenPoly = [...gegen, [3300, 3300], [-3300, 3300]];
function drin(poly, x, z) { let i = false; for (let a = 0, b = poly.length - 1; a < poly.length; b = a++) { const [xa, za] = poly[a], [xb, zb] = poly[b]; if ((za > z) !== (zb > z) && x < (xb - xa) * (z - za) / (zb - za) + xa) i = !i; } return i; }
function abstand(linie, x, z) { let m = 1e9; for (let i = 0; i < linie.length - 1; i++) { const [ax, az] = linie[i], [bx, bz] = linie[i + 1], dx = bx - ax, dz = bz - az, t = klemm(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1), e = (x - ax - dx * t) ** 2 + (z - az - dz * t) ** 2; if (e < m) m = e; } return Math.sqrt(m); }
/* grobes Raster mit Vorzeichen-Abstand zur Küste (für schnelle Abfragen) */
const RA = 50, RN = 128; let raster = new Float32Array(RN * RN);
/* Küstenraster und Straßenkarten liegen fertig gerechnet in karten/. Im Gerät gerechnet waren sie 90 % der Ladezeit. Fehlt eine Datei, wird wie früher gerechnet. */
const KARTEN = new URL('../karten/', import.meta.url), hole = n => fetch(new URL(n, KARTEN)).then(a => { if (!a.ok) throw new Error(n + ' ' + a.status); return a; });
const kartenbild = async n => { const b = new Image(); b.decoding = 'async'; b.src = new URL(n + '.webp', KARTEN).href; await b.decode(); return b; };
export const karten = Promise.all(['fern-klein', handy ? 'nah-klein' : 'nah'].map(kartenbild)).catch(() => null);   // lädt sofort mit
try { raster = new Float32Array(await (await hole('land.bin')).arrayBuffer()); } catch { for (let j = 0; j < RN; j++) for (let i = 0; i < RN; i++) { const x = (i - RN / 2) * RA, z = (j - RN / 2) * RA; const l = drin(landPoly, x, z), g = !l && drin(gegenPoly, x, z); raster[j * RN + i] = (l || g ? 1 : -1) * Math.min(abstand(kueste, x, z), abstand(gegen, x, z)); } }
export function land(x, z) { const u = klemm(x / RA + RN / 2, 0, RN - 1.01), v = klemm(z / RA + RN / 2, 0, RN - 1.01), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, q = j * RN + i; return misch(misch(raster[q], raster[q + 1], a), misch(raster[q + RN], raster[q + RN + 1], a), b); }

/* ---------- Straßen ---------- */
const versetzt = (l, d) => l.map((p, i) => { const a = l[Math.max(0, i - 1)], b = l[Math.min(l.length - 1, i + 1)], x = b[0] - a[0], z = b[1] - a[1], n = Math.hypot(x, z); return [p[0] + z / n * d, p[1] - x / n * d]; });
const uferstrasse = versetzt(kueste, 30), uferweg = versetzt(kueste, 9), gegenstrasse = versetzt(gegen, -40);
const allee = []; for (let i = 0; i <= 60; i++) { const t = i / 60; allee.push([Math.sin(t * 3.2) * 60 * t + 8 * t, -78 - t * 3000]); }
const quer1 = glatt([[-2600, -900], [-1500, -760], [-700, -560], [0, -470], [600, -520], [1400, -300], [2600, -40]], 12), quer2 = glatt([[-2600, -1700], [-1200, -1350], [0, -1180], [1200, -1200], [2600, -900]], 12);
export const HAUPT = [{ p: uferstrasse, b: 17, k: 1.25 }, { p: allee, b: 26, k: 1.5 }, { p: quer1, b: 24, k: 1.35 }, { p: quer2, b: 22, k: 1.1 }, { p: gegenstrasse, b: 16, k: .9 }];
const VIERTEL = [{ w: .30, seite: -1, px: 82, pz: 60 }, { w: -.20, seite: 1, px: 76, pz: 64 }];   // links und rechts der Allee verschieden gedreht
const alleeX = z => { const t = klemm((-78 - z) / 3000, 0, 1); return Math.sin(t * 3.2) * 60 * t + 8 * t; };
const WEIT = handy ? 1900 : 2900;

/* ---------- Karten: Straßen / Pflaster / Grün / Schein ---------- */
const alsTextur = (d, N) => { const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = handy ? 4 : 12; t.needsUpdate = true; return t; };
/* fertiges Bild: vier graue Felder (Straße, Pflaster / Grün, Schein) werden zu einer Textur mit vier Kanälen */
function karteAus(b) {
  const N = b.naturalWidth / 2, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true }), o = new Uint8Array(N * N * 4);
  for (let k = 0; k < 4; k++) { g.drawImage(b, k % 2 * N, (k >> 1) * N, N, N, 0, 0, N, N); const d = g.getImageData(0, 0, N, N).data; for (let i = 0, j = k; i < d.length; i += 4, j += 4) o[j] = d[i]; } c.width = c.height = 1; return alsTextur(o, N);
}
function karte(N, M, laternen) {
  const s = N / M, mk = () => { const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#000'; g.fillRect(0, 0, N, N); g.setTransform(s, 0, 0, s, N / 2, N / 2); return g; };
  const g = mk(), l = mk(); const pfad = (c, p, zu) => { c.beginPath(); p.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); if (zu) c.closePath(); };
  g.save(); pfad(g, landPoly, true); g.fillStyle = 'rgb(0,90,0)'; g.fill(); g.clip(); g.lineJoin = g.lineCap = 'round'; g.globalCompositeOperation = 'source-over';
  for (const v of VIERTEL) { g.save(); g.beginPath(); for (let z = -60; z > -3300; z -= 60) g.lineTo(alleeX(z), z); g.lineTo(v.seite * 3400, -3300); g.lineTo(v.seite * 3400, 1600); g.lineTo(0, 1600); g.closePath(); g.clip(); g.rotate(v.w);
    for (const [farbe, mehr] of [['rgb(0,150,0)', 7], ['rgb(215,40,0)', 0]]) { g.strokeStyle = farbe;
      for (let i = -50; i <= 50; i++) { g.lineWidth = (i % 4 ? 7 : 13) + mehr; g.beginPath(); g.moveTo(i * v.px, -4200); g.lineTo(i * v.px, 2400); g.stroke(); g.lineWidth = (i % 5 ? 7 : 12) + mehr; g.beginPath(); g.moveTo(-4200, i * v.pz); g.lineTo(4200, i * v.pz); g.stroke(); } }
    g.restore(); }
  /* Landspitze mit Park und Vorplatz */
  g.fillStyle = 'rgb(0,40,210)'; g.beginPath(); g.arc(0, 0, 152, 0, TAU); g.fill();
  for (const h of HAUPT.slice(0, 4)) { g.strokeStyle = 'rgb(0,165,0)'; g.lineWidth = h.b + 9; pfad(g, h.p); g.stroke(); g.strokeStyle = 'rgb(235,40,0)'; g.lineWidth = h.b; pfad(g, h.p); g.stroke(); }
  g.strokeStyle = 'rgb(0,215,0)'; g.lineWidth = 15; pfad(g, uferweg); g.stroke();
  g.strokeStyle = 'rgb(0,190,0)'; g.lineWidth = 5; for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + .2; g.beginPath(); g.moveTo(Math.sin(a) * 40, Math.cos(a) * 40); g.quadraticCurveTo(Math.sin(a + .35) * 80, Math.cos(a + .35) * 80, Math.sin(a + .1) * 128, Math.cos(a + .1) * 128); g.stroke(); }
  g.fillStyle = 'rgb(0,240,0)'; g.beginPath(); g.arc(0, 0, 47, 0, TAU); g.fill(); g.restore();
  g.save(); pfad(g, gegenPoly, true); g.fillStyle = 'rgb(0,60,60)'; g.fill(); g.clip(); g.strokeStyle = 'rgb(235,40,0)'; g.lineWidth = 16; pfad(g, gegenstrasse); g.stroke(); g.restore();
  /* Lichtkreise der Laternen */
  const q = document.createElement('canvas'); q.width = q.height = 64; const qg = q.getContext('2d'), v = qg.createRadialGradient(32, 32, 0, 32, 32, 32); v.addColorStop(0, 'rgba(255,255,255,1)'); v.addColorStop(.18, 'rgba(255,255,255,.62)'); v.addColorStop(.45, 'rgba(255,255,255,.2)'); v.addColorStop(1, 'rgba(255,255,255,0)'); qg.fillStyle = v; qg.fillRect(0, 0, 64, 64);
  l.globalCompositeOperation = 'lighter'; l.lineJoin = l.lineCap = 'round'; l.strokeStyle = '#fff';
  for (const h of HAUPT) for (const [b, a] of [[h.b * 2.3, .05], [h.b * 1.35, .11], [h.b * .8, .20]]) { l.globalAlpha = a * h.k; l.lineWidth = b; pfad(l, h.p); l.stroke(); }
  for (const v of VIERTEL) { l.save(); pfad(l, landPoly, true); l.clip(); l.beginPath(); for (let z = -60; z > -3300; z -= 60) l.lineTo(alleeX(z), z); l.lineTo(v.seite * 3400, -3300); l.lineTo(v.seite * 3400, 1600); l.lineTo(0, 1600); l.closePath(); l.clip(); l.rotate(v.w); for (let i = -50; i <= 50; i++) { l.globalAlpha = i % 4 ? .10 : .30; l.lineWidth = i % 4 ? 9 : 15; l.beginPath(); l.moveTo(i * v.px, -4200); l.lineTo(i * v.px, 2400); l.stroke(); l.globalAlpha = i % 5 ? .09 : .28; l.beginPath(); l.moveTo(-4200, i * v.pz); l.lineTo(4200, i * v.pz); l.stroke(); } l.restore(); }
  l.globalCompositeOperation = 'source-over'; l.globalAlpha = 1; l.fillStyle = '#000'; l.beginPath(); l.arc(0, 0, 151, 0, TAU); l.save(); l.clip(); l.fill(); l.globalCompositeOperation = 'lighter'; l.strokeStyle = '#fff'; for (const [b, a] of [[34, .05], [21, .11], [12, .22]]) { l.globalAlpha = a * 1.2; l.lineWidth = b; pfad(l, uferstrasse); l.stroke(); } l.restore(); l.globalCompositeOperation = 'lighter';
  for (const a of laternen) { if (Math.abs(a.x) > M / 2 + 30 || Math.abs(a.z) > M / 2 + 30) continue; const r = a.r || 24; l.globalAlpha = Math.min(1, a.k * .46); l.drawImage(q, a.x - r, a.z - r, r * 2, r * 2); }
  const A = g.getImageData(0, 0, N, N).data, B = l.getImageData(0, 0, N, N).data; for (let i = 0; i < A.length; i += 4) A[i + 3] = B[i];
  return alsTextur(new Uint8Array(A.buffer), N);
}

/* ---------- Hausformen (Einheitswürfel) ---------- */
function form(bau) {
  const P = [], N = [], T = [], A = [];   // Ort, Normale, Richtung entlang der Wand, Teil
  const v = (x, y, z, n, t, a) => { P.push(x, y, z); N.push(...n); T.push(...t); A.push(a); };
  const quad = (a, b, c, d, n, t, teil) => { v(...a, n, t, teil); v(...b, n, t, teil); v(...c, n, t, teil); v(...a, n, t, teil); v(...c, n, t, teil); v(...d, n, t, teil); };
  const o = {
    prisma(ecken, y0, y1, teil = 0, deckel = 1) { const m = ecken.length; let f = 0; for (let i = 0; i < m; i++) { const a = ecken[i], b = ecken[(i + 1) % m]; f += a[0] * b[1] - b[0] * a[1]; } if (f < 0) ecken = [...ecken].reverse();   // immer nach außen zeigen
      for (let i = 0; i < m; i++) { const [ax, az] = ecken[i], [bx, bz] = ecken[(i + 1) % m], dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz), n = [dz / l, 0, -dx / l], t = [dx / l, dz / l]; quad([ax, y0, az], [ax, y1, az], [bx, y1, bz], [bx, y0, bz], n, t, teil); }
      if (deckel !== null) for (let i = 1; i < m - 1; i++) { v(ecken[0][0], y1, ecken[0][1], [0, 1, 0], [1, 0], deckel); v(ecken[i + 1][0], y1, ecken[i + 1][1], [0, 1, 0], [1, 0], deckel); v(ecken[i][0], y1, ecken[i][1], [0, 1, 0], [1, 0], deckel); } },
    kasten(x0, z0, x1, z1, y0, y1, teil, deckel) { o.prisma([[x0, z0], [x0, z1], [x1, z1], [x1, z0]].reverse(), y0, y1, teil, deckel); },
  };
  bau(o); const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aTan', new THREE.Float32BufferAttribute(T, 2)); g.setAttribute('aTeil', new THREE.Float32BufferAttribute(A, 1)); return g;
}
const vieleck = (n, r, rx = 1, rz = 1, d = 0) => Array.from({ length: n }, (_, i) => { const a = -(i + .5) / n * TAU + d; return [Math.cos(a) * r * rx, Math.sin(a) * r * rz]; }).reverse();
const fase = (h, f) => [[-h, -h + f], [-h, h - f], [-h + f, h], [h - f, h], [h, h - f], [h, -h + f], [h - f, -h], [-h + f, -h]].reverse();
const rim = (o, e, y, b = .004) => { o.prisma(e.map(([x, z]) => [x * 1.012, z * 1.012]), y - b, y, 3, null); };
const FORMEN = [
  o => { o.kasten(-.5, -.5, .5, .5, 0, 1, 0, 1); o.kasten(-.3, -.22, .18, .25, 1, 1.035, 4, 4); o.kasten(.24, -.3, .38, -.1, 1, 1.02, 4, 4); rim(o, [[.5, -.5], [.5, .5], [-.5, .5], [-.5, -.5]].reverse(), 1); },
  o => { o.kasten(-.5, -.5, .5, .5, 0, .70, 0, 1); o.kasten(-.38, -.42, .42, .34, .70, .90, 0, 1); o.kasten(-.22, -.28, .28, .20, .90, 1, 2, 1); o.kasten(-.012, -.05, .016, -.022, 1, 1.13, 4, 4); rim(o, [[.42, -.42], [.42, .34], [-.38, .34], [-.38, -.42]].reverse(), .90); },
  o => { o.prisma(fase(.5, .14), 0, .95, 0, 1); o.prisma(fase(.42, .12), .95, 1, 2, 1); o.kasten(-.2, -.15, .15, .2, 1, 1.03, 4, 4); rim(o, fase(.5, .14), .95); },
  o => { o.prisma(vieleck(18, .5), 0, .97, 0, 1); o.prisma(vieleck(18, .43), .97, 1, 2, 1); rim(o, vieleck(18, .5), .97); },
  o => { const a = .5, b = .33; o.prisma([[-b, -a], [-b, -b], [-a, -b], [-a, b], [-b, b], [-b, a], [b, a], [b, b], [a, b], [a, -b], [b, -b], [b, -a]].reverse(), 0, .93, 0, null); o.kasten(-a, -b, a, b, .929, .93, 1, 1); o.kasten(-b, -a, b, a, .9285, .9295, 1, 1); o.kasten(-b, -b, b, b, .93, 1, 2, 1); rim(o, [[b, -b], [b, b], [-b, b], [-b, -b]].reverse(), 1); },
  o => { o.kasten(-.5, -.5, .5, -.16, 0, 1, 0, 1); o.kasten(-.5, -.16, -.2, .5, 0, .82, 0, 1); o.kasten(.22, -.16, .5, .5, 0, .9, 0, 1); o.kasten(-.2, -.16, .22, .5, 0, .18, 0, 1); o.kasten(-.1, -.4, .2, -.25, 1, 1.09, 4, 4); },
];
/* ---------- Hausmaterial ---------- */
export function hausMat() {
  return new THREE.ShaderMaterial({
    uniforms: U, vertexShader: /* glsl */`
      attribute vec2 aTan; attribute float aTeil; attribute vec4 iOrt, iMass, iArt;
      varying vec3 vW, vN; varying vec2 vF; varying vec2 vO; flat varying vec4 vMass, vArt; flat varying float vTeil;
      void main(){ float c=cos(iOrt.w), s=sin(iOrt.w); vec3 p=position*iMass.xyz; vec3 w=vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c)+iOrt.xyz; vec3 n=normalize(normal/iMass.xyz);
        vN=vec3(n.x*c+n.z*s,n.y,-n.x*s+n.z*c); vW=w; vF=vec2(dot(p.xz,aTan)+200.*iMass.w,p.y); vO=p.xz; vMass=iMass; vArt=iArt; vTeil=aTeil; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
    fragmentShader: /* glsl */`
      varying vec3 vW, vN; varying vec2 vF; varying vec2 vO; flat varying vec4 vMass, vArt; flat varying float vTeil;
      ${GLSL_RAUSCH} ${GLSL_NEBEL}
      float puls(float x, float a, float b, float w){ float d=b-a, x0=x-w*.5, x1=x+w*.5; return (floor(x1)*d+clamp(fract(x1)-a,0.,d)-floor(x0)*d-clamp(fract(x0)-a,0.,d))/w; }
      vec3 farbton(float h, float warm){ return h<warm?mix(vec3(1.,.50,.19),vec3(1.,.69,.38),fract(h*17.3)):h<warm+(1.-warm)*.75?vec3(1.,.86,.68):vec3(.72,.86,1.); }
      vec3 lampen(vec2 id, float l, float samen, float anteil, float warm){ float k=exp2(l); vec2 c=floor(id/k); vec3 r=h23(c+samen*vec2(371.3,217.7)+l*13.1); float reihe=h2(vec2(floor(id.y/k)+l*7.,samen*91.7)); float p=reihe<.045?.75:anteil*(.15+1.7*pow(h2(vec2(samen*33.,floor(id.y/(k*3.)))),2.)); 
        return step(r.x,p)*farbton(reihe<.07?.75+.2*reihe:r.y,warm)*(.16+1.5*pow(r.z,4.)+.9*step(.95,r.z)); }
      void main(){ vec3 V=cameraPosition-vW; float D=length(V); V/=D; vec3 n=normalize(vN); float samen=vMass.w, hell=vArt.y, warm=vArt.z, art=vArt.x; vec3 c=vec3(0), G=vec3(0);
        vec4 N=nebel(vW); if(N.a<.012){ gl_FragColor=vec4(N.rgb+.0,1.); return; }
        vec3 r0=h23(vec2(samen*97.,samen*31.)); float glut=vArt.w*(1.25*exp(-vW.y/16.)+.42*exp(-vW.y/46.));
        vec3 himmel=mix(saum(n),vec3(.052,.072,.104),.5)*(.45+.55*max(n.y,0.)+.25*abs(n.z)); vec3 licht=himmel*.9+vec3(1.,.45,.15)*glut*1.2*(1.-.8*max(n.y,0.));
        if(vTeil<.5||(vTeil>1.5&&vTeil<2.5)){ float stock=mix(3.2,4.1,step(.5,art)), achse=mix(mix(1.25,2.2,r0.x),mix(1.0,1.6,r0.x),step(.5,art)); vec2 z=vec2(vF.x/achse,vF.y/stock), w=max(fwidth(z),1e-4); 
          vec2 a=art<.5?vec2(.27+.08*r0.y,.32):art<1.5?vec2(.10,.30):art<2.5?vec2(.035,.07):vec2(.30,.05), b=art<.5?vec2(.75,.78):art<1.5?vec2(.90,.80):art<2.5?vec2(.965,.96):vec2(.74,.97);
          float m=puls(z.x,a.x,b.x,w.x)*puls(z.y,a.y,b.y,w.y); vec3 stein=mix(vec3(.10,.11,.125),vec3(.30,.28,.255),r0.z*r0.z)*(art>1.5?.45:1.); stein*=.8+.4*texture2D(tRausch,vF*.011+samen).b;
          float lod=max(0.,log2(max(w.x,w.y)*1.5)), l0=floor(lod); vec2 id=floor(z); vec3 L=mix(lampen(id,l0,samen,hell,warm),lampen(id,l0+1.,samen,hell,warm),lod-l0);
          float tiefe=.62+.38*smoothstep(a.y,b.y,fract(z.y)); L*=mix(tiefe,.8,clamp(w.y*2.,0.,1.));
          float laden=step(vF.y,5.)*step(vW.y,8.); if(laden>.5){ vec2 q=vec2(vF.x/6.5,vF.y/5.); vec3 h=h23(floor(vec2(q.x,samen*77.))); m=puls(q.x,.06,.94,max(fwidth(q.x),1e-4))*puls(q.y,.1,.8,max(fwidth(q.y),1e-4)); L=step(h.x,.42)*mix(vec3(1.,.55,.24),vec3(1.,.72,.46),h.y)*(.08+.42*h.z*h.z)*(.5+.6*smoothstep(.1,.8,fract(q.y))); }
          float f=.05+.95*pow(1.-max(dot(n,V),0.),5.); vec3 R=reflect(-V,n); vec3 glas=saum(R)*(.55+.45*clamp(R.y*3.+.6,0.,1.))*(f*1.1+.10*step(1.5,art))+vec3(.006,.008,.012);
          float fern=smoothstep(.2,2.5,lod); float leb=smoothstep(.78,.97,warm); L*=(1.+.9*fern)*mix(vec3(.82,.86,.95),vec3(1.75,1.50,1.20),leb); c=mix(stein*licht,glas,clamp(m,0.,1.)); if(vTeil<=1.5) G=L*1.75*clamp(m,0.,1.); if(vTeil>1.5) c=mix(stein*licht,mix(vec3(1.,.72,.42),vec3(.9,.95,1.),step(.6,r0.x))*.8*step(.84,r0.y),.55*puls(vF.x/1.2,.15,.85,max(fwidth(vF.x/1.2),1e-4)));
        } else if(vTeil<1.5||vTeil>3.5){ c=vec3(.075,.08,.088)*(.7+.6*texture2D(tRausch,vO*.05+samen).g)*licht*1.3; if(vTeil<1.5){ vec3 k=h23(floor(vO/5.)+samen*51.); c+=step(.988,k.x)*vec3(1.,.8,.55)*1.2*smoothstep(1.1,.2,length(fract(vO/5.)-.5)*2.); } }
        else { float an=step(.86,r0.y); c=an*mix(vec3(1.,.66,.32),vec3(.92,.95,1.),step(.72,r0.x))*3.; if(an<.5) c=vec3(.05,.055,.06)*licht; }
        gl_FragColor=vec4(c*N.a+G*pow(N.a,.62)+N.rgb,1.); }`
  });
}
/* ---------- Punktlichter (Laternen, Autos, Flugwarnlichter) ---------- */
export function punktMat() {
  return new THREE.ShaderMaterial({ uniforms: Object.assign({ uHoehe: { value: 800 }, uBlink: { value: 0 } }, U), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`attribute vec3 aFarbe; attribute float aGroesse; varying vec3 vC; varying float vS; uniform float uHoehe, uBlink; ${GLSL_NEBEL}
      void main(){ vec4 m=viewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; float d=max(-m.z,.1); float s=aGroesse*projectionMatrix[1][1]*uHoehe*.5/d; float g=max(s,.85); vec4 N=nebel(position); vC=aFarbe*N.a*min(1.,(s*s)/(g*g)*2.4+.22); if(uBlink>.5) vC*=.25+.75*pow(.5+.5*sin(uZeit*1.7+position.x),6.); gl_PointSize=min(g*2.2,46.); vS=g; }`,
    fragmentShader: /* glsl */`varying vec3 vC; varying float vS; void main(){ vec2 p=gl_PointCoord*2.-1.; float r=dot(p,p); if(r>1.) discard; float a=exp(-r*9.)+.10*(1.-r)*(1.-r); gl_FragColor=vec4(vC*a*2.2,1.); }` });
}
export function punkte(liste, mat) {
  const n = liste.length, p = new Float32Array(n * 3), f = new Float32Array(n * 3), s = new Float32Array(n); liste.forEach((l, i) => { p.set([l.x, l.y, l.z], i * 3); f.set(l.f, i * 3); s[i] = l.s; });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aFarbe', new THREE.BufferAttribute(f, 3)); g.setAttribute('aGroesse', new THREE.BufferAttribute(s, 1)); const o = new THREE.Points(g, mat); o.frustumCulled = false; return o;
}

/* ---------- Stadt bauen ---------- */
export function baueStadt(fertig) {
  const r = wuerfel(20270102), gruppe = new THREE.Group(), toepfe = FORMEN.map(() => []), laternen = [], lampen = [], warn = [];
  const ORANGE = [1, .32, .06], WARM = [1, .66, .34], WEISS = [.92, .95, 1];
  const laterne = (x, z, k, f = ORANGE, h = 9, r2 = 24) => { const d = Math.hypot(x, z); if (d > WEIT + 200) return; laternen.push({ x, z, k, r: r2 }); lampen.push({ x, y: h, z, f: f.map(v => v * k * 1.25), s: .26 }); };
  /* Hauptstraßen */
  for (const h of HAUPT) { let rest = 0, seite = 1; for (let i = 0; i < h.p.length - 1; i++) { const [ax, az] = h.p[i], [bx, bz] = h.p[i + 1], l = Math.hypot(bx - ax, bz - az); let t = rest; const ab = Math.hypot(ax, az) > 1500 ? 40 : 19; for (; t < l; t += ab) { const u = t / l, n = h.b * .5 + 1; seite = -seite; laterne(misch(ax, bx, u) + (bz - az) / l * n * seite, misch(az, bz, u) - (bx - ax) / l * n * seite, h.k * r.von(.8, 1.15), ORANGE, 9, 26); } rest = t - l; } }
  { let rest = 0; for (let i = 0; i < uferweg.length - 1; i++) { const [ax, az] = uferweg[i], [bx, bz] = uferweg[i + 1], l = Math.hypot(bx - ax, bz - az); let t = rest; for (; t < l; t += 17) laterne(misch(ax, bx, t / l), misch(az, bz, t / l), .7, WARM, 4.5, 13); rest = t - l; } }
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + .2, q = [[40, 0], [80, .35], [128, .1]].map(([d, w]) => [Math.sin(a + w) * d, Math.cos(a + w) * d]); for (let k = 1; k < 7; k++) { const t = k / 7, u = 1 - t, x = u * u * q[0][0] + 2 * u * t * q[1][0] + t * t * q[2][0], z = u * u * q[0][1] + 2 * u * t * q[1][1] + t * t * q[2][1]; laterne(x + 2.6, z, .62, WARM, 3.2, 12); } }
  const nahAnHaupt = (x, z, rad) => { for (const h of HAUPT) { const m = h.b / 2 + rad; for (let i = 0; i < h.p.length - 1; i++) { const a = h.p[i]; if (Math.abs(a[0] - x) > 140 + rad || Math.abs(a[1] - z) > 140 + rad) continue; const b = h.p[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], t = klemm(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1); if (Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) < m) return true; } } return false; };
  const ziel = (x, z) => { const k = (a, b, s, h) => h * Math.exp(-((x - a) ** 2 + (z - b) ** 2) / (2 * s * s)); const d = Math.hypot(x, z); return Math.min(26 + k(330, -420, 200, 84) + k(-420, -560, 210, 78) + k(-60, -900, 260, 96) + k(620, -900, 240, 104) + k(-900, -1050, 260, 104) + k(160, -1500, 330, 128) + k(-500, -1900, 330, 124) + k(1150, -1450, 330, 116) + k(1250, 180, 300, 74) + k(-1650, -900, 420, 92) + k(500, -2350, 520, 138) + k(-1300, -2200, 500, 128), d < 255 ? 24 : d < 320 ? 52 : 999); };
  /* belebte Viertel: weiche Flecken, in denen viel und warmes Licht brennt, dazwischen dunklere Blöcke */
  const vr = wuerfel(905), orte = Array.from({ length: 30 }, () => { const a = vr() * TAU, d = 260 + 2300 * Math.pow(vr(), .8); return [Math.sin(a) * d, -Math.abs(Math.cos(a)) * d * .95 - 60, vr.von(70, 190), vr.von(.7, 1)]; }); orte.push([-120, 1130, 90, .9], [260, 1100, 80, 1], [-560, 1280, 110, .8], [700, 1270, 110, .8], [360, -270, 60, .7], [-330, -330, 80, .8]);
  const belebt = (x, z) => { let m = 0; for (const [a, b, s, k] of orte) m = Math.max(m, k * Math.exp(-((x - a) ** 2 + (z - b) ** 2) / (2 * s * s))); return m; };
  const haus = (x, z, b, t, h, w, dunkel, fo) => {
    const d = Math.hypot(x, z), hoch = h > 62; let f = hoch ? r.aus([0, 1, 1, 2, 2, 3, 4, 4]) : h > 30 ? r.aus([0, 0, 1, 2, 4, 5]) : r.aus([0, 0, 5, 5]); if (fo !== undefined) f = fo; if (f === 3) b = t = Math.min(b, t); if (f === 2 || f === 4) { b = Math.min(b, t * 1.5); t = Math.min(t, b * 1.5); }
    const art = hoch ? r.aus([1, 1, 2, 2, 3]) : r.aus([0, 0, 0, 1, 3]); let g = 0; for (const [a, e] of [[0, 0], [b * .6, 0], [-b * .6, 0], [0, t * .6], [0, -t * .6]]) g += landGlut(x + a, z + e) / 5;
    const v = belebt(x, z); toepfe[f].push([x, 0, z, w, b, h, t, r(), art + .1, (dunkel || r.von(.05, .26)) * misch(.62, 2.1, v), misch(r.von(.35, .85), .97, Math.min(1, v * 1.3)), g * (1 + .7 * v)]); hoehenMerken(x, z, Math.max(b, t) * .6, h);
    if (h > 88) { const y = h * (f === 1 ? 1.13 : 1.035) + 1; warn.push({ x, y, z, f: [2.6, .12, .06], s: .8 }); }
  };
  const nebenLichter = [];
  for (const v of VIERTEL) { const c = Math.cos(v.w), s = Math.sin(v.w), welt = (u, t) => [u * c - t * s, u * s + t * c];
    const gilt = (x, z) => (x - alleeX(z)) * v.seite > 20 && Math.hypot(x, z) < WEIT;
    for (let i = -50; i <= 50; i++) for (let j = -52; j <= 52; j++) {
      const [lx, lz] = welt(i * v.px, j * v.pz); if (gilt(lx, lz) && land(lx, lz) > 34 && Math.hypot(lx, lz) > 165) { const n = Math.hypot(lx, lz) > 1300 ? 1 : 3; for (let k = 0; k < n; k++) { const [x, z] = welt((i + (k / 3)) * v.px, j * v.pz + 6), [x2, z2] = welt(i * v.px + 6, (j + k / 3 + .17) * v.pz); nebenLichter.push([x, z], [x2, z2]); } }
    } }
  for (const [x, z] of nebenLichter) if (land(x, z) > 26) laterne(x, z, r.von(.35, .8), r() < .75 ? ORANGE : r() < .5 ? WARM : WEISS, 8, 20);
  const GN = 256, glutR = new Float32Array(GN * GN); for (const l of laternen) { const i = Math.floor((l.x / 6000 + .5) * GN), j = Math.floor((l.z / 6000 + .5) * GN); if (i >= 0 && j >= 0 && i < GN && j < GN) glutR[j * GN + i] += l.k; }
  const landGlut = (x, z) => { const i = klemm(Math.floor((x / 6000 + .5) * GN), 1, GN - 2), j = klemm(Math.floor((z / 6000 + .5) * GN), 1, GN - 2); return Math.min(1.3, (glutR[j * GN + i] * 2 + glutR[j * GN + i + 1] + glutR[j * GN + i - 1] + glutR[j * GN + GN + i] + glutR[j * GN - GN + i]) * .16); };
  const HN = 200, HM = 20, hoehen = new Float32Array(HN * HN); const hoehenMerken = (x, z, rad, h) => { const i0 = Math.floor((x - rad) / HM + HN / 2), i1 = Math.floor((x + rad) / HM + HN / 2), j0 = Math.floor((z - rad) / HM + HN / 2), j1 = Math.floor((z + rad) / HM + HN / 2); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if (i >= 0 && j >= 0 && i < HN && j < HN) hoehen[j * HN + i] = Math.max(hoehen[j * HN + i], h); };
  for (const v of VIERTEL) { const c = Math.cos(v.w), s = Math.sin(v.w), welt = (u, t) => [u * c - t * s, u * s + t * c];
    for (let i = -50; i <= 50; i++) for (let j = -52; j <= 52; j++) {
      const mu = (i + .5) * v.px, mt = (j + .5) * v.pz, [mx, mz] = welt(mu, mt), d = Math.hypot(mx, mz); if ((mx - alleeX(mz)) * v.seite < 8 || d > WEIT || d < 158 || land(mx, mz) < 20) continue;
      const frei = 5, B = v.px - 2 * frei - 4, T = v.pz - 2 * frei - 4, z = ziel(mx, mz), gross = z > 55; if (r() < .05) continue;   // kleine Plätze
      const teil = gross ? r.aus([[2, 1], [1, 1], [2, 1], [2, 2], [3, 1]]) : d > 1500 ? r.aus([[2, 1], [2, 2], [1, 1]]) : r.aus([[3, 1], [2, 2], [2, 1], [3, 2], [4, 2]]);
      for (let a = 0; a < teil[0]; a++) for (let b = 0; b < teil[1]; b++) {
        const br = B / teil[0], ti = T / teil[1], u = mu - B / 2 + (a + .5) * br, t = mt - T / 2 + (b + .5) * ti, [x, zz] = welt(u, t); const fb = Math.min(br * r.von(.72, .93), gross ? 42 : 60), ft = Math.min(ti * r.von(.72, .93), gross ? 40 : 60);
        if (land(x, zz) < Math.max(fb, ft) * .6 + 16 || nahAnHaupt(x, zz, Math.max(fb, ft) * .56) || Math.hypot(x, zz) < 165) continue;
        let h = z * Math.exp(r.von(-.55, .44)); if (gross && r() < .30) h *= .5; h = Math.max(9, Math.min(h, 205)); haus(x, zz, fb, ft, h, -v.w + (r() < .5 ? 0 : Math.PI));
      }
    } }
  /* dunkle, hohe Silhouetten nah an den Bildrändern */
  for (const [x, z, b, t, h, w, fo] of [[-262, -236, 28, 27, 112, .3, 1], [-318, -272, 27, 30, 150, .34, 2], [-378, -262, 33, 26, 100, .3, 0], [266, -222, 27, 30, 120, -.2, 1], [322, -250, 30, 27, 166, -.24, 1], [372, -222, 27, 27, 108, -.2, 2], [430, -236, 32, 28, 142, -.2, 4]]) { const f = haus(x, z, b, t, h, -w, .06, fo); }
  /* Neustadt am anderen Ufer: eigene Silhouette für den Blick aus der Wohnung */
  const ziel2 = (x, z) => { const k = (a, b, s, h) => h * Math.exp(-((x - a) ** 2 + (z - b) ** 2) / (2 * s * s)); return 20 + k(-130, 1130, 130, 118) + k(250, 1090, 105, 92) + k(-560, 1290, 150, 104) + k(700, 1270, 150, 96) + k(80, 1390, 260, 92) + k(-1150, 1560, 220, 60) + k(1200, 1580, 220, 62); };
  for (let i = -22; i <= 22; i++) for (let j = 0; j < (handy ? 7 : 11); j++) { const w = .07, mx0 = i * 74, mz0 = 940 + j * 62, mx = mx0 * Math.cos(w) + (mz0 - 1000) * Math.sin(w), mz = 1000 - mx0 * Math.sin(w) + (mz0 - 1000) * Math.cos(w); if (land(mx, mz) < 58) continue; const z = ziel2(mx, mz); if (r() < (handy ? .34 : .10)) continue; if (z < 30 && r() < .45) continue; const n = z > 60 ? r.aus([1, 1, 2]) : 2; for (let k = 0; k < n; k++) { const b = n === 1 ? r.von(26, 40) : r.von(20, 28), x = mx + (n === 1 ? 0 : (k - .5) * 34) + r.von(-4, 4); haus(x, mz + r.von(-6, 6), b, r.von(24, 38), Math.min(196, z * Math.exp(r.von(-.55, .38))), -w + (r() < .5 ? 0 : Math.PI / 2)); } if (r() < .8) laterne(mx + 37, mz + r.von(-20, 20), r.von(.5, .9), r() < .8 ? ORANGE : WARM, 8, 22); }
  /* Instanzen */
  const mat = hausMat(); let zahl = 0;
  toepfe.forEach((t, k) => { if (!t.length) return; t.sort((a, b) => Math.hypot(a[0], a[2]) - Math.hypot(b[0], b[2])); const g = form(FORMEN[k]), o = new Float32Array(t.length * 4), m = new Float32Array(t.length * 4), a = new Float32Array(t.length * 4); t.forEach((h, i) => { o.set([h[0], h[1], h[2], h[3]], i * 4); m.set([h[4], h[5], h[6], h[7]], i * 4); a.set([h[8], h[9], h[10], h[11]], i * 4); });
    g.setAttribute('iOrt', new THREE.InstancedBufferAttribute(o, 4)); g.setAttribute('iMass', new THREE.InstancedBufferAttribute(m, 4)); g.setAttribute('iArt', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = t.length; zahl += t.length; const n = new THREE.Mesh(g, mat); n.frustumCulled = false; gruppe.add(n); });
  const pm = punktMat(), wm = punktMat(); wm.uniforms.uBlink = { value: 1 }; wm.uniforms.uHoehe = pm.uniforms.uHoehe;
  gruppe.add(punkte(lampen, pm), punkte(warn, wm));
  /* Karten: fern 6 km, nah 1 km */
  U.tGlut.value = fertig ? karteAus(fertig[0]) : karte(handy ? 1024 : 2048, 6000, laternen); U.tNah = { value: fertig ? karteAus(fertig[1]) : karte(handy ? 1024 : 2048, 1000, laternen) };
  /* Verkehr */
  const wege = HAUPT.slice(0, 4).map(h => { const l = [0]; for (let i = 1; i < h.p.length; i++) l.push(l[i - 1] + Math.hypot(h.p[i][0] - h.p[i - 1][0], h.p[i][1] - h.p[i - 1][1])); return { p: h.p, l, L: l[l.length - 1], b: h.b }; });
  const autos = []; for (let i = 0; i < (handy ? 420 : 1300); i++) { const w = wege[r() < .5 ? 0 : 1 + Math.floor(r() * 3)], dir = r() < .5 ? 1 : -1; let s = r(); if (w === wege[0]) s = .28 + .5 * s; else if (w === wege[1]) s = s * s; else s = .2 + .6 * s; autos.push({ w, dir, s: s * w.L, v: r.von(9, 16), q: r.von(.16, .38) * w.b, k: 0 }); }
  const auto = punkte(autos.flatMap(a => [0, 1].map(() => ({ x: 0, y: .9, z: 0, f: [1, 1, 1], s: .4 }))), pm); gruppe.add(auto);
  const aP = auto.geometry.attributes.position, aF = auto.geometry.attributes.aFarbe, aS = auto.geometry.attributes.aGroesse; autos.forEach((a, i) => { aF.setXYZ(i * 2, 1.7, 1.45, 1.05); aF.setXYZ(i * 2 + 1, 1.5, .09, .03); aS.setX(i * 2, .32); aS.setX(i * 2 + 1, .27); });
  const ort = (w, s, q, o) => { let k = o.k; if (w.l[k] > s || w.l[k + 1] < s) { let a = 0, b = w.l.length - 2; while (a < b) { const m = a + b + 1 >> 1; if (w.l[m] <= s) a = m; else b = m - 1; } k = o.k = a; } const t = (s - w.l[k]) / (w.l[k + 1] - w.l[k] || 1), A = w.p[k], B = w.p[k + 1] || A, dx = B[0] - A[0], dz = B[1] - A[1], n = Math.hypot(dx, dz) || 1; return [A[0] + dx * t + dz / n * q, A[1] + dz * t - dx / n * q, dx / n, dz / n]; };
  let takt = 0;
  return { gruppe, zahl, punktMat: pm, lampen: lampen.length,
    hoeheBei(x, z) { let m = 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const a = Math.floor(x / HM + HN / 2) + i, b = Math.floor(z / HM + HN / 2) + j; if (a >= 0 && b >= 0 && a < HN && b < HN) m = Math.max(m, hoehen[b * HN + a]); } return m; },
    lauf(dt) { takt += dt; for (let i = 0; i < autos.length; i++) { const a = autos[i]; a.s += a.v * a.dir * dt; if (a.s < 0) a.s += a.w.L; if (a.s > a.w.L) a.s -= a.w.L; const p = ort(a.w, a.s, a.q * a.dir, a); aP.setXYZ(i * 2, p[0] + p[2] * 2.2 * a.dir, .8, p[1] + p[3] * 2.2 * a.dir); aP.setXYZ(i * 2 + 1, p[0] - p[2] * 2.2 * a.dir, .9, p[1] - p[3] * 2.2 * a.dir); } aP.needsUpdate = true; } };
}

/* ---------- Boden und Kaimauer ---------- */
export function baueBoden() {
  const g = new THREE.Group(), u = Object.assign({ tNah: U.tNah }, U);
  const mat = new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide, vertexShader: `varying vec3 vW; varying vec3 vN; void main(){ vW=position; vN=normal; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`,
    fragmentShader: /* glsl */`varying vec3 vW; varying vec3 vN; uniform sampler2D tNah; ${GLSL_RAUSCH} ${GLSL_NEBEL}
      void main(){ vec4 N=nebel(vW); vec2 p=vW.xz; vec4 k=texture2D(tGlut,p/6000.+.5); float nah=smoothstep(480.,430.,max(abs(p.x),abs(p.y))); if(nah>0.) k=mix(k,texture2D(tNah,p/1000.+.5),nah);
        vec3 ra=texture2D(tRausch,p*.031).rgb; float oben=step(.5,abs(vN.y)); vec3 c;
        if(oben>.5){ vec3 a=mix(vec3(.060,.058,.056),vec3(.045,.046,.050),k.r)*(.75+.5*ra.r); float pf=clamp(k.g*1.15-.35*k.r,0.,1.); a=mix(a,vec3(.22,.20,.175)*(.75+.5*ra.g),pf*.75); a=mix(a,vec3(.075,.105,.045)*(.30+ra.b+.5*texture2D(tRausch,p*.43).a),k.b*(1.-pf));
          float nass=smoothstep(.45,.75,ra.g*.6+texture2D(tRausch,p*.004).r*.5); vec3 V=normalize(cameraPosition-vW); float f=.03+.5*pow(1.-max(V.y,0.),5.);
          vec3 L=vec3(.050,.066,.094)*.9+vec3(1.,.47,.16)*k.a*k.a*(7.4+12.*smoothstep(220.,800.,length(p)))+vec3(1.,.5,.2)*texture2D(tGlut,p/6000.+.5,3.).a*.25; L+=vec3(1.,.58,.28)*.55*exp(-length(p)/62.); c=a*L; c+=vec3(1.,.55,.22)*k.a*f*.5*nass*k.r+saum(vec3(-V.x,V.y,-V.z))*f*(.25+.5*nass)*.5; }
        else { float s=smoothstep(-3.,0.,vW.y); c=vec3(.14,.13,.12)*(.6+.6*ra.r)*(vec3(.06,.08,.11)+vec3(1.,.5,.18)*.20*s); c+=vec3(1.,.62,.30)*1.3*smoothstep(.18,.0,abs(vW.y+.45)); }
        float q=smoothstep(200.,800.,length(p))*oben; gl_FragColor=vec4(c*mix(N.a,pow(N.a,.72),q)+vec3(1.,.48,.17)*k.a*k.a*1.15*q*pow(N.a,.55)+N.rgb,1.); }` });
  for (const [poly, rand] of [[landPoly, kueste], [gegenPoly, gegen]]) {
    const s = new THREE.Shape(poly.map(p => new THREE.Vector2(p[0], -p[1]))), b = new THREE.ShapeGeometry(s); b.rotateX(-Math.PI / 2); g.add(new THREE.Mesh(b, mat));
    const P = [], I = [], N = []; rand.forEach(([x, z], i) => { P.push(x, 0, z, x, -4, z); N.push(0, 0, 1, 0, 0, 1); if (i) { const q = i * 2; I.push(q - 2, q - 1, q, q - 1, q + 1, q); } }); const w = new THREE.BufferGeometry(); w.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); w.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); w.setIndex(I); g.add(new THREE.Mesh(w, mat));
  }
  g.traverse(o => o.frustumCulled = false); return g;
}
