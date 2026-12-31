// Geführte Vorschau für Bauträger (Ege 02.12.: „komplett geführte Experience … alles, was man klicken kann, wird gehighlighted
// und erklärt, und es wird gezeigt, wie sehr die Conversion-Rate hochgeht und warum“).
// Fester Weg: Turm → Etage 18 → 3D-Grundriss → Entrée → Wohnen & Küche → Hauptschlafzimmer → Hauptbad (die Genjutsu-Clips)
// → Private Besichtigung → Abschluss. Alles andere ist abgedunkelt und gesperrt.
// An nur mit ?fuehrung in der Adresse oder PROJEKT.fuehrung = true (daten.js); sonst tut diese Datei nichts.
// Texte und Zahlen: fuehrung-texte.js. Greift nur über window.APP und das DOM ein, app.js bleibt unverändert.

const AN = (new URLSearchParams(location.search).has('fuehrung') || !!(window.PROJEKT && window.PROJEKT.fuehrung))
  && !(new URLSearchParams(location.search).has('simpel') || (window.PROJEKT && window.PROJEKT.simpel));   // die einfache Fassung (simpel.js) hat Vorrang
const $ = s => document.querySelector(s);
const warte = ms => new Promise(r => setTimeout(r, ms));
const bis = async (f, max = 30000) => { const t0 = performance.now(); while (!f()) { if (performance.now() - t0 > max) return false; await warte(60); } return true; };
const handy = () => innerWidth < 760;
const TX = () => window.FUEHRUNG_TEXTE;
const S = () => window.APP.S;
const ETAGE = 18, WEG = ['flur', 'wohnen', 'schlaf', 'bad1'];
const zahlTxt = z => z.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const dialogAuf = () => $('#dAnfrage').classList.contains('auf');
const schliesseDialoge = () => document.querySelectorAll('.dialog.auf').forEach(d => d.classList.remove('auf'));
const frei = () => !S().busy && !S().intro;

// ---------- Wege zu einem Zustand (für „Zurück“ und Neustart)
async function zumTurmSicher() {
  schliesseDialoge();
  if (S().modus === 'raum') { await bis(frei); await window.APP.zumTurm(); }
  else if (S().modus === 'plan') { await bis(frei); await window.APP.zumTurm(); }
  await bis(frei);
}
async function zumPlanSicher() {
  schliesseDialoge(); await bis(frei);
  if (S().modus === 'turm') await window.APP.zuWohnung(ETAGE);
  else if (S().modus === 'raum') await window.APP.zumPlan();
  await bis(frei);
}
async function zuRaumSicher(id) {
  schliesseDialoge(); await bis(frei);
  if (S().modus === 'turm') { await window.APP.zuWohnung(ETAGE); await bis(frei); }
  if (S().modus !== 'raum' || S().raum !== id) await window.APP.zuRaum(id);
  await bis(frei);
}

// ---------- Was wo leuchtet
function etagenLoch() {
  // Umriss der markierten Etage auf dem Turmfoto, oben und unten etwas schmaler (die Nachbaretagen bleiben gesperrt)
  const p = $('#etgPoly'); if (!p || !p.getAttribute('points')) return null;
  const r = p.getBoundingClientRect(); if (r.width < 4) return null;
  return { x: r.left + 2, y: r.top + r.height * 0.2, w: r.width - 4, h: r.height * 0.6 };
}
const tab = id => $(`#rTabs button[data-id="${id}"]`);
const panelKnopf = id => { const i = TY().rundgang.indexOf(id); return document.querySelectorAll('#pRaeume button')[i]; };
const TY = () => window.TYPEN.A;

const SCHRITTE = [
  { id: 'start', dim: 0.55, vor: zumTurmSicher, loecher: () => [] },
  {
    id: 'turm', dim: 0.55, vor: zumTurmSicher,
    jedesBild: () => {
      if (S().modus !== 'turm' || !frei()) return;
      if (handy()) { if (!$('#karte').classList.contains('auf') || S().hover !== ETAGE) window.APP.zeigeKarte(ETAGE); }
      else if (S().hover !== ETAGE) window.APP.zeigeTip(ETAGE);
    },
    loecher: () => [{ r: etagenLoch(), klick: true, ring: true, aktion: () => window.APP.zuWohnung(ETAGE) }, handy() ? { el: $('#karte'), klick: true, ring: true } : { el: $('#tip') }],
    fertig: () => S().modus === 'plan' && S().w && S().w.etage === ETAGE,
    weiter: () => window.APP.zuWohnung(ETAGE),
  },
  {
    id: 'grundriss', dim: 0.5, vor: zumPlanSicher,
    // am Handy ist die Seitenleiste in der Führung zu (sonst sähe man das Modell nicht): dort zählt der Punkt im Modell
    loecher: () => handy() ? [{ el: $('.pin[data-id="flur"]'), klick: true, ring: true }]
      : [{ el: $('.pin[data-id="flur"]'), klick: true, ring: true, optional: true }, { el: panelKnopf('flur'), klick: true, ring: true }],
    fertig: () => S().modus === 'raum' && S().raum === 'flur',
    weiter: () => window.APP.zuRaum('flur'),
  },
  ...WEG.slice(0, 3).map((id, i) => ({
    id, dim: 0.3, vor: () => zuRaumSicher(id), naechster: WEG[i + 1],
    loecher: () => [{ el: tab(WEG[i + 1]), klick: true, ring: true }],
    fertig: () => S().modus === 'raum' && S().raum === WEG[i + 1],
    weiter: () => window.APP.zuRaum(WEG[i + 1]),
  })),
  {
    id: 'bad1', dim: 0.3, vor: () => zuRaumSicher('bad1'),
    loecher: () => [{ el: $('#navCta'), klick: true, ring: true }],
    fertig: () => dialogAuf(),
    weiter: () => $('#navCta').click(),
  },
  {
    id: 'anfrage', dim: 0.6,
    vor: async () => { if (!(S().modus === 'raum' && S().raum === 'bad1')) await zuRaumSicher('bad1'); if (!dialogAuf()) $('#navCta').click(); },
    loecher: () => [{ el: $('#dAnfrage > div'), klick: true }],
    weiter: () => geheZu(SCHRITTE.length - 1),
  },
  { id: 'ende', dim: 0.74, vor: async () => { schliesseDialoge(); }, loecher: () => [] },
];
const INHALT = SCHRITTE.length - 1;   // gezählt: alle Schritte nach dem Start, der Abschluss ist der letzte

// ---------- Zustand
const F = { i: 0, wechselt: false, klick: [], zahl: null, pos: null, schluessel: '', tabGescrollt: '' };

// Anfragen pro 100 Besucher nach Schritt i: Ausgangswert × Aufschläge (Annahmen) der Bereiche, gleichmäßig auf ihre Schritte verteilt
function zahlVon(i) {
  const t = TX(), ids = SCHRITTE.map(s => s.id), zahl = {};
  for (const id of ids) { const b = t.schritte[id] && t.schritte[id].bereich; if (b) zahl[b] = (zahl[b] || 0) + 1; }
  let z = t.basis;
  for (let k = 1; k <= Math.min(i, ids.length - 1); k++) {
    const st = t.schritte[ids[k]]; if (!st || !st.bereich) continue;
    z *= Math.pow(1 + (t.annahmen[st.bereich] || 0), 1 / zahl[st.bereich]);
  }
  return Math.round(z * 10) / 10;
}
const zahlMax = () => Math.max(...SCHRITTE.map((_, i) => zahlVon(i))) * 1.12;

async function geheZu(i, mitVor = true) {
  F.i = Math.max(0, Math.min(SCHRITTE.length - 1, i));
  karteFuellen();
  if (mitVor && SCHRITTE[F.i].vor) { F.wechselt = true; karteFuellen(); try { await SCHRITTE[F.i].vor(); } catch (e) { console.warn('Führung', e); } F.wechselt = false; }
  karteFuellen();
}

// ---------- Erklärkarte
let K;
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
// Beleg: Etikett (Marktdaten/Studie/Umfrage/Annahme), Satz, kleine Quellen-Links (neuer Tab)
function belegHtml(b) {
  if (!b) return '';
  const q = (b.quellen || []).map(x => `<a href="${x.url}" target="_blank" rel="noopener" title="${esc(x.name)}">${esc(x.name)} ↗</a>`).join(' · ');
  return `<div class="fxBeleg"><span class="fxEt fxEt-${b.etikett.toLowerCase()}">${b.etikett}</span>${esc(b.text)}${q ? ` <span class="fxQ">${q}</span>` : ''}</div>`;
}
function karteFuellen() {
  const s = SCHRITTE[F.i], laeuft = F.wechselt || !frei();
  const schluessel = F.i + '|' + laeuft + '|' + handy();
  if (schluessel === F.schluessel) return;
  const t = TX(), kn = t.knoepfe, platz = t.platzhalter ? '<span class="fxPlatz">Platzhalter</span>' : '';
  const z = zahlVon(F.i), z0 = F.i > 0 ? zahlVon(F.i - 1) : z, zEnde = zahlVon(SCHRITTE.length - 1);
  const zahlBox = (delta, unten) => `<div class="fxZahl"><div class="z1"><span class="klein">${t.einheit}</span><small>${t.hinweis}</small></div>
    <div class="wert"><b data-z="${z}">${zahlTxt(F.zahl ?? z0)}</b>${delta}${platz}</div><div class="bar"><i style="width:${(z / zahlMax() * 100).toFixed(1)}%"></i></div>
    ${unten}</div>`;
  let html;
  if (s.id === 'start') {
    html = `<div class="fxKopf"><span class="klein fxSchritt">${t.marke}</span></div>
      <h3>${t.start.titel}</h3><p>${t.start.text}</p>
      ${zahlBox('', belegHtml(t.start.beleg))}
      <div class="fxKnoepfe"><button class="gold fxWeiter" ${laeuft ? 'disabled' : ''}>${t.start.knopf}</button></div>`;
  } else if (s.id === 'ende') {
    const v = t.ende.vertrieb;
    html = `<div class="fxKopf"><span class="klein fxSchritt">Schritt ${INHALT} von ${INHALT} · Ergebnis</span></div>
      <div class="fxBalken"><i style="width:100%"></i></div>
      <h3>${t.ende.titel}</h3>
      ${zahlBox(`<em>+${zahlTxt(zEnde - t.basis)}</em>`, `<div class="grund">${t.ende.zeile.replace('{neu}', zahlTxt(zEnde)).replace('{alt}', zahlTxt(t.basis))}</div>`)}
      <div class="fxGarantie">${t.ende.garantie}</div>
      <div class="fxVertrieb"><b>${v.titel}</b> ${v.text}${belegHtml(v.beleg)}</div>
      <a class="gold fxGross" href="${t.ende.link}" target="_top">${t.ende.knopf}</a>
      <button class="sek fxNochmal">${t.ende.nochmal}</button>`;
  } else {
    const st = t.schritte[s.id], d = z - z0;
    const unten = (st.belege || []).map(belegHtml).join('') + `<div class="fxBeleg"><span class="fxEt fxEt-annahme">Annahme</span>${esc(t.annahmeText[st.bereich] || '')}</div>`;
    html = `<div class="fxKopf"><span class="klein fxSchritt">Schritt ${F.i} von ${INHALT}</span><button class="fxZu" title="${kn.abbrechen}">×</button></div>
      <div class="fxBalken"><i style="width:${(F.i / INHALT * 100).toFixed(1)}%"></i></div>
      <h3>${st.titel}</h3><p>${st.text}</p>
      ${zahlBox(`<em>+${zahlTxt(d)}</em>`, unten)}
      <div class="fxKnoepfe"><div class="fxTun">${laeuft ? kn.laeuft : (handy() ? st.tunHandy : st.tun)}</div><button class="sek fxZurueck" ${laeuft ? 'disabled' : ''}>${kn.zurueck}</button><button class="gold fxWeiter" ${laeuft ? 'disabled' : ''}>${kn.weiter}</button></div>`;
  }
  F.schluessel = schluessel; K.innerHTML = html; K.classList.add('an');
  zahlZaehlen(z);
  const w = K.querySelector('.fxWeiter'); if (w) w.onclick = () => {
    if (F.wechselt || !frei()) return;
    if (s.id === 'start') return geheZu(1);
    if (s.weiter) s.weiter();
  };
  const zr = K.querySelector('.fxZurueck'); if (zr) zr.onclick = () => { if (!F.wechselt && frei()) geheZu(F.i - 1); };
  const zu = K.querySelector('.fxZu'); if (zu) zu.onclick = () => geheZu(SCHRITTE.length - 1);
  const n = K.querySelector('.fxNochmal'); if (n) n.onclick = () => { F.zahl = null; geheZu(0); };
  F.pos = null;   // neuer Inhalt = neue Höhe: Platz neu suchen
}
// Zahl zählt weich vom alten auf den neuen Wert
function zahlZaehlen(ziel) {
  const b = K.querySelector('.fxZahl .wert b'); if (!b) return;
  const von = F.zahl ?? ziel, t0 = performance.now(), ms = 900;
  const f = now => { const k = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - k, 3), v = von + (ziel - von) * e; b.textContent = zahlTxt(v); if (k < 1) requestAnimationFrame(f); else F.zahl = ziel; };
  requestAnimationFrame(f);
}

// ---------- Platz für die Karte: nie über dem Klickbaren, möglichst nicht über anderen Bedienelementen
const schnitt = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
function meiden() {
  const out = [];
  for (const sel of ['#raumui', '#panel', '#karte', '#tip', '#kopf nav', '#leiste']) { const r = sichtbarRect($(sel)); if (r) out.push(r); }
  return out;
}
function platziere(loecher) {
  const W = innerWidth, H = innerHeight, s = SCHRITTE[F.i], hy = handy();
  const oben = hy ? 54 : 86, rand = hy ? 12 : 24;   // Handy: direkt unter Logo und Termin-Knopf
  K.style.maxHeight = (H - oben - rand) + 'px';
  const w = K.offsetWidth, h = Math.min(K.scrollHeight, H - oben - rand);
  if (hy && s.id !== 'start' && s.id !== 'ende') {
    K.style.maxHeight = 'none'; const natur = K.scrollHeight;
    const belegt = loecher.filter(l => !l.optional).map(l => [l.y - 9, l.y + l.h + 9]).sort((a, b) => a[0] - b[0]);
    const streifen = []; let y0 = oben;
    for (const [a, b] of belegt) { if (a - y0 > 40) streifen.push([y0, a]); y0 = Math.max(y0, b); }
    if (H - rand - y0 > 40) streifen.push([y0, H - rand]);
    const passt = streifen.filter(([a, b]) => b - a >= natur);
    const [a, b] = passt[0] || streifen.sort((p, q) => (q[1] - q[0]) - (p[1] - p[0]))[0] || [oben, H - rand];
    // Streifen unter allem Leuchtenden: Karte nach unten; sonst oben anlegen
    const mh = b - a, top = b >= H - rand - 1 && a > oben ? b - Math.min(natur, mh) : a;
    if (F.pos && F.pos.x === rand && F.pos.y === top && F.pos.mh === mh) { K.style.maxHeight = mh + 'px'; return F.pos; }
    F.pos = { x: rand, y: top, mh }; K.style.left = rand + 'px'; K.style.top = top + 'px'; K.style.maxHeight = mh + 'px';
    return F.pos;
  }
  let kand;
  if (s.id === 'start' || s.id === 'ende') kand = hy ? [[rand, H - h - rand]] : [[(W - w) / 2, Math.max(oben, (H - h) / 2)]];
  else if (hy) {
    kand = [[rand, oben], [rand, H - h - rand]];
    for (const l of loecher) { kand.push([rand, l.y + l.h + 14], [rand, l.y - h - 14]); }
  } else kand = [[rand, oben], [rand, H - h - rand], [W - w - rand, oben], [W - w - rand, H - h - rand], [(W - w) / 2, H - h - rand], [(W - w) / 2, oben]];
  const mm = meiden();
  let best = null;
  kand.forEach(([x, y], n) => {
    x = Math.max(rand, Math.min(W - w - rand, x)); y = Math.max(oben, Math.min(H - h - rand, y));
    const r = { x, y, w, h }; let p = n;
    for (const l of loecher) { const g = { x: l.x - 12, y: l.y - 12, w: l.w + 24, h: l.h + 24 }; p += schnitt(r, g) * (l.optional ? 50 : 1e5); }
    for (const m of mm) p += schnitt(r, m) * 0.2;
    if (!best || p < best.p) best = { x, y, p };
  });
  // nur umziehen, wenn der alte Platz jetzt schlechter ist (kein Hin-und-her)
  if (F.pos) {
    const r = { x: F.pos.x, y: F.pos.y, w, h }; let p = 0;
    for (const l of loecher) { const g = { x: l.x - 12, y: l.y - 12, w: l.w + 24, h: l.h + 24 }; p += schnitt(r, g) * (l.optional ? 50 : 1e5); }
    for (const m of mm) p += schnitt(r, m) * 0.2;
    if (p <= best.p + 1) return F.pos;
  }
  F.pos = best; K.style.left = best.x + 'px'; K.style.top = best.y + 'px';
  return best;
}

// ---------- Sichtbarkeit und Rechtecke
function sichtbarRect(el) {
  if (!el) return null;
  const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return null;
  let o = 1;
  for (let e = el; e && e !== document.body; e = e.parentElement) {
    const st = getComputedStyle(e); if (st.display === 'none' || st.visibility === 'hidden') return null; o *= +st.opacity;
  }
  if (o < 0.3) return null;
  if (r.right < 0 || r.bottom < 0 || r.left > innerWidth || r.top > innerHeight) return null;
  return { x: r.left, y: r.top, w: r.width, h: r.height };
}

// ---------- Abdunkeln mit Aussparungen, Ringe
let DIM, RINGE = [];
function zeichne(loecher, dim) {
  const W = innerWidth, H = innerHeight;
  const rr = (x, y, w, h, r) => `M${x + r},${y}h${w - 2 * r}a${r},${r} 0 0 1 ${r},${r}v${h - 2 * r}a${r},${r} 0 0 1 -${r},${r}h-${w - 2 * r}a${r},${r} 0 0 1 -${r},-${r}v-${h - 2 * r}a${r},${r} 0 0 1 ${r},-${r}z`;
  let d = `M0,0H${W}V${H}H0Z`;
  for (const l of loecher) { const p = 6; d += rr(l.x - p, l.y - p, l.w + 2 * p, l.h + 2 * p, 6); }
  const pfad = DIM.firstChild;
  if (pfad.getAttribute('d') !== d) pfad.setAttribute('d', d);
  DIM.setAttribute('viewBox', `0 0 ${W} ${H}`);
  pfad.style.fill = `rgba(5,8,14,${dim})`;
  const ringe = loecher.filter(l => l.ring);
  while (RINGE.length < ringe.length) { const r = document.createElement('div'); r.className = 'fxRing'; $('#fx').appendChild(r); RINGE.push(r); }
  RINGE.forEach((r, n) => {
    const l = ringe[n];
    if (!l) { r.classList.remove('an'); return; }
    const p = 6; Object.assign(r.style, { left: l.x - p + 'px', top: l.y - p + 'px', width: l.w + 2 * p + 'px', height: l.h + 2 * p + 'px' }); r.classList.add('an');
  });
}

// ---------- Bildschleife der Führung
function schleife() {
  requestAnimationFrame(schleife);
  const s = SCHRITTE[F.i];
  if (!F.wechselt && frei() && s.jedesBild) s.jedesBild();
  // geschafft? (der Besucher hat selbst geklickt) → nächster Schritt, ohne Vorbereitung
  if (!F.wechselt && frei() && s.fertig && s.fertig()) { geheZu(F.i + 1, false); return; }
  // Anfrage-Fenster selbst geschlossen → Abschluss
  if (s.id === 'anfrage' && !F.wechselt && frei() && !dialogAuf()) { geheZu(SCHRITTE.length - 1, false); return; }
  karteFuellen();
  const laeuft = F.wechselt || !frei();
  let loecher = [];
  if (!laeuft) for (const l of s.loecher()) {
    const r = l.r || sichtbarRect(l.el); if (r) loecher.push(Object.assign({}, r, { klick: !!l.klick, ring: !!l.ring, optional: !!l.optional, aktion: l.aktion }));
  }
  // am Handy kann der Raum-Reiter außerhalb der Leiste liegen: einmal pro Schritt in die Mitte holen
  if (!laeuft && s.naechster && F.tabGescrollt !== s.id) { const b = tab(s.naechster); if (b) { b.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }); F.tabGescrollt = s.id; } }
  const pos = platziere(loecher);
  // optionale Aussparungen, die unter der Karte lägen, fallen weg
  if (pos) { const kr = { x: pos.x, y: pos.y, w: K.offsetWidth, h: K.offsetHeight }; loecher = loecher.filter(l => !(l.optional && schnitt(kr, l) > 0)); }
  F.klick = loecher.filter(l => l.klick);
  // während Kamerafahrten und Schnitten nichts abdunkeln (der Clip ist das Schaufenster), aber auch nichts klickbar
  const dim = laeuft && (s.id !== 'start' && s.id !== 'ende') ? 0 : s.dim;
  zeichne(loecher, dim);
}

// ---------- Sperre: nur Karte und Aussparungen nehmen Eingaben an
function punkt(e) {
  if (e.touches && e.touches.length) return { x: e.touches[0].clientX, y: e.touches[0].clientY };
  if (e.changedTouches && e.changedTouches.length) return { x: e.changedTouches[0].clientX, y: e.changedTouches[0].clientY };
  if (typeof e.clientX === 'number') return { x: e.clientX, y: e.clientY };
  return null;
}
function erlaubt(e) {
  const z = e.target && e.target.closest ? e.target : null;
  if (z && z.closest('#fxKarte')) return true;
  if (/^(pointerup|pointercancel|mouseup)$/.test(e.type)) return true;   // Loslassen beendet nur Ziehbewegungen, löst nichts aus
  if (F.wechselt || !frei()) return false;
  const p = punkt(e); if (!p) return false;
  const l = F.klick.find(r => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h);
  if (!l) return false;
  // eigene Aktion statt der Seite (z. B. genau Etage 18): nur der Klick löst sie aus; Tippen/Drücken nur abschirmen (nicht verhindern),
  // sonst entsteht am Handy gar kein Klick
  if (l.aktion) { if (e.type === 'click') { l.aktion(); return false; } return 'abschirmen'; }
  return true;
}
function sperren() {
  const nurStoppen = /^(pointerover|pointerenter|pointerleave|pointerout|mouseover|mouseout|mouseleave|mouseenter)$/;
  for (const art of ['pointerdown', 'pointerup', 'pointermove', 'pointercancel', 'pointerover', 'pointerenter', 'pointerleave', 'pointerout', 'click', 'dblclick', 'auxclick',
    'mousedown', 'mouseup', 'mousemove', 'mouseover', 'mouseout', 'mouseleave', 'mouseenter', 'wheel', 'touchstart', 'touchmove', 'touchend', 'contextmenu']) {
    addEventListener(art, e => {
      const ok = erlaubt(e);
      if (ok === 'abschirmen') { e.stopImmediatePropagation(); return; }
      if (ok) return;
      if (e.cancelable && !nurStoppen.test(e.type)) e.preventDefault();
      e.stopImmediatePropagation();
    }, { capture: true, passive: false });
  }
  addEventListener('keydown', e => {
    const z = e.target && e.target.closest ? e.target : null;
    if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); if (SCHRITTE[F.i].id !== 'ende') geheZu(SCHRITTE.length - 1); return; }
    if (z && (z.closest('#fxKarte') || (SCHRITTE[F.i].id === 'anfrage' && z.closest('#dAnfrage')))) return;
    if (e.key === 'Tab') return;
    e.preventDefault(); e.stopImmediatePropagation();
  }, { capture: true });
  // im Beispiel wird keine Anfrage verschickt
  addEventListener('submit', e => {
    e.preventDefault(); e.stopImmediatePropagation();
    const b = e.target.querySelector('button[type="submit"]'); if (b) b.textContent = TX().knoepfe.gesendet;
    setTimeout(() => geheZu(SCHRITTE.length - 1), 1400);
  }, { capture: true });
}

// ---------- Start
async function los() {
  const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'fuehrung.css'; document.head.appendChild(css);
  await bis(() => window.APP && window.FUEHRUNG_TEXTE && !document.getElementById('laden') && !document.body.classList.contains('start'), 60000);
  document.body.classList.add('fx');
  const root = document.createElement('div'); root.id = 'fx';
  root.innerHTML = `<svg id="fxDim" preserveAspectRatio="none"><path d=""/></svg><div id="fxKarte" role="dialog" aria-live="polite"></div>`;
  document.body.appendChild(root);
  DIM = $('#fxDim'); K = $('#fxKarte');
  sperren();
  await bis(frei);
  geheZu(0);
  schleife();
  window.FUEHRUNG = { geheZu, F, SCHRITTE };   // für Tests (tools/ansicht3d.mjs)
}
if (AN) los();
