// Vorgerechnete 360°-Bilder: im selben WebGL-Kontext und mit derselben Kamera wie die Echtzeit-Wohnung, darum springt beim Überblenden nichts.
// Abtastung (Naht, Schärfe) übernommen aus villa/js/rund360.js
import { THREE, passMat, Vollbild, GRAD, klemm } from './kern.js';
export class Rund {
  constructor(r, daten) {
    this.r = r; this.R = daten.raeume; this.ankunft = daten.ankunft; this.bilder = new Map(); this.vb = new Vollbild();
    this.mat = passMat(/* glsl */`uniform sampler2D t; uniform vec2 s; uniform vec3 b; uniform float m,tx,mass; const float PI=3.14159265359;
      vec3 hole(vec2 uv,vec2 dx,vec2 dy){ vec3 c=textureGrad(t,uv,dx,dy).rgb; float g=clamp(1.-length(dx)*tx,0.,1.)*.55; if(g<=0.) return c; vec2 e=vec2(1./tx,2./tx)*.9;
        vec3 n=(textureGrad(t,uv+vec2(e.x,0.),dx,dy).rgb+textureGrad(t,uv-vec2(e.x,0.),dx,dy).rgb+textureGrad(t,uv+vec2(0.,e.y),dx,dy).rgb+textureGrad(t,uv-vec2(0.,e.y),dx,dy).rgb)*.25; return clamp(c+(c-n)*g,0.,1.); }
      void main(){ vec3 d=normalize(vec3((vUv*2.-1.)*s,-1.)); float cp=cos(b.y),sp=sin(b.y); d=vec3(d.x,d.y*cp-d.z*sp,d.y*sp+d.z*cp); float l=atan(d.x,-d.z)-b.x+b.z,q=atan(d.y*mass,length(d.xz));
        vec2 uv=vec2(fract(l/(2.*PI)+.5),.5-q/PI),f=vec2(fract(uv.x+.5),uv.y); vec2 dx=dFdx(uv),dy=dFdy(uv),ex=dFdx(f),ey=dFdy(f); if(abs(ex.x)<abs(dx.x))dx=ex; if(abs(ey.x)<abs(dy.x))dy=ey; o=vec4(hole(uv,dx,dy),m); }`,
      { t: { value: null }, s: { value: new THREE.Vector2() }, b: { value: new THREE.Vector3() }, m: { value: 0 }, tx: { value: 4096 }, mass: { value: 1 } }, { transparent: true });
  }
  raum(n) { return this.R[n]; }
  blick(n, hoch) { const a = this.R[n], h = hoch && a.hochkant; return h ? [h.gier * GRAD, h.nick * GRAD] : [a.gier * GRAD, (a.nick - (hoch ? 5 : 0)) * GRAD]; }
  hat(n) { return !!this.R[n]?.bild && this.bilder.get(n)?.fehler !== true; }
  da(n) { return !!this.bilder.get(n)?.t; }
  /* höchstens zwei Bilder gleichzeitig auf der Grafikkarte: das aktuelle und das nächste */
  async laden(n, behalte) {
    if (!this.hat(n) || this.bilder.has(n)) return; const e = {}; this.bilder.set(n, e);
    try { const a = await fetch(this.R[n].bild); if (!a.ok) throw new Error(a.status + ' ' + this.R[n].bild); const o = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }; let b = await createImageBitmap(await a.blob(), o); const M = this.r.capabilities.maxTextureSize; if (b.width > M) b = await createImageBitmap(b, { resizeWidth: M, resizeHeight: M / 2, resizeQuality: 'high' });
      const t = new THREE.Texture(b); t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; t.needsUpdate = true; e.breit = b.width; this.r.initTexture(t); b.close?.(); e.t = t;
      for (const [k, v] of this.bilder) if (k !== n && k !== behalte && v.t) { v.t.dispose(); this.bilder.delete(k); }
    } catch (x) { e.fehler = true; console.error('360', n, x); }
  }
  /* gier, nick, fov wie die Kamera; m: Deckkraft; mass: die Wohnung wird nach oben hin etwas schmaler, das Bild zieht mit */
  male(n, gier, nick, fov, seiten, m, mass = 1) {
    const e = this.bilder.get(n), u = this.mat.uniforms; if (!e?.t) return; const ty = Math.tan(fov * GRAD / 2); u.t.value = e.t; u.tx.value = e.breit; u.s.value.set(ty * seiten, ty); u.mass.value = mass; u.b.value.set(gier, Math.atan2(Math.sin(nick), mass * Math.cos(nick)), this.R[n].mitte * GRAD); u.m.value = klemm(m, 0, 1); this.vb.mache(this.r, this.mat, null);
  }
}
