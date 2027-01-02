// Bildausgabe: HDR-Ziel mit Kantenglättung, Blüte, Filmkurve, feines Korn
import { THREE, U, Vollbild, passMat, klemm, handy } from './kern.js';
export class Bild {
  constructor(r) { this.r = r; this.vb = new Vollbild(); this.skala = 1; this.regel = { uBelicht: { value: 1.12 }, uBluete: { value: .07 }, uKorn: { value: .030 }, uVig: { value: .34 }, uWarm: { value: 0 }, uSaett: { value: 1.17 } }; this.mats(); this.mt = .0167; this.rz = 0; this.decke = 9; }
  groesse(b, h, dpr) { this.cb = b; this.ch = h; this.dpr = dpr; this.r.setPixelRatio(1); this.r.setSize(Math.round(b * dpr), Math.round(h * dpr), false); this.ziele(); }
  ziele() {
    const w = Math.max(64, Math.round(this.cb * this.dpr * this.skala / 2) * 2), h = Math.max(64, Math.round(this.ch * this.dpr * this.skala / 2) * 2); if (w === this.w && h === this.h) return; this.w = w; this.h = h; if (this.rt) for (const k in this.rt) [].concat(this.rt[k]).forEach(t => t.dispose());
    const mk = (w, h, o = {}) => { const t = new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), Object.assign({ type: THREE.HalfFloatType, format: THREE.RGBFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter }, o)); t.texture.internalFormat = 'R11F_G11F_B10F'; return t; };
    this.rt = { haupt: mk(w, h, { depthBuffer: true, samples: 4 }), spiegel: mk(w * (handy ? .34 : .36), h * (handy ? .34 : .36), { depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), b: [], c: [] };
    let x = w / 2, y = h / 2; const n = handy ? 5 : 6; for (let i = 0; i < n; i++) { this.rt.b.push(mk(x, y)); if (i < n - 1) this.rt.c.push(mk(x, y)); x = Math.max(2, x / 2); y = Math.max(2, y / 2); }
  }
  mats() {
    this.ab = passMat(`uniform sampler2D t; uniform vec2 uPx; uniform float uErst; vec3 S(vec2 d){ return min(texture(t,vUv+d*uPx).rgb,vec3(40.)); } float K(vec3 c){ return 1./(1.+max(c.r,max(c.g,c.b))*uErst); }
      void main(){ vec3 a=S(vec2(-1,-1)),b=S(vec2(1,-1)),c=S(vec2(-1,1)),d=S(vec2(1,1)),e=S(vec2(0)),f=S(vec2(-2,0)),g=S(vec2(2,0)),h=S(vec2(0,-2)),i=S(vec2(0,2)); float ka=K(a),kb=K(b),kc=K(c),kd=K(d),ke=K(e)*2.,kf=K(f),kg=K(g),kh=K(h),ki=K(i); vec3 r=(a*ka+b*kb+c*kc+d*kd+e*ke)/(ka+kb+kc+kd+ke),q=(f*kf+g*kg+h*kh+i*ki)/(kf+kg+kh+ki); o=vec4(max(r*.7+q*.3,0.),1.); }`, { t: { value: null }, uPx: { value: new THREE.Vector2() }, uErst: { value: 0 } });
    this.auf = passMat(`uniform sampler2D t,t2; uniform vec2 uPx; uniform float uR; void main(){ vec3 s=vec3(0); for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ float w=(x==0?2.:1.)*(y==0?2.:1.); s+=texture(t,vUv+vec2(x,y)*uPx).rgb*w; } o=vec4(mix(texture(t2,vUv).rgb,s/16.,uR),1.); }`, { t: { value: null }, t2: { value: null }, uPx: { value: new THREE.Vector2() }, uR: { value: .68 } });
    this.ende = passMat(/* glsl */`uniform sampler2D t,tB; uniform vec2 uPx; uniform float uBelicht,uBluete,uKorn,uVig,uZeit,uSaett,uWarm;
      vec3 agx(vec3 c){ c=mat3(.2603489,.0119144,.0261434,.0825591,.337793,.045173,.019621,.0274319,.2926162)*c; c=clamp((log2(max(c,1e-10))+12.47393)/16.5,0.,1.); c=(((((((-216.5528571*c+784.5041687)*c-1124.2645265)*c+806.3542004)*c-305.0127298)*c+61.2662497)*c-5.5583843)*c+.2063016); c=pow(max(c,0.),vec3(1.18)); { float q=dot(c,vec3(.2126,.7152,.0722)); c=max(mix(vec3(q),c,1.20),0.); }
        c=max(mat3(1.3454148,-.0069907,-.1325868,-.2526095,.9586015,-.1578087,-.0899037,.0442436,1.2916395)*c,0.); return clamp(c,0.,1.); }
      float L(vec3 c){ return dot(c,vec3(.2126,.7152,.0722)); }
      void main(){ vec2 z=vUv-.5; vec3 c=texture(t,vUv).rgb; c=mix(c,texture(tB,vUv).rgb,uBluete); float r2=dot(z,z); c*=uBelicht*(1.-uVig*smoothstep(.10,.62,r2)); c=agx(c); float l=L(c); c=max(mix(vec3(l),c,uSaett),0.); c=mix(c,c*c*(3.-2.*c),.30); c+=vec3(-.004,.001,.008)*(1.-l)*(1.-l);
        float g=fract(sin(dot(gl_FragCoord.xy+fract(uZeit*7.)*91.7,vec2(12.9898,78.233)))*43758.5453)-.5; c+=g*uKorn*(1.-.6*l); o=vec4(c,1.); }`, Object.assign({ t: { value: null }, tB: { value: null }, uPx: { value: new THREE.Vector2() }, uZeit: U.uZeit }, this.regel));
  }
  fertig() {
    const r = this.r, rt = this.rt, vb = this.vb, A = this.ab.uniforms, F = this.auf.uniforms; let q = rt.haupt; for (let i = 0; i < rt.b.length; i++) { A.t.value = q.texture; A.uPx.value.set(1 / q.width, 1 / q.height); A.uErst.value = i ? 0 : .5; vb.mache(r, this.ab, rt.b[i]); q = rt.b[i]; }
    let hoch = rt.b[rt.b.length - 1]; for (let i = rt.c.length - 1; i >= 0; i--) { F.t.value = hoch.texture; F.t2.value = rt.b[i].texture; F.uPx.value.set(1 / hoch.width, 1 / hoch.height); vb.mache(r, this.auf, rt.c[i]); hoch = rt.c[i]; }
    this.ende.uniforms.t.value = rt.haupt.texture; this.ende.uniforms.tB.value = rt.c[0].texture; vb.mache(r, this.ende, null);
  }
  regle(dt) {   // Auflösung an die Leistung anpassen
    this.mt += (Math.min(dt, .05) - this.mt) * .04; this.rz += dt; if (this.rz < 1.4) return; this.rz = 0; const unten = handy ? .62 : .5;
    if (this.mt > .0195 && this.skala > unten) { this.decke = this.skala - .05; this.dz = 30; this.skala = Math.max(unten, this.skala - (this.mt > .027 ? .18 : .08)); this.ruhig = 0; this.mt = .017; this.ziele(); }
    else { this.dz = (this.dz || 0) - 1.4; if (this.dz <= 0) this.decke = 1; this.ruhig = this.mt < .0178 ? (this.ruhig || 0) + 1 : 0; if (this.ruhig >= 3 && this.skala + .07 <= Math.min(1, this.decke)) { this.skala = Math.min(1, this.skala + .07); this.ruhig = 0; this.ziele(); } }
  }
}
