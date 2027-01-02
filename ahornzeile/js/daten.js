// AHORNZEILE: die EINE Datenquelle für Liste, Karten, Ebenen, Haustypen und Anfrage.
// Musterprojekt von Neubaublick. Projekt, Bauträger, Preise und Verfügbarkeiten sind frei erfunden.
// Zahlen aus website/recherche/drei-beispiele-2026-12-31.md, Abschnitt 5 (Stand 01.01.2027, Haustiefe 11,5 m).
// Wohnfläche nach WoFlV: Terrasse und Dachterrasse zu einem Viertel, die offene Treppe zählt nicht mit.
// €/m² wird aus Preis und Fläche gerechnet, nicht gespeichert.
//
// Felder für spätere Bilder sind angelegt und bewusst leer (null), bis Raumbilder und Grundrisse freigegeben sind:
//   reihe.bild / haeuser[].umriss  → Straßenansicht und Vogelperspektive, Häuser als senkrechte Streifen
//   typen[x].grundriss.ebenen      → Grundriss in 3D je Ebene (EG, OG, SG), seit 02.01.2027 eingetragen; gespiegelte Mittelhäuser (M*)
//                                    zeigen das Bild von M gespiegelt (gleichWie + gespiegelt)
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
        { ebene: 'EG', id: 'diele', name: 'Diele mit Garderobe', plan: 'Diele', qm: 5.8, fenster: 'Straße, Haustür mit Glaseinsatz', foto: null },
        { ebene: 'EG', id: 'wc', name: 'Gäste-WC', qm: 2.1, fenster: 'kleines Fenster zur Straße', foto: null },
        { ebene: 'EG', id: 'hwr', name: 'Hauswirtschaft / Technik', plan: 'HWR / Technik', kurz: 'HWR', qm: 4.6, fenster: '–', foto: null },
        { ebene: 'EG', id: 'wohnen', name: 'Wohnen, Essen, Kochen', kurz: 'Wohnen', qm: 36.2, fenster: 'Garten: bodentiefe Fensterfront mit Terrassentür', foto: null },
        { ebene: 'EG', id: 'terrasse', name: 'Terrasse (¼ von 16 m²)', plan: 'Terrasse', qm: 4.0, voll: 16, fenster: 'Süd-West, Garten', aussen: true },
        { ebene: 'OG', id: 'flur', name: 'Flur', qm: 5.2, fenster: '–', foto: null },
        { ebene: 'OG', id: 'eltern', name: 'Eltern', qm: 14.8, fenster: 'Garten', foto: null },
        { ebene: 'OG', id: 'kind1', name: 'Kind 1', qm: 11.6, fenster: 'Straße', foto: null },
        { ebene: 'OG', id: 'kind2', name: 'Kind 2', qm: 10.9, fenster: 'Straße', foto: null },
        { ebene: 'OG', id: 'bad', name: 'Bad', qm: 8.4, fenster: 'Fenster, Wanne und bodengleiche Dusche', foto: null },
        { ebene: 'SG', id: 'studio', name: 'Studio / Arbeiten', kurz: 'Studio', qm: 18.6, fenster: 'bodentief zur Dachterrasse, Blick über die Gärten', foto: null },
        { ebene: 'SG', id: 'duschbad', name: 'Duschbad', qm: 4.4, fenster: '–', foto: null },
        { ebene: 'SG', id: 'abstell', name: 'Abstellraum', qm: 2.8, fenster: '–', foto: null },
        { ebene: 'SG', id: 'dachterrasse', name: 'Dachterrasse (¼ von 18 m²)', plan: 'Dachterrasse', qm: 4.5, voll: 18, fenster: 'Süd-West', aussen: true },
      ],
      // 3D-Grundriss je Ebene (Puppenhaus, gleiche Kamera für EG/OG/SG) aus raeume3d/renders/grundriss_ahornzeile_fuer_daten.js
      grundriss: { ebenen: {
        EG: {
          quer: { bild: 'img/grundriss-m-eg-quer.webp?v=c7625ad5', b: 1600, h: 1000,
            punkte: { diele: [0.8396, 0.5001], wc: [0.8515, 0.3763], hwr: [0.8172, 0.2586], wohnen: [0.4645, 0.4259], terrasse: [0.238, 0.5617] }, lage: {} },
          hoch: { bild: 'img/grundriss-m-eg-hoch.webp?v=a4ef184f', b: 1080, h: 1350,
            punkte: { diele: [0.7397, 0.14], wc: [0.6409, 0.0996], hwr: [0.5241, 0.092], wohnen: [0.5166, 0.4192], terrasse: [0.4842, 0.6988] }, lage: {} },
          klein: 'img/grundriss-m-eg-klein.webp?v=d0bbac5d',
        },
        OG: {
          quer: { bild: 'img/grundriss-m-og-quer.webp?v=b5da240a', b: 1600, h: 1000,
            punkte: { flur: [0.4904, 0.4843], eltern: [0.2101, 0.5958], kind1: [0.7695, 0.4868], kind2: [0.6843, 0.2192], bad: [0.2228, 0.2948] }, lage: {} },
          hoch: { bild: 'img/grundriss-m-og-hoch.webp?v=3af7ae3d', b: 1080, h: 1350,
            punkte: { flur: [0.6395, 0.4034], eltern: [0.6205, 0.6975], kind1: [0.752, 0.1841], kind2: [0.4786, 0.1776], bad: [0.2997, 0.6196] }, lage: {} },
          klein: 'img/grundriss-m-og-klein.webp?v=8c9e6c05',
        },
        SG: {
          quer: { bild: 'img/grundriss-m-sg-quer.webp?v=590caf0a', b: 1600, h: 1000,
            punkte: { studio: [0.6357, 0.5306], duschbad: [0.6016, 0.2484], abstell: [0.6984, 0.2265], dachterrasse: [0.2065, 0.5553] }, lage: {} },
          hoch: { bild: 'img/grundriss-m-sg-hoch.webp?v=0c04ead7', b: 1080, h: 1350,
            punkte: { studio: [0.7402, 0.2948], duschbad: [0.4659, 0.2508], abstell: [0.4922, 0.1688], dachterrasse: [0.4949, 0.7304] }, lage: {} },
          klein: 'img/grundriss-m-sg-klein.webp?v=94b1cbdc',
        },
      } },
    },
    // Häuser 2–3 und 6–7 sind gespiegelte Paare: Haus 3 und Haus 7 sind Haus 2 bzw. 6 gespiegelt.
    'M*': { gleichWie: 'M', name: 'Typ M*', gespiegelt: true, hinweis: 'Mittelhaus gespiegelt' },
    E: {
      titel: 'Endhaus', name: 'Typ E', zimmer: 5, flaeche: 144.1, masse: '6,6 × 11,5 m',
      lage: 'breiter, mit Fenstern im Giebel und seitlichem Garten',
      raeume: [
        { ebene: 'EG', id: 'diele', name: 'Diele mit Garderobe', plan: 'Diele', qm: 6.0, fenster: 'Straße, Haustür mit Glaseinsatz', foto: null },
        { ebene: 'EG', id: 'wc', name: 'Gäste-WC', qm: 2.2, fenster: 'kleines Fenster zur Straße', foto: null },
        { ebene: 'EG', id: 'hwr', name: 'Hauswirtschaft / Technik', plan: 'HWR / Technik', kurz: 'HWR', qm: 4.8, fenster: '–', foto: null },
        { ebene: 'EG', id: 'wohnen', name: 'Wohnen, Essen, Kochen', kurz: 'Wohnen', qm: 40.4, fenster: 'Garten: bodentiefe Fensterfront, zusätzlich Fenster seitlich', foto: null },
        { ebene: 'EG', id: 'terrasse', name: 'Terrasse (¼ von 16 m²)', plan: 'Terrasse', qm: 4.0, voll: 16, fenster: 'Süd-West, Garten', aussen: true },
        { ebene: 'OG', id: 'flur', name: 'Flur', qm: 5.6, fenster: '–', foto: null },
        { ebene: 'OG', id: 'eltern', name: 'Eltern', qm: 16.0, fenster: 'Garten', foto: null },
        { ebene: 'OG', id: 'kind1', name: 'Kind 1', qm: 12.4, fenster: 'Fenster im Giebel', foto: null },
        { ebene: 'OG', id: 'kind2', name: 'Kind 2', qm: 11.8, fenster: 'Straße', foto: null },
        { ebene: 'OG', id: 'bad', name: 'Bad', qm: 8.8, fenster: 'Fenster, Wanne und bodengleiche Dusche', foto: null },
        { ebene: 'SG', id: 'studio', name: 'Studio / Arbeiten', kurz: 'Studio', qm: 20.2, fenster: 'bodentief zur Dachterrasse, zusätzlich Fenster seitlich', foto: null },
        { ebene: 'SG', id: 'duschbad', name: 'Duschbad', qm: 4.6, fenster: '–', foto: null },
        { ebene: 'SG', id: 'abstell', name: 'Abstellraum', qm: 2.8, fenster: '–', foto: null },
        { ebene: 'SG', id: 'dachterrasse', name: 'Dachterrasse (¼ von 18 m²)', plan: 'Dachterrasse', qm: 4.5, voll: 18, fenster: 'Süd-West', aussen: true },
      ],
      // 3D-Grundriss je Ebene (Puppenhaus, gleiche Kamera für EG/OG/SG) aus raeume3d/renders/grundriss_ahornzeile_fuer_daten.js
      grundriss: { ebenen: {
        EG: {
          quer: { bild: 'img/grundriss-e-eg-quer.webp?v=73fc0c3d', b: 1600, h: 1000,
            punkte: { diele: [0.2567, 0.1107], wc: [0.2002, 0.1957], hwr: [0.1711, 0.3225], wohnen: [0.5473, 0.339], terrasse: [0.767, 0.4176] }, lage: {} },
          hoch: { bild: 'img/grundriss-e-eg-hoch.webp?v=ccf68770', b: 1080, h: 1350,
            punkte: { diele: [0.602, 0.1114], wc: [0.4961, 0.0939], hwr: [0.3726, 0.1076], wohnen: [0.5281, 0.4109], terrasse: [0.6196, 0.67] }, lage: {} },
          klein: 'img/grundriss-e-eg-klein.webp?v=0fc7b1f0',
        },
        OG: {
          quer: { bild: 'img/grundriss-e-og-quer.webp?v=028e5403', b: 1600, h: 1000,
            punkte: { flur: [0.5162, 0.4606], eltern: [0.791, 0.5916], kind1: [0.2316, 0.5094], kind2: [0.3239, 0.2051], bad: [0.7804, 0.2657] }, lage: {} },
          hoch: { bild: 'img/grundriss-e-og-hoch.webp?v=f855de44', b: 1080, h: 1350,
            punkte: { flur: [0.3788, 0.401], eltern: [0.3765, 0.6949], kind1: [0.2237, 0.1884], kind2: [0.5318, 0.1779], bad: [0.7272, 0.6135] }, lage: {} },
          klein: 'img/grundriss-e-og-klein.webp?v=2e1dcbd3',
        },
        SG: {
          quer: { bild: 'img/grundriss-e-sg-quer.webp?v=74d81fdc', b: 1600, h: 1000,
            punkte: { studio: [0.3856, 0.5254], duschbad: [0.408, 0.2202], abstell: [0.3128, 0.1988], dachterrasse: [0.7956, 0.537] }, lage: {} },
          hoch: { bild: 'img/grundriss-e-sg-hoch.webp?v=e4b594c5', b: 1080, h: 1350,
            punkte: { studio: [0.2661, 0.308], duschbad: [0.5594, 0.2488], abstell: [0.5325, 0.1676], dachterrasse: [0.5166, 0.7256] }, lage: {} },
          klein: 'img/grundriss-e-sg-klein.webp?v=2e9be4a4',
        },
      } },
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
