// Select a passage in an article and a thin cord runs in under exactly those words. Its loose end hangs from the last one,
// and opens a message with the passage in it. The selection itself is only read, never changed.
(() => {
  'use strict';
  const L = window.Line, prose = document.querySelector('.prose'); if (!L?.quote || !prose) return;
  const coarse = matchMedia('(pointer: coarse)').matches, R = innerWidth < 760 ? 2.4 : 2.8, STEP = 3, SEG = 5, MANY = 14;
  const HANG = coarse ? 54 : 34, PULL = 64; // a finger's selection handle sits under the last word; how far the end is pulled before the message opens
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  const box = document.createElement('div'), tag = document.createElement('button'); box.className = 'passage';
  tag.type = 'button'; tag.className = 'ask'; tag.append(document.querySelector('.pull .icon').cloneNode(true), 'Ask me about this'); box.append(tag);

  // ---------- where the words are: one row per line of text, from the boxes the browser laid out
  const pen = document.createElement('canvas').getContext('2d'), fonts = new Map();
  function font(el) {
    const s = getComputedStyle(el), key = s.fontWeight + ' ' + s.fontSize + ' ' + s.fontFamily;
    if (!fonts.has(key)) { pen.font = key; fonts.set(key, { drop: pen.measureText('x').fontBoundingBoxDescent, size: parseFloat(s.fontSize) }); }
    return fonts.get(key);
  }
  function rows(range) {
    const { startContainer: a, startOffset: ao, endContainer: b, endOffset: bo } = range, out = [], part = document.createRange(), at = prose.getBoundingClientRect();
    const walk = document.createTreeWalker(range.commonAncestorContainer, NodeFilter.SHOW_TEXT); let last = null;
    for (let node = walk.currentNode.nodeType === 3 ? walk.currentNode : walk.nextNode(); node; node = walk.nextNode()) {
      if (!range.intersectsNode(node)) { if (last) break; continue; }
      const from = node === a ? ao : 0, text = node.data.slice(from, node === b ? bo : undefined), up = node.parentElement;
      if (!text.trim() || up.closest('.anchor, .code-bar, svg, .passage')) continue;
      part.setStart(node, from + text.length - text.trimStart().length); part.setEnd(node, from + text.trimEnd().length); last = node;
      const f = font(up), item = up.closest('li')?.getBoundingClientRect().left ?? Infinity, clip = up.closest('pre, table')?.getBoundingClientRect(); // these scroll sideways
      for (const r of part.getClientRects()) {
        const left = Math.max(r.left, clip ? clip.left : 0), right = Math.min(r.right, clip ? clip.right : innerWidth); if (right - left < 1) continue;
        const base = r.bottom - f.drop - at.top, y = base + f.size * 0.24 + R + 1;
        const row = out.findLast((q) => Math.abs(q.base - base) < 7);
        if (row) { row.left = Math.min(row.left, left); row.right = Math.max(row.right, right); row.edge = Math.min(row.edge, item, left); row.y = Math.max(row.y, y); } else out.push({ left, right, edge: Math.min(left, item), base, y, top: r.top - at.top });
      }
    }
    return { rows: out.sort((p, q) => p.y - q.y), last };
  }

  // ---------- the way the cord takes: along the rows, turning in the margins, always leaving the last word toward the right
  function route(rs, start) {
    const w = document.documentElement.clientWidth, X = [], Y = [], n = rs.length, end = rs[n - 1]; let cut = -1;
    const to = (x, y) => { X.push(x); Y.push(y); };
    const turn = (x, y0, y1, side) => { const k = Math.min(46, (y1 - y0) * 0.66, ((side > 0 ? w - x : x) - R - 2) / 0.75) * side; L.bez(X, Y, x + k, y0, x + k, y1, x, y1, 16); };
    if (n > MANY) { // too long to sew line by line: mark it down the side, the way one does with a pencil
      const x = Math.max(R + 3, Math.min(...rs.map((r) => r.left)) - (innerWidth < 760 ? 12 : 22)), top = Math.max(rs[0].top + 4, end.y - 2600);
      to(-40, top - 50); L.bez(X, Y, x * 0.5, top - 50, x, top - 40, x, top, 20); start = X.length - 1;
      to(x, end.y - 14); L.bez(X, Y, x, end.y - 4, x + 4, end.y, x + 14, end.y, 10); to(end.right, end.y);
      return { X, Y, start, cut };
    }
    let i = 0, side = 1;
    // An even number of rows would end on the wrong side. If the first row is whole the cord can come from the right, else it dives under the page once.
    if (n % 2 === 0 && rs[0].left - start < 4) { side = -1; to(w + 40, rs[0].y - 30); L.bez(X, Y, w, rs[0].y - 6, (w + rs[0].right) / 2, rs[0].y, rs[0].right, rs[0].y, 24); }
    else { to(-40, rs[0].y - 34); L.bez(X, Y, 0, rs[0].y - 8, rs[0].left * 0.5, rs[0].y, rs[0].left, rs[0].y, 24); }
    start = X.length - 1;
    for (; i < n; i++) {
      const r = rs[i], next = rs[i + 1]; to(side > 0 ? r.right : r.left, r.y); if (!next) break;
      if (!i && n % 2 === 0 && side > 0) { cut = X.length - 1; to(next.left, next.y); continue; }
      const x = side > 0 ? Math.max(r.right, next.right) : Math.min(r.edge, next.edge); to(x, r.y); turn(x, r.y, next.y, side); side = -side;
    }
    return { X, Y, start, cut };
  }
  // The same way as a table: position for any distance along it. The dive takes no distance.
  function pave({ X, Y, start, cut }, top) {
    const px = [X[0]], py = [Y[0] - top]; let acc = 0, lead = 0, dive = -1, run = 0;
    for (let i = 1; i < X.length; i++) {
      if (i - 1 === cut) { dive = px.length; px.push(X[i]); py.push(Y[i] - top); acc = 0; run = (px.length - 1) * STEP; continue; }
      const dx = X[i] - X[i - 1], dy = Y[i] - Y[i - 1], l = Math.sqrt(dx * dx + dy * dy); let p = STEP - acc;
      for (; p <= l; p += STEP) { px.push(X[i - 1] + dx * p / l); py.push(Y[i - 1] - top + dy * p / l + Math.sin(px.length * 0.071) * 0.55); } // laid by hand, not ruled
      acc = l - (p - STEP); run += l; if (i === start) lead = run;
    }
    return { px, py, lead, dive: dive * STEP, all: (px.length - 1) * STEP };
  }

  // ---------- the cord
  let painter = null, lay = null, key = '', quote = '', state = 'away', held = null, live = false, last = 0;
  let back = 0, from = 0, clock = 0, span = 1, tilt = 0; // back: how far the cord still has to run; 0 is in place, below 0 it is being pulled through
  const M = Math.ceil(HANG / SEG) + 1, P = Array.from({ length: M }, () => ({ x: 0, y: 0, vx: 0, vy: 0, ox: 0, oy: 0, free: false }));
  let x = new Float32Array(0), y = x, thick = x, rest = x;
  function paintbox() {
    if (painter || !document.documentElement.classList.contains('cords')) return;
    try { painter = new L.Painter('cord').dye(L.MARIGOLD); painter.canvas.addEventListener('webglcontextlost', () => { painter.canvas.remove(); painter = null; if (state !== 'away') gone(); }); } catch { /* the label works without it */ }
  }
  function along(s, q) { // a point of the way, s px from its start
    const { px, py } = lay, i = clamp(s / STEP, 0, px.length - 1), a = Math.floor(i), t = lay.dive === (a + 1) * STEP ? 0 : i - a, b = Math.min(px.length - 1, a + 1);
    q.x = px[a] + (px[b] - px[a]) * t + Math.min(0, s); q.y = py[a] + (py[b] - py[a]) * t; return q;
  }
  function measure(range) {
    const got = rows(range); if (!got.rows.length) return null;
    const rs = got.rows, host = range.startContainer.nodeType === 3 ? range.startContainer.parentElement : range.startContainer, block = host.closest('p, li, h2, h3, pre, td, th, dt, dd, blockquote') || prose;
    const s = getComputedStyle(block), start = block.getBoundingClientRect().left + parseFloat(s.paddingLeft) + parseFloat(s.borderLeftWidth);
    const way = route(rs, start), top = Math.min(...way.Y) - 24, end = rs[rs.length - 1];
    let after = got.last; while (after.parentElement !== prose) after = after.parentElement;
    return { ...pave(way, top), top, after, h: Math.ceil(end.y - top + HANG + PULL + 60), w: document.documentElement.clientWidth };
  }
  function put(next) {
    lay = next; lay.after.after(box);
    box.style.left = -prose.getBoundingClientRect().left + 'px'; box.style.top = lay.top + 'px'; box.style.width = lay.w + 'px'; box.style.height = lay.h + 'px';
    const n = Math.floor((lay.all - lay.lead) / STEP) + 2; if (x.length < n + M * 2) { x = new Float32Array(n + M * 2 + 300); y = x.slice(); thick = x.slice(); rest = x.slice(); }
    lay.n = n; tag.wide = tag.offsetWidth;
    if (painter) { if (painter.canvas.parentNode !== box) box.prepend(painter.canvas); if (painter.w !== lay.w || painter.h !== lay.h) painter.size(lay.w, lay.h, Math.min(2, Math.sqrt(4500000 / (lay.w * lay.h)))); }
  }
  function run(to, ms) { from = back; clock = 0; span = ms / 1000; state = to; wake(); }
  function gone() { state = 'away'; key = ''; held = null; box.remove(); }
  const wake = () => { if (!live) { live = true; last = 0; requestAnimationFrame(frame); } };

  function step(h, hx, hy) {
    const reach = lay.all - back; // how far along the way the hanging part begins
    for (let i = 0; i < M; i++) {
      const p = P[i], s = reach + i * SEG; p.ox = p.x; p.oy = p.y;
      if (s <= lay.all || !i) { const vx = p.x, vy = p.y; along(Math.min(s, lay.all), p); p.vx = clamp((p.x - vx) / h, -1500, 1500); p.vy = clamp((p.y - vy) / h, -1500, 1500); p.free = false; continue; }
      if (!p.free) { p.free = true; p.vx *= 0.35; }
      const slow = Math.exp(-h * 6.5); p.vx *= slow; p.vy = (p.vy + 2300 * h) * slow; p.x += p.vx * h; p.y += p.vy * h;
    }
    const tip = P[M - 1]; if (held && tip.free) { tip.x = hx; tip.y = hy; }
    for (let k = 0; k < 14; k++) for (let i = 1; i < M; i++) {
      const a = P[i - 1], b = P[i]; if (!b.free) continue;
      const dx = b.x - a.x, dy = b.y - a.y, l = Math.sqrt(dx * dx + dy * dy) || 1, f = (l - SEG) / l, wb = held && i === M - 1 ? 0 : a.free ? 0.5 : 1, wa = a.free ? 1 - wb : 0;
      a.x += dx * f * wa; a.y += dy * f * wa; b.x -= dx * f * wb; b.y -= dy * f * wb;
    }
    let speed = 0; for (const p of P) if (p.free) { p.vx = (p.x - p.ox) / h; p.vy = (p.y - p.oy) / h; speed = Math.max(speed, Math.abs(p.vx) + Math.abs(p.vy)); }
    return speed;
  }
  function draw() {
    const { all, n, dive } = lay, q = { x: 0, y: 0 }, reach = all - back; let m = 0;
    for (let i = 0; i < n; i++) { // the part on the way
      const s = reach - (n - 1 - i) * STEP; if (s > all) break; along(s, q);
      x[m] = q.x; y[m] = q.y; const d = dive < 0 ? 9 : Math.min(Math.abs(s - dive), Math.abs(s - dive + STEP)) / R; // it narrows where it goes under the page
      rest[m] = m ? STEP : 0; thick[m] = d < 1 ? Math.max(0.02, Math.sqrt(1 - (1 - d) * (1 - d))) : 1; if (dive >= 0 && s >= dive - STEP && s < dive + STEP) { rest[m] = 0; thick[m] = 0.02; } m++;
    }
    for (let i = 0; i < M; i++) { const p = P[i]; if (!p.free) continue; const a = P[Math.max(0, i - 1)]; for (let j = 1; j < 3; j++) { x[m] = a.x + (p.x - a.x) * j / 2; y[m] = a.y + (p.y - a.y) * j / 2; rest[m] = SEG / 2; thick[m] = 1; m++; } }
    painter.gl.clearColor(0, 0, 0, 0); painter.draw(x, y, 0, R, 0); painter.draw(x, y, m, R, 0, thick, true, rest);
  }
  function frame(t) {
    live = false; if (state === 'away' || !lay) return;
    const dt = Math.min(0.034, last ? (t - last) / 1000 : 0.016), was = back; last = t; let hx = 0, hy = 0, speed = 0;
    if (held) {
      hx = held.x; hy = held.y; const a = along(lay.all, { x: 0, y: 0 }), dx = hx - a.x, dy = hy - a.y, far = Math.sqrt(dx * dx + dy * dy), long = (M - 1) * SEG;
      const slip = Math.max(0, far - long); back = -Math.min(slip, 90); if (slip > 90) { hx = a.x + dx * (long + 90) / far; hy = a.y + dy * (long + 90) / far; }
    } else if (clock < span) {
      clock = Math.min(span, clock + dt); const k = clock / span; back = state === 'leave' ? from + (lay.all + HANG - from) * k * k : from * (1 - k) ** 3;
    }
    const steps = Math.max(1, Math.ceil(dt * 240)), now = back;
    for (let i = 1; i <= steps; i++) { back = was + (now - was) * i / steps; speed = step(dt / steps, hx, hy); }
    if (painter) draw();
    const a = P[M - 3], b = P[M - 1], out = b.free ? 1 : 0; // the label hangs from the end
    tilt += (clamp(Math.atan2(a.x - b.x, Math.max(1, b.y - a.y)), -0.3, 0.3) - tilt) * (1 - Math.exp(-dt * 14));
    const half = tag.wide / 2, off = clamp(b.x, half + 10, lay.w - half - 10) - b.x, hook = half - off;
    tag.style.transformOrigin = hook + 'px 8px'; tag.style.setProperty('--hook', hook + 'px');
    tag.style.transform = 'translate(' + (b.x - hook).toFixed(1) + 'px,' + (b.y - 8).toFixed(1) + 'px) rotate(' + tilt.toFixed(3) + 'rad)'; tag.classList.toggle('is-out', !!out && state !== 'leave');
    if (state === 'leave' && clock >= span) { gone(); place(); return; }
    if (held || clock < span || speed > 3 || Math.abs(tilt) > 0.004) wake();
  }

  // ---------- the selection
  function read(range) {
    let t = getSelection().toString();
    for (const a of prose.querySelectorAll('.anchor')) if (range.intersectsNode(a)) { const h = a.parentElement.textContent; t = t.replace(h, () => h.slice(0, -1)); } // the link sign after a heading
    t = t.replace(/(\S)[ \t]*\t[ \t]*(?=\S)/g, '$1 | ').replace(/[ \t\u00a0]+$/gm, '').replace(/\n{3,}/g, '\n\n').trim();
    return t.length > 280 ? t.slice(0, 280).replace(/\s+\S*$/, '') + ' ...' : t;
  }
  let timer = 0, down = false, ids = new WeakMap(), count = 0;
  const id = (n) => { if (!ids.has(n)) ids.set(n, ++count); return ids.get(n); };
  const picked = () => { const s = getSelection(); if (!s.rangeCount || s.isCollapsed) return null; const r = s.getRangeAt(0); return prose.contains(r.commonAncestorContainer) && s.toString().trim().length > 2 ? r : null; };
  const name = (r) => r ? [id(r.startContainer), r.startOffset, id(r.endContainer), r.endOffset].join() : '';
  function leave() { if (state === 'away' || state === 'leave') return; held = null; tag.blur(); run('leave', 260); }
  function place() {
    const r = picked(); if (!r || down || state === 'leave' || document.querySelector('dialog[open]')) return;
    const k = name(r); if (k === key) return;
    paintbox(); const next = measure(r); if (!next) return;
    key = k; quote = read(r); put(next); back = lay.all + HANG; tilt = 0; for (const p of P) { along(0, p); p.vx = p.vy = 0; p.free = false; }
    run('in', painter ? clamp(420 + (lay.all - lay.lead) * 0.16, 480, 900) : 1);
  }
  const later = (ms) => { clearTimeout(timer); timer = setTimeout(place, ms); };
  document.addEventListener('selectstart', (e) => { if (prose.contains(e.target)) (window.requestIdleCallback || setTimeout)(paintbox); });
  document.addEventListener('selectionchange', () => { if (state !== 'away' && !held && name(picked()) !== key) leave(); later(coarse ? 350 : 220); });
  addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse' && !e.button) down = true; }, true);
  for (const k of ['pointerup', 'pointercancel']) addEventListener(k, (e) => { if (e.pointerType !== 'mouse') return; down = false; later(60); }, true);
  // Tab goes to the label first. A click in the text puts the focus on the whole page, and from there Tab would start at the top.
  addEventListener('keydown', (e) => { if (e.key === 'Tab' && !e.shiftKey && state === 'in' && document.activeElement.contains(box)) { e.preventDefault(); tag.focus(); } });
  // the page took another width, a chart opened, code scrolled sideways: lay it again where the words are now, without a show
  const again = () => { if (state === 'away' || state === 'leave' || held) return; const r = picked(), next = r && measure(r); if (!next) return leave(); put(next); back = 0; span = clock = 1; state = 'in'; for (let i = 0; i < 200; i++) step(1 / 240, 0, 0); wake(); };
  let size = ''; new ResizeObserver(() => { const s = prose.clientWidth + ' ' + prose.clientHeight; if (s !== size) { size = s; again(); } }).observe(prose);
  prose.addEventListener('scroll', again, { capture: true, passive: true });

  // ---------- the loose end
  function open() { const r = tag.getBoundingClientRect(); L.quote(quote, { getBoundingClientRect: () => r }); setTimeout(gone, 500); }
  const spot = (e) => { const r = box.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  tag.addEventListener('pointerdown', (e) => {
    e.preventDefault(); if (e.button || state !== 'in') return; const [a, b] = spot(e), tip = P[M - 1];
    tag.setPointerCapture(e.pointerId); clock = span; held = { x: tip.x, y: tip.y, dx: tip.x - a, dy: tip.y - b, sx: a, sy: b, far: 0 }; wake();
  });
  tag.addEventListener('pointermove', (e) => {
    if (!held) return; const [a, b] = spot(e); held.x = a + held.dx; held.y = b + held.dy; held.far = Math.max(held.far, Math.abs(a - held.sx) + Math.abs(b - held.sy)); wake();
    if (back < -PULL) { drop(); tag.skip = true; open(); }
  });
  function drop() { if (!held) return; tag.skip = held.far > 8; held = null; if (back) run('in', 320); wake(); }
  for (const k of ['pointerup', 'pointercancel']) tag.addEventListener(k, drop);
  tag.addEventListener('pointerenter', (e) => { if (held || e.pointerType !== 'mouse' || state !== 'in') return; P.forEach((p, i) => { p.vx += 9 * i; }); wake(); });
  tag.addEventListener('click', (e) => { if (tag.skip && e.detail) { tag.skip = false; return; } open(); });
})();
