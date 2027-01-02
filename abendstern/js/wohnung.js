// Die Wohnung: gebackenes Licht in vier Schichten, vorgefilterte Spiegelungen je Raum, Kamin, Wasser, Vorhänge, Türen
import { THREE, U, V3, klemm, misch, sanft, naehern, handy, TAU, wuerfel, GLSL_RAUSCH, GLSL_NEBEL } from './kern.js';
import { HX, HZ, POT, SCHALEN, Y0, STOCK, masstab, umriss } from './form.js';
export const TH = 3.56, RH = 3.2;
/* Zonen für Spiegelungen: Wohnen, Küche, Diele, Bad, Schlafen */
export const ZONEN = [{ n: 'Wohnen', a: [-7.5, 0, 1.2], b: [7.4, 3.3, 11.85], o: [.35, 1.55, 4.9] }, { n: 'Küche', a: [-7.5, 0, -4.63], b: [-.42, 3.3, 3.2], o: [-5.3, 1.65, -.7] }, { n: 'Diele', a: [-.31, 0, -4.63], b: [2.4, 3.2, 2.6], o: [1.05, 1.6, -2.2] }, { n: 'Bad', a: [1.37, 0, -11.8], b: [7.3, 3.3, -4.77], o: [3.2, 1.6, -7.8] }, { n: 'Schlafen', a: [-7.4, 0, -11.8], b: [1.23, 3.3, -5.3], o: [-3.5, 1.7, -8.0] }];
export const zoneVon = (x, z) => z < -4.7 ? (x > 1.3 ? 3 : 4) : z > 1.2 ? 0 : x < -.4 ? 1 : 2;
const leer = (r, g, b, a = 255) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, a]), 1, 1); t.needsUpdate = true; return t; };
const schwarzKubus = (() => { const d = new Uint8Array([30, 24, 18, 255]), t = new THREE.CubeTexture([0, 1, 2, 3, 4, 5].map(() => new THREE.DataTexture(d, 1, 1))); t.needsUpdate = true; return t; });
export const WU = { uGlas: { value: 1 },
  tHim: { value: leer(150, 155, 165) }, tVou: { value: leer(120, 110, 100) }, tSpo: { value: leer(120, 110, 95) }, tFeu: { value: leer(0, 0, 0) }, uMax: { value: new THREE.Vector4(1, 1, 1, 1) },
  uHim: { value: 2.0 }, uVou: { value: V3(1, 1, 1) }, uSpo: { value: V3(1, 1, 1) }, uFeu: { value: 1 }, uSp: { value: 0 }, uAuge: { value: V3() }, uDreh: { value: 1 }, uAussen: { value: 0 },
  tSp: { value: leer(60, 52, 44) }, uSpM: { value: new THREE.Matrix4() }, uSpAn: { value: 0 },
  s0: { value: null }, s1: { value: null }, s2: { value: null }, s3: { value: null }, s4: { value: null },
};
const ART = { diele: 1, holz: 2, lamelle: 3, putz: 4, decke: 5, travertin: 6, marmor: 7, boucle: 8, stoff: 9, wolle: 10, samt: 11, leder: 12, messing: 13, schwarz: 14, keramik: 15, stahl: 16, papier: 17, kunst: 18, rinde: 19, blatt: 20, glut: 21, led: 22, kugel: 23, schirm: 24, glas: 25, spiegel: 26, wasser: 27, scheibe: 28 };
const TEX = { diele: 'holz', holz: 'holz', lamelle: 'holz', travertin: 'travertin', marmor: 'marmor', boucle: 'boucle', stoff: 'leinen', wolle: 'wolle', kunst: 'kunst', rinde: 'rinde', blatt: 'blatt', samt: 'leinen', leder: 'boucle' };
const vek = a => `vec3(${a.map(v => v.toFixed(2)).join(',')})`;
export const GLSL_SONDE = /* glsl */`
uniform samplerCube s0,s1,s2,s3,s4; uniform vec3 uAuge, uVou, uSpo; uniform float uSp, uFeu, uDreh, uAussen;
vec3 kasten(vec3 p, vec3 r, vec3 a, vec3 b, vec3 o){ vec3 k=max((a-p)/r,(b-p)/r); float t=max(min(k.x,min(k.y,k.z)),.05); return p+r*t-o; }
vec3 sonde(float z, vec3 p, vec3 r, float l){ r=normalize(r+1e-4); vec3 c;
  if(z<.5) c=textureLod(s0,kasten(p,r,${vek(ZONEN[0].a)},${vek(ZONEN[0].b)},${vek(ZONEN[0].o)}),l).rgb;
  else if(z<1.5) c=textureLod(s1,kasten(p,r,${vek(ZONEN[1].a)},${vek(ZONEN[1].b)},${vek(ZONEN[1].o)}),l).rgb;
  else if(z<2.5) c=textureLod(s2,kasten(p,r,${vek(ZONEN[2].a)},${vek(ZONEN[2].b)},${vek(ZONEN[2].o)}),l).rgb;
  else if(z<3.5) c=textureLod(s3,kasten(p,r,${vek(ZONEN[3].a)},${vek(ZONEN[3].b)},${vek(ZONEN[3].o)}),l).rgb;
  else c=textureLod(s4,kasten(p,r,${vek(ZONEN[4].a)},${vek(ZONEN[4].b)},${vek(ZONEN[4].o)}),l).rgb;
  float s=z<2.5?uSpo.x:z<3.5?uSpo.y:uSpo.z; return c*mix(.06,1.,s); }
vec3 spiegelung(vec3 p, float raum, vec3 r, float l){ 
  if(raum>.5) return sonde(raum<1.5?3.:4.,p,r,l); float w=smoothstep(.5,2.0,p.z), q=p.x<-.4?1.:2.; if(w>.99) return sonde(0.,p,r,l); if(w<.01) return sonde(q,p,r,l); return mix(sonde(q,p,r,l),sonde(0.,p,r,l),w); }
`;
const VERT = /* glsl */`attribute vec2 lm; attribute vec3 farbe; attribute float raum; varying vec3 vL, vN, vF; varying vec2 vU, vM; varying float vR;
void main(){ vL=position; vN=normal; vF=farbe*farbe; vU=uv; vM=lm; vR=raum; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;
const VERTB = VERT.replace('void main(){', 'uniform vec3 uSchub; void main(){').replace('vL=position;', 'vL=position+uSchub;').replace('vec4(position,1.)', 'vec4(vL,1.)');
const FRAG = /* glsl */`precision highp float; varying vec3 vL, vN, vF; varying vec2 vU, vM; varying float vR; uniform sampler2D tHim, tVou, tSpo, tFeu, tA; uniform vec4 uMax; uniform float uHim, uZeit; uniform sampler2D tRausch;
${GLSL_RAUSCH} ${GLSL_SONDE}
vec3 dek(vec3 c, float m){ return pow(c,vec3(2.6))*m; }
/* Weißabgleich der Kamera: das Lampenlicht wirkt sonst zu orange */
vec3 weiss(vec3 c){ return mix(vec3(dot(c,vec3(.25,.65,.10))),c,.76)*vec3(.95,1.,1.15); }
/* Normale aus der Stoffkarte, ohne mitgelieferte Tangenten */
vec3 beule(vec3 n, vec2 u, vec2 xy, float k){ vec3 a=dFdx(vL), b=dFdy(vL); vec2 c=dFdx(u), d=dFdy(u); vec3 p=cross(b,n), q=cross(n,a); vec3 T=p*c.x+q*d.x, B=p*c.y+q*d.y; float m=1./sqrt(max(max(dot(T,T),dot(B,B)),1e-12)); xy=(xy*2.-1.)*k; return normalize(n+(T*xy.x+B*xy.y)*m); }
void main(){ vec3 n=normalize(vN), V=uAuge-vL; float D=length(V); V/=D; if(!gl_FrontFacing) n=-n; vec3 n0=n; vec3 a=vF; float ra=.6, f0=.04, me=0., seide=0., sk=1.; vec3 leucht=vec3(0);
  vec3 lr=vR<.5?vec3(1,0,0):vR<1.5?vec3(0,1,0):vec3(0,0,1); float an=dot(uSpo,lr), av=dot(uVou,lr);
#if ART==1
  { /* Dielen: 19 cm breit, versetzt, feine Fuge */ float b=.19, L=2.1; float r=floor(vU.x/b), h=h1(r+3.); float y=vU.y/L+h*7.; float k=floor(y); float z=h2(vec2(r,k)); vec2 f=vec2(abs(fract(vU.x/b)-.5)*b,abs(fract(y)-.5)*L); vec2 w=max(fwidth(vU),1e-4); float fu=max(smoothstep(b*.5-.0015-w.x,b*.5,f.x),smoothstep(L*.5-.0015-w.y,L*.5,f.y))*clamp(1.1-max(w.x,w.y)*55.,0.,1.);
    vec3 t=texture2D(tA,vec2(vU.x*.72+z*3.7,vU.y*.34+z*9.1+h)).rgb; t*=t*4.; a*=mix(vec3(1.),t,.85)*(.84+.32*z)*(1.-.62*fu); ra=.21+.14*(1.-t.g); sk=1.25; n=normalize(n+vec3((z-.5)*.010,0.,(h1(z*91.)-.5)*.010)); f0=.045; }
#elif ART==2
  { vec3 t=texture2D(tA,vU*vec2(.80,.52)+floor(vL.x*1.7)*.37).rgb; t*=t*4.; a*=mix(vec3(1.),t,mix(.95,.5,smoothstep(.12,.30,vF.g))); ra=.36+.1*(1.-t.g); }
#elif ART==3
  { /* Lamellen */ float b=.032, w=fwidth(vU.x)/b, x=fract(vU.x/b); float k=clamp(1.3-w*2.2,0.,1.); vec3 t=texture2D(tA,vec2(floor(vU.x/b)*.137+x*.03,vU.y*.5)).rgb; t*=t*4.; float r=1.-abs(x*2.-1.); a*=t*mix(.62,mix(.10,1.,smoothstep(.0,.42,r)),k); vec3 T=normalize(vec3(n.z,0.,-n.x)); n=normalize(n+T*(x-.5)*1.3*k*step(.18,r)); ra=.42; }
#elif ART==4||ART==5
  { vec3 t=texture2D(tRausch,vU*.35).rgb; a*=.97+.06*t.r; ra=.85; sk=.4; }
  #define ENTFAERBT
#elif ART==6
  { vec3 t=texture2D(tA,vU*vec2(.42,.42)).rgb; t*=t*4.; vec2 z=vU/vec2(1.25,.80); z.x+=.5*mod(floor(z.y),2.); vec2 w=max(fwidth(vU),1e-4), f=abs(fract(z)-.5)*vec2(1.25,.80); float fu=max(smoothstep(.625-.002-w.x,.625,f.x),smoothstep(.40-.002-w.y,.40,f.y))*clamp(1.1-max(w.x,w.y)*40.,0.,1.); float q=h2(floor(z)); t=mix(t,texture2D(tA,vU*.42+q*7.3).rgb,.0); a*=t*(.94+.12*q)*(1.-.35*fu); ra=.55+.3*(1.-t.r); }
#elif ART==7
  { vec3 t=texture2D(tA,vU*.38+.13).rgb; t*=t*4.; a*=t; ra=.13; f0=.05; if(vR>.5&&vR<1.5&&vF.r>.5){ /* Platten im Bad */ vec2 m=abs(n.y)>.5?vec2(1.2,1.2):vec2(1.2,1.6); vec2 w=max(fwidth(vU),1e-4), f=abs(fract(vU/m)-.5)*m; float fu=max(smoothstep(m.x*.5-.0012-w.x,m.x*.5,f.x),smoothstep(m.y*.5-.0012-w.y,m.y*.5,f.y))*clamp(1.1-max(w.x,w.y)*45.,0.,1.); a*=1.-.35*fu; ra=.16; } }
#elif ART==8
  { vec3 t=texture2D(tA,vU*3.1).rgb; float na=clamp(1.6-D*.16,.35,1.); n=beule(n,vU,t.rg,.85*na); a*=mix(1.,t.b*t.b*4.,.75*na); ra=.95; sk=.3; seide=.5; }
#elif ART==9
  { vec3 t=texture2D(tA,vU*2.6).rgb; n=beule(n,vU,t.rg,.45); a*=mix(1.,t.b*t.b*4.,.6); ra=.9; sk=.35; seide=.45; }
#elif ART==10
  { vec3 t=texture2D(tA,vU*1.7).rgb; vec3 g=texture2D(tRausch,vU*.22).rgb; n=beule(n,vU,t.rg,.7); a*=mix(1.,t.b*t.b*4.,.8)*(.90+.2*g.r); ra=.97; sk=.2; seide=.3; }
#elif ART==11
  { vec3 t=texture2D(tA,vU*5.).rgb; vec3 g=texture2D(tRausch,vU*.55+vL.y*.3).rgb; n=beule(n,vU,t.rg,.22); n=normalize(n+(g-.5)*.10); a*=.86+.28*g.g; ra=.75; sk=.35; seide=1.7; }
#elif ART==12
  { vec3 t=texture2D(tA,vU*2.2).rgb; vec3 g=texture2D(tRausch,vU*.8).rgb; n=beule(n,vU,t.rg,.10); a*=.82+.36*g.g; ra=.42+.15*g.r; f0=.05; }
#elif ART==13
  { vec3 g=texture2D(tRausch,vU*vec2(1.3,.4)).rgb; me=1.; ra=.20+.08*g.r; }
#elif ART==14
  { ra=.42; }
#elif ART==15
  { vec3 g=texture2D(tRausch,vU*1.9).rgb; ra=mix(.10,.5,step(vF.r,.72)); a*=mix(1.,.90+.2*g.r,step(vF.r,.72)); f0=.05; }
#elif ART==16
  { me=1.; ra=.28; }
#elif ART==17
  { ra=.8; sk=.5; a*=.93+.14*h2(floor(vU*vec2(2.,300.))); }
#elif ART==18
  { vec3 t=texture2D(tA,vec2(vU.x,vU.y)).rgb; a=t*t*.85; ra=.22; sk=.6; }
#elif ART==19
  { vec3 t=texture2D(tA,vU*1.5).rgb; a*=t*2.6; ra=.9; sk=.3; }
#elif ART==20
  { vec3 t=texture2D(tA,vU).rgb; a=t*t*vec3(.85,.95,.7)*1.25; ra=.38; sk=.55; n=normalize(n+vec3(0.,.35,0.)); }
#elif ART==21
  { vec3 g=texture2D(tRausch,vL.xz*1.7+uZeit*.03).rgb; leucht=vec3(1.,.20,.035)*uFeu*pow(g.r,2.5)*5.; ra=.9; }
#elif ART==22
  leucht=vF*(4.6*an+.02);
#elif ART==23
  leucht=vF*(2.1+2.6*pow(max(dot(n,V),0.),1.5))*(an+.01);
#elif ART==24
  { float y=(vL.y-1.27)/.26; float w=.5+.5*texture2D(tRausch,vU*vec2(6.,40.)).r; leucht=vec3(1.,.66,.36)*(1.05+.9*exp(-y*y*6.))*(.85+.2*w)*an; }
#endif
  vec3 h=dek(texture2D(tHim,vM).rgb,uMax.x)*uHim, vo=weiss(dek(texture2D(tVou,vM).rgb,uMax.y))*av, sp=weiss(dek(texture2D(tSpo,vM).rgb,uMax.z))*an, fe=dek(texture2D(tFeu,vM).rgb,uMax.w)*uFeu;
  /* Richtung des Lichts grob geschätzt: Strahler von oben, Feuer vom Kamin, Himmel vom Fenster */
  vec3 dn=n-n0; float kd=dot(dn,normalize(vec3(.25,1.,.3))), kf=dot(dn,normalize(vec3(5.35,.8,1.)-vL)); vec3 E=h*max(1.+kd*.6,.3)+vo*max(1.+kd*.5,.3)+sp*max(1.+kd*1.7,.2)+fe*max(1.+kf*1.6,.2);
#ifdef ENTFAERBT
  E=mix(vec3(dot(E,vec3(.3,.6,.1))),E,.72);
#endif
#if ART==20||ART==19
  E*=mix(.30,1.45,smoothstep(-.9,.9,n0.y))*mix(.75,1.15,smoothstep(.55,1.9,vL.y));
#endif
  float nv=clamp(dot(n,V),0.,1.); vec3 c=a*E*(1.-me); c+=a*E*seide*pow(1.-nv,3.);
  if(uSp>0.){ vec3 R=reflect(-V,n); R=mix(R,n,ra*ra*.5); vec3 F0=mix(vec3(f0),a,me); vec3 F=F0+(max(vec3(1.-ra),F0)-F0)*pow(1.-nv,5.); float li=dot(E,vec3(.3,.5,.2)); float ve=clamp(li*2.2+.06,0.,1.); ve=mix(1.,ve,mix(.85,.55,me)); c+=spiegelung(vL,vR,R,ra*5.2)*F*ve*sk*uSp; }
  else if(me>.5) c+=a*E*.7;
  c+=leucht; gl_FragColor=vec4(c,1.); }`;
/* Scheiben, Gläser, Wasser, Spiegel */
const FRAGT = /* glsl */`precision highp float; varying vec3 vL, vN, vF; varying vec2 vU, vM; varying float vR; uniform sampler2D tSp; uniform float uGlas; uniform mat4 uSpM; uniform float uSpAn; ${GLSL_RAUSCH} ${GLSL_NEBEL} ${GLSL_SONDE}
void main(){ vec3 n=normalize(vN), V=normalize(uAuge-vL); float hin=dot(n,V); vec3 m=n; if(hin<0.) m=-n; 
#if ART==28
  if(uSp<=0.) discard; float nv=abs(hin), f=.05+.95*pow(1.-nv,5.); vec3 R=reflect(-V,m); vec3 c; 
  if(hin>0.){ c=spiegelung(vL,vR,R,1.2)*.5; float a=f+.02; gl_FragColor=vec4(c*f/a,a*uGlas); } else { vec3 w=vec3(R.x*uDreh,R.y,R.z*uDreh); c=saum(w); float a=f+.03; gl_FragColor=vec4(c*f/a,a*uGlas); }
#elif ART==27
  vec2 p=vL.xz*2.2; vec2 w=texture2D(tRausch,p*.35+uZeit*.02).rg-.5+.6*(texture2D(tRausch,p*.9-uZeit*.03).ba-.5); m=normalize(vec3(w.x*.10,1.,w.y*.10)); float nv=max(dot(m,V),0.), f=.02+.98*pow(1.-nv,5.); vec3 c=spiegelung(vL,vR,reflect(-V,m),.8); float a=.34+f*.66; gl_FragColor=vec4((vec3(.16,.22,.22)*.30*.34+c*f)/a,a);
#elif ART==26
  vec3 c; if(uSpAn>.5){ vec4 q=uSpM*vec4(vL,1.); c=texture2D(tSp,q.xy/q.w).rgb*.93; } else c=spiegelung(vL,vR,reflect(-V,m),0.)*.93; gl_FragColor=vec4(c,1.);
#else
  float nv=max(dot(m,V),0.), f=.05+.95*pow(1.-nv,4.); vec3 c=spiegelung(vL,vR,reflect(-V,m),.5); float a=clamp(f*1.1+.05+.25*pow(1.-nv,3.),0.,1.); gl_FragColor=vec4((c*f+vec3(.8,.85,.85)*.03)/a,a);
#endif
}`;
async function stroemen(pf) { const a = await fetch(pf); if (!a.ok) throw new Error(pf + ' ' + a.status); return new Uint8Array(await new Response(a.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()); }
const atem = () => new Promise(f => setTimeout(f, 0));
async function bild(pf, aniso = 8, ohneMip = false) {
  const a = await fetch(pf); if (!a.ok) throw new Error(pf + ' ' + a.status); const b = await createImageBitmap(await a.blob(), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  const t = new THREE.Texture(b); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
export async function ladeWohnung(r, himmelMesh, sag = () => {}) {
  const gruppe = new THREE.Group(), szene = new THREE.Scene(); szene.add(gruppe); gruppe.name = 'Wohnung'; const texe = {}, k = handy ? '-klein' : '';
  const roh = stroemen('wohnung.bin'), licht = fetch('tex/licht.json').then(a => a.ok ? a.json() : null).catch(() => null);
  const namen = [...new Set(Object.values(TEX))], tt = Promise.all(namen.map(async n => { texe[n] = await bild('tex/' + n + '.webp', handy ? 4 : 8); }));
  const L = await licht; if (L) { const q = await Promise.all(['himmel', 'voute', 'spots', 'feuer'].map(n => bild('tex/licht-' + n + k + '.webp', 2))); ['tHim', 'tVou', 'tSpo', 'tFeu'].forEach((n, i) => { q[i].wrapS = q[i].wrapT = THREE.ClampToEdgeWrapping; WU[n].value = q[i]; }); WU.uMax.value.set(L.himmel[0], L.voute[0], L.spots[0], L.feuer[0]); }
  sag(.5); await tt; const B = await roh; sag(.7); const dv = new DataView(B.buffer, B.byteOffset), hl = dv.getUint32(4, true), kopf = JSON.parse(new TextDecoder().decode(B.subarray(8, 8 + hl))); let o = 8 + hl;
  const d16 = (n, j, s, v, out) => { const lo = B.subarray(o, o + n), hi = B.subarray(o + n, o + 2 * n); o += 2 * n; let a = 0; for (let i = 0; i < n; i++) { a = (a + (lo[i] | hi[i] << 8)) & 65535; out[i * s + j] = v(a); } };
  const d8 = (n, j, s, v, out) => { const q = B.subarray(o, o + n); o += n; let a = 0; for (let i = 0; i < n; i++) { a = (a + q[i]) & 255; out[i * s + j] = v(a); } };
  const leeres = schwarzKubus(); for (const s of ['s0', 's1', 's2', 's3', 's4']) WU[s].value = leeres; const teile = {}, mats = {}; szene.matrixWorldAutoUpdate = true;
  for (const G of kopf.gruppen) {
    const n = G.ecken, P = new Float32Array(n * 3), T = new Float32Array(n * 2), M = new Float32Array(n * 2), N = new Int8Array(n * 4), F = new Uint8Array(n * 4), R = new Uint8Array(n);
    for (let j = 0; j < 3; j++) d16(n, j, 3, v => v / 65535 * 28 - 14, P); for (let j = 0; j < 2; j++) d16(n, j, 2, v => (v / 65535 * 2 - 1) * G.uv, T); for (let j = 0; j < 2; j++) d16(n, j, 2, v => v / 65535, M);
    for (let j = 0; j < 3; j++) d8(n, j, 4, v => v > 127 ? v - 256 : v, N); for (let j = 0; j < 3; j++) d8(n, j, 4, v => v, F); R.set(B.subarray(o, o + n)); o += n;
    const m = G.dreiecke * 3, a0 = B.subarray(o, o + m), a1 = B.subarray(o + m, o + 2 * m), a2 = B.subarray(o + 2 * m, o + 3 * m); o += 3 * m; const I = n > 65535 ? new Uint32Array(m) : new Uint16Array(m); let a = 0; for (let i = 0; i < m; i++) { const z = a0[i] | a1[i] << 8 | a2[i] << 16; a += (z >>> 1) ^ -(z & 1); I[i] = a; }
    if (G.m === 'stoff' && G.g === 'fest') {      // Handtuch im Bad: im Backlauf innen nach aussen gedreht und deshalb schwarz. Hier wenden, Licht von der Wand 45 cm daneben (nur solange die Normale vorn falsch steht)
      const tuch = i => P[i * 3] > 3.55 && P[i * 3] < 3.75 && P[i * 3 + 1] > 1.1 && P[i * 3 + 1] < 1.56 && P[i * 3 + 2] > -5.72 && P[i * 3 + 2] < -5.2, T0 = []; for (let i = 0; i < n; i++) if (tuch(i)) T0.push(i);
      if (T0.some(i => P[i * 3] < 3.65 && N[i * 4] > 90)) { for (let i = 0; i < m; i += 3) if (tuch(I[i])) { const q = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = q; } for (const i of T0) { for (let j = 0; j < 3; j++) N[i * 4 + j] = -N[i * 4 + j]; M[i * 2] = .8889 + P[i * 3 + 1] / 3.2 * .0805; M[i * 2 + 1] = .2494 - (P[i * 3 + 2] + 6.5) / 1.28 * .0319; } }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.BufferAttribute(T, 2)); g.setAttribute('lm', new THREE.BufferAttribute(M, 2)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('farbe', new THREE.BufferAttribute(F, 4, true)); g.setAttribute('raum', new THREE.BufferAttribute(R, 1)); g.setIndex(new THREE.BufferAttribute(I, 1));
    const art = ART[G.m], durch = art === 25 || art >= 27, bew = G.g !== 'fest', key = G.m + bew + (bew ? G.g : ''); const schub = bew ? (teile[G.g] ||= { value: V3() }) : null;
    const mat = mats[key] ||= new THREE.ShaderMaterial({ defines: { ART: art }, uniforms: Object.assign({ tA: { value: TEX[G.m] ? texe[TEX[G.m]] : null } }, U, WU, bew ? { uSchub: schub } : {}), vertexShader: bew ? VERTB : VERT, fragmentShader: art >= 25 ? FRAGT : FRAG, side: art === 28 || art === 20 || art === 25 || art === 24 ? THREE.DoubleSide : THREE.FrontSide, transparent: durch, depthWrite: !durch });
    const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.name = G.m + (bew ? '|' + G.g : ''); mesh.renderOrder = art === 28 ? 12 : art === 25 ? 9 : art === 27 ? 8 : 0; gruppe.add(mesh); await atem();
  }
  const bits = B.subarray(o), [NX, NZ, Z, OX, OZ] = kopf.karte; const belegt = new Uint8Array(NX * NZ); for (let i = 0; i < NX * NZ; i++) belegt[i] = bits[i >> 3] >> (7 - (i & 7)) & 1;
  const W = { gruppe, szene, kopf, teile, karte: { NX, NZ, Z, OX, OZ, belegt }, U: WU, mats, texe };
  baueFeuer(W); baueWasserhaehne(W); baueVorhaenge(W); sag(.85); await atem(); await sonden(W, r, himmelMesh); WU.uSp.value = 1; sag(1); return W;
}
/* ---------- Spiegelungen: je Raum einmal rundum aufnehmen, für Rauheiten vorfiltern ---------- */
async function sonden(W, r, himmel) {
  const N = handy ? 128 : 256, K = handy ? 64 : 128, q = new THREE.WebGLCubeRenderTarget(N, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cc = new THREE.CubeCamera(.05, 60, q); cc.updateMatrixWorld(true); cc.children.forEach(c => c.layers.enableAll());
  const alt = W.gruppe.matrix.clone(), auto = W.gruppe.matrixAutoUpdate; const kugel = new THREE.Mesh(new THREE.SphereGeometry(40, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: Object.assign({}, U), vertexShader: `varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`, fragmentShader: `varying vec3 vD; ${GLSL_RAUSCH} ${GLSL_NEBEL} void main(){ vec3 d=normalize(vD); vec3 c=saum(d); if(d.y<.05){ float a=atan(d.x,d.z); vec2 g=vec2(a*40.,d.y*70.); float l=step(.93,h2(floor(g)))*smoothstep(-.5,-.02,d.y); c+=vec3(1.,.6,.3)*l*.5; } gl_FragColor=vec4(c,1.); }` }));
  const fs = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: null }, uR: { value: 0 }, uF: { value: 0 }, uN: { value: N } }, vertexShader: `varying vec2 vU; void main(){ vU=position.xy; gl_Position=vec4(position.xy,0.,1.); }`, fragmentShader: /* glsl */`varying vec2 vU; uniform samplerCube t; uniform float uR, uF, uN;
    vec3 ri(vec2 u){ if(uF<.5) return vec3(1.,-u.y,-u.x); if(uF<1.5) return vec3(-1.,-u.y,u.x); if(uF<2.5) return vec3(u.x,1.,u.y); if(uF<3.5) return vec3(u.x,-1.,-u.y); if(uF<4.5) return vec3(u.x,-u.y,1.); return vec3(-u.x,-u.y,-1.); }
    float vdc(uint b){ b=(b<<16u)|(b>>16u); b=((b&0x55555555u)<<1u)|((b&0xAAAAAAAAu)>>1u); b=((b&0x33333333u)<<2u)|((b&0xCCCCCCCCu)>>2u); b=((b&0x0F0F0F0Fu)<<4u)|((b&0xF0F0F0F0u)>>4u); b=((b&0x00FF00FFu)<<8u)|((b&0xFF00FF00u)>>8u); return float(b)*2.3283064365386963e-10; }
    void main(){ vec3 n=normalize(ri(vU)); if(uR<.02){ gl_FragColor=vec4(min(textureLod(t,n,1.).rgb,vec3(30.)),1.); return; } vec3 X=normalize(cross(abs(n.y)<.9?vec3(0,1,0):vec3(1,0,0),n)), Y=cross(n,X); float a=uR*uR, g=0.; vec3 s=vec3(0); for(uint i=0u;i<64u;i++){ vec2 x=vec2(float(i)/64.,vdc(i)); float p=6.2831853*x.x, c=sqrt((1.-x.y)/(1.+(a*a-1.)*x.y)), z=sqrt(1.-c*c); vec3 h=X*cos(p)*z+Y*sin(p)*z+n*c; vec3 l=reflect(-n,h); float w=dot(n,l); if(w>0.){ float d=(c*c*(a*a-1.)+1.); float pdf=a*a/(3.14159*d*d)*.25; float o=.5*log2(uN*uN*6./(64.*pdf*12.566))+1.; s+=min(textureLod(t,l,max(o,0.)).rgb,vec3(20.))*w; g+=w; } } gl_FragColor=vec4(s/max(g,1e-4),1.); }` });
  const vs = new THREE.Scene(), vk = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); const dm = new THREE.Mesh(dg, fs); dm.frustumCulled = false; vs.add(dm); W.sondenZiele = [];
  W.szene.add(kugel); r.setRenderTarget(q, 0); try { await r.compileAsync(W.szene, cc.children[0]); } catch {} r.setRenderTarget(null); W.szene.remove(kugel);   // erst übersetzen, sonst steht die Seite beim ersten Bild still
  for (let z = 0; z < ZONEN.length; z++) {
    const Z = ZONEN[z]; for (let f = 0; f < 6; f++) { /* zwischen den Bildern steht die Wohnung wieder am Turm */ W.gruppe.matrixAutoUpdate = false; W.gruppe.matrix.identity(); W.szene.add(kugel); kugel.position.set(...Z.o); const auge = WU.uAuge.value.clone(), sp = WU.uSp.value; WU.uAuge.value.set(...Z.o); WU.uSp.value = 0; cc.position.set(...Z.o); cc.updateMatrixWorld(true); if (cc.coordinateSystem !== r.coordinateSystem) { cc.coordinateSystem = r.coordinateSystem; cc.updateCoordinateSystem(); cc.updateMatrixWorld(true); } q.texture.generateMipmaps = f === 5; r.setRenderTarget(q, f); r.clear(); r.render(W.szene, cc.children[f]); W.szene.remove(kugel); W.gruppe.matrix.copy(alt); W.gruppe.matrixAutoUpdate = auto; WU.uAuge.value.copy(auge); WU.uSp.value = sp; r.setRenderTarget(null); if (f % 2) await atem(); }
    const ziel = new THREE.WebGLCubeRenderTarget(K, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false }); r.setRenderTarget(ziel, 0); r.clear(); ziel.texture.generateMipmaps = true; r.render(new THREE.Scene(), vk); ziel.texture.generateMipmaps = false; fs.uniforms.t.value = q.texture; const M = Math.log2(K);
    for (let m = 0; m <= M; m++) for (let f = 0; f < 6; f++) { fs.uniforms.uR.value = Math.min(1, m / 5.2); fs.uniforms.uF.value = f; ziel.viewport.set(0, 0, K >> m, K >> m); ziel.scissor.set(0, 0, K >> m, K >> m); r.setRenderTarget(ziel, f, m); r.render(vs, vk); } ziel.viewport.set(0, 0, K, K); r.setRenderTarget(null); WU['s' + z].value = ziel.texture; W.sondenZiele.push(ziel); await atem();
  }
  q.dispose(); fs.dispose(); kugel.geometry.dispose(); kugel.material.dispose();
}
/* ---------- Kamin ---------- */
function baueFeuer(W) {
  const g = new THREE.Group(), n = 4; const mat = new THREE.ShaderMaterial({ uniforms: Object.assign({}, U, WU), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: `varying vec2 vU; varying float vS; uniform float uZeit; void main(){ vU=uv; vS=position.z; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`, fragmentShader: /* glsl */`varying vec2 vU; varying float vS; ${GLSL_RAUSCH} uniform sampler2D tRausch; uniform float uZeit, uFeu;
    void main(){ if(uFeu<.01) discard; float s=vS*37.; vec2 p=vec2(vU.x*2.1,vU.y); float t=uZeit; float zieh=(texture2D(tRausch,vec2(p.x*.35+s,p.y*.22-t*.30)).r-.5)*.34*p.y+(texture2D(tRausch,vec2(p.x*1.1+s,p.y*.6-t*.62)).g-.5)*.16*p.y; float x=p.x+zieh; 
      float sp=texture2D(tRausch,vec2(x*.95+s*.31,t*.055+s)).b; float hoch=mix(.16,1.,smoothstep(.30,.72,sp)); hoch*=smoothstep(0.,.14,vU.x)*smoothstep(1.,.86,vU.x); hoch*=.84+.2*sin(t*5.+x*9.+s); float fein=texture2D(tRausch,vec2(x*2.3+s,p.y*.75-t*.95)).a; float y=vU.y/max(hoch,.02); float d=(1.-y)*(1.15-.55*y)+(fein-.52)*1.15*smoothstep(0.,.35,vU.y); float fuss=vU.y-.05-.13*texture2D(tRausch,vec2(vU.x*1.7+s,t*.11)).g; d=smoothstep(.02,.60,d)*smoothstep(-.015,.16,fuss)*step(y,1.25)*smoothstep(.97,.72,vU.y+.12*(fein-.5)); d*=.35+.65*smoothstep(.0,.30,vU.y);
      vec3 c=mix(vec3(1.,.15,.02),vec3(1.,.50,.14),smoothstep(.15,.75,d)); c=mix(c,vec3(1.,.78,.42),smoothstep(.55,1.,d)*(1.-vU.y*.8)); c+=vec3(.04,.10,.42)*smoothstep(.12,.0,fuss)*.35; gl_FragColor=vec4(c*d*(1.9-.9*vU.y)*uFeu*.80,1.); }` });
  for (let i = 0; i < n; i++) { const q = new THREE.PlaneGeometry(2.25, .60); q.translate(5.35, .46 + .30, .86 + i * .055); const m = new THREE.Mesh(q, mat); m.renderOrder = 5 + i * .01; m.frustumCulled = false; g.add(m); } W.gruppe.add(g); W.feuer = g;
}
/* ---------- Wasserstrahlen ---------- */
function baueWasserhaehne(W) {
  W.haehne = {}; const strahl = (n, x, y0, y1, z, r = .007, regen = 0) => { const h = y0 - y1, g = regen ? new THREE.CylinderGeometry(regen, regen * 1.06, h, 30, 1, true) : new THREE.CylinderGeometry(r, r * .78, h, 10, 12, true); g.translate(x, y1 + h / 2, z); const u = { uAuf: { value: 0 }, uR: { value: regen ? 1 : 0 } }, m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: Object.assign({}, u, U, WU), transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: `varying vec3 vL,vN; varying vec2 vU; uniform float uZeit; void main(){ vec3 p=position; vU=uv; vN=normal; p.xz+=normal.xz*sin(uv.y*26.+uZeit*19.)*.0008; vL=p; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`, fragmentShader: /* glsl */`varying vec3 vL,vN; varying vec2 vU; uniform float uAuf, uR; uniform float uZeit; uniform sampler2D tRausch; ${GLSL_SONDE}
      void main(){ if(1.-vU.y>uAuf) discard; vec3 n=normalize(vN), V=normalize(uAuge-vL); float r=0.; if(uR>.5){ float t=texture2D(tRausch,vec2(vU.x*9.,vU.y*.35+uZeit*1.9)).r*texture2D(tRausch,vec2(vU.x*23.,vU.y*.22+uZeit*1.5)).g; float a=smoothstep(.30,.55,t)*.34; gl_FragColor=vec4(vec3(.85,.86,.84)*.8,a); return; } n=normalize(n+(texture2D(tRausch,vec2(vU.x*2.,vU.y*1.2+uZeit*2.6)).rgb-.5)*1.1); float nv=abs(dot(n,V)); vec3 c=spiegelung(vL,vL.z<-4.7?1.:0.,reflect(-V,n),1.); gl_FragColor=vec4(c*1.2+.14,.30+.55*pow(1.-nv,2.)); }` })); m.renderOrder = 10; m.visible = false; m.frustumCulled = false; W.gruppe.add(m); (W.haehne[n] ||= []).push({ m, u, auf: 0 }); };
  strahl('kueche', -2.65, 1.20, .922, -2.56); strahl('waschtisch', 1.55, 1.085, .888, -8.55); strahl('waschtisch2', 1.55, 1.085, .888, -7.25); strahl('wanne', 4.65, .885, .42, -9.325, .010); strahl('dusche', 6.2, 2.42, .02, -5.7, .01, .145);
}
/* ---------- Vorhänge: laufen auf einer Schiene entlang der Fensterfront ---------- */
function baueVorhaenge(W) {
  const M = 900, UQ = umriss(M, HX - .42, HZ - .42), um = UQ.um, vis = UQ.filter(q => q.nx < .5); const punkt = s => { let t = ((s % um) + um) % um / um * M; const i = Math.floor(t), a = UQ[i], b = UQ[Math.min(M, i + 1)], f = t - i; return { x: misch(a.x, b.x, f), z: misch(a.z, b.z, f), nx: misch(a.nx, b.nx, f), nz: misch(a.nz, b.nz, f) }; };
  const finde = f => { let best = 0, bw = 1e9; UQ.forEach((q, i) => { const w = f(q); if (w < bw) { bw = w; best = i; } }); return UQ[best].u; };
  const ecke = (z, seite) => finde(q => Math.abs(q.z - z) + (q.x * seite < 0 ? 99 : 0)), steinV = finde(q => q.z > 0 ? Math.abs(q.nx - .55) : 99), steinH = finde(q => q.z < 0 ? Math.abs(q.nx - .55) : 99), vorn = finde(q => q.z > 0 ? Math.abs(q.x + 5.2) : 99), wandX = finde(q => q.z < 0 ? Math.abs(q.x - 1.30) : 99), hinten = finde(q => q.z < 0 ? Math.abs(q.x + 5.4) : 99);
  /* Bahnen: fester Rand a, Reichweite bis b */
  const mitte = (a, b) => (a + b) / 2, sg = (a, b) => { while (b - a > um / 2) b -= um; while (b - a < -um / 2) b += um; return b; };
  const B = []; const bahn = (raum, a, b) => B.push({ raum, a, b: sg(a, b) }); const kueE = ecke(-4.45, -1), schlE = ecke(-4.98, -1);
  const paar = (raum, a, b) => { const b2 = sg(a, b), m = mitte(a, b2); bahn(raum, a, m); bahn(raum, b2, m); };
  paar(0, steinV, vorn); paar(0, vorn, kueE); paar(2, schlE, hinten); paar(2, hinten, finde(q => q.z < 0 ? Math.abs(q.x - 1.1) : 99)); paar(1, finde(q => q.z < 0 ? Math.abs(q.x - 1.5) : 99), steinH);
  const PF = 10, R = [.03, .9, 2.4, TH - .03]; W.vorhang = { auf: [0, 0, 0], ziel: [0, 0, 0], stapel: B.map(b => { const q = punkt(b.a + Math.sign(b.b - b.a) * .3); return [b.raum, q.x - q.nx * .12, q.z - q.nz * .12]; }) }; const mat = new THREE.ShaderMaterial({ uniforms: Object.assign({ tA: { value: W.texe.leinen } }, U, WU), side: THREE.DoubleSide, vertexShader: `attribute float tief, raum; varying vec3 vL,vN; varying float vT,vR; varying vec2 vU; void main(){ vL=position; vN=normal; vT=tief; vR=raum; vU=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`, fragmentShader: /* glsl */`varying vec3 vL,vN; varying float vT,vR; varying vec2 vU; uniform sampler2D tA; ${GLSL_RAUSCH} ${GLSL_NEBEL} ${GLSL_SONDE} uniform float uHim;
    void main(){ vec3 n=normalize(vN), V=normalize(uAuge-vL); if(dot(n,V)<0.) n=-n; vec3 lr=vR<.5?vec3(1,0,0):vR<1.5?vec3(0,1,0):vec3(0,0,1); float an=dot(uSpo,lr), av=dot(uVou,lr); vec3 t=texture2D(tA,vU*2.2).rgb; vec3 a=vec3(.56,.48,.40)*mix(1.,t.b*t.b*4.,.6)*(.95+.1*texture2D(tRausch,vU*.3).r);
      float o=3.35-vL.y; vec3 in_=-normalize(vec3(vL.x/7.,0.,vL.z/11.)); float vorn=max(dot(n,in_),0.); float fa=mix(.34,1.,vT); vec3 L=vec3(1.,.74,.51)*av*(1.9*exp(-max(o,0.)*1.5)+.34*exp(-max(o,0.)*.45))*(.55+.45*vorn)*fa+vec3(1.,.76,.54)*an*.36*(.35+.65*vorn)*fa+vec3(.10,.12,.15)*uHim*.14+vec3(1.,.42,.14)*uFeu*.05*vorn*step(vR,.5); float nv=max(dot(n,V),0.); gl_FragColor=vec4(a*L*(1.+.4*pow(1.-nv,3.)),1.); }` });
  for (const b of B) { const L = Math.abs(b.b - b.a), F = Math.max(6, Math.round(L / .155)); b.F = F; b.n = F * PF + 1; const g = new THREE.BufferGeometry(), n = b.n * R.length; b.P = new Float32Array(n * 3); b.N = new Float32Array(n * 3); const t = new Float32Array(n), ra = new Float32Array(n).fill(b.raum), uv = new Float32Array(n * 2), I = []; for (let i = 0; i < b.n; i++) for (let j = 0; j < R.length; j++) { const k = i * R.length + j; t[k] = .5 - .5 * Math.cos(i / PF * TAU); uv[k * 2] = i / PF * .30; uv[k * 2 + 1] = R[j]; if (i && j) { const p = k, q = k - R.length; I.push(q - 1, p - 1, p, q - 1, p, q); } }
    g.setAttribute('position', b.pa = new THREE.BufferAttribute(b.P, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', b.na = new THREE.BufferAttribute(b.N, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('tief', new THREE.BufferAttribute(t, 1)); g.setAttribute('raum', new THREE.BufferAttribute(ra, 1)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(I); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; W.gruppe.add(m); b.m = m; }
  const stelle = (b, auf) => { const L = Math.abs(b.b - b.a), d = Math.sign(b.b - b.a), zu = b.F * .019 + .04, len = misch(zu, L - .01, auf), tiefe = misch(.085, .046, auf), r = wuerfel(Math.round(b.a * 97)); const X = [], Z_ = []; for (let i = 0; i < b.n; i++) { const s = b.a + d * (.02 + len * i / (b.n - 1)), p = punkt(s), w = Math.cos(i / PF * TAU), e = tiefe * w * (1 + .25 * Math.sin(i * .37 + b.a)); X.push([p.x + p.nx * e * -1, p.z + p.nz * e * -1, p.nx, p.nz]); }
    for (let i = 0; i < b.n; i++) { const a = X[Math.max(0, i - 1)], c = X[Math.min(b.n - 1, i + 1)]; let nx = c[1] - a[1], nz = a[0] - c[0]; const l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l; if (nx * X[i][2] + nz * X[i][3] > 0) { nx = -nx; nz = -nz; } for (let j = 0; j < R.length; j++) { const k = (i * R.length + j) * 3, off = (1 - R[j] / TH) * .018 * Math.sin(i * .21 + b.a * 3); b.P[k] = X[i][0] - X[i][2] * off; b.P[k + 1] = R[j]; b.P[k + 2] = X[i][1] - X[i][3] * off; b.N[k] = nx; b.N[k + 1] = 0; b.N[k + 2] = nz; } } b.pa.needsUpdate = b.na.needsUpdate = true; };
  B.forEach(b => stelle(b, 0)); W.vorhang.bahnen = B; W.vorhang.mat = mat; W.vorhang.lauf = dt => { for (let k = 0; k < 3; k++) { const v = W.vorhang, d = v.ziel[k] - v.auf[k]; if (Math.abs(d) < 1e-4) continue; v.auf[k] += klemm(d, -dt / 2.6, dt / 2.6); const e = sanft(0, 1, v.auf[k]); B.filter(b => b.raum === k).forEach(b => stelle(b, e)); } };
}
export function stelleWohnung(W, k, e) { const s = SCHALEN[k], y = Y0 + e * STOCK, m = masstab(y + 1.6, s); W.gruppe.position.set(s.x, y + .012, s.z); W.gruppe.rotation.set(0, s.s < 0 ? Math.PI : 0, 0); W.gruppe.scale.set(m, 1, m); W.gruppe.updateMatrixWorld(true); W.umkehr = W.gruppe.matrixWorld.clone().invert(); WU.uDreh.value = s.s; W.ort = [k, e]; }

/* Badspiegel: echte Spiegelung an der Ebene x = SPX (nur wenn man davorsteht) */
const SPX = 1.418;
export function spiegle(W, S, zone) {
  const r = S.r, cam = S.cam, a = WU.uAuge.value, d = V3(0, 0, -1).applyQuaternion(cam.quaternion).transformDirection(W.umkehr); WU.uSpAn.value = 0; const z = W.spiegel ||= { k: new THREE.PerspectiveCamera(), t: new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, format: THREE.RGBFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, samples: 4 }), glas: W.gruppe.children.filter(m => m.name === 'spiegel'), d: new THREE.Group() }; z.t.texture.internalFormat = 'R11F_G11F_B10F';
  if (zone !== 3 || d.x > .55 || a.x < SPX + .02) return; const b = Math.round(S.bild.w * .6), h = Math.round(S.bild.h * .6); if (z.t.width !== b || z.t.height !== h) z.t.setSize(b, h);
  const M = W.gruppe.matrixWorld, auge = a.clone(); auge.x = 2 * SPX - a.x; const blick = V3(-d.x, d.y, d.z), hoch = V3(0, 1, 0).applyQuaternion(cam.quaternion).transformDirection(W.umkehr); hoch.x = -hoch.x;
  /* Kamera in Wohnungskoordinaten, links-rechts getauscht wird beim Nachschlagen */
  const k = z.k; k.matrixAutoUpdate = k.matrixWorldAutoUpdate = true; k.fov = S.fov; k.aspect = cam.aspect; k.near = .05; k.far = 900; k.updateProjectionMatrix(); k.up.copy(hoch); k.position.copy(auge); k.lookAt(auge.clone().add(blick)); k.updateMatrixWorld(); WU.uSpM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(k.projectionMatrix).multiply(k.matrixWorldInverse);
  const L = k.matrixWorld.clone().premultiply(M); k.matrixAutoUpdate = false; k.matrixWorldAutoUpdate = false; k.matrixWorld.copy(L); k.matrixWorldInverse.copy(L).invert();
  /* alles hinter dem Spiegel wegschneiden */
  const e = k.projectionMatrix.elements, pl = new THREE.Plane().setFromNormalAndCoplanarPoint(V3(1, 0, 0), V3(SPX + .004, 0, 0)).applyMatrix4(k.matrixWorldInverse.clone().multiply(M)), c4 = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), q = new THREE.Vector4((Math.sign(c4.x) + e[8]) / e[0], (Math.sign(c4.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); c4.multiplyScalar(2 / c4.dot(q)); e[2] = c4.x; e[6] = c4.y; e[10] = c4.z + 1; e[14] = c4.w;
  z.glas.forEach(m => m.visible = false); WU.uAuge.value.copy(auge); r.setRenderTarget(z.t); r.clear(); if (handy) { S.himmel.layers.enable(3); k.layers.set(3); } else k.layers.set(0); r.render(S.szene, k); r.clearDepth(); k.layers.enableAll(); r.render(W.szene, k); WU.uAuge.value.copy(a.x === auge.x ? auge : V3(2 * SPX - auge.x, auge.y, auge.z)); z.glas.forEach(m => m.visible = true); WU.tSp.value = z.t.texture; WU.uSpAn.value = 1;
}
