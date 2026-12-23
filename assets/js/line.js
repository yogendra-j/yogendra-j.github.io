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

  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const phone = innerWidth < 760; // read once, up here: asking later makes the browser lay out the whole page first
  const DS = phone ? 1.7 : 4; // css px between samples
  const MARIGOLD = { base: [0.965, 0.627, 0.098], fleck: [0.62, 0.13, 0.11], tip: [0.96, 0.9, 0.83], shade: [0.07, 0.0, 0.015, 0.62] };
  const MAROON = { base: [0.36, 0.055, 0.1], fleck: [0.93, 0.6, 0.35], tip: [0.13, 0.02, 0.04], shade: [0.45, 0.19, 0.0, 0.42] };

  const VERT = `#version 300 es
  in vec2 p; in vec2 n; in float u; in float v; in float k; in float w; // k: thickness, w: distance along the weave
  uniform vec2 size; uniform float radius, total, spread, back; uniform vec2 shift;
  out vec2 vn; out float vu, vv, vw;
  void main() {
    vec2 q = (p + n * v * radius * k * spread + shift * k) / size * 2.0 - 1.0;
    vn = n; vu = u; vv = v; vw = w;
    gl_Position = vec4(q.x, -q.y, 0.96 - 1.92 * clamp((u - back) / total, 0.0, 1.0), 1.0);
  }`;
  const FRAG = `#version 300 es
  precision highp float;
  in vec2 vn; in float vu, vv, vw;
  uniform float radius, total, tipLen, cap; uniform int piece; uniform int shadow; uniform vec3 base, fleck, tip; uniform vec4 shade;
  out vec4 o;
  float hash(vec2 c) { return fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453); }
  void main() {
    if (shadow == 1) { float f = 1.0 - vv * vv; float a = shade.a * f * f * smoothstep(0.0, radius, total - vu); o = vec4(shade.rgb * a, a); return; }
    float end = piece == 1 ? min(vu, total - vu) : total - vu; // a loose piece is round at both ends
    if (cap > 0.0 && end < cap) { float e = 1.0 - end / cap; if (vv * vv + e * e > 1.0) discard; }
    float v = clamp(vv, -0.999, 0.999), z = sqrt(1.0 - v * v);
    vec3 nrm = normalize(vec3(vn * v, z));
    float lit = max(dot(nrm, normalize(vec3(-0.45, -0.75, 0.75))), 0.0);
    vec3 c;
    if (end < tipLen) {
      float ring = smoothstep(1.2, 0.0, abs(end - tipLen + 3.5)) * 0.35;
      c = tip * (0.32 + 0.8 * lit - ring) + pow(lit, 24.0) * 0.18;
    } else {
      float th = asin(v) / 3.14159, w = vw / 1.5;
      vec2 q = vec2(th * 3.0 + w, th * 3.0 - w), f = abs(fract(q) - 0.5), cell = floor(q);
      float bump = smoothstep(0.5, 0.16, max(f.x, f.y));
      float tracer = step(mod(cell.x, 7.0), 0.5);
      c = mix(base, fleck, tracer * 0.85) * (0.93 + 0.14 * hash(cell));
      c *= mix(0.62, 1.0, bump) * (0.3 + 0.86 * lit);
    }
    o = vec4(c, 1.0);
  }`;

  class Painter {
    constructor(canvas, tone) {
      const gl = this.gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true });
      if (!gl) throw new Error('no webgl2');
      this.canvas = canvas; this.tone = tone;
      const pr = this.pr = gl.createProgram();
      for (const [t, s] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
        const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh);
        gl.attachShader(pr, sh);
      }
      gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr) || 'no program');
      gl.useProgram(pr);
      this.u = {}; for (const k of ['size', 'radius', 'total', 'spread', 'back', 'shift', 'tipLen', 'cap', 'piece', 'shadow', 'base', 'fleck', 'tip', 'shade']) this.u[k] = gl.getUniformLocation(pr, k);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
      [['p', 2, 0], ['n', 2, 8], ['u', 1, 16], ['v', 1, 20], ['k', 1, 24], ['w', 1, 28]].forEach(([k, n, off]) => { const l = gl.getAttribLocation(pr, k); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 32, off); });
      gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthFunc(gl.LEQUAL);
      gl.uniform3fv(this.u.base, tone.base); gl.uniform3fv(this.u.fleck, tone.fleck); gl.uniform3fv(this.u.tip, tone.tip); gl.uniform4fv(this.u.shade, tone.shade);
    }
    size(w, h, scale = 2) {
      const r = Math.min(devicePixelRatio || 1, scale);
      this.w = w; this.h = h; this.canvas.width = Math.round(w * r); this.canvas.height = Math.round(h * r);
      this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    }
    draw(x, y, n, radius, tipLen, thick = null, piece = false) {
      const gl = this.gl; gl.depthMask(true); if (!piece) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); }
      if (n < 3) return;
      if (!this.buf || this.buf.length < n * 16) this.buf = new Float32Array(n * 16 + 1600);
      const b = this.buf; let u = 0, w = 0, nx = 0, ny = 1, t = 1;
      for (let i = 0, k = 0; i < n; i++) {
        const a = i ? i - 1 : 0, c = i < n - 1 ? i + 1 : i, tx = x[c] - x[a], ty = y[c] - y[a], l = Math.hypot(tx, ty);
        if (l > 1e-4) { nx = -ty / l; ny = tx / l; }
        if (thick) t = thick[i];
        if (i) { const s = Math.hypot(x[i] - x[i - 1], y[i] - y[i - 1]); u += s; w += s / (radius * t); }
        for (let s = -1; s < 2; s += 2) { b[k++] = x[i]; b[k++] = y[i]; b[k++] = nx; b[k++] = ny; b[k++] = u; b[k++] = s; b[k++] = t; b[k++] = w; }
      }
      gl.bufferData(gl.ARRAY_BUFFER, b.subarray(0, n * 16), gl.DYNAMIC_DRAW);
      const U = this.u;
      gl.depthRange(0, piece ? 0.015 : 1);
      gl.uniform1i(U.piece, piece ? 1 : 0); gl.uniform1f(U.cap, piece ? radius : tipLen * t / 3.4);
      gl.uniform2f(U.size, this.w, this.h); gl.uniform1f(U.radius, radius); gl.uniform1f(U.total, u); gl.uniform1f(U.tipLen, tipLen * t);
      gl.uniform1i(U.shadow, 0); gl.uniform1f(U.spread, 1); gl.uniform1f(U.back, 0); gl.uniform2f(U.shift, 0, 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, n * 2);
      // the shadow sits just under the cord that casts it, so it lands on the ground and on earlier passes only
      gl.depthMask(false); gl.uniform1i(U.shadow, 1); gl.uniform1f(U.spread, 1.9); gl.uniform1f(U.back, radius * 7); gl.uniform2f(U.shift, radius * 0.3, radius * 0.75);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, n * 2);
    }
  }

  // even spacing along a polyline
  function even(px, py) {
    const X = [px[0]], Y = [py[0]]; let acc = 0;
    for (let i = 1; i < px.length; i++) {
      const dx = px[i] - px[i - 1], dy = py[i] - py[i - 1], l = Math.hypot(dx, dy); let p = DS - acc;
      while (p <= l) { X.push(px[i - 1] + dx * p / l); Y.push(py[i - 1] + dy * p / l); p += DS; }
      acc = l - (p - DS);
    }
    X.push(px[px.length - 1]); Y.push(py[py.length - 1]);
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

  class Cord {
    // shape(host) returns [X, Y, radius]
    constructor(host, shape, opt = {}) {
      Object.assign(this, { host, shape, opt, live: false, n: 0, follow: 0, idx: -1, pulled: null, cut: 0 });
      const c = this.canvas = document.createElement('canvas'); c.className = 'cord'; c.setAttribute('aria-hidden', 'true');
      this.painter = new Painter(c, opt.tone || MARIGOLD);
      host.prepend(c);
      c.addEventListener('webglcontextlost', () => { document.documentElement.classList.remove('cords'); host.classList.remove('has-cord'); c.remove(); this.dead = true; });
      this.frame = this.frame.bind(this);
      this.measure();
      const resize = new ResizeObserver(() => this.measure());
      resize.observe(host);
      if (opt.signature) resize.observe(opt.signature.form);
      new IntersectionObserver(([e]) => { this.seen = e.isIntersecting; if (this.seen && !opt.signature && !this.met) { this.met = true; setTimeout(() => this.stir(), 350); } this.wake(); }, { rootMargin: '-8% 0px' }).observe(host);
      if (!opt.signature) this.pointer();
    }
    measure() {
      if (this.dead) return;
      const w = this.host.clientWidth, h = this.host.clientHeight; if (!w || !h) return;
      if (!this.opt.tip && this.w === w && this.h === h) return;
      if (this.opt.signature) {
        const y = this.opt.signature.getBoundingClientRect().bottom - this.host.getBoundingClientRect().top;
        if (this.w === w && this.h === h && this.bottom === y) return;
        this.bottom = y;
      }
      const [px, py, radius] = this.shape(this.host), [X, Y] = even(px, py), n = X.length;
      const grow = (old) => { const a = new Float32Array(n); if (old) a.set(old.subarray(0, Math.min(n, old.length))); return a; };
      const ox = this.hx, oy = this.hy, on = this.n;
      this.dx = grow(this.dx); this.dy = grow(this.dy); this.vx = grow(this.vx); this.vy = grow(this.vy);
      this.hx = Float32Array.from(X); this.hy = Float32Array.from(Y); this.x = new Float32Array(n); this.y = new Float32Array(n);
      // same width, new height: the field grew a line, so let the cord travel there
      if (on && !this.opt.signature && !still.matches && this.w === w) for (let i = 0; i < Math.min(n, on); i++) { const ex = ox[i] - X[i], ey = oy[i] - Y[i]; if (Math.hypot(ex, ey) < 90) { this.dx[i] += ex; this.dy[i] += ey; this.follow = 420; } }
      this.n = n; this.radius = radius; this.cut = n - 1; this.idx = -1; this.pulled = null;
      const height = this.opt.signature ? Math.ceil(Y[n - 1] + 3 * radius) : h;
      if (this.w !== w || this.painter.h !== height) {
        if (this.opt.signature) this.canvas.style.height = height + 'px';
        this.painter.size(w, height, this.opt.signature ? Math.min(1.75, Math.sqrt(3200000 / (w * height))) : 2);
      }
      this.w = w; this.h = h;
      // paint in this same turn: sizing cleared the canvas, and the SVG line may only go once the cord is there
      for (let i = 0; i < n; i++) { this.x[i] = X[i] + this.dx[i]; this.y[i] = Y[i] + this.dy[i]; }
      if (this.writer) this.writer.resize();
      else {
        this.paint();
        if (!on) {
          // A flush alone can leave the first draw queued until the compositor reads the canvas.
          const gl = this.painter.gl;
          gl.deleteSync(gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0));
          gl.flush();
        }
      }
      this.host.classList.add('has-cord'); this.wake();
    }
    paint() { this.painter.draw(this.x, this.y, this.n, this.radius, this.opt.tip ? this.radius * 3.4 : 0); }
    // a small ripple when the cord is first seen
    stir() {
      if (still.matches || !this.n || this.n > 2200) return;
      this.calm = true;
      const w = 48 / DS, c = Math.round(this.n * 0.12 + w * 3);
      for (let j = Math.max(1, Math.round(c - w * 3)); j < Math.min(this.n - 1, c + w * 3); j++) { const q = (j - c) / w; this.vy[j] += this.radius * 0.035 * q * Math.exp(-0.5 * q * q) * 4 / DS; }
      this.wake();
    }
    wake() { if (this.live || this.dead || !this.seen) return; this.live = true; this.last = 0; requestAnimationFrame(this.frame); }
    // push the cord near a sample; it runs off along the cord in both directions
    pulse(i, amp, wide = 9) {
      if (still.matches || !this.n) return;
      this.calm = false;
      i = Math.max(4, Math.min(this.n - 4, Math.round(i)));
      const a = Math.max(0, i - 1), b = Math.min(this.n - 1, i + 1), tx = this.hx[b] - this.hx[a], ty = this.hy[b] - this.hy[a], l = Math.hypot(tx, ty) || 1;
      for (let j = Math.max(1, i - wide * 3); j < Math.min(this.n - 1, i + wide * 3); j++) { const f = amp * Math.exp(-0.5 * ((j - i) / wide) ** 2); this.dx[j] += -ty / l * f; this.dy[j] += tx / l * f; }
      this.wake();
    }
    near(x, y, max) { let best = -1, bd = max * max; for (let i = 0; i < this.n; i++) { const a = this.x[i] - x, b = this.y[i] - y, d = a * a + b * b; if (d < bd) { bd = d; best = i; } } return best; }
    atTip(i) { return this.opt.tip && i > this.n - 80 / DS; }
    pointer() {
      const h = this.host; let lx = 0, ly = 0, had = false;
      const at = (e) => { const r = h.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
      h.addEventListener('pointermove', (e) => {
        const [x, y] = at(e);
        if (this.idx >= 0 || this.pulled) { this.px = x; this.py = y; this.moved = Math.max(this.moved, Math.hypot(x - this.sx, y - this.sy)); this.wake(); return; }
        if (e.pointerType === 'mouse' && !still.matches) {
          const i = this.near(x, y, this.radius + 16);
          if (had && i >= 0) {
            const mx = Math.max(-9, Math.min(9, x - lx)), my = Math.max(-9, Math.min(9, y - ly));
            for (let j = Math.max(1, i - 16); j < Math.min(this.n - 1, i + 16); j++) { const f = 0.34 * Math.exp(-0.5 * ((j - i) / 6) ** 2); this.dx[j] += mx * f; this.dy[j] += my * f; }
            this.wake();
          }
          h.classList.toggle('can-grab', i >= 0 && !e.target.closest('a,button,textarea,label'));
        }
        lx = x; ly = y; had = true;
      });
      h.addEventListener('pointerleave', () => { had = false; });
      h.addEventListener('pointerdown', (e) => {
        if (e.button || still.matches || e.target.closest('a,button,textarea,label')) return;
        const [x, y] = at(e), i = this.near(x, y, this.radius + (e.pointerType === 'mouse' ? 12 : 20)); if (i < 0) return;
        if (e.pointerType !== 'mouse' && !this.atTip(i)) { this.pulse(i, 16, 12); return; } // a finger plucks it; scrolling stays free
        e.preventDefault(); h.setPointerCapture(e.pointerId); h.classList.add('grabbing');
        this.px = this.sx = x; this.py = this.sy = y; this.moved = 0;
        if (this.atTip(i)) this.pulled = { x: this.hx[this.n - 1], y: this.hy[this.n - 1], held: true }; else this.idx = i;
        this.wake();
      });
      const up = () => { if (this.pulled) this.pulled.held = false; if ((this.idx >= 0 || this.pulled) && this.moved < 5 && this.opt.tap) this.opt.tap(); this.idx = -1; h.classList.remove('grabbing'); };
      h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up);
      // keep the page still while a finger holds the loose end
      h.addEventListener('touchstart', (e) => { const t = e.touches[0], r = h.getBoundingClientRect(); if (!still.matches && !e.target.closest('a,button,textarea,label') && this.atTip(this.near(t.clientX - r.left, t.clientY - r.top, this.radius + 20))) e.preventDefault(); }, { passive: false });
    }
    step() {
      const { dx, dy, vx, vy, n, idx } = this, c = 0.82, k = 0.0005, g = this.follow > 0 ? 0.985 : this.calm ? 0.994 : 0.9975, f = this.follow-- > 0 ? 0.988 : 1; let e = 0; // follow: catch up quickly with a field that grew
      for (let i = 1; i < n - 1; i++) {
        vx[i] = (vx[i] + c * 0.5 * (dx[i - 1] + dx[i + 1] - 2 * dx[i]) - k * dx[i]) * g;
        vy[i] = (vy[i] + c * 0.5 * (dy[i - 1] + dy[i + 1] - 2 * dy[i]) - k * dy[i]) * g;
      }
      for (let i = 1; i < n - 1; i++) { // a little stiffness keeps ripples smooth
        vx[i] += 0.02 * (vx[i - 1] + vx[i + 1] - 2 * vx[i]); vy[i] += 0.02 * (vy[i - 1] + vy[i + 1] - 2 * vy[i]);
        dx[i] = dx[i] * f + vx[i]; dy[i] = dy[i] * f + vy[i]; const a = Math.abs(dx[i]) + Math.abs(dy[i]) + 8 * (Math.abs(vx[i]) + Math.abs(vy[i])); if (a > e) e = a;
      }
      if (idx > 0) for (let j = Math.max(1, idx - 5); j < Math.min(n - 1, idx + 6); j++) { dx[j] = this.px - this.hx[idx]; dy[j] = this.py - this.hy[idx]; vx[j] = vy[j] = 0; } // held between two fingers, not on a pin
      return e;
    }
    frame(t) {
      if (this.dead) return;
      const dt = Math.min(0.034, this.last ? (t - this.last) / 1000 : 0.016); this.last = t;
      if (this.opt.signature) {
        this.live = this.seen && !!this.writer?.paint(dt);
        if (this.live) requestAnimationFrame(this.frame);
        return;
      }
      const { hx, hy, dx, dy, x, y, n } = this; let busy = 0;
      if (!still.matches) for (let s = Math.max(1, Math.round(dt * 780)); s--;) busy = this.step(); else { dx.fill(0); dy.fill(0); }
      const last = n - 1;
      if (this.pulled) {
        const p = this.pulled, tx = p.held ? this.px : hx[last], ty = p.held ? this.py : hy[last];
        p.x += (tx - p.x) * Math.min(1, dt * (p.held ? 24 : 7)); p.y += (ty - p.y) * Math.min(1, dt * (p.held ? 24 : 7));
        const out = Math.hypot(p.x - hx[last], p.y - hy[last]); let c = last;
        while (c > 40 && (last - c) * DS < Math.hypot(hx[c] - p.x, hy[c] - p.y) + out * (this.opt.gain || 1)) c--;
        this.cut += (c - this.cut) * Math.min(1, dt * 12);
        if (!p.held && out < 0.7 && last - this.cut < 1.5) { this.pulled = null; this.cut = last; }
        busy = 9;
      }
      const cut = this.pulled ? Math.max(20, Math.min(last, Math.round(this.cut))) : last;
      for (let i = 0; i <= cut; i++) { x[i] = hx[i] + dx[i]; y[i] = hy[i] + dy[i]; }
      if (this.pulled) {
        const p = this.pulled, m = Math.max(1, last - cut), ax = x[cut], ay = y[cut], tx = (x[cut] - x[cut - 6]) / 6, ty = (y[cut] - y[cut - 6]) / 6, lead = Math.min(m, 90);
        for (let j = 1; j <= m; j++) { const f = j / m, s = Math.exp(-3.2 * j / lead) * (1 - f) * j; x[cut + j] = ax + (p.x - ax) * f + tx * s; y[cut + j] = ay + (p.y - ay) * f + ty * s; }
      }
      this.paint();
      if (this.seen && (busy > 0.03 || this.idx >= 0)) requestAnimationFrame(this.frame); else { this.live = false; if (busy <= 0.03) { this.vx.fill(0); this.vy.fill(0); } }
    }
  }

  // The pull cord that hangs from the top of the window on wide screens
  class Pull {
    constructor(link, open) {
      this.link = link; this.open = open; this.on = false; this.live = false; this.W = 260; this.H = 420;
      const c = document.createElement('canvas'); c.className = 'pull-cord'; c.setAttribute('aria-hidden', 'true'); link.before(c);
      this.painter = new Painter(c, MARIGOLD); this.painter.size(this.W, this.H); link.classList.add('has-cord');
      this.N = 13; this.seg = 13; this.p = Array.from({ length: this.N }, (_, i) => ({ x: 150 + i * 2, y: -190 + i * 13, ox: 150 + i * 2, oy: -190 + i * 13 }));
      this.top = -190; this.frame = this.frame.bind(this);
      let sy = scrollY;
      addEventListener('scroll', () => { const d = scrollY - sy; sy = scrollY; if (!this.on || still.matches) return; const f = Math.max(-26, Math.min(26, d)); this.p.forEach((q, i) => { q.ox -= f * 0.022 * i / this.N; q.oy += f * 0.02 * i / this.N; }); this.wake(); }, { passive: true });
      link.addEventListener('pointerenter', () => { if (this.drag || still.matches) return; this.p.forEach((q, i) => { q.ox -= 0.45 * i / this.N; }); this.wake(); });
      link.addEventListener('dragstart', (e) => e.preventDefault());
      link.addEventListener('pointerdown', (e) => { if (e.button || still.matches) return; link.setPointerCapture(e.pointerId); this.drag = { x: e.clientX, y: e.clientY, bx: this.p[this.N - 1].x, by: this.p[this.N - 1].y, dx: 0, dy: 0 }; this.wake(); });
      link.addEventListener('pointermove', (e) => { const d = this.drag; if (!d) return; d.dx = e.clientX - d.x; d.dy = e.clientY - d.y; if (d.dy > 70) { this.drag = null; this.skip = true; setTimeout(() => { this.skip = false; }, 400); this.open(); } });
      const up = () => { if (this.drag && Math.hypot(this.drag.dx, this.drag.dy) > 8) { this.skip = true; setTimeout(() => { this.skip = false; }, 50); } this.drag = null; };
      link.addEventListener('pointerup', up); link.addEventListener('pointercancel', up);
      link.addEventListener('click', (e) => { if (this.skip) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
    }
    show(on) { if (on === this.on) return; this.on = on; this.link.classList.toggle('is-out', on); if (still.matches) { this.top = on ? -8 : -190; for (let i = 0; i < 400; i++) this.sim(); } this.wake(); }
    tip() { const r = this.painter.canvas.getBoundingClientRect(), q = this.p[this.N - 1]; return [r.left + q.x, r.top + q.y]; }
    wake() { if (!this.live) { this.live = true; requestAnimationFrame(this.frame); } }
    sim() {
      const p = this.p; let e = 0;
      this.top += ((this.on ? -8 : -190) - this.top) * 0.05; p[0].x = 150; p[0].y = this.top;
      for (let i = 1; i < this.N; i++) { const q = p[i], vx = (q.x - q.ox) * 0.988, vy = (q.y - q.oy) * 0.988; q.ox = q.x; q.oy = q.y; q.x += vx; q.y += vy + 0.16; }
      const d = this.drag, l = p[this.N - 1];
      for (let k = 0; k < 14; k++) {
        for (let i = 1; i < this.N; i++) { const a = p[i - 1], b = p[i], x = b.x - a.x, y = b.y - a.y, r = Math.hypot(x, y) || 1, f = (r - this.seg) / r; if (i === 1) { b.x -= x * f; b.y -= y * f; } else { a.x += x * f / 2; a.y += y * f / 2; b.x -= x * f / 2; b.y -= y * f / 2; } }
        const s = p[this.N - 2], r = p[this.N - 3]; s.x += ((r.x + l.x) / 2 - s.x) * 0.6; s.y += ((r.y + l.y) / 2 - s.y) * 0.6; // the tip does not bend
        if (d) { l.x = d.bx + Math.max(-90, Math.min(90, d.dx)); l.y = d.by + Math.max(-60, Math.min(80, d.dy)); }
      }
      for (const q of p) e = Math.max(e, Math.abs(q.x - q.ox) + Math.abs(q.y - q.oy)); return e;
    }
    frame(t) {
      const gap = this.last ? Math.min(60, t - this.last) : 16.7; this.last = t; this.owed = (this.owed || 0) + gap / 16.7;
      let e = 9; if (still.matches) e = 0; else while (this.owed >= 1) { this.owed--; e = this.sim(); }
      const X = [], Y = [], p = this.p;
      for (let i = 0; i < this.N - 1; i++) { const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(this.N - 1, i + 2)]; for (let j = 0; j < 5; j++) { const t = j / 5, t2 = t * t, t3 = t2 * t; for (const [A, k] of [[X, 'x'], [Y, 'y']]) A.push(0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t3)); } }
      const l = p[this.N - 1], m = p[this.N - 2]; X.push(l.x); Y.push(l.y);
      this.painter.draw(X, Y, X.length, 7, 26);
      const tilt = Math.max(-0.5, Math.min(0.5, Math.atan2(m.x - l.x, l.y - m.y)));
      this.link.style.transform = 'translate(' + (l.x - 150).toFixed(1) + 'px,' + l.y.toFixed(1) + 'px) rotate(' + tilt.toFixed(3) + 'rad)';
      if (e > 0.025 || this.drag || Math.abs(this.top - (this.on ? -8 : -190)) > 0.3) requestAnimationFrame(this.frame); else { this.live = false; this.last = 0; }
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
    const path = fig.querySelector('.fig-line');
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
  function composer(form) { if (phone) form.querySelector('textarea').placeholder = 'type here'; fill(form, saved()); }

  window.Line = { step: DS, bez, Cord, Pull, tail, figure, hero, composer, fill, saved, KEY, still, MAROON };
})();
