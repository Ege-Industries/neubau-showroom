// Aufbau auf der Startseite: Zeichnung auf dem leeren Grundstück, Schnittkante steigt, darunter steht das fertige Haus, dann gehen die Lichter an.
// Vier Bilder aus derselben Kamera (leer, dunkel, fertig, Höhe) und die Bauplan-Linien. Danach bleibt nur das normale Bild stehen, nichts läuft weiter.
// Daten erzeugen: raeume3d/skripte/foto_startbild.py --teile hoehe,dunkel,leer und aufbau_daten.py. Prüfen: ?ende (fertiges Bild), ?zeit=2.5 (anhalten bei 2,5 s).
const html = document.documentElement, buehne = document.getElementById('buehne'), frage = new URLSearchParams(location.search);
const hochkant = matchMedia('(max-aspect-ratio: 9/10)'), ART = hochkant.matches ? 'hoch' : 'quer', HALT = frage.has('zeit') ? +frage.get('zeit') : null;
const WARTEN = 1.75, LICHT = 3.95, ENDE = 5.1;                          // Sekunden: bis hier wird nur gezeichnet, ab hier gehen die Lichter an, fertig
const weich = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const fertig = async () => { try { await buehne.querySelector('.standbild img').decode(); } catch {} html.classList.remove('aufbau'); leinwand.remove(); gl?.getExtension('WEBGL_lose_context')?.loseContext(); };

const leinwand = document.createElement('canvas'); leinwand.setAttribute('aria-hidden', 'true');
const gl = html.classList.contains('aufbau') ? leinwand.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'high-performance' }) : null;

const BILD_V = `#version 300 es
in vec2 p; out vec2 u; void main(){ u=vec2(p.x+1.,1.-p.y)*.5; gl_Position=vec4(p,0,1); }`;
const BILD_F = `#version 300 es
precision highp float; in vec2 u; out vec4 aus;
uniform sampler2D leer,dunkel,voll,hoehe; uniform mat3 N; uniform vec3 K,lo[3],hi[3]; uniform float schnitt,licht;
float an(float s){ return smoothstep(s,s+.28,licht); }
void main(){
  vec3 A=texture(leer,u).rgb, B=texture(dunkel,u).rgb, C=texture(voll,u).rgb;
  // Was steht an diesem Bildpunkt schon? Strahl gegen die drei Baukörper bis zur Schnittkante: Seite = Fassade, oben = Schnittfläche
  vec3 d=N*vec3(u.x*2.-1.,1.-u.y*2.,1.); float nah=1e9, seite=0., deckel=0., dach=0.;
  for(int i=0;i<3;i++){ vec3 h=vec3(hi[i].xy,min(hi[i].z,schnitt)); if(h.z<=lo[i].z) continue;
    vec3 a=(lo[i]-K)/d, b=(h-K)/d, v=min(a,b), w=max(a,b); float n=max(v.x,max(v.y,v.z)), f=min(w.x,min(w.y,w.z));
    if(n<f&&n<nah){ nah=n; deckel=step(max(v.x,v.y),v.z); seite=1.-deckel; dach=i==0?smoothstep(9.4,9.7,schnitt):0.; } }
  // Höhenbild an den vier Nachbarpunkten, damit die Kanten beim Vergrößern weich bleiben
  ivec2 g=textureSize(hoehe,0); vec2 q=u*vec2(g)-.5, r=fract(q); float haus=0., steht=0., l=0.;
  for(int i=0;i<4;i++){ ivec2 o=ivec2(i&1,i>>1); float w=(o.x==1?r.x:1.-r.x)*(o.y==1?r.y:1.-r.y);
    float z=texelFetch(hoehe,clamp(ivec2(floor(q))+o,ivec2(0),g-1),0).r*255.;
    if(z>.5){ z=(z-1.)/254.*13.; haus+=w; steht+=w*smoothstep(z-.02,z+.3,schnitt);
      l+=w*mix(mix(mix(an(0.),an(.26),smoothstep(2.9,3.15,z)),an(.52),smoothstep(5.9,6.15,z)),an(.78),smoothstep(9.2,9.4,z)); }
    else l+=w*smoothstep(0.,1.,licht); }
  float boden=smoothstep(0.,6.,schnitt);
  vec3 F=mix(B,C,l), kappe=mix(mix(A,vec3(.045,.08,.175),.76),vec3(.20,.20,.18),dach);
  vec3 bau=mix(A,kappe,deckel*smoothstep(0.,.3,schnitt)); bau=mix(bau,F,seite);
  float s=steht/max(haus,1e-4); aus=vec4(mix(mix(A,F,boden),mix(bau,F,s),haus),1);
}`;
const LINIE_V = `#version 300 es
in vec4 a,b; in vec4 e; in vec2 ecke; uniform mat4 M; uniform vec2 px; uniform float schnitt,breite; out float q,zeit,z,st; out vec2 u; flat out float faehrt;
void main(){ faehrt=step(0.,e.z); float h=clamp(schnitt,.3,13.);
  vec4 P=M*vec4(a.xy,mix(a.z,h,faehrt),1), R=M*vec4(b.xy,mix(b.z,h,faehrt),1); vec2 p=P.xy/P.w*px, r=R.xy/R.w*px, t=normalize(r-p+1e-5), n=vec2(-t.y,t.x);
  float w=breite*(.55+.45*e.x)+1.; vec2 s=mix(p,r,ecke.x)+t*(ecke.x*2.-1.)*.6+n*ecke.y*w; q=ecke.y*w; zeit=mix(a.w,b.w,ecke.x); z=mix(a.z,b.z,ecke.x);
  st=faehrt>.5&&(schnitt<e.y||schnitt>e.z+.25)?0.:e.x; u=vec2(s.x/px.x+1.,1.-s.y/px.y)*.5; gl_Position=vec4(s/px,0,1); }`;
const LINIE_F = `#version 300 es
precision highp float; in float q,zeit,z,st; in vec2 u; flat in float faehrt; uniform float t,schnitt,breite; uniform sampler2D hoehe; uniform mat3 N; uniform vec3 K; out vec4 aus;
void main(){ float k=st*(1.-smoothstep(breite*(.55+.45*st)*.5-.5,breite*(.55+.45*st)*.5+.7,abs(q)));
  float kopf=exp(-max(t-zeit,0.)*7.); k*=step(zeit,t)*(1.+.6*kopf);
  if(faehrt>.5) k*=mix(.22,1.,step(.002,max(texture(hoehe,u).r,texture(hoehe,u-vec2(0,.004)).r))); else k*=smoothstep(schnitt,schnitt+.2,z+step(schnitt,.01))*(1.-.45*smoothstep(0.,1.5,schnitt));
  if(faehrt<.5&&schnitt>.01&&schnitt<9.4){ vec3 d=N*vec3(u.x*2.-1.,1.-u.y*2.,1.); vec2 g=K.xy+d.xy*(schnitt-K.z)/d.z; if(all(greaterThan(g,vec2(0)))&&all(lessThan(g,vec2(30,13)))) k*=.35; }      // über dem Grundriss treten die Fassadenlinien zurück
  aus=vec4(mix(vec3(.78,.86,1.),vec3(1.),max(kopf,st*st))*k,k); }`;

function programm(v, f) { const p = gl.createProgram();
  for (const [art, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const o = gl.createShader(art); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(p, o); }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p) + p.sh);
  const ort = {}; return { p, u: (n) => ort[n] ??= gl.getUniformLocation(p, n), a: (n) => gl.getAttribLocation(p, n) }; }
// Bilder direkt hochladen, nicht über createImageBitmap: das lieferte in WebKit bei etwa jedem fünften Laden eine schwarze Fläche
const holen = async (n) => { const b = new Image(); b.src = `start3d/img/${n}-${ART}.webp?v=fd1ce9af`; await b.decode(); return b; };
function textur(platz, bild, scharf) { gl.activeTexture(gl.TEXTURE0 + platz); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bild);
  for (const [k, w] of [[gl.TEXTURE_MIN_FILTER, scharf ? gl.NEAREST : gl.LINEAR], [gl.TEXTURE_MAG_FILTER, scharf ? gl.NEAREST : gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, w); }

async function los() {
  const rest = Promise.all([holen('dunkel'), holen('haus')]); rest.catch(() => {});
  const [D, leer, hoehe] = await Promise.all([fetch(`start3d/linien-${ART}.json?v=fd1ce9af`).then((r) => r.json()), holen('leer'), holen('hoehe')]);
  const k = Math.min(1.5, Math.max(1, buehne.clientHeight * devicePixelRatio / D.h, buehne.clientWidth * devicePixelRatio / D.b)); leinwand.width = D.b * k; leinwand.height = D.h * k; gl.viewport(0, 0, leinwand.width, leinwand.height);
  const P = programm(BILD_V, BILD_F), L = programm(LINIE_V, LINIE_F), feld = (daten) => { gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(daten), gl.STATIC_DRAW); };
  const vP = gl.createVertexArray(); gl.bindVertexArray(vP); feld([-1, -1, 3, -1, -1, 3]); gl.enableVertexAttribArray(P.a('p')); gl.vertexAttribPointer(P.a('p'), 2, gl.FLOAT, false, 0, 0);
  const vL = gl.createVertexArray(); gl.bindVertexArray(vL); feld([0, -1, 1, -1, 0, 1, 1, 1]); gl.enableVertexAttribArray(L.a('ecke')); gl.vertexAttribPointer(L.a('ecke'), 2, gl.FLOAT, false, 0, 0);
  feld(D.linien.flatMap((l) => { const m = l.map((x) => x / 100); return [m[0], m[1], m[2], m[6], m[3], m[4], m[5], m[7], m[8], m[9] ?? -1, m[10] ?? -1, 0]; }));
  'abe'.split('').forEach((n, i) => { const o = L.a(n); gl.enableVertexAttribArray(o); gl.vertexAttribPointer(o, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(o, 1); });
  textur(0, leer); textur(3, hoehe, true);
  gl.useProgram(P.p); ['leer', 'dunkel', 'voll', 'hoehe'].forEach((n, i) => gl.uniform1i(P.u(n), i)); const kamera = (p) => { gl.uniformMatrix3fv(p.u('N'), false, D.N); gl.uniform3fv(p.u('K'), D.K); }; kamera(P);
  gl.uniform3fv(P.u('lo'), D.koerper.flatMap((q) => q.slice(0, 3))); gl.uniform3fv(P.u('hi'), D.koerper.flatMap((q) => q.slice(3)));
  gl.useProgram(L.p); kamera(L); gl.uniform1i(L.u('hoehe'), 3); gl.uniformMatrix4fv(L.u('M'), false, D.M); gl.uniform2f(L.u('px'), leinwand.width / 2, leinwand.height / 2); const breite = 1.5 * k * Math.max(1, D.h / buehne.clientHeight * .62);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  let t = 0, vorher = 0, da = false; rest.then(([b, c]) => { textur(1, b); requestAnimationFrame(() => { textur(2, c); da = true; }); }, fertig);
  function malen() {
    const schnitt = 13.4 * weich(WARTEN, LICHT + .1, t);
    gl.disable(gl.BLEND); gl.useProgram(P.p); gl.bindVertexArray(vP); gl.uniform1f(P.u('schnitt'), schnitt); gl.uniform1f(P.u('licht'), t - LICHT); gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (schnitt < 13.2) { gl.enable(gl.BLEND); gl.useProgram(L.p); gl.bindVertexArray(vL); gl.uniform1f(L.u('schnitt'), schnitt); gl.uniform1f(L.u('t'), t); gl.uniform1f(L.u('breite'), breite); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, D.linien.length); }
  }
  function bild(jetzt) {
    t += Math.min(.05, vorher ? (jetzt - vorher) / 1000 : 0); vorher = jetzt; if (!da) t = Math.min(t, WARTEN);
    if (HALT !== null) { if (da) t = HALT; malen(); leinwand.dataset.t = t; if (da) leinwand.dataset.da = 1; requestAnimationFrame(bild); return; }
    malen(); leinwand.dataset.t = t.toFixed(2); t < ENDE ? requestAnimationFrame(bild) : fertig();
  }
  hochkant.onchange = () => { t = ENDE; };                                // Gerät gedreht: gleich das fertige Bild
  malen(); buehne.querySelector('.standbild').append(leinwand); requestAnimationFrame(bild);
}
if (gl) los().catch((f) => { console.warn('Aufbau übersprungen:', f); fertig(); }); else fertig();
