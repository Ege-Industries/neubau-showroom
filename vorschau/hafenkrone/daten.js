// Alles Projektspezifische steht hier. Für einen neuen Kunden nur diese Datei austauschen.
// bild: fotorealistisches Raumbild (optional), sonst zeigt die Raumansicht das 3D-Bild.
// blick: [Kamera u, v, Blickziel u, v, Höhe des Blickziels (1.22), Kamerahöhe (1.5)]. Bäder und Ankleiden: Kamera an der Tür, Blick hinein
// (kurzer Weg, keine Kehrtwende) – Standpunkte suchen mit tools/blicksuche.js. weit: halber Bildwinkel in Grad (Standard 39, Bad/Ankleide 46).
// Grundrisse: Räume als Rechtecke [u0, v0, u1, v1] in Metern. u läuft entlang der Längsseite,
// v von der Fensterseite (v = 0) zur Flurseite. Wände, Fenster und Türen entstehen daraus.

window.PROJEKT = {
  name: 'HAFENKRONE',
  ort: 'RHEINAU · MANNHEIM',
  monogramm: 'H',
  // Vorschau 04.11.2026: Grundriss als drehbares 3D-Modell, Räume nur als Fotos (Videos, 360°-Welten und 3D-Raumansicht aus)
  grundriss3d: true, videos: false, welten: false, raum3d: false,
  raumvideos: false,   // Ege 04.11.: „mach einfach die Überblende bei allem“ → Raumwechsel immer über kurzes Schwarz
  startseite: false,
  simpel: true,      // Ege 30.12.: einfaches Live-Beispiel (simpel.js): Rundgang als Film + frei erkunden; auch mit ?simpel
  fuehrung: false,    // Ege 02.12.: geführte Vorschau für Bauträger (fuehrung.js); auch mit ?fuehrung in der Adresse; die Web-Kopie (tools/export-web.sh) schaltet sie fest ein
  turmFoto: true,     // Ege 17.11.: Turm am Anfang als echtes Foto (fotos.js → bilder/turm-foto.jpg, Etagen-Umrisse aus der 3D-Vorlage)
  fotoTypen: ['A'],   // Ege 17.11.: Residenz A mit echten Raumfotos und 3 KI-Clips (Entrée → Wohnen → Hauptschlafzimmer → Hauptbad), alle anderen Typen weiter live in 3D
  nur3d: true,         // Ege 06.11.: erst alles live in 3D (Turm, Grundriss, Räume, Kamerafahrten), danach Genjutsu – false = wieder Fotos   // Drohnen-Startseite (geschichte.js) aus: Ege 04.11. „mach die Seite lieber wie vorher“
  ausblick: 'skyline',   // Blick aus den Fenstern: 'skyline' = Hochhaus-Skyline wie in Dubai (skyline.js), sonst die alte Stadt am Fluss
  // Echtes Panoramafoto vor den Fenstern (panorama.js): aus dem 3D-Rundblick per Higgsfield erzeugt (genjutsu/panorama/).
  // auge = Aufnahmepunkt, gier/neig = Winkelbereich des Fotos in Grad (0 = Blick nach -z, landeinwärts). Gilt für Kamerahöhen ±15 m.
  ausblickFotos: [
    // bis 17.11.: Higgsfield-Panorama aus dem 3D-Rundblick (wirkte für Ege wie ein Spiel), zum Vergleich mit APP.PANO.schalte(0, true)
    // Test 17.11.: echtes Foto (CC0, Business Bay, bilder/ausblick/echt-quelle/HERKUNFT.md), flach, Mitte landeinwärts. Aus, bis Ege entscheidet.
    // seit 17.11.: echtes Foto (CC0, Business Bay) in der Mitte, Seiten von Higgsfield ergänzt (genjutsu/echt/). Wasserlinie bei 55,8 % = -1,8°.
    // seit 17.11. mittags: 3D-Rundblick als Perspektive + echte Fotos (Marina von oben, Business Bay) als Stil, Higgsfield (genjutsu/panorama/A-land-foto2.png)
    // seit 17.11. mittags: volle 360° (genjutsu/panorama/rundum-360.jpg): Landseite mit echter Business-Bay-Skyline, Meerseite mit Strand, Ain Dubai, Atlantis
    // seit 17.11. nachmittags: EIN Higgsfield-Bild aus dem 360°-Render der 3D-Welt + echten Fotos (genjutsu/panorama/welt-360-foto.png),
    // Ränder hinten über 400 px ineinandergeblendet; Horizont bei Zeile 1030 von 2688 → oben 55,9°, unten −90°
    { bild: 'bilder/ausblick/welt360', auge: [0, 62.86, -5], gier: [-180, 180], neig: [-90, 55.9] },
  ],
  nav: ['Wohnungen', 'Penthouse', 'Ausstattung'],
  cta: 'Private Besichtigung',
  ctaKurz: 'Termin',
  hinweis: 'Fahren Sie über eine Etage',
  hinweisTouch: 'Tippen Sie auf eine Etage',
  fussnote: 'Visualisierung. Ausstattung, Möblierung und Ausblick können abweichen.',
  mail: 'vertrieb@hafenkrone.de',
  ausstattung: [
    'Raumhohe Verglasung mit 2,90 m lichter Höhe',
    'Eichenparkett, Naturstein in den Bädern',
    'Küchen mit Kochinsel und Marmorarbeitsplatten',
    'Fußbodenheizung und Kühlung über die Decke',
    'Concierge, Fitness und Dachgarten für alle Bewohner',
  ],
  // Startseite (Vorschau-Aufbau): Hero und Kapitel mit Drohnen-Shots (bilder/drohne/<name>.mp4 und -720.mp4)
  claim: 'Wohnen über dem Rhein.',
  unterzeile: 'Ein Turm aus Glas am Ufer: 30 Residenzen mit raumhoher Verglasung und ein Penthouse mit Dachterrasse und Pool.',
  fakten: [['31', 'Etagen'], ['30', 'Residenzen'], ['1', 'Sky-Penthouse'], ['2028', 'Bezug']],
  geschichte: [
    { video: 'bilder/drohne/fassade', kicker: 'Architektur', titel: 'Glas, Licht und Wasser.', text: 'Raumhohe Fenster mit 2,90 m lichter Höhe holen den Fluss in jede Wohnung. Abends leuchtet der Turm wie eine Laterne am Ufer.' },
    { video: 'bilder/drohne/dach', kicker: 'Sky-Penthouse', titel: 'Die ganze oberste Etage.', text: 'Great Room mit Rundumblick, Hauptsuite mit Spa-Bad und 98 m² Dachterrasse mit Pool. Darüber nur noch der Himmel.', seite: 'rechts' },
    { video: 'bilder/drohne/rueckflug', kicker: 'Das Quartier', titel: 'Am Wasser zu Hause.', text: 'Promenade, Bäume und Cafés vor der Tür, die Innenstadt in wenigen Minuten. Abends spiegeln sich die Lichter des Viertels im Rhein.' },
  ],
  heroVideo: 'bilder/drohne/anflug',
  lage: [['Rheinpromenade', '1 Min. zu Fuß'], ['Kita und Grundschule', '6 Min. zu Fuß'], ['Mannheim Hauptbahnhof', '12 Min. mit dem Rad'], ['Autobahn A6', '8 Min. mit dem Auto'], ['Frankfurter Flughafen', '45 Min. mit dem Auto']],
};

window.TURM = {
  etagen: 31,        // oberste Etage (passend zum Turmfoto: 30 Wohnetagen)
  erste: 2,          // erste Wohnetage über der Lobby
  eh: 3.3,           // Geschosshöhe
  lobby: 7.2,        // Höhe der Lobby
  breite: 36,        // Ansichtsseite
  tiefe: 18,
};

window.TYPEN = {
  A: {
    name: 'Residenz A',
    flaeche: 141,
    groesse: [19, 7.4],
    sonne: [-9, 7, -22],              // Abendsonne in der Raumansicht (Richtung zur Wohnung)
    wand: [[0, 7.3, 19, 7.5]],          // Flurseite: geschlossene Wand statt Glas
    eingang: { u: 6.6, v: 7.4 },
    text: 'Durchgehende Fensterfront zum Rhein, offene Küche mit Kochinsel, Hauptschlafzimmer mit Ankleide und eigenem Bad.',
    rundgang: ['flur', 'wohnen', 'schlaf', 'bad1', 'ankleide', 'hwr', 'flur2', 'zimmer2', 'bad2'],   // Führung ohne lange Rückwege: jeder Raum liegt neben dem nächsten (längster Weg 9 m)
    // Video-Gänge zwischen Nachbarräumen (Start = Foto von, Ende = Foto nach); fehlt einer, gibt es den Übergang über Schwarz
    // Genjutsu-Clips 17.11. (Rückweg = rückwärts abgespielt); fehlt ein Weg, wechselt das Foto über kurzes Schwarz
    wege: { 'flur>wohnen': 'bilder/raumwege/A2-flur-wohnen', 'wohnen>flur': 'bilder/raumwege/A2-wohnen-flur', 'wohnen>schlaf': 'bilder/raumwege/A2-wohnen-schlaf', 'schlaf>wohnen': 'bilder/raumwege/A2-schlaf-wohnen', 'schlaf>bad1': 'bilder/raumwege/A2-schlaf-bad1', 'bad1>schlaf': 'bilder/raumwege/A2-bad1-schlaf' },
    // Video-Führung: Clips ohne Schnitt (Endbild = Startbild des nächsten), Dateien bilder/fuehrung/<name>.mp4 und -720.mp4
    fuehrung: [
      { video: 'bilder/fuehrung/A-0-einflug', raum: 'wohnen' },
      { video: 'bilder/fuehrung/A-1-wohnen', raum: 'wohnen' },
      { video: 'bilder/fuehrung/A-2-wohnen-schlaf', raum: 'schlaf' },
    ],
    raeume: [
      { id: 'schlaf', name: 'Hauptschlafzimmer', art: 'schlaf', bild: 'bilder/raeume/A-schlaf.jpg', welt: 'bilder/welten/A-schlaf', weltSkala: 1.636, r: [[0, 0, 5.2, 4.6]], blick: [4.75, 0.5, 1.4, 3.7] },
      { id: 'ankleide', name: 'Ankleide', art: 'ankleide', bild: 'bilder/raeume/A-ankleide.jpg', r: [[0, 4.6, 2.0, 7.4]], blick: [0.6, 4.55, 0.65, 7.2, 1.0, 1.45] },
      { id: 'bad1', name: 'Hauptbad', art: 'bad', boden: 'stein', bild: 'bilder/raeume/A-bad1.jpg', welt: 'bilder/welten/A-bad1', weltSkala: 1.545, r: [[2.0, 4.6, 5.2, 7.4]], blick: [4.85, 4.6, 3.13, 7.06, 0.74, 1.38] },
      { id: 'flur', name: 'Entrée', art: 'flur', bild: 'bilder/raeume/A-flur.jpg', r: [[5.2, 5.8, 8, 7.4]], blick: [7.55, 7.0, 5.6, 2.0] },
      { id: 'hwr', name: 'Hauswirtschaft', art: 'hwr', boden: 'stein', bild: 'bilder/raeume/A-hwr.jpg', r: [[8, 5.8, 10, 7.4]], blick: [9.2, 4.9, 8.8, 7.3, 0.6] },
      { id: 'wohnen', name: 'Wohnen & Küche', art: 'wohnen', bild: 'bilder/raeume/A-wohnen.jpg', flug: 'bilder/flug-a-wohnen.mp4', welt: 'bilder/welten/A-wohnen-1f', weltSkala: 1.947, r: [[5.2, 0, 14.2, 5.8], [10, 5.8, 14.2, 7.4]], blick: [5.75, 5.45, 11.8, 0.6] },
      { id: 'flur2', name: 'Flur', art: 'flur', bild: 'bilder/raeume/A-flur2.jpg', r: [[14.2, 4.4, 16.4, 7.4]], blick: [13.9, 6.1, 16.3, 5.0] },
      { id: 'zimmer2', name: 'Schlafzimmer 2', art: 'schlaf', bild: 'bilder/raeume/A-zimmer2.jpg', r: [[14.2, 0, 19, 4.4]], blick: [17.3, 3.5, 14.6, 1.2, 1.15] },
      { id: 'bad2', name: 'Bad 2', art: 'bad', boden: 'stein', bild: 'bilder/raeume/A-bad2.jpg', r: [[16.4, 4.4, 19, 7.4]], blick: [16.42, 5.0, 18.4, 6.5, 0.85, 1.38] },
    ],
    // [Raum, Raum, Lage auf der Wand, Breite, Art]
    tueren: [
      ['schlaf', 'ankleide', 0.6], ['schlaf', 'bad1', 4.75], ['schlaf', 'wohnen', 3.9],
      ['flur', 'wohnen', null, 2.4, 'offen'], ['hwr', 'wohnen', 9.1],
      ['wohnen', 'flur2', null, 1.6, 'offen'], ['flur2', 'zimmer2', 15.3], ['flur2', 'bad2', 5.0],
    ],
    // [Möbel, u, v, Drehung in Grad, Optionen]  Drehung 0 = Vorderseite zeigt zur Flurseite
    moebel: [
      ['bett', 2.8, 3.5, 180, { b: 1.8, l: 2.1 }], ['nacht', 1.55, 4.3, 180], ['nacht', 4.05, 4.3, 180],
      ['teppich', 2.8, 2.9, 0, { l: 3.2, d: 2.6 }], ['sessel', 0.8, 0.85, 135], ['pflanze', 0.45, 3.1, 0, { h: 1.6 }],
      ['schrank', 1.0, 7.1, 180, { l: 1.95 }], ['schrank', 1.7, 5.95, -90, { l: 1.5 }],
      ['wanne', 2.48, 6.35, 90], ['waschtisch', 3.95, 7.15, 180, { l: 1.6, becken: 2 }], ['wc', 4.95, 5.95, -90], ['pflanze', 2.38, 5.22, 0, { h: 0.9 }],
      ['tv', 5.5, 1.9, 90, { l: 2.0 }], ['sofaRund', 7.45, 1.9, -90], ['couchtisch', 6.4, 1.9, 0],
      ['teppich', 6.9, 1.9, 0, { l: 3.0, d: 3.4 }], ['stehlampe', 8.5, 0.45, 0], ['pflanze', 5.85, 0.55, 0, { h: 1.8 }],
      ['esstisch', 9.55, 2.4, 90, { l: 2.4, d: 1.0, n: 8 }], ['pendel', 9.55, 2.4, 90, { l: 1.6 }],
      ['kueche', 13.85, 2.3, -90, { l: 3.6 }], ['insel', 11.95, 2.4, -90, { l: 2.4, d: 1.0, hocker: 3 }], ['pendel', 11.95, 2.4, 90, { l: 1.4 }],
      ['schrank', 12.4, 7.1, 180, { l: 3.2, h: 2.4, weiss: true }], ['pflanze', 10.65, 6.95, 0, { h: 1.2 }],
      ['konsole', 5.45, 6.6, 90, { l: 1.0 }], ['kunst', 5.27, 6.6, 90, { w: 0.9, h: 1.1, y: 1.25 }],
      ['waschmaschine', 8.45, 7.05, 180], ['waschmaschine', 9.1, 7.05, 180],
      ['pflanze', 15.8, 6.9, 0, { h: 1.2 }],
      ['bett', 15.25, 2.0, 90, { b: 1.6, l: 2.0 }], ['nacht', 14.45, 0.7, 90], ['nacht', 14.45, 3.3, 90],
      ['schreibtisch', 18.55, 3.3, -90, { l: 1.3 }], ['stuhl', 18.0, 3.3, 90], ['teppich', 16.4, 2.0, 0, { l: 2.4, d: 2.2 }],
      ['wanne', 18.4, 5.75, 90], ['waschtisch', 17.3, 7.15, 180, { l: 1.0, becken: 1 }], ['wc', 16.72, 5.95, 90],
    ],
  },

  SKY: {
    name: 'Sky-Penthouse',
    flaeche: 210,
    groesse: [22, 14],
    sonne: [-24, 8, 9],
    wand: [[10.4, -0.1, 14, 0.1]],
    eingang: { u: 12.2, v: 0 },
    text: 'Die ganze oberste Etage: Great Room mit Rundumblick, Küche mit Kochinsel, Hauptsuite mit Spa-Bad und eine Dachterrasse mit Pool.',
    rundgang: ['entree', 'great', 'kueche', 'terrasse', 'gast', 'gastbad', 'master', 'ankleide', 'spa'],
    wege: { 'great>kueche': 'bilder/raumwege/SKY-great-kueche', 'kueche>great': 'bilder/raumwege/SKY-kueche-great', 'kueche>master': 'bilder/raumwege/SKY-kueche-master', 'master>kueche': 'bilder/raumwege/SKY-master-kueche', 'master>spa': 'bilder/raumwege/SKY-master-spa', 'spa>master': 'bilder/raumwege/SKY-spa-master' },
    marmor: 'dunkel',
    raeume: [
      { id: 'great', name: 'Great Room', art: 'wohnen', bild: 'bilder/sky-great.jpg', welt: 'bilder/welten/SKY-great', weltSkala: 1.376, r: [[0, 3, 8, 14]], blick: [7.4, 3.6, 2.2, 12.2] },
      { id: 'gast', name: 'Gästezimmer', art: 'schlaf', r: [[0, 0, 8, 3]], blick: [6.8, 2.45, 0.8, 0.6] },
      { id: 'gastbad', name: 'Gästebad', art: 'bad', boden: 'stein', r: [[8, 0, 10.4, 3]], blick: [8.0, 1.55, 10.4, 1.7, 0.98, 1.42] },
      { id: 'entree', name: 'Entrée', art: 'flur', boden: 'stein', r: [[10.4, 0, 14, 3]], blick: [13.5, 0.6, 9.4, 6.0] },
      { id: 'kueche', name: 'Küche', art: 'kueche', bild: 'bilder/sky-kueche.jpg', bildPos: '64% 50%', welt: 'bilder/welten/SKY-kueche', weltSkala: 1.914, r: [[8, 3, 14, 7]], blick: [6.4, 3.6, 13.0, 5.7] },
      { id: 'master', name: 'Hauptsuite', art: 'schlaf', bild: 'bilder/sky-master.jpg', bildPos: '70% 50%', welt: 'bilder/welten/SKY-master', weltSkala: 1.783, r: [[14, 0, 22, 4.2]], blick: [14.5, 3.75, 21.0, 0.7] },
      { id: 'ankleide', name: 'Ankleide', art: 'ankleide', r: [[14, 4.2, 17, 7]], blick: [14.85, 4.5, 16.75, 6.45, 0.9, 1.48] },
      { id: 'spa', name: 'Spa-Bad', art: 'bad', boden: 'stein', bild: 'bilder/sky-spa.jpg', bildPos: '60% 50%', welt: 'bilder/welten/SKY-spa', weltSkala: 1.698, r: [[17, 4.2, 22, 7]], blick: [21.5, 4.8, 18.8, 6.15, 0.9, 1.42] },
      { id: 'terrasse', name: 'Dachterrasse', art: 'terrasse', boden: 'deck', r: [[8, 7, 22, 14]], blick: [9.3, 9.8, 19.5, 12.8] },
    ],
    tueren: [
      ['great', 'gast', 6.6], ['gast', 'gastbad', 1.5],
      ['great', 'kueche', null, 3.2, 'offen'], ['entree', 'kueche', null, 3.0, 'offen'],
      ['entree', 'master', 2.0], ['master', 'ankleide', 14.9], ['master', 'spa', 21.4],
      ['great', 'terrasse', 9.6, 1.6, 'schiebe'], ['kueche', 'terrasse', 12.0, 1.6, 'schiebe'],
    ],
    moebel: [
      ['sofa', 1.4, 9.6, 90, { l: 3.4 }], ['sofa', 3.7, 12.65, 180, { l: 3.2 }], ['couchtisch', 3.7, 9.9, 0, { eckig: true }],
      ['sessel', 5.9, 9.2, -90], ['sessel', 5.9, 10.6, -90], ['teppich', 3.6, 10.2, 0, { l: 5.4, d: 4.6 }],
      ['esstisch', 3.6, 5.3, 0, { l: 2.8, d: 1.1, n: 8 }], ['pendel', 3.6, 5.3, 0, { l: 2.0 }], ['kunst', 1.6, 3.06, 0, { w: 1.6, h: 1.1, y: 1.3 }],
      ['pflanze', 0.5, 13.5, 0, { h: 2.0 }], ['pflanze', 7.5, 13.5, 0, { h: 1.7 }], ['stehlampe', 0.5, 7.4, 0],
      ['bett', 3.0, 1.95, 180, { b: 1.6, l: 2.0 }], ['nacht', 1.9, 2.75, 180], ['nacht', 4.1, 2.75, 180], ['sessel', 6.6, 0.9, 200],
      ['waschtisch', 10.07, 1.85, -90, { l: 1.0, becken: 1 }], ['dusche', 9.75, 0.6, 0, { l: 1.2, d: 1.1 }], ['wc', 8.3, 2.55, 90], ['kunst', 9.2, 2.93, 180, { w: 0.7, h: 0.9, y: 1.25 }],
      ['konsole', 13.3, 0.25, 0, { l: 1.1 }], ['kunst', 13.3, 0.13, 0, { w: 1.0, h: 0.8, y: 1.2 }], ['skulptur', 11.0, 2.3, 0],
      ['kueche', 13.68, 5.0, -90, { l: 3.4 }], ['insel', 10.8, 5.0, 0, { l: 2.8, d: 1.0, hocker: 3 }], ['pendel', 10.8, 5.0, 0, { l: 2.0 }],
      ['bett', 18.6, 3.1, 180, { b: 2.0, l: 2.15 }], ['nacht', 17.1, 3.95, 180], ['nacht', 20.1, 3.95, 180],
      ['bank', 18.6, 1.6, 0, { l: 1.6 }], ['sessel', 15.25, 0.75, 135], ['teppich', 18.6, 2.6, 0, { l: 3.6, d: 3.0 }], ['pflanze', 21.5, 0.5, 0, { h: 1.8 }],
      ['schrank', 16.7, 5.6, -90, { l: 2.6 }], ['bank', 15.0, 5.75, 90, { l: 1.0 }],
      ['wanne', 19.9, 6.1, 0], ['waschtisch', 18.9, 4.53, 0, { l: 1.8, becken: 2 }], ['dusche', 17.65, 6.4, 180, { l: 1.1, d: 1.1 }], ['wc', 17.35, 4.85, 90],
      ['pool', 17.5, 11.6, 0, { l: 6.0, d: 2.6 }],
      ['liege', 15.2, 8.6, 0], ['liege', 16.5, 8.6, 0], ['liege', 17.8, 8.6, 0], ['liege', 19.1, 8.6, 0],
      ['sofa', 11.0, 13.25, 180, { l: 2.8, aussen: true }], ['couchtisch', 11.0, 12.0, 0, { eckig: true }], ['sessel', 12.9, 11.7, -90, { aussen: true }],
      ['olive', 8.8, 7.8, 0], ['olive', 21.2, 7.8, 0], ['olive', 21.2, 13.2, 0], ['olive', 13.6, 9.3, 0],
    ],
  },
};

// Wohnungsliste: eine Wohnung je Etage, oben das Sky-Penthouse.
window.WOHNUNGEN = (() => {
  const liste = [];
  const status = f => { const h = Math.abs(Math.sin(f * 91.17) * 1000) % 1; return h < 0.55 ? 'verkauft' : h < 0.8 ? 'frei' : 'reserviert'; };
  for (let f = window.TURM.erste; f < window.TURM.etagen; f++) {
    liste.push({ id: 'e' + f, etage: f, typ: 'A', status: f === 18 ? 'frei' : status(f), preis: Math.round((1.21e6 + f * 13500) / 1e4) * 1e4 });
  }
  liste.push({ id: 'e' + window.TURM.etagen, etage: window.TURM.etagen, typ: 'SKY', status: 'frei', preis: 7.2e6 });
  return liste;
})();

// Einfaches Live-Beispiel: jede Etage funktioniert (Ege 30.12.: „vollständig“) – das Penthouse hat noch keine Raumfotos,
// darum ist die oberste Etage dort ebenfalls Residenz A (verkauft)
if (new URLSearchParams(location.search).has('simpel') || window.PROJEKT.simpel) {
  const ph = window.WOHNUNGEN.find(w => w.typ === 'SKY'); if (ph) Object.assign(ph, { typ: 'A', status: 'verkauft', preis: 1.73e6 });
  // Ege 31.12.: keine echten Orte im Beispiel („Musterstraße, Musterstadt“)
  const P = window.PROJEKT; P.ort = 'MUSTERSTADT'; P.claim = 'Wohnen über dem Fluss.';
  P.lage = [['Uferpromenade', '1 Min. zu Fuß'], ['Kita und Grundschule', '6 Min. zu Fuß'], ['Hauptbahnhof', '12 Min. mit dem Rad'], ['Autobahn', '8 Min. mit dem Auto'], ['Flughafen', '45 Min. mit dem Auto']];
  JSON.stringify(P).includes('Rhein') && (P.geschichte || []).forEach(k => { for (const f of ['titel', 'text']) if (typeof k[f] === 'string') k[f] = k[f].replace(/im Rhein/g, 'im Fluss').replace(/zum Rhein/g, 'zum Fluss').replace(/Rhein/g, 'Fluss'); });
  for (const t of Object.values(window.TYPEN || {})) if (t && typeof t.text === 'string') t.text = t.text.replace(/zum Rhein/g, 'zum Wasser');
  addEventListener('DOMContentLoaded', () => { const h = document.querySelector('#s-lage h2'); if (h) h.textContent = 'Musterstraße, Musterstadt.'; });
}
