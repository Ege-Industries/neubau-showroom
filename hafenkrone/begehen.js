// Frei durch eine Marble-Welt gehen: Gehfläche aus dem Collider-Mesh (GLB) der Welt.
// Raster 10 cm: begehbar = Boden in Bodenhöhe, kein Hindernis (Möbel, Wände) zwischen 25 cm und Augenhöhe,
// 22 cm Abstand zu Hindernissen, nur die Fläche, die vom Aufnahmepunkt aus zusammenhängt.
// Tippen irgendwohin = Weg drumherum (A*), Ziel = nächster begehbarer Punkt beim angetippten Ort.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const R = 9, Z = 0.1, N = Math.round(2 * R / Z), ABSTAND = 0.22;

// maxR: weiter weg vom Aufnahmepunkt wird die Welt unscharf (dort hat das Foto nichts gezeigt)
export async function ladeGehflaeche(url, skala, maxR = 3.5) {
  const gltf = await new GLTFLoader().loadAsync(url);
  const wurzel = gltf.scene;
  wurzel.quaternion.set(1, 0, 0, 0); wurzel.scale.setScalar(skala); wurzel.updateMatrixWorld(true);   // wie die Splats
  const meshes = [];
  wurzel.traverse(o => { if (o.isMesh) { o.material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }); meshes.push(o); } });
  const strahl = new THREE.Raycaster();
  strahl.set(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -1, 0));
  const unten = strahl.intersectObjects(meshes, false)[0];
  const boden = unten ? unten.point.y : -1.4;

  // Dreiecke abtasten (≤ 5 cm Abstand) und ins Raster eintragen
  const istBoden = new Uint8Array(N * N), treffer = new Uint16Array(N * N), hindernis = new Uint8Array(N * N);
  const zelle = (x, z) => { const i = Math.floor((x + R) / Z), k = Math.floor((z + R) / Z); return i < 0 || k < 0 || i >= N || k >= N ? -1 : k * N + i; };
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), ab = new THREE.Vector3(), ac = new THREE.Vector3(), n = new THREE.Vector3();
  for (const m of meshes) {
    const pos = m.geometry.attributes.position, idx = m.geometry.index, anz = idx ? idx.count : pos.count;
    for (let t = 0; t < anz; t += 3) {
      const ia = idx ? idx.getX(t) : t, ib = idx ? idx.getX(t + 1) : t + 1, ic = idx ? idx.getX(t + 2) : t + 2;
      a.fromBufferAttribute(pos, ia).applyMatrix4(m.matrixWorld); b.fromBufferAttribute(pos, ib).applyMatrix4(m.matrixWorld); c.fromBufferAttribute(pos, ic).applyMatrix4(m.matrixWorld);
      ab.subVectors(b, a); ac.subVectors(c, a); n.crossVectors(ab, ac);
      const flach = Math.abs(n.y) > 0.85 * n.length();
      const s = Math.max(1, Math.ceil(Math.max(ab.length(), ac.length(), b.distanceTo(c)) / 0.05));
      for (let i = 0; i <= s; i++) for (let j = 0; j <= s - i; j++) {
        const u = i / s, v = j / s, y = a.y + ab.y * u + ac.y * v;
        const k = zelle(a.x + ab.x * u + ac.x * v, a.z + ab.z * u + ac.z * v); if (k < 0) continue;
        if (flach && Math.abs(y - boden) < 0.15) istBoden[k] = 1;
        else if (y > boden + 0.25 && y < 0.2 && treffer[k] < 60000) treffer[k]++;
      }
    }
  }
  for (let k = 0; k < N * N; k++) hindernis[k] = treffer[k] >= 4 ? 1 : 0;   // einzelne Ausreißer ignorieren
  // kleine Löcher im Boden schließen, Abstand zu Hindernissen, Aufnahmepunkt immer frei
  const bodenZu = new Uint8Array(N * N), frei = new Uint8Array(N * N), r = Math.round(ABSTAND / Z);
  for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) {
    let x = 0; for (let dk = -1; dk <= 1 && !x; dk++) for (let di = -1; di <= 1 && !x; di++) { const kk = k + dk, ii = i + di; if (kk >= 0 && ii >= 0 && kk < N && ii < N && istBoden[kk * N + ii]) x = 1; }
    bodenZu[k * N + i] = x;
  }
  for (let k = 0; k < N; k++) for (let i = 0; i < N; i++) {
    if (!bodenZu[k * N + i]) continue;
    let ok = 1;
    for (let dk = -r; dk <= r && ok; dk++) for (let di = -r; di <= r && ok; di++) {
      if (dk * dk + di * di > r * r) continue; const kk = k + dk, ii = i + di;
      if (kk >= 0 && ii >= 0 && kk < N && ii < N && hindernis[kk * N + ii]) ok = 0;
    }
    frei[k * N + i] = ok;
  }
  const mitte = zelle(0, 0), rs = 2;
  for (let dk = -rs; dk <= rs; dk++) for (let di = -rs; di <= rs; di++) frei[mitte + dk * N + di] = 1;
  // nur zusammenhängende Fläche ab dem Aufnahmepunkt
  const gehbar = new Uint8Array(N * N), stapel = [mitte]; gehbar[mitte] = 1;
  while (stapel.length) {
    const k = stapel.pop(), i = k % N, zz = (k - i) / N;
    for (const [di, dk] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ii = i + di, kk = zz + dk; if (ii < 0 || kk < 0 || ii >= N || kk >= N) continue;
      const q = kk * N + ii; if (frei[q] && !gehbar[q] && Math.hypot((ii + 0.5) * Z - R, (kk + 0.5) * Z - R) <= maxR) { gehbar[q] = 1; stapel.push(q); }
    }
  }
  const geht = (x, z) => { const k = zelle(x, z); return k >= 0 && gehbar[k] === 1; };
  const mitteVon = k => { const i = k % N; return new THREE.Vector3((i + 0.5) * Z - R, 0, ((k - i) / N + 0.5) * Z - R); };
  const sicht = (a, b) => { const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / 0.04); for (let s = 1; s <= n; s++) { const t = s / n; if (!geht(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)) return false; } return true; };
  // nächste begehbare Zelle bei (x, z), höchstens r Meter entfernt
  const naechste = (x, z, r) => {
    const i0 = Math.floor((x + R) / Z), k0 = Math.floor((z + R) / Z), w = Math.ceil(r / Z); let best = -1, bd = Infinity;
    for (let dk = -w; dk <= w; dk++) for (let di = -w; di <= w; di++) {
      const i = i0 + di, k = k0 + dk; if (i < 0 || k < 0 || i >= N || k >= N || !gehbar[k * N + i]) continue;
      const d = di * di + dk * dk; if (d < bd && d <= w * w) { bd = d; best = k * N + i; }
    }
    return best;
  };
  // A* über das Raster (8 Nachbarn, keine Ecken abschneiden), danach geglättet
  function astern(s, g) {
    const kosten = new Float32Array(N * N).fill(Infinity), von = new Int32Array(N * N).fill(-1), zu = new Uint8Array(N * N);
    const offen = [s]; kosten[s] = 0; const gi = g % N, gk = (g - gi) / N;
    const h = q => { const i = q % N, k = (q - i) / N, dx = Math.abs(i - gi), dz = Math.abs(k - gk); return Math.max(dx, dz) + 0.414 * Math.min(dx, dz); };
    const f = new Float32Array(N * N).fill(Infinity); f[s] = h(s);
    while (offen.length) {
      let bi = 0; for (let j = 1; j < offen.length; j++) if (f[offen[j]] < f[offen[bi]]) bi = j;
      const q = offen[bi]; offen[bi] = offen[offen.length - 1]; offen.pop();
      if (q === g) break; if (zu[q]) continue; zu[q] = 1;
      const i = q % N, k = (q - i) / N;
      for (let dk = -1; dk <= 1; dk++) for (let di = -1; di <= 1; di++) {
        if (!di && !dk) continue; const ii = i + di, kk = k + dk; if (ii < 0 || kk < 0 || ii >= N || kk >= N) continue;
        const n = kk * N + ii; if (!gehbar[n] || zu[n]) continue;
        if (di && dk && (!gehbar[k * N + ii] || !gehbar[kk * N + i])) continue;
        const c = kosten[q] + (di && dk ? 1.414 : 1);
        if (c < kosten[n]) { kosten[n] = c; von[n] = q; f[n] = c + h(n); offen.push(n); }
      }
    }
    if (s !== g && von[g] < 0) return null;
    const zellen = []; for (let q = g; q !== -1; q = q === s ? -1 : von[q]) zellen.push(q);
    return zellen.reverse();
  }
  let flaeche = 0; for (const g of gehbar) flaeche += g;
  return {
    meshes, boden, geht, flaeche: flaeche * Z * Z, raster: { istBoden, hindernis, frei, gehbar, N, Z, R },
    // Weg von → in die Nähe von „nach“: Liste von Punkten (ohne Startpunkt), oder null
    weg(von, nach) {
      let s = zelle(von.x, von.z); if (s < 0 || !gehbar[s]) s = naechste(von.x, von.z, 0.6); if (s < 0) return null;
      // Ziel = begehbare Stelle, die dem angetippten Ort am nächsten liegt (auch hinter Möbeln oder am Fenster)
      let g = naechste(nach.x, nach.z, 1.6);
      if (g < 0) { let bd = Infinity; for (let q = 0; q < N * N; q++) if (gehbar[q]) { const m = mitteVon(q), d = (m.x - nach.x) ** 2 + (m.z - nach.z) ** 2; if (d < bd) { bd = d; g = q; } } }
      if (g < 0) return null;
      const zellen = astern(s, g); if (!zellen) return null;
      const ziel = geht(nach.x, nach.z) && zelle(nach.x, nach.z) === g ? new THREE.Vector3(nach.x, 0, nach.z) : mitteVon(g);
      const roh = [von.clone().setY(0), ...zellen.slice(1, -1).map(mitteVon), ziel];
      const glatt = [roh[0]]; let a = 0;
      while (a < roh.length - 1) { let b = roh.length - 1; while (b > a + 1 && !sicht(roh[a], roh[b])) b--; glatt.push(roh[b]); a = b; }
      return glatt.slice(1);
    },
    // weitester begehbarer Punkt auf der Strecke von → nach (Schritte 5 cm)
    bis(von, nach) {
      const d = new THREE.Vector3(nach.x - von.x, 0, nach.z - von.z), len = d.length(); if (len < 1e-4) return von.clone();
      d.divideScalar(len); const p = von.clone(); let letzt = von.clone();
      for (let s = 0.05; s <= len + 1e-6; s += 0.05) { p.set(von.x + d.x * s, von.y, von.z + d.z * s); if (!geht(p.x, p.z)) break; letzt.copy(p); }
      if (geht(nach.x, nach.z) && letzt.distanceTo(von) >= len - 0.06) letzt.set(nach.x, von.y, nach.z);
      return letzt;
    },
    // Treffer der Blickrichtung durch einen Bildschirmpunkt
    treffer(ndc, kamera) { strahl.setFromCamera(ndc, kamera); strahl.far = 40; return strahl.intersectObjects(meshes, false)[0] || null; },
  };
}
