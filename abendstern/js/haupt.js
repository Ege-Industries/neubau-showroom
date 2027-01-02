import { THREE, U, V3, klemm, sanft, handy, rauschBild } from './kern.js';
import { stand, halt, luft, START } from './eingang.js';
import { baueStadt, baueBoden, karten } from './stadt.js';
import { baueTurm, baueVorplatz, TU } from './turm.js';
import { baueWasser, SPIEGEL } from './wasser.js';
import { baueHimmel, rechneHimmel } from './himmel.js';
import { baueUmgebung } from './umgebung.js';
import { Bild } from './bild.js';
import { ladeWohnung, spiegle, zoneVon } from './wohnung.js';
import { Bedienung } from './bedienung.js';
import { Rund } from './rund.js';
const Q = new URLSearchParams(location.search), leinwand = document.getElementById('bild'), test = Q.has('test');
const melde = halt, ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
stand(.2); starte().catch(e => { console.error(e); melde('Diese Ansicht braucht 3D-Grafik (WebGL 2). Bitte einen aktuellen Browser verwenden oder die Hardwarebeschleunigung einschalten.'); });
async function starte() {
  const gl = leinwand.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('kein WebGL 2');
  const r = new THREE.WebGLRenderer({ canvas: leinwand, context: gl, antialias: false, alpha: false, depth: false, stencil: false });
  r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping; r.autoClear = false; r.info.autoReset = false; r.setClearColor(0, 1);
  const t0 = performance.now(), bild = new Bild(r); U.tRausch.value = rauschBild();
  const himmelZ = rechneHimmel(r, bild.vb, handy ? 1024 : 2048, handy ? 384 : 768, handy ? 40 : 64); U.tHimmel.value = himmelZ.texture;
  await luft(); const fertig = await karten; stand(.28); await luft();
  const szene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(36, 1, 2, 12000); szene.matrixWorldAutoUpdate = true;
  const stadt = baueStadt(fertig); stand(.36); await luft(); const boden = baueBoden(), turm = baueTurm(); stand(.42); await luft(); const platz = baueVorplatz(), wasser = baueWasser(), himmel = baueHimmel(); const leben = baueUmgebung(stadt.punktMat, wasser.material); wasser.userData.versteckt.push(leben.becken); szene.add(leben.gruppe, himmel, stadt.gruppe, boden, turm, platz, wasser);
  /* Ebene 0: Stadt, 1: Turm fest, 2: Turm durchsichtig */
  turm.traverse(o => { if (o.isMesh) o.layers.set(o.material.transparent ? 2 : 1); }); cam.layers.enableAll(); const schein = turm.userData.schein, glasFern = [];
  const S = window.ABENDSTERN = { THREE, szene, cam, r, bild, U, TU, turm, stadt, wasser, himmel, zeiten: { bau: performance.now() - t0 }, az: -.30, el: -.115, ab: 372, ziel: V3(0, 73, 0), fov: 34, halt: false, handy, vig: bild.regel.uVig.value };
  S.schein = v => { schein.visible = v > .02; };
  function groesse() { const b = innerWidth, h = innerHeight; bild.groesse(b, h, Math.min(devicePixelRatio || 1, handy ? 1.75 : 2)); cam.aspect = b / h; }
  addEventListener('resize', groesse); groesse(); const bed = S.bed = new Bedienung(S, leinwand);
  const ebene = (nah, fern, a, b, l) => { cam.near = nah; cam.far = fern; cam.updateProjectionMatrix(); cam.layers.set(l); gl.depthRange(a, b); };
  S.male = function (dt) {
    U.uZeit.value += dt; stadt.lauf(dt); leben.lauf(dt); U.uHimmelDreh.value += dt * .00006; r.info.reset(); if (!S.hand) bed.lauf(dt);
    cam.near = 2; cam.far = 12000; cam.fov = S.fov; cam.layers.enableAll(); if (!S.frei) { const el = S.hand ? S.el : S.elW ?? S.el, c = Math.cos(el); cam.position.set(S.ziel.x + Math.sin(S.az) * c * S.ab, S.ziel.y + Math.sin(el) * S.ab, S.ziel.z + Math.cos(S.az) * c * S.ab); cam.lookAt(S.ziel); } cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    /* 360°-Bild deckt voll: ohne Fensteröffnungen nur noch dieses zeichnen, und nur wenn sich der Blick bewegt; mit Öffnungen läuft die Stadt ohne Wohnung dahinter */
    const W = S.wohnung, rm = bed.modus === 'wohnung' ? bed.rm : 0, n = bed.raumZiel, mass = W?.gruppe.scale.x, offen = rm > 0 && S.rund.offen(n), voll = rm >= 1, leer = voll && offen; bild.regel.uVig.value = S.vig * (1 - sanft(0, 1, rm)); if (W) W.U.uGlas.value = offen ? 1 - sanft(0, 1, rm) : 1;
    if (voll && !offen) { const a = [bed.gier, bed.nick, S.fov, cam.aspect, leinwand.width, leinwand.height, S.rund.breit(n)].join(); if (a !== S.alt) { S.alt = a; S.rund.male(n, bed.gier, bed.nick, S.fov, cam.aspect, 1, mass); } return; } S.alt = '';
    SPIEGEL.y = cam.position.y < 26 && Math.hypot(cam.position.x, cam.position.z) < 75 ? .3 : -3; const P = stadt.punktMat.uniforms.uHoehe; P.value = bild.rt.spiegel.height; wasser.userData.spiegle(r, szene, cam, bild.rt.spiegel); P.value = bild.h;
    if (S.nah && W && !leer) { const a = W.U.uAuge.value; spiegle(W, S, zoneVon(a.x, a.z)); } r.setRenderTarget(bild.rt.haupt); r.clear();
    if (S.nah && W) { /* nah am Turm: Wohnung und Turm mit feiner Tiefe vorn, Stadt dahinter */
      const H = bild.rt.haupt; H.samples = 0;   /* Kantenglättung erst nach dem letzten Durchgang auflösen */
      ebene(.05, 900, 0, .1, 1); if (!leer) r.render(W.szene, cam); r.render(szene, cam); ebene(2, 12000, .1, 1, 0); r.render(szene, cam); ebene(.05, 900, 0, .1, 2); if (leer) H.samples = 4; r.render(szene, cam); H.samples = 4; if (!leer) r.render(W.szene, cam); gl.depthRange(0, 1);
    } else r.render(szene, cam);
    bild.fertig(); if (rm > 0) S.rund.male(n, bed.gier, bed.nick, S.fov, cam.aspect, sanft(0, 1, rm), mass);
  };
  document.addEventListener('visibilitychange', () => { S.alt = ''; });
  let vor = performance.now(); function takt(t) { requestAnimationFrame(takt); const dt = Math.min(.1, (t - vor) / 1000); vor = t; if (S.halt || dt <= 0 || S.verloren) return; S.male(Math.min(dt, .05)); S.bilder = (S.bilder || 0) + 1; if (S.bilder > 40 && !test && !document.hidden && !S.alt) bild.regle(dt); } 
  S.messe = (n = 24) => { const g = gl, p = new Uint8Array(4); S.halt = true; S.male(1 / 60); g.bindFramebuffer(g.FRAMEBUFFER, null); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, p); const a = performance.now(); for (let i = 0; i < n; i++) { S.male(1 / 60); g.bindFramebuffer(g.FRAMEBUFFER, null); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, p); } S.halt = false; return +((performance.now() - a) / n).toFixed(2); };
  leinwand.addEventListener('webglcontextlost', e => { e.preventDefault(); S.verloren = true; melde('Die Grafik wurde vom Gerät angehalten. Bitte die Seite neu laden.'); });
  /* Alles lädt hinter dem Einstiegsbild: Stadt übersetzen, Wohnung laden, erstes Bild. Dann ist der Blick frei, die Kamera fährt heran und nichts stockt mehr. */
  const mitFahrt = !ruhig; if (mitFahrt) { S.ab *= START.ab; S.el += START.el; } stand(.46); await luft(); r.setRenderTarget(bild.rt.haupt); cam.layers.enableAll(); try { await r.compileAsync(szene, cam); } catch {} r.setRenderTarget(null); stand(.52); await luft(); S.male(1 / 60); S.zeiten.bild = performance.now(); stand(.56); await luft();
  if (test && Q.has('start')) { S.halt = true; window.__fertig = true; return; }
  const knopf = document.getElementById('hinein'); const wohnungLaden = async () => { const a = performance.now(); try { const [W, daten] = await Promise.all([ladeWohnung(r, himmel, v => stand(.56 + v * .34)), fetch('360/rundblick.json').then(a => { if (!a.ok) throw new Error('rundblick.json ' + a.status); return a.json(); })]), R = S.rund = new Rund(r, daten); W.gruppe.traverse(o => { if (o.isMesh) o.layers.set(o.material.transparent ? 2 : 1); }); W.szene.layers?.enableAll(); bed.bereit(W, R); R.laden(R.ankunft); W.gruppe.traverse(o => { if (o.isMesh) o.layers.set(o.material.transparent ? 2 : 1); }); S.zeiten.wohnung = performance.now() - a; /* Shader schon jetzt übersetzen, damit der Flug nicht stockt */ W.gruppe.visible = true; cam.layers.enableAll(); try { await r.compileAsync(W.szene, cam); } catch {} W.gruppe.visible = false; S.wohnungDa = true; } catch (e) { console.error('Wohnung', e); knopf.textContent = 'Wohnung nicht geladen'; } };
  if (!(test && Q.has('leer'))) await Promise.race([wohnungLaden(), new Promise(f => setTimeout(f, 7000))]);   // langsames Netz: nach 7 s geht es ohne Wohnung los, der Knopf meldet sich dann selbst
  stand(.95); await luft(); S.male(1 / 60); S.male(1 / 60); await document.fonts?.ready; stand(1); if (mitFahrt) await new Promise(f => setTimeout(f, 950));
  vor = performance.now(); requestAnimationFrame(takt); await luft(); document.body.classList.add('bereit'); window.__fertig = true; S.zeiten.frei = performance.now(); if (mitFahrt) { bed.zuAnsicht('ganz'); bed.fahrt.d = 4.2; } setTimeout(() => document.body.classList.add('da'), 2600);
}
