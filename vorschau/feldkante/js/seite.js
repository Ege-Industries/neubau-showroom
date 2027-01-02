// FELDKANTE: Seite, Wohnungsfinder, Liste, Grundriss in 3D, Räume und Anfrage.
// Alles liest aus window.FELDKANTE (js/daten.js?v=e30d3473). Übergänge über kurzes Schwarz (Ebenen per Zoom + Schwarz).
// Testzugang: window.FK (waehle, ansicht, oeffne, raum, schliesse, filter, anfrage, eingangZeigen).
// Anfrage ist eine Vorführung: Es wird nichts gesendet oder gespeichert (kein mailto, kein fetch, kein tel:).
(() => {
  'use strict';
  const D = window.FELDKANTE, P = D.projekt;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const warte = ms => new Promise(r => setTimeout(r, ms));
  const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const gestapelt = matchMedia('(max-width: 760px), (orientation: portrait) and (max-width: 1100px)');
  const hochkant = () => innerHeight > innerWidth * 1.05;

  // ---------- Zahlen und Texte (de-DE)
  const zahl = (n, st = 0) => n.toLocaleString('de-DE', { minimumFractionDigits: st, maximumFractionDigits: st });
  const euro = n => zahl(n) + '\u00a0€';
  const qm = n => zahl(n, 1) + '\u00a0m²';
  const proQm = w => Math.round(w.preis / w.flaeche);
  const typ = t => { const x = D.typen[t]; return x.gleichWie ? { ...D.typen[x.gleichWie], ...x } : x; };
  const basis = t => D.typen[t].gleichWie || t;
  const hatPlan = w => !!typ(w.typ).grundriss;
  const nrKurz = w => w.nr.replace('WE ', '');
  const etageLang = w => w.etage === 'Staffelgeschoss' ? 'Staffelgeschoss' : w.etage;
  const STATUS = D.status;
  const W = D.wohnungen;
  const wohnung = nr => W.find(w => w.nr === nr || nrKurz(w) === String(nr).padStart(2, '0'));
  const freie = () => W.filter(w => w.status === 'frei');
  const chip = s => `<span class="chip ${s}"><i></i>${STATUS[s]}</span>`;
  // Musterwohnung mit Raumfotos (derzeit WE 08): Wohnungen ohne eigene Fotos verweisen dorthin statt „Raumfotos folgen“
  const MUSTER = (() => { const k = Object.keys(D.typen).find(k => !D.typen[k].gleichWie && D.typen[k].raeume.some(r => r.foto)); return k ? W.find(w => w.nr === D.typen[k].grundriss.vorlage) : null; })();
  const musterText = () => `Räume in ${MUSTER.nr} ansehen`;
  const musterNotiz = () => `${MUSTER.nr} ist eine andere Wohnung im selben Haus (${MUSTER.zimmer} Zimmer, ${typ(MUSTER.typ).name}).`;
  const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // ---------- Eckdaten im Hero aus den Daten
  (() => {
    const z = W.map(w => w.zimmer), f = W.map(w => w.flaeche), ab = Math.min(...freie().map(w => w.preis));
    const setze = (k, t) => { const el = $(`[data-fk="${k}"]`); if (el) el.textContent = t; };
    setze('anzahl', W.length);
    setze('zimmer', `${Math.min(...z)}–${Math.max(...z)}`);
    setze('flaechen', `${Math.floor(Math.min(...f))}–${Math.floor(Math.max(...f))} m²`);
    setze('abpreis', 'ab ' + euro(ab));
    setze('bezug', P.bezug);
  })();

  // ---------- Kopf: Menü am Handy
  const menue = $('#kopfMenue'), nav = $('#kopfNav');
  menue.addEventListener('click', () => { const auf = nav.classList.toggle('auf'); menue.setAttribute('aria-expanded', auf); });
  nav.addEventListener('click', e => { if (e.target.closest('a')) { nav.classList.remove('auf'); menue.setAttribute('aria-expanded', 'false'); } });

  // =====================================================================
  // Wohnungsfinder: Südansicht mit 13 Umrissen
  // =====================================================================
  const finder = $('#wohnungen'), bildfeld = $('#bildfeld'), svg = $('#fassade'), bild = $('#fassadeBild'), gruppe = $('#umrisse');
  const schild = $('#schild'), karte = $('#karte'), zeilen = $('#zeilen');
  const S = { format: null, gewaehlt: null, ansicht: 'haus', filter: { zimmer: '', ebene: '', frei: false }, vb: null };

  // Ausschnitt um das Haus: deckt die Fläche, ohne das Haus (und unten Platz für die Karte) abzuschneiden
  const FOKUS = { quer: [0.02, 0.085, 0.98, 0.985], hoch: [0.0, 0.545, 1.0, 0.905] };
  function ausschnitt(fmt, breite, hoehe) {
    const F = D.fassade[fmt], [x0, y0, x1, y1] = FOKUS[fmt];
    if (fmt === 'hoch' && gestapelt.matches) {   // gestapelt: fester Ausschnitt, Höhe folgt dem Bild
      return [x0 * F.b, y0 * F.h, (x1 - x0) * F.b, (y1 - y0) * F.h];
    }
    const a = breite / hoehe, fx = (x0 + x1) / 2 * F.b, fy = (y0 + y1) / 2 * F.h, fb = (x1 - x0) * F.b, fh = (y1 - y0) * F.h;
    let vw = Math.min(F.b, F.h * a), vh = vw / a;                  // größter Ausschnitt im Bild mit dem Seitenverhältnis der Bühne
    if (vw < fb) { vw = fb; vh = vw / a; }                          // Haus muss ganz drin sein
    if (vh < fh) { vh = fh; vw = vh * a; }
    let vx = fx - vw / 2, vy = fy - vh / 2;
    vx = vw <= F.b ? Math.min(Math.max(vx, 0), F.b - vw) : (F.b - vw) / 2;
    vy = vh <= F.h ? Math.min(Math.max(vy, 0), F.h - vh) : (F.h - vh) / 2;
    return [vx, vy, vw, vh];
  }

  function fassadeZeichnen() {
    const fmt = gestapelt.matches ? 'hoch' : 'quer';
    const F = D.fassade[fmt];
    if (fmt !== S.format) {
      S.format = fmt;
      bild.setAttribute('href', F.bild);
      bild.setAttribute('width', F.b); bild.setAttribute('height', F.h);
      gruppe.innerHTML = W.map(w => {
        const pts = w.umriss[fmt].map(([x, y]) => `${(x * F.b).toFixed(1)},${(y * F.h).toFixed(1)}`).join(' ');
        return `<polygon class="umriss ${w.status}" data-nr="${w.nr}" points="${pts}" tabindex="0" role="button" aria-label="${w.nr}, ${etageLang(w)}, ${w.zimmer} Zimmer, ${qm(w.flaeche)}, ${STATUS[w.status]}"></polygon>`;
      }).join('');
      filterAnwenden(); markieren();
    }
    const r = bildfeld.getBoundingClientRect();
    const vb = ausschnitt(fmt, r.width, gestapelt.matches ? r.width / 1.6 : r.height);
    S.vb = vb;
    svg.setAttribute('viewBox', vb.map(v => v.toFixed(1)).join(' '));
    if (gestapelt.matches) {
      svg.style.setProperty('--ar', (vb[2] / vb[3]).toFixed(4));
      requestAnimationFrame(() => { finder.style.setProperty('--bildhoehe', svg.getBoundingClientRect().height + 'px'); finder.style.setProperty('--fkopf', $('.finder-kopf').getBoundingClientRect().height + 'px'); });
    }
    schildSetzen(S.gewaehlt);
  }

  const poly = nr => gruppe.querySelector(`[data-nr="${nr}"]`);
  function schildSetzen(nr, hover) {
    const p = nr && poly(nr);
    if (!p || (p.classList.contains('aus') && !hover)) { schild.classList.remove('an'); return; }
    const w = wohnung(nr), r = p.getBoundingClientRect(), f = bildfeld.getBoundingClientRect();
    schild.style.setProperty('--c', `var(--${w.status === 'reserviert' ? 'res' : w.status === 'verkauft' ? 'verk' : 'frei'})`);
    schild.innerHTML = `<i></i>${w.nr} · ${w.zimmer} Zi. · ${STATUS[w.status]}`;
    schild.classList.add('an');
    const sb = schild.offsetWidth, sh = schild.offsetHeight, s0 = svg.getBoundingClientRect();
    const mitte = Math.min(Math.max(r.left + r.width / 2 - f.left, sb / 2 + 8), f.width - sb / 2 - 8);
    const unten = r.top - sh - 14 < s0.top;   // oben kein Platz: Schild unter die Wohnung
    schild.classList.toggle('unten', unten);
    schild.style.left = mitte + 'px';
    schild.style.top = (unten ? r.bottom - f.top + 8 + sh : r.top - f.top - 8) + 'px';
    schild.dataset.hover = hover ? '1' : '';
  }

  // Hover (Maus) und Antippen
  gruppe.addEventListener('pointerover', e => { const p = e.target.closest('.umriss'); if (p && e.pointerType === 'mouse') schildSetzen(p.dataset.nr, true); });
  gruppe.addEventListener('pointerout', e => { if (e.pointerType === 'mouse' && e.target.closest('.umriss')) schildSetzen(S.gewaehlt); });
  gruppe.addEventListener('click', e => { const p = e.target.closest('.umriss'); if (p) waehle(p.dataset.nr); });
  gruppe.addEventListener('keydown', e => { const p = e.target.closest('.umriss'); if (p && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); waehle(p.dataset.nr); } });

  function markieren() {
    $$('.umriss', gruppe).forEach(p => p.classList.toggle('an', p.dataset.nr === S.gewaehlt));
    $$('.zeile', zeilen).forEach(z => z.classList.toggle('an', z.dataset.nr === S.gewaehlt));
  }

  function waehle(nr, quelle) {
    const w = wohnung(nr); if (!w) return;
    S.gewaehlt = w.nr;
    if (gestapelt.matches && S.ansicht === 'liste') setzeAnsicht('haus');
    markieren(); karteZeigen(w); schildSetzen(w.nr);
    const p = poly(w.nr); if (p && quelle === 'liste') { p.classList.remove('blink'); void p.getBBox(); p.classList.add('blink'); }
    history.replaceState(null, '', '#we-' + nrKurz(w));
  }

  function abwaehlen() {
    S.gewaehlt = null; markieren(); karteLeer(); schildSetzen(null);
    history.replaceState(null, '', location.pathname + location.search);
  }

  // ---------- Karte
  const legende = `<ul class="legende"><li class="frei"><i></i>frei</li><li class="reserviert"><i></i>reserviert</li><li class="verkauft"><i></i>verkauft</li></ul>`;
  function karteLeer() {
    karte.className = 'karte leer';
    if (gestapelt.matches) {   // Handy: gleich etwas Sinnvolles zeigen, die freien Wohnungen zum Antippen
      karte.innerHTML = `<p class="karte-hinweis">Freie Wohnungen</p>
        <div class="frei-chips">${freie().map(w => `<button data-wahl="${w.nr}" aria-label="${w.nr}, ${w.zimmer} Zimmer, ${euro(w.preis)}"><span><b>${w.nr}</b> · ${w.zimmer} Zi.</span><span class="fc-preis">${euro(w.preis)}</span></button>`).join('')}</div>${legende}`;
    } else {
      karte.innerHTML = `<p class="karte-hinweis">Wählen Sie eine Wohnung am Haus.</p>${legende}`;
    }
  }
  function karteZeigen(w) {
    const t = typ(w.typ), frei = w.status === 'frei', plan = hatPlan(w);
    const preis = frei ? euro(w.preis) : STATUS[w.status];
    const fotos = t.raeume.some(r => r.foto);
    let knoepfe = plan
      ? `<button class="knopf knopf-rand" data-tat="plan">Grundriss in 3D</button>` + (fotos ? `<button class="knopf knopf-rand" data-tat="raeume">Räume ansehen</button>` : MUSTER ? `<button class="knopf knopf-rand" data-tat="muster">${musterText()}</button>` : '')
      : `<p class="k-folgt">Grundriss in 3D folgt</p>`;
    if (w.status !== 'verkauft') knoepfe += `<button class="knopf knopf-gruen" data-tat="anfrage">${frei ? 'Diese Wohnung anfragen' : 'Auf die Warteliste'}</button>`;
    let notiz = '';
    if (w.status !== 'frei') {
      const gleich = freie().filter(x => basis(x.typ) === basis(w.typ));
      notiz = w.status === 'verkauft'
        ? (gleich.length ? `Verkauft. ${t.titel} gibt es noch frei: ${gleich.map(x => `<button data-wahl="${x.nr}">${x.nr}</button>`).join(', ')}` : 'Diese Wohnung ist verkauft.')
        : 'Reserviert. Springt die Reservierung ab, melden wir uns bei Ihnen.';
    }
    if (!notiz && plan && !fotos && MUSTER) notiz = musterNotiz();
    karte.className = 'karte';
    karte.innerHTML = `<div class="karte-voll">
      <div class="k-links"><div class="k-kopf"><b class="k-nr">${w.nr}</b>${chip(w.status)}</div>
        <p class="k-meta">${etageLang(w)} · ${w.lage} · ${t.name}</p></div>
      <dl class="k-fakten">
        <div><dt>Zimmer</dt><dd>${w.zimmer}</dd></div>
        <div><dt>Wohnfläche*</dt><dd>${qm(w.flaeche)}</dd></div>
        <div><dt>Kaufpreis</dt><dd class="${frei ? 'gross' : 'weg'}">${preis}</dd></div>
        <div class="f-aussen"><dt>Außenfläche</dt><dd>${w.aussen}</dd></div>
        <div><dt>pro m²</dt><dd class="${frei ? '' : 'weg'}">${frei ? euro(proQm(w)) : '–'}</dd></div>
      </dl>
      <div class="k-knoepfe">${knoepfe}</div>
      ${notiz ? `<p class="k-notiz">${notiz}</p>` : ''}
    </div><button class="k-zu" aria-label="Auswahl schließen">×</button>`;
  }
  karte.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const w = wohnung(S.gewaehlt);
    if (b.classList.contains('k-zu')) return abwaehlen();
    if (b.dataset.wahl) return waehle(b.dataset.wahl);
    if (b.dataset.tat === 'plan') return oeffne(w.nr, 'plan', b);
    if (b.dataset.tat === 'raeume') return oeffne(w.nr, ersterRaum(w), b);
    if (b.dataset.tat === 'muster') return oeffne(MUSTER.nr, ersterRaum(MUSTER), b);
    if (b.dataset.tat === 'anfrage') return anfrage(w.nr);
  });

  // ---------- Umschalter Haus / Liste
  function setzeAnsicht(a) {
    S.ansicht = a; finder.dataset.ansicht = a;
    $$('.umschalter button').forEach(b => b.setAttribute('aria-selected', b.dataset.ansicht === a));
    $('#finderHilfe').textContent = a === 'liste' ? 'Tippen Sie auf eine Zeile, die Wohnung leuchtet am Haus.' : 'Tippen Sie auf eine Wohnung am Haus.';
    requestAnimationFrame(fassadeZeichnen);
  }
  $$('.umschalter button').forEach(b => b.addEventListener('click', () => setzeAnsicht(b.dataset.ansicht)));

  // ---------- Liste mit Filter
  zeilen.innerHTML = W.map(w => {
    const frei = w.status === 'frei';
    return `<button class="zeile" data-nr="${w.nr}" aria-label="${w.nr}, ${etageLang(w)}, ${w.zimmer} Zimmer, ${qm(w.flaeche)}, ${STATUS[w.status]}${frei ? ', ' + euro(w.preis) : ''}">
      <span class="z-nr">${nrKurz(w)}</span>
      <span class="z-info">${w.zimmer} Zimmer · ${qm(w.flaeche)} · ${w.etage === 'Staffelgeschoss' ? 'Staffel' : w.etage}</span>
      <span class="z-preis">${frei ? euro(w.preis) + `<small>${euro(proQm(w))}/m²</small>` : ''}</span>
      <span class="z-aussen">${w.aussen}</span>
      <span class="z-status">${chip(w.status)}</span>
    </button>`;
  }).join('');
  zeilen.addEventListener('click', e => { const z = e.target.closest('.zeile'); if (z) waehle(z.dataset.nr, 'liste'); });
  zeilen.addEventListener('pointerover', e => { const z = e.target.closest('.zeile'); if (z && e.pointerType === 'mouse' && !gestapelt.matches) schildSetzen(z.dataset.nr, true); });
  zeilen.addEventListener('pointerleave', () => schildSetzen(S.gewaehlt));

  function passt(w) {
    const f = S.filter;
    return (!f.zimmer || w.zimmer === +f.zimmer) && (f.ebene === '' || w.ebene === +f.ebene) && (!f.frei || w.status === 'frei');
  }
  function filterAnwenden() {
    let n = 0;
    W.forEach(w => {
      const ok = passt(w); if (ok) n++;
      const z = zeilen.querySelector(`[data-nr="${w.nr}"]`); if (z) z.hidden = !ok;
      const p = poly(w.nr); if (p) p.classList.toggle('aus', !ok);
    });
    if (S.format) schildSetzen(S.gewaehlt);
    $('#listeFuss').innerHTML = gestapelt.matches ? `${n} von ${W.length} Wohnungen · provisionsfrei, zzgl. Erwerbsnebenkosten` : `${n} von ${W.length} Wohnungen. Preise provisionsfrei, Erwerbsnebenkosten kommen hinzu. Stellplatz in der Tiefgarage ${euro(P.stellplatz)}. * nach WoFlV, Außenflächen zu ¼.`;
  }
  $$('.filter-gruppe').forEach(g => g.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    $$('button', g).forEach(x => x.setAttribute('aria-pressed', x === b));
    S.filter[g.dataset.filter] = b.dataset.wert; filterAnwenden();
  }));
  $('#nurFrei').addEventListener('change', e => { S.filter.frei = e.target.checked; filterAnwenden(); });

  // =====================================================================
  // Vollbild: Grundriss in 3D (Puppenhaus) und Raumfotos
  // =====================================================================
  const an = $('#ansicht'), anSchwarz = $('#anSchwarz'), seitenSchwarz = $('#schwarz');
  const planbox = $('#anPlanbox'), planBild = $('#anPlanBild'), punkte = $('#anPunkte');
  const raumEl = $('#anRaum'), foto = $('#anFoto'), raumTitel = $('#anRaumTitel'), tabs = $('#anTabs'), info = $('#anInfo');
  const A = { offen: false, w: null, modus: 'plan', raum: null, busy: false, ausloeser: null, fmt: 'quer' };

  // Beschriftung der Raumpunkte steht in daten.js (grundriss.<format>.lage):
  //   'u' unter, 'o' über, 'l' links, 'r' rechts vom Punkt, 'm' mittig auf dem Punkt (Punkte sind Raummitten),
  //   [dx, dy] Schild abgesetzt mit Linie (dx, dy in Anteilen der Bildbreite), für kleine Räume.
  //   Standard: Räume mit Foto 'u', Räume ohne Foto 'm'.
  // ausschnitt [x0, y0, x1, y1]: nur dieser Teil des Bildes wird gezeigt (Anteile 0–1), die Punkte rechnen mit.
  // Gespiegelte Typen (A*): Bildrahmen per scaleX(-1), Punkte x → 1 − x, links/rechts und dx getauscht.
  const fotoRaeume = w => typ(w.typ).raeume.filter(r => r.foto);
  const ersterRaum = w => { const t = typ(w.typ), f = fotoRaeume(w); return (f.find(r => r.id === t.start) || f[0] || {}).id; };
  function planAusschnitt(g) { return g.ausschnitt || [0, 0, 1, 1]; }
  function punktXY(w, fmt, id) {
    const t = typ(w.typ), g = t.grundriss[fmt], p0 = g.punkte[id]; if (!p0) return null;
    const [x0, y0, x1, y1] = planAusschnitt(g);
    const x = (p0[0] - x0) / (x1 - x0), y = (p0[1] - y0) / (y1 - y0);
    return t.gespiegelt ? [1 - x, y] : [x, y];
  }
  const raumDaten = (w, id) => typ(w.typ).raeume.find(r => r.id === id);

  function blende(el, an1, ms) {
    el.style.transition = ms ? `opacity ${ms}ms ease` : 'none';
    el.style.opacity = an1 ? '1' : '0';
    el.classList.toggle('zu', an1);
    return warte(ms || 0);
  }
  const geladen = img => (img.decode ? img.decode().catch(() => {}) : Promise.resolve()).then(() => Promise.race([new Promise(r => img.complete ? r() : img.addEventListener('load', r, { once: true })), warte(2500)]));

  function planFormat() { return hochkant() || innerWidth < 761 ? 'hoch' : 'quer'; }

  function planBauen() {
    const w = A.w, t = typ(w.typ), G = t.grundriss; A.fmt = planFormat();
    const g = G[A.fmt], [x0, y0, x1, y1] = planAusschnitt(g);
    const ar = ((x1 - x0) * g.b) / ((y1 - y0) * g.h);
    planbox.classList.toggle('hoch', A.fmt === 'hoch');
    planbox.style.setProperty('--ar', ar.toFixed(4));
    const rahmen = $('#anPlanRahmen');
    rahmen.classList.toggle('gespiegelt', !!t.gespiegelt);
    planBild.style.setProperty('--iw', (100 / (x1 - x0)).toFixed(3) + '%');
    planBild.style.setProperty('--ih', (100 / (y1 - y0)).toFixed(3) + '%');
    planBild.style.setProperty('--ix', (-100 * x0 / (x1 - x0)).toFixed(3) + '%');
    planBild.style.setProperty('--iy', (-100 * y0 / (y1 - y0)).toFixed(3) + '%');
    if (planBild.getAttribute('src') !== g.bild) planBild.src = g.bild;
    planBild.alt = `Grundriss in 3D von ${t.name}, ${t.zimmer} Zimmer, ${qm(t.flaeche)}, von oben${t.gespiegelt ? ', gespiegelt' : ''}`;
    // Hinweise über dem Grundriss (auch am Handy)
    const hinweise = [];
    if (t.gespiegelt) hinweise.push(`${t.name} · Grundriss gespiegelt`);
    if (egHinweis(w)) hinweise.push(egHinweis(w));
    $('#anHinweise').innerHTML = hinweise.map(h => `<span>${h}</span>`).join('');
    const tausch = { l: 'r', r: 'l' }, linien = [];
    punkte.innerHTML = t.raeume.filter(r => r.id && g.punkte[r.id]).map(r => {
      const [x, y] = punktXY(w, A.fmt, r.id);
      let l0 = (g.lage || {})[r.id] || (r.foto ? 'u' : 'm');
      const kurzName = A.fmt === 'hoch' && r.kurz ? r.kurz : r.name;
      const text = r.foto ? `${kurzName}<small>${qm(r.qm)} · Foto</small>` : `${kurzName}<small>${qm(r.qm)}</small>`;
      if (Array.isArray(l0)) {   // abgesetztes Schild mit Linie
        const dx = (t.gespiegelt ? -l0[0] : l0[0]), dy = l0[1] * ar;   // dy von Breiten- in Höhenanteile
        const lx = x + dx, ly = y + dy;
        linien.push(`<line data-linie="${r.id}" x1="${(x * 100).toFixed(2)}" y1="${(y * 100).toFixed(2)}" x2="${(lx * 100).toFixed(2)}" y2="${(ly * 100).toFixed(2)}" data-x2="${(lx * 100).toFixed(2)}" data-y2="${(ly * 100).toFixed(2)}"/>`);
        const stil = `left:${(lx * 100).toFixed(2)}%;top:${(ly * 100).toFixed(2)}%`, pstil = `left:${(x * 100).toFixed(2)}%;top:${(y * 100).toFixed(2)}%`;
        return r.foto
          ? `<span class="punkt ohne" style="${pstil}"><span class="punkt-mini"></span></span><button class="punkt foto m" style="${stil}" data-raum="${r.id}" data-linie="${r.id}" aria-label="${r.name}, ${qm(r.qm)}, Foto ansehen"><span class="punkt-text">${text}</span></button>`
          : `<span class="punkt ohne" style="${pstil}"><span class="punkt-mini"></span></span><span class="punkt ohne m" style="${stil}" data-linie="${r.id}"><span class="punkt-text">${text}</span></span>`;
      }
      const lage = t.gespiegelt ? (tausch[l0] || l0) : l0;
      const style = `left:${(x * 100).toFixed(2)}%;top:${(y * 100).toFixed(2)}%`;
      return r.foto
        ? `<button class="punkt foto ${lage}" style="${style}" data-raum="${r.id}" aria-label="${r.name}, ${qm(r.qm)}, Foto ansehen"><span class="punkt-dot"></span><span class="punkt-text">${text}</span></button>`
        : `<span class="punkt ohne ${lage}" style="${style}"><span class="punkt-mini"></span><span class="punkt-text">${text}</span></span>`;
    }).join('');
    $('#anLinien').innerHTML = linien.join('');
    entzerrenSpaeter();
  }

  // Schilder entzerren: nach dem Platzieren alle Schilder messen und überlappende auseinanderschieben.
  // Ein verschobenes Schild bekommt eine Linie zu seinem Raumpunkt. Gerechnet wird in ungedrehten px,
  // weil der Grundriss beim Öffnen kurz skaliert ist (k rechnet Bildschirm-px zurück).
  let entzerrId = 0;
  function entzerrenSpaeter() { cancelAnimationFrame(entzerrId); entzerrId = requestAnimationFrame(() => { entzerrId = requestAnimationFrame(schilderEntzerren); }); }
  function schilderEntzerren() {
    const svgL = $('#anLinien'), els = $$('.punkt-text', punkte);
    els.forEach(el => { el.style.translate = ''; });
    $$('line.auto', svgL).forEach(l => l.remove());
    $$('line[data-linie]', svgL).forEach(l => { l.setAttribute('x2', l.dataset.x2); l.setAttribute('y2', l.dataset.y2); });
    const box = punkte.getBoundingClientRect(), bw = punkte.offsetWidth, bh = punkte.offsetHeight;
    if (!els.length || !box.width || !bw || !bh) return;
    const k = bw / box.width, luft = 4;
    const minX = (6 - box.left) * k, maxX = (innerWidth - 6 - box.left) * k;
    const s = els.map(el => { const r = el.getBoundingClientRect(); return { el, x: (r.left - box.left) * k, y: (r.top - box.top) * k, w: r.width * k, h: r.height * k, dx: 0, dy: 0 }; });
    for (let runde = 0; runde < 120; runde++) {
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
      s.forEach(o => { const x = o.x + o.dx; if (x < minX) o.dx += minX - x; else if (x + o.w > maxX) o.dx -= x + o.w - maxX; });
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
      const px = parseFloat(p.style.left) / 100 * bw, py = parseFloat(p.style.top) / 100 * bh;
      const nx = Math.min(Math.max(px, o.x + o.dx), o.x + o.dx + o.w), ny = Math.min(Math.max(py, o.y + o.dy), o.y + o.dy + o.h);
      neu.push(`<line class="auto" x1="${(px / bw * 100).toFixed(2)}" y1="${(py / bh * 100).toFixed(2)}" x2="${(nx / bw * 100).toFixed(2)}" y2="${(ny / bh * 100).toFixed(2)}"/>`);
    });
    if (neu.length) svgL.insertAdjacentHTML('beforeend', neu.join(''));
  }
  if (window.ResizeObserver) new ResizeObserver(entzerrenSpaeter).observe(punkte);
  if (document.fonts) document.fonts.ready.then(entzerrenSpaeter);

  // Platz für Hinweise oben und (am Handy) für die Infozeile unten freihalten, damit der Grundriss nie darunter liegt
  function flaechenMessen() {
    if (!A.offen) return;
    const h = $('#anHinweise'), hh = h.childElementCount ? h.getBoundingClientRect().height + 8 : 0;
    an.style.setProperty('--oben', Math.round(hh) + 'px');
    const r = info.getBoundingClientRect();
    if (r.height) an.style.setProperty('--unten', Math.round(innerHeight - r.top + 6) + 'px');
    entzerrenSpaeter();
  }
  if (window.ResizeObserver) { const ro = new ResizeObserver(() => flaechenMessen()); ro.observe(info); ro.observe($('#anHinweise')); }

  // Erdgeschoss: Das Puppenhaus zeigt die Wohnung im Obergeschoss (mit Balkon)
  function egHinweis(w) { return w.ebene === 0 && w.typ !== 'P' ? 'Im Erdgeschoss mit Terrasse und Garten statt Balkon' : ''; }

  function infoBauen() {
    const w = A.w, t = typ(w.typ), frei = w.status === 'frei', G = t.grundriss;
    const basisName = typ(basis(w.typ)).name;
    const vorlageHinweis = G && G.vorlage !== w.nr
      ? `<p class="ai-notiz">Grundriss ${basisName}, gezeigt an ${G.vorlage}${t.gespiegelt ? ', hier gespiegelt' : ''}. ${egHinweis(w) ? egHinweis(w) + '.' : 'Gleicher Grundriss.'}</p>` : '';
    // Ohne eigene Raumfotos: Knopf zu den Räumen der Musterwohnung unten bei den Knöpfen (immer sichtbar), Erklärung in der Liste
    const ohneFotos = !t.raeume.some(r => r.foto) && !!MUSTER;
    const fotoHinweis = ohneFotos ? `<p class="ai-notiz">${musterNotiz()}</p>` : '';
    const musterKnopf = ohneFotos ? `<button class="knopf knopf-rand ai-muster" data-tat="muster">${musterText()}</button>` : '';
    info.innerHTML = `<div class="ai-kopf"><b>${w.nr}</b>${chip(w.status)}</div>
      <p class="ai-meta">${etageLang(w)} · ${w.lage} · ${t.name}</p>
      <dl class="ai-fakten">
        <div><dt>Zimmer</dt><dd>${w.zimmer}</dd></div>
        <div><dt>Wohnfläche*</dt><dd>${qm(w.flaeche)}</dd></div>
        <div><dt>Außen</dt><dd>${w.aussen.replace(' + Terrasse', ' + Terr.')}</dd></div>
        <div><dt>Kaufpreis</dt><dd>${frei ? euro(w.preis) : STATUS[w.status]}</dd></div>
      </dl>
      <div class="ai-scroll">
      <ul class="ai-raeume">${t.raeume.map(r => r.foto
        ? `<li><button data-raum="${r.id}"><span>${r.name}<em>Foto</em></span><span class="qm">${qm(r.qm)}</span></button></li>`
        : `<li><span class="zeile2"><span>${r.name}</span><span class="qm">${qm(r.qm)}</span></span></li>`).join('')}</ul>
      ${t.extra ? `<p class="ai-notiz">${t.extra}</p>` : ''}
      ${vorlageHinweis}${fotoHinweis}
      <p class="ai-notiz">Visualisierung, Möblierung beispielhaft.</p>
      </div>
      <div class="ai-knoepfe">${musterKnopf}${w.status !== 'verkauft' ? `<button class="knopf knopf-gruen" data-tat="anfrage">${frei ? 'Diese Wohnung anfragen' : 'Auf die Warteliste'}</button>` : ''}
        <button class="knopf knopf-rand ai-zurueck" data-tat="zu">Zurück zum Haus</button></div>`;
  }

  function tabsBauen() {
    const w = A.w;
    const f = fotoRaeume(w);
    tabs.innerHTML = `<button data-raum="" aria-current="${A.modus === 'plan'}">Grundriss</button>` +
      (f.length ? f.map(r => `<button data-raum="${r.id}" aria-current="${A.modus === 'raum' && A.raum === r.id}">${r.kurz || r.name}</button>`).join('')
        : MUSTER ? `<button data-muster="1">${musterText()}</button>` : '');
    const akt = tabs.querySelector('[aria-current="true"]');
    if (akt && tabs.scrollWidth > tabs.clientWidth) tabs.scrollLeft = akt.offsetLeft - (tabs.clientWidth - akt.offsetWidth) / 2;
  }

  // Hochformat je Raum (raum-<name>-hoch.webp): fehlt die Datei noch, nimmt die Seite das Querformat als Band
  const fehlt = new Set();
  foto.addEventListener('error', () => {
    const src = foto.getAttribute('src'); if (!src || fehlt.has(src) || !A.raum) return;
    const f = raumDaten(A.w, A.raum).foto; if (src !== f.hoch) return;
    fehlt.add(src); fotoSetzen(A.raum);
  });
  function fotoSetzen(id) {
    const w = A.w, r = raumDaten(w, id), f = r.foto;
    const hochFoto = (hochkant() || innerWidth < 761) && f.hoch && !fehlt.has(f.hoch);
    const src = hochFoto ? f.hoch : f.quer;
    foto.classList.remove('langsam', 'rein');
    if (foto.getAttribute('src') !== src) foto.src = src;
    foto.alt = `${r.name} in ${w.nr}: Visualisierung mit beispielhafter Möblierung`;
    const band = hochkant() && !hochFoto;   // Querformat-Foto am hochkant gehaltenen Handy: als breites Band, seitlich wischbar
    raumEl.classList.toggle('band', band);
    A.fotoX = band ? (f.x ?? 0.5) : 0.5;
    raumEl.style.setProperty('--x', (A.fotoX * 100).toFixed(1) + '%');
    raumTitel.innerHTML = `<b>${r.name}</b><span>${qm(r.qm)} · ${w.nr}</span><small>Visualisierung, Möblierung beispielhaft</small>`;
    const alt = $('.an-wisch', raumEl); if (alt) alt.remove();
  }

  function titelSetzen() {
    const w = A.w, t = typ(w.typ);
    const schmal = innerWidth < 761;
    $('#anTitel').textContent = A.modus === 'plan' ? (schmal ? `${w.nr} · Grundriss in 3D` : `${w.nr} · ${w.zimmer} Zimmer · ${etageLang(w)} · Grundriss in 3D`) : `${w.nr} · ${w.zimmer} Zimmer · ${t.name}`;
    $('#anZurueckText').textContent = A.modus === 'plan' ? 'Zum Haus' : 'Grundriss';
  }

  function vorladen(w) {
    const hoch = hochkant() || innerWidth < 761;
    fotoRaeume(w).forEach(r => { const i = new Image(); i.decoding = 'async'; i.src = hoch && r.foto.hoch && !fehlt.has(r.foto.hoch) ? r.foto.hoch : r.foto.quer; });
  }

  // Zoom an der Fassade auf die Wohnung, dann Schwarz
  async function fassadeZoom(nr) {
    const p = poly(nr); if (!p || ruhig) return;
    const r = p.getBoundingClientRect(), f = svg.getBoundingClientRect();
    if (!r.width || r.bottom < 0 || r.top > innerHeight) return;
    const s = Math.max(1.4, Math.min(2.8, Math.min(f.width / r.width, f.height / r.height) * 0.6));
    const cx = r.left + r.width / 2 - f.left, cy = r.top + r.height / 2 - f.top;
    svg.style.transition = 'transform .55s cubic-bezier(.55,0,.8,.2)';
    svg.style.transform = `translate(${f.width / 2 - cx * s}px, ${f.height / 2 - cy * s}px) scale(${s})`;
    await warte(560);
  }

  async function oeffne(nr, ziel = 'plan', ausloeser) {
    const w = wohnung(nr); if (!w || !hatPlan(w) || A.busy) return;
    A.busy = true; A.ausloeser = ausloeser || document.activeElement; A.w = w;
    if (S.gewaehlt !== w.nr) waehle(w.nr);
    vorladen(w);
    const zoom = fassadeZoom(w.nr);
    await warte(ruhig ? 0 : 280);
    await blende(seitenSchwarz, true, ruhig ? 120 : 240);
    await zoom;
    // Inhalt vorbereiten, während alles schwarz ist
    A.modus = ziel === 'plan' || !raumDaten(w, ziel) ? 'plan' : 'raum'; A.raum = A.modus === 'raum' ? ziel : null;
    an.dataset.modus = A.modus;
    planBauen(); infoBauen(); tabsBauen(); titelSetzen();
    if (A.modus === 'raum') fotoSetzen(A.raum);
    await blende(anSchwarz, true, 0);
    an.hidden = false; A.offen = true; document.documentElement.classList.add('gesperrt'); flaechenMessen();
    svg.style.transition = 'none'; svg.style.transform = '';
    await blende(seitenSchwarz, false, 0);
    await geladen(A.modus === 'raum' ? foto : planBild);
    einblenden();
    await blende(anSchwarz, false, ruhig ? 150 : 380);
    if (A.modus === 'raum') wischHinweis();
    $('#anZu').focus({ preventScroll: true });
    A.busy = false; if (A.modus === 'plan') entzerrenSpaeter();
    history.replaceState(null, '', `#we-${nrKurz(w)}/${A.modus === 'plan' ? 'grundriss' : A.raum}`);
  }

  function einblenden() {
    if (ruhig) return;
    const el = A.modus === 'raum' ? foto : planbox;
    el.classList.remove('rein'); void el.offsetWidth; el.classList.add('rein');
    if (A.modus === 'raum') el.addEventListener('animationend', () => { el.classList.remove('rein'); el.classList.add('langsam'); }, { once: true });
  }

  // Wechsel innerhalb der Wohnung: Plan → Raum (Zoom auf den Punkt + Schwarz), Raum → Raum, Raum → Plan
  async function zuRaum(id) {
    if (!A.offen || A.busy) return;
    if (!id) return zuPlan();
    if (A.modus === 'raum' && A.raum === id) return;
    A.busy = true;
    if (A.modus === 'plan' && !ruhig) {
      const g = punktXY(A.w, A.fmt, id);
      if (g) {
        planbox.classList.remove('rein');
        planbox.style.transformOrigin = `${g[0] * 100}% ${g[1] * 100}%`;
        planbox.style.transition = 'transform .45s cubic-bezier(.55,0,.8,.2)';
        planbox.style.transform = 'scale(2.1)';
        await warte(260);
      }
    }
    await blende(anSchwarz, true, ruhig ? 100 : 190);
    A.modus = 'raum'; A.raum = id; an.dataset.modus = 'raum';
    fotoSetzen(id); tabsBauen(); titelSetzen();
    planbox.style.transition = 'none'; planbox.style.transform = '';
    await geladen(foto);
    einblenden();
    await blende(anSchwarz, false, ruhig ? 120 : 340);
    wischHinweis();
    A.busy = false;
    history.replaceState(null, '', `#we-${nrKurz(A.w)}/${id}`);
  }

  // Aus einer Wohnung ohne Fotos in die Räume der Musterwohnung wechseln (bleibt im Vollbild)
  async function zuMuster() {
    if (!A.offen || A.busy || !MUSTER) return;
    A.busy = true;
    await blende(anSchwarz, true, ruhig ? 100 : 190);
    A.w = MUSTER; waehle(MUSTER.nr); vorladen(MUSTER);
    const id = ersterRaum(MUSTER);
    A.modus = 'raum'; A.raum = id; an.dataset.modus = 'raum';
    planBauen(); infoBauen(); tabsBauen(); titelSetzen(); fotoSetzen(id); flaechenMessen();
    planbox.style.transition = 'none'; planbox.style.transform = '';
    await geladen(foto);
    einblenden();
    await blende(anSchwarz, false, ruhig ? 120 : 340);
    wischHinweis();
    A.busy = false;
    history.replaceState(null, '', `#we-${nrKurz(MUSTER)}/${id}`);
  }

  async function zuPlan() {
    if (!A.offen || A.busy || A.modus === 'plan') return;
    A.busy = true;
    await blende(anSchwarz, true, ruhig ? 100 : 190);
    A.modus = 'plan'; A.raum = null; an.dataset.modus = 'plan';
    planBauen(); tabsBauen(); titelSetzen();
    await geladen(planBild);
    einblenden();
    await blende(anSchwarz, false, ruhig ? 120 : 340);
    A.busy = false; entzerrenSpaeter();
    history.replaceState(null, '', `#we-${nrKurz(A.w)}/grundriss`);
  }

  async function schliesse() {
    if (!A.offen || A.busy) return;
    A.busy = true;
    await blende(anSchwarz, true, ruhig ? 100 : 200);
    await blende(seitenSchwarz, true, 0);
    an.hidden = true; A.offen = false; document.documentElement.classList.remove('gesperrt');
    await blende(anSchwarz, false, 0);
    if (A.w && finder.getBoundingClientRect().bottom > 0) fassadeZeichnen();
    await blende(seitenSchwarz, false, ruhig ? 120 : 320);
    A.busy = false;
    if (A.ausloeser && document.contains(A.ausloeser)) A.ausloeser.focus({ preventScroll: true });
    if (A.w) history.replaceState(null, '', '#we-' + nrKurz(A.w));
  }

  $('#anZu').addEventListener('click', schliesse);
  $('#anZurueck').addEventListener('click', () => (A.modus === 'plan' ? schliesse() : zuPlan()));
  tabs.addEventListener('click', e => { const b = e.target.closest('button'); if (b) b.dataset.muster ? zuMuster() : zuRaum(b.dataset.raum); });
  punkte.addEventListener('click', e => { const b = e.target.closest('.punkt.foto'); if (b) zuRaum(b.dataset.raum); });
  info.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.raum) return zuRaum(b.dataset.raum);
    if (b.dataset.tat === 'muster') return zuMuster();
    if (b.dataset.tat === 'zu') return schliesse();
    if (b.dataset.tat === 'anfrage') { const nr = A.w.nr; schliesse().then(() => anfrage(nr)); }
  });
  addEventListener('keydown', e => {
    if (!A.offen) return;
    if (e.key === 'Escape') { e.preventDefault(); A.modus === 'raum' ? zuPlan() : schliesse(); }
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      const ids = [''].concat(fotoRaeume(A.w).map(r => r.id)), i = ids.indexOf(A.modus === 'plan' ? '' : A.raum);
      zuRaum(ids[(i + (e.key === 'ArrowRight' ? 1 : ids.length - 1)) % ids.length]);
    }
    if (e.key === 'Tab') {   // Fokus im Vollbild halten
      const f = $$('button, a[href]', an).filter(x => x.offsetParent !== null);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  });

  // Querformat-Foto am Handy hochkant: seitlich wischen zum Umsehen
  function ueberstand() {
    const r = foto.getBoundingClientRect(), nw = foto.naturalWidth || 1920, nh = foto.naturalHeight || 1080;
    return Math.max(0, r.height * nw / nh - r.width);
  }
  function wischHinweis() {
    const u = ueberstand(), weit = u > raumEl.getBoundingClientRect().width * 0.3; raumEl.classList.toggle('zieh', weit);
    if (weit && !A.wischGezeigt) {
      A.wischGezeigt = true;
      const h = document.createElement('div'); h.className = 'an-wisch'; h.textContent = '← Wischen zum Umsehen →'; raumEl.appendChild(h);
      setTimeout(() => { h.style.opacity = '0'; setTimeout(() => h.remove(), 500); }, 2600);
    }
  }
  let zug = null;
  raumEl.addEventListener('pointerdown', e => { const u = ueberstand(); if (raumEl.classList.contains('zieh')) zug = { x: e.clientX, start: A.fotoX, u }; });
  addEventListener('pointermove', e => {
    if (!zug) return;
    A.fotoX = Math.min(1, Math.max(0, zug.start - (e.clientX - zug.x) / zug.u));
    raumEl.style.setProperty('--x', (A.fotoX * 100).toFixed(1) + '%');
  });
  addEventListener('pointerup', () => { zug = null; });
  addEventListener('pointercancel', () => { zug = null; });

  // =====================================================================
  // Wohnungstypen (aus denselben Daten)
  // =====================================================================
  (() => {
    const gruppen = [['A', ['A', 'A*']], ['B', ['B']], ['C', ['C']], ['P', ['P']]];
    $('#typenReihe').innerHTML = gruppen.map(([k, ts]) => {
      const t = typ(k), alle = W.filter(w => ts.includes(w.typ)), fr = alle.filter(w => w.status === 'frei');
      const ab = fr.length ? 'ab ' + euro(Math.min(...fr.map(w => w.preis))) : 'derzeit nichts frei';
      // zeigt den Grundriss an einer freien Wohnung dieses Typs (sonst an der Vorlage)
      const zeige = (fr.find(w => w.nr === t.grundriss.vorlage) || fr.find(w => w.typ === k) || fr[0] || { nr: t.grundriss.vorlage }).nr;
      const fotos = t.raeume.filter(r => r.foto).length;
      const kopfbild = `<button class="typ-bild" data-plan="${zeige}"><img src="${t.grundriss.klein}" alt="Grundriss in 3D von ${t.name}" loading="lazy" decoding="async" width="720" height="450"><span>${fotos ? `Grundriss und ${fotos} Raumfotos` : 'Grundriss in 3D ansehen'}</span></button>`;
      return `<article class="typ">${kopfbild}
        <p class="typ-zimmer">${t.titel}</p>
        <h3>${ts.map(x => 'Typ ' + x).join(' und ')}</h3>
        <p class="typ-meta">${qm(t.flaeche)} · ${t.lage}${k === 'A' ? ' · A* ist gespiegelt' : ''}</p>
        <p class="typ-preis">${ab}</p>
        <ul class="typ-raeume">${t.raeume.map(r => `<li><span>${r.name}</span><b>${qm(r.qm)}</b></li>`).join('')}${t.extra ? `<li class="typ-extra">${t.extra}</li>` : ''}</ul>
        <p class="typ-frei">${fr.length ? 'Frei: ' + fr.map(w => `<button data-wahl="${w.nr}">${w.nr}</button>`).join('') : 'Alle Wohnungen dieses Typs sind vergeben.'}</p>
      </article>`;
    }).join('');
    $('#typenReihe').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.plan) return oeffne(b.dataset.plan, 'plan', b);
      if (b.dataset.wahl) { finder.scrollIntoView({ behavior: ruhig ? 'auto' : 'smooth' }); setTimeout(() => waehle(b.dataset.wahl, 'liste'), ruhig ? 0 : 450); }
    });
  })();

  // =====================================================================
  // Anfrage als Vorführung: Wohnung vorausgefüllt; nach „Anfrage senden“ erscheint, was beim Vertrieb ankäme.
  // Es wird nichts gesendet oder gespeichert: kein mailto, kein fetch, kein tel:-Link.
  // =====================================================================
  const form = $('#formular'), auswahl = $('#formWohnung'), bezug = $('#formBezug'), fehler = $('#formFehler'), eingang = $('#eingang');
  auswahl.insertAdjacentHTML('beforeend', W.map(w =>
    `<option value="${w.nr}"${w.status === 'verkauft' ? ' disabled' : ''}>${w.nr} · ${w.zimmer} Zi.${w.status === 'frei' ? '' : ' (' + STATUS[w.status] + ')'}</option>`).join(''));
  const wohnungZeile = w => `${w.nr} · ${w.zimmer} Zimmer · ${etageLang(w)} · ${w.status === 'frei' ? euro(w.preis) : STATUS[w.status]}`;
  function bezugSetzen() {
    const w = wohnung(auswahl.value);
    bezug.textContent = w ? 'Ihre Anfrage zu ' + wohnungZeile(w) : 'Ihre Anfrage';
  }
  auswahl.addEventListener('change', bezugSetzen);

  function formularZeigen() { eingang.hidden = true; eingang.innerHTML = ''; form.hidden = false; $('#kontakt').classList.remove('mit-eingang'); }
  function anfrage(nr) {
    const w = wohnung(nr);
    formularZeigen();
    if (w && w.status !== 'verkauft') auswahl.value = w.nr;
    bezugSetzen();
    $('#kontakt').scrollIntoView({ behavior: ruhig ? 'auto' : 'smooth', block: 'start' });
    form.classList.remove('blink'); void form.offsetWidth; form.classList.add('blink');
    setTimeout(() => form.elements.name.focus({ preventScroll: true }), ruhig ? 0 : 600);
  }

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

  // Zeigt nur an, was beim Vertrieb ankäme. Alle Eingaben werden maskiert und nur auf dieser Seite angezeigt.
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
        <p class="eingang-quelle">über die Projektseite FELDKANTE</p>
      </article>
      <p class="eingang-satz">So landet jede Anfrage bei Ihrem Vertrieb – mit Wohnung.</p>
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
  karteLeer();
  filterAnwenden();
  fassadeZeichnen();
  bezugSetzen();
  let rz; addEventListener('resize', () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(() => { fassadeZeichnen(); if (A.offen) { planBauen(); flaechenMessen(); if (A.modus === 'raum') { fotoSetzen(A.raum); wischHinweis(); } } }); });
  gestapelt.addEventListener('change', () => { if (S.gewaehlt) karteZeigen(wohnung(S.gewaehlt)); else karteLeer(); });

  // Direktlinks: #we-08, #we-08/grundriss, #we-08/wohnen – beim Laden UND wenn sich die Adresse ändert
  // (Zurück-Taste, angeklickter Direktlink bei offener Ansicht; 02.01.2027). replaceState löst kein hashchange aus.
  async function nachHash(erst) {
    if (A.busy) { setTimeout(() => nachHash(erst), 120); return; }
    const zielHash = location.hash;
    const zu = async () => { await schliesse(); history.replaceState(null, '', zielHash || location.pathname + location.search); };   // Schließen schreibt sonst die alte Adresse zurück
    const m = location.hash.match(/^#we-(\d{2})(?:\/(\w+))?$/);
    const w = m ? wohnung(m[1]) : null;
    if (w && m[2] && hatPlan(w)) {
      const ziel = m[2] === 'grundriss' ? 'plan' : m[2];
      if (A.offen && A.w && A.w.nr === w.nr) {
        if (ziel === 'plan') { if (A.modus !== 'plan') zuPlan(); }
        else if (A.modus !== 'raum' || A.raum !== ziel) zuRaum(ziel);
        return;
      }
      if (A.offen) await zu();
      waehle(w.nr); setTimeout(() => oeffne(w.nr, ziel), erst ? 300 : 0);
    } else if (w) {
      if (A.offen) await zu();
      waehle(w.nr); setTimeout(() => finder.scrollIntoView(), 50);
    } else if (!erst && A.offen) await zu();
  }
  nachHash(true);
  addEventListener('hashchange', () => nachHash(false));

  window.FK = {
    daten: D, zustand: S, vollbild: A,
    waehle: nr => waehle(nr), abwaehlen, ansicht: setzeAnsicht,
    oeffne: (nr, ziel) => oeffne(nr, ziel), raum: id => zuRaum(id), plan: zuPlan, schliesse,
    filter: f => { Object.assign(S.filter, f); $$('.filter-gruppe').forEach(g => $$('button', g).forEach(b => b.setAttribute('aria-pressed', b.dataset.wert === String(S.filter[g.dataset.filter] ?? '')))); $('#nurFrei').checked = !!S.filter.frei; filterAnwenden(); },
    anfrage, pruefen, eingangZeigen, formularZeigen,
  };
})();
