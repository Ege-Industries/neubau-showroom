// STILLWASSER: eine Bühne, sechs Orte (See, Haus, drei Etagen, Ankommen), Fahrten als Film, Räume als echte 360°-Bilder.
import { Rund360, HIMMEL } from './rund360.js';
const $ = i => document.getElementById(i), K = document.body.classList, O = document.body.dataset, IMG = 'img', D = await (await fetch(IMG + '/daten.json')).json();
const ETAGEN = ['ph', 'og', 'eg'], BB = 16, BH = 9, BILD = $('bild'), FILM = $('film'), hand = matchMedia('(hover: hover)').matches, el = (t, k, h) => { const e = document.createElement(t); if (k) e.className = k; if (h != null) e.innerHTML = h; return e; };
const warte = ms => new Promise(r => setTimeout(r, ms)), bruch = z => z.toLocaleString('de-DE', { maximumFractionDigits: 1 }); let ort = 'see', dran = 0, raum = null, sicht = null, tag = 1;
const schmal = () => innerWidth <= 760;

// ---- Ausschnitt: Querformat füllt das Fenster, am Handy steht die Mitte (4:5) über der Bedienung. Punkte liegen in Bildanteilen und wandern mit.
function passe() {
  const W = innerWidth, H = $('buehne').clientHeight; let w, h, x, y;
  if (schmal() && ort !== 'see' && ort !== 'ankommen') { w = W / .46; h = w * BH / BB; x = (W - w) / 2; y = 62 - Math.round(h * .05); document.documentElement.style.setProperty('--unter', Math.round(y + h * .95) + 'px'); }
  else if (schmal()) { w = W; h = H; x = y = 0; }
  else { const s = Math.max(W / BB, H / BH); w = BB * s; h = BH * s; x = (W - w) / 2; y = (H - h) / 2; }
  Object.assign(BILD.style, { width: w + 'px', height: h + 'px', transform: `translate(${x}px, ${y}px)` }); return { x, y, w, h };
}
addEventListener('resize', () => { passe(); karteZu(); });

// ---- Bilder erst laden, wenn sie gebraucht werden; das Nächste still vorladen
const hoch = () => schmal() ? 'hoch' : 'quer', LAGE = { see: ['lSee', () => `see-${hoch()}`], haus: ['lHaus', () => 'haus-quer'], ankommen: ['lAnk', () => `ankommen-${hoch()}`] };
async function setze(id, name) { const b = $(id), u = `${IMG}/${name}.webp`; if (b.dataset.u !== u) { b.dataset.u = u; b.src = u; } try { await b.decode(); } catch { /* Bild fehlt: Hintergrund bleibt */ } return b; }
const vor = new Set(), vorladen = u => { if (!vor.has(u)) { vor.add(u); fetch(u, { priority: 'low' }).catch(() => {}); } };
function zeige(...an) { for (const b of BILD.querySelectorAll('img')) b.classList.toggle('an', an.includes(b.id)); }
const abend = () => { $('lAbend').style.opacity = ETAGEN.includes(ort) ? Math.pow(tag, .8) : ''; };

// ---- Fahrten. Erstes und letztes Filmbild sind die Standbilder, deshalb fällt der Wechsel nicht auf.
const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
FILM.muted = true;
// Handy: Der Film beginnt genau auf dem Grundriss über der Bedienung und wächst dann auf den ganzen Bildschirm (Endbild = 60 Grad hoch, wie im Raum).
let wachsen = null;
function groesser() {
  wachsen?.cancel(); wachsen = null; if (!schmal()) return; const b = passe(), W = innerWidth, H = $('buehne').clientHeight, s = Math.max(H / b.h, W / b.w), dx = W / 2 - b.x - b.w / 2, dy = H / 2 - b.y - b.h / 2;
  wachsen = FILM.animate([{ transform: 'none' }, { transform: `translate(${dx}px, ${dy}px) scale(${s})` }], { duration: 1050, easing: 'cubic-bezier(.45,0,.25,1)', fill: 'forwards' });
}
async function fahre(name, nachher) {
  if (ruhig || !D.filme?.includes(name)) return nachher();
  const steil = schmal() && innerWidth / innerHeight < .88 && D.filme.includes(name + '-hoch'); if (steil) name += '-hoch'; FILM.classList.toggle('steil', steil); wachsen?.cancel(); wachsen = null;
  // play() noch im Klick selbst aufrufen: Safari erlaubt es sonst nicht
  const mein = dran; K.add('fahrt'); FILM.classList.add('sofort'); FILM.src = `${IMG}/film/${name}.mp4`;
  const ok = await Promise.race([FILM.play().then(() => true, () => false), warte(4000)]); if (mein !== dran) return; if (!ok) { K.remove('fahrt'); return nachher(); }
  await new Promise(r => 'requestVideoFrameCallback' in FILM ? (FILM.requestVideoFrameCallback(r), setTimeout(r, 250)) : setTimeout(r, 60)); if (mein !== dran) return; FILM.classList.add('an'); if (K.contains('ganz')) groesser();
  const fertig = new Promise(r => { FILM.onended = r; setTimeout(r, (FILM.duration || 3) * 1000 + 700); }); await nachher(true); await fertig; if (mein !== dran) return;
  FILM.classList.remove('an'); K.remove('fahrt');
}

// ---- Orte
const WO = { see: 'Haus 2 am Mustersee', haus: 'Haus 2', ankommen: 'Haus 2, vom Steg aus' };
async function gehe(ziel, { leise = false } = {}) {
  if (ziel === ort && !leise) return; const von = ort, mein = ++dran; karteZu(); raumZu(true); if (!FILM.paused) FILM.pause(); FILM.classList.remove('an'); K.remove('fahrt');
  const etage = D.etagen[ziel], setz = async () => {
    const neu = etage ? [setze('lTag', `oben-${ziel}-tag`), setze('lAbend', `oben-${ziel}-abend`)] : [setze(LAGE[ziel][0], LAGE[ziel][1]())]; await Promise.all(neu); if (mein !== dran) return;
    ort = ziel; O.ort = etage ? 'etage' : ziel; passe(); zeige(...(etage ? ['lTag', 'lAbend'] : [LAGE[ziel][0]])); abend();
    $('wo').textContent = etage ? `Haus 2, ${etage.name}` : WO[ziel]; $('raeume').hidden = $('zeit').hidden = !etage; $('ankommen').hidden = ziel !== 'ankommen';
    for (const b of $('lift').children) { const an = b.dataset.z === ziel; b.classList.toggle('an', an); an ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current'); }
    if (etage) etageFuellen(ziel); else { $('punkte').replaceChildren(); ZI.replaceChildren(); } const h = ziel === 'see' ? '' : '#' + ziel; if (!leise && location.hash !== h) history.pushState(null, '', h || location.pathname + location.search);
    for (const z of ziel === 'see' ? [`${IMG}/haus-quer.webp`, `${IMG}/film/see-haus.mp4`] : ziel === 'haus' ? ETAGEN.flatMap(e => [`${IMG}/film/haus-${e}.mp4`, `${IMG}/oben-${e}-abend.webp`]) : etage ? [`${IMG}/oben-${ziel}-tag.webp`, ...etage.raeume.filter(r => r.rund).slice(0, 3).map(r => `${IMG}/360/${ziel}-${r.id}-klein.webp`)] : []) if (D.filme || !z.includes('film')) vorladen(z);
  };
  const film = (!schmal() && { 'see>haus': 'see-haus', 'haus>see': 'see-haus-r' }[`${von}>${ziel}`]) || (von === 'haus' && etage ? `haus-${ziel}` : ziel === 'haus' && D.etagen[von] ? `haus-${von}-r` : '');
  if (etage && tag < 1) { tag = 1; regler(); } return film && !leise ? fahre(film, setz) : setz();
}

// ---- Haus: Etage berühren
const karte = $('karte'), FL = $('flaechen');
for (const e of ETAGEN) { const p = document.createElementNS('http://www.w3.org/2000/svg', 'polygon'); p.setAttribute('points', D.etagen[e].fassade.map(q => q.join(',')).join(' ')); p.dataset.e = e; FL.append(p);
  if (hand) { p.addEventListener('pointerenter', () => karteAuf(e)); p.addEventListener('pointerleave', karteZu); } p.addEventListener('click', () => gehe(e)); }
function karteAuf(e) {
  const d = D.etagen[e], r = passe(), xs = d.fassade.map(q => q[0]), ys = d.fassade.map(q => q[1]); for (const p of FL.children) p.classList.toggle('an', p.dataset.e === e); if (schmal()) return;
  $('kName').textContent = d.name; $('kSatz').textContent = `${d.zimmer} Zimmer, ${bruch(d.qm)} m², ${d.satz}`; $('kPlan').style.backgroundImage = `url(${IMG}/oben-${e}-abend.webp)`; $('kPlan').style.backgroundSize = 'auto 128%';
  let x = r.x + Math.max(...xs) * r.w + 26; if (x + 268 > innerWidth - 16) x = innerWidth - 284; const y = r.y + (Math.min(...ys) + Math.max(...ys)) / 2 * r.h - 140; Object.assign(karte.style, { left: x + 'px', top: Math.min(innerHeight - 320, Math.max(96, y)) + 'px' }); karte.hidden = false; K.add('hatkarte');
}
function karteZu() { karte.hidden = true; K.remove('hatkarte'); for (const p of FL.children) p.classList.remove('an'); }

// ---- Aufzug
for (const [z, n] of [...ETAGEN.map(e => [e, D.etagen[e].name]), ['ankommen', 'Ankommen']]) { const b = el('button', '', `<i></i><span>${n}</span>`); b.type = 'button'; b.dataset.z = z; b.addEventListener('click', () => gehe(z));
  if (hand && z !== 'ankommen') { b.addEventListener('pointerenter', () => ort === 'haus' && karteAuf(z)); b.addEventListener('pointerleave', () => ort === 'haus' && karteZu()); } $('lift').append(b); }

// ---- Etage: Räume leuchten auf, Name steht im Raum (keine Punkte, Ege 02.01.2027), dazu die Raumliste
const ZI = $('zimmer'), SVG = 'http://www.w3.org/2000/svg';
function etageFuellen(e) {
  const d = D.etagen[e]; $('rName').textContent = d.name; $('rFakten').textContent = `${d.zimmer} Zimmer, ${bruch(d.qm)} m² Wohnfläche`; const P = [], L = [], Z = [], an = (i, j) => { Z.forEach((p, k) => p.classList.toggle('an', j && k === i)); P.forEach((p, k) => p.classList.toggle('an', j && k === i)); L.forEach((p, k) => p.classList.toggle('an', j && k === i)); };
  d.raeume.forEach((r, i) => {
    const p = el('button', 'punkt' + (r.quer[1] < .36 ? ' unten' : '') + (r.rund ? '' : ' nurname'), `<u>${r.kurz || r.name}</u><span class="vor">${r.rund ? `<em style="background-image:url(${IMG}/360/${e}-${r.id}-klein.webp);background-position:${blickPos(r)}"></em>` : ''}<span><strong>${r.name}</strong>${r.qm ? bruch(r.qm) + ' m²' : ''}${r.rund ? ', ansehen' : ''}</span></span>`);
    p.type = 'button'; p.setAttribute('aria-label', `${r.name}${r.rund ? ', rundum ansehen' : ''}`); p.style.left = r.quer[0] * 100 + '%'; p.style.top = r.quer[1] * 100 + '%'; const z = el('button', '', `<span>${r.name}</span><small>${r.qm ? bruch(r.qm) + ' m²' : ''}</small>`); z.type = 'button';
    const g = document.createElementNS(SVG, 'g'); for (const v of r.flaeche || []) { const q = document.createElementNS(SVG, 'polygon'); q.setAttribute('points', v.map(x => x.join(',')).join(' ')); g.append(q); } if (r.rund) { g.classList.add('offen'); g.addEventListener('click', () => raumAuf(e, i, p)); if (hand) { g.addEventListener('pointerenter', () => an(i, true)); g.addEventListener('pointerleave', () => an(i, false)); } } Z.push(g);
    for (const k of [p, z]) { k.disabled = !r.rund; if (hand) { k.addEventListener('pointerenter', () => an(i, true)); k.addEventListener('pointerleave', () => an(i, false)); } k.addEventListener('focus', () => k.matches(':focus-visible') && an(i, true)); k.addEventListener('blur', () => an(i, false)); k.addEventListener('click', () => raumAuf(e, i, p)); } P.push(p); L.push(z);
  });
  $('punkte').replaceChildren(...P); ZI.replaceChildren(...Z); $('rListe').replaceChildren(...L.map(z => { const li = el('li', z.disabled ? 'nurname' : ''); li.append(z); return li; }));
}
// Vorschaubild = Ausschnitt des Kugelbilds um die Blickrichtung (Bildmitte ist Norden)
const blickPos = r => { const b = 226, h = b * .84, breit = h * 2, x = (((r.blick ?? 0) + 180) % 360) / 360 * breit; return `${108 - x}px 46%`; };

// ---- Tageszeit
function regler() { const v = tag; $('regler').value = Math.round(v * 100); const m = Math.round((15.5 + v * (21 + 1 / 6 - 15.5)) * 12) * 5; $('uhr').textContent = `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; abend(); }
$('regler').addEventListener('input', e => { tag = e.target.value / 100; regler(); }); regler();

// ---- Raum rundum
const rundRaeume = e => D.etagen[e].raeume.filter(r => r.rund);
async function raumAuf(e, i, vonWo) {
  const r = D.etagen[e].raeume[i]; if (!r?.rund) return; const rein = ort === e && $('raum').hidden ? `rein-${e}-${r.id}` : '', gross = rein && D.filme?.includes(rein) && !ruhig; document.body.classList.toggle('ganz', !!gross);
  if (gross) return fahre(rein, async film => { if (film) { karteZu(); await warte(Math.max(300, (FILM.duration - .6) * 1000)); } raumZeigen(e, i, r, vonWo); });
  raumZeigen(e, i, r, vonWo);
}
// senkrechter Blickwinkel, der genau dem Filmausschnitt entspricht (Film: 60 Grad bei 16:9, füllend beschnitten)
const filmWeite = () => { const a = innerWidth / $('buehne').clientHeight, t = Math.tan(Math.PI / 6); return a <= BB / BH ? 60 : 2 * Math.atan(t * BB / BH / a) * 180 / Math.PI; };
function raumZeigen(e, i, r, vonWo) {
  const b = vonWo?.getBoundingClientRect(), R = $('raum'), frisch = R.hidden; if (frisch && b) { const k = $('raumKarte'); k.style.setProperty('--ox', `calc(50% + ${b.x + b.width / 2 - innerWidth / 2}px)`); k.style.setProperty('--oy', `calc(50% + ${b.y + b.height / 2 - innerHeight / 2}px)`); }
  raum = { e, i, von: frisch ? document.activeElement : raum?.von }; R.hidden = false; sicht?.ende(); const H = $('raumBild'); H.className = 'raum-bild'; $('raumName').textContent = r.name; $('raumSatz').textContent = [r.qm && `${bruch(r.qm)} m²`, r.satz].filter(Boolean).join(', ');
  const alle = rundRaeume(e), n = alle[(alle.indexOf(r) + 1) % alle.length]; $('weiter').textContent = `Weiter: ${n.kurz || n.name}`; $('weiter').hidden = alle.length < 2; $('weiter').onclick = () => raumAuf(e, D.etagen[e].raeume.indexOf(n));
  sicht = new Rund360(H, { bild: `${IMG}/360/${e}-${r.id}.webp`, klein: `${IMG}/360/${e}-${r.id}-klein.webp`, mitte: 0, blick: r.blick, hoehe: r.hoehe ?? -6, weite: K.contains('ganz') ? filmWeite() : schmal() ? 72 : 60, still: K.contains('ganz') ? 2600 : 900, text: `${r.name}, rundum. Ziehen oder Pfeiltasten zum Umsehen`, punkte: (r.tueren || []).map(t => ({ h: t.h, p: t.p, text: t.text, los: () => raumAuf(e, D.etagen[e].raeume.findIndex(x => x.id === t.zu)) })),
    beiBlick: g => { const z = Math.round(g) % 360; $('grad').textContent = `${z}° ${HIMMEL(g)}`; $('nadel').setAttribute('transform', `rotate(${z} 20 20)`); } });
  window.__sicht = sicht; $('raumZu').focus({ preventScroll: true });
}
function raumZu(leise) { if ($('raum').hidden) return; $('raum').hidden = true; K.remove('ganz'); sicht?.ende(); sicht = null; if (!leise) raum?.von?.focus?.({ preventScroll: true }); raum = null; }
$('raumZu').addEventListener('click', () => raumZu()); $('raum').addEventListener('click', e => e.target === $('raum') && raumZu());

// ---- Ankommen: drei Stellen am Haus
const ANK = D.ankommen || []; if (ANK.length) { $('ankommen').append(el('h2', '', 'Vom Steg bis zur Haustür')); for (const a of ANK) { const b = el('button', '', `<em style="background-image:url(${IMG}/360/${a.etage}-${a.raum}-klein.webp);background-position:50% 50%;background-size:auto 210%"></em><span>${a.name}</span>`); b.type = 'button'; b.addEventListener('click', () => raumAuf(a.etage, D.etagen[a.etage].raeume.findIndex(r => r.id === a.raum), b)); $('ankommen').append(b); } }

// ---- Anfrage (Musterprojekt: sendet nichts)
const anfrage = $('anfrage'); $('termin').addEventListener('click', () => { const d = D.etagen[ort]; $('formular').hidden = false; $('danke').hidden = true; $('fWohnung').textContent = d ? `Haus 2, ${d.name}, ${bruch(d.qm)} m²` : 'Haus 2, alle Etagen'; anfrage.showModal(); });
$('fZu').addEventListener('click', () => anfrage.close()); $('dankeZu').addEventListener('click', () => anfrage.close());
$('formular').addEventListener('submit', e => { e.preventDefault(); const f = new FormData(e.target); $('dankeText').textContent = `${f.get('name')} möchte ${$('fWohnung').textContent} ansehen, mit Telefonnummer und gewählter Etage. Hier wurde nichts gesendet, es ist ein Musterprojekt.`; $('formular').hidden = true; $('danke').hidden = false; e.target.reset(); });

// ---- Start
$('los').addEventListener('click', () => gehe('haus')); $('marke').addEventListener('click', () => gehe(ort === 'see' || ort === 'haus' ? 'see' : 'haus'));
addEventListener('keydown', e => { if (e.key !== 'Escape' || anfrage.open) return; if (!$('raum').hidden) raumZu(); else if (D.etagen[ort] || ort === 'ankommen') gehe('haus'); });
const ausAdresse = () => { const h = location.hash.slice(1); return D.etagen[h] || LAGE[h] ? h : 'see'; }; addEventListener('popstate', () => gehe(ausAdresse(), { leise: true }));
window.__gehe = gehe; window.__raum = raumAuf; passe(); await gehe(ausAdresse(), { leise: true }); document.body.dataset.fertig = 1;
