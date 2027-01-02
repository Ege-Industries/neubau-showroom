// Einstieg: Der Turm steht sofort da, noch dunkel. Die Lichter gehen von unten nach oben an, im Takt der Schritte, die wirklich fertig sind.
// Danach blendet das Bild in die laufende 3D-Ansicht über (gleiche Kamera) und die Kamera fährt langsam heran.
// Bilder: img/eingang-{dunkel,licht}-{quer,hoch}.webp, gerechnet mit der Startkamera aus START
const lade = document.getElementById('lade');
export const START = { ab: 1.17, el: .012 };   // Startkamera: Abstand mal 1,17, etwas höher als „Ganzer Turm“
let war = 0;
export const stand = p => { if (p > war) { war = p; performance.mark('stand ' + p); document.documentElement.style.setProperty('--p', p); lade.setAttribute('aria-valuenow', Math.round(p * 100)); } };
export const halt = t => { document.body.classList.remove('bereit'); document.body.classList.add('halt'); document.getElementById('ladetext').textContent = t; };
// dem Browser Zeit zum Zeichnen geben, auch wenn die Seite im Hintergrund liegt
export const luft = () => new Promise(r => { let da = false; const f = () => { if (!da) { da = true; r(); } }; requestAnimationFrame(() => setTimeout(f, 0)); setTimeout(f, 120); });
requestAnimationFrame(() => stand(.14));   // Seite und Bilder sind da
