// FELDKANTE: die EINE Datenquelle für Fassade, Liste, Karten, Grundriss, Typen und Anfrage.
// Musterprojekt von Neubaublick. Projekt, Bauträger, Preise und Verfügbarkeiten sind frei erfunden.
// Wohnfläche nach WoFlV, Balkon/Terrasse zu einem Viertel angerechnet. €/m² wird aus Preis und Fläche gerechnet, nicht gespeichert.
// umriss: Wohnungs-Umriss auf der Südansicht (img/fassade-quer.webp?v=fee46e28 bzw. fassade-hoch.webp), Koordinaten 0–1 ab oben links,
// übernommen aus raeume3d/renders/aussen/v2-quer-wohnungen.json und v2-hoch-wohnungen.json (31.12.2026).

window.FELDKANTE = {
  projekt: {
    name: 'FELDKANTE',
    bautraeger: 'Sohlberg Wohnbau GmbH',
    adresse: 'Musterstraße 24, Musterstadt',
    spruch: 'Stadtnah wohnen. Mit Blick ins Feld.',
    baubeginn: 'Frühjahr 2027',
    bezug: 'Herbst 2028',
    stellplatz: 27500,
    preisstand: '31.12.2026',
    neubaublick: 'https://neubaublick.de/#anfrage',
  },

  status: { frei: 'frei', reserviert: 'reserviert', verkauft: 'verkauft' },

  // Bilder der Südansicht mit Größe in Pixeln (für den Ausschnitt um das Haus)
  fassade: {
    quer: { bild: 'img/fassade-quer.webp?v=fee46e28', b: 1920, h: 1080 },
    hoch: { bild: 'img/fassade-hoch.webp?v=0b20228f', b: 1080, h: 1350 },
  },

  // Grundrisse in 3D (Puppenhaus) je Typ, Raumpunkte aus raeume3d/renders/grundriss_typ_<x>_punkte.json (Raummitten 0–1 je Format).
  // Angezeigte Flächen = Sollflächen aus dem Konzept (Summe = Wohnfläche). lage: Schild am Punkt (u unter, o über, l links, r rechts).
  // Raumfotos (foto) gibt es bisher nur für Typ B. hoch = Hochformat fürs Handy (raum-<name>-hoch.webp); solange null, zeigt das Handy
  // das Querformat als wischbares Band, x = Bildausschnitt dafür.
  typen: {
    A: {
      titel: '2 Zimmer', name: 'Typ A', zimmer: 2, flaeche: 56.4, lage: 'mittig, nur nach Süden',
      raeume: [
        { id: 'wohnen', name: 'Wohnen, Essen, Kochen', kurz: 'Wohnen', qm: 26.5 }, { id: 'schlafen', name: 'Schlafen', qm: 13.8 },
        { id: 'diele', name: 'Diele', qm: 6.2 }, { id: 'bad', name: 'Duschbad', qm: 5.5 }, { id: 'abstell', name: 'Abstellraum', qm: 1.9 },
        { name: 'Balkon bzw. Terrasse (¼)', qm: 2.5 },
      ],
      grundriss: {
        quer: { bild: 'img/grundriss-a-quer.webp?v=170c4202', b: 1600, h: 1000, punkte: { wohnen: [0.4621, 0.541], schlafen: [0.3584, 0.3366], diele: [0.6166, 0.3451], bad: [0.6205, 0.2525], abstell: [0.8097, 0.3157] }, lage: {} },
        hoch: { bild: 'img/grundriss-a-hoch.webp?v=c18b1f08', b: 1080, h: 1350, punkte: { wohnen: [0.607, 0.446], schlafen: [0.3193, 0.4616], diele: [0.5248, 0.2609], bad: [0.4387, 0.2243], abstell: [0.6219, 0.1233] }, lage: { bad: [-0.24, -0.03] } },
        klein: 'img/grundriss-a-klein.webp?v=0a55a76e',
        vorlage: 'WE 06',
      },
    },
    'A*': { gleichWie: 'A', name: 'Typ A*', gespiegelt: true, hinweis: 'Typ A gespiegelt' },
    B: {
      titel: '3 Zimmer', name: 'Typ B', zimmer: 3, flaeche: 79.2, lage: 'Ost-Ecke, Süd und Ost über Eck',
      raeume: [
        { id: 'diele', name: 'Diele', qm: 8.3, foto: { quer: 'img/raum-diele.webp?v=34f7f87b', hoch: null /* folgt: img/raum-diele-hoch.webp */, x: 0.5 } },
        { id: 'wohnen', name: 'Wohnen, Essen, Kochen', kurz: 'Wohnen', qm: 32.4,
          foto: { quer: 'img/raum-wohnen.webp?v=30c2afc1', hoch: 'img/raum-wohnen-hoch.webp?v=8fd88026', x: 0.5 } },
        { id: 'schlafen', name: 'Schlafen', qm: 14.6, foto: { quer: 'img/raum-schlafen.webp?v=038b3f83', hoch: null /* folgt: img/raum-schlafen-hoch.webp */, x: 0.47 } },
        { id: 'zimmer2', name: 'Zimmer 2', qm: 11.4, foto: { quer: 'img/raum-zimmer2.webp?v=c1494b62', hoch: null /* folgt: img/raum-zimmer2-hoch.webp */, x: 0.55 } },
        { id: 'bad', name: 'Bad', qm: 7.2, foto: { quer: 'img/raum-bad.webp?v=9d72f699', hoch: null /* folgt: img/raum-bad-hoch.webp */, x: 0.56 } },
        { id: 'abstell', name: 'Abstellraum', qm: 2.3, foto: { quer: 'img/raum-abstell.webp?v=216094c2', hoch: null /* folgt: img/raum-abstell-hoch.webp */, x: 0.5 } },
        { name: 'Balkon bzw. Terrasse (¼)', qm: 3.0 },
      ],
      start: 'wohnen',   // „Räume ansehen“ beginnt hier
      // Puppenhaus von WE 08; Raumpunkte aus raeume3d/renders/grundriss_typ_b_punkte.json
      grundriss: {
        quer: { bild: 'img/grundriss-b-quer.webp?v=fea91d93', b: 1600, h: 1000,
          punkte: { wohnen: [0.3022, 0.3821], diele: [0.596, 0.342], schlafen: [0.5905, 0.5031], zimmer2: [0.72, 0.1681], bad: [0.8114, 0.4624], abstell: [0.8049, 0.3055] }, lage: {} },
        hoch: { bild: 'img/grundriss-b-hoch.webp?v=f6c478cd', b: 1080, h: 1350,
          punkte: { wohnen: [0.4283, 0.5325], diele: [0.5908, 0.2967], schlafen: [0.7252, 0.3532], zimmer2: [0.5159, 0.1568], bad: [0.8073, 0.2015], abstell: [0.6811, 0.1537] },
          lage: { zimmer2: 'l', diele: 'u', abstell: [-0.02, -0.117], bad: 'o', schlafen: 'r' } },
        klein: 'img/grundriss-b-klein.webp?v=eeaca683',
        vorlage: 'WE 08',
      },
    },
    C: {
      titel: '4 Zimmer', name: 'Typ C', zimmer: 4, flaeche: 95.6, lage: 'West-Ecke, Süd und West, Abendsonne',
      raeume: [
        { id: 'wohnen', name: 'Wohnen, Essen, Kochen', kurz: 'Wohnen', qm: 34.8 }, { id: 'eltern', name: 'Eltern', qm: 14.2 },
        { id: 'kind1', name: 'Kind 1', qm: 10.8 }, { id: 'kind2', name: 'Kind 2', qm: 10.6 }, { id: 'diele', name: 'Diele', qm: 9.8 },
        { id: 'bad', name: 'Bad', qm: 7.4 }, { id: 'wc', name: 'Gäste-WC', qm: 2.4 }, { id: 'abstell', name: 'Abstellraum', qm: 2.2 },
        { name: 'Balkon bzw. Terrasse (¼)', qm: 3.4 },
      ],
      grundriss: {
        quer: { bild: 'img/grundriss-c-quer.webp?v=e1a00da2', b: 1600, h: 1000, punkte: { wohnen: [0.2835, 0.4517], eltern: [0.4788, 0.3099], diele: [0.6072, 0.4444], wc: [0.4764, 0.6508], abstell: [0.5568, 0.6357], kind1: [0.7118, 0.2106], kind2: [0.7504, 0.4027], bad: [0.7879, 0.5892] }, lage: { abstell: [0.02, 0.1] } },
        hoch: { bild: 'img/grundriss-c-hoch.webp?v=9e8f8adc', b: 1080, h: 1350, punkte: { wohnen: [0.5064, 0.5839], eltern: [0.5076, 0.4254], diele: [0.6714, 0.3899], wc: [0.7493, 0.5147], abstell: [0.7751, 0.4661], kind1: [0.5597, 0.2691], kind2: [0.7099, 0.3046], bad: [0.8422, 0.3358] }, lage: { abstell: [0.125, -0.03] } },
        klein: 'img/grundriss-c-klein.webp?v=f7411202',
        vorlage: 'WE 05',
      },
    },
    P: {
      titel: 'Penthouse', name: 'Typ P', zimmer: 3, flaeche: 127.4, lage: 'Staffelgeschoss, rundum Dachterrasse',
      // Räume 105,0 m² + ¼ von 89,6 m² Holzdeck = 127,4 m² (raeume3d/renders/grundriss_typ_p_punkte.json, kennzahlen)
      raeume: [
        { id: 'wohnen', name: 'Wohnen, Essen, Kochen', kurz: 'Wohnen', qm: 44.1 }, { id: 'schlafen', name: 'Schlafen', qm: 18.8 },
        { id: 'bad', name: 'Bad en suite', qm: 13.5 }, { id: 'arbeiten', name: 'Arbeiten / Gast', qm: 10.8 }, { id: 'entree', name: 'Entrée', qm: 8.8 },
        { id: 'flur', name: 'Flur', qm: 5.6 }, { id: 'gaestebad', name: 'Gäste-Duschbad', qm: 3.4 },
        { name: 'Dachterrasse (¼)', qm: 22.4 },
      ],
      extra: 'Technikraum 4,7 m² (keine Wohnfläche)',
      grundriss: {
        // Die Quer-Aufnahme (grundriss-p-quer.webp) zeigt die Wohnung hochkant und klein. Bis eine neue kommt, zeigt der Mac
        // die Hoch-Aufnahme im Ausschnitt (dort liegt die Wohnung quer und füllt das Bild). Neue Quer-Aufnahme: bild/b/h/punkte tauschen, ausschnitt weg.
        quer: { bild: 'img/grundriss-p-hoch.webp?v=4bd3f6b9', b: 1080, h: 1350, ausschnitt: [0.025, 0.225, 0.975, 0.755],
          punkte: { wohnen: [0.4457, 0.4513], schlafen: [0.7422, 0.5142], bad: [0.7958, 0.4076], flur: [0.6942, 0.3968], entree: [0.4587, 0.3374], arbeiten: [0.3814, 0.3029], gaestebad: [0.3426, 0.3537] },
          lage: {} },
        hoch: { bild: 'img/grundriss-p-hoch.webp?v=4bd3f6b9', b: 1080, h: 1350, ausschnitt: [0.025, 0.225, 0.975, 0.755],
          punkte: { wohnen: [0.4457, 0.4513], schlafen: [0.7422, 0.5142], bad: [0.7958, 0.4076], flur: [0.6942, 0.3968], entree: [0.4587, 0.3374], arbeiten: [0.3814, 0.3029], gaestebad: [0.3426, 0.3537] },
          lage: { arbeiten: 'o', gaestebad: [-0.2, -0.06], flur: [0.1, -0.11] } },
        klein: 'img/grundriss-p-klein.webp?v=77e0b171',
        vorlage: 'WE 13',
      },
    },
  },

  wohnungen: [
    { nr: 'WE 01', etage: 'EG', ebene: 0, typ: 'C', lage: 'West-Ecke', zimmer: 4, flaeche: 95.6, aussen: 'Garten ca. 140 m² + Terrasse', status: 'verkauft', preis: 472900,
      umriss: { quer: [[0.2841,0.5847],[0.3372,0.5847],[0.3372,0.7319],[0.093,0.7357],[0.093,0.5949],[0.2523,0.594],[0.2576,0.5857],[0.2836,0.5857]],
                hoch: [[0.2412,0.8026],[0.3273,0.8026],[0.3273,0.8693],[0.0829,0.8693],[0.0829,0.8033],[0.2403,0.8033]] } },
    { nr: 'WE 02', etage: 'EG', ebene: 0, typ: 'A', lage: 'Süd', zimmer: 2, flaeche: 56.4, aussen: 'Garten ca. 70 m² + Terrasse', status: 'frei', preis: 306900,
      umriss: { quer: [[0.3378,0.5847],[0.3628,0.5847],[0.3633,0.5949],[0.5065,0.5931],[0.5065,0.7292],[0.3378,0.7319],[0.3378,0.5857]],
                hoch: [[0.3282,0.8026],[0.4995,0.8033],[0.4995,0.8693],[0.3282,0.8693],[0.3282,0.8033]] } },
    { nr: 'WE 03', etage: 'EG', ebene: 0, typ: 'A*', lage: 'Süd', zimmer: 2, flaeche: 56.4, aussen: 'Garten ca. 75 m² + Terrasse', status: 'reserviert', preis: 306900,
      umriss: { quer: [[0.656,0.581],[0.6737,0.581],[0.6737,0.7264],[0.507,0.7292],[0.507,0.5931],[0.6544,0.5921],[0.6555,0.5819]],
                hoch: [[0.6495,0.8026],[0.6718,0.8026],[0.6718,0.8693],[0.5005,0.8693],[0.5005,0.8033],[0.6486,0.8033]] } },
    { nr: 'WE 04', etage: 'EG', ebene: 0, typ: 'B', lage: 'Ost-Ecke', zimmer: 3, flaeche: 79.2, aussen: 'Garten ca. 120 m² + Terrasse', status: 'verkauft', preis: 403900,
      umriss: { quer: [[0.7492,0.5801],[0.7513,0.5801],[0.7607,0.5884],[0.9075,0.5866],[0.9075,0.7227],[0.6742,0.7264],[0.6742,0.581],[0.7487,0.581]],
                hoch: [[0.6727,0.8026],[0.9171,0.8033],[0.9171,0.8693],[0.6727,0.8693],[0.6727,0.8033]] } },
    { nr: 'WE 05', etage: '1. OG', ebene: 1, typ: 'C', lage: 'West-Ecke', zimmer: 4, flaeche: 95.6, aussen: 'Balkon 13,6 m²', status: 'frei', preis: 482900,
      umriss: { quer: [[0.331,0.4384],[0.3372,0.4384],[0.3372,0.5838],[0.2576,0.5847],[0.2523,0.5931],[0.0331,0.5949],[0.0331,0.5301],[0.0768,0.5069],[0.0925,0.5069],[0.093,0.4431],[0.2529,0.4421],[0.256,0.4394],[0.3305,0.4394]],
                hoch: [[0.0829,0.7359],[0.3273,0.7359],[0.3273,0.8018],[0.0218,0.8026],[0.0218,0.7737],[0.0829,0.7715],[0.0829,0.7367]] } },
    { nr: 'WE 06', etage: '1. OG', ebene: 1, typ: 'A', lage: 'Süd', zimmer: 2, flaeche: 56.4, aussen: 'Balkon 10 m²', status: 'verkauft', preis: 312900,
      umriss: { quer: [[0.3378,0.4384],[0.3628,0.4384],[0.3633,0.4431],[0.5065,0.4421],[0.5065,0.5181],[0.5086,0.5208],[0.5107,0.5273],[0.5107,0.5921],[0.3633,0.594],[0.3628,0.5838],[0.3378,0.5838],[0.3378,0.4394]],
                hoch: [[0.3282,0.7359],[0.4995,0.7359],[0.4995,0.7722],[0.5014,0.773],[0.5014,0.8026],[0.3282,0.8018],[0.3282,0.7367]] } },
    { nr: 'WE 07', etage: '1. OG', ebene: 1, typ: 'A*', lage: 'Süd', zimmer: 2, flaeche: 56.4, aussen: 'Balkon 10 m²', status: 'frei', preis: 312900,
      umriss: { quer: [[0.655,0.4375],[0.6737,0.4375],[0.6737,0.5801],[0.656,0.5801],[0.6544,0.5819],[0.6544,0.5912],[0.5112,0.5921],[0.5112,0.5273],[0.5091,0.5208],[0.507,0.5181],[0.507,0.4421],[0.6544,0.4412],[0.655,0.4384]],
                hoch: [[0.5005,0.7359],[0.6718,0.7359],[0.6718,0.8018],[0.5023,0.8026],[0.5023,0.773],[0.5005,0.7722],[0.5005,0.7367]] } },
    { nr: 'WE 08', etage: '1. OG', ebene: 1, typ: 'B', lage: 'Ost-Ecke', zimmer: 3, flaeche: 79.2, aussen: 'Balkon 12 m²', status: 'frei', preis: 411900,
      umriss: { quer: [[0.7383,0.4366],[0.7534,0.4366],[0.7591,0.4394],[0.9075,0.4394],[0.9081,0.5005],[0.9122,0.5005],[0.9685,0.5227],[0.9685,0.5857],[0.7607,0.5875],[0.7513,0.5792],[0.6742,0.5801],[0.6742,0.4375],[0.7378,0.4375]],
                hoch: [[0.6727,0.7359],[0.9171,0.7359],[0.9171,0.7715],[0.9782,0.7737],[0.9782,0.8026],[0.6727,0.8018],[0.6727,0.7367]] } },
    { nr: 'WE 09', etage: '2. OG', ebene: 2, typ: 'C', lage: 'West-Ecke', zimmer: 4, flaeche: 95.6, aussen: 'Balkon 13,6 m²', status: 'reserviert', preis: 491900,
      umriss: { quer: [[0.093,0.2597],[0.3372,0.2597],[0.3372,0.4375],[0.256,0.4384],[0.2529,0.4412],[0.0331,0.4421],[0.0331,0.3773],[0.0747,0.3708],[0.093,0.3699],[0.093,0.2606]],
                hoch: [[0.0829,0.6537],[0.3273,0.6537],[0.3273,0.7352],[0.0597,0.7359],[0.0218,0.7337],[0.0218,0.7048],[0.0829,0.7041],[0.0829,0.6544]] } },
    { nr: 'WE 10', etage: '2. OG', ebene: 2, typ: 'A', lage: 'Süd', zimmer: 2, flaeche: 56.4, aussen: 'Balkon 10 m²', status: 'verkauft', preis: 318900,
      umriss: { quer: [[0.3378,0.2597],[0.5065,0.2606],[0.5065,0.3745],[0.5107,0.3764],[0.5107,0.4412],[0.3633,0.4421],[0.3628,0.4375],[0.3378,0.4375],[0.3378,0.2606]],
                hoch: [[0.3282,0.6537],[0.4995,0.6537],[0.4995,0.7033],[0.5014,0.7041],[0.5014,0.7344],[0.3282,0.7352],[0.3282,0.6544]] } },
    { nr: 'WE 11', etage: '2. OG', ebene: 2, typ: 'A*', lage: 'Süd', zimmer: 2, flaeche: 56.4, aussen: 'Balkon 10 m²', status: 'frei', preis: 318900,
      umriss: { quer: [[0.507,0.2606],[0.6737,0.2606],[0.6737,0.4366],[0.655,0.4366],[0.6544,0.4403],[0.5112,0.4412],[0.5112,0.3764],[0.5096,0.3745],[0.5065,0.3745],[0.507,0.2616]],
                hoch: [[0.5005,0.6537],[0.6718,0.6537],[0.6718,0.7352],[0.5005,0.7352],[0.5023,0.7344],[0.5023,0.7041],[0.5005,0.7033],[0.5005,0.6544]] } },
    { nr: 'WE 12', etage: '2. OG', ebene: 2, typ: 'B', lage: 'Ost-Ecke', zimmer: 3, flaeche: 79.2, aussen: 'Balkon 12 m²', status: 'verkauft', preis: 419900,
      umriss: { quer: [[0.6742,0.2606],[0.9075,0.2616],[0.9075,0.3681],[0.9148,0.3699],[0.9685,0.3755],[0.9685,0.4375],[0.7591,0.4384],[0.7534,0.4356],[0.6742,0.4366],[0.6742,0.2616]],
                hoch: [[0.6727,0.6537],[0.9171,0.6537],[0.9171,0.7041],[0.9782,0.7048],[0.9782,0.7337],[0.9403,0.7359],[0.6727,0.7352],[0.6727,0.6544]] } },
    { nr: 'WE 13', etage: 'Staffelgeschoss', ebene: 3, typ: 'P', lage: 'rundum', zimmer: 3, flaeche: 127.4, aussen: 'Dachterrasse 90 m²', status: 'frei', preis: 776900,
      umriss: { quer: [[0.2852,0.1255],[0.718,0.1292],[0.718,0.2597],[0.2852,0.2588],[0.2852,0.1264]],
                hoch: [[0.2782,0.5959],[0.7218,0.5959],[0.7218,0.653],[0.2782,0.653],[0.2782,0.5967]] } },
  ],
};
