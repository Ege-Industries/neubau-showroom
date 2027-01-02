// Der Turm: zwei versetzte, weich gerundete Schalen, dazwischen der senkrechte Lichtspalt, dunkle Himmelsgärten
import { THREE, U, V3, klemm, misch, sanft, TAU, GRAD, wuerfel, GLSL_RAUSCH, GLSL_NEBEL, handy } from './kern.js';
import { Y0, STOCK, HX, HZ, KRONE, SCHALEN, SPITZE, umriss, welt, masstab, einzug, istGarten, stein, balkon } from './form.js';
import { land } from './stadt.js';

/* uEtage, uOffen: Schale * 100 + Etage (ab 0) */
export const TU = { uEtage: { value: -1 }, uGlanz: { value: 0 }, uOffen: { value: -1 }, uOffenT: { value: 0 }, uSpalt: { value: 1 } };
const SPZ = 10.6, SP = [V3(0, 0, SPZ), V3(0, 0, -SPZ)], HB = SCHALEN[1].dach + 3.5;   // die zwei Lichtklingen im Spalt
/* Gemeinsames Licht am Turm: Himmel, Spalt (senkrechte Linien), Fuß */
const GLSL_LICHT = /* glsl */`
uniform float uSpalt;
vec3 turmLicht(vec3 p, vec3 n){ vec3 L=saum(n)*(.62+.38*n.y)*1.75;
  for(int i=0;i<2;i++){ vec3 l=vec3(0.,clamp(p.y,3.,${HB.toFixed(1)}),i==0?${SPZ.toFixed(1)}:-${SPZ.toFixed(1)})-p; float d=length(l); l/=d; L+=vec3(1.,.70,.42)*uSpalt*max(dot(n,l)*.9+.1,0.)*6.4/(1.6+d)*exp(-d*.075)*step(d,40.); }
  float r=length(p.xz); L+=vec3(1.,.60,.30)*(.26+.24*max(-n.y,0.))*exp(-max(p.y,0.)/13.); L+=vec3(1.,.62,.33)*.10*(1.-smoothstep(0.,120.,p.y)); return L; }`;
const lichtU = {};
const VERT = `varying vec3 vW, vN; varying vec2 vU; varying vec2 vA; attribute vec2 art; void main(){ vA=art; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=mat3(modelMatrix)*normal; vU=uv; gl_Position=projectionMatrix*viewMatrix*w; }`;
/* Sammler für Dreiecke: Ort, Normale, uv, art */
class Form { constructor() { this.p = []; this.n = []; this.u = []; this.a = []; this.i = []; }
  get z() { return this.p.length / 3; }
  v(p, n, u = 0, v = 0, a = 0, b = 0) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.u.push(u, v); this.a.push(a, b); return this.z - 1; }
  q(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  geo() { const g = new THREE.BufferGeometry(); for (const [k, l, w] of [['position', this.p, 3], ['normal', this.n, 3], ['uv', this.u, 2], ['art', this.a, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(l, w)); g.setIndex(this.i); return g; }
  fremd(g, m) { const q = g.index ? g.toNonIndexed() : g; if (m) q.applyMatrix4(m); const b = this.z, P = q.attributes.position, N = q.attributes.normal; for (let i = 0; i < P.count; i++) { this.v([P.getX(i), P.getY(i), P.getZ(i)], [N.getX(i), N.getY(i), N.getZ(i)]); this.i.push(b + i); } return this; }
}
const richtung = (s, q) => [s.s * q.nx, 0, s.s * q.nz];

/* ---------- Materialien ---------- */
const steinMat = () => new THREE.ShaderMaterial({ uniforms: Object.assign({}, U, TU), side: THREE.DoubleSide, vertexShader: VERT, fragmentShader: /* glsl */`
  varying vec3 vW, vN; varying vec2 vU; varying vec2 vA; uniform float uEtage, uGlanz; ${GLSL_RAUSCH} ${GLSL_NEBEL} ${GLSL_LICHT}
  /* vU.y begrenzt: am Plattenrand rechnet die Kantenglättung sonst außerhalb der Fläche weiter, das gab weiße Striche */
  /* vA.x: 0 Wandschale, 1 Deckenkante (Stirn), 2 Untersicht, 3 Oberseite, 4 Lichtlinie.  vA.y: Schale*100+Etage */
  void main(){ vec3 n=normalize(vN), V=cameraPosition-vW; float D=length(V); V/=D; if(!gl_FrontFacing) n=-n;
    vec3 st=texture2D(tRausch,vU*vec2(.05,.05)).rgb, fein=texture2D(tRausch,vU*.7+vW.y*.1).rgb; vec3 a=mix(vec3(.76,.72,.655),vec3(.86,.83,.77),st.r)*(.90+.20*st.g*fein.r);
    float et=vA.y; float wahl=uGlanz*(1.-step(.5,abs(et-uEtage)));
    if(vA.x<.5){ /* große Platten mit Fugen, sanfte senkrechte Kannelur */ vec2 z=vU/vec2(1.55,4.2); vec2 w=max(fwidth(vU),1e-4); vec2 f=abs(fract(z)-.5)*vec2(1.55,4.2); vec2 k=(smoothstep(vec2(.775,2.1)-.018-w,vec2(.775,2.1)-.004,f))*clamp(1.2-w*3.,0.,1.); a*=1.-.5*max(k.x*.7,k.y); a*=.95+.10*h2(floor(z+.5)); }
    vec3 L=turmLicht(vW,n); 
    if(vA.x>.5&&vA.x<1.5) L+=vec3(1.,.74,.50)*(.30+.24*clamp(vU.y,0.,1.))*(1.+2.4*wahl);
    if(vA.x>1.5&&vA.x<2.5) L+=vec3(1.,.58,.28)*(.18+.75*exp(-max(vU.y,0.)*1.3))*(1.+1.8*wahl);
    if(vA.x>2.5&&vA.x<3.5) { a*=.75; L+=vec3(1.,.58,.28)*.55*exp(-max(vU.y,0.)*.9); }
    vec3 R=reflect(-V,n); float f=.03+.5*pow(1.-max(dot(n,V),0.),5.); vec3 c=a*L*1.22+saum(R)*f*.8;
    if(vA.x>3.5) c=vec3(1.,.66,.36)*(1.05+3.4*wahl)*mix(1.,.7,smoothstep(60.,500.,D));
    vec4 N=nebel(vW); gl_FragColor=vec4(c*N.a+N.rgb,1.); }` });
export const messingMat = () => new THREE.ShaderMaterial({ uniforms: Object.assign({}, U, TU), side: THREE.DoubleSide, vertexShader: VERT, fragmentShader: /* glsl */`
  varying vec3 vW, vN; varying vec2 vU; varying vec2 vA; ${GLSL_RAUSCH} ${GLSL_NEBEL} ${GLSL_LICHT}
  void main(){ vec3 n=normalize(vN), V=normalize(cameraPosition-vW); if(!gl_FrontFacing) n=-n; vec3 R=reflect(-V,n); float f=pow(1.-max(dot(n,V),0.),5.); vec3 F=mix(vec3(.46,.35,.225),vec3(1.),f);
    vec3 c=F*(saum(R)*1.3+turmLicht(vW,normalize(n+R*.6))*.26+vec3(1.,.58,.28)*.045); vec4 N=nebel(vW); gl_FragColor=vec4(c*N.a+N.rgb,1.); }` });

const GLSL_RAUM = /* glsl */`
/* Blick in einen gedachten Raum: x entlang der Fassade, y Höhe, t Tiefe (Meter) */
vec3 raumBlick(vec2 p, vec3 d, vec3 s, float samen, out float tief){ /* p: Ort auf der Scheibe im Raum (0..s.x, 0..s.y) */
  vec3 iv=1./d; float tx=((d.x>0.?s.x:0.)-p.x)*iv.x, ty=((d.y>0.?s.y:0.)-p.y)*iv.y, tz=s.z*iv.z; float t=min(min(tx,ty),tz); vec3 q=vec3(p,0.)+d*t; tief=t; vec3 r=h23(vec2(samen*53.,samen*19.)); vec3 c; 
  vec3 putz=mix(vec3(.62,.55,.46),vec3(.72,.67,.60),r.x), holz=mix(vec3(.20,.105,.055),vec3(.34,.21,.12),r.y);
  float ob=q.y/s.y; 
  if(t==ty&&d.y>0.){ vec2 m=q.xz-s.xz*.5; float art=fract(samen*7.31+r.z), g=0., k=0.;
    if(art<.26){ float e=length(m/vec2(s.x*.36,s.z*.34)); g=smoothstep(.045,0.,abs(e-.82)); k=exp(-abs(e-.82)*7.); }
    else if(art<.52){ vec2 b=abs(m)-vec2(s.x*.5,s.z*.5)+.42; float e=max(b.x,b.y); g=smoothstep(.06,0.,abs(e))*.8; k=exp(-abs(e)*2.6); }
    else if(art<.76){ vec2 v=m/1.15, f=fract(v+.5)-.5; float e=length(f)*1.15; g=smoothstep(.085,.06,e)*step(abs(v.x),2.)*step(abs(v.y),1.6)*1.1; k=.35*exp(-e*3.); }
    else { float e=max(abs(m.y+.4)-.035,abs(m.x)-1.05); g=smoothstep(.03,0.,e); k=exp(-max(e,0.)*2.4); }
    c=putz*(.60+.55*k)+vec3(1.,.80,.56)*g*3.; return c; }
  if(t==ty){ float br=abs(fract(q.x/.18+.37*floor(q.z/1.4))-.5); c=mix(vec3(.42,.32,.22),vec3(.52,.42,.31),h2(floor(vec2(q.x/.18,q.z/1.4))+samen))*(.55+.35*smoothstep(0.,1.5,q.z)); vec2 u=(q.xz-s.xz*vec2(.5,.45))/vec2(1.9,1.4); c=mix(c,vec3(.50,.46,.40)*(.5+.4*r.z),smoothstep(1.02,.98,length(u))); return c*.9; }
  if(t==tz){ float art=r.z; c=mix(putz,holz*(.8+.35*step(.5,fract(q.x/.24))),step(.45,art)*step(abs(q.x/s.x-.5+(r.x-.5)*.3),.27)); c*=.55+.75*smoothstep(0.,1.,ob)+.5*exp(-abs(ob-1.)*6.); 
    vec2 u=vec2(q.x-s.x*(.24+.5*r.y),q.y-1.55); float b=max(abs(u.x)-.62,abs(u.y)-.42); if(art<.45) c=mix(c,mix(vec3(.24,.12,.07),vec3(.10,.14,.20),r.x)*(1.+.6*sin(u.x*7.+u.y*5.)),step(b,0.)); 
    float tu=step(abs(q.x-s.x*.86),.46)*step(q.y,2.3); c=mix(c,vec3(.10,.075,.06),tu*step(.35,r.x)); return c; }
  c=mix(putz,holz,step(.72,r.y))*(.55+.6*ob)*(1.-.25*q.z/s.z); return c; }
/* Möbel und Menschen als Schattenrisse in einer Ebene */
vec4 moebel(vec2 p, vec3 d, float z, float samen, float sx){ vec3 q=vec3(p,0.)+d*(z/d.z); vec3 r=h23(vec2(samen*11.3,z*7.1)); float x=q.x-sx*(.3+.4*r.x), y=q.y; if(q.x<0.1||q.x>sx-.1||y<0.||y>3.3) return vec4(0);
  vec3 stoff=mix(vec3(.55,.46,.36),mix(vec3(.18,.20,.24),vec3(.42,.20,.10),r.y),step(.55,r.z)); float a=0.; vec3 c=stoff;
  if(r.z<.62){ float s=max(abs(x)-1.15,abs(y-.36)-.34); s=min(s,max(abs(x)-1.02,abs(y-.62)-.2)); a=step(s,0.); c*=.45+.7*smoothstep(0.,.8,y); }
  else { float s=max(abs(x)-.85,abs(y-.74)-.03); s=min(s,max(abs(abs(x)-.6)-.04,abs(y-.37)-.37)); s=min(s,max(abs(abs(x)-.95)-.20,abs(y-.47)-.03)); s=min(s,max(abs(abs(x)-1.13)-.02,abs(y-.66)-.22)); a=step(s,0.); c=vec3(.22,.13,.08); }
  float lx=x-1.55*(r.y>.5?1.:-1.); float w3=fract(samen*13.7+z); 
  if(w3<.38){ /* Pflanze */ float a1=atan(lx,y-.9), rr=length(vec2(lx,(y-1.25)*.75)); float bl=step(rr,.42+.20*sin(a1*7.+samen*40.)*sin(a1*11.+z)); if(bl>.5&&y>.5){ return vec4(vec3(.055,.085,.035)*(.6+.9*y/2.),1.); } if(max(abs(lx)-.2,abs(y-.24)-.24)<0.) return vec4(.42,.38,.32,1.); return vec4(c,a); }
  if(w3<.62){ /* Hängeleuchten */ float hx=abs(abs(x)-.42); float kug=length(vec2(hx,y-2.15)); if(kug<.14) return vec4(vec3(1.,.74,.44)*2.8,1.); if(hx<.012&&y>2.2) return vec4(.07,.06,.05,1.); return vec4(c,a); }
  float l=max(abs(lx)-.24-.1*(1.7-y)*.4,abs(y-1.62)-.17); if(l<0.){ a=1.; c=vec3(1.,.74,.44)*2.6; } else if(max(abs(lx)-.015,abs(y-.8)-.8)<0.){ a=1.; c=vec3(.08,.06,.05); }
  return vec4(c,a); }`;
const RAUMB = 5.33;
const glasMat = um => new THREE.ShaderMaterial({ uniforms: Object.assign({}, U, TU), transparent: true, side: THREE.DoubleSide, vertexShader: VERT, fragmentShader: /* glsl */`
  varying vec3 vW, vN; varying vec2 vU; varying vec2 vA; uniform float uEtage, uGlanz, uOffen, uOffenT; ${GLSL_RAUSCH} ${GLSL_NEBEL} ${GLSL_LICHT} ${GLSL_RAUM}
  void main(){ float e=vA.y; bool offen=abs(e-uOffen)<.5; if(offen&&uOffenT>.995) discard;
    vec3 n=normalize(vN), D=vW-cameraPosition; float dist=length(D); D/=dist; vec3 T=normalize(vec3(n.z,0.,-n.x)); float h=vU.y*4.2;
    vec3 d=vec3(dot(D,T),D.y,max(-dot(D,n),.02)); float ct=max(-dot(D,n),0.); vec3 R=reflect(D,n); float f=.045+.95*pow(1.-ct,5.); vec3 glanz=saum(R)*(f*1.15+.02); vec3 innen=vec3(0.);
    if(vA.x>.5){ /* Himmelsgarten: dunkle Rückwand, kleines Licht an Boden und Decke */ innen=vec3(.030,.030,.032)+vec3(1.,.56,.26)*(.10*exp(-h*.8)+.03); innen*=.6+.4*step(.1,abs(fract(vU.x/1.4)-.5)); }
    else {
    float ZR=${(um / 12).toFixed(5)}, za=vU.x/ZR, zi=floor(za), zx=fract(za)*ZR; float samen=h2(vec2(zi+3.,e*1.7+3.)); vec3 rz=h23(vec2(zi+e*13.,e+.5));
    float tf; vec3 s=vec3(ZR,3.56,5.6); float hi=h-.02;
    /* wenige, ruhige Lichtstufen: aus, gedimmt, warm, hell */ float stufe=rz.x<.34?.03:rz.x<.58?.42:rz.x<.88?1.25:2.0; vec3 ton=rz.y<.7?vec3(1.,.58,.27):vec3(1.,.69,.40); float hell=stufe*(1.+1.1*uGlanz*(1.-step(.5,abs(e-uEtage))));
    float fern=smoothstep(110.,300.,dist); 
    if(h<3.56){ if(fern<.99){ innen=raumBlick(vec2(zx,hi),d,s,samen,tf); for(int i=2;i>=1;i--){ float z=float(i)*1.7-.5+rz.z; if(z/d.z<tf+.01){ vec4 m=moebel(vec2(zx,hi),d,z,samen+float(i),ZR); innen=mix(innen,m.rgb,m.a); } } }
      innen=mix(innen,vec3(.56,.47,.36)*(.62+.20*h),fern*.9); innen*=ton*hell*1.35;
      float vo=step(.50,rz.z); float fa=mix(.80+.20*sin(vU.x*26.),.85,fern); float br=mix(.10,.5,rz.y); innen=mix(innen,ton*vec3(.62,.56,.48)*fa*(.05+hell*.60)*(.72+.35*h/3.4),vo*smoothstep(br+.02,br,min(fract(za),1.-fract(za)))*.9); }
    else innen=vec3(.035,.031,.027); }
    vec3 c=innen*(1.-f)*.92+glanz; vec4 N=nebel(vW); float a=1.; if(offen){ a=mix(1.,clamp(f*1.1,0.,1.),uOffenT); c=mix(c,glanz/max(a,.05),uOffenT); } gl_FragColor=vec4(c*N.a+N.rgb,a); }` });
/* Brüstungen: fast unsichtbares Glas mit Spiegelung am Rand */
const bruestungMat = () => new THREE.ShaderMaterial({ uniforms: Object.assign({}, U, TU), transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: VERT, fragmentShader: /* glsl */`varying vec3 vW, vN; varying vec2 vU; ${GLSL_RAUSCH} ${GLSL_NEBEL}
  uniform float uOffen,uOffenT; void main(){ if(uOffenT>.5&&abs((vW.x<0.?0.:100.)+floor((vW.y-${Y0.toFixed(1)})/${STOCK.toFixed(1)})-uOffen)<.5) discard; vec3 n=normalize(vN), D=vW-cameraPosition; float dist=length(D); D/=dist; if(dot(D,n)>0.) n=-n; float ct=max(-dot(D,n),0.), f=.05+.95*pow(1.-ct,5.); float fern=smoothstep(60.,420.,dist); vec3 g=saum(reflect(D,n))*1.25; float a=mix(f,.16,fern*.8); float k=smoothstep(.93,.97,vU.y); vec3 c=mix(g,vec3(.30,.24,.17)*.55,k); a=max(a*.95,k*.85); vec4 N=nebel(vW); gl_FragColor=vec4(c*N.a+N.rgb,a); }` });
const klingeMat = () => new THREE.ShaderMaterial({ uniforms: Object.assign({}, U, TU), vertexShader: VERT, fragmentShader: /* glsl */`varying vec3 vW, vN; varying vec2 vU; ${GLSL_RAUSCH} ${GLSL_NEBEL} uniform float uSpalt;
  void main(){ vec3 n=normalize(vN), V=normalize(cameraPosition-vW); float c=max(dot(n,V),0.); float et=abs(fract((vW.y-${Y0.toFixed(1)})/4.2+.5)-.5)*4.2; float w=fwidth(vW.y); float fuge=mix(1.,smoothstep(.03,.07+w,et),clamp(1.-w*1.2,0.,1.)*.55);
    float h=vW.y/${HB.toFixed(1)}; float eh=fract((vW.y-${Y0.toFixed(1)})/${STOCK.toFixed(1)}); float pod=mix(.6,smoothstep(.0,.10,eh)*smoothstep(1.,.55,eh),clamp(1.-w*.9,0.,1.)); /* je Etage ein weicher Lichtverlauf von unten nach oben */ vec3 k=mix(vec3(1.,.52,.20),vec3(1.,.74,.45),c)*(.98+2.0*c*c)*(.72+.42*pod)*(1.12-.34*smoothstep(0.,.95,h))*(1.-.75*smoothstep(.90,1.,h))*fuge; vec4 N=nebel(vW); gl_FragColor=vec4(k*uSpalt*mix(N.a,1.,.3)+N.rgb*.5,1.); }` });

/* ---------- Bau ---------- */
export function baueTurm() {
  const g = new THREE.Group(), S = handy ? 72 : 112, UM = umriss(S), um = UM.um, st = new Form(), gl = new Form(), br = new Form(), me = new Form(), gaerten = [];
  SCHALEN.forEach((s, k) => {
    /* Deckenplatten mit Balkonen */
    const platte = (y, e, hoehe = .46, tiefe = 1, led = 1) => { const A = []; for (let i = 0; i <= S; i++) { const q = UM[i], b = (.34 + (balkon(q) - .34) * tiefe) * (1 - stein(q)) + .2 * stein(q), n = richtung(s, q), code = k * 100 + e, o = welt(s, q, y, b), u = welt(s, q, y, b), in_ = welt(s, q, y, -.5); u[1] -= hoehe; const in2 = [in_[0], y - hoehe, in_[2]];
        const l1 = welt(s, q, y, b - .10), l2 = welt(s, q, y, b - .19); l1[1] = l2[1] = y - hoehe - .012;
        A.push([st.v(in_, [0, 1, 0], q.u, 0, 3, code), st.v(o, [0, 1, 0], q.u, b + .5, 3, code), st.v(o, n, q.u, 1, 1, code), st.v(u, n, q.u, 0, 1, code), st.v(u, [0, -1, 0], q.u, b, 2, code - 1), st.v(in2, [0, -1, 0], q.u, 0, 2, code - 1), st.v(l1, [0, -1, 0], q.u, 0, 4, code - 1), st.v(l2, [0, -1, 0], q.u, 1, 4, code - 1)]);
        if (i) { const a = A[i - 1], c = A[i]; st.q(a[0], a[1], c[1], c[0]); st.q(a[2], a[3], c[3], c[2]); st.q(a[4], a[5], c[5], c[4]); if (led && stein(q) < .5) st.q(a[6], a[7], c[7], c[6]); } } };
    for (let e = 0; e <= s.n; e++) { const mitten = s.garten.includes(e - 1); if (!mitten) platte(Y0 + e * STOCK, e); }
    for (const t of [.42, .72, .93]) platte(s.dach + KRONE * t, s.n + 1, .30, 0, 1);
    /* Glas und Brüstungen */
    const glasring = (y0, y1, code, art, off) => { let v = null; for (let i = 0; i <= S; i++) { const q = UM[i], n = richtung(s, q), a = gl.v(welt(s, q, y0, off), n, q.u, 0, art, code), b = gl.v(welt(s, q, y1, off), n, q.u, (y1 - y0) / 4.2, art, code); if (v) gl.q(v[0], a, b, v[1]); v = [a, b]; } };
    for (let e = 0; e < s.n; e++) { const y = Y0 + e * STOCK; if (s.garten.includes(e)) { glasring(y, y + 2 * STOCK - .5, k * 100 + e, 1, -4.2); gaerten.push({ s, k, y, e }); for (const [yy, ny, t] of [[y + .02, 1, 3], [y + 2 * STOCK - .46, -1, 2]]) { const m = st.v([s.x, yy, s.z], [0, ny, 0], 0, 4, t, -9); let v = -1; for (let i = 0; i <= S; i++) { const a = st.v(welt(s, UM[i], yy, -.4), [0, ny, 0], UM[i].u, ny > 0 ? 1.5 : 2.2, t, -9); if (i) st.i.push(m, v, a); v = a; } } } else if (!istGarten(s, e)) glasring(y, y + STOCK, k * 100 + e, 0, 0);
      if (e && !s.garten.includes(e - 1)) { let v = null; for (let i = 0; i <= S; i++) { const q = UM[i]; if (balkon(q) < 1.1) { v = null; continue; } const b = balkon(q) - .09, n = richtung(s, q), a = br.v(welt(s, q, y, b), n, q.u, 0), c = br.v([welt(s, q, y, b)[0], y + 1.08, welt(s, q, y, b)[2]], n, q.u, 1); if (v) br.q(v[0], a, c, v[1]); v = [a, c]; } } }
    { let v = null; const K = 7; for (let j = 0; j < K; j++) { const y0 = s.dach + KRONE * j / K, y1 = s.dach + KRONE * (j + 1) / K; for (let i = 0; i <= S; i++) { const q = UM[i], n = richtung(s, q), a = gl.v(welt(s, q, y0), n, q.u, .2 + j / K * .4, 0, k * 100 + 60), b = gl.v(welt(s, q, y1), n, q.u, .2 + (j + 1) / K * .4, 0, k * 100 + 60); if (i) gl.q(v[0], a, b, v[1]); v = [a, b]; } } }
    { const m = st.v([s.x, s.hoch, s.z], [0, 1, 0], 0, 3, 3, -9); let v = -1; for (let i = 0; i <= S; i++) { const q = UM[i], a = st.v(welt(s, q, s.hoch), [0, 1, 0], q.u, 3, 3, -9); if (i) st.i.push(m, v, a); v = a; } }
    /* Steinschale zur Spaltseite, läuft ohne Unterbrechung über die Himmelsgärten */
    const NY = handy ? 46 : 80, breit = UM.filter((q, i) => i < S && stein(q) > .5).sort((a, b) => (a.u > um / 2 ? a.u - um : a.u) - (b.u > um / 2 ? b.u - um : b.u)); let vor = null;
    for (let j = 0; j <= NY; j++) { const y = misch(.3, s.hoch, j / NY), z = breit.map((q, i) => { const rand = Math.min(i, breit.length - 1 - i) / 3, o = .62 - .30 * Math.max(0, 1 - rand), u = q.u > um / 2 ? q.u - um : q.u; return st.v(welt(s, q, y, o), richtung(s, q), u, y - Y0, 0, -9); }); if (vor) for (let i = 0; i < z.length - 1; i++) st.q(vor[i], vor[i + 1], z[i + 1], z[i]);
      const kanten = [[0, 1], [breit.length - 1, -1]].map(([i, d]) => { const q = breit[i], n = richtung(s, q), t = [n[2] * d, 0, -n[0] * d].map(v => -v); return [st.v(welt(s, q, y, .32), t, 0, y - Y0, 0, -9), st.v(welt(s, q, y, -.34), t, .6, y - Y0, 0, -9)]; }); if (vor) kanten.forEach((a, i) => st.q(vor.kanten[i][0], vor.kanten[i][1], a[1], a[0])); vor = z; vor.kanten = kanten; }
    /* tiefe Seitenwände nur in den Himmelsgärten */
    for (const e of s.garten) { const y0 = Y0 + e * STOCK, y1 = y0 + 2 * STOCK - .4; [[0, 1], [breit.length - 1, -1]].forEach(([i, d]) => { const q = breit[i], n = richtung(s, q), t = [-n[2] * d, 0, n[0] * d], P = [[y0, .32], [y1, .32], [y1, -4.4], [y0, -4.4]].map(([y, a]) => st.v(welt(s, q, y, a), t, a, y - Y0, 0, -9)); st.q(...P); }); }
    /* Sprossen */
    const SPR = 42, UQ = umriss(SPR * 2), N = handy ? 16 : 30; for (let m = 0; m < SPR; m++) { const q = UQ[m * 2 + 1]; if (stein(q) > .3) continue; const t = [q.nz * .035, -q.nx * .035]; for (let e = 0; e < s.n + 2; e++) { if (istGarten(s, e)) continue; const y0 = Y0 + e * STOCK, y1 = Math.min(s.hoch - .3, y0 + STOCK - (e < s.n ? .4 : 0)), K = e < s.n ? 1 : 3; let v = null; for (let j = 0; j <= K; j++) { const y = misch(y0, y1, j / K), P = [[-1, -.04], [-1, .13], [1, .13], [1, -.04]].map(([a, o]) => welt(s, { x: q.x + t[0] * a, z: q.z + t[1] * a, nx: q.nx, nz: q.nz }, y, o)), nn = [[q.nz * -1, q.nx], [q.nx, q.nz], [q.nz, -q.nx]].map(r => [s.s * r[0], 0, s.s * r[1]]); const z = []; for (let i = 0; i < 3; i++) z.push(me.v(P[i], nn[i]), me.v(P[i + 1], nn[i])); if (v) for (let i = 0; i < 3; i++) me.q(v[i * 2], v[i * 2 + 1], z[i * 2 + 1], z[i * 2]); v = z; } } }
  });
  const stein_ = steinMat(), messing = messingMat(), glas = new THREE.Mesh(gl.geo(), glasMat(um)), bruest = new THREE.Mesh(br.geo(), bruestungMat()); glas.renderOrder = 2; bruest.renderOrder = 4; g.add(new THREE.Mesh(st.geo(), stein_), new THREE.Mesh(me.geo(), messing), glas, bruest);
  /* Lichtklingen im Spalt und ihre Stege */
  const kl = new Form(), F = 20; for (const c of SP) { let v = null; const NY = 60; for (let j = 0; j <= NY; j++) { const y = misch(.7, HB, j / NY), q = Math.sqrt(Math.max(.002, 1 - Math.pow(Math.max(0, (j / NY - .93) / .07), 2))), z = []; for (let i = 0; i <= F; i++) { const a = i / F * TAU, x = Math.sin(a) * .80 * q, zz = Math.cos(a) * 1.7 * q, l = Math.hypot(Math.sin(a) / .80, Math.cos(a) / 1.7); z.push(kl.v([c.x + x, y, c.z + zz], [Math.sin(a) / .80 / l, 0, Math.cos(a) / 1.7 / l], i, y)); } if (v) for (let i = 0; i < F; i++) kl.q(v[i], v[i + 1], z[i + 1], z[i]); v = z; } }
  const klinge = new THREE.Mesh(kl.geo(), klingeMat()); g.add(klinge);
  const stege = new Form(); for (let e = 1; e <= SCHALEN[1].n; e += 1) for (const c of SP) stege.fremd(new THREE.BoxGeometry(5.4, .16, .5), new THREE.Matrix4().makeTranslation(0, Y0 + e * STOCK - .2, c.z - Math.sign(c.z) * 2.6)); g.add(new THREE.Mesh(stege.geo(), messing));
  const schein = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms: Object.assign({}, U, TU), transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending, vertexShader: `varying vec2 vU; void main(){ vU=uv*2.-1.; vec3 r=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0])); vec3 p=vec3(0.,${(HB * .52).toFixed(1)},0.)+normalize(vec3(cameraPosition.x,0.,cameraPosition.z))*13.5+r*vU.x*30.*.5*2.+vec3(0.,vU.y*${(HB * .62).toFixed(1)},0.); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`, fragmentShader: `varying vec2 vU; uniform float uSpalt; void main(){ float x=abs(vU.x), y=abs(vU.y); float a=(exp(-x*9.)*.085+exp(-x*3.2)*.034)*smoothstep(1.,.62,y)*smoothstep(1.,.6,x); gl_FragColor=vec4(vec3(1.,.70,.42)*a*uSpalt,1.); }` })); schein.renderOrder = 6; g.add(schein);
  baueHalle(g, messing); baueGaerten(g, gaerten);
  g.traverse(o => { o.frustumCulled = false; }); g.userData = { glas, messing, stein: stein_, schein, klinge, UM }; return g;
}
/* Himmelsgärten: Pflanztröge am Rand, Bäume, kleine Lichter */
function baueGaerten(g, orte) {
  const r = wuerfel(404), B = []; for (const o of orte) { const N = handy ? 12 : 18, U2 = umriss(N); for (let i = 0; i < N; i++) { const q = U2[i]; if (stein(q) > .2) continue; const [x, , z] = welt(o.s, q, o.y, r.von(-2.6, -.5)); B.push([x, z, r() * TAU, r.von(.62, .92), o.y + .25]); if (r() < .8) { const [x2, , z2] = welt(o.s, U2[i], o.y, r.von(-.6, .7)); B.push([x2 + r.von(-1, 1), z2 + r.von(-1, 1), r() * TAU, r.von(.22, .34), o.y - .2]); } } }
  const f = baumForm(handy ? 40 : 90), a = new Float32Array(B.length * 4), h = new Float32Array(B.length), z = new Float32Array(B.length); B.forEach((b, i) => { a.set(b.slice(0, 4), i * 4); h[i] = b[4]; z[i] = r(); }); f.setAttribute('iOrt', new THREE.InstancedBufferAttribute(a, 4)); f.setAttribute('iZ', new THREE.InstancedBufferAttribute(z, 1)); f.setAttribute('iY', new THREE.InstancedBufferAttribute(h, 1)); f.instanceCount = B.length; g.add(new THREE.Mesh(f, baumMat()));
}
/* Eingangshalle: Glas zurückgesetzt, Kerne aus Holz, rundes Vordach */
function baueHalle(g, messing) {
  const H = new Form(), G = new Form(), M = new Form(), N = handy ? 64 : 120, K = umriss(N, 3.3, 6.4, 3), C = umriss(N), DX = umriss(N, 20.5, 18.2, 2.5);
  const ring = (F, s, l, y0, y1, aus, art, c = 1) => { let v = null; l.forEach(q => { const n = richtung(s, q), x = s.x + s.s * (q.x + q.nx * aus), z = s.z + s.s * (q.z + q.nz * aus), a = F.v([x, y0, z], n, q.u, 0, art), b = F.v([x, y1, z], n, q.u, y1 - y0, art); if (v) F.q(v[0], a, b, v[1]); v = [a, b]; }); };
  for (const s of SCHALEN) { ring(H, s, K, .68, Y0, 0, 0); ring(G, s, C, .68, Y0 - .4, -1.7, 0); for (let i = 0; i < N; i += handy ? 3 : 4) { const q = C[i], m = new THREE.Matrix4().makeRotationY(Math.atan2(s.s * q.nx, s.s * q.nz)).setPosition(s.x + s.s * (q.x - q.nx * 1.7), Y0 / 2, s.z + s.s * (q.z - q.nz * 1.7)); M.fremd(new THREE.BoxGeometry(.09, Y0, .32), m); } }
  /* Vordach: Scheibe mit weicher Kante um beide Schalen */
  const m0 = { x: 0, z: 0, s: 1 }, yo = Y0 - .15, yu = Y0 - .62; const pr = [[-9, yo, 0, 1, 3], [-.25, yo, 0, 1, 3], [0, yo - .2, 1, 0, 1], [-.25, yu, 0, -1, 2], [-20, yu, 0, -1, 2]]; let v = null; DX.forEach(q => { const z = pr.map(([o, y, a, b, t]) => { const k = o < -15 ? 0 : 1; return H.v([(q.x + q.nx * o) * k, y, (q.z + q.nz * o) * k], [q.nx * a, b, q.nz * a], q.u, -o, t); }); if (v) for (let i = 0; i < pr.length - 1; i++) H.q(v[i], v[i + 1], z[i + 1], z[i]); v = z; });
  g.add(new THREE.Mesh(M.geo(), messing), new THREE.Mesh(H.geo(), new THREE.ShaderMaterial({ uniforms: Object.assign({}, U, TU), side: THREE.DoubleSide, vertexShader: VERT, fragmentShader: /* glsl */`varying vec3 vW, vN; varying vec2 vU; varying vec2 vA; ${GLSL_RAUSCH} ${GLSL_NEBEL} ${GLSL_LICHT}
    void main(){ vec3 n=normalize(vN), V=normalize(cameraPosition-vW); if(!gl_FrontFacing) n=-n; vec3 c; float t=vA.x;
      if(t<.5){ /* Holzlamellen mit Streiflicht von oben und unten, Aufzugtüren */ float w=fwidth(vU.x)*9.; float s=vU.x*9.; float l=mix(.5+.5*sin(s*6.2832),.5,clamp(w*.9,0.,1.)); float y=vU.y; vec3 a=mix(vec3(.20,.105,.052),vec3(.42,.25,.135),.45+.55*texture2D(tRausch,vec2(floor(s)*.13,y*.05)).r)*(.45+.75*l); c=a*vec3(1.,.70,.42)*(1.0+2.6*exp(-(11.3-y)*.42)+1.5*exp(-y*.55)); float tu=step(abs(fract(vU.x/4.4)-.5),.15)*step(y,3.1); float sp=smoothstep(.012,.02,abs(fract(vU.x/4.4)-.5)); c=mix(c,vec3(.62,.44,.24)*(.7+.5*y/3.)*sp,tu); }
      else if(t<1.5){ c=vec3(.66,.60,.51)*(turmLicht(vW,n)+vec3(1.,.64,.34)*.55); }
      else if(t<2.5){ float r=length(vW.xz*vec2(.9,1.)); float k=smoothstep(.16,.0,abs(vU.y-1.2))+smoothstep(.10,.0,abs(vU.y-3.4)); c=vec3(.62,.50,.37)*vec3(1.,.70,.42)*(.62+1.0*exp(-abs(vU.y-1.2)*1.1)+.6*exp(-abs(vU.y-3.4)*1.3))+vec3(1.,.72,.44)*k*3.2; }
      else c=vec3(.40,.37,.32)*(turmLicht(vW,n)+vec3(1.,.6,.3)*.10);
      vec4 N=nebel(vW); gl_FragColor=vec4(c*N.a+N.rgb,1.); }` })));
  const gm = new THREE.Mesh(G.geo(), bruestungMat()); gm.material.fragmentShader = gm.material.fragmentShader.replace('float k=smoothstep(.93,.97,vU.y);', 'float k=0.;'); gm.renderOrder = 1; g.add(gm);
}

/* ---------- Vorplatz, Bäume, Licht am Boden ---------- */
export function baueVorplatz() {
  const g = new THREE.Group(), r = wuerfel(77);
  const platz = new THREE.ShaderMaterial({ uniforms: Object.assign({ tNah: U.tNah }, U, TU), vertexShader: VERT, side: THREE.DoubleSide, fragmentShader: /* glsl */`varying vec3 vW, vN; varying vec2 vU; uniform sampler2D tNah; ${GLSL_RAUSCH} ${GLSL_NEBEL} ${GLSL_LICHT}
    void main(){ vec3 n=normalize(vN), V=normalize(cameraPosition-vW); if(!gl_FrontFacing) n=-n; float r=length(vW.xz), a=atan(vW.x,vW.z); vec3 c; vec3 ra=texture2D(tRausch,vW.xz*.11).rgb, rb=texture2D(tRausch,vW.xz*.7).rgb;
      if(n.y>.5){ float rf=max(fwidth(r),.002), ring=1.-smoothstep(.02,.03+rf,abs(fract(r/1.5)-.5)*1.5)*clamp(1.-rf*1.4,0.,1.)*.0; float fr=smoothstep(.0,.02+rf,abs(fract(r/1.5)-.5)*1.5-.0); float nr=floor(r/1.5)+.5, k=floor(nr*1.5*6.2832/1.4), ab=fract(a/6.2832*k+.5*mod(floor(r/1.5),2.)); float fa=smoothstep(0.,.02+rf,min(ab,1.-ab)*1.4); float z=h2(vec2(floor(a/6.2832*k+.5*mod(floor(r/1.5),2.)),floor(r/1.5)));
        vec3 al=mix(vec3(.15,.135,.12),vec3(.25,.225,.19),z*.7+ra.r*.3)*(.85+.3*rb.g)*mix(1.,mix(.6,1.,min(fa,smoothstep(0.,.02+rf,min(fract(r/1.5),1.-fract(r/1.5))*1.5))),clamp(1.3-rf*4.,0.,1.));
        vec3 L=turmLicht(vW,n)*.55+vec3(1.,.70,.42)*(1.5*exp(-max(r-11.,0.)/5.)+.32*exp(-max(r-14.,0.)/17.))+vec3(1.,.5,.2)*pow(texture2D(tNah,vW.xz/1000.+.5).a,2.)*2.6; 
        float f=.03+.6*pow(1.-max(dot(n,V),0.),5.); float nass=smoothstep(.35,.7,ra.g); vec3 R=reflect(-V,n); float hit=max(0.,dot(normalize(R.xz+1e-4),-normalize(vW.xz+1e-4))); vec3 sp=mix(saum(R),vec3(1.,.66,.36)*1.1,pow(hit,24.)*smoothstep(.9,.2,R.y)*exp(-r/60.)); c=al*L+sp*f*(.35+.65*nass); }
      else { float s=fract(vW.y*5.+.02); c=vec3(.3,.27,.23)*turmLicht(vW,n)*.6+vec3(1.,.66,.34)*2.2*smoothstep(.12,.0,abs(vU.y-.82)); }
      vec4 N=nebel(vW); gl_FragColor=vec4(c*N.a+N.rgb,1.); }` });
  const stufe = (r, y, h) => { const k = new THREE.CircleGeometry(r, 128); k.rotateX(-Math.PI / 2); k.translate(0, y, 0); g.add(new THREE.Mesh(k, platz)); const w = new THREE.CylinderGeometry(r, r, h, 128, 1, true); w.translate(0, y - h / 2, 0); g.add(new THREE.Mesh(w, platz)); };
  stufe(46, .08, .2); stufe(24.5, .28, .2); stufe(23.5, .48, .2); stufe(22.5, .68, .22);
  /* Bäume */
  const baum = baumForm(handy ? 70 : 150), orte = []; for (let i = 0; i < 900 && orte.length < (handy ? 90 : 170); i++) { const a = r() * TAU, d = r.von(54, 148), x = Math.sin(a) * d, z = Math.cos(a) * d; if (land(x, z) < 15 || Math.abs(land(x, z) - 30) < 11) continue; if (orte.some(o => Math.hypot(o[0] - x, o[1] - z) < 7.5)) continue; orte.push([x, z]); }
  const q = new Float32Array(orte.length * 4), q2 = new Float32Array(orte.length); orte.forEach((o, i) => { q.set([o[0], o[1], r() * TAU, r.von(.75, 1.3)], i * 4); q2[i] = r(); }); baum.setAttribute('iOrt', new THREE.InstancedBufferAttribute(q, 4)); baum.setAttribute('iY', new THREE.InstancedBufferAttribute(new Float32Array(orte.length), 1)); baum.setAttribute('iZ', new THREE.InstancedBufferAttribute(q2, 1)); baum.instanceCount = orte.length;
  g.add(new THREE.Mesh(baum, baumMat())); g.traverse(o => o.frustumCulled = false); g.userData.baeume = orte; return g;
}
function baumForm(n) {
  const r = wuerfel(5), pos = [], nor = [], uv = [], art = []; const quad = (c, a, b, n) => { const p = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]; for (const [s, t] of p) { pos.push(c[0] + a[0] * s + b[0] * t, c[1] + a[1] * s + b[1] * t, c[2] + a[2] * s + b[2] * t); nor.push(...n); uv.push(s * .5 + .5, t * .5 + .5); art.push(1); } };
  const ast = (a, b, r0, r1) => { const S = 6; for (let i = 0; i < S; i++) { const w = i / S * TAU, v = (i + 1) / S * TAU; const p = (c, r, w) => [c[0] + Math.cos(w) * r, c[1], c[2] + Math.sin(w) * r]; for (const [c, r2, k] of [[a, r0, w], [b, r1, w], [b, r1, v], [a, r0, w], [b, r1, v], [a, r0, v]]) { pos.push(...p(c, r2, k)); nor.push(Math.cos(k), 0, Math.sin(k)); uv.push(0, 0); art.push(0); } } };
  ast([0, 0, 0], [.05, 2.6, 0], .16, .11); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + .3; ast([.05, 2.3, 0], [Math.cos(a) * 1.5, 4.6 + r(), Math.sin(a) * 1.5], .08, .03); }
  for (let i = 0; i < n; i++) { const a = r() * TAU, h = r() * 2 - 1, q = Math.sqrt(1 - h * h), d = Math.pow(r(), .35), ku = [[0, 5.2, 0, 2.5, 2.1], [1.1, 4.6, .6, 1.7, 1.4], [-1, 4.8, -.7, 1.8, 1.5], [.2, 6.4, -.3, 1.6, 1.3]][Math.floor(r() * 4)]; const nn = [Math.cos(a) * q, h, Math.sin(a) * q], c = [ku[0] + nn[0] * ku[3] * d, ku[1] + nn[1] * ku[4] * d, ku[2] + nn[2] * ku[3] * d], s = r.von(.45, .85), w = r() * TAU, u = [Math.cos(w) * s, r.von(-.4, .4) * s, Math.sin(w) * s], v = [-Math.sin(w) * .35 * s, s * .9, Math.cos(w) * .35 * s]; quad(c, u, v, nn); }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('art', new THREE.Float32BufferAttribute(art, 1)); return g;
}
function blattBild() { const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), r = wuerfel(9); g.scale(2, 2); for (let i = 0; i < 120; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 50, x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d, w = r() * TAU, s = r.von(3, 5.6), h = r.von(110, 255); g.fillStyle = `rgb(${h},${h},${h})`; g.beginPath(); g.ellipse(x, y, s, s * .48, w, 0, TAU); g.fill(); } const t = new THREE.CanvasTexture(c); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t; }
function baumMat() {
  return new THREE.ShaderMaterial({ uniforms: Object.assign({ tBlatt: { value: blattBild() }, tNah: U.tNah }, U, TU, lichtU), side: THREE.DoubleSide, alphaToCoverage: true, vertexShader: /* glsl */`attribute vec4 iOrt; attribute float iZ, art, iY; varying float vY, vG; varying vec3 vW, vN; varying vec2 vU; varying float vA, vZ; uniform float uZeit;
    void main(){ float c=cos(iOrt.z), s=sin(iOrt.z); vec3 p=position*iOrt.w; p=vec3(p.x*c+p.z*s,p.y,-p.x*s+p.z*c); p.xz+=sin(uZeit*.9+iOrt.x+position.y*.8)*.035*position.y*art; vN=vec3(normal.x*c+normal.z*s,normal.y,-normal.x*s+normal.z*c); vW=p+vec3(iOrt.x,iY,iOrt.y); vY=p.y/iOrt.w; vG=step(3.,iY); vU=uv; vA=art; vZ=iZ; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`,
    fragmentShader: /* glsl */`varying vec3 vW, vN; varying vec2 vU; varying float vA, vZ, vY, vG; uniform sampler2D tBlatt, tNah; ${GLSL_RAUSCH} ${GLSL_NEBEL} ${GLSL_LICHT}
    void main(){ vec3 n=normalize(vN); float a=1.; vec3 al=vec3(.10,.075,.055); if(vA>.5){ vec4 b=texture2D(tBlatt,vU); a=b.a; a=clamp((a-.5)/max(fwidth(a),1e-3)+.5,0.,1.); if(a<.05) discard; al=mix(vec3(.060,.085,.040),vec3(.115,.105,.045),vZ)*(.5+b.r); }
      float g=texture2D(tNah,vW.xz/1000.+.5,2.).a; vec3 L=saum(n)*(.6+.4*n.y)+vec3(1.,.55,.22)*(g*2.4+.15)*exp(-vY/5.5)*(.75-.45*n.y); vec3 t=-normalize(vec3(vW.x,0.,vW.z)+1e-4); L+=vec3(1.,.66,.36)*max(dot(n,t)*.7+.3,0.)*.34; L+=vG*vec3(1.,.60,.28)*(.55*exp(-vY*.35)+.10); L*=.45+.55*smoothstep(1.5,6.5,vY)+.25; vec4 N=nebel(vW); gl_FragColor=vec4(al*L*1.25*N.a+N.rgb,a); }` });
}
