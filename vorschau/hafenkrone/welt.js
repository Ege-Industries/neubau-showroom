// Umgebung zur blauen Stunde: Himmel, Wasser mit Spiegelung, Stadt, Promenade und der Turm.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { baueSkyline } from './skyline.js';

const GLSL_NOISE = `
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float h31(vec3 p){ p = fract(p*vec3(.1031,.1030,.0973)); p += dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float s=0., a=.5; for(int i=0;i<5;i++){ s+=a*n2(p); p*=2.03; a*=.5; } return s; }
`;

export const FARBEN = { oben: '#132a52', mitte: '#3a679f', horizont: '#a9bed6', glut: '#ffa577', nebel: '#6f86a6' };   // blaue Stunde

export function himmelMaterial() {
  const c = k => new THREE.Color(FARBEN[k]);
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { oben: { value: c('oben') }, mitte: { value: c('mitte') }, hor: { value: c('horizont') }, glut: { value: c('glut') }, hell: { value: 1 }, zeit: { value: 0 }, gs: { value: 0.28 } },
    vertexShader: `varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix*modelViewMatrix*vec4(position,1.); gl_Position = p.xyww; }`,
    fragmentShader: `uniform vec3 oben, mitte, hor, glut; uniform float hell, zeit, gs; varying vec3 vD; ${GLSL_NOISE}
      void main(){ vec3 d = normalize(vD); float h = d.y;
        vec3 c = mix(hor, mitte, smoothstep(0.0, 0.22, h)); c = mix(c, oben, smoothstep(0.22, 0.85, h));
        float g = pow(max(dot(normalize(d.xz+1e-4), normalize(vec2(0.35,-1.0))),0.), 3.) * exp(-max(h,0.)*9.);
        c += glut * g * gs; c += glut * pow(g, 0.6) * exp(-max(h,0.)*24.) * max(gs - 0.28, 0.) * 1.6;   // Skyline-Ausblick: warmes Band am Horizont
        vec2 uv = d.xz/(max(h,0.)+0.18);
        float n = fbm(uv*0.9 + vec2(3.1, 1.7) + zeit*vec2(0.011, 0.003)); float n2v = fbm(uv*2.4 + 7. + zeit*vec2(0.019, 0.006));   // Wolken ziehen langsam
        float cl = smoothstep(0.5, 0.82, n*0.75+n2v*0.35) * smoothstep(0.03, 0.2, h) * (1.-smoothstep(0.55,0.95,h));
        vec3 wolke = mix(vec3(0.86,0.9,0.97), vec3(1.0,0.86,0.78), 0.25 + 0.3*g);
        c = mix(c, wolke*hell, cl*0.6);
        c = mix(c, hor*0.7, smoothstep(0.0, -0.08, h));
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

function rng(s) { return () => ((s = (s * 16807) % 2147483647) / 2147483647); }

// ---------- Stadt: viele Quader, Fenster im Shader
function stadtListe() {
  const R = rng(42), liste = [];
  const fest = [[-98, -46, 26, 22, 74], [104, -60, 24, 24, 66], [-150, -30, 34, 26, 42], [162, -36, 30, 30, 48], [-58, -78, 28, 24, 36], [60, -86, 26, 26, 40]];
  fest.forEach(f => liste.push(f));
  for (let i = 0; i < 320; i++) {
    const x = (R() * 2 - 1) * 900, z = -40 - R() * 900;
    if (Math.abs(x) < 40 && z > -120) continue;
    const nah = Math.abs(x) < 260 && z > -320;
    const h = nah ? 12 + R() * 34 : 10 + R() * 44 * (R() < 0.15 ? 1.8 : 1);
    liste.push([x, z, 18 + R() * 26, 16 + R() * 24, h]);
  }
  for (let i = 0; i < 40; i++) { const x = (R() < 0.5 ? -1 : 1) * (75 + R() * 500); const z = -6 - R() * 60; liste.push([x, z, 16 + R() * 20, 14 + R() * 18, 10 + R() * 26]); }
  return liste;
}
export const STADT_MATS = [];
function stadt(liste) {
  const geo = new THREE.BoxGeometry(1, 1, 1); geo.translate(0, 0.5, 0);
  const m = new THREE.ShaderMaterial({
    uniforms: { nebel: { value: new THREE.Color(FARBEN.nebel) }, basis: { value: 1 } },
    vertexShader: `varying vec3 vW; varying vec3 vN; varying float vS;
      void main(){ vec4 w = modelMatrix*instanceMatrix*vec4(position,1.); vW = w.xyz; vN = normalize(mat3(modelMatrix*instanceMatrix)*normal);
        vS = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898,78.233)))*43758.5453); gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform vec3 nebel; uniform float basis; varying vec3 vW; varying vec3 vN; varying float vS; ${GLSL_NOISE}
      void main(){
        vec3 base = mix(vec3(0.075,0.095,0.135), vec3(0.15,0.17,0.215), vS) * basis * mix(0.55, 1.05, smoothstep(0., 70., vW.y));
        float sh = vN.y > 0.5 ? 0.6 : (abs(vN.x) > 0.5 ? 0.78 : 1.0);
        float along = abs(vN.x) > 0.5 ? vW.z : vW.x;
        vec2 cell = vec2(floor(along/2.4), floor(vW.y/3.3)); vec2 f = vec2(fract(along/2.4), fract(vW.y/3.3));
        float win = step(0.16,f.x)*step(f.x,0.84)*step(0.22,f.y)*step(f.y,0.86) * step(0.5, 1.-vN.y) * step(4.0, vW.y);
        float lit = step(0.84 - vS*0.08, h21(cell + vS*31.));
        vec3 c = base*sh;
        c = mix(c, vec3(0.05,0.075,0.11)*sh, win*0.75);
        c += win*lit*mix(vec3(1.0,0.62,0.32), vec3(0.95,0.85,0.7), h21(cell*3.1)*0.6)*0.85;
        // gegen Flimmern: sind die Fenster kleiner als ~3 Pixel, nur noch den Mittelwert zeigen
        vec2 fw = fwidth(vec2(along/2.4, vW.y/3.3));
        float fein = smoothstep(0.18, 0.4, max(fw.x, fw.y));
        float wa = 0.44 * step(0.5, 1.-vN.y) * step(4.0, vW.y);
        vec3 mittel = mix(base*sh, vec3(0.05,0.075,0.11)*sh, wa*0.75) + wa*0.2*vec3(0.98,0.7,0.45)*0.85;
        c = mix(c, mittel, fein);
        float d = length(vW - cameraPosition);
        c = mix(c, nebel, smoothstep(380., 1700., d)*0.75);
        gl_FragColor = vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  STADT_MATS.push(m);
  const im = new THREE.InstancedMesh(geo, m, liste.length);
  const o = new THREE.Object3D();
  liste.forEach(([x, z, w, d, h], i) => { o.position.set(x, 1, z); o.scale.set(w, h, d); o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
  im.frustumCulled = false;
  return im;
}

// ---------- Palmen
function palmenGeo() {
  const teile = [];
  const st = new THREE.CylinderGeometry(0.16, 0.24, 8, 8, 6); st.translate(0, 4, 0);
  const p = st.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) + Math.pow(y / 8, 2) * 0.7); }
  teile.push(st);
  for (let i = 0; i < 10; i++) {
    const w = new THREE.PlaneGeometry(0.7, 3.4, 1, 4); w.translate(0, 1.7, 0);
    const q = w.attributes.position; for (let k = 0; k < q.count; k++) { const y = q.getY(k); q.setZ(k, -Math.pow(y / 3.4, 2) * 1.6); q.setX(k, q.getX(k) * (1 - y / 4)); }
    w.rotateX(-1.1); w.rotateY(i / 10 * Math.PI * 2); w.translate(0.7, 8, 0); teile.push(w);
  }
  return mergeGeometries(teile.map(g => g.toNonIndexed()));
}

// ---------- Turm
export function baueTurm(T, envMap) {
  const W = T.breite, D = T.tiefe, y0 = 1, eh = T.eh;
  const fy = f => y0 + T.lobby + (f - T.erste) * eh;
  const grp = new THREE.Group(), etagen = new Map();
  const uni = { uLobby: { value: y0 + T.lobby }, uEH: { value: eh }, uErste: { value: T.erste }, uSel: { value: -10 }, uSelAmt: { value: 0 }, uAn: { value: 99 } };
  const glas = new THREE.MeshStandardMaterial({ color: '#6a84a0', metalness: 0.9, roughness: 0.08, envMap, envMapIntensity: 0.95, side: THREE.DoubleSide });
  glas.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, uni);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vWN;')
      .replace('#include <project_vertex>', '#include <project_vertex>\n vW = (modelMatrix*vec4(transformed,1.)).xyz; vWN = normalize(mat3(modelMatrix)*objectNormal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vW; varying vec3 vWN; uniform float uLobby, uEH, uErste, uSel, uSelAmt, uAn; ${GLSL_NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float along = abs(vWN.x) > 0.5 ? vW.z : vW.x;
        float fl = floor((vW.y - uLobby)/uEH) + uErste; float fy = fract((vW.y - uLobby)/uEH);
        float px = fract(along/1.5); float pi = floor(along/1.5);
        float mull = smoothstep(0.0,0.035,px)*smoothstep(1.0,0.965,px);
        mull = mix(mull, 0.93, smoothstep(0.06, 0.25, fwidth(along/1.5)));   // dünne Pfosten aus der Ferne nicht flimmern lassen
        float side = abs(vWN.x) > 0.5 ? sign(vWN.x)*2. : sign(vWN.z);
        float hh = h31(vec3(fl, pi, side));
        float innen = smoothstep(0.1,0.16,fy)*(1.-smoothstep(0.93,0.99,fy));
        diffuseColor.rgb *= mix(0.25, 1.0, mull);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float lit = step(0.74, hh);
        lit *= smoothstep(0.0, 2.0, uAn - (fl - uErste) - h31(vec3(pi, fl, 7.))*6.);   // Start: Etage für Etage, jedes Fenster etwas versetzt
        totalEmissiveRadiance += vec3(1.0,0.6,0.3) * lit * innen * mull * (0.4+0.45*h31(vec3(pi,fl,3.)));
        totalEmissiveRadiance += vec3(0.03,0.045,0.07) * innen * mull;
        float sel = abs(fl - uSel) < 0.5 ? uSelAmt : 0.0;
        totalEmissiveRadiance += vec3(1.0,0.78,0.5) * sel * innen * mull * (0.55 + 0.6*step(0.35,hh));`);
  };
  const platte = new THREE.MeshStandardMaterial({ color: '#f1eee8', roughness: 0.55, envMap, envMapIntensity: 1.1 });
  const gel = new THREE.MeshStandardMaterial({ color: '#c4d9e6', transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0.2, envMap, depthWrite: false });
  const lobbyM = new THREE.MeshStandardMaterial({ color: '#2a2f36', emissive: '#e8964f', emissiveIntensity: 0.55, roughness: 0.2, metalness: 0.4 });
  const dunkel = new THREE.MeshStandardMaterial({ color: '#2b2b2e', roughness: 0.5, metalness: 0.4 });
  const glutM = new THREE.MeshBasicMaterial({ color: '#ffd9a8' });

  // Umriss je Etage: Rechteck, oben L-Form mit Terrasse vorne rechts
  const rechteck = [[-W / 2, -D / 2], [W / 2, -D / 2], [W / 2, D / 2], [-W / 2, D / 2]];
  const lform = [[-W / 2, -D / 2], [W / 2, -D / 2], [W / 2, 0], [4, 0], [4, D / 2], [-W / 2, D / 2]];
  const huelle = (umriss, ya, h) => {
    const gs = [];
    for (let i = 0; i < umriss.length; i++) {
      const [ax, az] = umriss[i], [bx, bz] = umriss[(i + 1) % umriss.length];
      const len = Math.hypot(bx - ax, bz - az), g = new THREE.PlaneGeometry(len, h);
      const nx = (bz - az) / len, nz = -(bx - ax) / len; // nach außen (Umriss im Uhrzeigersinn von oben)
      g.rotateY(Math.atan2(nx, nz)); g.translate((ax + bx) / 2, ya + h / 2, (az + bz) / 2); gs.push(g);
    }
    return mergeGeometries(gs);
  };
  const ring = (w, d, ya, h, dick) => {
    const gs = [];
    for (const [sx, sz, lx, lz] of [[0, -d / 2, w, dick], [0, d / 2, w, dick], [-w / 2, 0, dick, d], [w / 2, 0, dick, d]]) { const g = new THREE.BoxGeometry(lx, h, lz); g.translate(sx, ya + h / 2, sz); gs.push(g); }
    return mergeGeometries(gs);
  };

  for (let f = T.erste; f <= T.etagen; f++) {
    const g = new THREE.Group(), y = fy(f), oben = f === T.etagen;
    g.add(new THREE.Mesh(new THREE.BoxGeometry(W + 2.2, 0.5, D + 2.2).translate(0, y + 0.25, 0), platte));
    g.add(new THREE.Mesh(huelle(oben ? lform : rechteck, y + 0.32, eh - 0.32), glas));
    g.add(new THREE.Mesh(ring(W + 2.1, D + 2.1, y + 0.32, 1.05, 0.04), gel));
    etagen.set(f, g); grp.add(g);
  }
  // Lobby, Dach, Krone
  const lob = new THREE.Mesh(new THREE.BoxGeometry(W - 2, T.lobby, D - 2).translate(0, y0 + T.lobby / 2, 0), lobbyM); grp.add(lob);
  for (let x = -W / 2 + 1; x <= W / 2 - 1; x += 5.6) for (const z of [-D / 2 + 1, D / 2 - 1]) grp.add(new THREE.Mesh(new THREE.BoxGeometry(0.6, T.lobby, 0.6).translate(x, y0 + T.lobby / 2, z), dunkel));
  const dachY = fy(T.etagen) + eh;
  const dach = new THREE.Group();
  dach.add(new THREE.Mesh(new THREE.BoxGeometry(W + 3.4, 0.9, D + 3.4).translate(0, dachY + 0.45, 0), platte));
  dach.add(new THREE.Mesh(new THREE.BoxGeometry(W + 3.2, 0.06, D + 3.2).translate(0, dachY - 0.02, 0), glutM));
  for (const sx of [-1, 1]) dach.add(new THREE.Mesh(new THREE.BoxGeometry(0.9, eh * 3 + 0.9, D + 3.4).translate(sx * (W / 2 + 1.7), dachY - eh * 3 + (eh * 3 + 0.9) / 2, 0), platte));
  grp.add(dach);

  // Rahmen für die gewählte Etage
  const rahmen = new THREE.Group(), rm = new THREE.MeshBasicMaterial({ color: '#f6e7c1', transparent: true, opacity: 0 });
  const rw = W + 2.6, rd = D + 2.6, rh = eh, t = 0.36;
  for (const [x, y, z, lx, ly, lz] of [[0, 0, rd / 2, rw, t, t], [0, rh, rd / 2, rw, t, t], [-rw / 2, rh / 2, rd / 2, t, rh, t], [rw / 2, rh / 2, rd / 2, t, rh, t],
    [-rw / 2, 0, 0, t, t, rd], [rw / 2, 0, 0, t, t, rd], [-rw / 2, rh, 0, t, t, rd], [rw / 2, rh, 0, t, t, rd]]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(lx, ly, lz), rm); b.position.set(x, y, z); rahmen.add(b);
  }
  rahmen.visible = false; grp.add(rahmen);

  // Trefferkörper für die Maus
  const hy0 = fy(T.erste), hy1 = fy(T.etagen) + eh;
  const treffer = new THREE.Mesh(new THREE.BoxGeometry(W + 2.2, hy1 - hy0, D + 2.2).translate(0, (hy0 + hy1) / 2, 0), new THREE.MeshBasicMaterial());
  treffer.visible = false; grp.add(treffer);

  return { group: grp, etagen, dach, uni, rahmen, rm, treffer, fy, W, D, hoehe: dachY + 0.9 };
}

// Wasser: der Spiegel von three.js, dazu kleine Wellen – das Spiegelbild wandert zeilenweise leicht hin und her und wird
// etwas in die Länge gezogen. Jede Wellengröße wird ausgeblendet, sobald sie kleiner als ein paar Pixel wäre (sonst Flimmern).
const WASSER = {
  name: 'WasserShader',
  uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, zeit: { value: 0 } },
  vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW;
    void main(){ vUv = textureMatrix * vec4(position, 1.0); vW = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform vec3 color; uniform sampler2D tDiffuse; uniform float zeit; varying vec4 vUv; varying vec3 vW; ${GLSL_NOISE}
    float ov(float b, float l){ return b < 0.5 ? 2.0*b*l : 1.0 - 2.0*(1.0-b)*(1.0-l); }
    vec2 welle(vec2 p, float t){ return vec2(n2(p + vec2(t*0.21, t*0.33)), n2(p*1.7 + vec2(-t*0.17, t*0.29) + 5.3)) - 0.5; }
    void main(){
      // Zeilen mit gleichem Abstand auf dem Bildschirm (log der Entfernung), damit die Wellen auch im flachen Blick fein bleiben
      float d = length(vW - cameraPosition);
      vec2 p = vec2(vW.x*0.035, log(d)*46.0);
      float f = 1.0 - smoothstep(0.25, 0.6, max(fwidth(p.x), fwidth(p.y)));
      vec2 w = welle(p, zeit) + welle(p*vec2(0.4, 0.35) + 9.0, zeit*0.6);
      vec4 uv = vUv; uv.xy += vec2(w.x*0.0045, w.y*0.009) * f * uv.w;
      vec3 base = texture2DProj(tDiffuse, uv).rgb;
      gl_FragColor = vec4(ov(base.r, color.r), ov(base.g, color.g), ov(base.b, color.b), 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

export function baueWelt(renderer, T) {
  const welt = new THREE.Group();
  // Himmel, auch als Spiegelbild für das Glas
  const himmel = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), himmelMaterial()); himmel.scale.setScalar(3000); himmel.frustumCulled = false; himmel.renderOrder = -10;
  const pm = new THREE.PMREMGenerator(renderer);
  const hs = new THREE.Scene(); const hk = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), himmelMaterial()); hk.scale.setScalar(100); hs.add(hk);
  const envHimmel = pm.fromScene(hs, 0.02).texture;
  welt.add(himmel);

  // Wasser
  // Dunst-Fläche 5 cm über dem Wasser flackerte aus der Ferne → Farbe direkt im Spiegel abdunkeln
  const wasser = new Reflector(new THREE.PlaneGeometry(8000, 4000), { textureWidth: 1024, textureHeight: 1024, color: 0x566b84, clipBias: 0.003, shader: WASSER });
  wasser.rotation.x = -Math.PI / 2; wasser.position.set(0, 0.15, 24 + 2000); welt.add(wasser);

  // Promenade
  const boden = new THREE.Mesh(new THREE.BoxGeometry(3000, 1.2, 1500).translate(0, 0.4, 24 - 750), new THREE.MeshStandardMaterial({ color: '#30343b', roughness: 0.85 })); welt.add(boden);
  const kante = new THREE.Mesh(new THREE.BoxGeometry(3000, 0.3, 1.3).translate(0, 1.0, 23.45),   // 5 cm vor der Promenade (bündig = flackernde Linie am Ufer)
    new THREE.MeshStandardMaterial({ color: '#8d8a84', roughness: 0.7 })); welt.add(kante);
  const pg = palmenGeo(), pmat = new THREE.MeshStandardMaterial({ color: '#2a3527', roughness: 0.9, side: THREE.DoubleSide, emissive: '#3a2a12', emissiveIntensity: 0.25 });
  const lampen = [];
  for (let x = -64; x <= 64; x += 8) {
    if (Math.abs(x) < 6) continue;
    const p = new THREE.Mesh(pg, pmat); p.position.set(x + (Math.sin(x) * 0.8), 1, 17 + Math.cos(x * 1.7) * 1.2); p.rotation.y = x * 0.7; p.scale.setScalar(0.9 + Math.abs(Math.sin(x * 3.1)) * 0.3); welt.add(p);
    lampen.push(new THREE.Vector3(x + 4, 4.2, 21.5));
  }
  const lg = mergeGeometries(lampen.map(v => new THREE.SphereGeometry(0.22, 10, 8).translate(v.x, v.y, v.z)));
  welt.add(new THREE.Mesh(lg, new THREE.MeshBasicMaterial({ color: '#ffd9a0' })));
  const stadtNah = stadt(stadtListe()); welt.add(stadtNah);
  // Ausblick aus den Wohnungen: Skyline (nur Raumansicht, Schalter PROJEKT.ausblick)
  const skyline = baueSkyline(); skyline.group.visible = false; welt.add(skyline.group);

  // Anderes Ufer (nur in der Raumansicht sichtbar, im Turmbild läge es hinter der Kamera): moderner Stadtteil, Uferlichter, Brücke
  const gegenueber = new THREE.Group();
  {
    const R = rng(7), liste = [];
    for (let i = 0; i < 420; i++) {
      const x = (R() * 2 - 1) * 1700, z = 545 + Math.pow(R(), 0.8) * 1300;
      const nah = z < 760, turm = R() < (nah ? 0.1 : 0.05);
      liste.push([x, z, 18 + R() * 30, 16 + R() * 26, turm ? 60 + R() * 70 : nah ? 14 + R() * 26 : 12 + R() * 40]);
    }
    gegenueber.add(stadt(liste));
    const ufer = new THREE.Mesh(new THREE.BoxGeometry(5000, 1.6, 2600).translate(0, 0.2, 530 + 1300), new THREE.MeshStandardMaterial({ color: '#23272e', roughness: 0.9 }));
    gegenueber.add(ufer);
    const kai = new THREE.Mesh(new THREE.BoxGeometry(5000, 0.4, 3).translate(0, 1.1, 531), new THREE.MeshStandardMaterial({ color: '#6c6a66', roughness: 0.8 }));
    gegenueber.add(kai);
    const punkte = [];
    for (let x = -1700; x <= 1700; x += 14) punkte.push(new THREE.SphereGeometry(0.5, 8, 6).translate(x + R() * 3, 5, 536));
    // Brücke mit Lichtern links im Bild
    const bx = -460, bm = new THREE.MeshStandardMaterial({ color: '#3a3d43', roughness: 0.7 });
    gegenueber.add(new THREE.Mesh(new THREE.BoxGeometry(20, 1.6, 540).translate(bx, 16, 270), bm));
    for (let z = 60; z < 520; z += 92) gegenueber.add(new THREE.Mesh(new THREE.BoxGeometry(8, 16, 6).translate(bx, 8, z), bm));
    for (let z = 4; z <= 536; z += 11) for (const sx of [-9.5, 9.5]) punkte.push(new THREE.SphereGeometry(0.42, 8, 6).translate(bx + sx, 18.6, z));
    gegenueber.add(new THREE.Mesh(mergeGeometries(punkte), new THREE.MeshBasicMaterial({ color: '#ffd29a' })));
  }
  gegenueber.visible = false; welt.add(gegenueber);

  const turm = baueTurm(T, envHimmel);
  welt.add(turm.group);
  // Zeit für Wolken und Wellen (Sekunden)
  const tick = t => { himmel.material.uniforms.zeit.value = t; wasser.material.uniforms.zeit.value = t; };
  return { welt, himmel, wasser, turm, envHimmel, pm, gegenueber, stadtNah, boden, skyline, tick };
}
