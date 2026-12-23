(() => {
  'use strict';
  const hero = document.querySelector('[data-hero]'), cord = hero.cord;
  if (!cord || cord.dead) return;

  const { bez, still } = window.Line;
  const area = hero.querySelector('textarea'), form = area.form;
  const clamp = (x) => Math.max(0, Math.min(1, x));
  const smooth = (x) => x * x * (3 - 2 * x);

  // Advance, continuous stroke, then separate strokes. Coordinates are in hundredths of
  // the x-height, before slant, measured up from the baseline.
  const bowl = '10 48 43 92 88 98 99 87 87 84 63 99 22 83 11 34 34 3 78 16';
  const letters = {
    A: [180, '12 33 51 135 84 197 99 198 112 179 119 37 135 3 165 16', '8 73 78 78 144 76'],
    B: [180, '13 49 25 158 41 195 102 202 148 180 139 139 97 96 54 103 72 122 132 99 158 58 128 13 68 0 28 8 17 31 42 37 101 8 140 6 169 20'],
    C: [158, '6 57 12 126 53 184 111 206 138 183 125 172 100 186 71 194 32 159 14 85 39 16 96 2 145 29'],
    D: [194, '14 48 25 152 41 193 102 198 160 168 179 105 151 36 87 1 34 1 14 23 28 36 81 15 139 6 181 22'],
    E: [148, '23 55 64 101 103 139 124 186 98 203 45 180 27 141 53 107 92 94 99 107 78 121 30 94 8 48 30 7 83 1 138 25'],
    F: [154, '31 56 47 141 58 187 77 187 83 159 69 63 68 23 83 2 111 6 143 24', '1 168 32 192 88 188 157 203', '19 91 65 98 121 101'],
    G: [177, '5 55 15 130 58 189 115 203 140 181 128 170 99 187 66 189 25 143 14 75 36 16 85 1 129 28 136 80 100 91 86 83 97 65 141 79 150 25 169 16'],
    H: [196, '13 45 32 165 36 199 57 191 44 83 44 9 30 5 17 25 47 82 104 101 144 110 168 180 144 198 137 169 136 39 150 4 184 17'],
    I: [123, '16 49 46 147 66 192 82 192 93 174 71 85 43 18 13 -2 -1 18 20 27 72 6 112 19', '-1 185 38 200 84 194 119 204'],
    J: [126, '22 43 60 140 87 197 107 188 92 74 62 -34 8 -75 -34 -57 -23 -21 32 2 113 22'],
    K: [178, '14 49 30 159 40 198 62 188 47 53 44 2 23 9 32 40 57 92 89 93 115 46 140 5 166 16', '52 88 105 131 160 203'],
    L: [162, '33 60 87 147 92 194 71 202 44 168 31 88 20 26 2 -1 -16 16 10 30 57 20 108 2 149 19'],
    M: [250, '11 38 32 158 46 197 67 187 81 34 101 15 115 26 155 159 176 198 201 176 197 38 214 3 239 16'],
    N: [217, '10 41 24 161 38 195 59 187 142 18 166 6 171 38 178 179 157 196 147 175 158 55 176 4 206 19'],
    O: [203, '9 60 18 138 65 194 118 201 165 156 172 85 144 22 91 1 36 24 14 91 45 168 95 195 148 176 172 105 171 46 191 22'],
    P: [168, '12 44 22 112 34 169 82 205 141 192 160 151 136 111 87 94 38 105 17 144 30 185 59 169 51 95 39 10 14 -36 -10 -15 24 6 101 8 155 24'],
    Q: [209, '9 60 18 138 65 194 118 201 165 156 172 85 144 22 91 1 36 24 14 91 45 168 95 195 148 176 172 105 145 36 97 18 82 36 96 48 137 16 176 -23 202 -12'],
    R: [180, '15 42 26 153 43 195 97 204 146 180 144 137 98 101 51 92 45 111 74 112 110 73 138 11 169 15'],
    S: [161, '33 63 98 132 126 178 110 201 66 197 26 161 41 124 111 83 132 46 107 10 52 0 15 21 22 42 54 30 109 6 150 21'],
    T: [151, '20 8 48 20 66 84 84 172 95 190 100 176 84 92 76 34 90 5 114 6 142 23', '-8 170 24 196 88 190 158 206'],
    U: [192, '17 54 27 160 36 197 57 187 40 68 51 14 85 1 126 45 168 170 146 195 135 172 135 41 151 5 182 19'],
    V: [190, '4 18 40 3 80 4 108 66 150 176 166 199 175 184 152 104 142 58 156 40 180 48', '-22 196 14 112 78 6'],
    W: [368, '4 62 22 154 8 185 -13 171 10 154 50 196 74 180 113 32 133 3 153 30 184 145 195 157 210 145 236 33 254 2 277 33 324 174 337 199 349 184 338 120 339 80 357 56'],
    X: [206, '4 47 -5 161 11 199 62 165 134 29 159 4 194 17', '202 208 94 98 -12 -10'],
    Y: [177, '16 49 33 160 49 196 73 175 57 104 75 71 114 82 168 168 150 198 135 175 121 48 99 -33 58 -78 13 -68 8 -35 52 -2 118 10 165 27'],
    Z: [191, '26 41 74 100 126 182 146 201 168 179 103 103 18 26 29 2 89 11 133 1 179 24', '-10 177 26 201 93 191 161 201'],
    a: [169, bowl + ' 100 69 102 91 111 100 120 90 117 38 129 4 154 14'],
    b: [154, '27 77 54 168 52 211 31 213 18 145 17 44 36 5 75 5 102 46 92 92 69 97 73 73 103 59 128 66'],
    c: [126, '12 55 46 94 85 97 92 85 78 82 55 99 16 72 15 24 49 1 84 6 108 21'],
    d: [179, bowl + ' 108 87 134 180 126 213 105 194 106 91 116 29 135 3 162 17'],
    e: [129, '56 44 89 80 77 102 34 93 12 50 31 6 76 4 111 22'],
    f: [133, '26 75 64 176 62 213 40 218 24 162 24 43 32 -65 62 -89 83 -64 68 -18 46 13 78 18 117 24', '-4 108 101 115'],
    g: [169, bowl + ' 100 69 102 91 111 100 120 90 115 11 86 -73 35 -98 8 -72 38 -28 101 4 152 23'],
    h: [174, '23 77 56 166 53 211 29 212 17 135 19 19 29 3 41 22 65 81 102 101 130 80 126 31 137 5 159 16'],
    i: [92, '19 55 26 91 35 100 44 90 42 36 54 4 78 16', '37 161'],
    j: [91, '17 51 26 91 35 100 44 90 40 -14 18 -81 -16 -90 -28 -66 -11 -30 41 0 78 21', '37 161'],
    k: [162, '23 77 56 166 53 211 29 212 17 135 19 19 29 3 42 28 76 93 111 94 106 64 62 49 80 27 117 3 146 17'],
    l: [87, '29 83 58 176 51 214 28 210 16 125 22 31 42 2 78 20'],
    m: [261, '15 60 25 92 34 100 43 90 39 19 49 3 60 20 76 78 108 101 134 81 130 19 140 3 151 20 169 80 202 101 225 79 220 29 232 5 249 16'],
    n: [170, '15 60 25 92 34 100 43 90 39 19 49 3 60 20 76 78 108 101 134 81 130 29 141 5 158 16'],
    o: [157, '26 70 59 98 45 106 10 64 22 14 69 1 107 34 106 83 83 101 70 85 92 65 127 68'],
    p: [145, '11 60 22 97 47 79 36 -64 30 -92 5 -70 36 43 61 96 94 95 112 53 90 6 54 -1 47 19 69 22 106 8 137 19'],
    q: [171, bowl + ' 100 69 102 91 111 100 120 90 114 -50 129 -93 146 -75 132 -28 117 4 155 23'],
    r: [151, '19 57 44 112 62 117 71 100 65 83 103 77 119 60 114 26 127 4 140 12'],
    s: [113, '29 63 44 102 66 94 83 39 68 5 28 1 19 20 35 26 67 8 104 18'],
    t: [107, '23 73 37 166 46 176 55 165 46 55 52 15 69 3 94 18', '-4 113 45 116 93 118'],
    u: [173, '14 53 24 91 33 100 42 90 39 34 56 2 93 15 116 78 118 91 127 100 136 90 131 32 143 4 162 16'],
    v: [175, '14 58 23 91 32 100 42 91 66 16 79 3 93 17 117 90 126 100 136 91 148 60 163 53'],
    w: [255, '14 58 23 91 32 100 42 91 57 25 76 3 97 24 121 86 131 94 142 84 156 24 176 3 196 26 216 91 225 100 235 90 247 75'],
    x: [119, '5 69 19 98 45 83 72 16 91 4 111 17', '88 102 46 54 8 0'],
    y: [174, '14 53 24 91 33 100 42 90 39 34 56 2 93 15 116 78 118 91 127 100 136 90 128 8 90 -76 33 -101 5 -75 38 -29 104 4 158 24'],
    z: [118, '10 64 28 101 81 100 68 66 22 20 35 2 74 2 109 18'],
    ' ': [86, '26 8 61 12'],
    "'": [60, '24 12 45 15', '17 131 26 182'],
    '-': [102, '39 9 84 15', '15 67 84 73']
  };

  letters.ø = [...letters.o, '0 -11 101 116'];
  letters.Ø = [...letters.O, '1 -10 175 215'];
  const accents = {
    '\u0301': '0 42 27 79', '\u0300': '0 42 -27 79', '\u0308': '-25 53|25 53',
    '\u0302': '-33 42 0 72 33 42', '\u030c': '-33 72 0 42 33 72',
    '\u0303': '-39 47 -18 65 17 49 39 67', '\u0304': '-34 54 34 54',
    '\u030a': '0 38 -23 59 -1 83 22 62 0 38', '\u0327': '0 -4 16 -28 -9 -51'
  };

  function words(text) {
    const s = text.trim().normalize('NFC').replaceAll('’', "'");
    const intro = s.match(/(?:\b(?:[Ii]'m|[Ii]m|[Ii] am|[Mm]y name(?: is|'s)|[Tt]his is)|(?:^|\n)(?:-|[Rr]egards,|[Tt]hanks,|[Cc]heers,|[Bb]est,))\s+([^\s,!.?:;]+(?:[ \t]+\p{Lu}[^\s,!.?:;]*)?)/u);
    const here = s.match(/(?:^|\n)(\p{Lu}[^\s,!.?:;]*(?:[ \t]+\p{Lu}[^\s,!.?:;]*)?) here\b/u);
    if (intro) return intro[1].replace(/[ \t]+/g, ' ');
    if (here) return here[1];
    const start = s.replace(/^(?:we're|i have a)\s+/i, '');
    if (/^no question, just saying hi/i.test(start)) return 'hi';
    const first = start.match(/^[^\s,!.?:;]+(?:[ \t]+\p{Lu}[^\s,!.?:;]*)?/u);
    return first ? first[0] : '';
  }

  function points(data, x, y = 0) {
    const v = data.split(' ').map(Number), p = [];
    for (let i = 0; i < v.length; i += 2) p.push([x + v[i], y + v[i + 1]]);
    return p;
  }

  function curve(p) {
    const X = [p[0][0]], Y = [p[0][1]], distance = [0], stops = [0];
    let length = 0;
    const tangent = p.map(([x, y], i) => {
      const a = p[i - 1] || p[i], b = p[i + 1] || p[i];
      const u = Math.hypot(x - a[0], y - a[1]) || 1, v = Math.hypot(b[0] - x, b[1] - y) || 1;
      const dx = (x - a[0]) / u + (b[0] - x) / v, dy = (y - a[1]) / u + (b[1] - y) / v;
      const scale = 0.4 / (Math.hypot(dx, dy) || 1);
      return [dx * scale, dy * scale];
    });
    for (let i = 1; i < p.length; i++) {
      const [x, y] = p[i - 1], [a, b] = p[i], d = Math.hypot(a - x, b - y);
      const t = tangent[i - 1], u = tangent[i];
      bez(X, Y, x + d * t[0], y + d * t[1], a - d * u[0], b - d * u[1], a, b, Math.max(12, Math.ceil(d / 4)));
      for (let j = distance.length; j < X.length; j++) {
        length += Math.hypot(X[j] - X[j - 1], Y[j] - Y[j - 1]);
        distance.push(length);
      }
      stops.push(length);
    }
    return { X, Y, distance, length, stops };
  }

  function script(word) {
    if (!word || word.length > 18 || !/^\p{L}+(?:[ '-]\p{L}+)*$/u.test(word)) return null;
    const path = [[0, 16]], marks = [], ends = [];
    let pen = 35, top = 192, low = -25;
    for (const ch of word) {
      const [base, accent, extra] = ch.normalize('NFD');
      if (!letters[base] || extra || (accent && !accents[accent])) return null;
      const [width, body, ...bars] = letters[base];
      const glyph = points(body, pen);
      const high = Math.max(...glyph.map(p => p[1]));
      const strokes = accent && /[ij]/.test(base) ? [] : bars.map(data => points(data, pen));
      if (accent) {
        const x = pen + (/[ij]/.test(base) ? 37 : width * 0.43);
        for (const data of accents[accent].split('|')) strokes.push(points(data, x, accent === '\u0327' ? 0 : high));
      }
      path.push(...glyph);
      for (const stroke of strokes) marks.push({ at: path.length - 1, ...curve(stroke) });
      for (const [, y] of glyph.concat(...strokes)) { top = Math.max(top, y); low = Math.min(low, y); }
      ends.push(path.length - 1);
      pen += width + 12;
    }
    const y = path.at(-1)[1];
    path.push([pen + 32, y + 24], [pen + 71, y + 43], [pen + 110, y + 38]);
    const line = curve(path), stops = line.stops;
    for (const m of marks) m.at = stops[m.at];
    return { word, ...line, marks, ends: ends.map(i => stops[i]), width: pen + 160, top, low };
  }

  let active = null, target = null, preview, layout, room;
  const lead = 560;
  let pen = -lead, retreat = 0, stop = 0;
  let wave = 1, flourish = 1, px = 0, py = 0, strength = 0, drift = 0, bending = false;

  function size() {
    const r = hero.getBoundingClientRect(), a = area.getBoundingClientRect();
    const intro = hero.querySelector('.hero-intro').getBoundingClientRect();
    const name = hero.querySelector('.hero-name').getBoundingClientRect();
    room = { x: Array.from(cord.hx), y: Array.from(cord.hy), start: a.left - r.left, top: Math.max(intro.bottom, name.bottom) - r.top,
      bottom: a.top - r.top, wide: cord.w - (intro.right - r.left) };
    room.compact = clamp((275 - (room.bottom - room.top)) / 110) * clamp((cord.w - 800) / 300);
    room.stretch = 1 + room.compact * 0.13;
    room.available = cord.w * 0.913 - room.start - 6;
    room.maxWidth = room.available / 0.15;
    layout = null;
  }

  function height(y) {
    return y + room.compact * (22 * smooth(clamp(-y / 100)) - 32 * smooth(clamp((y - 100) / 105)));
  }

  function maxUnit(line) {
    return room.available / (line.width * 0.84);
  }

  function fit(line) {
    const w = cord.w, { top, bottom, start, wide } = room;
    const unit = Math.min((bottom - top) / (height(line.top) - height(line.low) + 70), maxUnit(line), w * 0.00083, 1.34);
    const width = Math.min(line.width * room.stretch * unit, room.available);
    const center = w * (0.48 + 0.24 * clamp((wide / w - 0.2) * 4));
    const left = Math.max(start + 6, Math.min(w * 0.913 - width, center - width / 2));
    const base = (top + bottom + (height(line.top) + height(line.low)) * unit) / 2;
    return { left, base, unit };
  }

  function readable(word) {
    const line = word === target?.word ? target : script(word);
    if (line && line.width <= room.maxWidth) return line;
    const first = word.split(/[ -]/, 1)[0];
    return first !== word ? readable(first) : null;
  }

  function update() {
    const word = preview ?? words(area.value).replace(/['-]$/, '');
    const next = readable(word);
    if (next?.word === target?.word) return;
    target = next?.word === active?.word ? active : next;
    if (!active) active = target;
    let shared = 0;
    while (active && target && shared < active.word.length && active.word[shared] === target.word[shared]) shared++;
    stop = shared ? active.ends[shared - 1] : 0;
    retreat = active !== target && pen > stop ? pen - stop : 0;
    cord.wake();
  }

  function animate(dt) {
    if (still.matches) {
      active = target;
      pen = active ? active.length : -lead;
      wave = flourish = 1;
      strength = retreat = 0;
      layout = null;
    }
    if (retreat && pen > stop) {
      pen = Math.max(stop, pen - dt * Math.max(4200, retreat / 0.19));
    } else {
      retreat = 0;
      if (target) {
        active = target;
        const left = active.length - pen;
        const speed = Math.max(1550, Math.min(5000, left * 10), left * 4.2);
        pen = Math.min(active.length, pen + dt * speed);
      } else {
        pen = Math.max(-lead, pen - dt * 3200);
        if (pen === -lead) { active = null; layout = null; }
      }
    }
    wave = Math.min(1, wave + dt * 1.25);
    flourish = Math.min(1, flourish + dt * 1.05);
    strength = Math.max(0, strength - dt * 2.1);
    let moving = wave < 1 || flourish < 1 || strength > 0 || active !== target;
    if (active) {
      const goal = fit(active);
      if (!layout) layout = goal;
      for (const k in goal) {
        const delta = goal[k] - layout[k];
        if (Math.abs(delta) < (k === 'unit' ? 0.0002 : 0.12)) layout[k] = goal[k];
        else { layout[k] += delta * (1 - Math.exp(-dt * 24)); moving = true; }
      }
      if (pen !== active.length) moving = true;
    }
    return moving;
  }

  function drawMark(m, u, width, x, y, radius, scale) {
    const x0 = x + width * (m.X[0] + 0.26 * m.Y[0]), y0 = y - u * height(m.Y[0]);
    if (!m.length) {
      const r = radius * 1.24 * scale;
      cord.painter.draw([x0 - r, x0, x0 + r], [y0, y0, y0], 3, r, 0, null, true);
      return;
    }
    const X = [], Y = [];
    for (let i = 0; i < m.X.length; i++) {
      X.push(x0 + width * scale * (m.X[i] - m.X[0] + 0.26 * (m.Y[i] - m.Y[0])));
      Y.push(y0 - u * scale * (height(m.Y[i]) - height(m.Y[0])));
    }
    cord.painter.draw(X, Y, X.length, radius * Math.min(1, scale * 2), 0, null, true);
  }

  function write(X, Y) {
    const n = cord.n, r = cord.radius;
    // Bound the interpolated pose too: a new descender can arrive before the baseline settles.
    const top = height(active.top), low = height(active.low);
    const u = Math.min(layout.unit, (room.bottom - room.top) / (top - low + 50), maxUnit(active));
    const width = Math.min(u * room.stretch, room.available / active.width);
    const base = Math.max(room.top + (top + 24) * u, Math.min(layout.base, room.bottom + (low - 26) * u));
    const left = Math.max(room.start + 4, Math.min(layout.left, cord.w * 0.92 - active.width * width));
    const x0 = X[n - 1], y0 = Y[n - 1], side = Math.max(r + 2, x0 * 0.36);
    const turn = x0 - side, start = base - 16 * u, span = left - x0;
    const bow = Math.min(u * 58, span * 0.16);
    const x = [x0], y = [y0];
    bez(x, y, x0 - turn * 0.63, y0, side, y0 - turn * 0.36, side, y0 - turn, 20);
    bez(x, y, side, start + turn * 0.65, side + turn * 0.25, start - bow * 0.42, x0, start - bow * 0.48, 32);
    bez(x, y, x0 + span * 0.3, start - bow, left - span * 0.33, start + bow * 1.8, left, start, 56);

    const weight = Math.min(r, u * (11.4 + room.compact * 1.4)), K = new Float32Array(n + x.length + active.X.length).fill(1);
    const limit = clamp(1 + pen / lead) * (x.length - 1);
    for (let i = 1; i <= Math.ceil(limit); i++) {
      const t = Math.min(1, limit - i + 1);
      X.push(x[i - 1] + (x[i] - x[i - 1]) * t);
      Y.push(y[i - 1] + (y[i] - y[i - 1]) * t);
      K[X.length - 1] = 1 + (weight / r - 1) * smooth(clamp(i / 92));
    }
    const end = active.length;
    const release = retreat ? Math.sin(Math.PI * (pen - stop) / retreat) : 0;
    for (let i = 1; i < active.X.length && active.distance[i - 1] < pen; i++) {
      const d = active.distance[i], prev = active.distance[i - 1];
      const f = Math.min(1, (pen - prev) / (d - prev));
      const a = active.X[i - 1] + f * (active.X[i] - active.X[i - 1]);
      const b = active.Y[i - 1] + f * (active.Y[i] - active.Y[i - 1]);
      const kick = Math.sin(flourish * Math.PI) * smooth(clamp(1 - (end - d) / 143));
      const loose = release * smooth(clamp(1 - (pen - d) / 210));
      const slack = Math.min(146, (active.width - a) * 0.66);
      X.push(left + width * (a + b * 0.26 + kick * 25 + loose * slack));
      Y.push(base - u * (height(b) + kick * 42 + loose * (59 - b)));
      K[X.length - 1] = weight / r;
    }
    cord.painter.draw(X, Y, X.length, r, r * 3.4, K);
    for (const m of active.marks) {
      if (m.at < pen) drawMark(m, u, width, left, base, weight * 0.9, smooth(clamp((pen - m.at) / 96)));
    }
  }

  function paint(dt) {
    const moving = animate(dt);
    const { hx, hy, n, radius: r, w, dx, dy, vx, vy } = cord;
    const X = room.x.slice(), Y = room.y.slice();
    const reach = Math.max(100, Math.min(320, w * 0.18));
    const amp = smooth(strength) * r;
    const spring = 900 * dt, damping = Math.exp(-dt * 26);
    const flex = bending || amp > 0;
    bending = false;
    const from = n - (w * 0.87 + hy[n - 1] - room.top) / Line.step;
    const crest = from + (n - from) * wave;
    const tension = Math.sin(wave * Math.PI) * r;
    const first = flex ? 1 : wave < 1 ? Math.max(1, Math.ceil(from)) : n;
    for (let i = first; i < n; i++) {
      const under = smooth(clamp((hy[i] - room.bottom + 60) / 60));
      if (flex) {
        const a = (px - hx[i]) / reach, b = (py - hy[i]) / reach;
        const pull = amp * Math.max(0, 1 - a * a - b * b) ** 2 * (1 - under);
        vx[i] = (vx[i] + spring * (pull * (2.6 * a + drift) - dx[i])) * damping;
        vy[i] = (vy[i] + spring * (pull * (1.8 * b - 3.5) - dy[i])) * damping;
        dx[i] += vx[i] * dt;
        dy[i] += vy[i] * dt;
        if (still.matches || Math.abs(dx[i]) + Math.abs(dy[i]) + dt * (Math.abs(vx[i]) + Math.abs(vy[i])) < 0.04) {
          dx[i] = dy[i] = vx[i] = vy[i] = 0;
        } else bending = true;
        X[i] += dx[i]; Y[i] += dy[i];
      }
      if (wave < 1 && i > from) {
        const t = (crest - i) * Line.step / (w * 0.09);
        const push = tension * Math.exp(-t * t * 0.72) * Math.cos(2.8 * t);
        X[i] -= push * (1.7 - 1.5 * under);
        Y[i] += push * (0.4 + 0.27 * under);
      }
    }
    if (!active && wave < 1) {
      const t = clamp((wave - 0.55) / 0.45);
      const toss = Math.sin(2 * Math.PI * t) * (1 - t) ** 2;
      for (let i = n - 1; i > 0 && hx[i] < room.start + r * 11; i--) {
        const f = smooth(clamp(1 - (hx[i] - room.start) / (11 * r)));
        X[i] -= f * toss * r * 3.8;
        Y[i] -= f * f * toss * r * 1.6;
      }
    }
    if (active) write(X, Y);
    else cord.painter.draw(X, Y, n, r, r * 3.4);
    return moving || bending;
  }

  cord.writer = {
    paint,
    resize() { size(); update(); paint(0); },
    read() { preview = null; update(); }
  };
  size();
  update();
  still.addEventListener('change', () => cord.wake());
  let last = -Infinity;
  function pluck(e) {
    if (still.matches || !cord.seen) return;
    const rect = hero.getBoundingClientRect();
    const x = e.clientX - rect.left;
    drift = strength ? drift * 0.7 + Math.tanh((x - px) / 22) * 0.6 : 0;
    px = x; py = e.clientY - rect.top;
    strength = 1;
    if (e.timeStamp - last > 1400) { wave = 0; last = e.timeStamp; }
    cord.wake();
  }
  hero.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') pluck(e); });
  hero.addEventListener('pointerdown', pluck);
  hero.addEventListener('click', e => {
    if (e.target.closest('p,a,button,textarea,label')) return;
    const rect = hero.getBoundingClientRect();
    const i = cord.near(e.clientX - rect.left, e.clientY - rect.top, cord.radius + 15);
    if (i >= 0) area.focus();
  });
  area.addEventListener('focus', () => { if (!still.matches) { wave = 0; cord.wake(); } });
  form.addEventListener('click', e => {
    if (e.target.closest('[data-send=mail],[data-send=gmail]') && !still.matches) {
      flourish = 0; wave = 0; cord.wake();
    }
  });
  for (const button of form.querySelectorAll('[data-start]')) {
    const on = e => {
      if (preview || area.value.trim() || e.pointerType === 'touch') return;
      preview = words(button.dataset.start); update();
    };
    const off = () => { if (preview) { preview = null; update(); } };
    // Clearing reveals a starter under a stationary pointer. Only preview on intent.
    button.addEventListener('pointermove', on);
    button.addEventListener('pointerleave', off);
    button.addEventListener('focus', on);
    button.addEventListener('blur', off);
  }
})();
