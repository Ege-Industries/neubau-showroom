// Texte, Zahlen und Quellen der geführten Vorschau (fuehrung.js). Zielgruppe: Bauträger („Ihre Käufer“, „Ihr Projekt“).
// Zahlen und Quellen vom Neubaublick-Chat, 02.12.2026. Jede Zahl trägt ein Etikett: Marktdaten, Studie, Umfrage oder Annahme.
// Bei Speicherungen/Aufrufen nie „Anfragen“ schreiben.
// ZAHLEN ÄNDERN: nur `basis` und `annahmen` – die Werte je Schritt rechnet fuehrung.js daraus (Aufschlag eines Bereichs
// verteilt sich gleichmäßig auf seine Schritte, angezeigt wird auf eine Nachkommastelle gerundet).
window.FUEHRUNG_TEXTE = {
  platzhalter: false,
  einheit: 'Anfragen pro 100 Besucher',
  hinweis: 'Rechenbeispiel mit Annahmen, keine Zusage',
  marke: 'Live-Beispiel · Neubaublick',

  basis: 2.2,                                                        // Anfragen pro 100 Besucher vor Schritt 1 (Marktdaten, s. start)
  annahmen: { turm: 0.10, grundriss: 0.20, raeume: 0.20, anfrage: 0.10 },   // Aufschlag je Bereich (Annahme, bewusst klein)
  annahmeText: {
    turm: 'Annahme: +10 % für diesen Schritt',
    grundriss: 'Annahme: +20 % für diesen Schritt',
    raeume: 'Annahme: +20 % für Räume und Kamerafahrten zusammen',
    anfrage: 'Annahme: +10 % für den Anfrage-Weg zusammen',
  },

  start: {
    titel: 'So erleben Ihre Käufer Ihr Projekt',
    text: 'In 8 Schritten sehen Sie, was Ihre Käufer auf dieser Seite erleben und warum sie dadurch eher anfragen. Sie klicken selbst, wir erklären.',
    beleg: { etikett: 'Marktdaten', text: 'Ausgangswert: Mittelwert (Median) von Immobilien-Landingpages.', quellen: [{ name: 'Unbounce Conversion Benchmark Report', url: 'https://unbounce.com/industry/real-estate/' }] },
    knopf: 'Führung starten',
  },

  schritte: {
    turm: {
      bereich: 'turm',
      titel: 'Etage finden, Preis und Status in Sekunden',
      text: 'Ihre Käufer sehen sofort, was frei ist und was es kostet, ohne PDF-Download.',
      belege: [{ etikett: 'Studie', text: '53 % der Besuche am Handy brechen ab, wenn eine Seite länger als 3 Sekunden lädt.', quellen: [{ name: 'Google', url: 'https://www.thinkwithgoogle.com/consumer-insights/consumer-trends/mobile-site-load-time-statistics/' }] }],
      tun: 'Klicken Sie auf die leuchtende 18. Etage.', tunHandy: 'Tippen Sie auf „Ansehen“.',
    },
    grundriss: {
      bereich: 'grundriss',
      titel: 'Grundriss in 3D statt PDF',
      text: 'Ihre Käufer verstehen Größe und Schnitt ohne Erklärung.',
      belege: [
        { etikett: 'Umfrage', text: 'Über ein Drittel der Käufer fragt ohne Grundriss seltener an, jeder Zehnte besichtigt ohne Grundriss nie.', quellen: [{ name: 'Rightmove', url: 'https://www.rightmove.co.uk/news/articles/property-news/maximise-chances-finding-buyer-floorplan/' }] },
        { etikett: 'Marktdaten', text: 'Inserate mit interaktivem Grundriss werden 49 % öfter gespeichert als ähnliche Inserate in der Nähe.', quellen: [{ name: 'Zillow', url: 'https://www.zillow.com/z/3d-home/' }] },
      ],
      tun: 'Klicken Sie auf „Entrée“.', tunHandy: 'Tippen Sie auf „Entrée“.',
    },
    flur: {
      bereich: 'raeume',
      titel: 'Drinnen stehen, bevor gebaut ist',
      text: 'Ihre Käufer gehen durch ihre Wohnung, mit dem Ausblick aus genau dieser Etage.',
      belege: [{ etikett: 'Marktdaten', text: 'Inserate mit 3D-Rundgang wurden 50 % öfter gespeichert und 10 % schneller verkauft (Zillow, 2020).', quellen: [{ name: 'Zillow 2020', url: 'https://www.zillow.com/research/3d-home-tours-coronavirus-26568/' }] }],
      tun: 'Klicken Sie unten auf „Wohnen & Küche“.', tunHandy: 'Tippen Sie unten auf „Wohnen & Küche“.',
    },
    wohnen: {
      bereich: 'raeume',
      titel: 'Durch die Wohnung gehen',
      text: 'Eine echte Kamerafahrt von Raum zu Raum statt einer Bildergalerie, wie bei einer Besichtigung.',
      belege: [{ etikett: 'Marktdaten', text: 'März 2020 bis Februar 2021: Inserate mit 3D-Rundgang 75 % öfter favorisiert, 65 % mehr Aufrufe.', quellen: [{ name: 'Zillow 2021', url: 'https://www.zillow.com/research/3d-tours-virtual-tools-popular-29650/' }] }],
      tun: 'Weiter ins „Hauptschlafzimmer“.', tunHandy: 'Weiter ins „Hauptschlafzimmer“.',
    },
    schlaf: {
      bereich: 'raeume',
      titel: 'Ausblick und Licht verkaufen mit',
      text: 'Ihre Käufer sehen, was sie morgens sehen werden. Genau das fehlt auf den meisten Projektseiten.',
      belege: [{ etikett: 'Marktdaten', text: 'Inserate mit 3D-Rundgang wurden 50 % öfter gespeichert und 10 % schneller verkauft (Zillow, 2020).', quellen: [{ name: 'Zillow 2020', url: 'https://www.zillow.com/research/3d-home-tours-coronavirus-26568/' }, { name: 'Zillow 2021', url: 'https://www.zillow.com/research/3d-tours-virtual-tools-popular-29650/' }] }],
      tun: 'Weiter ins „Hauptbad“.', tunHandy: 'Weiter ins „Hauptbad“.',
    },
    bad1: {
      bereich: 'anfrage',
      titel: 'Anfrage im richtigen Moment',
      text: 'Wer überzeugt ist, fragt direkt an, ohne zu suchen, wohin. Der Knopf „Private Besichtigung“ ist auf jeder Ansicht da.',
      belege: [],
      tun: 'Klicken Sie oben auf „Private Besichtigung“.', tunHandy: 'Tippen Sie oben auf „Termin“.',
    },
    anfrage: {
      bereich: 'anfrage',
      titel: 'Wohnung schon eingetragen, wenige Felder',
      text: 'Etage und Wohnung stehen schon im Betreff, nur Name und E-Mail sind Pflicht. Im Beispiel wird nichts gesendet.',
      belege: [],
      tun: 'Weiter zum Ergebnis.', tunHandy: 'Weiter zum Ergebnis.',
    },
  },

  ende: {
    titel: 'So sieht Ihr Projekt aus',
    zeile: 'Rechenbeispiel: {neu} statt {alt} Anfragen pro 100 Besucher.',
    garantie: 'Bringt die Seite in 60 Tagen bei gleichem Werbebudget nicht mehr Anfragen pro 100 Besucher als Ihre bisherige, bessern wir kostenlos nach und die Monatsgebühr entfällt.',
    vertrieb: {
      titel: 'Für Ihren Vertrieb',
      text: 'Jede Anfrage kommt als Lead A/B/C mit Finanzierung und Kaufzeitpunkt, die Antwort geht in 60 Sekunden raus.',
      beleg: { etikett: 'Studie', text: 'Firmen, die sich innerhalb einer Stunde melden, qualifizieren einen Lead fast 7-mal so oft wie Firmen, die eine Stunde länger warten.', quellen: [{ name: 'Harvard Business Review 2011', url: 'https://hbr.org/2011/03/the-short-life-of-online-sales-leads' }] },
    },
    knopf: 'Kostenlose Vorschau für Ihr Projekt',
    link: '../#vorschau',   // relativ: die Führung läuft unter neubaublick.de/hafenkrone/
    nochmal: 'Nochmal ansehen',
  },

  knoepfe: { weiter: 'Weiter', zurueck: 'Zurück', abbrechen: 'Führung beenden', laeuft: 'Kamerafahrt läuft …', gesendet: 'Im Beispiel wird nichts gesendet.', quelle: 'Quelle ↗' },
};
