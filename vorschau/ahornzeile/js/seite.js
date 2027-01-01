// AHORNZEILE: Seite, Liste mit Filter, Reihenplan, Karte mit Ebenen, Haustypen und Anfrage.
// Alles liest aus window.AHORNZEILE (js/daten.js?v=25c06dd4). Grundrisse in 3D und Raumbilder folgen; bis dahin Raumtabellen je Ebene aus den Daten.
// Testzugang: window.AZ (waehle, abwaehlen, filter, ebene, ansicht, anfrage, pruefen, eingangZeigen, formularZeigen).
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
    const knopf = h.status !== 'verkauft' ? `<button class="knopf knopf-ziegel" data-tat="anfrage">${istFrei ? 'Dieses Haus anfragen' : 'Auf die Warteliste'}</button>` : '';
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
        <p class="k-folgt">Haus in 3D mit allen drei Ebenen und Raumbilder folgen.</p>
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
    if (b.dataset.tat === 'anfrage') return anfrage(S.gewaehlt);
  });

  function zumHaus(nr) {
    finder.scrollIntoView({ behavior: ruhig ? 'auto' : 'smooth' });
    setTimeout(() => waehle(nr), ruhig ? 0 : 450);
  }

  // =====================================================================
  // Zwei Haustypen (aus denselben Daten), Räume aller drei Ebenen
  // =====================================================================
  (() => {
    const gruppen = [['M', ['M', 'M*']], ['E', ['E']]];
    $('#typenReihe').innerHTML = gruppen.map(([k, ts]) => {
      const t = typ(k), alle = W.filter(h => ts.includes(h.typ)), fr = alle.filter(frei);
      const ab = fr.length ? 'ab ' + euro(Math.min(...fr.map(h => h.preis))) : 'derzeit nichts frei';
      const gesp = alle.filter(h => typ(h.typ).gespiegelt).map(h => h.n);
      return `<article class="typ" data-ebene="EG">
        <div class="typ-oben"><div class="typ-kopf"><p class="typ-kicker">${ts.map(x => 'Typ ' + x).join(' und ')}</p><h3>${t.titel}</h3></div>
          <p class="typ-flaeche"><b>${zahl(t.flaeche, 1)}</b> m²<span>${t.zimmer} Zimmer · ${masse(t)}</span></p></div>
        <p class="typ-meta">Häuser ${alle.map(h => h.n).join(', ')}${gesp.length ? ` (${gesp.join(' und ')} gespiegelt)` : ''}<span class="nur-gross"> · ${t.lage}</span></p>
        <p class="typ-preis">${ab}</p>
        <div class="typ-tabs" role="group" aria-label="Ebene">${Object.keys(EBENEN).map(e => `<button data-ebene="${e}" aria-pressed="${e === 'EG'}">${e}</button>`).join('')}</div>
        <div class="typ-ebenen">${Object.keys(EBENEN).map(e => `<div class="typ-ebene" data-ebene="${e}">
          <p class="typ-ebene-name">${EBENEN[e]}<span>${qm(ebenenSumme(t, e))}</span></p>
          <ul class="typ-raeume">${t.raeume.filter(r => r.ebene === e).map(r => `<li class="${r.aussen ? 'aussen' : ''}"><span>${r.name}</span><b>${qm(r.qm)}</b></li>`).join('')}</ul></div>`).join('')}</div>
        <p class="typ-folgt">Grundrisse der drei Ebenen folgen</p>
        <p class="typ-frei">${fr.length ? 'Frei: ' + fr.map(h => `<button data-wahl="${h.nr}">${h.nr}</button>`).join('') : 'Alle Häuser dieses Typs sind vergeben.'}</p>
      </article>`;
    }).join('');
    $('#typenReihe').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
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

  // Direktlinks: #haus-2
  const m = location.hash.match(/^#haus-([1-8])$/);
  if (m) { waehle(m[1]); setTimeout(() => finder.scrollIntoView(), 50); }

  window.AZ = {
    daten: D, zustand: S,
    waehle: nr => waehle(nr), abwaehlen, filter: filterSetzen, ebene: setzeEbene, ansicht: setzeAnsicht,
    anfrage, pruefen, eingangZeigen, formularZeigen,
  };
})();
