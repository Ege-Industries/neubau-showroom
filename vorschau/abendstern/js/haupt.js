import { THREE, U, V3, klemm, sanft, handy, rauschBild } from './kern.js';
import { baueStadt, baueBoden } from './stadt.js';
import { baueTurm, baueVorplatz, TU } from './turm.js';
import { baueWasser, SPIEGEL } from './wasser.js';
import { baueHimmel, rechneHimmel } from './himmel.js';
import { baueUmgebung } from './umgebung.js';
import { Bild } from './bild.js';
import { ladeWohnung, spiegle, zoneVon } from './wohnung.js';
import { Bedienung } from './bedienung.js';
import { Rund } from './rund.js';
const Q = new URLSearchParams(location.search), leinwand = document.getElementById('bild'), lade = document.getElementById('lade'), test = Q.has('test');
const melde = t => { document.body.classList.remove('bereit'); lade.textContent = t; };
try { starte(); } catch (e) { console.error(e); melde('Diese Ansicht braucht 3D-Grafik (WebGL 2). Bitte einen aktuellen Browser verwenden oder die Hardwarebeschleunigung einschalten.'); }
function starte() {
  const gl = leinwand.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('kein WebGL 2');
  const r = new THREE.WebGLRenderer({ canvas: leinwand, context: gl, antialias: false, alpha: false, depth: false, stencil: false });
  r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping; r.autoClear = false; r.info.autoReset = false; r.setClearColor(0, 1);
  const t0 = performance.now(), bild = new Bild(r); U.tRausch.value = rauschBild();
  const himmelZ = rechneHimmel(r, bild.vb, handy ? 1024 : 2048, handy ? 384 : 768, handy ? 40 : 64); U.tHimmel.value = himmelZ.texture;
  const szene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(36, 1, 2, 12000); szene.matrixWorldAutoUpdate = true;
  const stadt = baueStadt(), boden = baueBoden(), turm = baueTurm(), platz = baueVorplatz(), wasser = baueWasser(), himmel = baueHimmel(); const leben = baueUmgebung(stadt.punktMat, wasser.material); wasser.userData.versteckt.push(leben.becken); szene.add(leben.gruppe, himmel, stadt.gruppe, boden, turm, platz, wasser);
  /* Ebene 0: Stadt, 1: Turm fest, 2: Turm durchsichtig */
  turm.traverse(o => { if (o.isMesh) o.layers.set(o.material.transparent ? 2 : 1); }); cam.layers.enableAll(); const schein = turm.userData.schein, glasFern = [];
  const S = window.ABENDSTERN = { THREE, szene, cam, r, bild, U, TU, turm, stadt, wasser, himmel, zeiten: { bau: performance.now() - t0 }, az: -.30, el: -.115, ab: 372, ziel: V3(0, 73, 0), fov: 34, halt: false, handy };
  S.schein = v => { schein.visible = v > .02; };
  function groesse() { const b = innerWidth, h = innerHeight; bild.groesse(b, h, Math.min(devicePixelRatio || 1, handy ? 1.75 : 2)); cam.aspect = b / h; }
  addEventListener('resize', groesse); groesse(); const bed = S.bed = new Bedienung(S, leinwand);
  const ebene = (nah, fern, a, b, l) => { cam.near = nah; cam.far = fern; cam.updateProjectionMatrix(); cam.layers.set(l); gl.depthRange(a, b); };
  S.male = function (dt) {
    U.uZeit.value += dt; stadt.lauf(dt); leben.lauf(dt); U.uHimmelDreh.value += dt * .00006; r.info.reset(); if (!S.hand) bed.lauf(dt);
    cam.near = 2; cam.far = 12000; cam.fov = S.fov; cam.layers.enableAll(); if (!S.frei) { const el = S.hand ? S.el : S.elW ?? S.el, c = Math.cos(el); cam.position.set(S.ziel.x + Math.sin(S.az) * c * S.ab, S.ziel.y + Math.sin(el) * S.ab, S.ziel.z + Math.cos(S.az) * c * S.ab); cam.lookAt(S.ziel); } cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    /* 360°-Bild deckt voll: nur noch dieses zeichnen, und nur wenn sich der Blick bewegt */
    const voll = bed.modus === 'wohnung' && bed.rm >= 1, mass = S.wohnung?.gruppe.scale.x; if (voll) { const a = [bed.gier, bed.nick, S.fov, cam.aspect, leinwand.width, leinwand.height].join(); if (a !== S.alt) { S.alt = a; S.rund.male(bed.raumZiel, bed.gier, bed.nick, S.fov, cam.aspect, 1, mass); } return; } S.alt = '';
    SPIEGEL.y = cam.position.y < 26 && Math.hypot(cam.position.x, cam.position.z) < 75 ? .3 : -3; const P = stadt.punktMat.uniforms.uHoehe; P.value = bild.rt.spiegel.height; wasser.userData.spiegle(r, szene, cam, bild.rt.spiegel); P.value = bild.h;
    const W = S.wohnung; if (S.nah && W) { const a = W.U.uAuge.value; spiegle(W, S, zoneVon(a.x, a.z)); } r.setRenderTarget(bild.rt.haupt); r.clear();
    if (S.nah && W) { /* nah am Turm: Wohnung und Turm mit feiner Tiefe vorn, Stadt dahinter */
      const H = bild.rt.haupt; H.samples = 0;   /* Kantenglättung erst nach dem letzten Durchgang auflösen */
      ebene(.05, 900, 0, .1, 1); r.render(W.szene, cam); r.render(szene, cam); ebene(2, 12000, .1, 1, 0); r.render(szene, cam); ebene(.05, 900, 0, .1, 2); r.render(szene, cam); H.samples = 4; r.render(W.szene, cam); gl.depthRange(0, 1);
    } else r.render(szene, cam);
    bild.fertig(); if (bed.modus === 'wohnung' && bed.rm > 0) S.rund.male(bed.raumZiel, bed.gier, bed.nick, S.fov, cam.aspect, sanft(0, 1, bed.rm), mass);
  };
  document.addEventListener('visibilitychange', () => { S.alt = ''; });
  let vor = performance.now(); function takt(t) { requestAnimationFrame(takt); const dt = Math.min(.1, (t - vor) / 1000); vor = t; if (S.halt || dt <= 0 || S.verloren) return; S.male(Math.min(dt, .05)); S.bilder = (S.bilder || 0) + 1; if (S.bilder > 40 && !test && !document.hidden && !S.alt) bild.regle(dt); } requestAnimationFrame(takt);
  S.messe = (n = 24) => { const g = gl, p = new Uint8Array(4); S.halt = true; S.male(1 / 60); g.bindFramebuffer(g.FRAMEBUFFER, null); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, p); const a = performance.now(); for (let i = 0; i < n; i++) { S.male(1 / 60); g.bindFramebuffer(g.FRAMEBUFFER, null); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, p); } S.halt = false; return +((performance.now() - a) / n).toFixed(2); };
  leinwand.addEventListener('webglcontextlost', e => { e.preventDefault(); S.verloren = true; melde('Die Grafik wurde vom Gerät angehalten. Bitte die Seite neu laden.'); });
  if (handy || matchMedia('(pointer: coarse)').matches) { document.getElementById('hilfe').textContent = 'Ziehen dreht, zwei Finger gehen näher.'; document.getElementById('hilfe2').textContent = 'Boden antippen zum Hingehen, ziehen zum Umsehen.'; document.getElementById('hilfe3').textContent = 'Ziehen zum Umsehen, zwei Finger gehen näher.'; }
  const bereit = () => { document.body.classList.add('bereit'); window.__fertig = true; }; requestAnimationFrame(() => requestAnimationFrame(() => (document.fonts?.ready || Promise.resolve()).then(bereit)));
  const knopf = document.getElementById('hinein'); setTimeout(async () => { const a = performance.now(); try { const [W, daten] = await Promise.all([ladeWohnung(r, himmel), fetch('360/rundblick.json').then(a => { if (!a.ok) throw new Error('rundblick.json ' + a.status); return a.json(); })]), R = S.rund = new Rund(r, daten); W.gruppe.traverse(o => { if (o.isMesh) o.layers.set(o.material.transparent ? 2 : 1); }); W.szene.layers?.enableAll(); bed.bereit(W, R); R.laden(R.ankunft); W.gruppe.traverse(o => { if (o.isMesh) o.layers.set(o.material.transparent ? 2 : 1); }); S.zeiten.wohnung = performance.now() - a; /* Shader schon jetzt übersetzen, damit der Flug nicht stockt */ W.gruppe.visible = true; cam.layers.enableAll(); try { await r.compileAsync(W.szene, cam); } catch {} W.gruppe.visible = false; S.wohnungDa = true; } catch (e) { console.error('Wohnung', e); knopf.textContent = 'Wohnung nicht geladen'; } }, test && Q.has('leer') ? 1e9 : 900);
}
