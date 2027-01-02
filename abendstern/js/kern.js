// ABENDSTERN – Grundlagen: Zufall, Mathe, gemeinsame Uniforms, Nebel
import * as THREE from 'three';
export { THREE };
export const klemm = (v, a, b) => v < a ? a : v > b ? b : v, misch = (a, b, t) => a + (b - a) * t, TAU = Math.PI * 2, GRAD = Math.PI / 180;
export const sanft = (a, b, v) => { const t = klemm((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const naehern = (a, b, l, dt) => a + (b - a) * (1 - Math.exp(-l * dt));
export const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export function wuerfel(samen) {
  let a = samen >>> 0;
  const f = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  f.von = (x, y) => x + (y - x) * f(); f.aus = l => l[Math.floor(f() * l.length)]; return f;
}
export const handy = Math.min(screen.width, screen.height) < 620 || innerWidth < 620;

/* Uniforms, die alle Materialien teilen */
export const U = {
  uZeit: { value: 0 }, tRausch: { value: null }, tGlut: { value: null }, tHimmel: { value: null }, uHimmelDreh: { value: 0 },
  uWest: { value: new THREE.Vector2(-.20, -.98).normalize() },       // dort liegt der letzte Schein
  uDichte: { value: new THREE.Vector3(1 / 560, 1 / 1750, 70) },     // Bodennebel, Grunddunst, Schichthöhe
  uTon: { value: 1 },
};
export const GLSL_RAUSCH = /* glsl */`
float h1(float p){ p=fract(p*.1031); p*=p+33.33; p*=p+p; return fract(p); }
float h2(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 h23(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)); q+=dot(q,q.yxz+33.33); return fract((q.xxy+q.yzz)*q.zyx); }
float h3(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
`;
/* Dunst: Farbe passt am Horizont genau zum Himmel, darunter liegt der orange Schein der Straßen */
export const GLSL_NEBEL = /* glsl */`
uniform vec3 uDichte; uniform vec2 uWest; uniform sampler2D tGlut, tRausch; uniform float uZeit;
vec3 saumT(vec3 d, float warm){ float w=dot(normalize(d.xz+1e-5),uWest)*.5+.5; float t=clamp(d.y,0.,1.);
  vec3 c=mix(vec3(.046,.068,.100),vec3(.104,.136,.178),w*w); c=mix(c,vec3(.185,.160,.180),pow(w,6.)*.50*exp(-t*4.)*warm); c=mix(c,vec3(.50,.265,.150),pow(w,14.)*.55*exp(-t*12.)*warm); return c; }
vec3 saum(vec3 d){ return saumT(d,1.); }
vec4 nebel(vec3 p){ vec3 v=p-cameraPosition; float D=length(v); vec3 d=v/max(D,1e-3); float H=uDichte.z;
  float a=exp(-max(cameraPosition.y,0.)/H), q=d.y*D/H, k=abs(q)>1e-3?(1.-exp(-q))/q*D:D;
  vec2 m=mix(cameraPosition.xz,p.xz,.72); float n=texture2D(tRausch,m*.00042+uZeit*vec2(.0006,.0002)).r*.65+texture2D(tRausch,p.xz*.0013-uZeit*vec2(.0011,.0004)).g*.35;
  float tau=min(uDichte.x*a*k,9.)*(.55+.9*n)+uDichte.y*D*(.8+.4*n); float T=exp(-tau);
  float wa=smoothstep(350.,2600.,D); vec3 c=mix(saumT(d,wa),saumT(vec3(d.x,0.,d.z),wa),.4);
  float g=textureLod(tGlut,p.xz/6000.+.5,4.5).a*.6+textureLod(tGlut,m/6000.+.5,5.5).a*.5; c+=vec3(1.,.42,.14)*g*.25*exp(-max(p.y,0.)/40.);
  return vec4(c*(1.-T),T); }
`;
export const VOLL = `out vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }`;
export class Vollbild {
  constructor() { this.s = new THREE.Scene(); this.k = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); this.m = new THREE.Mesh(g); this.m.frustumCulled = false; this.s.add(this.m); }
  mache(r, mat, ziel) { this.m.material = mat; r.setRenderTarget(ziel); r.render(this.s, this.k); }
}
export const passMat = (f, u, o = {}) => new THREE.ShaderMaterial(Object.assign({ glslVersion: THREE.GLSL3, vertexShader: VOLL, fragmentShader: 'precision highp float; in vec2 vUv; out vec4 o;\n' + f, uniforms: u, depthTest: false, depthWrite: false }, o));
/* kachelbares Rauschbild: 4 unabhängige Kanäle fBm */
export function rauschBild(N = 256) {
  const d = new Uint8Array(N * N * 4), r = wuerfel(4711);
  for (let k = 0; k < 4; k++) {
    const s = new Float32Array(N * N); let amp = 1, g = 4, sum = 0;
    for (let o = 0; o < 6; o++, g *= 2, amp *= .55) {
      const t = new Float32Array(g * g).map(() => r()); sum += amp;
      for (let y = 0; y < N; y++) { const fy = y / N * g, y0 = Math.floor(fy), ty = fy - y0, wy = ty * ty * (3 - 2 * ty), a = (y0 % g) * g, b = ((y0 + 1) % g) * g;
        for (let x = 0; x < N; x++) { const fx = x / N * g, x0 = Math.floor(fx), tx = fx - x0, wx = tx * tx * (3 - 2 * tx), x1 = (x0 + 1) % g; s[y * N + x] += amp * misch(misch(t[a + x0], t[a + x1], wx), misch(t[b + x0], t[b + x1], wx), wy); } }
    }
    let lo = 9, hi = -9; for (const v of s) { const q = v / sum; if (q < lo) lo = q; if (q > hi) hi = q; }
    for (let i = 0; i < s.length; i++) d[i * 4 + k] = (s[i] / sum - lo) / (hi - lo) * 255;
  }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
