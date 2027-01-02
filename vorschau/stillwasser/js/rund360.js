// Echter 360°-Blick in einen Raum: EIN Kugelbild (2:1), ziehen zum Umsehen. Eigener kleiner WebGL2-Zeichner, keine Bibliothek.
// new Rund360(element, { bild, klein, mitte, blick, hoehe, weite, punkte:[{h,p,text,los}], beiBlick(grad) })
//   mitte = Himmelsrichtung der Bildmitte (0 Nord, 90 Ost), blick = Richtung beim Öffnen, hoehe = Neigung in Grad, weite = senkrechter Blickwinkel
const VS = `#version 300 es
in vec2 a; out vec2 v; void main(){ v = a; gl_Position = vec4(a, 0., 1.); }`;
const FS = `#version 300 es
precision highp float; in vec2 v; out vec4 o; uniform sampler2D t, t2; uniform vec2 s; uniform vec3 b; uniform float m, misch, tx;
const float PI = 3.14159265359;
vec3 hole(sampler2D T, vec2 uv, vec2 dx, vec2 dy){   // leicht geschärft: beim Vergrößern wirkt das Bild sonst weich
  vec3 c = textureGrad(T, uv, dx, dy).rgb; float g = clamp(1. - length(dx) * tx, 0., 1.) * .55; if (g <= 0.) return c;
  vec2 e = vec2(1. / tx, 2. / tx) * .9;
  vec3 n = (textureGrad(T, uv + vec2(e.x, 0.), dx, dy).rgb + textureGrad(T, uv - vec2(e.x, 0.), dx, dy).rgb + textureGrad(T, uv + vec2(0., e.y), dx, dy).rgb + textureGrad(T, uv - vec2(0., e.y), dx, dy).rgb) * .25;
  return clamp(c + (c - n) * g, 0., 1.);
}
void main(){
  vec3 d = normalize(vec3(v * s, -1.)); float cp = cos(b.y), sp = sin(b.y);
  d = vec3(d.x, d.y * cp - d.z * sp, d.y * sp + d.z * cp);            // neigen
  float l = atan(d.x, -d.z) + b.x - m, q = asin(clamp(d.y, -1., 1.));   // drehen
  vec2 uv = vec2(fract(l / (2. * PI) + .5), .5 - q / PI), f = vec2(fract(uv.x + .5), uv.y);
  vec2 dx = dFdx(uv), dy = dFdy(uv), ex = dFdx(f), ey = dFdy(f);        // Naht: die glatte der beiden Ableitungen nehmen
  if (abs(ex.x) < abs(dx.x)) dx = ex; if (abs(ey.x) < abs(dy.x)) dy = ey;
  vec3 c = hole(t, uv, dx, dy); if (misch > 0.) c = mix(c, hole(t2, uv, dx, dy), misch);
  o = vec4(c, 1.);
}`;
const RAD = Math.PI / 180, grenze = (x, a, b) => Math.min(b, Math.max(a, x)), rund = g => ((g % 360) + 360) % 360;
export const HIMMEL = g => ['N', 'NO', 'O', 'SO', 'S', 'SW', 'W', 'NW'][Math.round(rund(g) / 45) % 8];

export class Rund360 {
  constructor(el, o) {
    Object.assign(this, { el, o, h: (o.blick ?? 0) * RAD, p: (o.hoehe ?? -3) * RAD, w: o.weite ?? 62, misch: 0, tempo: [0, 0], finger: new Map(), bewegt: 0, weg: false });
    this.zh = this.h; this.zp = this.p; this.zw = this.w;
    const c = this.c = document.createElement('canvas'); c.className = 'r360'; c.tabIndex = 0; c.setAttribute('role', 'img'); c.setAttribute('aria-label', o.text || 'Rundumblick, ziehen zum Umsehen'); el.append(c);
    const g = this.g = c.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!g) { el.classList.add('ohne-360'); return; }
    const P = g.createProgram(); for (const [a, q] of [[g.VERTEX_SHADER, VS], [g.FRAGMENT_SHADER, FS]]) { const s = g.createShader(a); g.shaderSource(s, q); g.compileShader(s); if (!g.getShaderParameter(s, g.COMPILE_STATUS)) console.error(g.getShaderInfoLog(s)); g.attachShader(P, s); }
    g.linkProgram(P); g.useProgram(P); this.u = Object.fromEntries(['t', 't2', 's', 'b', 'm', 'misch', 'tx'].map(n => [n, g.getUniformLocation(P, n)]));
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); const a = g.getAttribLocation(P, 'a'); g.enableVertexAttribArray(a); g.vertexAttribPointer(a, 2, g.FLOAT, false, 0, 0);
    g.uniform1i(this.u.t, 0); g.uniform1i(this.u.t2, 1); this.maxi = g.getParameter(g.MAX_TEXTURE_SIZE); this.aniso = g.getExtension('EXT_texture_filter_anisotropic');
    this.pins = (o.punkte || []).map(p => { const b = document.createElement('button'); b.type = 'button'; b.className = 'r360-punkt'; b.innerHTML = '<i></i><span></span>'; b.lastChild.textContent = p.text; b.addEventListener('click', () => p.los?.()); el.append(b); return { ...p, b }; });
    this.hand(); this.ro = new ResizeObserver(() => { this.nass = true; }); this.ro.observe(el); this.laden(); this.takt = this.takt.bind(this); requestAnimationFrame(this.takt);
  }
  async bild(url) { const b = await (await fetch(url)).blob(); return createImageBitmap(b); }
  tex(i, b) {
    const g = this.g, t = g.createTexture(); g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, false);
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, b); g.generateMipmap(g.TEXTURE_2D);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.REPEAT); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR);
    if (this.aniso) g.texParameterf(g.TEXTURE_2D, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 8); return t;
  }
  async laden() {   // erst das kleine Bild (sofort da), dann weich auf das große
    try {
      const gross = this.o.bild, klein = this.o.klein;
      if (klein) { const b = await this.bild(klein); if (this.weg) return; this.a = this.tex(0, b); this.breit = b.width; b.close(); this.da(); }
      const b = await this.bild(gross); if (this.weg) return;
      if (!klein) { this.a = this.tex(0, b); this.breit = b.width; b.close(); this.da(); return; }
      this.b2 = this.tex(1, b); this.breit = b.width; b.close(); this.mischAb = performance.now();
    } catch (e) { this.el.classList.add('ohne-360'); console.error(e); }
  }
  da() { this.bewegt = performance.now(); this.bereit = true; this.nass = true; this.el.classList.add('da'); this.o.beiDa?.(); }
  hand() {
    const c = this.c, F = this.finger, grad = () => this.w * RAD / c.clientHeight; let zwei = 0;
    const merk = () => { this.bewegt = performance.now(); this.gezogen ||= (this.el.classList.add('gezogen'), true); };
    c.addEventListener('pointerdown', e => { c.setPointerCapture(e.pointerId); F.set(e.pointerId, [e.clientX, e.clientY]); this.tempo = [0, 0]; zwei = 0; });
    c.addEventListener('pointermove', e => {
      const v = F.get(e.pointerId); if (!v) return; const n = [e.clientX, e.clientY], dx = n[0] - v[0], dy = n[1] - v[1]; F.set(e.pointerId, n); merk();
      if (F.size === 2) { const [a, b] = [...F.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (zwei) this.zw = grenze(this.zw * zwei / d, 32, 82); zwei = d; return; }
      this.zh -= dx * grad(); this.zp = grenze(this.zp + dy * grad(), -1.35, 1.35); this.tempo = [-dx * grad(), dy * grad()];
    });
    const los = e => { F.delete(e.pointerId); zwei = 0; }; c.addEventListener('pointerup', los); c.addEventListener('pointercancel', los);
    c.addEventListener('wheel', e => { e.preventDefault(); this.zw = grenze(this.zw + e.deltaY * .03, 32, 82); merk(); }, { passive: false });
    c.addEventListener('keydown', e => { const d = { ArrowLeft: [-.16, 0], ArrowRight: [.16, 0], ArrowUp: [0, .1], ArrowDown: [0, -.1] }[e.key]; if (!d) return; e.preventDefault(); this.zh += d[0]; this.zp = grenze(this.zp + d[1], -1.35, 1.35); merk(); });
  }
  schau(h, p = -3) { const z = h * RAD, d = Math.atan2(Math.sin(z - this.zh), Math.cos(z - this.zh)); this.zh += d; this.zp = p * RAD; this.bewegt = performance.now(); this.nass = true; }
  takt(t) {
    if (this.weg) return; requestAnimationFrame(this.takt); if (!this.bereit) return;
    const dt = Math.min(50, t - (this.t0 || t)) / 16.7; this.t0 = t;
    if (!this.finger.size) { this.zh += this.tempo[0] * dt; this.zp = grenze(this.zp + this.tempo[1] * dt, -1.35, 1.35); const r = Math.pow(.92, dt); this.tempo = this.tempo.map(x => Math.abs(x) < 1e-5 ? 0 : x * r);
      if (!this.ruhig && t - this.bewegt > (this.gezogen ? 9000 : this.o.still ?? 900)) this.zh += .0011 * dt; }   // dreht langsam weiter, solange niemand zieht
    const k = 1 - Math.pow(.78, dt), v = [this.h, this.p, this.w]; this.h += (this.zh - this.h) * k; this.p += (this.zp - this.p) * k; this.w += (this.zw - this.w) * k;
    if (this.mischAb) { this.misch = grenze((t - this.mischAb) / 450, 0, 1); this.nass = true; if (this.misch === 1) { const g = this.g; g.deleteTexture(this.a); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, this.b2); this.a = this.b2; this.misch = 0; this.mischAb = 0; } }
    if (!this.nass && Math.abs(v[0] - this.h) + Math.abs(v[1] - this.p) + Math.abs(v[2] - this.w) < 1e-5) return; this.nass = false; this.male();
  }
  male() {
    const g = this.g, c = this.c, dpr = Math.min(devicePixelRatio || 1, 2), B = Math.round(c.clientWidth * dpr), H = Math.round(c.clientHeight * dpr); if (!B || !H) return; if (c.width !== B || c.height !== H) { c.width = B; c.height = H; g.viewport(0, 0, B, H); }
    const ty = Math.tan(this.w * RAD / 2), tx = ty * B / H; g.uniform2f(this.u.s, tx, ty); g.uniform3f(this.u.b, this.h, this.p, 0); g.uniform1f(this.u.m, (this.o.mitte ?? 0) * RAD); g.uniform1f(this.u.misch, this.misch); g.uniform1f(this.u.tx, this.breit); g.drawArrays(g.TRIANGLES, 0, 3);
    for (const p of this.pins) { const d = p.h * RAD - this.h, q = p.p * RAD, x = Math.cos(q) * Math.sin(d), y0 = Math.sin(q), z0 = Math.cos(q) * Math.cos(d), y = y0 * Math.cos(this.p) - z0 * Math.sin(this.p), z = y0 * Math.sin(this.p) + z0 * Math.cos(this.p), an = z > .2; p.b.hidden = !an; if (an) p.b.style.transform = `translate(${(x / z / tx * .5 + .5) * c.clientWidth}px, ${(.5 - y / z / ty * .5) * c.clientHeight}px) translate(-50%, -50%)`; }
    this.o.beiBlick?.(rund(this.h / RAD));
  }
  ende() { this.weg = true; this.ro?.disconnect(); this.g?.getExtension('WEBGL_lose_context')?.loseContext(); this.c.remove(); this.pins?.forEach(p => p.b.remove()); this.el.classList.remove('da', 'gezogen'); }
}
