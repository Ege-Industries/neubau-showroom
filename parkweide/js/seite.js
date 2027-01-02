// PARKWEIDE: Seite, Haus-Auswahl, Liste mit Filter, Karte, Penthouses, Wohnungstypen und Anfrage.
// Alles liest aus window.PARKWEIDE (js/daten.js?v=4c4faff6). Grundriss in 3D je Typ (Vollbild, Verhalten wie FELDKANTE); Raumbilder folgen.
// Testzugang: window.PW (waehle, abwaehlen, haus, filter, ansicht, oeffne, schliesse, anfrage, pruefen, eingangZeigen, formularZeigen).
// Anfrage ist eine Vorführung: Es wird nichts gesendet oder gespeichert (kein mailto, kein fetch, kein tel:).
(() => {
  'use strict';
  const D = window.PARKWEIDE, P = D.projekt, H = D.haeuser, W = D.wohnungen, STATUS = D.status;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const schmal = matchMedia('(max-width: 760px), (orientation: portrait) and (max-width: 1100px)');

  // ---------- Zahlen und Texte (de-DE)
  const zahl = (n, st = 0) => n.toLocaleString('de-DE', { minimumFractionDigits: st, maximumFractionDigits: st });
  const euro = n => zahl(n) + '\u00a0€';
  const qm = n => zahl(n, 1) + '\u00a0m²';
  const proQm = w => Math.round(w.preis / w.flaeche);
  const typ = t => { const x = D.typen[t]; return x.gleichWie ? { ...D.typen[x.gleichWie], ...x } : x; };
  const basis = t => D.typen[t].gleichWie || t;
  const etageKurz = w => w.etage === 'Staffelgeschoss' ? 'Staffel' : w.etage;
  const frei = w => w.status === 'frei';
  const freie = () => W.filter(frei);
  const wohnung = nr => { const k = String(nr || '').toUpperCase().replace(/[^A-C0-9]/g, ''); return W.find(w => w.nr === nr || w.nr.replace('.', '') === k); };
  const chip = s => `<span class="chip ${s}"><i></i>${STATUS[s]}</span>`;
  const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // Gespiegelte Typen (3*, G*): Himmelsrichtungen in den Raumangaben tauschen
  const TAUSCH = { West: 'Ost', Ost: 'West', Abendsonne: 'Morgensonne', Morgensonne: 'Abendsonne' };
  const seiten = (t, an) => (an ? t.replace(/\b(West|Ost|Abendsonne|Morgensonne)/g, m => TAUSCH[m]) : t);

  // ---------- Eckdaten im Hero aus den Daten
  (() => {
    const z = W.map(w => w.zimmer), f = W.map(w => w.flaeche);
    const setze = (k, t) => { const el = $(`[data-pw="${k}"]`); if (el) el.textContent = t; };
    setze('anzahl', W.length);
    setze('zimmer', `${Math.min(...z)}–${Math.max(...z)}`);
    setze('flaechen', `${Math.round(Math.min(...f))}–${Math.round(Math.max(...f))} m²`);
    setze('penthouses', W.filter(w => basis(w.typ) === 'PH').length);
    const ab = $('[data-pw="abpreis"]'); if (ab) ab.innerHTML = '<small>ab</small>' + euro(Math.min(...freie().map(w => w.preis)));
    setze('bezug', P.bezug.replace(/^ab /, ''));
  })();

  // ---------- Kopf: Menü am Handy
  const menue = $('#kopfMenue'), nav = $('#kopfNav');
  menue.addEventListener('click', () => { const auf = nav.classList.toggle('auf'); menue.setAttribute('aria-expanded', auf); });
  nav.addEventListener('click', e => { if (e.target.closest('a')) { nav.classList.remove('auf'); menue.setAttribute('aria-expanded', 'false'); } });

  // =====================================================================
  // Wohnung finden: Stufe „Haus wählen“, Liste mit Filter, Karte
  // =====================================================================
  const finder = $('#wohnungen'), zeilen = $('#zeilen'), karte = $('#karte'), hausWahl = $('#hausWahl');
  const S = { haus: '', gewaehlt: null, filter: { zimmer: '', status: 'frei' }, ansicht: 'liste' };   // Start: nur freie Wohnungen, „Alle“ ist einen Tipp entfernt
  const freiIn = k => W.filter(w => w.haus === k && frei(w)).length;

  hausWahl.innerHTML = `<button data-haus="" aria-pressed="true" aria-label="Alle Häuser, ${freie().length} frei"><b>Alle</b><span>${freie().length} frei</span></button>` +
    Object.entries(H).map(([k, h]) => `<button data-haus="${k}" aria-pressed="false" aria-label="${h.name}, ${h.lage}, ${freiIn(k)} frei"><b>${h.name}</b><span><span class="nur-gross">${h.lage} · </span>${freiIn(k)} frei</span></button>`).join('');
  hausWahl.addEventListener('click', e => { const b = e.target.closest('button'); if (b) setzeHaus(b.dataset.haus); });

  function setzeHaus(k) {
    S.haus = k || '';
    $$('button', hausWahl).forEach(b => b.setAttribute('aria-pressed', b.dataset.haus === S.haus));
    filterAnwenden();
    if (schmal.matches) setzeAnsicht('liste');
    else if (!S.gewaehlt) karteUebersicht();
  }

  // ---------- Liste (gruppiert nach Haus)
  const zeileHtml = w => `<button class="zeile" data-nr="${w.nr}" aria-label="${w.nr}, ${H[w.haus].name}, ${w.etage}, ${w.zimmer} Zimmer, ${qm(w.flaeche)}, ${STATUS[w.status]}${frei(w) ? ', ' + euro(w.preis) : ''}">
      <span class="z-nr">${w.nr}</span>
      <span class="z-info">${w.zimmer} Zimmer · ${qm(w.flaeche)} · ${etageKurz(w)}</span>
      <span class="z-preis">${frei(w) ? euro(w.preis) + `<small>${euro(proQm(w))}/m²</small>` : ''}</span>
      <span class="z-aussen">${w.lage} · ${w.aussen}</span>
      <span class="z-status">${chip(w.status)}</span>
    </button>`;
  zeilen.innerHTML = Object.entries(H).map(([k, h]) =>
    `<div class="gruppe" data-haus="${k}"><p class="gruppe-kopf"><b>${h.name}</b> ${h.lage} · ${h.adresse} · Bezug ${h.bezug}</p>${W.filter(w => w.haus === k).map(zeileHtml).join('')}</div>`).join('') +
    `<div class="liste-leer" id="listeLeer" hidden><p>Keine Wohnung passt zu diesem Filter.</p><button class="knopf knopf-rand" data-tat="zuruecksetzen">Filter zurücksetzen</button></div>`;
  zeilen.addEventListener('click', e => {
    const z = e.target.closest('.zeile'); if (z) return waehle(z.dataset.nr);
    if (e.target.closest('[data-tat="zuruecksetzen"]')) { filterSetzen({ zimmer: '', status: '' }); setzeHaus(''); }
  });

  function passt(w) {
    const f = S.filter;
    return (!S.haus || w.haus === S.haus) && (!f.zimmer || w.zimmer === +f.zimmer) && (!f.status || w.status === f.status);
  }
  function filterAnwenden() {
    let n = 0;
    W.forEach(w => { const ok = passt(w); if (ok) n++; const z = zeilen.querySelector(`[data-nr="${w.nr}"]`); if (z) z.hidden = !ok; });
    $$('.gruppe', zeilen).forEach(g => { g.hidden = !g.querySelector('.zeile:not([hidden])'); });
    $('#listeLeer').hidden = n > 0;
    const wo = S.haus ? ` in ${H[S.haus].name}` : '';
    $('#listeFuss').textContent = schmal.matches
      ? `${n} von ${W.length} Wohnungen${wo} · provisionsfrei, zzgl. Erwerbsnebenkosten`
      : `${n} von ${W.length} Wohnungen${wo}. Preise provisionsfrei, Erwerbsnebenkosten kommen hinzu. Stellplatz in der Tiefgarage ${euro(P.stellplatz)}. * nach WoFlV, Außenflächen zu ¼.`;
  }
  function filterSetzen(f) {
    Object.assign(S.filter, f);
    $$('.filter-gruppe').forEach(g => $$('button', g).forEach(b => b.setAttribute('aria-pressed', b.dataset.wert === String(S.filter[g.dataset.filter] ?? ''))));
    filterAnwenden();
  }
  $$('.filter-gruppe').forEach(g => g.addEventListener('click', e => {
    const b = e.target.closest('button'); if (b) filterSetzen({ [g.dataset.filter]: b.dataset.wert });
  }));

  function markieren() { $$('.zeile', zeilen).forEach(z => z.classList.toggle('an', z.dataset.nr === S.gewaehlt)); }

  function setzeAnsicht(a) {
    S.ansicht = a; finder.dataset.ansicht = a;
    if (a === 'karte') karte.scrollTop = 0;
  }

  function waehle(nr) {
    const w = wohnung(nr); if (!w) return;
    S.gewaehlt = w.nr; markieren(); karteZeigen(w);
    if (schmal.matches) {
      setzeAnsicht('karte');
      const r = finder.getBoundingClientRect();
      if (r.top < -4 || r.top > 80) finder.scrollIntoView({ behavior: ruhig ? 'auto' : 'smooth' });
    } else {
      const z = zeilen.querySelector(`[data-nr="${w.nr}"]`);
      if (z && !z.hidden) { const lz = zeilen.getBoundingClientRect(), rz = z.getBoundingClientRect(); if (rz.top < lz.top || rz.bottom > lz.bottom) zeilen.scrollTop += rz.top - lz.top - 60; }
    }
    history.replaceState(null, '', '#wohnung-' + w.nr);
  }
  function abwaehlen() {
    S.gewaehlt = null; markieren(); karteUebersicht(); setzeAnsicht('liste');
    history.replaceState(null, '', location.pathname + location.search);
  }

  // ---------- Karte
  const legende = `<ul class="legende"><li class="frei"><i></i>frei</li><li class="reserviert"><i></i>reserviert</li><li class="verkauft"><i></i>verkauft</li></ul>`;
  function karteUebersicht() {
    karte.className = 'karte leer';
    karte.innerHTML = `<p class="k-kicker">Stufe 1 · Haus wählen</p>
      <h3 class="k-titel">Drei Häuser, ${W.length} Wohnungen.</h3>
      <div class="haus-kacheln">${Object.entries(H).map(([k, h]) => {
        const n = freiIn(k);
        return `<button data-haus="${k}" aria-pressed="${S.haus === k}"><b>${h.name}</b><span>${h.lage} · ${h.adresse}</span><span>Bezug ${h.bezug}</span><em class="${n ? '' : 'keine'}">${n ? n + ' frei' : 'nichts frei'}</em></button>`;
      }).join('')}</div>
      <p class="k-hinweis">Wählen Sie eine Wohnung in der Liste. Preis, Status und Räume erscheinen hier.</p>
      <p class="k-folgt">Ansicht des Quartiers zum Antippen folgt.</p>
      ${legende}`;
  }

  function raeumeTabelle(t) {
    return `<table class="raeume"><tbody>${t.raeume.map(r => `<tr class="${r.aussen ? 'aussen' : ''}"><th scope="row">${r.name}</th><td class="r-qm">${qm(r.qm)}</td><td class="r-fenster">${seiten(r.fenster, t.gespiegelt)}</td></tr>`).join('')}
      <tr class="summe"><th scope="row">Wohnfläche*</th><td class="r-qm">${qm(t.flaeche)}</td><td class="r-fenster"></td></tr></tbody></table>`;
  }

  function karteZeigen(w) {
    const t = typ(w.typ), h = H[w.haus], istFrei = frei(w);
    let notiz = '';
    if (w.status === 'verkauft') {
      const gleich = freie().filter(x => basis(x.typ) === basis(w.typ)).sort((a, b) => (b.haus === w.haus) - (a.haus === w.haus)).slice(0, 6);
      notiz = gleich.length ? `Verkauft. ${t.titel === 'Penthouse' ? 'Penthouses' : t.titel} gibt es noch frei: ${gleich.map(x => `<button data-wahl="${x.nr}">${x.nr}</button>`).join(' ')}` : 'Diese Wohnung ist verkauft.';
    } else if (w.status === 'reserviert') notiz = 'Reserviert. Springt die Reservierung ab, melden wir uns bei Ihnen.';
    const knopf = (hatPlan(w) ? `<button class="knopf knopf-hell" data-tat="plan"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 7.5 10 4l7 3.5-7 3.5z M3 7.5v5L10 16l7-3.5v-5 M10 11v5"/></svg>Grundriss in 3D</button>` : '')
      + (w.status !== 'verkauft' ? `<button class="knopf knopf-bronze" data-tat="anfrage">${istFrei ? 'Diese Wohnung anfragen' : 'Auf die Warteliste'}</button>` : '');
    karte.className = 'karte';
    karte.innerHTML = `<button class="k-zurueck" data-tat="liste"><span aria-hidden="true">←</span> Alle Wohnungen</button>
      <div class="k-kopf"><b class="k-nr">${w.nr}</b>${chip(w.status)}</div>
      <p class="k-meta">${h.name} (${h.lage}) · ${w.etage} · ${w.lage} · ${t.name}</p>
      <dl class="k-fakten">
        <div><dt>Zimmer</dt><dd>${w.zimmer}</dd></div>
        <div><dt>Wohnfläche*</dt><dd>${qm(w.flaeche)}</dd></div>
        <div class="f-aussen"><dt>Außenfläche</dt><dd>${w.aussen}</dd></div>
        <div><dt>Kaufpreis</dt><dd class="${istFrei ? 'gross' : 'weg'}">${istFrei ? euro(w.preis) : STATUS[w.status]}</dd></div>
        <div><dt>pro m²</dt><dd class="${istFrei ? '' : 'weg'}">${istFrei ? euro(proQm(w)) : '–'}</dd></div>
        <div><dt>Bezug</dt><dd>${h.bezug}</dd></div>
      </dl>
      ${knopf ? `<div class="k-knoepfe">${knopf}</div>` : ''}
      ${notiz ? `<p class="k-notiz">${notiz}</p>` : ''}
      <div class="k-raeume">
        <p class="k-raeume-titel">Räume <span>${t.name}${t.gespiegelt ? ' · ' + t.hinweis : ''}</span></p>
        ${raeumeTabelle(t)}
      </div>
      <button class="k-zu" data-tat="zu" aria-label="Auswahl schließen">×</button>`;
  }
  karte.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.wahl) return waehle(b.dataset.wahl);
    if (b.dataset.haus !== undefined) return setzeHaus(b.dataset.haus);
    if (b.dataset.tat === 'zu') return abwaehlen();
    if (b.dataset.tat === 'liste') { setzeAnsicht('liste'); const z = zeilen.querySelector('.zeile.an'); if (z && !z.hidden) z.scrollIntoView({ block: 'nearest' }); return; }
    if (b.dataset.tat === 'plan') return oeffne(S.gewaehlt, b);
    if (b.dataset.tat === 'anfrage') return anfrage(S.gewaehlt);
  });

  // Aus anderen Abschnitten zur Wohnung im Finder springen
  function zurWohnung(nr) {
    finder.scrollIntoView({ behavior: ruhig ? 'auto' : 'smooth' });
    setTimeout(() => waehle(nr), ruhig ? 0 : 450);
  }


  // =====================================================================
  // Grundriss in 3D (Vollbild). Verhalten wie FELDKANTE: Bild quer oder hoch je nach Format, Schilder mit m² aus daten.js,
  // Schilder werden entzerrt (keine Überlappung, nichts aus der Grundriss-Fläche). Übergang über kurzes Schwarz.
  // Gespiegelte Typen (3*, G*): Bild per scaleX(-1), Punkte x → 1 − x, Schilder selbst bleiben lesbar.
  // Alle Punkte, Bilder und Ausschnitte stehen in daten.js (typen[x].grundriss), nichts davon ist hier fest eingetragen.
  // Raumbilder folgen später (Typ 3 in B.07, Wohnen im Penthouse); dafür gibt es bewusst noch keinen Knopf.
  // =====================================================================
  const an = $('#ansicht'), anSchwarz = $('#anSchwarz'), seitenSchwarz = $('#schwarz'), anPlan = $('#anPlan');
  const planbox = $('#anPlanbox'), planBild = $('#anPlanBild'), punkte = $('#anPunkte'), info = $('#anInfo');
  const warte = ms => new Promise(r => setTimeout(r, ms));
  const hochkant = () => innerHeight > innerWidth * 1.05;
  const A = { offen: false, w: null, busy: false, ausloeser: null, fmt: 'quer' };
  function hatPlan(w) { return !!typ(w.typ).grundriss; }
  const planAusschnitt = g => g.ausschnitt || [0, 0, 1, 1];
  const planFormat = () => (hochkant() || innerWidth < 761 ? 'hoch' : 'quer');
  function punktXY(w, fmt, id) {
    const t = typ(w.typ), g = t.grundriss[fmt], p0 = g.punkte[id]; if (!p0) return null;
    const [x0, y0, x1, y1] = planAusschnitt(g);
    const x = (p0[0] - x0) / (x1 - x0), y = (p0[1] - y0) / (y1 - y0);
    return t.gespiegelt ? [1 - x, y] : [x, y];
  }
  function blende(el, an1, ms) {
    el.style.transition = ms ? `opacity ${ms}ms ease` : 'none';
    el.style.opacity = an1 ? '1' : '0';
    el.classList.toggle('zu', an1);
    return warte(ms || 0);
  }
  const geladen = img => (img.decode ? img.decode().catch(() => {}) : Promise.resolve()).then(() => Promise.race([new Promise(r => (img.complete ? r() : img.addEventListener('load', r, { once: true }))), warte(2500)]));
  const schildName = (r, fmt) => (fmt === 'hoch' ? r.kurz || r.plan || r.name : r.plan || r.name);
  const schildQm = r => (r.aussen && r.voll ? `${zahl(r.voll)}\u00a0m² · zu ¼` : qm(r.qm));

  function planBauen() {
    const w = A.w, t = typ(w.typ); A.fmt = planFormat();
    const g = t.grundriss[A.fmt], [x0, y0, x1, y1] = planAusschnitt(g);
    const ar = ((x1 - x0) * g.b) / ((y1 - y0) * g.h);
    planbox.classList.toggle('hoch', A.fmt === 'hoch');
    planbox.style.setProperty('--ar', ar.toFixed(4));
    $('#anPlanRahmen').classList.toggle('gespiegelt', !!t.gespiegelt);
    planBild.style.setProperty('--iw', (100 / (x1 - x0)).toFixed(3) + '%');
    planBild.style.setProperty('--ih', (100 / (y1 - y0)).toFixed(3) + '%');
    planBild.style.setProperty('--ix', (-100 * x0 / (x1 - x0)).toFixed(3) + '%');
    planBild.style.setProperty('--iy', (-100 * y0 / (y1 - y0)).toFixed(3) + '%');
    if (planBild.getAttribute('src') !== g.bild) planBild.src = g.bild;
    planBild.alt = `Grundriss in 3D von ${t.name}, ${t.zimmer} Zimmer, ${qm(t.flaeche)}, schräg von oben${t.gespiegelt ? ', gespiegelt' : ''}`;
    $('#anHinweise').innerHTML = t.gespiegelt ? `<span>${t.name} · gespiegelt</span>` : '';
    // Beschriftung (grundriss.<format>.lage): 'm' mittig auf der Raummitte (Standard), 'u'/'o'/'l'/'r' daneben,
    // [dx, dy] abgesetzt mit Linie (Anteile der Bildbreite)
    const tausch = { l: 'r', r: 'l' }, linien = [];
    punkte.innerHTML = t.raeume.filter(r => r.id && g.punkte[r.id]).map(r => {
      const [x, y] = punktXY(w, A.fmt, r.id);
      const l0 = (g.lage || {})[r.id] || 'm';
      const text = `${schildName(r, A.fmt)}<small>${schildQm(r)}</small>`;
      const cls = r.aussen ? ' aussen' : '';
      if (Array.isArray(l0)) {
        const lx = x + (t.gespiegelt ? -l0[0] : l0[0]), ly = y + l0[1] * ar;
        linien.push(`<line data-linie="${r.id}" x1="${(x * 100).toFixed(2)}" y1="${(y * 100).toFixed(2)}" x2="${(lx * 100).toFixed(2)}" y2="${(ly * 100).toFixed(2)}" data-x2="${(lx * 100).toFixed(2)}" data-y2="${(ly * 100).toFixed(2)}"/>`);
        return `<span class="punkt weg" style="left:${(x * 100).toFixed(2)}%;top:${(y * 100).toFixed(2)}%"><span class="punkt-mini"></span></span><span class="punkt m${cls}" style="left:${(lx * 100).toFixed(2)}%;top:${(ly * 100).toFixed(2)}%" data-linie="${r.id}" data-raum="${r.id}"><span class="punkt-text">${text}</span></span>`;
      }
      const lage = t.gespiegelt ? (tausch[l0] || l0) : l0;
      return `<span class="punkt ${lage}${cls}" style="left:${(x * 100).toFixed(2)}%;top:${(y * 100).toFixed(2)}%" data-raum="${r.id}"><span class="punkt-mini"></span><span class="punkt-text">${text}</span></span>`;
    }).join('');
    $('#anLinien').innerHTML = linien.join('');
    entzerrenSpaeter();
  }

  // Schilder entzerren: alle Schilder messen und überlappende auseinanderschieben. Ein verschobenes Schild bekommt eine Linie
  // zu seiner Raummitte. Alle Schilder bleiben in der Grundriss-Fläche (#anPlan), also nie unter Kopf, Hinweis oder Infofeld.
  // Gerechnet wird in ungedrehten px, weil der Grundriss beim Öffnen kurz skaliert ist (k rechnet Bildschirm-px zurück).
  let entzerrId = 0;
  function entzerrenSpaeter() { cancelAnimationFrame(entzerrId); entzerrId = requestAnimationFrame(() => { entzerrId = requestAnimationFrame(schilderEntzerren); }); }
  function schilderEntzerren() {
    const svgL = $('#anLinien'), els = $$('.punkt-text', punkte);
    els.forEach(el => { el.style.translate = ''; el.parentElement.classList.remove('schieb'); });
    $$('line.auto', svgL).forEach(l => l.remove());
    $$('line[data-linie]', svgL).forEach(l => { l.setAttribute('x2', l.dataset.x2); l.setAttribute('y2', l.dataset.y2); });
    const box = punkte.getBoundingClientRect(), bw = punkte.offsetWidth, bh = punkte.offsetHeight;
    if (!A.offen || !els.length || !box.width || !bw || !bh) return;
    const k = bw / box.width, luft = 4, rand = 6, fl = anPlan.getBoundingClientRect();
    const minX = (Math.max(fl.left, 0) + rand - box.left) * k, maxX = (Math.min(fl.right, innerWidth) - rand - box.left) * k;
    const minY = (fl.top + rand - box.top) * k, maxY = (fl.bottom - rand - box.top) * k;
    const s = els.map(el => { const r = el.getBoundingClientRect(); return { el, x: (r.left - box.left) * k, y: (r.top - box.top) * k, w: r.width * k, h: r.height * k, dx: 0, dy: 0 }; });
    const klemmen = o => {
      const x = o.x + o.dx, y = o.y + o.dy;
      if (x < minX) o.dx += minX - x; else if (x + o.w > maxX) o.dx -= x + o.w - maxX;
      if (y < minY) o.dy += minY - y; else if (y + o.h > maxY) o.dy -= y + o.h - maxY;
    };
    s.forEach(klemmen);
    for (let runde = 0; runde < 200; runde++) {
      let bewegt = false;
      for (let i = 0; i < s.length; i++) for (let j = i + 1; j < s.length; j++) {
        const a = s[i], b = s[j], ax = a.x + a.dx, ay = a.y + a.dy, bx = b.x + b.dx, by = b.y + b.dy;
        const ox = Math.min(ax + a.w, bx + b.w) - Math.max(ax, bx) + luft;
        const oy = Math.min(ay + a.h, by + b.h) - Math.max(ay, by) + luft;
        if (ox <= 0 || oy <= 0) continue;
        bewegt = true;
        // in die Richtung schieben, in der die Überlappung kleiner ist, beide je zur Hälfte
        if (oy <= ox * 1.6) { const sg = ay + a.h / 2 <= by + b.h / 2 ? -1 : 1; a.dy += sg * oy / 2; b.dy -= sg * oy / 2; }
        else { const sg = ax + a.w / 2 <= bx + b.w / 2 ? -1 : 1; a.dx += sg * ox / 2; b.dx -= sg * ox / 2; }
      }
      s.forEach(klemmen);
      if (!bewegt) break;
    }
    const neu = [];
    s.forEach(o => {
      if (Math.abs(o.dx) < 0.5 && Math.abs(o.dy) < 0.5) return;
      o.el.style.translate = `${o.dx.toFixed(1)}px ${o.dy.toFixed(1)}px`;
      const p = o.el.parentElement, id = p.dataset.linie;
      if (id) {   // Schild hatte schon eine Linie: Ende mitziehen
        const l = svgL.querySelector(`line[data-linie="${id}"]`);
        if (l) { l.setAttribute('x2', (+l.dataset.x2 + o.dx / bw * 100).toFixed(2)); l.setAttribute('y2', (+l.dataset.y2 + o.dy / bh * 100).toFixed(2)); }
        return;
      }
      if (Math.hypot(o.dx, o.dy) < 6) return;
      p.classList.add('schieb');   // Raummitte bekommt einen Punkt, das Schild eine Linie dorthin
      const px = parseFloat(p.style.left) / 100 * bw, py = parseFloat(p.style.top) / 100 * bh;
      const nx = Math.min(Math.max(px, o.x + o.dx), o.x + o.dx + o.w), ny = Math.min(Math.max(py, o.y + o.dy), o.y + o.dy + o.h);
      neu.push(`<line class="auto" x1="${(px / bw * 100).toFixed(2)}" y1="${(py / bh * 100).toFixed(2)}" x2="${(nx / bw * 100).toFixed(2)}" y2="${(ny / bh * 100).toFixed(2)}"/>`);
    });
    if (neu.length) svgL.insertAdjacentHTML('beforeend', neu.join(''));
  }
  if (window.ResizeObserver) new ResizeObserver(entzerrenSpaeter).observe(punkte);
  if (document.fonts) document.fonts.ready.then(entzerrenSpaeter);

  // Platz für den Hinweis oben und (am Handy) für das Infofeld unten freihalten, damit der Grundriss nie darunter liegt
  function flaechenMessen() {
    if (!A.offen) return;
    const h = $('#anHinweise'), hh = h.childElementCount ? h.getBoundingClientRect().height + 8 : 0;
    an.style.setProperty('--oben', Math.round(hh) + 'px');
    const r = info.getBoundingClientRect();
    if (r.height) an.style.setProperty('--unten', Math.round(innerHeight - r.top + 6) + 'px');
    entzerrenSpaeter();
  }
  if (window.ResizeObserver) { const ro = new ResizeObserver(() => flaechenMessen()); ro.observe(info); ro.observe($('#anHinweise')); }

  function infoBauen() {
    const w = A.w, t = typ(w.typ), h = H[w.haus], istFrei = frei(w);
    const [art0, ...rest] = w.aussen.split(' '), art = art0 === 'Eckloggia' ? 'Loggia' : art0;   // „Garten ca. 190 m²“ → Garten | ca. 190 m²
    info.innerHTML = `<div class="ai-kopf"><b>${w.nr}</b>${chip(w.status)}</div>
      <p class="ai-meta">${h.name} · ${w.etage} · ${w.lage} · ${t.name}</p>
      <dl class="ai-fakten">
        <div><dt>Zimmer</dt><dd>${w.zimmer}</dd></div>
        <div><dt>Wohnfläche*</dt><dd>${qm(w.flaeche)}</dd></div>
        <div><dt>${art}</dt><dd>${rest.join(' ')}</dd></div>
        <div><dt>Kaufpreis</dt><dd>${istFrei ? euro(w.preis) : STATUS[w.status]}</dd></div>
      </dl>
      <div class="ai-scroll">
        <ul class="ai-raeume">${t.raeume.map(r => `<li><span>${r.name}</span><span class="qm">${qm(r.qm)}</span></li>`).join('')}</ul>
        <p class="ai-notiz">${t.gespiegelt ? `${t.hinweis}: gleiche Räume, Seiten getauscht. ` : ''}Gleicher Grundriss in allen drei Häusern.</p>
        <p class="ai-notiz">Raumbilder folgen. Visualisierung, Möblierung beispielhaft.</p>
      </div>
      <div class="ai-knoepfe">${w.status !== 'verkauft' ? `<button class="knopf knopf-bronze" data-tat="anfrage">${istFrei ? 'Diese Wohnung anfragen' : 'Auf die Warteliste'}</button>` : ''}
        <button class="knopf knopf-rand ai-zurueck" data-tat="zu">Zurück zur Liste</button></div>`;
  }
  function titelSetzen() {
    const w = A.w;
    $('#anTitel').textContent = innerWidth < 761 ? `${w.nr} · Grundriss in 3D` : `${w.nr} · ${w.zimmer} Zimmer · ${w.etage} · Grundriss in 3D`;
  }

  async function oeffne(nr, ausloeser) {
    const w = wohnung(nr); if (!w || !hatPlan(w) || A.busy || A.offen) return;
    A.busy = true; A.ausloeser = ausloeser || document.activeElement; A.w = w;
    if (S.gewaehlt !== w.nr) waehle(w.nr);
    await blende(seitenSchwarz, true, ruhig ? 100 : 220);
    planBauen(); infoBauen(); titelSetzen();
    await blende(anSchwarz, true, 0);
    an.hidden = false; A.offen = true; document.documentElement.classList.add('gesperrt'); flaechenMessen();
    await blende(seitenSchwarz, false, 0);
    await geladen(planBild);
    if (!ruhig) { planbox.classList.remove('rein'); void planbox.offsetWidth; planbox.classList.add('rein'); }
    await blende(anSchwarz, false, ruhig ? 150 : 360);
    $('#anZu').focus({ preventScroll: true });
    A.busy = false; entzerrenSpaeter();
    history.replaceState(null, '', `#wohnung-${w.nr}/grundriss`);
  }
  async function schliesse() {
    if (!A.offen || A.busy) return;
    A.busy = true;
    await blende(anSchwarz, true, ruhig ? 100 : 200);
    await blende(seitenSchwarz, true, 0);
    an.hidden = true; A.offen = false; document.documentElement.classList.remove('gesperrt');
    await blende(anSchwarz, false, 0);
    await blende(seitenSchwarz, false, ruhig ? 120 : 300);
    A.busy = false;
    if (A.ausloeser && document.contains(A.ausloeser)) A.ausloeser.focus({ preventScroll: true });
    if (A.w) history.replaceState(null, '', '#wohnung-' + A.w.nr);
  }
  $('#anZu').addEventListener('click', schliesse);
  $('#anZurueck').addEventListener('click', schliesse);
  planbox.addEventListener('animationend', () => { planbox.classList.remove('rein'); entzerrenSpaeter(); });
  info.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.tat === 'zu') return schliesse();
    if (b.dataset.tat === 'anfrage') { const nr = A.w.nr; schliesse().then(() => anfrage(nr)); }
  });
  addEventListener('keydown', e => {
    if (!A.offen) return;
    if (e.key === 'Escape') { e.preventDefault(); schliesse(); }
    if (e.key === 'Tab') {   // Fokus im Vollbild halten
      const f = $$('button, a[href]', an).filter(x => x.offsetParent !== null);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  });
  let rz; addEventListener('resize', () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(() => { if (A.offen) { planBauen(); titelSetzen(); flaechenMessen(); } }); });

  // =====================================================================
  // Penthouses (aus denselben Daten)
  // =====================================================================
  $('#phKarten').innerHTML = W.filter(w => basis(w.typ) === 'PH').map(w => {
    const h = H[w.haus];
    return `<button class="ph" data-wahl="${w.nr}" aria-label="${w.nr}, ${h.name}, ${STATUS[w.status]}${frei(w) ? ', ' + euro(w.preis) : ''}">
      <span class="ph-haus">${h.name}<span class="nur-gross"> · ${h.lage}</span></span>
      <span class="ph-zeile"><b>${w.nr}</b>${chip(w.status)}</span>
      <span class="ph-preis ${frei(w) ? '' : 'weg'}">${frei(w) ? euro(w.preis) : STATUS[w.status]}</span>
      <span class="ph-bezug">Bezug ${h.bezug}</span>
    </button>`;
  }).join('');
  $('#phKarten').addEventListener('click', e => { const b = e.target.closest('[data-wahl]'); if (b) zurWohnung(b.dataset.wahl); });

  // =====================================================================
  // Wohnungstypen (aus denselben Daten)
  // =====================================================================
  (() => {
    const gruppen = [['2', ['2']], ['3', ['3', '3*']], ['G', ['G', 'G*']], ['PH', ['PH']]];
    $('#typenReihe').innerHTML = gruppen.map(([k, ts]) => {
      const t = typ(k), alle = W.filter(w => ts.includes(w.typ)), fr = alle.filter(frei);
      const ab = fr.length ? 'ab ' + euro(Math.min(...fr.map(w => w.preis))) : 'derzeit nichts frei';
      const gesp = ts.length > 1 ? ` · ${ts[1]} ist gespiegelt` : '';
      // zeigt den Grundriss an einer freien Wohnung dieses Typs (sonst an der ersten)
      const zeige = (fr.find(w => w.typ === k) || fr[0] || alle[0]).nr;
      const kopfbild = t.grundriss ? `<button class="typ-bild" data-plan="${zeige}" aria-label="Grundriss in 3D von ${t.name} ansehen, gezeigt an ${zeige}"><img src="${t.grundriss.klein}" alt="" loading="lazy" decoding="async" width="720" height="450"><span>Grundriss in 3D</span></button>` : '';
      return `<article class="typ">${kopfbild}
        <div class="typ-oben"><div class="typ-kopf"><p class="typ-kicker">${ts.map(x => 'Typ ' + x).join(' und ')}</p><h3>${t.titel}</h3></div>
        <p class="typ-flaeche"><b>${zahl(t.flaeche, 1)}</b> m²<span>Wohnfläche* · ${t.zimmer} Zimmer</span></p></div>
        <p class="typ-meta">${t.lage}${gesp}</p>
        <p class="typ-preis">${ab}</p>
        <ul class="typ-raeume">${t.raeume.map(r => `<li><span>${r.plan && !r.aussen ? r.plan : r.name}</span><b>${qm(r.qm)}</b></li>`).join('')}</ul>
        <p class="typ-frei">${fr.length ? 'Frei: ' + fr.map(w => `<button data-wahl="${w.nr}">${w.nr}</button>`).join('') : 'Alle Wohnungen dieses Typs sind vergeben.'}</p>
      </article>`;
    }).join('');
    $('#typenReihe').addEventListener('click', e => {
      const p = e.target.closest('[data-plan]'); if (p) { waehle(p.dataset.plan); return oeffne(p.dataset.plan, p); }
      const b = e.target.closest('[data-wahl]'); if (b) zurWohnung(b.dataset.wahl);
    });
  })();

  // =====================================================================
  // Anfrage als Vorführung: Wohnung vorausgefüllt; nach „Anfrage senden“ erscheint, was beim Vertrieb ankäme.
  // Es wird nichts gesendet oder gespeichert: kein mailto, kein fetch, kein tel:-Link.
  // =====================================================================
  const form = $('#formular'), auswahl = $('#formWohnung'), bezug = $('#formBezug'), fehler = $('#formFehler'), eingang = $('#eingang');
  auswahl.insertAdjacentHTML('beforeend', Object.entries(H).map(([k, h]) => `<optgroup label="${h.name}">${W.filter(w => w.haus === k).map(w =>
    `<option value="${w.nr}"${w.status === 'verkauft' ? ' disabled' : ''}>${w.nr} · ${w.zimmer} Zi. · ${etageKurz(w)}${frei(w) ? '' : ' (' + STATUS[w.status] + ')'}</option>`).join('')}</optgroup>`).join(''));
  const wohnungZeile = w => `${w.nr} · ${H[w.haus].name} · ${w.zimmer} Zimmer · ${w.etage} · ${frei(w) ? euro(w.preis) : STATUS[w.status]}`;
  function bezugSetzen() { const w = wohnung(auswahl.value); bezug.textContent = w ? 'Ihre Anfrage zu ' + wohnungZeile(w) : 'Ihre Anfrage'; }
  auswahl.addEventListener('change', bezugSetzen);

  function wunschSetzen(v) { const r = form.querySelector(`input[name="wunsch"][value="${v}"]`); if (r) r.checked = true; }
  function formularZeigen() { eingang.hidden = true; eingang.innerHTML = ''; form.hidden = false; $('#kontakt').classList.remove('mit-eingang'); }
  function anfrage(nr, wunsch) {
    const w = wohnung(nr);
    formularZeigen();
    if (w && w.status !== 'verkauft') auswahl.value = w.nr;
    if (wunsch) wunschSetzen(wunsch);
    bezugSetzen();
    $('#kontakt').scrollIntoView({ behavior: ruhig ? 'auto' : 'smooth', block: 'start' });
    form.classList.remove('blink'); void form.offsetWidth; form.classList.add('blink');
    setTimeout(() => form.elements.name.focus({ preventScroll: true }), ruhig ? 0 : 600);
  }
  $$('[data-wunsch]').forEach(b => b.addEventListener('click', () => anfrage(S.gewaehlt, b.dataset.wunsch)));

  function pruefen() {
    const name = form.elements.name, tel = form.elements.tel, mail = form.elements.mail, probleme = [];
    name.setAttribute('aria-invalid', !name.value.trim()); if (!name.value.trim()) probleme.push('Name');
    const ziffern = tel.value.replace(/\D/g, '').length;
    tel.setAttribute('aria-invalid', ziffern < 6); if (ziffern < 6) probleme.push('Telefon');
    const mailFalsch = mail.value.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail.value.trim());
    mail.setAttribute('aria-invalid', !!mailFalsch); if (mailFalsch) probleme.push('E-Mail (oder leer lassen)');
    fehler.textContent = probleme.length ? 'Bitte prüfen: ' + probleme.join(', ') + '.' : '';
    return !probleme.length;
  }

  // Zeigt nur an, was beim Vertrieb ankäme. Eingaben werden maskiert und nur auf dieser Seite angezeigt.
  function eingangZeigen(d) {
    const w = wohnung(d.wohnung || '');
    const zeit = new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
    eingang.innerHTML = `
      <p class="eingang-titel">So käme die Anfrage beim Vertrieb an</p>
      <article class="eingang">
        <p class="eingang-kopf"><span class="eingang-punkt" aria-hidden="true"></span><b>Neue Anfrage</b><small>heute, ${zeit} Uhr</small></p>
        <p class="eingang-wohnung">${w ? esc(wohnungZeile(w)) : 'Wohnung noch offen'}</p>
        <dl>
          <div><dt>Name</dt><dd>${esc(d.name)}</dd></div>
          <div><dt>Telefon</dt><dd>${esc(d.tel)}</dd></div>
          ${d.mail ? `<div><dt>E-Mail</dt><dd>${esc(d.mail)}</dd></div>` : ''}
          <div><dt>Wunsch</dt><dd>${esc(d.wunsch || 'Beratung')}${w && w.status === 'reserviert' ? ' · Warteliste' : ''}</dd></div>
        </dl>
        <p class="eingang-quelle">über die Projektseite PARKWEIDE</p>
      </article>
      <p class="eingang-satz">So landet jede Anfrage bei Ihrem Vertrieb – mit Haus und Wohnung.</p>
      <p class="eingang-klein">Musterprojekt: Es wurde nichts gesendet oder gespeichert.</p>
      <div class="eingang-knoepfe"><button type="button" class="knopf knopf-rand" data-tat="aendern">Anfrage ändern</button>
        <p class="eingang-nb">Eigene Projektseite so? <a href="${P.neubaublick}" target="_top">neubaublick.de</a></p></div>`;
    form.hidden = true; eingang.hidden = false; $('#kontakt').classList.add('mit-eingang');
  }
  eingang.addEventListener('click', e => { if (e.target.closest('[data-tat="aendern"]')) { formularZeigen(); form.elements.name.focus(); } });

  form.addEventListener('submit', e => {
    e.preventDefault();
    if (!pruefen()) return;
    const d = Object.fromEntries(new FormData(form));
    eingangZeigen({ name: d.name.trim(), tel: d.tel.trim(), mail: (d.mail || '').trim(), wohnung: d.wohnung, wunsch: d.wunsch });
  });

  // =====================================================================
  // Start
  // =====================================================================
  filterAnwenden();
  karteUebersicht();
  bezugSetzen();
  schmal.addEventListener('change', () => { filterAnwenden(); if (!schmal.matches) setzeAnsicht(S.gewaehlt ? 'karte' : 'liste'); });

  // Direktlinks: #wohnung-B.07, #wohnung-B.07/grundriss, #haus-B – beim Laden UND wenn sich die Adresse ändert
  // (Zurück-Taste, angeklickter Direktlink bei offener Ansicht; 02.01.2027). replaceState löst kein hashchange aus.
  async function nachHash(erst) {
    if (A.busy) { setTimeout(() => nachHash(erst), 120); return; }
    const zielHash = location.hash;
    const zu = async () => { await schliesse(); history.replaceState(null, '', zielHash || location.pathname + location.search); };   // Schließen schreibt sonst die alte Adresse zurück
    const m = location.hash.match(/^#wohnung-([A-C]\.?\d{2})(\/grundriss)?$/i), mh = location.hash.match(/^#haus-([A-C])$/i);
    const w = m ? wohnung(m[1]) : null;
    if (w && m[2]) {
      if (A.offen && A.w && A.w.nr === w.nr) return;
      if (A.offen) await zu();
      waehle(w.nr); setTimeout(() => oeffne(w.nr), erst ? 300 : 0);
    } else if (w) {
      if (A.offen) await zu();
      waehle(w.nr); setTimeout(() => finder.scrollIntoView(), 50);
    } else if (mh) {
      if (A.offen) await zu();
      setzeHaus(mh[1].toUpperCase()); setTimeout(() => finder.scrollIntoView(), 50);
    } else if (!erst && A.offen) await zu();
  }
  nachHash(true);
  addEventListener('hashchange', () => nachHash(false));

  window.PW = {
    daten: D, zustand: S,
    waehle: nr => waehle(nr), abwaehlen, haus: setzeHaus, filter: filterSetzen, ansicht: setzeAnsicht,
    oeffne: nr => oeffne(nr), schliesse, vollbild: A,
    anfrage, pruefen, eingangZeigen, formularZeigen,
  };
})();
