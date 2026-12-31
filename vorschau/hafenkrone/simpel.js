// Einfaches Live-Beispiel (Ege 30.12.: „die Führung … viel zu kompliziert, keiner liest das alles“).
// Statt Karten mit Text und Studien: Der Rundgang spielt sich auf Knopfdruck selbst ab wie ein kurzer Film
// (Turm → Etage 18 → Grundriss → Entrée → Wohnen → Hauptschlafzimmer → Hauptbad), mit einer Zeile Untertitel.
// Jeder Klick übernimmt: dann frei erkunden, alles funktioniert (jede Etage ist Residenz A mit echten Raumfotos),
// ein einzelner pulsierender Punkt zeigt, wohin es weitergeht. Eine Schrift (Manrope), weiße Karten, eine Farbe.
// An mit ?simpel in der Adresse oder PROJEKT.simpel = true (daten.js). Greift nur über window.APP und das DOM ein.

const AN = new URLSearchParams(location.search).has('simpel') || !!(window.PROJEKT && window.PROJEKT.simpel);
// Startkarte mit „Rundgang ansehen“ (Ege 31.12.: „unten links dieses Führungs-Dingens kann weg“, das Beispiel soll wie eine echte
// Bauträger-Seite wirken). Nur noch mit ?karte oder PROJEKT.simpelKarte = true; der Punkt-Hinweis bleibt.
const KARTE_AN = new URLSearchParams(location.search).has('karte') || !!(window.PROJEKT && window.PROJEKT.simpelKarte);

// ---------- Texte (kurz halten: niemand liest lange Texte)
const TXT = {
  kicker: 'Musterprojekt · Neubaublick',
  titel: 'So sehen Ihre Käufer Ihr Projekt.',
  play: 'Rundgang ansehen',
  dauer: '1 Min.',
  selbst: 'Selbst erkunden',
  zeilen: {
    turm: 'Jede Etage mit Preis und Status',
    plan: 'Grundriss in 3D',
    flur: 'Fotoechte Räume mit Ausblick',
    wohnen: 'Von Raum zu Raum gehen',
    schlaf: 'Der Blick aus genau dieser Etage',
    bad1: 'Anfrage mit einem Klick',
  },
  stopp: 'Selbst erkunden',
  ende: { titel: 'So zeigen wir Ihr Projekt.', text: 'Aus Ihren Plänen. Die Vorschau ist kostenlos.', knopf: 'Kostenlose Vorschau', link: '../#vorschau', selbst: 'Selbst erkunden', nochmal: 'Nochmal ansehen' },
  hinweis: { turm: 'Etage wählen', plan: 'Hineingehen', raum: 'Weiter' },
};

const $ = s => document.querySelector(s);
const warte = ms => new Promise(r => setTimeout(r, ms));
const bis = async (f, max = 30000) => { const t0 = performance.now(); while (!f()) { if (performance.now() - t0 > max) return false; await warte(60); } return true; };
const S = () => window.APP.S;
const frei = () => !S().busy && !S().intro;
const handy = () => innerWidth < 760;
const WEG = ['flur', 'wohnen', 'schlaf', 'bad1'];
const ETAGE = 18;

let ROOT, KARTE, ZEILE, BALKEN, PUNKT, film = null, hinweisAus = false;

// ---------- Film: der Rundgang spielt sich selbst ab; jeder Klick oder jede Taste übernimmt
class Abbruch extends Error {}
function filmWarte(ms) {
  return new Promise((ok, nein) => { const t = setTimeout(ok, ms); film.stopps.push(() => { clearTimeout(t); nein(new Abbruch()); }); });
}
async function filmSchritt(f) { if (film.aus) throw new Abbruch(); await f(); await bis(frei); if (film.aus) throw new Abbruch(); }
function zeile(text, k) {
  ZEILE.querySelector('span').textContent = text; ZEILE.classList.add('an');
  BALKEN.style.width = (k * 100).toFixed(1) + '%';
}
async function abspielen() {
  karteZu(); hinweisAus = true; PUNKT.classList.remove('an');
  film = { aus: false, stopps: [] }; document.body.classList.add('sx-film');
  ROOT.classList.add('sx-lauf');
  try {
    if (S().modus !== 'turm') await filmSchritt(() => window.APP.zumTurm());
    zeile(TXT.zeilen.turm, 0.08);
    if (handy()) window.APP.zeigeKarte(ETAGE); else window.APP.zeigeTip(ETAGE);
    await filmWarte(2600);
    zeile(TXT.zeilen.plan, 0.24); await filmSchritt(() => window.APP.zuWohnung(ETAGE)); await filmWarte(3400);
    zeile(TXT.zeilen.flur, 0.42); await filmSchritt(() => window.APP.zuRaum('flur')); await filmWarte(2200);
    zeile(TXT.zeilen.wohnen, 0.58); await filmSchritt(() => window.APP.zuRaum('wohnen')); await filmWarte(1600);
    zeile(TXT.zeilen.schlaf, 0.74); await filmSchritt(() => window.APP.zuRaum('schlaf')); await filmWarte(1800);
    zeile(TXT.zeilen.bad1, 0.9); await filmSchritt(() => window.APP.zuRaum('bad1'));
    $('#navCta').classList.add('sx-puls'); await filmWarte(2000); $('#navCta').classList.remove('sx-puls');
    BALKEN.style.width = '100%';
    filmEnde(); zeigeEnde();
  } catch (e) { if (!(e instanceof Abbruch)) console.warn('Rundgang', e); filmEnde(); }
}
function filmStopp() { if (!film || film.aus) return; film.aus = true; film.stopps.forEach(f => f()); $('#navCta').classList.remove('sx-puls'); }
function filmEnde() {
  if (film) film.aus = true;
  film = null; document.body.classList.remove('sx-film'); ROOT.classList.remove('sx-lauf'); ZEILE.classList.remove('an');
  setTimeout(() => { if (!film) BALKEN.style.width = '0'; }, 600);
  hinweisAus = false;
}

// ---------- Karten (Start und Ende): weiß, eine Überschrift, zwei Knöpfe
function karte(html) { KARTE.innerHTML = html; KARTE.classList.add('an'); ROOT.classList.add('karte'); }
function karteZu() { KARTE.classList.remove('an'); ROOT.classList.remove('karte', 'ende'); }
function zeigeStart() {
  ROOT.classList.remove('ende');
  karte(`<div class="sxKick">${TXT.kicker}</div><h1>${TXT.titel}</h1>
    <div class="sxKn"><button class="sxPlay"><i></i>${TXT.play}<small>${TXT.dauer}</small></button><button class="sxLeise sxSelbst">${TXT.selbst}</button></div>`);
  KARTE.querySelector('.sxPlay').onclick = abspielen;
  KARTE.querySelector('.sxSelbst').onclick = () => { karteZu(); hinweisAus = false; };
}
function zeigeEnde() {
  const e = TXT.ende; ROOT.classList.add('ende');
  karte(`<div class="sxKick">${TXT.kicker}</div><h1>${e.titel}</h1><p>${e.text}</p>
    <div class="sxKn"><a class="sxPlay sxLink" href="${e.link}" target="_top">${e.knopf}</a><button class="sxLeise sxSelbst">${e.selbst}</button></div>
    <button class="sxNochmal">${e.nochmal}</button>`);
  KARTE.querySelector('.sxSelbst').onclick = () => { karteZu(); hinweisAus = false; };
  KARTE.querySelector('.sxNochmal').onclick = abspielen;
}

// ---------- Ein Punkt zeigt beim Selbst-Erkunden, wohin es weitergeht (verschwindet, sobald man es tut)
function hinweisZiel() {
  const m = S().modus;
  if (m === 'turm') {
    // links an der Etage, damit das Schild rechts (Preis und Status) frei bleibt
    const p = $('#etgPoly'); if (S().hover === ETAGE && p && p.getAttribute('points')) { const r = p.getBoundingClientRect(); if (r.width > 4) return handy() ? { x: r.right - 10, y: r.top + r.height / 2, text: TXT.hinweis.turm } : { x: r.left + 10, y: r.top + r.height / 2, text: TXT.hinweis.turm, links: true }; }
    return null;
  }
  if (m === 'plan') { const pin = $('.pin[data-id="flur"]'); if (pin) { const r = pin.getBoundingClientRect(); if (r.width) return { x: r.left + r.width / 2, y: r.top + r.height / 2, text: TXT.hinweis.plan }; } return null; }
  if (m === 'raum') {
    const i = WEG.indexOf(S().raum); const naechster = i >= 0 && i < WEG.length - 1 ? WEG[i + 1] : null;
    const b = naechster && $(`#rTabs button[data-id="${naechster}"]`); if (!b) return null;
    const r = b.getBoundingClientRect(); if (!r.width || r.right < 0 || r.left > innerWidth) return null;
    return { x: r.left + r.width / 2, y: r.top - 2, text: TXT.hinweis.raum, oben: true };
  }
  return null;
}
function schleife() {
  requestAnimationFrame(schleife);
  const aktiv = !film && !KARTE.classList.contains('an') && !hinweisAus && frei() && !document.querySelector('.dialog.auf');
  // im Turm Etage 18 zum Wählen anbieten, solange man nichts anderes überfährt
  if (aktiv && S().modus === 'turm' && S().hover == null) { if (handy()) window.APP.zeigeKarte(ETAGE); else window.APP.zeigeTip(ETAGE); }
  const z = aktiv ? hinweisZiel() : null;
  if (!z) { PUNKT.classList.remove('an'); return; }
  PUNKT.style.transform = `translate3d(${z.x.toFixed(1)}px, ${z.y.toFixed(1)}px, 0)`;
  PUNKT.classList.toggle('oben', !!z.oben);
  PUNKT.classList.toggle('links', !z.oben && (z.links || z.x > innerWidth - 150));   // am rechten Rand: Schild links vom Punkt
  if (PUNKT.querySelector('b').textContent !== z.text) PUNKT.querySelector('b').textContent = z.text;
  PUNKT.classList.add('an');
}

async function los() {
  const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'simpel.css'; document.head.appendChild(css);
  const schrift = document.createElement('link'); schrift.rel = 'stylesheet'; schrift.href = 'vendor/fonts/manrope.css'; document.head.appendChild(schrift);
  await bis(() => window.APP && !document.getElementById('laden') && !document.body.classList.contains('start'), 60000);
  document.body.classList.add('sx');
  ROOT = document.createElement('div'); ROOT.id = 'sx';
  ROOT.innerHTML = `<div id="sxBalken"></div><div id="sxZeile"><span></span><button>${TXT.stopp}</button></div>
    <div id="sxPunkt"><i></i><b></b></div><div id="sxKarte" role="dialog"></div>`;
  document.body.appendChild(ROOT);
  KARTE = $('#sxKarte'); ZEILE = $('#sxZeile'); BALKEN = $('#sxBalken'); PUNKT = $('#sxPunkt');
  ZEILE.querySelector('button').onclick = e => { e.stopPropagation(); filmStopp(); };
  // Während des Films übernimmt jeder Klick, jedes Tippen, jede Taste (außer auf den eigenen Knöpfen)
  for (const art of ['pointerdown', 'wheel', 'keydown']) addEventListener(art, e => {
    if (!film) return;
    if (e.target && e.target.closest && e.target.closest('#sxZeile, #sxKarte')) return;
    filmStopp();
  }, { capture: true });
  await bis(frei);
  if (KARTE_AN) zeigeStart();
  schleife();
  window.SIMPEL = { abspielen, filmStopp, zeigeEnde, zeigeStart };   // für Tests
}
if (AN) los();
