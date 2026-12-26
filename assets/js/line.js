// The line: one woven cord, drawn with WebGL2 along the SVG paths already in the page.
// Without WebGL2 (or JavaScript) the SVG paths stay visible instead.
(() => {
  'use strict';
  // The stylesheets embed the fonts, but browsers still decode those a frame late, which shows as a flicker and a rewrap.
  // Handing over the bytes makes them ready before the first layout. This script sits after the stylesheets for that reason.
  try {
    for (const s of document.styleSheets) if (/\/(anek|mono)\.css/.test(s.href)) for (const { style } of s.cssRules) {
      const m = style.getPropertyValue('src').match(/base64,([^"')]+)/); if (!m) continue;
      const get = (k) => style.getPropertyValue(k);
      const raw = atob(m[1]), bytes = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
      document.fonts.add(new FontFace(get('font-family').replace(/["']/g, ''), bytes, { weight: get('font-weight'), stretch: get('font-stretch') || 'normal', unicodeRange: get('unicode-range') }));
    }
  } catch { /* the stylesheet version follows a moment later */ }

  const dist = (x, y) => Math.sqrt(x * x + y * y); // Math.hypot is several times slower, and this runs for every bead
  const still = matchMedia('(prefers-reduced-motion: reduce)'); // then nothing moves on its own, but the rope still answers the visitor's hand
  const phone = innerWidth < 760; // read once, up here: asking later makes the browser lay out the whole page first
  const DS = phone ? 1.7 : 4; // css px between samples
  // wax: how much the cord shines. The marigold is waxed, the maroon is dry cotton.
  const MARIGOLD = { base: [0.965, 0.627, 0.098], fleck: [0.62, 0.13, 0.11], tip: [0.96, 0.9, 0.83], shade: 0.66, wax: 0.3 };
  const MAROON = { base: [0.36, 0.055, 0.1], fleck: [0.93, 0.6, 0.35], tip: [0.13, 0.02, 0.04], shade: 0.34, wax: 0.05 };

  const EDGE = '1.12'; // the ribbon is this much wider than the cord, to leave room for fuzz
  const VERT = `#version 300 es
  in vec2 p; in vec2 n; in float u; in float v; in float k; in float w; // k: thickness, w: distance along the weave
  uniform vec2 size; uniform float radius, total, back, up; uniform vec3 lamp; uniform highp int shadow; // shadow: 1 on the ground, 2 on another part of the rope, which is closer; lamp: where the light is over the canvas, and how high
  out vec2 vn; out vec3 vl; out float vu, vv, vw, level;
  void main() {
    vec2 at = p + vec2(0.0, up), off = at - lamp.xy;
    float r = radius * k, far = length(off) / lamp.z, throw_ = far / (0.55 + 0.3 * far); // a low light throws a long shadow
    level = 0.5 + 0.5 / (1.0 + 0.14 * far * far); // never so dark that the name is hard to read
    vl = normalize(vec3(-off, lamp.z));
    if (shadow > 0) at += (off / max(length(off), 1.0) * throw_ + n * v * (1.55 + 0.2 * throw_)) * r * (shadow == 1 ? 1.0 : 0.7);
    else at += n * v * r * ${EDGE};
    vec2 q = at / size * 2.0 - 1.0;
    vn = n; vu = u; vv = v; vw = w;
    gl_Position = vec4(q.x, -q.y, 0.96 - 1.92 * clamp((u - back) / total, 0.0, 1.0), 1.0);
  }`;
  const FRAG = `#version 300 es
  precision highp float;
  in vec2 vn; in vec3 vl; in float vu, vv, vw, level;
  uniform float radius, total, tipLen, cap, fine, wax, shade; uniform int piece; uniform highp int shadow; uniform vec3 base, fleck, tip; uniform vec2 edge;
  out vec4 o;
  float hash(vec2 c) { return fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453); }
  void main() {
    if (shadow > 0) { // the canvas ends somewhere, the shadow should not end with a line
      float f = 1.0 - vv * vv, a = shade * (0.7 + 0.35 * level) * f * f * smoothstep(0.0, radius, total - vu) * smoothstep(0.0, edge.y, min(gl_FragCoord.y, edge.x - gl_FragCoord.y));
      o = vec4(0.0, 0.0, 0.0, shadow == 1 ? a : a * 0.5); return;
    }
    float end = piece == 1 ? min(vu, total - vu) : total - vu; // a loose piece is round at both ends
    float v = vv * ${EDGE}, rim = abs(v);
    if (cap > 0.0 && end < cap) { float e = 1.0 - end / cap; if (v * v + e * e > 1.0) discard; }
    v = clamp(v, -0.995, 0.995); float z = sqrt(1.0 - v * v), a = clamp((1.0 - rim) * fine + 0.5, 0.0, 1.0);
    vec3 nrm = vec3(vn * v, z), l = normalize(vl), c;
    if (end < tipLen) {
      float lit = max(dot(nrm, l), 0.0), ring = smoothstep(1.2, 0.0, abs(end - tipLen + 3.5)) * 0.35;
      c = tip * pow(vec3(max(0.24 + (0.3 + 0.62 * level) * lit - ring, 0.0)), vec3(0.95, 1.05, 1.2)) + pow(max(dot(nrm, normalize(l + vec3(0.0, 0.0, 1.0))), 0.0), 40.0) * 0.4 * level;
    } else {
      float th = asin(v) / 3.14159, w = vw / 1.5;
      vec2 q = vec2(th * 3.0 + w, th * 3.0 - w), g = fract(q) - 0.5, f = abs(g), cell = floor(q);
      float bump = smoothstep(0.5, 0.16, max(f.x, f.y)), tracer = step(mod(cell.x, 7.0), 0.5), near = smoothstep(7.0, 16.0, fine);
      // every strand is round itself, and twisted from finer threads
      float thread = sin((g.x + g.y * 0.45) * 31.4) * near;
      vec3 across = vec3(vn * z, -v), along = vec3(vn.y, -vn.x, 0.0);
      nrm = normalize(nrm + (g.x + 0.05 * thread) * 0.8 * (across + along) + g.y * 0.8 * (across - along));
      float lit = mix(0.4 + 0.6 * dot(nrm, l), dot(nrm, l), min(wax * 4.0, 1.0)), shine = pow(max(dot(nrm, normalize(l + vec3(0.0, 0.0, 1.0))), 0.0), 18.0);
      c = mix(base, fleck, tracer * 0.85) * (0.93 + 0.14 * hash(cell) + 0.1 * thread);
      // in little light the cord goes to rust, not to grey
      c = c * pow(vec3(mix(0.62, 1.0, bump) * (0.25 + 0.08 * level + (0.2 + 0.66 * level) * max(lit, 0.0))), vec3(0.92, 1.1, 1.35)) + vec3(1.0, 0.72, 0.4) * shine * bump * wax * level;
      // loose fibres stand off the edge
      float hair = hash(vec2(floor(vu * fine / radius * 0.8), sign(vv)));
      a = max(a, 0.6 * near * step(rim - 1.0, (hair - 0.35) * 0.2));
    }
    if (a < 0.04) discard;
    float s = (1.0 - a) * shade * 0.7 * max(-dot(vn * sign(vv), l.xy), 0.0); // what shows through the edge is the ground in its own shadow
    o = vec4(c * a, a + s);
  }`;

  class Painter {
    constructor(name) {
      const canvas = this.canvas = document.createElement('canvas'); canvas.className = name; canvas.setAttribute('aria-hidden', 'true');
      const gl = this.gl = canvas.getContext('webgl2', { antialias: false, alpha: true, premultipliedAlpha: true });
      if (!gl) throw new Error('no webgl2');
      const pr = this.pr = gl.createProgram();
      for (const [t, s] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
        const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh);
        gl.attachShader(pr, sh);
      }
      gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr) || 'no program');
      gl.useProgram(pr);
      this.u = {}; for (const k of ['size', 'radius', 'total', 'back', 'up', 'lamp', 'fine', 'wax', 'edge', 'tipLen', 'cap', 'piece', 'shadow', 'base', 'fleck', 'tip', 'shade']) this.u[k] = gl.getUniformLocation(pr, k);
      this.jobs = []; this.count = 0; painters.push(this);
      gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthFunc(gl.LEQUAL);
    }
    dye({ base, fleck, tip, shade, wax }) { const { gl, u } = this; gl.uniform1f(u.wax, wax); gl.uniform3fv(u.base, base); gl.uniform3fv(u.fleck, fleck); gl.uniform3fv(u.tip, tip); gl.uniform1f(u.shade, shade); return this; }
    size(w, h, scale = 2, up = 0) {
      const r = this.r = Math.min(devicePixelRatio || 1, scale);
      this.w = w; this.h = h; this.canvas.width = Math.round(w * r); this.canvas.height = Math.round(h * r);
      this.gl.viewport(0, 0, this.canvas.width, this.canvas.height); this.gl.uniform1f(this.u.up, up); this.gl.uniform2f(this.u.edge, this.canvas.height, 9 * r);
    }
    // rest: the length of each step before the rope was moved, so the weave travels with the rope instead of sliding along it
    draw(x, y, n, radius, tipLen, thick = null, piece = false, rest = null) {
      const { gl, pr } = this; if (!piece) { this.count = 0; this.light(); }
      if (n < 3) return;
      if (!this.buf || this.buf.length < n * 16) this.buf = new Float32Array(n * 16 + 1600);
      const b = this.buf; let u = 0, w = 0, nx = 0, ny = 1, t = 1;
      for (let i = 0, k = 0; i < n; i++) {
        const a = i ? i - 1 : 0, c = i < n - 1 ? i + 1 : i, tx = x[c] - x[a], ty = y[c] - y[a], l = dist(tx, ty);
        if (l > 1e-4) { nx = -ty / l; ny = tx / l; }
        if (thick) t = thick[i];
        if (i) { const s = dist(x[i] - x[i - 1], y[i] - y[i - 1]); u += s; w += (rest ? rest[i] : s) / (radius * t); }
        for (let s = -1; s < 2; s += 2) { b[k++] = x[i]; b[k++] = y[i]; b[k++] = nx; b[k++] = ny; b[k++] = u; b[k++] = s; b[k++] = t; b[k++] = w; }
      }
      const job = this.jobs[this.count] ||= { shape: gl.createVertexArray(), data: gl.createBuffer() }; this.count++;
      gl.bindVertexArray(job.shape); gl.bindBuffer(gl.ARRAY_BUFFER, job.data);
      if (!job.n) [['p', 2, 0], ['n', 2, 8], ['u', 1, 16], ['v', 1, 20], ['k', 1, 24], ['w', 1, 28]].forEach(([k, n, off]) => { const l = gl.getAttribLocation(pr, k); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 32, off); });
      gl.bufferData(gl.ARRAY_BUFFER, b.subarray(0, n * 16), gl.DYNAMIC_DRAW);
      this.lay(Object.assign(job, { n, u, radius, piece, cap: piece ? radius : tipLen * t / 3.4, tip: tipLen * t }));
    }
    lay({ shape, n, u, radius, piece, cap, tip }) {
      const { gl, u: U } = this; gl.bindVertexArray(shape); gl.depthMask(true); gl.depthRange(0, piece ? 0.015 : 1);
      gl.uniform1i(U.piece, piece ? 1 : 0); gl.uniform1f(U.cap, cap); gl.uniform1f(U.fine, radius * this.r);
      gl.uniform2f(U.size, this.w, this.h); gl.uniform1f(U.radius, radius); gl.uniform1f(U.total, u); gl.uniform1f(U.tipLen, tip);
      gl.uniform1i(U.shadow, 0); gl.uniform1f(U.back, 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, n * 2);
      // the shadow sits just under the cord that casts it, so it lands on the ground and on earlier passes only
      gl.depthMask(false); gl.uniform1i(U.shadow, 2); gl.blendFunc(gl.DST_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      for (const back of [5, 9]) { gl.uniform1f(U.back, radius * back); gl.drawArrays(gl.TRIANGLE_STRIP, 0, n * 2); } // it comes in by degrees where a bend turns back on itself
      gl.uniform1i(U.shadow, 1); // the ground, where two shadows are no darker than one
      gl.blendFuncSeparate(gl.ZERO, gl.ONE, gl.ONE, gl.ONE); gl.blendEquationSeparate(gl.FUNC_ADD, gl.MAX); gl.drawArrays(gl.TRIANGLE_STRIP, 0, n * 2);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.blendEquation(gl.FUNC_ADD);
    }
    // wipe the canvas and hold the lamp over it
    light(r = this.canvas.getBoundingClientRect()) {
      const { gl } = this; gl.depthMask(true); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform3f(this.u.lamp, lamp.x - r.left, lamp.y - r.top, lamp.z);
    }
    // the same rope in another light: its shape is still on the graphics card
    relight() {
      const r = this.canvas.getBoundingClientRect(); if (!this.count || r.bottom <= 0 || r.top >= innerHeight) return;
      this.light(r); for (let i = 0; i < this.count; i++) this.lay(this.jobs[i]);
    }
  }

  // The page is a room with one light in it, and the visitor carries it. It has some weight, so it comes after the hand.
  // From another page of this site it comes along, and so does a rope: see "one rope, from page to page".
  const TRIP = 'rope-under-way';
  const underWay = () => { try { const t = JSON.parse(sessionStorage.getItem(TRIP)); return t && Date.now() - t.at < 5000 ? t : null; } catch { return null; } };
  let coming = 'onpagereveal' in window ? underWay() : null; const [lx, ly, lz] = coming?.lamp || [innerWidth * 0.15, innerHeight * -0.55, phone ? 640 : 980];
  const painters = [], lamp = { x: lx, y: ly, z: lz, vx: 0, vy: 0, vz: 0, to: null, live: false, last: 0 };
  function shine(x, y) {
    if (x !== undefined) lamp.to = { x, y, z: clamp(Math.min(innerWidth, innerHeight) * 0.3, 130, 280) };
    if (!lamp.live) { lamp.live = true; lamp.last = 0; requestAnimationFrame(carry); }
  }
  function carry(t) {
    const dt = Math.min(0.034, lamp.last ? (t - lamp.last) / 1000 : 0.016), { to } = lamp, W = 9, e = Math.exp(-W * dt); let left = 0; lamp.last = t;
    if (to) for (const k of ['x', 'y', 'z']) {
      const a = lamp[k] - to[k], b = (lamp['v' + k] + W * a) * dt; lamp[k] = to[k] + (a + b) * e; lamp['v' + k] = (lamp['v' + k] - W * b) * e;
      left = Math.max(left, Math.abs(lamp[k] - to[k]) + Math.abs(lamp['v' + k]) * 0.05);
    }
    if (left < 0.4) { if (to) Object.assign(lamp, to, { vx: 0, vy: 0, vz: 0 }); lamp.live = false; } else requestAnimationFrame(carry);
    for (const p of painters) if (!(p.cord || p.pull)?.live) p.relight(); // a rope that moves takes the new light with it
  }

  // even spacing along a polyline
  function even(px, py) {
    const X = [px[0]], Y = [py[0]]; let acc = 0;
    for (let i = 1; i < px.length; i++) {
      const dx = px[i] - px[i - 1], dy = py[i] - py[i - 1], l = dist(dx, dy); let p = DS - acc;
      while (p <= l) { X.push(px[i - 1] + dx * p / l); Y.push(py[i - 1] + dy * p / l); p += DS; }
      acc = l - (p - DS);
    }
    X.push(px[px.length - 1]); Y.push(py[py.length - 1]);
    return [X, Y];
  }
  // n points, evenly far apart
  function spread(px, py, n) {
    const X = new Float32Array(n), Y = new Float32Array(n), D = [0]; for (let i = 1; i < px.length; i++) D.push(D[i - 1] + dist(px[i] - px[i - 1], py[i] - py[i - 1]));
    for (let i = 0, j = 1; i < n; i++) { const d = D[D.length - 1] * i / (n - 1); while (j < D.length - 1 && D[j] < d) j++; const f = clamp((d - D[j - 1]) / (D[j] - D[j - 1] || 1)); X[i] = px[j - 1] + (px[j] - px[j - 1]) * f; Y[i] = py[j - 1] + (py[j] - py[j - 1]) * f; }
    return [X, Y];
  }
  // svg path (absolute M and C only, as in _data/lines.yml) -> points in the host's css px
  function trace(path, host) {
    const m = path.getScreenCTM(), r = host.getBoundingClientRect(), v = path.getAttribute('d').match(/-?[\d.]+/g).map(Number);
    const ox = m.e - r.left, oy = m.f - r.top, X = [v[0] * m.a + ox], Y = [v[1] * m.d + oy];
    for (let i = 2; i < v.length; i += 6) bez(X, Y, v[i] * m.a + ox, v[i + 1] * m.d + oy, v[i + 2] * m.a + ox, v[i + 3] * m.d + oy, v[i + 4] * m.a + ox, v[i + 5] * m.d + oy, 24);
    return [X, Y];
  }
  function bez(X, Y, x1, y1, x2, y2, x3, y3, n = 60) {
    const x0 = X[X.length - 1], y0 = Y[Y.length - 1];
    for (let i = 1; i <= n; i++) { const t = i / n, v = 1 - t, a = v * v * v, b = 3 * v * v * t, c = 3 * v * t * t, d = t * t * t; X.push(a * x0 + b * x1 + c * x2 + d * x3); Y.push(a * y0 + b * y1 + c * y2 + d * y3); }
  }

  // ---------- the rope
  const RATE = 1 / 240, PULL = 90; // physics step; the spring that brings the rope home
  const bell = (d, w) => Math.exp(-0.5 * (d / w) ** 2);
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
  const spring = (t, k = 8) => t <= 0 ? 0 : 1 - Math.exp(-k * t) * (Math.cos(10 * t) + k / 10 * Math.sin(10 * t)); // goes a little too far, then sits

  // Android keeps eight WebGL contexts and drops the oldest after that, the name's first. So past this many,
  // the rope furthest off screen lends its canvas to the one coming up, and shows its SVG line until it is near again.
  // Computers keep sixteen, and there moving a big canvas costs more than it saves.
  const MOST = matchMedia('(pointer: coarse)').matches ? 7 : 14; let made = 0, lost = 0;

  class Cord {
    // shape(host) returns [X, Y, radius]
    constructor(host, shape, opt = {}) {
      Object.assign(this, { host, shape, opt, live: false, n: 0, m: 0, size: 0, spare: 0, grip: null, free: 0, stiff: 0, loose: 0, goal: 0, part: 1, lift: 0, span: 130, from: 0 });
      this.frame = this.frame.bind(this);
      if (made < MOST) this.take(); // throws if there is no WebGL2 at all
      this.measure();
      const resize = new ResizeObserver(() => this.measure());
      resize.observe(host);
      if (opt.signature) resize.observe(opt.signature.form);
      new IntersectionObserver(([e]) => { if (e.isIntersecting) this.borrow(); }, { rootMargin: '50% 0px' }).observe(host);
      new IntersectionObserver(([e]) => { this.seen = e.isIntersecting; if (this.seen) this.borrow(); if (this.seen && !opt.signature && !this.met && !still.matches) { this.met = true; setTimeout(() => this.pluck(this.n * 0.12, 150), 350); } this.wake(); }, { rootMargin: '-8% 0px' }).observe(host);
      host.addEventListener('touchmove', (e) => { if (this.grip) e.preventDefault(); }, { passive: false }); // a rope in the hand can go anywhere, and the page stays put
      cords.push(this);
    }
    take(painter) {
      if (!painter) {
        painter = new Painter('cord'); made++;
        painter.canvas.addEventListener('webglcontextlost', () => { // phones do this to pages in the background
          const c = painter.cord; made--; if (!c) return;
          c.park(); if (lost++ < 30) setTimeout(() => { if (c.seen) c.borrow(); }, 100);
        });
      }
      painter.cord = this; this.painter = painter.dye(this.opt.tone || MARIGOLD); this.canvas = painter.canvas; this.host.prepend(this.canvas);
    }
    borrow() {
      if (this.painter) return;
      if (made < MOST) { try { this.take(); } catch { return; } } else {
        const away = (c) => { const r = c.host.getBoundingClientRect(); return Math.max(r.top - innerHeight, -r.bottom); };
        const far = cords.filter((c) => c.painter && !c.seen && !c.grip).sort((a, b) => away(b) - away(a))[0]; if (!far) return;
        this.take(far.park());
      }
      if (this.n) this.show(); else this.measure();
    }
    park() {
      const p = this.painter; this.rest(); this.painter = p.cord = null; this.canvas.remove(); this.host.classList.remove('has-cord', 'pulled'); this.live = false; this.out = false;
      return p;
    }
    measure() {
      const w = this.host.clientWidth, h = this.host.clientHeight; if (!w || !h) return;
      if (!this.opt.tip && this.w === w && this.h === h) return;
      if (this.opt.signature) {
        const y = this.opt.signature.getBoundingClientRect().bottom - this.host.getBoundingClientRect().top;
        if (this.w === w && this.h === h && this.bottom === y) return;
        this.bottom = y;
      }
      const [px, py, radius] = this.shape(this.host), [X, Y] = even(px, py), n = X.length;
      this.hx = Float32Array.from(X); this.hy = Float32Array.from(Y);
      if (this.w !== w) { this.rest(); this.grip = null; } else this.carry = still.matches ? 0 : 90; // same width, new height: the field grew a line, so let the cord travel there
      this.n = n; this.radius = radius; this.w = w; this.h = h;
      this.tall = this.opt.signature ? Math.ceil(Y[n - 1] + 5 * radius) : h;
      this.tied = [this.hx, this.hy]; if (this.loose) { this.anchor = n >> 1; this.slip(); }
      if (this.painter) this.show();
    }
    show() {
      this.owed = !!coming; if (coming) { this.host.classList.add('has-cord'); return; } // a rope is on its way to this page: draw once it is known where it goes, which is before the first frame
      this.stretch();
      // paint in this same turn: sizing cleared the canvas, and the SVG line may only go once the cord is there
      if (this.writer) this.writer.resize();
      if (!this.writer || this.trip) {
        this.paint(0);
        if (!this.host.classList.contains('has-cord')) {
          // A flush alone can leave the first draw queued until the compositor reads the canvas.
          const gl = this.painter.gl;
          gl.deleteSync(gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0));
          gl.flush();
        }
      }
      this.host.classList.add('has-cord'); this.wake();
    }
    // the canvas is as big as its figure, and grows past it only while the rope is pulled
    stretch(out = false) {
      const { w, h, tall, opt, host, canvas, trip } = this, room = phone ? 130 : 240; out ||= !!trip;
      const up = opt.tip || !out ? 0 : trip ? trip.up : room, down = !out ? 0 : opt.tip ? trip ? h - tall : Math.min(room, h - tall) : trip ? trip.down : room, all = tall + up + down;
      this.out = out; this.up = up; this.down = down; host.classList.toggle('pulled', out);
      if (this.painter.w === w && this.painter.h === all) return;
      canvas.style.height = all + 'px'; canvas.style.transform = up ? 'translateY(' + -up + 'px)' : ''; // not top: that would count as a layout shift
      this.painter.size(w, all, opt.signature ? Math.min(1.75, Math.sqrt(3200000 / (w * tall))) : Math.min(2, Math.sqrt((trip ? 3200000 : out ? 2400000 : 4500000) / (w * all))), up);
    }
    rest() { this.free = 0; for (let k = 0; k < this.m * F; k += F) { this.d.fill(0, k + 3, k + 7); this.d.fill(0, k + 11, k + 13); } }
    wake() { if (this.live || !this.painter || !this.seen && !this.grip && !this.trip) return; this.live = true; this.last = 0; this.quiet = 0; requestAnimationFrame(this.frame); }
    near(x, y, max) { let best = -1, bd = max * max; const n = this.x.length; for (let i = 0; i < n; i++) { const a = this.x[i] - x, b = this.y[i] - y, d = a * a + b * b; if (d < bd) { bd = d; best = i; } } this.gap = Math.sqrt(bd); return best; }
    node(i) { if (this.bare) { this.bare = false; this.flex(this.x.slice(), this.y.slice(), 0); } let j = 1; while (j < this.m - 2 && this.d[j * F] < i) j++; return j; }
    // flick the rope at a sample; the flick runs off along it both ways
    pluck(i, speed) {
      if (!this.m) return;
      const c = this.node(i), { d } = this, a = (c - 1) * F, b = (c + 1) * F, tx = d[b + 1] - d[a + 1], ty = d[b + 2] - d[a + 2], l = dist(tx, ty) || 1;
      for (let j = Math.max(1, c - 12); j < Math.min(this.m - 1, c + 13); j++) { const f = speed * bell(j - c, 4), k = j * F; d[k + 5] += ty / l * f; d[k + 6] -= tx / l * f; }
      this.wake();
    }
    hold(i, x, y) {
      const j = this.node(i), k = j * F, { d } = this;
      this.grip = { j, ox: d[k + 1] + d[k + 3] - x, oy: d[k + 2] + d[k + 4] - y, x, y, sx: x, sy: y }; this.free = 1; this.wake();
    }
    drop() {
      if (this.goal) this.goal = this.goal > 0.3 ? 1 : 0;
      this.grip = null; this.wake();
    }
    // The tangle gives way for good. Its loops shrink, and the rope they held runs out past the edges of the window.
    slip() {
      const [bx, by] = this.tied, n = this.n, { w, h } = this, t = this.loose * this.loose * (3 - 2 * this.loose), from = this.anchor;
      const X = new Float32Array(n), Y = new Float32Array(n), at = (i) => { const f = i / (n - 1); return [bx[i] + (bx[0] + (bx[n - 1] - bx[0]) * f - bx[i]) * t, by[i] + (by[0] + (by[n - 1] - by[0]) * f - h * 0.05 * Math.sin(f * 9) * Math.sin(f * Math.PI) - by[i]) * t]; };
      [X[from], Y[from]] = at(from);
      for (const s of [-1, 1]) { // the part in the hand stays, both sides of it run out
        let [x0, y0] = [X[from], Y[from]], acc = 0, o = from + s;
        for (let q = o; q >= 0 && q < n; q += s) {
          const [x1, y1] = at(q), l = dist(x1 - x0, y1 - y0) || 1e-6; let p = DS - acc;
          for (; p <= l && o >= 0 && o < n; p += DS, o += s) { X[o] = x0 + (x1 - x0) * p / l; Y[o] = y0 + (y1 - y0) * p / l; }
          acc = l - (p - DS); x0 = x1; y0 = y1;
        }
        for (; o >= 0 && o < n; o += s) { X[o] = X[o - s] + s * DS; Y[o] = y0; }
      }
      this.hx = X; this.hy = Y;
    }
    // Move the rope for one frame. X and Y come in as its settled shape and leave as where it is now.
    flex(X, Y, dt) {
      const n = X.length, r = this.radius, seg = Math.max(9, r * 1.15); let { d } = this;
      if (!this.len || this.len.length < n) this.len = new Float32Array(n + 600);
      if (!d || d.length < n * F / 2 + 4 * F) { const old = d; d = this.d = new Float32Array(n * F / 2 + 400 * F); if (old) d.set(old); }
      // beads along the settled shape: sample, home x y, offset x y, speed x y, length to the one before, how far it hangs free, lean x y
      const { len, carry, grip } = this, had = this.m, fold = BEND.map(([s]) => 5 * r * Math.sin(Math.min(1.57, s * seg / (5 * r)))); let m = 0, run = 0; len[0] = 0;
      for (let i = 0; i < n; i++) {
        if (i) run += len[i] = dist(X[i] - X[i - 1], Y[i] - Y[i - 1]);
        if (i && run < seg && i < n - 1) continue;
        const k = m * F;
        if (m >= had) d.fill(0, k, k + F);
        else if (carry) { const ex = d[k + 1] - X[i], ey = d[k + 2] - Y[i]; if (Math.abs(ex) + Math.abs(ey) < carry) { d[k + 3] += ex; d[k + 4] += ey; d[k + 11] += ex; d[k + 12] += ey; } }
        d[k] = i; d[k + 1] = X[i]; d[k + 2] = Y[i]; for (let q = 0; q < 3; q++) { const s = BEND[q][0]; if (m >= s) d[k + BEND[q][1]] = Math.min(dist(X[i] - d[k - s * F + 1], Y[i] - d[k - s * F + 2]), fold[q]); } d[k + 7] = m ? dist(X[i] - d[k - F + 1], Y[i] - d[k - F + 2]) : 0; m++; run = 0;
      }
      const end = this.opt.tip ? m : m - 1; // only a loose tip is free, other ends are tied outside the window
      for (const j of end < m ? [0, m - 1] : [0]) d.fill(0, j * F + 3, j * F + 7);
      this.m = m; this.carry = 0; this.x = X; this.y = Y;
      if (!dt) { this.place(X, Y, 1); return false; }

      let leaning = false, pull = 0, gx = 0, gy = 0;
      if (grip) {
        grip.j = Math.min(grip.j, end - 1);
        const k = grip.j * F, ease = Math.exp(-dt * 6); grip.ox *= ease; grip.oy *= ease;
        gx = clamp(grip.x + grip.ox, 2 * r, this.w - 2 * r) - d[k + 1]; gy = clamp(grip.y + grip.oy, 2.5 * r - this.up, this.tall + this.down - 2.5 * r) - d[k + 2];
        pull = dist(grip.x - grip.sx, grip.y - grip.sy); grip.k = k;
      } else if (this.free) this.free = this.free < 0.004 ? 0 : this.free * Math.exp(-dt * 6);
      this.stiff = grip ? 1 : this.stiff * Math.exp(-dt * 6); // eases off after a pull, so that no curl gets stuck
      if (grip) { this.lift = clamp((pull - 4) / 90); this.span = 130 + pull * 0.7; this.from = grip.j; }
      const sway = grip ? 0 : swing();
      const box = hand.on && !grip && !this.drawing && (!hand.cord || hand.touch) && usable(this) ? this.host.getBoundingClientRect() : null;
      const cx = box ? hand.x - box.left : 0, cy = box ? hand.y - box.top : 0, reach = clamp(this.w * 0.15, 110, 240) * (r < 6 ? 0.7 : 1), most = 14 + r * 2.4;
      for (let j = 0, s = 0; j < m; j++) {
        const k = j * F; d[k + 9] = d[k + 10] = 0;
        // the rope hangs free around the hand, and less so further along
        d[k + 8] = this.free ? this.free * this.lift * Math.exp(-(((j - this.from) * seg / this.span) ** 2)) : 0;
        if (!j || j >= end) continue;
        if (sway) d[k + 10] = sway * (0.7 + 0.3 * Math.sin(j * 0.22)); // not all by the same amount, or it would slide like a picture
        if (!box) continue;
        const ex = cx - d[k + 1], ey = cy - d[k + 2], far = dist(ex, ey); if (far >= reach) continue;
        // lean toward the cursor: mostly sideways, a little along the rope, and never past it
        const near = 1 - (far / reach) ** 2, a = Math.max(0, k - F), b = Math.min((m - 1) * F, k + F), tx = d[b + 1] - d[a + 1], ty = d[b + 2] - d[a + 2], tl = dist(tx, ty) || 1;
        const f = Math.min(most * near * near, far * 0.85) / (far || 1), along = 0.6 * (ex * tx + ey * ty) / (tl * tl);
        d[k + 9] = f * (ex - along * tx); d[k + 10] += f * (ey - along * ty); leaning = true;
      }

      this.spare = Math.min(this.spare + dt, 0.036); let speed = 0;
      for (; this.spare >= RATE; this.spare -= RATE) speed = this.step(end, gx, gy);
      // Screens do not refresh in whole physics steps, so show the rope part way between the last two. Rounding to a step looks like stutter at 90 or 144 Hz.
      const part = this.spare / RATE;
      let off = 0; for (let k = F; k < m * F; k += F) off = Math.max(off, Math.abs(d[k + 3]) + Math.abs(d[k + 4]));
      this.quiet = speed < 2.5 ? this.quiet + 1 : 0;
      const busy = this.quiet < 10 || !grip && (!!this.free || !leaning && off > 0.12);
      if (!busy && !leaning && !grip) { this.rest(); if (this.out) this.stretch(); } // home, exactly
      if (grip) { // drawn a little rounder than it is held
        const k = grip.k, a = k - F, b = Math.min(k + F, (m - 1) * F), x = d[k + 3] = d[k + 11] = gx, y = d[k + 4] = d[k + 12] = gy; // the hand is never late
        d[k + 3] = 0.4 * x + 0.3 * (d[a + 1] + d[a + 3] + d[b + 1] + d[b + 3]) - 0.6 * d[k + 1]; d[k + 4] = 0.4 * y + 0.3 * (d[a + 2] + d[a + 4] + d[b + 2] + d[b + 4]) - 0.6 * d[k + 2];
        d[k + 11] = d[k + 3]; d[k + 12] = d[k + 4]; this.place(X, Y, part); d[k + 3] = x; d[k + 4] = y;
      } else this.place(X, Y, part);
      return busy;
    }
    step(end, gx, gy) {
      const { d, grip } = this, h = RATE, last = end * F, held = grip ? grip.k : -1; let speed = 0;
      for (let k = F; k < last; k += F) {
        const free = d[k + 8], home = PULL * (1 - 0.985 * free), slow = Math.exp(-h * (5 - 3 * free));
        d[k + 11] = d[k + 3]; d[k + 12] = d[k + 4];
        // neighbours share their speed, which is what makes it rope and not jelly
        const a = k - F, b = k + F < last ? k + F : k, sx = 0.5 * (d[a + 5] + d[b + 5]) - d[k + 5], sy = 0.5 * (d[a + 6] + d[b + 6]) - d[k + 6];
        d[k + 5] = (d[k + 5] + 0.12 * sx + h * home * (d[k + 9] - d[k + 3])) * slow;
        d[k + 6] = (d[k + 6] + 0.12 * sy + h * (home * (d[k + 10] - d[k + 4]) + 2300 * free)) * slow;
      }
      for (let k = F; k < last; k += F) { d[k + 3] += d[k + 5] * h; d[k + 4] += d[k + 6] * h; }
      if (held >= 0) { d[held + 3] = gx; d[held + 4] = gy; }
      // a bend spreads over a few beads, and no stretch of rope gets longer than it is
      for (let k = F; k < last - F; k += F) if (k !== held) {
        const a = k - F, b = k + F, free = d[k + 8], f = 0.05 + 0.3 * Math.min(1, free * 2.5), own = Math.min(1, free * 4); // hanging rope also forgets the bends it was laid in
        d[k + 3] += f * (0.5 * (d[a + 3] + d[b + 3] + own * (d[a + 1] + d[b + 1])) - d[k + 3] - own * d[k + 1]); d[k + 4] += f * (0.5 * (d[a + 4] + d[b + 4] + own * (d[a + 2] + d[b + 2])) - d[k + 4] - own * d[k + 2]);
      }
      for (let pass = 0; pass < 6; pass++) for (let q = F; q < last; q += F) {
        const k = pass & 1 ? last - q : q, a = k - F, x = d[k + 1] + d[k + 3] - d[a + 1] - d[a + 3], y = d[k + 2] + d[k + 4] - d[a + 2] - d[a + 4], l = Math.sqrt(x * x + y * y) || 1, max = d[k + 7] * 1.01; if (l <= max) continue;
        const f = 1 - max / l, fa = !a || a === held ? 0 : k === held ? 1 : 0.5, fb = k === held ? 0 : 1 - fa;
        d[a + 3] += x * f * fa; d[a + 4] += y * f * fa; d[k + 3] -= x * f * fb; d[k + 4] -= y * f * fb;
      }
      // it cannot fold tighter than its own thickness allows
      for (let pass = 0; pass < 2; pass++) for (const [s, o] of BEND) for (let k = (s + 1) * F; k < last; k += F) {
        const a = k - s * F, x = d[k + 1] + d[k + 3] - d[a + 1] - d[a + 3], y = d[k + 2] + d[k + 4] - d[a + 2] - d[a + 4], l = Math.sqrt(x * x + y * y) || 1; if (l >= d[k + o]) continue;
        const f = 0.35 * this.stiff * (1 - d[k + o] / l), fa = a === held ? 0 : 0.5, fb = k === held ? 0 : 0.5;
        d[a + 3] += x * f * fa; d[a + 4] += y * f * fa; d[k + 3] -= x * f * fb; d[k + 4] -= y * f * fb;
      }
      for (let k = F; k < last; k += F) {
        const vx = d[k + 5] = clamp((d[k + 3] - d[k + 11]) / h, -3000, 3000), vy = d[k + 6] = clamp((d[k + 4] - d[k + 12]) / h, -3000, 3000);
        speed = Math.max(speed, Math.abs(vx) + Math.abs(vy));
      }
      return speed;
    }
    shift(i) { const { d, part } = this, k = this.node(i) * F; return [3, 4].map((o) => d[k + o + 8] + (d[k + o] - d[k + o + 8]) * part); }
    // carry the beads' offsets over to every sample between them
    place(X, Y, part) {
      const { d, m } = this, top = (m - 1) * F, at = (k) => d[k + 8] + (d[k] - d[k + 8]) * part; this.part = part;
      for (let k = 0; k < top; k += F) {
        const a = Math.max(0, k - F), b = k + F, c = Math.min(top, b + F), i0 = d[k], i1 = d[b];
        for (let o = 3; o < 5; o++) {
          const A = o === 3 ? X : Y, p = at(a + o), q = at(k + o), u = at(b + o), v = at(c + o); if (!p && !q && !u && !v) continue;
          for (let i = i0; i < i1; i++) { const t = (i - i0) / (i1 - i0); A[i] += q + 0.5 * t * (u - p + t * (2 * p - 5 * q + 4 * u - v + t * (3 * (q - u) + v - p))); }
        }
      }
      X[X.length - 1] += at(top + 3); Y[Y.length - 1] += at(top + 4);
    }
    // Come in from the page before: start where its rope was on the screen, run out straight, and tie the figure of this page.
    travel(from) {
      const r = this.host.getBoundingClientRect();
      this.trip = { ...from, t: 0, x: from.x.map((x) => x - r.left), y: from.y.map((y) => y - r.top), up: Math.max(0, Math.ceil(r.top)), down: Math.max(0, Math.ceil(innerHeight - r.bottom)) };
      this.met = true; this.show();
    }
    pose(dt) {
      const q = this.trip, { w, hx, hy } = this;
      if (q.of !== hx) { const n = Math.max(q.x.length, hx.length >> 1); /* half the samples are enough on the move */ q.of = hx; q.a = spread(q.x, q.y, n); q.b = spread(hx, hy, n); }
      q.t += dt;
      const [ax, ay] = q.a, [bx, by] = q.b, n = ax.length, X = new Float32Array(n), Y = new Float32Array(n), y0 = ay[0], y1 = by[0], k = this.opt.tip ? 12 : 8; // the line under the message must not swing into the text below it
      const sx = new Float64Array(n + 1), sy = new Float64Array(n + 1), W = new Float32Array(n);
      const at = (i) => { const t = q.t - 0.16 * i / (n - 1); return [1 - ease(t / 0.36), spring(t - 0.18, k), spring(t - 0.05, k)]; }; let u0, v0, m0, du, dv, dm; // every 16th is enough
      for (let i = 0; i < n; i++) { // the left end goes first and the rest follows along the rope
        const s = i / (n - 1), x = (w + 100) * s - 50, j = i & 15;
        if (!j) { [u0, v0, m0] = at(i); [du, dv, dm] = at(i + 16); du = (du - u0) / 16; dv = (dv - v0) / 16; dm = (dm - m0) / 16; }
        const u = u0 + du * j, v = v0 + dv * j, m = m0 + dm * j;
        X[i] = x + u * (ax[i] - x) + v * (bx[i] - x); Y[i] = y0 + (y1 - y0) * m + u * (ay[i] - y0) + v * (by[i] - y1);
        W[i] = clamp(1.6 - 1.6 * Math.max(u, v)) * this.radius * 6 / DS; sx[i + 1] = sx[i] + X[i]; sy[i + 1] = sy[i] + Y[i];
      }
      // half way it is too loose to hold a tight bend
      for (let i = 1; i < n - 1; i++) { const o = Math.min(Math.round(W[i]), i, n - 1 - i); if (o) { X[i] = (sx[i + o + 1] - sx[i - o]) / (2 * o + 1); Y[i] = (sy[i + o + 1] - sy[i - o]) / (2 * o + 1); } }
      return [X, Y];
    }
    ride(dt) {
      const q = this.trip, tone = this.opt.tone || MARIGOLD, [X, Y] = this.pose(dt), f = ease(q.t / 0.3), mix = (a, b) => a.map ? a.map((v, i) => v + (b[i] - v) * f) : a + (b - a) * f;
      const held = this.grip || this.free || hand.on; if (held) this.flex(X, Y, dt); else { this.x = X; this.y = Y; } this.bare = !held;
      if (q.tone && f <= 1) this.painter.dye(Object.fromEntries(Object.keys(tone).map((k) => [k, mix(q.tone[k], tone[k])])));
      const r = q.r + (this.radius - q.r) * ease(q.t / 0.6);
      this.painter.draw(X, Y, X.length, r, q.tip || this.opt.tip ? r * 3.4 : 0, null, false, held ? this.len : null);
      if (q.t > 1.15) { this.trip = null; this.bare = false; this.painter.dye(tone); this.stretch(!!this.grip); (this.writer || this).paint(0); }
      return true;
    }
    paint(dt) {
      if (this.trip) return this.ride(dt);
      const { grip } = this;
      if (this.host.matches('.fig-lost')) {
        if (grip) { const pull = dist(grip.x - grip.sx, grip.y - grip.sy); if (!this.loose) this.anchor = this.d[grip.j * F]; if (this.loose < 1) this.goal = Math.max(this.goal, clamp((pull - 40) / (this.w * 0.3))); }
        if (this.loose !== this.goal && dt) { const by = (this.goal - this.loose) * (1 - Math.exp(-dt * (grip ? 9 : 4))); this.loose = Math.abs(this.goal - this.loose) < 0.002 ? this.goal : this.loose + by; this.slip(); this.quiet = 0; }
      }
      const X = this.hx.slice(), Y = this.hy.slice(), busy = this.flex(X, Y, dt);
      this.painter.draw(X, Y, this.n, this.radius, this.opt.tip ? this.radius * 3.4 : 0, null, false, this.len);
      return busy || this.loose !== this.goal;
    }
    frame(t) {
      if (!this.painter) return;
      const dt = Math.min(0.034, this.last ? (t - this.last) / 1000 : 0.016); this.last = t;
      const busy = (this.trip ? this : this.writer || this).paint(dt);
      this.live = !!busy && (this.seen || !!this.grip || !!this.trip);
      if (this.live) requestAnimationFrame(this.frame);
    }
  }
  const F = 16, BEND = [[2, 13], [4, 14], [6, 15]]; // numbers kept per bead; how close beads this far apart may come, and where that is kept

  // One hand for every rope on the page. The rope leans toward the mouse, and can be picked up anywhere.
  // A finger has no hover, so there the rope leans while it is pressed, and swings a little when the page is flung.
  const cords = [], hand = { x: 0, y: 0, on: false, cord: null, touch: false, speed: 0, at: 0, top: 0 };
  const swing = () => { const v = hand.speed * Math.exp((hand.at - performance.now()) / 90); return Math.abs(v) < 0.05 ? 0 : clamp(v * 4, -9, 9); };
  const usable = (c) => c.seen && c.painter && !!c.host.closest('dialog') === document.documentElement.classList.contains('is-writing');
  function find(e, room) {
    const block = e.target.closest?.('a,button,textarea,label'); let best = null, gap = Infinity;
    for (const c of cords) if (usable(c) && !(block && !block.contains(c.host))) {
      const r = c.host.getBoundingClientRect(), i = c.near(e.clientX - r.left, e.clientY - r.top, c.radius + room);
      if (i >= 0 && c.gap < gap) { gap = c.gap; best = { c, i }; }
    }
    return best;
  }
  // only on the element under the pointer: a class on the page would restyle all of it each time the mouse crosses a rope
  function cursor(el, name) {
    if (hand.over === el && hand.look === name) return;
    if (hand.look) hand.over.style.cursor = '';
    if (name) el.style.cursor = name; hand.over = el; hand.look = name;
  }
  function follow() {
    if (hand.on) for (const c of cords) if (usable(c)) { const r = c.host.getBoundingClientRect(); if (c.live || c.near(hand.x - r.left, hand.y - r.top, 240) >= 0) c.wake(); }
  }
  function moveTo(e) {
    const { cord, press } = hand;
    if (cord && e.pointerId === hand.id) {
      const dx = e.clientX - press.clientX, dy = e.clientY - press.clientY;
      // a finger that goes up or down at once is scrolling, so it picks the rope up by going sideways or by resting on it first
      if (!hand.moved && (hand.touch && !cord.grip ? Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy) : dist(dx, dy) > 4)) { hand.moved = true; cord.stretch(true); if (!cord.grip) { const r = cord.host.getBoundingClientRect(); hand.on = false; cord.hold(hand.i, e.clientX - r.left, e.clientY - r.top); } }
      if (cord.grip) { const r = cord.host.getBoundingClientRect(); cord.grip.x = e.clientX - r.left; cord.grip.y = e.clientY - r.top; cord.wake(); }
    }
    if (e.pointerType !== 'mouse') return;
    hand.x = e.clientX; hand.y = e.clientY; hand.on = true; hand.touch = false; shine(hand.x, hand.y);
    if (!cord) { cursor(e.target, !e.buttons && find(e, 10) ? 'grab' : ''); follow(); } else cursor(e.target, 'grabbing');
  }
  function letGo(e) {
    const { cord } = hand; if (!cord || e.pointerId !== hand.id) return;
    hand.cord = null; cursor(e.target, ''); if (hand.touch) hand.on = false;
    if (cord.grip) cord.drop(); else cord.wake();
    if (!hand.moved && e.type === 'pointerup') { cord.pluck(hand.i, 420); if (cord.opt.tap) cord.opt.tap(); }
    follow();
  }
  addEventListener('pointermove', moveTo);
  addEventListener('pointerdown', (e) => {
    const mouse = e.pointerType === 'mouse'; hand.touch = !mouse;
    hand.moved = false; if (hand.cord || e.button || !e.isPrimary) return;
    const hit = find(e, mouse ? 12 : 20); if (!hit) return;
    const r = hit.c.host.getBoundingClientRect();
    Object.assign(hand, { cord: hit.c, i: hit.i, id: e.pointerId, press: e });
    if (mouse) { e.preventDefault(); cursor(e.target, 'grabbing'); hit.c.hold(hit.i, e.clientX - r.left, e.clientY - r.top); }
    else { // a finger may still turn out to be scrolling
      hand.x = e.clientX; hand.y = e.clientY; hand.on = true; hit.c.wake();
      setTimeout(() => {
        if (hand.press !== e || hand.cord !== hit.c || hit.c.grip) return;
        const r = hit.c.host.getBoundingClientRect(); hand.on = false; hit.c.stretch(true); hit.c.hold(hit.i, hand.x - r.left, hand.y - r.top); navigator.vibrate?.(8);
      }, 170);
    }
  });
  addEventListener('contextmenu', (e) => { if (hand.touch && hand.cord?.grip) e.preventDefault(); }); // the menu of a link under the rope
  addEventListener('pointerup', letGo); addEventListener('pointercancel', letGo);
  addEventListener('mousedown', (e) => { if (hand.cord) e.preventDefault(); });
  addEventListener('dragstart', (e) => { if (hand.cord) e.preventDefault(); });
  addEventListener('click', (e) => { if (hand.moved && e.detail) { hand.moved = false; e.preventDefault(); e.stopImmediatePropagation(); } }, true); // a drag is not a click
  addEventListener('scroll', (e) => {
    const gap = e.timeStamp - hand.at, v = clamp((scrollY - hand.top) / Math.max(8, gap), -4, 4);
    hand.speed = still.matches || !hand.touch || gap > 200 ? 0 : hand.speed + (v - hand.speed) * 0.3; hand.at = e.timeStamp; hand.top = scrollY;
    if (hand.speed) for (const c of cords) if (usable(c)) c.wake();
    if (hand.touch && !hand.down && !tilt.on) shine(innerWidth * (0.5 + 0.42 * Math.sin(scrollY / 280)), innerHeight * 0.32); else shine(); // on a phone the light swings from side to side as the page goes by
    follow();
  }, { passive: true });
  for (const type of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) addEventListener(type, (e) => { const f = e.touches[0]; hand.down = !!f; if (f) shine(f.clientX, f.clientY); }, { passive: true }); // unlike pointer events these go on while the page scrolls
  // A phone is never held quite still, and the light rolls with it. An iPhone sends nothing unless the visitor is asked first, so there it keeps to finger and scroll.
  const tilt = { on: false, x: 0, y: 0, atX: 99, atY: 99 };
  if (matchMedia('(pointer: coarse)').matches) addEventListener('deviceorientation', ({ beta, gamma }) => {
    if (beta === null || still.matches || innerWidth > innerHeight) return;
    if (!tilt.on) Object.assign(tilt, { on: true, x: gamma, y: beta });
    tilt.x += (gamma - tilt.x) * 0.004; tilt.y += (beta - tilt.y) * 0.004; // however it is held becomes the middle
    const x = clamp((gamma - tilt.x) / 16, -1, 1), y = clamp((beta - tilt.y) / 16, -1, 1);
    if (hand.down || Math.abs(x - tilt.atX) + Math.abs(y - tilt.atY) < 0.08) return; // a steady hand costs nothing
    tilt.atX = x; tilt.atY = y; shine(innerWidth * (0.5 + 0.6 * x), innerHeight * (0.35 + 0.45 * y));
  });
  document.addEventListener('mouseleave', () => { follow(); hand.on = false; });

  // The pull cord that hangs from the top of the window on wide screens
  class Pull {
    constructor(link, open) {
      this.link = link; this.open = open; this.on = false; this.live = false; this.W = 260; this.H = 420;
      this.painter = new Painter('pull-cord').dye(MARIGOLD); this.painter.pull = this; link.before(this.painter.canvas); this.painter.size(this.W, this.H); link.classList.add('has-cord');
      this.N = 13; this.seg = 13; this.p = Array.from({ length: this.N }, (_, i) => ({ x: 150 + i * 2, y: -190 + i * 13, ox: 150 + i * 2, oy: -190 + i * 13 }));
      this.top = -190; this.frame = this.frame.bind(this);
      let sy = scrollY;
      addEventListener('scroll', () => { const d = scrollY - sy; sy = scrollY; if (!this.on || still.matches) return; const f = Math.max(-26, Math.min(26, d)); this.p.forEach((q, i) => { q.ox -= f * 0.0055 * i / this.N; q.oy += f * 0.005 * i / this.N; }); this.wake(); }, { passive: true });
      link.addEventListener('pointerenter', () => { if (this.drag) return; this.p.forEach((q, i) => { q.ox -= 0.11 * i / this.N; }); this.wake(); });
      link.addEventListener('dragstart', (e) => e.preventDefault());
      link.addEventListener('pointerdown', (e) => { if (e.button) return; link.setPointerCapture(e.pointerId); this.drag = { x: e.clientX, y: e.clientY, bx: this.p[this.N - 1].x, by: this.p[this.N - 1].y, dx: 0, dy: 0 }; this.wake(); });
      link.addEventListener('pointermove', (e) => { const d = this.drag; if (!d) return; d.dx = e.clientX - d.x; d.dy = e.clientY - d.y; if (d.dy > 70) { this.drag = null; this.skip = true; setTimeout(() => { this.skip = false; }, 400); this.open(); } });
      const up = () => { if (this.drag && dist(this.drag.dx, this.drag.dy) > 8) { this.skip = true; setTimeout(() => { this.skip = false; }, 50); } this.drag = null; };
      link.addEventListener('pointerup', up); link.addEventListener('pointercancel', up);
      link.addEventListener('click', (e) => { if (this.skip) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
    }
    end() { return this.on || still.matches ? -8 : -190; } // with reduced motion it hangs there all the time, and fades in and out
    show(on) { if (on === this.on) return; this.on = on; this.link.classList.toggle('is-out', on); if (still.matches && this.top !== -8) { this.top = -8; for (let i = 0; i < 4000; i++) this.sim(); } this.wake(); }
    tip() { const r = this.painter.canvas.getBoundingClientRect(), q = this.p[this.N - 1]; return [r.left + q.x, r.top + q.y]; }
    wake() { if (!this.live) { this.live = true; requestAnimationFrame(this.frame); } }
    sim() { // one 240th of a second
      const p = this.p; let e = 0;
      p[0].ox = 150; p[0].oy = this.top; this.top += (this.end() - this.top) * 0.0127; p[0].x = 150; p[0].y = this.top;
      for (let i = 1; i < this.N; i++) { const q = p[i], vx = (q.x - q.ox) * 0.996, vy = (q.y - q.oy) * 0.996; q.ox = q.x; q.oy = q.y; q.x += vx; q.y += vy + 0.01; }
      const d = this.drag, l = p[this.N - 1];
      for (let k = 0; k < 8; k++) {
        for (let i = 1; i < this.N; i++) { const a = p[i - 1], b = p[i], x = b.x - a.x, y = b.y - a.y, r = dist(x, y) || 1, f = (r - this.seg) / r; if (i === 1) { b.x -= x * f; b.y -= y * f; } else { a.x += x * f / 2; a.y += y * f / 2; b.x -= x * f / 2; b.y -= y * f / 2; } }
        const s = p[this.N - 2], r = p[this.N - 3]; s.x += ((r.x + l.x) / 2 - s.x) * 0.6; s.y += ((r.y + l.y) / 2 - s.y) * 0.6; // the tip does not bend
        if (d) { l.x = d.bx + Math.max(-90, Math.min(90, d.dx)); l.y = d.by + Math.max(-60, Math.min(80, d.dy)); }
      }
      for (const q of p) e = Math.max(e, Math.abs(q.x - q.ox) + Math.abs(q.y - q.oy)); return e;
    }
    frame(t) {
      const gap = this.last ? Math.min(60, t - this.last) : 16.7; this.last = t; this.owed = (this.owed || 0) + gap * 0.24;
      let e = 9; while (this.owed >= 1) { this.owed--; e = this.sim(); }
      const X = [], Y = [], part = this.owed, p = this.p.map((q) => ({ x: q.ox + (q.x - q.ox) * part, y: q.oy + (q.y - q.oy) * part }));
      for (let i = 0; i < this.N - 1; i++) { const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(this.N - 1, i + 2)]; for (let j = 0; j < 5; j++) { const t = j / 5, t2 = t * t, t3 = t2 * t; for (const [A, k] of [[X, 'x'], [Y, 'y']]) A.push(0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t3)); } }
      const l = p[this.N - 1], m = p[this.N - 2]; X.push(l.x); Y.push(l.y);
      this.painter.draw(X, Y, X.length, 7, 26);
      const tilt = Math.max(-0.5, Math.min(0.5, Math.atan2(m.x - l.x, l.y - m.y)));
      this.link.style.transform = 'translate(' + (l.x - 150).toFixed(1) + 'px,' + l.y.toFixed(1) + 'px) rotate(' + tilt.toFixed(3) + 'rad)';
      if (e > 0.006 || this.drag || Math.abs(this.top - this.end()) > 0.3) requestAnimationFrame(this.frame); else { this.live = false; this.last = 0; }
    }
  }

  // from the last point, sweep down the right side and run back left under a field
  function tail(X, Y, host, area, right) {
    const r = host.getBoundingClientRect(), a = area.getBoundingClientRect(), w = host.clientWidth, xr = Math.min(w * right, w - 16), x0 = a.left - r.left, y = a.bottom - r.top + (innerWidth < 760 ? 11 : 20), px = X[X.length - 1], py = Y[Y.length - 1], drop = y - py, R = Math.min(110, drop * 0.42, w * 0.2);
    bez(X, Y, px + (xr - px) * 0.75, py - (py > 0 ? R * 0.35 : -R * 0.5), xr, py + drop * 0.12, xr, y - R);
    bez(X, Y, xr, y - R * 0.45, xr - R * 0.55, y, xr - R, y);
    X.push(x0); Y.push(y);
  }

  // The page calls these from small inline scripts while it is still being parsed, so the first paint is already the settled one.
  const build = (host, shape, opt) => { if (host.cord) return host.cord; try { return host.cord = new Cord(host, shape, opt); } catch { document.documentElement.classList.remove('cords'); return null; } };
  function figure(fig) {
    const path = [...fig.querySelectorAll('.fig-line')].pop();
    return build(fig, (h) => {
      let [X, Y] = trace(path, h); const w = h.clientWidth, keep = X.map((x) => x > -50 && x < w + 50), a = Math.max(0, keep.indexOf(true) - 1), b = keep.lastIndexOf(true) + 2;
      X = X.slice(a, b); Y = Y.slice(a, b); if (X[0] > -40) { X.unshift(-50); Y.unshift(Y[0]); } if (X[X.length - 1] < w + 40) { X.push(w + 50); Y.push(Y[Y.length - 1]); }
      return [X, Y, parseFloat(getComputedStyle(h).getPropertyValue('--r')) || 9];
    }, { tone: fig.closest('.end') ? MAROON : MARIGOLD });
  }
  function hero(el) {
    const path = el.querySelector('.hero-name .fig-line'), area = el.querySelector('textarea');
    build(el, (h) => {
      const [X, Y] = trace(path, h); // run in from the edge of the window
      if (X[0] > -20) { X.unshift(-30); Y.unshift(Y[0] + 4); }
      tail(X, Y, h, area, innerWidth > 1000 ? 0.955 : 0.965);
      return [X, Y, Math.max(4, Math.min(11.5, h.clientWidth * 0.0072))];
    }, { tip: true, signature: area });
  }
  // ---------- one rope, from page to page
  // The page being left says where its rope is on the screen. The next one takes it from there (travel, above), once its first frame is due.
  // Browsers without these two events show the settled page. So do a reload and a visit from elsewhere.
  let picked = null;
  addEventListener('click', (e) => { picked = e.target.closest?.('a')?.querySelector('.fig')?.cord; });
  addEventListener('pageswap', (e) => {
    if (!e.viewTransition) return; // a reload, a typed address, another site
    const off = (c) => { const r = c.host.getBoundingClientRect(); return Math.max(0, r.top - innerHeight, -r.bottom) * 9 + Math.abs(r.top + r.bottom - innerHeight); };
    const c = picked?.x ? picked : cords.filter((c) => c.x && !c.host.closest('dialog')).sort((a, b) => off(a) - off(b))[0]; if (!c) return;
    const r = c.host.getBoundingClientRect(); let top = Infinity, low = -Infinity; for (const y of c.y) { top = Math.min(top, y + r.top); low = Math.max(low, y + r.top); }
    const hid = low < 0 ? 30 - low - 60 : top > innerHeight ? innerHeight + 30 - top : 0; // out of sight: it waits just past the edge
    const half = (v) => v.filter((_, i) => !(i & 1) || i === v.length - 1), at = (v, o) => Array.from(v, (p) => Math.round((p + o) * 10) / 10);
    try { sessionStorage.setItem(TRIP, JSON.stringify({ at: Date.now(), from: location.pathname, x: at(half(c.x), r.left), y: at(half(c.y), r.top + hid), r: c.trip ? c.trip.r : c.radius, tip: !!c.opt.tip, tone: hid ? null : c.opt.tone, lamp: [lamp.x, lamp.y, lamp.z] })); } catch { return; }
    if (!hid && c.painter) c.canvas.style.viewTransitionName = 'rope'; // apart from the rest of the page, or it would fade out as a picture
  });
  addEventListener('pagereveal', (e) => {
    picked = null; for (const c of cords) if (c.canvas) c.canvas.style.viewTransitionName = '';
    const trip = underWay(); coming = null; try { sessionStorage.removeItem(TRIP); } catch { /* no rope to follow */ }
    const c = trip && arrive(trip, e.viewTransition); const late = [];
    for (const o of cords) if (o.owed && o !== c && o.painter) { if (o.host.getBoundingClientRect().top < innerHeight) o.show(); else late.push(o); }
    setTimeout(() => { for (const o of late) if (o.owed && o.painter) o.show(); }, 80); // the ones below the first screen can wait until it is there
  });
  function arrive(trip, change) {
    if (!document.documentElement.classList.contains('cords')) return null;
    if (lamp.x !== trip.lamp[0] || lamp.y !== trip.lamp[1]) { [lamp.x, lamp.y, lamp.z] = trip.lamp; for (const p of painters) p.relight(); } // a page kept from before still has its old light
    const figs = [...document.querySelectorAll('[data-hero], [data-cord]')].filter((f) => { const r = f.getBoundingClientRect(), y = (r.top + r.bottom) / 2; return y > 0 && y < innerHeight; });
    const to = figs.find((f) => f.closest('a')?.pathname === trip.from) || figs[0], c = to && (to.cord || !to.matches('[data-hero]') && figure(to)); if (!c || !c.painter) return null;
    c.travel(trip);
    if (!change) return c;
    const root = document.documentElement; root.classList.add('has-trip'); c.canvas.style.viewTransitionName = 'rope';
    const over = () => { root.classList.remove('has-trip'); c.canvas.style.viewTransitionName = ''; }; change.finished.then(over, over); return c;
  }

  // put a draft into a composer: its text, the size of the type, which buttons show, the height
  function fill(form, draft) {
    const area = form.querySelector('textarea');
    const writing = !!draft.trim();
    if (form.id === 'hero') {
      // Freeze the auto margin before wrapped text and the send buttons consume it.
      if (!writing || form.pinnedWidth !== innerWidth) form.style.marginTop = '';
      if (writing && !form.style.marginTop) {
        form.style.marginTop = getComputedStyle(form).marginTop;
        form.pinnedWidth = innerWidth;
      }
    }
    if (area.value !== draft) area.value = draft;
    form.classList.toggle('has-text', writing); form.dataset.len = draft.length > 260 ? 'long' : draft.length > 90 ? 'mid' : '';
    if (form.closest('dialog:not([open])')) return; // measuring a closed sheet would lay out the whole page early for nothing
    area.style.height = ''; if (area.scrollHeight > area.clientHeight + 2) area.style.height = area.scrollHeight + 'px';
  }
  const KEY = 'draft-to-yogendra';
  const saved = () => { try { return localStorage.getItem(KEY) || ''; } catch { return ''; } };
  // that a message went to their mail, for the greeting next time: the name they gave, and a number to know the text by, not the text
  const SENT = 'sent-to-yogendra';
  const stamp = (text) => { let n = 7; for (const c of text.trim()) n = (n * 31 + c.codePointAt(0)) | 0; return n; };
  const sent = () => { try { return JSON.parse(localStorage.getItem(SENT)); } catch { return null; } };
  function note(text) {
    const s = text.trim().normalize('NFC').replaceAll('’', "'");
    const m = s.match(/(?:\b(?:[Ii]'m|[Ii]m|[Ii] am|[Mm]y name(?: is|'s)|[Tt]his is)|(?:^|\n)(?:-|[Rr]egards,|[Tt]hanks,|[Cc]heers,|[Bb]est,))\s+(\p{Lu}[^\s,!.?:;]*)/u) || s.match(/(?:^|\n)(\p{Lu}[^\s,!.?:;]*) here\b/u);
    try { localStorage.setItem(SENT, JSON.stringify({ stamp: stamp(text), name: m ? m[1] : sent()?.name || '' })); } catch { /* private mode */ }
  }
  function composer(form) { if (phone) form.querySelector('textarea').placeholder = 'type here'; fill(form, saved()); }

  window.Line = { Painter, MARIGOLD, hand, stamp, sent, note, step: DS, bez, Cord, Pull, tail, figure, hero, composer, fill, saved, KEY, still, MAROON };
})();