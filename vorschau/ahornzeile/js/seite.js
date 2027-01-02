// AHORNZEILE: Seite, Liste mit Filter, Reihenplan, Karte mit Ebenen, Haustypen und Anfrage.
// Alles liest aus window.AHORNZEILE (js/daten.js?v=785c0ead). Grundriss in 3D je Ebene EG/OG/SG (Vollbild, Verhalten wie PARKWEIDE); Raumbilder folgen.
// Testzugang: window.AZ (waehle, abwaehlen, filter, ebene, ansicht, oeffne, zuEbene, schliesse, anfrage, pruefen, eingangZeigen, formularZeigen).
// Anfrage ist eine Vorführung: Es wird nichts gesendet oder gespeichert (kein mailto, kein fetch, kein tel:).
(() => {
  'use strict';
  const D = window.AHORNZEILE, P = D.projekt, W = D.haeuser, STATUS = D.status, EBENEN = D.ebenen;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const schmal = matchMedia('(max-width: 760px), (orientation: portrait) and (max-width: 1100px)');

  // ---------- Zahlen und Texte (de-DE)
  const zahl = (n, st = 0) => n.toLocaleString('de-DE', { minimumFractionDigits: st, maximumFractionDigits: st });
  const euro = n => zahl(n) + '\u00a0€';
  const qm = n => zahl(n, 1) + '\u00a0m²';
  const proQm = h => Math.round(h.preis / h.flaeche);
  const typ = t => { const x = D.typen[t]; return x.gleichWie ? { ...D.typen[x.gleichWie], ...x } : x; };
  const basis = t => D.typen[t].gleichWie || t;
  const frei = h => h.status === 'frei';
  const freie = () => W.filter(frei);
  const haus = nr => { const n = String(nr ?? '').replace(/\D/g, ''); return W.find(h => h.nr === nr || String(h.n) === n); };
  const chip = s => `<span class="chip ${s}"><i></i>${STATUS[s]}</span>`;
  const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ebenenSumme = (t, e) => t.raeume.filter(r => r.ebene === e).reduce((a, r) => a + r.qm, 0);
  // Außenflächen aus den Räumen: „Terrasse (¼ von 16 m²)“ → 16
  const voll = (t, id) => { const r = t.raeume.find(x => x.id === id); return r ? Math.round(r.qm * 4) : null; };
  const aussenText = t => `Terrasse ${voll(t, 'terrasse')}\u00a0m², Dachterrasse ${voll(t, 'dachterrasse')}\u00a0m²`;
  const masse = t => t.masse.replace(/ /g, '\u00a0');

  // ---------- Eckdaten im Hero aus den Daten
  (() => {
    const z = W.map(h => h.zimmer), f = W.map(h => h.flaeche);
    const setze = (k, t) => { const el = $(`[data-az="${k}"]`); if (el) el.textContent = t; };
    setze('anzahl', W.length);
    setze('zimmer', Math.min(...z) === Math.max(...z) ? String(z[0]) : `${Math.min(...z)}–${Math.max(...z)}`);
    setze('flaechen', `${Math.round(Math.min(...f))}–${Math.round(Math.max(...f))} m²`);
    const ab = $('[data-az="abpreis"]'); if (ab) ab.innerHTML = '<small>ab</small>' + euro(Math.min(...freie().map(h => h.preis)));
    setze('bezug', P.bezug);
  })();

  // ---------- Kopf: Menü am Handy
  const menue = $('#kopfMenue'), nav = $('#kopfNav');
  menue.addEventListener('click', () => { const auf = nav.classList.toggle('auf'); menue.setAttribute('aria-expanded', auf); });
  nav.addEventListener('click', e => { if (e.target.closest('a')) { nav.classList.remove('auf'); menue.setAttribute('aria-expanded', 'false'); } });

  // =====================================================================
  // Haus finden: Liste mit Filter, Reihenplan, Karte mit Ebenen
  // =====================================================================
  const finder = $('#haeuser'), zeilen = $('#zeilen'), karte = $('#karte');
  const S = { gewaehlt: null, filter: { reihe: '', typ: '', status: '' }, ebene: 'EG', ansicht: 'liste' };

  // ---------- Liste (gruppiert nach Reihe)
  const zeileHtml = h => { const t = typ(h.typ); return `<button class="zeile" data-nr="${h.nr}" aria-label="${h.nr}, Reihe ${h.reihe}, ${t.titel}, ${qm(h.flaeche)}, Grundstück ca. ${h.grundstueck} m², ${STATUS[h.status]}${frei(h) ? ', ' + euro(h.preis) : ''}">
      <span class="z-nr"><small>Haus</small>${h.n}</span>
      <span class="z-info">${t.titel} · ${qm(h.flaeche)}</span>
      <span class="z-preis">${frei(h) ? euro(h.preis) + `<small>${euro(proQm(h))}/m²</small>` : ''}</span>
      <span class="z-aussen">Grundstück ca. ${h.grundstueck} m²<span class="nur-gross"> · Garten ${h.garten}</span></span>
      <span class="z-status">${chip(h.status)}</span>
    </button>`; };
  zeilen.innerHTML = Object.entries(D.reihen).map(([k, r]) => {
    const hs = W.filter(h => h.reihe === k);
    return `<div class="gruppe" data-reihe="${k}"><p class="gruppe-kopf"><b>${r.name}</b> Häuser ${hs[0].n}–${hs[hs.length - 1].n}</p>${hs.map(zeileHtml).join('')}</div>`;
  }).join('') + `<div class="liste-leer" id="listeLeer" hidden><p>Kein Haus passt zu diesem Filter.</p><button class="knopf knopf-rand" data-tat="zuruecksetzen">Filter zurücksetzen</button></div>`;
  zeilen.addEventListener('click', e => {
    const z = e.target.closest('.zeile'); if (z) return waehle(z.dataset.nr);
    if (e.target.closest('[data-tat="zuruecksetzen"]')) filterSetzen({ reihe: '', typ: '', status: '' });
  });

  function passt(h) {
    const f = S.filter;
    return (!f.reihe || h.reihe === f.reihe) && (!f.typ || basis(h.typ) === f.typ) && (!f.status || h.status === f.status);
  }
  function filterAnwenden() {
    let n = 0;
    W.forEach(h => { const ok = passt(h); if (ok) n++; const z = zeilen.querySelector(`[data-nr="${h.nr}"]`); if (z) z.hidden = !ok; });
    $$('.gruppe', zeilen).forEach(g => { g.hidden = !g.querySelector('.zeile:not([hidden])'); });
    $('#listeLeer').hidden = n > 0;
    $$('.rp-haus', karte).forEach(b => b.classList.toggle('aus', !passt(haus(b.dataset.wahl))));
    $('#listeFuss').textContent = schmal.matches
      ? `${n} von ${W.length} Häusern · provisionsfrei, zzgl. Erwerbsnebenkosten`
      : `${n} von ${W.length} Häusern. Preise provisionsfrei, Erwerbsnebenkosten kommen hinzu. Carport ${euro(P.carport)}. * nach WoFlV, Terrasse und Dachterrasse zu ¼, Treppe zählt nicht mit.`;
  }
  function filterSetzen(f) {
    Object.assign(S.filter, f);
    $$('.filter-gruppe').forEach(g => $$('button', g).forEach(b => b.setAttribute('aria-pressed', b.dataset.wert === String(S.filter[g.dataset.filter] ?? ''))));
    filterAnwenden();
    if (schmal.matches) setzeAnsicht('liste');
  }
  $$('.filter-gruppe').forEach(g => g.addEventListener('click', e => {
    const b = e.target.closest('button'); if (b) filterSetzen({ [g.dataset.filter]: b.dataset.wert });
  }));

  function markieren() {
    $$('.zeile', zeilen).forEach(z => z.classList.toggle('an', z.dataset.nr === S.gewaehlt));
  }
  function setzeAnsicht(a) { S.ansicht = a; finder.dataset.ansicht = a; if (a === 'karte') karte.scrollTop = 0; }

  function waehle(nr) {
    const h = haus(nr); if (!h) return;
    S.gewaehlt = h.nr; markieren(); karteZeigen(h);
    if (schmal.matches) {
      setzeAnsicht('karte');
      const r = finder.getBoundingClientRect();
      if (r.top < -4 || r.top > 80) finder.scrollIntoView({ behavior: ruhig ? 'auto' : 'smooth' });
    }
    history.replaceState(null, '', '#haus-' + h.n);
  }
  function abwaehlen() {
    S.gewaehlt = null; markieren(); karteUebersicht(); setzeAnsicht('liste');
    history.replaceState(null, '', location.pathname + location.search);
  }

  // ---------- Karte
  const legende = `<ul class="legende"><li class="frei"><i></i>frei</li><li class="reserviert"><i></i>reserviert</li><li class="verkauft"><i></i>verkauft</li></ul>`;
  // Reihenplan: beide Reihen als Kacheln, Breite wie die Häuser (Endhaus 6,6 m, Mittelhaus 6,0 m)
  function reihenplan() {
    return `<div class="reihenplan">${Object.entries(D.reihen).map(([k, r], i) => `
      ${i ? '<p class="rp-weg">Wohnweg</p>' : '<p class="rp-weg rp-str">Musterweg</p>'}
      <p class="rp-name">${r.name}</p>
      <div class="rp-reihe">${W.filter(h => h.reihe === k).map(h => { const t = typ(h.typ);
        return `<button class="rp-haus ${h.status}${S.gewaehlt === h.nr ? ' an' : ''}" data-wahl="${h.nr}" style="flex-grow:${basis(h.typ) === 'E' ? 6.6 : 6}" aria-label="${h.nr}, ${t.titel}, ${STATUS[h.status]}${frei(h) ? ', ' + euro(h.preis) : ''}">
          <b>${h.n}</b><span>${basis(h.typ) === 'E' ? 'Endhaus' : 'Mittelhaus'}</span><em>${frei(h) ? euro(h.preis) : STATUS[h.status]}</em></button>`; }).join('')}</div>
      <div class="rp-gaerten" aria-hidden="true"><em>Gärten</em>${W.filter(h => h.reihe === k).map((h, j) => `<span class="${j % 2 ? 'links' : 'rechts'}" style="flex-grow:${basis(h.typ) === 'E' ? 6.6 : 6}"><i class="rp-gh"></i></span>`).join('')}</div>`).join('')}</div>`;
  }
  function karteUebersicht() {
    karte.className = 'karte leer';
    karte.innerHTML = `<p class="k-kicker">Übersicht</p>
      <h3 class="k-titel">Zwei Reihen, ${W.length} Häuser.</h3>
      ${reihenplan()}
      <p class="k-hinweis">Tippen Sie auf ein Haus im Plan oder in der Liste.</p>
      <p class="k-folgt">Straßenansicht mit allen Häusern zum Antippen folgt.</p>
      ${legende.replace('</ul>', '<li class="gh"><i></i>Gartenhaus</li></ul>')}`;
    filterAnwenden();
  }

  function ebeneTabelle(t, e) {
    return `<table class="raeume"><tbody>${t.raeume.filter(r => r.ebene === e).map(r => `<tr class="${r.aussen ? 'aussen' : ''}"><th scope="row">${r.name}</th><td class="r-qm">${qm(r.qm)}</td><td class="r-fenster">${r.fenster}</td></tr>`).join('')}
      <tr class="summe"><th scope="row">${EBENEN[e]}</th><td class="r-qm">${qm(ebenenSumme(t, e))}</td><td class="r-fenster"></td></tr></tbody></table>`;
  }
  function ebenenKnoepfe(t, akt) {
    return `<div class="ebenen" role="group" aria-label="Ebene">${Object.keys(EBENEN).map(e => `<button data-ebene="${e}" aria-pressed="${e === akt}"><b>${e}</b><span>${qm(ebenenSumme(t, e))}</span></button>`).join('')}</div>`;
  }

  function karteZeigen(h) {
    const t = typ(h.typ), istFrei = frei(h);
    let notiz = '';
    if (h.status === 'verkauft') {
      const gleich = freie().filter(x => basis(x.typ) === basis(h.typ));
      notiz = gleich.length ? `Verkauft. ${basis(h.typ) === 'E' ? 'Endhäuser' : 'Mittelhäuser'} gibt es noch frei: ${gleich.map(x => `<button data-wahl="${x.nr}">${x.nr}</button>`).join(' ')}` : 'Dieses Haus ist verkauft.';
    } else if (h.status === 'reserviert') notiz = 'Reserviert. Springt die Reservierung ab, melden wir uns bei Ihnen.';
    const knopf = (hatPlan(h) ? `<button class="knopf knopf-rand" data-tat="plan"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 7.5 10 4l7 3.5-7 3.5z M3 7.5v5L10 16l7-3.5v-5 M10 11v5"/></svg>Grundriss in 3D</button>` : '')
      + (h.status !== 'verkauft' ? `<button class="knopf knopf-ziegel" data-tat="anfrage">${istFrei ? 'Dieses Haus anfragen' : 'Auf die Warteliste'}</button>` : '');
    karte.className = 'karte';
    karte.innerHTML = `<button class="k-zurueck" data-tat="liste"><span aria-hidden="true">←</span> Alle Häuser</button>
      <div class="k-kopf"><b class="k-nr">${h.nr}</b>${chip(h.status)}</div>
      <p class="k-meta">Reihe ${h.reihe} · ${t.titel} · ${t.name}${t.gespiegelt ? ' (gespiegelt)' : ''} · ${masse(t)}</p>
      <dl class="k-fakten">
        <div><dt>Zimmer</dt><dd>${h.zimmer}</dd></div>
        <div><dt>Wohnfläche*</dt><dd>${qm(h.flaeche)}</dd></div>
        <div><dt>Grundstück</dt><dd>ca. ${h.grundstueck} m²</dd></div>
        <div><dt>Kaufpreis</dt><dd class="${istFrei ? 'gross' : 'weg'}">${istFrei ? euro(h.preis) : STATUS[h.status]}</dd></div>
        <div><dt>pro m²</dt><dd class="${istFrei ? '' : 'weg'}">${istFrei ? euro(proQm(h)) : '–'}</dd></div>
        <div><dt>Garten</dt><dd>${h.garten}</dd></div>
        <div class="f-aussen"><dt>Außenfläche</dt><dd>${aussenText(t)}</dd></div>
      </dl>
      ${knopf ? `<div class="k-knoepfe">${knopf}</div>` : ''}
      ${notiz ? `<p class="k-notiz">${notiz}</p>` : ''}
      <div class="k-raeume">
        <p class="k-raeume-titel">Räume je Ebene <span>${t.name}${t.gespiegelt ? ' · ' + t.hinweis : ''}</span></p>
        ${ebenenKnoepfe(t, S.ebene)}
        <div class="ebene-tabelle">${ebeneTabelle(t, S.ebene)}</div>
      </div>
      <button class="k-zu" data-tat="zu" aria-label="Auswahl schließen">×</button>`;
  }
  function setzeEbene(e) {
    if (!EBENEN[e]) return;
    S.ebene = e;
    const h = haus(S.gewaehlt); if (!h) return;
    const t = typ(h.typ), tab = $('.ebene-tabelle', karte);
    if (tab) tab.innerHTML = ebeneTabelle(t, e);
    $$('.ebenen button', karte).forEach(b => b.setAttribute('aria-pressed', b.dataset.ebene === e));
  }
  karte.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.wahl) return waehle(b.dataset.wahl);
    if (b.dataset.ebene) return setzeEbene(b.dataset.ebene);
    if (b.dataset.tat === 'zu') return abwaehlen();
    if (b.dataset.tat === 'liste') { setzeAnsicht('liste'); return; }
    if (b.dataset.tat === 'plan') return oeffne(S.gewaehlt, S.ebene, b);
    if (b.dataset.tat === 'anfrage') return anfrage(S.gewaehlt);
  });

  function zumHaus(nr) {
    finder.scrollIntoView({ behavior: ruhig ? 'auto' : 'smooth' });
    setTimeout(() => waehle(nr), ruhig ? 0 : 450);
  }


  // =====================================================================
  // Grundriss in 3D (Vollbild) je Ebene EG | OG | SG. Verhalten wie PARKWEIDE/FELDKANTE: Bild quer oder hoch je nach Format,
  // Schilder mit m² aus daten.js, Schilder werden entzerrt (keine Überlappung, nichts aus der Grundriss-Fläche),
  // Übergänge über kurzes Schwarz. Gespiegelte Mittelhäuser (M*): Bild per scaleX(-1), Punkte x → 1 − x, Schilder lesbar.
  // Alle Punkte und Bilder stehen in daten.js (typen[x].grundriss.ebenen), nichts davon ist hier fest eingetragen.
  // Raumbilder folgen später (Haus 8); dafür gibt es bewusst noch keinen Knopf.
  // =====================================================================
  const an = $('#ansicht'), anSchwarz = $('#anSchwarz'), seitenSchwarz = $('#schwarz'), anPlan = $('#anPlan');
  const planbox = $('#anPlanbox'), planBild = $('#anPlanBild'), punkte = $('#anPunkte'), info = $('#anInfo'), anEbenen = $('#anEbenen');
  const warte = ms => new Promise(r => setTimeout(r, ms));
  const hochkant = () => innerHeight > innerWidth * 1.05;
  const A = { offen: false, h: null, ebene: 'EG', busy: false, ausloeser: null, fmt: 'quer' };
  function hatPlan(h) { const g = typ(h.typ).grundriss; return !!(g && g.ebenen); }
  const planDaten = (h, e, fmt) => typ(h.typ).grundriss.ebenen[e][fmt];
  const planAusschnitt = g => g.ausschnitt || [0, 0, 1, 1];
  const planFormat = () => (hochkant() || innerWidth < 761 ? 'hoch' : 'quer');
  const planHash = () => `#haus-${A.h.n}/grundriss/${A.ebene.toLowerCase()}`;
  function punktXY(h, fmt, id) {
    const t = typ(h.typ), g = planDaten(h, A.ebene, fmt), p0 = g.punkte[id]; if (!p0) return null;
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
    const h = A.h, t = typ(h.typ); A.fmt = planFormat();
    const g = planDaten(h, A.ebene, A.fmt), [x0, y0, x1, y1] = planAusschnitt(g);
    const ar = ((x1 - x0) * g.b) / ((y1 - y0) * g.h);
    planbox.classList.toggle('hoch', A.fmt === 'hoch');
    planbox.style.setProperty('--ar', ar.toFixed(4));
    $('#anPlanRahmen').classList.toggle('gespiegelt', !!t.gespiegelt);
    planBild.style.setProperty('--iw', (100 / (x1 - x0)).toFixed(3) + '%');
    planBild.style.setProperty('--ih', (100 / (y1 - y0)).toFixed(3) + '%');
    planBild.style.setProperty('--ix', (-100 * x0 / (x1 - x0)).toFixed(3) + '%');
    planBild.style.setProperty('--iy', (-100 * y0 / (y1 - y0)).toFixed(3) + '%');
    if (planBild.getAttribute('src') !== g.bild) planBild.src = g.bild;
    planBild.alt = `Grundriss in 3D, ${EBENEN[A.ebene]} von ${h.nr} (${t.titel}), schräg von oben${t.gespiegelt ? ', gespiegelt' : ''}`;
    $('#anHinweise').innerHTML = t.gespiegelt ? `<span>${t.name} · gespiegelt</span>` : '';
    $$('button', anEbenen).forEach(b => b.setAttribute('aria-pressed', b.dataset.ebene === A.ebene));
    // Beschriftung (lage): 'm' mittig auf der Raummitte (Standard), 'u'/'o'/'l'/'r' daneben, [dx, dy] abgesetzt mit Linie
    const tausch = { l: 'r', r: 'l' }, linien = [];
    punkte.innerHTML = t.raeume.filter(r => r.ebene === A.ebene && r.id && g.punkte[r.id]).map(r => {
      const [x, y] = punktXY(h, A.fmt, r.id);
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
      if (id) {
        const l = svgL.querySelector(`line[data-linie="${id}"]`);
        if (l) { l.setAttribute('x2', (+l.dataset.x2 + o.dx / bw * 100).toFixed(2)); l.setAttribute('y2', (+l.dataset.y2 + o.dy / bh * 100).toFixed(2)); }
        return;
      }
      if (Math.hypot(o.dx, o.dy) < 6) return;
      p.classList.add('schieb');
      const px = parseFloat(p.style.left) / 100 * bw, py = parseFloat(p.style.top) / 100 * bh;
      const nx = Math.min(Math.max(px, o.x + o.dx), o.x + o.dx + o.w), ny = Math.min(Math.max(py, o.y + o.dy), o.y + o.dy + o.h);
      neu.push(`<line class="auto" x1="${(px / bw * 100).toFixed(2)}" y1="${(py / bh * 100).toFixed(2)}" x2="${(nx / bw * 100).toFixed(2)}" y2="${(ny / bh * 100).toFixed(2)}"/>`);
    });
    if (neu.length) svgL.insertAdjacentHTML('beforeend', neu.join(''));
  }
  if (window.ResizeObserver) new ResizeObserver(entzerrenSpaeter).observe(punkte);
  if (document.fonts) document.fonts.ready.then(entzerrenSpaeter);

  // Platz für den Hinweis oben und (am Handy) für das Infofeld unten freihalten
  function flaechenMessen() {
    if (!A.offen) return;
    const hw = $('#anHinweise'), hh = hw.childElementCount ? hw.getBoundingClientRect().height + 8 : 0;
    an.style.setProperty('--oben', Math.round(hh) + 'px');
    const r = info.getBoundingClientRect();
    if (r.height) an.style.setProperty('--unten', Math.round(innerHeight - r.top + 6) + 'px');
    entzerrenSpaeter();
  }
  if (window.ResizeObserver) { const ro = new ResizeObserver(() => flaechenMessen()); ro.observe(info); ro.observe($('#anHinweise')); }

  function infoBauen() {
    const h = A.h, t = typ(h.typ), istFrei = frei(h), e = A.ebene;
    info.innerHTML = `<div class="ai-kopf"><b>${h.nr}</b>${chip(h.status)}<span class="ai-preis">${istFrei ? euro(h.preis) : ''}</span></div>
      <p class="ai-meta">Reihe ${h.reihe} · ${t.titel} · ${t.name}${t.gespiegelt ? ' (gespiegelt)' : ''} · ${masse(t)}</p>
      <dl class="ai-fakten">
        <div><dt>Wohnfläche*</dt><dd>${qm(h.flaeche)}</dd></div>
        <div><dt>Grundstück</dt><dd>ca. ${h.grundstueck} m²</dd></div>
        <div class="ai-f-preis"><dt>Kaufpreis</dt><dd>${istFrei ? euro(h.preis) : STATUS[h.status]}</dd></div>
        <div class="ai-f-ebene"><dt>${EBENEN[e]}</dt><dd>${qm(ebenenSumme(t, e))}</dd></div>
      </dl>
      <div class="ai-scroll">
        <p class="ai-ebene">${EBENEN[e]}</p>
        <table class="raeume"><tbody>${t.raeume.filter(r => r.ebene === e).map(r => `<tr class="${r.aussen ? 'aussen' : ''}"><th scope="row">${r.name}</th><td class="r-qm">${qm(r.qm)}</td></tr>`).join('')}
          <tr class="summe"><th scope="row">Summe ${e}</th><td class="r-qm">${qm(ebenenSumme(t, e))}</td></tr></tbody></table>
        ${e === 'EG' ? '<p class="ai-notiz">Die offene Treppe zählt nach WoFlV nicht zur Wohnfläche.</p>' : ''}
        <p class="ai-notiz">${t.gespiegelt ? `${t.hinweis}: gleiche Räume, Seiten getauscht. ` : ''}Raumbilder folgen. Visualisierung, Möblierung beispielhaft.</p>
      </div>
      <div class="ai-knoepfe">${h.status !== 'verkauft' ? `<button class="knopf knopf-ziegel" data-tat="anfrage">${istFrei ? 'Dieses Haus anfragen' : 'Auf die Warteliste'}</button>` : ''}
        <button class="knopf knopf-rand ai-zurueck" data-tat="zu">Zurück zur Liste</button></div>`;
  }
  function titelSetzen() { $('#anTitel').textContent = `${A.h.nr} · Grundriss in 3D`; }

  async function oeffne(nr, ebene, ausloeser) {
    const h = haus(nr); if (!h || !hatPlan(h) || A.busy || A.offen) return;
    A.busy = true; A.ausloeser = ausloeser || document.activeElement; A.h = h;
    A.ebene = EBENEN[ebene] ? ebene : S.ebene; S.ebene = A.ebene;
    if (S.gewaehlt !== h.nr) waehle(h.nr); else setzeEbene(A.ebene);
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
    history.replaceState(null, '', planHash());
  }
  // Ebene wechseln: gleiche Kamera, kurz über Schwarz
  async function zuEbene(e) {
    if (!A.offen || A.busy || !EBENEN[e] || e === A.ebene) return;
    A.busy = true;
    await blende(anSchwarz, true, ruhig ? 80 : 160);
    A.ebene = e; S.ebene = e; setzeEbene(e);
    planBauen(); infoBauen();
    await geladen(planBild);
    await blende(anSchwarz, false, ruhig ? 100 : 260);
    A.busy = false; entzerrenSpaeter();
    history.replaceState(null, '', planHash());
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
    if (A.h) history.replaceState(null, '', '#haus-' + A.h.n);
  }
  anEbenen.innerHTML = Object.keys(EBENEN).map(e => `<button type="button" data-ebene="${e}" aria-pressed="false" aria-label="${EBENEN[e]}"><b>${e}</b><span>${EBENEN[e]}</span></button>`).join('');
  anEbenen.addEventListener('click', e => { const b = e.target.closest('[data-ebene]'); if (b) zuEbene(b.dataset.ebene); });
  $('#anZu').addEventListener('click', schliesse);
  $('#anZurueck').addEventListener('click', schliesse);
  planbox.addEventListener('animationend', () => { planbox.classList.remove('rein'); entzerrenSpaeter(); });
  info.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.tat === 'zu') return schliesse();
    if (b.dataset.tat === 'anfrage') { const nr = A.h.nr; schliesse().then(() => anfrage(nr)); }
  });
  addEventListener('keydown', e => {
    if (!A.offen) return;
    if (e.key === 'Escape') { e.preventDefault(); schliesse(); }
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {   // Pfeiltasten: Ebene hoch/runter
      const ids = Object.keys(EBENEN), i = ids.indexOf(A.ebene), j = i + (e.key === 'ArrowUp' ? 1 : -1);
      if (ids[j]) { e.preventDefault(); zuEbene(ids[j]); }
    }
    if (e.key === 'Tab') {   // Fokus im Vollbild halten
      const f = $$('button, a[href]', an).filter(x => x.offsetParent !== null);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  });
  let rz; addEventListener('resize', () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(() => { if (A.offen) { planBauen(); flaechenMessen(); } }); });

  // =====================================================================
  // Zwei Haustypen (aus denselben Daten), Räume aller drei Ebenen
  // =====================================================================
  (() => {
    const gruppen = [['M', ['M', 'M*']], ['E', ['E']]];
    $('#typenReihe').innerHTML = gruppen.map(([k, ts]) => {
      const t = typ(k), alle = W.filter(h => ts.includes(h.typ)), fr = alle.filter(frei);
      const ab = fr.length ? 'ab ' + euro(Math.min(...fr.map(h => h.preis))) : 'derzeit nichts frei';
      const gesp = alle.filter(h => typ(h.typ).gespiegelt).map(h => h.n);
      // zeigt den Grundriss an einem freien Haus dieses Typs (sonst am ersten), nicht gespiegelt wenn möglich
      const zeige = (fr.find(h => h.typ === k) || fr[0] || alle[0]).nr;
      const bild = e => (t.grundriss && t.grundriss.ebenen ? `<button class="typ-bild" data-plan="${zeige}" data-planebene="${e}" aria-label="Grundriss in 3D, ${EBENEN[e]}, gezeigt an ${zeige}"><img src="${t.grundriss.ebenen[e].klein}" alt="" loading="lazy" decoding="async" width="720" height="450"><span>${e} in 3D</span></button>` : '');
      return `<article class="typ" data-ebene="EG">
        <div class="typ-oben"><div class="typ-kopf"><p class="typ-kicker">${ts.map(x => 'Typ ' + x).join(' und ')}</p><h3>${t.titel}</h3></div>
          <p class="typ-flaeche"><b>${zahl(t.flaeche, 1)}</b> m²<span>${t.zimmer} Zimmer · ${masse(t)}</span></p></div>
        <p class="typ-meta">Häuser ${alle.map(h => h.n).join(', ')}${gesp.length ? ` (${gesp.join(' und ')} gespiegelt)` : ''}<span class="nur-gross"> · ${t.lage}</span></p>
        <p class="typ-preis">${ab}</p>
        <div class="typ-tabs" role="group" aria-label="Ebene">${Object.keys(EBENEN).map(e => `<button data-ebene="${e}" aria-pressed="${e === 'EG'}">${e}</button>`).join('')}</div>
        <div class="typ-ebenen">${Object.keys(EBENEN).map(e => `<div class="typ-ebene" data-ebene="${e}">${bild(e)}
          <p class="typ-ebene-name">${EBENEN[e]}<span>${qm(ebenenSumme(t, e))}</span></p>
          <ul class="typ-raeume">${t.raeume.filter(r => r.ebene === e).map(r => `<li class="${r.aussen ? 'aussen' : ''}"><span>${r.name}</span><b>${qm(r.qm)}</b></li>`).join('')}</ul></div>`).join('')}</div>
        <p class="typ-frei">${fr.length ? 'Frei: ' + fr.map(h => `<button data-wahl="${h.nr}">${h.nr}</button>`).join('') : 'Alle Häuser dieses Typs sind vergeben.'}</p>
      </article>`;
    }).join('');
    $('#typenReihe').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.plan) { waehle(b.dataset.plan); return oeffne(b.dataset.plan, b.dataset.planebene, b); }
      if (b.dataset.wahl) return zumHaus(b.dataset.wahl);
      if (b.dataset.ebene) { const a = b.closest('.typ'); a.dataset.ebene = b.dataset.ebene; $$('.typ-tabs button', a).forEach(x => x.setAttribute('aria-pressed', x === b)); }
    });
  })();

  // =====================================================================
  // Anfrage als Vorführung: Haus vorausgefüllt; nach „Anfrage senden“ erscheint, was beim Vertrieb ankäme.
  // Es wird nichts gesendet oder gespeichert: kein mailto, kein fetch, kein tel:-Link.
  // =====================================================================
  const form = $('#formular'), auswahl = $('#formHaus'), bezug = $('#formBezug'), fehler = $('#formFehler'), eingang = $('#eingang');
  auswahl.insertAdjacentHTML('beforeend', W.map(h =>
    `<option value="${h.nr}"${h.status === 'verkauft' ? ' disabled' : ''}>${h.nr} · ${basis(h.typ) === 'E' ? 'Endhaus' : 'Mittelhaus'}${frei(h) ? '' : ' (' + STATUS[h.status] + ')'}</option>`).join(''));
  const hausZeile = h => `${h.nr} · Reihe ${h.reihe} · ${typ(h.typ).titel} · ${qm(h.flaeche)} · ${frei(h) ? euro(h.preis) : STATUS[h.status]}`;
  function bezugSetzen() { const h = haus(auswahl.value); bezug.textContent = h && auswahl.value ? 'Ihre Anfrage zu ' + hausZeile(h) : 'Ihre Anfrage'; }
  auswahl.addEventListener('change', bezugSetzen);

  function wunschSetzen(v) { const r = form.querySelector(`input[name="wunsch"][value="${v}"]`); if (r) r.checked = true; }
  function formularZeigen() { eingang.hidden = true; eingang.innerHTML = ''; form.hidden = false; $('#kontakt').classList.remove('mit-eingang'); }
  function anfrage(nr, wunsch) {
    const h = nr ? haus(nr) : null;
    formularZeigen();
    if (h && h.status !== 'verkauft') auswahl.value = h.nr;
    if (wunsch) wunschSetzen(wunsch);
    bezugSetzen();
    $('#kontakt').scrollIntoView({ behavior: ruhig ? 'auto' : 'smooth', block: 'start' });
    form.classList.remove('blink'); void form.offsetWidth; form.classList.add('blink');
    setTimeout(() => form.elements.name.focus({ preventScroll: true }), ruhig ? 0 : 600);
  }
  $$('[data-wunsch]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); anfrage(S.gewaehlt, b.dataset.wunsch); }));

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
    const h = d.haus ? haus(d.haus) : null;
    const zeit = new Date().toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
    eingang.innerHTML = `
      <p class="eingang-titel">So käme die Anfrage beim Vertrieb an</p>
      <article class="eingang">
        <p class="eingang-kopf"><span class="eingang-punkt" aria-hidden="true"></span><b>Neue Anfrage</b><small>heute, ${zeit} Uhr</small></p>
        <p class="eingang-wohnung">${h ? esc(hausZeile(h)) : 'Haus noch offen'}</p>
        <dl>
          <div><dt>Name</dt><dd>${esc(d.name)}</dd></div>
          <div><dt>Telefon</dt><dd>${esc(d.tel)}</dd></div>
          ${d.mail ? `<div><dt>E-Mail</dt><dd>${esc(d.mail)}</dd></div>` : ''}
          <div><dt>Wunsch</dt><dd>${esc(d.wunsch || 'Beratung')}${h && h.status === 'reserviert' ? ' · Warteliste' : ''}</dd></div>
        </dl>
        <p class="eingang-quelle">über die Projektseite AHORNZEILE</p>
      </article>
      <p class="eingang-satz">So landet jede Anfrage bei Ihrem Vertrieb – mit Hausnummer.</p>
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
    eingangZeigen({ name: d.name.trim(), tel: d.tel.trim(), mail: (d.mail || '').trim(), haus: d.haus, wunsch: d.wunsch });
  });

  // =====================================================================
  // Start
  // =====================================================================
  karteUebersicht();
  bezugSetzen();
  schmal.addEventListener('change', () => { filterAnwenden(); if (!schmal.matches) setzeAnsicht(S.gewaehlt ? 'karte' : 'liste'); });

  // Direktlinks: #haus-6, #haus-6/grundriss, #haus-6/grundriss/og – beim Laden UND wenn sich die Adresse ändert
  // (Zurück-Taste, angeklickter Direktlink bei offener Ansicht). replaceState löst kein hashchange aus.
  async function nachHash(erst) {
    if (A.busy) { setTimeout(() => nachHash(erst), 120); return; }
    const zielHash = location.hash;
    const zu = async () => { await schliesse(); history.replaceState(null, '', zielHash || location.pathname + location.search); };
    const m = location.hash.match(/^#haus-([1-8])(\/grundriss(?:\/(eg|og|sg))?)?$/i);
    const h = m ? haus(m[1]) : null;
    if (h && m[2]) {
      const e = (m[3] || 'eg').toUpperCase();
      if (A.offen && A.h && A.h.nr === h.nr) { if (e !== A.ebene) zuEbene(e); return; }
      if (A.offen) await zu();
      waehle(h.nr); setTimeout(() => oeffne(h.nr, e), erst ? 300 : 0);
    } else if (h) {
      if (A.offen) await zu();
      waehle(h.nr); setTimeout(() => finder.scrollIntoView(), 50);
    } else if (!erst && A.offen) await zu();
  }
  nachHash(true);
  addEventListener('hashchange', () => nachHash(false));

  window.AZ = {
    daten: D, zustand: S,
    waehle: nr => waehle(nr), abwaehlen, filter: filterSetzen, ebene: setzeEbene, ansicht: setzeAnsicht,
    oeffne: (nr, e) => oeffne(nr, e), zuEbene, schliesse, vollbild: A,
    anfrage, pruefen, eingangZeigen, formularZeigen,
  };
})();
