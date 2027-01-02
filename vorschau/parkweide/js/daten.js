// PARKWEIDE: die EINE Datenquelle für Haus-Auswahl, Liste, Karten, Typen, Penthouses und Anfrage.
// Musterprojekt von Neubaublick. Projekt, Bauträger, Preise und Verfügbarkeiten sind frei erfunden.
// Zahlen aus website/recherche/drei-beispiele-2026-12-31.md, Abschnitt 6 (Stand 01.01.2027).
// Wohnfläche nach WoFlV, Loggia/Terrasse/Dachterrasse zu einem Viertel angerechnet. €/m² wird aus Preis und Fläche gerechnet, nicht gespeichert.
//
// Felder für spätere Bilder sind angelegt und bewusst leer (null), bis Raumbilder und Grundrisse freigegeben sind:
//   quartier.bild / haeuser[x].umriss  → Stufe 1: Vogelperspektive mit 3 anklickbaren Häusern
//   fassade.bild / wohnungen[].umriss  → Stufe 2: Hausansicht mit den Umrissen aller 9 Wohnungen (ein Bild für A, B und C)
//   typen[x].grundriss                 → Grundriss in 3D (Puppenhaus) je Typ, seit 02.01.2027 eingetragen; gespiegelte Typen (3*, G*) zeigen
//                                        das Bild ihres Grundtyps gespiegelt (gleichWie + gespiegelt)
//   typen[x].raeume[].foto             → Raumbild je Raum (Format wie bei FELDKANTE: { quer, hoch, x })

window.PARKWEIDE = {
  projekt: {
    name: 'PARKWEIDE',
    bautraeger: 'Tannauer Projektbau GmbH',
    adresse: 'Am Musterpark 3, 5 und 7, Musterstadt',
    spruch: 'Drei Häuser am Park.',
    baubeginn: 'Sommer 2027',
    bezug: 'ab Ende 2028',
    stellplatz: 29500,
    preisstand: '31.12.2026',
    neubaublick: 'https://neubaublick.de/#anfrage',
  },

  status: { frei: 'frei', reserviert: 'reserviert', verkauft: 'verkauft' },

  // Drei gleich gebaute Stadtvillen, verbunden durch eine gemeinsame Tiefgarage. Preise: A +2 %, B Basis, C −2 %.
  // Hausnummern A = 3, B = 5, C = 7 sind eine Annahme (das Konzept nennt nur „Am Musterpark 3, 5 und 7“).
  haeuser: {
    A: { name: 'Haus A', lage: 'zum Park', adresse: 'Am Musterpark 3', bezug: 'Ende 2028', umriss: null, foto: null },
    B: { name: 'Haus B', lage: 'in der Mitte', adresse: 'Am Musterpark 5', bezug: 'Ende 2028', umriss: null, foto: null },
    C: { name: 'Haus C', lage: 'zur Straße', adresse: 'Am Musterpark 7', bezug: 'Frühjahr 2029', umriss: null, foto: null },
  },

  quartier: { bild: null },   // später: Vogelperspektive des Quartiers
  fassade: { bild: null },    // später: Ansicht eines Hauses mit 9 Wohnungs-Umrissen

  // Wohnungstypen mit Räumen (m² = Sollflächen aus dem Konzept, Summe = Wohnfläche). fenster: Fenster / Ausblick laut Konzept.
  typen: {
    '2': {
      titel: '2 Zimmer', name: 'Typ 2', zimmer: 2, flaeche: 61.2,
      lage: 'Nordseite, Wohnen über Eck nach Nord und Ost, Loggia nach Osten',
      raeume: [
        { id: 'diele', name: 'Diele', qm: 6.8, fenster: '–', foto: null },
        { id: 'wohnen', name: 'Wohnen, Essen, Kochen', kurz: 'Wohnen', qm: 29.8, fenster: 'Ost und Nord, Loggia nach Osten, Blick in die Baumkronen des Parks', foto: null },
        { id: 'schlafen', name: 'Schlafen', qm: 14.2, fenster: 'Nord', foto: null },
        { id: 'bad', name: 'Bad', qm: 6.4, fenster: 'Nord, mit Fenster', foto: null },
        { id: 'abstell', name: 'Abstellraum', qm: 2.0, fenster: '–', foto: null },
        { id: 'loggia', name: 'Loggia (¼ von 8 m²)', plan: 'Loggia', qm: 2.0, voll: 8, fenster: 'Ost', aussen: true },
      ],
      // 3D-Grundriss (Puppenhaus) aus raeume3d/renders/grundriss_parkweide_fuer_daten.js, Raummitten 0–1 je Format
      grundriss: {
        quer: { bild: 'img/grundriss-2-quer.webp?v=7ae4eaa9', b: 1600, h: 1000,
          punkte: { diele: [0.3063, 0.3574], wohnen: [0.6098, 0.5366], schlafen: [0.2017, 0.2473], bad: [0.4346, 0.3651], abstell: [0.3531, 0.2547], loggia: [0.8476, 0.7273] }, lage: {} },
        hoch: { bild: 'img/grundriss-2-hoch.webp?v=d89fcb10', b: 1080, h: 1350,
          punkte: { diele: [0.2883, 0.283], wohnen: [0.5358, 0.5536], schlafen: [0.2365, 0.1696], bad: [0.4288, 0.3527], abstell: [0.3991, 0.2458], loggia: [0.7514, 0.8255] }, lage: {} },
        klein: 'img/grundriss-2-klein.webp?v=abfbe72b',
      },
    },
    '3': {
      titel: '3 Zimmer', name: 'Typ 3', zimmer: 3, flaeche: 84.6,
      lage: 'Südwest-Ecke und Westseite, Eckloggia, Abendsonne',
      raeume: [
        { id: 'diele', name: 'Diele', qm: 8.6, fenster: '–', foto: null },
        { id: 'wohnen', name: 'Wohnen, Essen, Kochen', kurz: 'Wohnen', qm: 34.7, fenster: 'Süd und West über Eck, Eckloggia, Abendsonne, Park', foto: null },
        { id: 'schlafen', name: 'Schlafen', qm: 14.4, fenster: 'West', foto: null },
        { id: 'zimmer2', name: 'Zimmer 2', qm: 11.2, fenster: 'Süd', foto: null },
        { id: 'bad', name: 'Bad', qm: 7.6, fenster: 'innenliegend, Wanne und Dusche', foto: null },
        { id: 'wc', name: 'Gäste-WC', qm: 2.2, fenster: '–', foto: null },
        { id: 'abstell', name: 'Abstellraum', qm: 2.4, fenster: '–', foto: null },
        { id: 'loggia', name: 'Eckloggia (¼ von 14 m²)', plan: 'Eckloggia', qm: 3.5, voll: 14, fenster: 'Süd-West', aussen: true },
      ],
      grundriss: {
        quer: { bild: 'img/grundriss-3-quer.webp?v=ca60c17c', b: 1600, h: 1000,
          punkte: { wohnen: [0.4688, 0.3263], zimmer2: [0.243, 0.6745], diele: [0.5577, 0.5494], bad: [0.4343, 0.7112], schlafen: [0.7206, 0.2235], wc: [0.7725, 0.3958], abstell: [0.7902, 0.4925], loggia: [0.1991, 0.453] }, lage: {} },
        hoch: { bild: 'img/grundriss-3-hoch.webp?v=c1e604c9', b: 1080, h: 1350,
          punkte: { wohnen: [0.4384, 0.4363], zimmer2: [0.741, 0.7354], diele: [0.7033, 0.3913], bad: [0.8293, 0.5354], schlafen: [0.429, 0.1838], wc: [0.6177, 0.1786], abstell: [0.7122, 0.1847], loggia: [0.4059, 0.7938] }, lage: {} },
        klein: 'img/grundriss-3-klein.webp?v=0ffa3bb0',
      },
    },
    '3*': { gleichWie: '3', name: 'Typ 3*', gespiegelt: true, hinweis: 'Typ 3 gespiegelt', lage: 'Südost-Ecke und Ostseite, Eckloggia (Typ 3 gespiegelt)' },
    G: {
      titel: 'Gartenwohnung', name: 'Typ G', zimmer: 4, flaeche: 108.4,
      lage: 'Erdgeschoss West, Terrasse und eigener Garten',
      raeume: [
        { id: 'diele', name: 'Diele', qm: 10.1, fenster: '–', foto: null },
        { id: 'wohnen', name: 'Wohnen, Essen, Kochen', kurz: 'Wohnen', qm: 38.6, fenster: 'Süd und West, Terrasse, eigener Garten, Hecke', foto: null },
        { id: 'eltern', name: 'Eltern', qm: 15.2, fenster: 'Garten', foto: null },
        { id: 'kind1', name: 'Kind 1', qm: 11.4, fenster: 'Hof', foto: null },
        { id: 'kind2', name: 'Kind 2', qm: 11.0, fenster: 'Hof', foto: null },
        { id: 'bad', name: 'Bad', qm: 8.2, fenster: 'mit Fenster', foto: null },
        { id: 'duschbad', name: 'Duschbad', qm: 4.0, fenster: '–', foto: null },
        { id: 'hwr', name: 'Hauswirtschaft', kurz: 'HWR', qm: 4.4, fenster: '–', foto: null },
        { id: 'terrasse', name: 'Terrasse (¼ von 22 m²)', plan: 'Terrasse', qm: 5.5, voll: 22, fenster: 'Süd-West', aussen: true },
      ],
      grundriss: {
        quer: { bild: 'img/grundriss-g-quer.webp?v=e8096e84', b: 1600, h: 1000,
          punkte: { diele: [0.6668, 0.482], wohnen: [0.3988, 0.5443], eltern: [0.5526, 0.3904], kind1: [0.7512, 0.1801], kind2: [0.8307, 0.2866], bad: [0.683, 0.2901], duschbad: [0.6058, 0.278], hwr: [0.6541, 0.379], terrasse: [0.1849, 0.7332] }, lage: {} },
        hoch: { bild: 'img/grundriss-g-hoch.webp?v=46641c14', b: 1080, h: 1350,
          punkte: { diele: [0.7199, 0.3519], wohnen: [0.4723, 0.5435], eltern: [0.5443, 0.3653], kind1: [0.6241, 0.1439], kind2: [0.7663, 0.1624], bad: [0.6204, 0.2388], duschbad: [0.5313, 0.2733], hwr: [0.6446, 0.3028], terrasse: [0.3205, 0.7995] }, lage: {} },
        klein: 'img/grundriss-g-klein.webp?v=f56727b0',
      },
    },
    'G*': { gleichWie: 'G', name: 'Typ G*', gespiegelt: true, hinweis: 'Typ G gespiegelt', lage: 'Erdgeschoss Ost, Terrasse und eigener Garten (Typ G gespiegelt)' },
    PH: {
      titel: 'Penthouse', name: 'Typ PH', zimmer: 4, flaeche: 154.1,
      lage: 'Staffelgeschoss, Dachterrasse Süd, West und halbe Ostseite',
      raeume: [
        { id: 'entree', name: 'Entrée (Aufzug mit Schlüsselschalter)', plan: 'Entrée', kurz: 'Entrée', qm: 11.4, fenster: '–', foto: null },
        { id: 'wohnen', name: 'Wohnen und Essen', kurz: 'Wohnen', qm: 38.4, fenster: 'raumhoch nach Süd und West, über die Baumkronen auf den Park', foto: null },
        { id: 'kueche', name: 'Küche mit Insel (offen)', plan: 'Küche mit Insel', kurz: 'Küche', qm: 14.2, fenster: 'Ost, zur Dachterrasse', foto: null },
        { id: 'eltern', name: 'Eltern-Suite', qm: 18.2, fenster: 'West, Dachterrasse', foto: null },
        { id: 'ankleide', name: 'Ankleide', qm: 6.2, fenster: '–', foto: null },
        { id: 'bad', name: 'Bad en suite', qm: 10.4, fenster: 'Fenster, Wanne, Dusche, Doppelwaschtisch', foto: null },
        { id: 'zimmer2', name: 'Zimmer 2', qm: 12.6, fenster: 'Nord', foto: null },
        { id: 'arbeiten', name: 'Arbeiten', qm: 11.8, fenster: 'Ost', foto: null },
        { id: 'gaestebad', name: 'Gäste-Duschbad', kurz: 'Gäste-Bad', qm: 4.6, fenster: '–', foto: null },
        { id: 'hwr', name: 'Hauswirtschaft', kurz: 'HWR', qm: 4.8, fenster: '–', foto: null },
        { id: 'dachterrasse', name: 'Dachterrasse (¼ von ca. 86 m²)', plan: 'Dachterrasse', qm: 21.5, voll: 86, fenster: 'Süd, West, Ost (Nordseite Gründach mit PV)', aussen: true },
      ],
      // Technik und Abstellraum im Kern sind Hausfläche und bekommen kein Schild.
      // Optional je Format: ausschnitt: [x0, y0, x1, y1] (Anteile 0–1) zeigt nur diesen Teil des Bildes, die Punkte rechnen mit.
      grundriss: {
        quer: { bild: 'img/grundriss-ph-quer.webp?v=d414512d', b: 1600, h: 1000,
          punkte: { entree: [0.6157, 0.4539], wohnen: [0.4052, 0.6021], kueche: [0.6178, 0.7179], eltern: [0.3994, 0.3235], ankleide: [0.3657, 0.442], bad: [0.4287, 0.1798], zimmer2: [0.543, 0.2268], arbeiten: [0.6992, 0.4039], gaestebad: [0.6302, 0.2626], hwr: [0.6608, 0.6043], dachterrasse: [0.4314, 0.8327] }, lage: {} },
        hoch: { bild: 'img/grundriss-ph-hoch.webp?v=afc7fa63', b: 1080, h: 1350,
          punkte: { entree: [0.6401, 0.4812], wohnen: [0.3426, 0.5453], kueche: [0.5977, 0.6573], eltern: [0.3818, 0.3611], ankleide: [0.3191, 0.4339], bad: [0.4436, 0.2707], zimmer2: [0.5838, 0.3186], arbeiten: [0.7591, 0.4611], gaestebad: [0.6921, 0.3557], hwr: [0.6736, 0.5889], dachterrasse: [0.3437, 0.6992] }, lage: {} },
        klein: 'img/grundriss-ph-klein.webp?v=beab2569',
      },
    },
  },

  // 27 Wohnungen, je Haus 9: EG G/G*, 1. und 2. OG je Typ 2, 3, 3*, Staffelgeschoss PH.
  wohnungen: [
    { nr: 'A.01', haus: 'A', etage: 'EG', ebene: 0, typ: 'G', lage: 'West', zimmer: 4, flaeche: 108.4, aussen: 'Garten ca. 190 m²', status: 'verkauft', preis: 591900, umriss: null },
    { nr: 'A.02', haus: 'A', etage: 'EG', ebene: 0, typ: 'G*', lage: 'Ost', zimmer: 4, flaeche: 108.4, aussen: 'Garten ca. 175 m²', status: 'verkauft', preis: 591900, umriss: null },
    { nr: 'A.03', haus: 'A', etage: '1. OG', ebene: 1, typ: '2', lage: 'Nord-Ost', zimmer: 2, flaeche: 61.2, aussen: 'Loggia 8 m²', status: 'verkauft', preis: 358900, umriss: null },
    { nr: 'A.04', haus: 'A', etage: '1. OG', ebene: 1, typ: '3', lage: 'Süd-West', zimmer: 3, flaeche: 84.6, aussen: 'Eckloggia 14 m²', status: 'verkauft', preis: 469900, umriss: null },
    { nr: 'A.05', haus: 'A', etage: '1. OG', ebene: 1, typ: '3*', lage: 'Süd-Ost', zimmer: 3, flaeche: 84.6, aussen: 'Eckloggia 14 m²', status: 'reserviert', preis: 469900, umriss: null },
    { nr: 'A.06', haus: 'A', etage: '2. OG', ebene: 2, typ: '2', lage: 'Nord-Ost', zimmer: 2, flaeche: 61.2, aussen: 'Loggia 8 m²', status: 'verkauft', preis: 364900, umriss: null },
    { nr: 'A.07', haus: 'A', etage: '2. OG', ebene: 2, typ: '3', lage: 'Süd-West', zimmer: 3, flaeche: 84.6, aussen: 'Eckloggia 14 m²', status: 'frei', preis: 478900, umriss: null },
    { nr: 'A.08', haus: 'A', etage: '2. OG', ebene: 2, typ: '3*', lage: 'Süd-Ost', zimmer: 3, flaeche: 84.6, aussen: 'Eckloggia 14 m²', status: 'verkauft', preis: 478900, umriss: null },
    { nr: 'A.09', haus: 'A', etage: 'Staffelgeschoss', ebene: 3, typ: 'PH', lage: 'Süd, West, Ost', zimmer: 4, flaeche: 154.1, aussen: 'Dachterrasse ca. 86 m²', status: 'verkauft', preis: 1052900, umriss: null },

    { nr: 'B.01', haus: 'B', etage: 'EG', ebene: 0, typ: 'G', lage: 'West', zimmer: 4, flaeche: 108.4, aussen: 'Garten ca. 160 m²', status: 'verkauft', preis: 579900, umriss: null },
    { nr: 'B.02', haus: 'B', etage: 'EG', ebene: 0, typ: 'G*', lage: 'Ost', zimmer: 4, flaeche: 108.4, aussen: 'Garten ca. 165 m²', status: 'frei', preis: 579900, umriss: null },
    { nr: 'B.03', haus: 'B', etage: '1. OG', ebene: 1, typ: '2', lage: 'Nord-Ost', zimmer: 2, flaeche: 61.2, aussen: 'Loggia 8 m²', status: 'verkauft', preis: 351900, umriss: null },
    { nr: 'B.04', haus: 'B', etage: '1. OG', ebene: 1, typ: '3', lage: 'Süd-West', zimmer: 3, flaeche: 84.6, aussen: 'Eckloggia 14 m²', status: 'frei', preis: 460900, umriss: null },
    { nr: 'B.05', haus: 'B', etage: '1. OG', ebene: 1, typ: '3*', lage: 'Süd-Ost', zimmer: 3, flaeche: 84.6, aussen: 'Eckloggia 14 m²', status: 'verkauft', preis: 460900, umriss: null },
    { nr: 'B.06', haus: 'B', etage: '2. OG', ebene: 2, typ: '2', lage: 'Nord-Ost', zimmer: 2, flaeche: 61.2, aussen: 'Loggia 8 m²', status: 'reserviert', preis: 357900, umriss: null },
    { nr: 'B.07', haus: 'B', etage: '2. OG', ebene: 2, typ: '3', lage: 'Süd-West', zimmer: 3, flaeche: 84.6, aussen: 'Eckloggia 14 m²', status: 'frei', preis: 469900, umriss: null },
    { nr: 'B.08', haus: 'B', etage: '2. OG', ebene: 2, typ: '3*', lage: 'Süd-Ost', zimmer: 3, flaeche: 84.6, aussen: 'Eckloggia 14 m²', status: 'verkauft', preis: 469900, umriss: null },
    { nr: 'B.09', haus: 'B', etage: 'Staffelgeschoss', ebene: 3, typ: 'PH', lage: 'Süd, West, Ost', zimmer: 4, flaeche: 154.1, aussen: 'Dachterrasse ca. 86 m²', status: 'frei', preis: 1031900, umriss: null },

    { nr: 'C.01', haus: 'C', etage: 'EG', ebene: 0, typ: 'G', lage: 'West', zimmer: 4, flaeche: 108.4, aussen: 'Garten ca. 145 m²', status: 'frei', preis: 567900, umriss: null },
    { nr: 'C.02', haus: 'C', etage: 'EG', ebene: 0, typ: 'G*', lage: 'Ost', zimmer: 4, flaeche: 108.4, aussen: 'Garten ca. 150 m²', status: 'reserviert', preis: 567900, umriss: null },
    { nr: 'C.03', haus: 'C', etage: '1. OG', ebene: 1, typ: '2', lage: 'Nord-Ost', zimmer: 2, flaeche: 61.2, aussen: 'Loggia 8 m²', status: 'frei', preis: 344900, umriss: null },
    { nr: 'C.04', haus: 'C', etage: '1. OG', ebene: 1, typ: '3', lage: 'Süd-West', zimmer: 3, flaeche: 84.6, aussen: 'Eckloggia 14 m²', status: 'frei', preis: 451900, umriss: null },
    { nr: 'C.05', haus: 'C', etage: '1. OG', ebene: 1, typ: '3*', lage: 'Süd-Ost', zimmer: 3, flaeche: 84.6, aussen: 'Eckloggia 14 m²', status: 'verkauft', preis: 451900, umriss: null },
    { nr: 'C.06', haus: 'C', etage: '2. OG', ebene: 2, typ: '2', lage: 'Nord-Ost', zimmer: 2, flaeche: 61.2, aussen: 'Loggia 8 m²', status: 'frei', preis: 350900, umriss: null },
    { nr: 'C.07', haus: 'C', etage: '2. OG', ebene: 2, typ: '3', lage: 'Süd-West', zimmer: 3, flaeche: 84.6, aussen: 'Eckloggia 14 m²', status: 'frei', preis: 459900, umriss: null },
    { nr: 'C.08', haus: 'C', etage: '2. OG', ebene: 2, typ: '3*', lage: 'Süd-Ost', zimmer: 3, flaeche: 84.6, aussen: 'Eckloggia 14 m²', status: 'frei', preis: 459900, umriss: null },
    { nr: 'C.09', haus: 'C', etage: 'Staffelgeschoss', ebene: 3, typ: 'PH', lage: 'Süd, West, Ost', zimmer: 4, flaeche: 154.1, aussen: 'Dachterrasse ca. 86 m²', status: 'frei', preis: 1011900, umriss: null },
  ],
};
