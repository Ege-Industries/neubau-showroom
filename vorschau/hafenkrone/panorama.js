// Fotografierter Ausblick: ein echtes Panoramafoto (Higgsfield, aus dem 3D-Rundblick erzeugt) fest in der 3D-Welt.
// Das Foto zeigt den Rundblick von einem Augpunkt aus, ohne Wohnung. Bildbreite = Gierwinkel, Bildhöhe = Neigung (gleich verteilt).
// Im Shader läuft der Sehstrahl der Kamera bis zu einem senkrechten Zylinder um den Augpunkt (Radius ~600 m); der Treffpunkt, vom
// Augpunkt aus gesehen, gibt die Stelle im Foto. Senkrechter Zylinder, damit Türme auch abseits des Augpunkts gerade bleiben
// (mit Boden-Ebene darunter knickten sie im Flur). Die Stadt bewegt sich beim Gehen dadurch etwas weniger als echt, das fällt nicht auf.
// Am Rand des Fotos blendet es in die 3D-Skyline (skyline.js) über.
// Farben: Die Seite tont mit ACES; hier wird das umgekehrt gerechnet, damit das Foto am Ende so aussieht wie das Foto.
// Daten: PROJEKT.ausblickFotos in daten.js. Ein Foto gilt für Kamerahöhen ±15 m um seinen Augpunkt.
// Zwei Arten: Rundum-Foto (gier/neig = Winkelbereich, gleich verteilt; gier [-180, 180] = volle 360°, ohne Naht hinten) oder flaches Foto (flach: { hfov, gier, neig, wasser }):
// ein normales Kamerafoto mit hfov Grad Bildbreite, Bildmitte in Richtung gier/neig; wasser = Höhe der Wasserlinie im Bild (0 oben,
// 1 unten), sie wird auf die Höhe gelegt, in der man vom Augpunkt aus das ferne Ufer sieht. Jede Ebene ist ein eigenes Netz;
// spätere Einträge liegen über früheren. aus: true = erst mit APP.PANO.schalte(i, true) sichtbar (für Tests).
import * as THREE from 'three';

const ACES_EIN = new THREE.Matrix3().set(0.59719, 0.35458, 0.04823, 0.07600, 0.90834, 0.01566, 0.02840, 0.13383, 0.83777);
const ACES_AUS = new THREE.Matrix3().set(1.60475, -0.53108, -0.07367, -0.10208, 1.10813, -0.00605, -0.00327, -0.07276, 1.07602);
const GRAD = Math.PI / 180;
const VS = `varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const FS = `
      uniform sampler2D bild; uniform vec3 auge; uniform vec4 feld, flach; uniform float radius, rand, belicht, voll; uniform mat3 einInv, ausInv;
      varying vec3 vW;
      // Umkehrung der ACES-Kurve von three.js (RRTAndODTFit), begrenzt, damit nichts überstrahlt
      float fitInv(float y) { y = clamp(y, 0.0, 0.83); float A = 1.0 - 0.983729 * y, B = 0.0245786 - 0.4329510 * y, C = -(0.000090537 + 0.238081 * y);
        return (-B + sqrt(max(B * B - 4.0 * A * C, 0.0))) / (2.0 * A); }
      void main() {
        vec3 o = cameraPosition, d = normalize(vW - cameraPosition);
        vec2 q = o.xz - auge.xz; float a = max(dot(d.xz, d.xz), 1e-6), b = dot(q, d.xz), c = dot(q, q) - radius * radius;
        float t = (-b + sqrt(max(b * b - a * c, 0.0))) / a;          // senkrechter Zylinder um den Augpunkt
        vec3 p = o + d * t - auge;
        vec2 uv;
        if (flach.x > 0.0) {   // flaches Foto: Strahl auf die Bildebene projizieren (flach = tan(hfov/2), tan(vfov/2), gier, neig)
          float cg = cos(flach.z), sg = sin(flach.z), cn = cos(flach.w), sn = sin(flach.w);
          vec3 r = vec3(cg * p.x - sg * p.z, p.y, sg * p.x + cg * p.z);        // um -gier drehen: Bildmitte zeigt nach -z
          r = vec3(r.x, cn * r.y + sn * r.z, -sn * r.y + cn * r.z);              // um -neig kippen
          if (r.z > -1e-3) discard;
          uv = vec2(0.5 + r.x / -r.z / (2.0 * flach.x), 0.5 + r.y / -r.z / (2.0 * flach.y));
        } else uv = vec2((atan(p.x, -p.z) - feld.x) / (feld.y - feld.x), (atan(p.y, length(p.xz)) - feld.z) / (feld.w - feld.z));
        float al = (voll > 0.5 ? 1.0 : smoothstep(0.0, rand, uv.x) * smoothstep(0.0, rand, 1.0 - uv.x)) * smoothstep(0.0, rand * 2.0, uv.y) * smoothstep(0.0, rand * 2.0, 1.0 - uv.y);   // 360°: links und rechts nicht ausblenden
        if (al <= 0.0) discard;
        vec3 L = texture2D(bild, vec2(voll > 0.5 ? fract(uv.x) : clamp(uv.x, 0.0, 1.0), clamp(uv.y, 0.0, 1.0))).rgb;
        vec3 y = ausInv * L;
        vec3 v = vec3(fitInv(y.r), fitInv(y.g), fitInv(y.b));
        gl_FragColor = vec4(max(einInv * v / (belicht / 0.6), 0.0), al);
      }`;

function ebene(renderer) {
  const u = {
    bild: { value: null }, auge: { value: new THREE.Vector3() }, feld: { value: new THREE.Vector4() }, flach: { value: new THREE.Vector4() },
    radius: { value: 600 }, rand: { value: 0.045 }, belicht: { value: 1 }, voll: { value: 0 },
    einInv: { value: ACES_EIN.clone().invert() }, ausInv: { value: ACES_AUS.clone().invert() },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: u, side: THREE.BackSide, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false,
    vertexShader: VS, fragmentShader: FS,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(3000, 48, 24), mat);
  mesh.frustumCulled = false; mesh.visible = false; mesh.userData.keinAO = true;
  return { mesh, u };
}
export function bauePanorama(renderer, liste, handy) {
  const gruppe = new THREE.Group(), E = liste.map((e, i) => { const x = ebene(renderer); x.mesh.renderOrder = 9999 + i; x.an = !e.aus; gruppe.add(x.mesh); return x; });
  const tex = {}, lader = new THREE.TextureLoader();
  const lade = e => {
    if (tex[e.bild] !== undefined) return tex[e.bild];
    tex[e.bild] = null;
    lader.load(e.bild + (handy ? '-handy.jpg' : '.jpg'), t => {
      t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy();
      t.wrapS = e.gier && e.gier[1] - e.gier[0] >= 359.9 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true; tex[e.bild] = t;
    });
    return null;
  };
  liste.forEach(lade);   // gleich laden: Raumansicht und Aufnahmen sollen nicht auf das Foto warten
  return {
    mesh: gruppe, ebenen: E,
    bereit: () => liste.every(e => tex[e.bild]),
    schalte: (i, an) => { if (E[i]) E[i].an = an; },
    // jedes Bild vor dem Rendern: Ebenen passend zur Kamerahöhe einschalten
    pruefe(cam, an, belicht) {
      liste.forEach((e, i) => {
        const x = E[i], t = an && x.an && Math.abs(cam.position.y - e.auge[1]) < 15 && lade(e);
        x.mesh.visible = !!t; if (!t) return;
        const u = x.u; u.bild.value = t; u.auge.value.fromArray(e.auge); u.radius.value = e.radius || 600; u.belicht.value = belicht || 1;
        u.rand.value = e.rand || 0.045;
        if (e.flach) {
          const f = e.flach, th = Math.tan(f.hfov * GRAD / 2), tv = th * t.image.height / t.image.width;
          // Wasserlinie (Anteil von oben) auf den Blickwinkel des fernen Ufers legen: vom Augpunkt aus etwa 1,8° unter dem Horizont
          const neig = (f.neig ?? 0) * GRAD + (f.wasser !== undefined ? Math.atan((f.wasser - 0.5) * 2 * tv) - (f.ufer ?? 1.8) * GRAD : 0);
          u.flach.value.set(th, tv, (f.gier || 0) * GRAD, neig);
        } else { u.flach.value.set(0, 0, 0, 0); u.feld.value.set(e.gier[0] * GRAD, e.gier[1] * GRAD, e.neig[0] * GRAD, e.neig[1] * GRAD); }
        u.voll.value = e.gier && e.gier[1] - e.gier[0] >= 359.9 ? 1 : 0;
        x.mesh.position.copy(cam.position);
      });
    },
  };
}
