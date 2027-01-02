// Hafenwasser: echte Spiegelung der Stadt, von Wellen verzogen
import { THREE, U, GLSL_RAUSCH, GLSL_NEBEL } from './kern.js';
export const WASSER = -3; export const SPIEGEL = { y: -3 };
export function baueWasser() {
  const uS = { tSpiegel: { value: null }, uSpM: { value: new THREE.Matrix4() }, uSp: { value: 1 } };
  const mat = new THREE.ShaderMaterial({ uniforms: Object.assign({}, uS, U), vertexShader: `varying vec3 vW; void main(){ vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`, fragmentShader: /* glsl */`varying vec3 vW; uniform sampler2D tSpiegel; uniform mat4 uSpM; uniform float uSp; ${GLSL_RAUSCH} ${GLSL_NEBEL}
    vec2 welle(vec2 p){ float t=uZeit; vec2 a=texture2D(tRausch,p*.045+t*vec2(.012,.007)).rg, b=texture2D(tRausch,p*.017-t*vec2(.006,.009)).gb, c=texture2D(tRausch,p*.0061+t*vec2(.0022,-.001)).br, d=texture2D(tRausch,p*.16+t*vec2(-.03,.02)).ra; return (a-.5)*.9+(b-.5)*1.1+(c-.5)*.8+(d-.5)*.45; }
    void main(){ vec3 V=cameraPosition-vW; float D=length(V); V/=D; vec4 N=nebel(vW); vec2 w=welle(vW.xz); float ruhig=(vW.y>0.?.16:1.)*(.34+.50*texture2D(tRausch,vW.xz*.0017+uZeit*.0008).r); vec3 n=normalize(vec3(w.x*.085*ruhig,1.,w.y*.085*ruhig));
      float f=.02+.98*pow(1.-max(dot(n,V),0.),5.); f=clamp(f,0.,.92); vec4 q=uSpM*vec4(vW,1.); vec2 u=q.xy/q.w; 
      /* in Blickrichtung langgezogen: mehrere Abfragen untereinander */
      float str=clamp(.05+34./max(D,60.)*.12,.0,.13)*(vW.y>0.?.3:1.); vec3 s=vec3(0); float g=0.; float j=h2(gl_FragCoord.xy*.5); for(int i=0;i<7;i++){ float t=(float(i)+j)/7.; float k=1.-.55*t; vec2 o=vec2(w.x*.020*ruhig*(1.+t),(w.y*.018-(t-.25)*str*1.9)*mix(ruhig,.75,.6)); vec3 q=min(textureLod(tSpiegel,clamp(u+o,.002,.998),.4+1.5*t).rgb,vec3(7.)); s+=q*k*(1.+1.1*min(dot(q,vec3(.3,.5,.2)),2.)); g+=k; } s/=g;
      vec3 tief=vec3(.010,.020,.026)+vec3(.012,.022,.028)*ruhig; float gl=texture2D(tGlut,vW.xz/6000.+.5,4.).a; vec3 c=mix(tief+vec3(1.,.45,.15)*gl*.05,s*vec3(.66,.72,.80),f); gl_FragColor=vec4(c*N.a+N.rgb,1.); }` });
  const g = new THREE.PlaneGeometry(9000, 9000); g.rotateX(-Math.PI / 2); const m = new THREE.Mesh(g, mat); m.position.y = WASSER; m.frustumCulled = false; m.renderOrder = -1; m.userData.u = uS;
  const pl = new THREE.Plane(), hoch = new THREE.Vector3(0, 1, 0), c4 = new THREE.Vector4(), q4 = new THREE.Vector4(); const versteckt = m.userData.versteckt = []; const k = new THREE.PerspectiveCamera(); k.layers.enableAll(); const a = new THREE.Vector3(), b = new THREE.Vector3(), o = new THREE.Vector3();
  m.userData.spiegle = (r, szene, cam, ziel) => {
    a.setFromMatrixPosition(cam.matrixWorld); b.set(0, 0, -1).transformDirection(cam.matrixWorld); o.set(0, 1, 0).transformDirection(cam.matrixWorld); const y = 2 * SPIEGEL.y - a.y;
    k.position.set(a.x, y, a.z); k.up.set(o.x, -o.y, o.z); k.lookAt(a.x + b.x, y - b.y, a.z + b.z); k.projectionMatrix.copy(cam.projectionMatrix); k.projectionMatrixInverse.copy(cam.projectionMatrixInverse); k.near = cam.near; k.far = cam.far; k.updateMatrixWorld(); k.matrixWorldInverse.copy(k.matrixWorld).invert();
    uS.uSpM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(k.projectionMatrix).multiply(k.matrixWorldInverse);
    /* alles unter dem Wasserspiegel wegschneiden (schräge Nahebene) */
    pl.setFromNormalAndCoplanarPoint(hoch, o.set(0, SPIEGEL.y - .02, 0)).applyMatrix4(k.matrixWorldInverse); const e = k.projectionMatrix.elements; c4.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant); q4.set((Math.sign(c4.x) + e[8]) / e[0], (Math.sign(c4.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); c4.multiplyScalar(2 / c4.dot(q4)); e[2] = c4.x; e[6] = c4.y; e[10] = c4.z + 1; e[14] = c4.w;
    m.visible = false; r.setRenderTarget(ziel); r.clear(); versteckt.forEach(x => x.visible = false); r.render(szene, k); versteckt.forEach(x => x.visible = true); m.visible = true; uS.tSpiegel.value = ziel.texture;
  };
  return m;
}
