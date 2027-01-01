// AHORNZEILE: die EINE Datenquelle für Liste, Karten, Ebenen, Haustypen und Anfrage.
// Musterprojekt von Neubaublick. Projekt, Bauträger, Preise und Verfügbarkeiten sind frei erfunden.
// Zahlen aus website/recherche/drei-beispiele-2026-12-31.md, Abschnitt 5 (Stand 01.01.2027, Haustiefe 11,5 m).
// Wohnfläche nach WoFlV: Terrasse und Dachterrasse zu einem Viertel, die offene Treppe zählt nicht mit.
// €/m² wird aus Preis und Fläche gerechnet, nicht gespeichert.
//
// Felder für spätere Bilder sind angelegt und bewusst leer (null), bis Raumbilder und Grundrisse freigegeben sind:
//   reihe.bild / haeuser[].umriss  → Straßenansicht und Vogelperspektive, Häuser als senkrechte Streifen
//   typen[x].grundriss             → Haus in 3D mit drei Ebenen (EG, OG, SG) und Treppe; gespiegelte Häuser über gleichWie
//   typen[x].raeume[].foto         → Raumbild je Raum (Format wie bei FELDKANTE: { quer, hoch, x })

window.AHORNZEILE = {
  projekt: {
    name: 'AHORNZEILE',
    bautraeger: 'Halmkamp Wohnbau GmbH',
    adresse: 'Musterweg 1–15 (ungerade), Musterstadt-Süd',
    spruch: 'Acht Häuser. Acht Gärten.',
    baubeginn: 'Frühjahr 2027',
    bezug: 'Sommer 2028',
    carport: 13900,
    preisstand: '31.12.2026',
    neubaublick: 'https://neubaublick.de/#anfrage',
  },

  status: { frei: 'frei', reserviert: 'reserviert', verkauft: 'verkauft' },

  reihe: { bild: null },   // später: Straßenansicht der vorderen Reihe und Vogelperspektive beider Reihen

  reihen: {
    Nord: { name: 'Reihe Nord' },
    Süd: { name: 'Reihe Süd' },
  },

  ebenen: { EG: 'Erdgeschoss', OG: 'Obergeschoss', SG: 'Staffelgeschoss' },

  // Haustypen mit Räumen je Ebene (m² = Sollflächen aus dem Konzept, Summe = Wohnfläche). fenster: Fenster / Ausblick laut Konzept.
  typen: {
    M: {
      titel: 'Mittelhaus', name: 'Typ M', zimmer: 5, flaeche: 133.9, masse: '6,0 × 11,5 m',
      lage: 'Fenster zur Straße und zum Garten',
      raeume: [
        { ebene: 'EG', id: 'diele', name: 'Diele mit Garderobe', qm: 5.8, fenster: 'Straße, Haustür mit Glaseinsatz', foto: null },
        { ebene: 'EG', id: 'wc', name: 'Gäste-WC', qm: 2.1, fenster: 'kleines Fenster zur Straße', foto: null },
        { ebene: 'EG', id: 'hwr', name: 'Hauswirtschaft / Technik', qm: 4.6, fenster: '–', foto: null },
        { ebene: 'EG', id: 'wohnen', name: 'Wohnen, Essen, Kochen', qm: 36.2, fenster: 'Garten: bodentiefe Fensterfront mit Terrassentür', foto: null },
        { ebene: 'EG', id: 'terrasse', name: 'Terrasse (¼ von 16 m²)', qm: 4.0, fenster: 'Süd-West, Garten', aussen: true },
        { ebene: 'OG', id: 'flur', name: 'Flur', qm: 5.2, fenster: '–', foto: null },
        { ebene: 'OG', id: 'eltern', name: 'Eltern', qm: 14.8, fenster: 'Garten', foto: null },
        { ebene: 'OG', id: 'kind1', name: 'Kind 1', qm: 11.6, fenster: 'Straße', foto: null },
        { ebene: 'OG', id: 'kind2', name: 'Kind 2', qm: 10.9, fenster: 'Straße', foto: null },
        { ebene: 'OG', id: 'bad', name: 'Bad', qm: 8.4, fenster: 'Fenster, Wanne und bodengleiche Dusche', foto: null },
        { ebene: 'SG', id: 'studio', name: 'Studio / Arbeiten', qm: 18.6, fenster: 'bodentief zur Dachterrasse, Blick über die Gärten', foto: null },
        { ebene: 'SG', id: 'duschbad', name: 'Duschbad', qm: 4.4, fenster: '–', foto: null },
        { ebene: 'SG', id: 'abstell', name: 'Abstellraum', qm: 2.8, fenster: '–', foto: null },
        { ebene: 'SG', id: 'dachterrasse', name: 'Dachterrasse (¼ von 18 m²)', qm: 4.5, fenster: 'Süd-West', aussen: true },
      ],
      grundriss: null,
    },
    // Häuser 2–3 und 6–7 sind gespiegelte Paare: Haus 3 und Haus 7 sind Haus 2 bzw. 6 gespiegelt.
    'M*': { gleichWie: 'M', name: 'Typ M*', gespiegelt: true, hinweis: 'Mittelhaus gespiegelt' },
    E: {
      titel: 'Endhaus', name: 'Typ E', zimmer: 5, flaeche: 144.1, masse: '6,6 × 11,5 m',
      lage: 'breiter, mit Fenstern im Giebel und seitlichem Garten',
      raeume: [
        { ebene: 'EG', id: 'diele', name: 'Diele mit Garderobe', qm: 6.0, fenster: 'Straße, Haustür mit Glaseinsatz', foto: null },
        { ebene: 'EG', id: 'wc', name: 'Gäste-WC', qm: 2.2, fenster: 'kleines Fenster zur Straße', foto: null },
        { ebene: 'EG', id: 'hwr', name: 'Hauswirtschaft / Technik', qm: 4.8, fenster: '–', foto: null },
        { ebene: 'EG', id: 'wohnen', name: 'Wohnen, Essen, Kochen', qm: 40.4, fenster: 'Garten: bodentiefe Fensterfront, zusätzlich Fenster seitlich', foto: null },
        { ebene: 'EG', id: 'terrasse', name: 'Terrasse (¼ von 16 m²)', qm: 4.0, fenster: 'Süd-West, Garten', aussen: true },
        { ebene: 'OG', id: 'flur', name: 'Flur', qm: 5.6, fenster: '–', foto: null },
        { ebene: 'OG', id: 'eltern', name: 'Eltern', qm: 16.0, fenster: 'Garten', foto: null },
        { ebene: 'OG', id: 'kind1', name: 'Kind 1', qm: 12.4, fenster: 'Fenster im Giebel', foto: null },
        { ebene: 'OG', id: 'kind2', name: 'Kind 2', qm: 11.8, fenster: 'Straße', foto: null },
        { ebene: 'OG', id: 'bad', name: 'Bad', qm: 8.8, fenster: 'Fenster, Wanne und bodengleiche Dusche', foto: null },
        { ebene: 'SG', id: 'studio', name: 'Studio / Arbeiten', qm: 20.2, fenster: 'bodentief zur Dachterrasse, zusätzlich Fenster seitlich', foto: null },
        { ebene: 'SG', id: 'duschbad', name: 'Duschbad', qm: 4.6, fenster: '–', foto: null },
        { ebene: 'SG', id: 'abstell', name: 'Abstellraum', qm: 2.8, fenster: '–', foto: null },
        { ebene: 'SG', id: 'dachterrasse', name: 'Dachterrasse (¼ von 18 m²)', qm: 4.5, fenster: 'Süd-West', aussen: true },
      ],
      grundriss: null,
    },
  },

  // 8 Häuser in zwei Reihen. Grundstück und Garten laut Hausliste 5.3.
  haeuser: [
    { nr: 'Haus 1', n: 1, reihe: 'Nord', typ: 'E', zimmer: 5, flaeche: 144.1, grundstueck: 318, garten: 'Süd-West, seitlich', status: 'verkauft', preis: 623900, umriss: null, foto: null },
    { nr: 'Haus 2', n: 2, reihe: 'Nord', typ: 'M', zimmer: 5, flaeche: 133.9, grundstueck: 196, garten: 'Süd-West', status: 'frei', preis: 562900, umriss: null, foto: null },
    { nr: 'Haus 3', n: 3, reihe: 'Nord', typ: 'M*', zimmer: 5, flaeche: 133.9, grundstueck: 194, garten: 'Süd-West', status: 'reserviert', preis: 561900, umriss: null, foto: null },
    { nr: 'Haus 4', n: 4, reihe: 'Nord', typ: 'E', zimmer: 5, flaeche: 144.1, grundstueck: 302, garten: 'Süd-West, seitlich', status: 'verkauft', preis: 619900, umriss: null, foto: null },
    { nr: 'Haus 5', n: 5, reihe: 'Süd', typ: 'E', zimmer: 5, flaeche: 144.1, grundstueck: 334, garten: 'Süd-West, seitlich', status: 'frei', preis: 627900, umriss: null, foto: null },
    { nr: 'Haus 6', n: 6, reihe: 'Süd', typ: 'M', zimmer: 5, flaeche: 133.9, grundstueck: 205, garten: 'Süd-West', status: 'frei', preis: 564900, umriss: null, foto: null },
    { nr: 'Haus 7', n: 7, reihe: 'Süd', typ: 'M*', zimmer: 5, flaeche: 133.9, grundstueck: 201, garten: 'Süd-West', status: 'verkauft', preis: 563900, umriss: null, foto: null },
    { nr: 'Haus 8', n: 8, reihe: 'Süd', typ: 'E', zimmer: 5, flaeche: 144.1, grundstueck: 296, garten: 'Süd-West, seitlich', status: 'frei', preis: 618900, umriss: null, foto: null },
  ],
};
