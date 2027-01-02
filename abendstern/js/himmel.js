// Wolkenhimmel: einmal als Strahlenmarsch gerechnet (Panorama), danach nur noch ein Bild
import { THREE, U, GLSL_RAUSCH, GLSL_NEBEL, passMat } from './kern.js';
export const GLSL_HIMMEL = /* glsl */`uniform sampler2D tHimmel; uniform float uHimmelDreh;
vec3 himmelBild(vec3 d){ float el=asin(clamp(d.y,0.,1.)); vec3 c=texture2D(tHimmel,vec2(atan(d.x,d.z)/6.2831853+uHimmelDreh,sqrt(el/1.5707963))).rgb; c=c*c*.44; return mix(c,saum(d),exp(-el*9.)); }`;
/* rechnet das Panorama (8 Bit, Wurzel-kodiert) in ein Ziel; js/tex/himmel.webp ist genau dieses Bild */
export function rechneHimmel(r, vb, B = 2048, H = 768, schritte = 64) {
  const z = new THREE.WebGLRenderTarget(B, H, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping });
  const m = passMat(/* glsl */`uniform vec2 uWest; ${GLSL_RAUSCH}
    float vn(vec3 p){ vec3 i=floor(p),f=p-i; f=f*f*(3.-2.*f); return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
    float fbm(vec2 p,float z){ float s=0.,a=.5; mat2 R=mat2(.8,.6,-.6,.8); for(int i=0;i<7;i++){ s+=a*vn(vec3(p,z)); p=R*p*2.03+vec2(13.1,7.7); a*=.53; } return s; }
    void main(){ float az=(vUv.x)*6.2831853, el=vUv.y*vUv.y*1.5707963; vec3 d=vec3(sin(az)*cos(el),sin(el),cos(az)*cos(el)); float w=dot(normalize(d.xz+1e-6),uWest)*.5+.5, t=clamp(d.y,0.,1.);
      /* ruhiger Verlauf der blauen Stunde */
      vec3 c=mix(vec3(.215,.275,.355),vec3(.066,.098,.160),pow(t,.52)); c=mix(c,vec3(.74,.43,.28),pow(w,9.)*.85*exp(-t*6.5)); c=mix(c,vec3(.28,.25,.30),pow(w,4.)*.45*exp(-t*2.4));
      /* dünne, lang gezogene Schichtwolken in zwei Lagen */
      vec2 W=normalize(vec2(.83,.56)), Q=vec2(-W.y,W.x); for(int i=0;i<2;i++){ float H=i==0?1.:1.9; vec2 p=d.xz/(d.y+.055)*H; vec2 q=vec2(dot(p,W)*.34,dot(p,Q)*1.15)+float(i)*vec2(31.,17.); q+=.55*vec2(fbm(q*.7,1.),fbm(q*.7+9.,2.)); float b=fbm(q,3.+float(i)*4.), f=fbm(q*vec2(1.6,5.5)+b*2.2,7.);
        float de=smoothstep(.43,.80,b*.80+f*.26)*smoothstep(.0,.10,d.y); float unten=smoothstep(.35,.75,f); vec3 k=mix(vec3(.175,.220,.290),vec3(.120,.155,.215),unten); k=mix(k,vec3(.72,.43,.31),pow(w,7.)*exp(-t*3.2)*(1.-.35*unten)); k=mix(k,c,.25); c=mix(c,k,de*(i==0?.80:.55)); }
      c=sqrt(clamp(c/.60,0.,1.)); o=vec4(c+(h2(gl_FragCoord.xy+3.)-.5)/255.,1.); }`, { uWest: U.uWest });
  const alt = r.getRenderTarget(), auto = r.autoClear; r.autoClear = false; z.scissorTest = true; const K = 48; for (let y = 0; y < H; y += K) { z.scissor.set(0, y, B, K); vb.mache(r, m, z); } z.scissorTest = false; r.autoClear = auto; r.setRenderTarget(alt); m.dispose(); return z;
}
export function baueHimmel() {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 1, 3, -1, 1, -1, 3, 1]), 3));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: Object.assign({ uInvP: { value: new THREE.Matrix4() }, uInvV: { value: new THREE.Matrix4() } }, U), depthWrite: false, vertexShader: `varying vec3 vD; uniform mat4 uInvP, uInvV; void main(){ vec4 p=uInvP*vec4(position.xy,1.,1.); vD=mat3(uInvV)*(p.xyz/p.w); gl_Position=vec4(position.xy,1.,1.); }`,
    fragmentShader: `varying vec3 vD; ${GLSL_RAUSCH} ${GLSL_NEBEL} ${GLSL_HIMMEL} void main(){ vec3 d=normalize(vD); gl_FragColor=vec4(d.y>0.?himmelBild(d):saum(d),1.); }` }));
  m.frustumCulled = false; m.renderOrder = -10; m.onBeforeRender = (r, s, k) => { m.material.uniforms.uInvP.value.copy(k.projectionMatrixInverse); m.material.uniforms.uInvV.value.copy(k.matrixWorld); m.material.uniformsNeedUpdate = true; }; return m;
}
