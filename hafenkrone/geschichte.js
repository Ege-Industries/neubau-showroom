// Startseite wie bei unseren Vorschauen: Hero und Kapitel mit Drohnen-Shots, Wohnungsfinder, Ausstattung, Lage, Anfrage.
// Darunter liegt der Turm-Explorer (app.js). „Turm in 3D erkunden“ oder eine Wohnung im Finder blendet die Startseite aus.
const P = window.PROJEKT, TY = window.TYPEN, WL = window.WOHNUNGEN, T = window.TURM;
// Schalter PROJEKT.startseite: false = Seite startet wie vorher direkt im Turm-Explorer
if (P.startseite === false) {
  document.body.classList.add('app');
  document.querySelector('#story')?.remove(); document.querySelector('#navProjekt')?.remove();
} else start();
function start() {
const $ = s => document.querySelector(s);
const story = $('#story');
const handy = matchMedia('(hover: none)').matches;
const datei = v => v + (handy ? '-720.mp4' : '.mp4');
const preis = p => p >= 1e6 ? (p / 1e6).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' Mio. €' : p.toLocaleString('de-DE') + ' €';
const STATUS = { frei: 'Frei', reserviert: 'Reserviert', verkauft: 'Verkauft' };

// ---------- Inhalte
$('#sOrt').textContent = P.ort;
$('#sClaim').textContent = P.claim;
$('#sSub').textContent = P.unterzeile;
$('#sFakten').innerHTML = (P.fakten || []).map(([z, t]) => `<div><b>${z}</b><span>${t}</span></div>`).join('');
$('#s-start video').dataset.src = P.heroVideo;
$('#sKapitel').innerHTML = (P.geschichte || []).map((k, i) => `
  <section class="film ${k.seite === 'rechts' ? 'rechts' : ''}" id="s-k${i}"><video muted playsinline loop preload="none" data-src="${k.video}"></video><div class="schleier"></div>
    <div class="stext"><div class="kick">${k.kicker}</div><h2>${k.titel}</h2><p>${k.text}</p></div></section>`).join('');
$('#sAus').innerHTML = P.ausstattung.map(a => `<li>${a}</li>`).join('');
$('#sLage').innerHTML = (P.lage || []).map(([o, z]) => `<li>${o}<span>${z}</span></li>`).join('');
$('#sFuss').textContent = P.fussnote;
for (const v of story.querySelectorAll('video')) v.poster = 'bilder/turm.jpg';

// ---------- Drohnen-Videos nur abspielen, wenn sichtbar (spart Daten am Handy)
const io = new IntersectionObserver(es => es.forEach(e => {
  const v = e.target.querySelector('video'); if (!v) return;
  if (e.isIntersecting && !document.body.classList.contains('app')) {
    if (!v.getAttribute('src')) v.src = datei(v.dataset.src);
    v.play().catch(() => {});
  } else v.pause();
}), { root: story, threshold: 0.35 });
story.querySelectorAll('.film').forEach(f => io.observe(f));

// ---------- Wohnungsfinder
const F = { typ: '', hoehe: '', frei: false };
const zahl = (t, art) => t.raeume.filter(r => r.art === art).length;
function finder() {
  const liste = [...WL].sort((a, b) => b.etage - a.etage).filter(w => {
    if (F.typ && w.typ !== F.typ) return false;
    if (F.hoehe) { const [a, b] = F.hoehe.split('-').map(Number); if (w.etage < a || w.etage > b) return false; }
    return !F.frei || w.status === 'frei';
  });
  $('#fListe').innerHTML = liste.length ? liste.map(w => {
    const t = TY[w.typ], e = w.etage === T.etagen ? 'Oberste' : w.etage + '.';
    return `<button class="fz ${w.status}" data-etage="${w.etage}">
      <span class="e">${w.etage}</span>
      <span><span class="t">${t.name}</span><small>${e} Etage</small></span>
      <span class="z">${zahl(t, 'schlaf')}<small>Schlafzimmer</small></span>
      <span class="f">${t.flaeche || '–'} m²<small>Wohnfläche</small></span>
      <span class="p">${w.status === 'verkauft' ? '–' : preis(w.preis)}<small>Kaufpreis</small></span>
      <span class="s"><span class="chip ${w.status}">${STATUS[w.status]}</span></span>
      <span class="pfeil">→</span></button>`;
  }).join('') : '<div class="leer">Keine Wohnung passt zu diesen Filtern.</div>';
}
$('#fFilter').addEventListener('click', e => {
  const b = e.target.closest('.gruppe button'); if (!b) return;
  const g = b.parentElement; g.querySelectorAll('button').forEach(x => x.classList.toggle('an', x === b));
  F[g.dataset.f] = b.dataset.w; finder();
});
$('#fFrei').onchange = e => { F.frei = e.target.checked; finder(); };
$('#fListe').addEventListener('click', e => {
  const z = e.target.closest('.fz'); if (!z) return;
  zurApp(); setTimeout(() => window.APP.zuWohnung(+z.dataset.etage), 650);
});
finder();

// ---------- Startseite ⇄ Turm-Explorer
function zurApp() {
  document.body.classList.add('app');
  story.querySelectorAll('video').forEach(v => v.pause());
}
function zurStory(ziel) {
  window.APP && window.APP.stopAuto && window.APP.stopAuto();
  document.body.classList.remove('app');
  const el = ziel && $(ziel);
  if (el) el.scrollIntoView({ behavior: 'instant', block: 'start' }); else story.scrollTo({ top: 0, behavior: 'instant' });
  // sichtbare Videos wieder starten
  story.querySelectorAll('.film').forEach(f => { const r = f.getBoundingClientRect(); if (r.bottom > 0 && r.top < innerHeight) { const v = f.querySelector('video'); if (!v.getAttribute('src')) v.src = datei(v.dataset.src); v.play().catch(() => {}); } });
}
story.addEventListener('click', e => {
  const g = e.target.closest('[data-gehe]'); if (g) { $(g.dataset.gehe).scrollIntoView({ behavior: 'smooth' }); return; }
  if (e.target.closest('[data-turm]')) { zurApp(); return; }
  if (e.target.closest('[data-anfrage]')) $('#navCta').click();
});
$('#navProjekt').onclick = () => zurStory();
$('#navListe').onclick = () => zurStory('#s-finder');
$('#navAus').onclick = () => zurStory('#s-aus');
$('#navPh').onclick = () => { const war = !document.body.classList.contains('app'); zurApp(); setTimeout(() => window.APP.zuWohnung(T.etagen), war ? 650 : 0); };
document.querySelector('#kopf .marke').style.cursor = 'pointer';
document.querySelector('#kopf .marke').onclick = () => zurStory();

// Direktlinks (#etage-…) und ?app starten gleich im Explorer
const q = new URLSearchParams(location.search);
if (location.hash.startsWith('#etage') || q.has('app')) zurApp();

// ---------- Platzhalter-Markierung wie in unseren Vorschauen (?clean = aus)
if (!q.has('clean')) document.body.classList.add('ph-an');
$('#phKnopf').onclick = () => document.body.classList.toggle('ph-an');
}
