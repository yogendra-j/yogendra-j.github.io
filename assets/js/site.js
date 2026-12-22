(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const L = window.Line, sheet = $('#write'), mail = 'yogendra.jaiswal.503@gmail.com';
  const openers = JSON.parse($('#openers').textContent || '[]');
  const wide = matchMedia('(min-width: 1000px)');

  // ---------- the draft, shared by every composer and kept between pages
  const KEY = 'draft-to-yogendra';
  const store = { get() { try { return localStorage.getItem(KEY) || ''; } catch { return ''; } }, set(v) { try { v ? localStorage.setItem(KEY, v) : localStorage.removeItem(KEY); } catch { /* private mode */ } } };
  let draft = store.get(), cords = new Map();
  const subject = () => document.body.dataset.subject || 'Hello from your site';
  const whole = () => 'Hi Yogendra,\n\n' + draft.trim() + '\n';
  async function copy(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch {
      const t = document.createElement('textarea'); t.value = text; t.style.cssText = 'position:fixed;opacity:0'; (sheet.open ? sheet : document.body).append(t); t.select();
      let ok = false; try { ok = document.execCommand('copy'); } catch { /* reported below */ } t.remove(); return ok;
    }
  }
  const icon = (name) => $('#icons').content.querySelector('.icon-' + name).cloneNode(true);
  function flash(b, text, ok) { // show the outcome on a copy button, then put its label back
    const label = $('span', b); b.was ??= label.textContent; label.textContent = text; $('.icon', b).replaceWith(icon(ok ? 'check' : 'copy'));
    clearTimeout(b.timer); b.timer = setTimeout(() => { label.textContent = b.was; $('.icon', b).replaceWith(icon('copy')); }, 1600);
  }
  const HELP = 'Your draft stays in this browser. You send it from your own email.';
  const forms = $$('[data-composer]').map((form) => {
    const area = $('textarea', form), label = $('label', form), help = $('.composer-help', form), list = $('.openers', form);
    const ctx = document.createElement('canvas').getContext('2d');
    for (const o of openers) {
      const li = document.createElement('li'), b = document.createElement('button'); b.type = 'button'; b.textContent = o.trim() + (o.endsWith(' ') ? ' …' : '');
      b.onclick = () => { set(o); focusEnd(area); }; li.append(b); list.append(li);
    }
    const fit = () => { area.style.textIndent = label.offsetWidth + parseFloat(getComputedStyle(area).fontSize) * 0.28 + 'px'; area.style.height = 'auto'; area.style.height = area.scrollHeight + 'px'; };
    const show = () => {
      if (area.value !== draft) area.value = draft;
      form.classList.toggle('has-text', !!draft.trim()); form.dataset.len = draft.length > 260 ? 'long' : draft.length > 90 ? 'mid' : ''; fit();
      $('[data-send=mail]', form).href = 'mailto:' + mail + '?subject=' + encodeURIComponent(subject()) + '&body=' + encodeURIComponent(whole().replace(/\n/g, '\r\n'));
      $('[data-send=gmail]', form).href = 'https://mail.google.com/mail/?view=cm&fs=1&to=' + mail + '&su=' + encodeURIComponent(subject()) + '&body=' + encodeURIComponent(whole());
    };
    area.addEventListener('input', () => {
      set(area.value); help.textContent = HELP;
      const cord = cords.get(form); if (!cord) return;
      ctx.font = getComputedStyle(area).font; // the ripple starts under the caret
      const before = area.value.slice(0, area.selectionStart).split('\n').pop(), w = area.clientWidth, first = area.value.indexOf('\n') < 0 ? parseFloat(area.style.textIndent) : 0;
      const x = (first + ctx.measureText(before).width) % w; cord.pulse(cord.n - 1 - x / L.step, 11);
    });
    form.addEventListener('submit', (e) => e.preventDefault());
    form.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-send]'); if (!b) return; const kind = b.dataset.send;
      if (kind === 'clear') { set(''); area.focus(); help.textContent = 'Cleared.'; return; }
      if (kind === 'copy') { const ok = await copy(whole()); flash(b, $('span', b).textContent, ok); help.textContent = ok ? 'Copied. Send it to ' + mail : 'Copy was blocked. The address is ' + mail; return; }
      if (b.href.length > 1900) { // some mail apps cut long links short
        const ok = await copy(whole()); help.textContent = ok ? 'Long message, so it is also on your clipboard in case your mail app cuts it short.' : 'Long message. Check that the end of it is there before you send.'; return;
      }
      help.textContent = kind === 'mail' ? 'Your mail app should be open now. If not, use Gmail, or copy the message and send it to ' + mail : 'Opened in Gmail. It goes out when you press send there.';
    });
    return { form, area, show, fit };
  });
  function set(v) { draft = v; store.set(v); forms.forEach((f) => f.show()); }
  function focusEnd(a) { a.focus(); a.setSelectionRange(a.value.length, a.value.length); }
  if (innerWidth < 760) forms.forEach((f) => { f.area.placeholder = 'type here'; });
  forms.forEach((f) => f.show());
  document.fonts.ready.then(() => forms.forEach((f) => f.fit()));
  addEventListener('resize', () => forms.forEach((f) => f.fit()));
  addEventListener('storage', (e) => { if (e.key === KEY) { draft = e.newValue || ''; forms.forEach((f) => f.show()); } });

  // ---------- the writing sheet
  let pull = null, sheetCord = null;
  function open(opener, from) {
    if (sheet.open) return;
    if (opener) { const cur = draft.trim(); const known = !cur || $$('[data-opener]').some((b) => b.dataset.opener.trim() === cur); set(known ? opener : draft.replace(/\s*$/, '\n\n') + opener); }
    let x = innerWidth / 2, y = innerHeight;
    if (pull && pull.on && !from) [x, y] = pull.tip(); else if (from) { const r = from.getBoundingClientRect(); x = r.left + r.width / 2; y = r.top + r.height / 2; }
    sheet.style.setProperty('--x', x + 'px'); sheet.style.setProperty('--y', y + 'px');
    sheet.showModal(); document.documentElement.classList.add('is-writing');
    const f = forms.find((q) => q.form.id === 'sheet'); f.fit(); focusEnd(f.area);
    if (L && !sheetCord) {
      try {
        sheetCord = new L.Cord($('.sheet-in'), (h) => { const w = h.clientWidth, X = [w * 0.86], Y = [-30]; tail(X, Y, h, f.area, 0.93); return [X, Y, wide.matches ? 9 : 6]; }, { tone: L.MAROON, tip: true, slow: 1, gain: 1, tap: () => f.area.focus() });
        cords.set(f.form, sheetCord); new ResizeObserver(() => { if (sheet.open) sheetCord.measure(); }).observe(f.area);
      } catch { $('.sheet-in').classList.remove('has-cord'); }
    }
  }
  function close() { sheet.close(); }
  sheet.addEventListener('close', () => document.documentElement.classList.remove('is-writing'));
  $('[data-close]').onclick = close;
  document.addEventListener('click', async (e) => {
    const w = e.target.closest('[data-write]');
    if (w) { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); open(w.dataset.opener, w.classList.contains('pull') && wide.matches ? null : w); return; }
    const c = e.target.closest('[data-copy]');
    if (c) { const ok = await copy(c.dataset.copy); flash(c, ok ? 'Copied' : 'Press Ctrl+C or Cmd+C', ok); if (!ok) getSelection().selectAllChildren(c.previousElementSibling || c); }
  });

  // from the last point, sweep down the right side and run back left under a field
  function tail(X, Y, host, area, right) {
    const r = host.getBoundingClientRect(), a = area.getBoundingClientRect(), w = host.clientWidth, xr = Math.min(w * right, w - 16), x0 = a.left - r.left, y = a.bottom - r.top + (innerWidth < 760 ? 11 : 20), px = X[X.length - 1], py = Y[Y.length - 1], drop = y - py, R = Math.min(110, drop * 0.42, w * 0.2);
    L.bez(X, Y, px + (xr - px) * 0.75, py - (py > 0 ? R * 0.35 : -R * 0.5), xr, py + drop * 0.12, xr, y - R);
    L.bez(X, Y, xr, y - R * 0.45, xr - R * 0.55, y, xr - R, y);
    X.push(x0); Y.push(y);
  }

  // ---------- cords
  if (L) {
    const build = (host, fn, opt) => { try { return new L.Cord(host, fn, opt); } catch { document.documentElement.classList.remove('cords'); return null; } };
    const hero = $('[data-hero]');
    if (hero) {
      const path = $('.hero-name .fig-line'), area = $('textarea', hero);
      document.fonts.ready.then(() => {
        const cord = build(hero, (h) => {
          const [X, Y] = L.trace(path, h); // run in from the edge of the window
          const y0 = Y[0]; if (X[0] > -20) { X.unshift(-30); Y.unshift(y0 + 4); }
          tail(X, Y, h, area, innerWidth > 1000 ? 0.955 : 0.965);
          return [X, Y, Math.max(4, Math.min(11.5, h.clientWidth * 0.0072))];
        }, { tip: true, slow: 2.6, gain: 7, tap: () => focusEnd(area) });
        if (cord) { cords.set($('form', hero), cord); new ResizeObserver(() => cord.measure()).observe(area); }
      });
    }
    const tone = (el) => el.closest('.end') ? L.MAROON : L.MARIGOLD;
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return; io.unobserve(e.target);
      const fig = e.target, path = $('.fig-line', fig);
      const cord = build(fig, (h) => {
        let [X, Y] = L.trace(path, h); const w = h.clientWidth, keep = X.map((x) => x > -50 && x < w + 50), a = Math.max(0, keep.indexOf(true) - 1), b = keep.lastIndexOf(true) + 2;
        X = X.slice(a, b); Y = Y.slice(a, b); if (X[0] > -40) { X.unshift(-50); Y.unshift(Y[0]); } if (X[X.length - 1] < w + 40) { X.push(w + 50); Y.push(Y[Y.length - 1]); }
        return [X, Y, parseFloat(getComputedStyle(h).getPropertyValue('--r')) || 9];
      }, { tone: tone(fig) });
      const row = fig.closest('a'); if (cord && row) row.addEventListener('pointerenter', () => cord.pulse(20, 22, 12));
    }), { rootMargin: '300px' });
    $$('[data-cord]').forEach((f) => io.observe(f));

    const link = $('.pull');
    const setup = () => {
      if (!wide.matches || pull) return;
      try { pull = new L.Pull(link, () => open()); } catch { return; }
      if (hero) new IntersectionObserver(([e]) => pull.show(!e.isIntersecting && !ended)).observe($('form', hero)); else pull.show(true);
    };
    let ended = false; setup(); wide.addEventListener('change', setup);
    // the end of every page already asks, so put the cord and the phone bar away there
    new IntersectionObserver(([e]) => { ended = e.isIntersecting; link.classList.toggle('is-away', ended); if (pull) pull.show(!ended && !(hero && $('form', hero).getBoundingClientRect().bottom > 0)); }, { rootMargin: '0px 0px -30% 0px' }).observe($('.end'));
    if (hero) new IntersectionObserver(([e]) => link.classList.toggle('is-hero', e.isIntersecting)).observe($('form', hero));
  }

  // ---------- reading
  const prose = $('.prose'), toc = $('.toc');
  if (prose) {
    const heads = $$('h2[id]', prose);
    $$('h2[id], h3[id]', prose).forEach((h) => { const a = document.createElement('a'); a.className = 'anchor'; a.href = '#' + h.id; a.setAttribute('aria-label', 'Link to ' + h.textContent); a.textContent = '#'; h.append(a); });
    if (toc && heads.length > 2) {
      const ol = document.createElement('ol'); const links = heads.map((h) => { const li = document.createElement('li'), a = document.createElement('a'); a.href = '#' + h.id; a.textContent = h.firstChild.textContent; li.append(a); ol.append(li); return a; });
      toc.append(ol); toc.hidden = false; let tick = false;
      const mark = () => { tick = false; const i = heads.findLastIndex((h) => h.getBoundingClientRect().top < innerHeight * 0.3); links.forEach((a, j) => a.toggleAttribute('data-now', j === i)); const r = prose.getBoundingClientRect(); toc.style.setProperty('--read', Math.max(0, Math.min(1, (innerHeight * 0.3 - r.top) / (r.height - innerHeight * 0.5))).toFixed(4)); };
      addEventListener('scroll', () => { if (!tick) { tick = true; requestAnimationFrame(mark); } }, { passive: true }); mark();
    }
    const scrolls = () => $$('pre, table', prose).forEach((el) => { if (el.scrollWidth > el.clientWidth + 1) el.tabIndex = 0; else el.removeAttribute('tabindex'); });
    document.fonts.ready.then(scrolls); addEventListener('resize', scrolls);
    $$('div.highlighter-rouge', prose).forEach((d) => {
      const code = $('code', d), lang = (d.className.match(/language-(\S+)/) || [])[1], bar = document.createElement('div'); bar.className = 'code-bar';
      const s = document.createElement('span'); s.textContent = lang && lang !== 'text' && lang !== 'plaintext' ? lang : ''; const b = document.createElement('button'); b.type = 'button'; b.className = 'link'; const t = document.createElement('span'); t.textContent = 'Copy'; b.append(icon('copy'), t);
      b.onclick = async () => { const ok = await copy(code.textContent); flash(b, ok ? 'Copied' : 'Blocked', ok); }; bar.append(s, b); d.prepend(bar);
    });

    // select a passage, ask about it
    const ask = document.createElement('button'); ask.type = 'button'; ask.className = 'ask'; ask.textContent = 'Ask me about this'; ask.hidden = true; document.body.append(ask);
    let quote = '';
    const place = () => {
      const s = getSelection(), t = s.toString().replace(/\s+/g, ' ').trim();
      if (t.length < 8 || !s.rangeCount || !prose.contains(s.getRangeAt(0).commonAncestorContainer) || sheet.open) { ask.hidden = true; return; }
      quote = t.length > 280 ? t.slice(0, 277).trimEnd() + '...' : t; const r = s.getRangeAt(0).getBoundingClientRect(); ask.hidden = false;
      ask.style.left = Math.max(8, Math.min(innerWidth - ask.offsetWidth - 8, r.left + r.width / 2 - ask.offsetWidth / 2)) + 'px'; ask.style.top = Math.min(innerHeight - 110, r.bottom + 10) + 'px';
    };
    document.addEventListener('selectionchange', () => { clearTimeout(place.t); place.t = setTimeout(place, 180); }); addEventListener('scroll', () => { if (!ask.hidden) place(); }, { passive: true });
    ask.addEventListener('pointerdown', (e) => e.preventDefault());
    ask.onclick = () => { ask.hidden = true; const q = '"' + quote + '"\n\n'; const from = { getBoundingClientRect: ((r) => () => r)(ask.getBoundingClientRect()) }; const old = draft.trim(); set((old ? old + '\n\n' : '') + q); open(null, from); };

    const src = $('#mermaid-src'), charts = $$('code.language-mermaid, .language-mermaid code', prose);
    if (src && charts.length) {
      const s = document.createElement('script'); s.src = JSON.parse(src.textContent);
      s.onload = async () => {
        window.mermaid.initialize({ startOnLoad: false, theme: 'base', themeVariables: { fontFamily: 'Anek Latin, sans-serif', fontSize: '16px', background: '#2a0b11', primaryColor: '#43161d', primaryTextColor: '#f6e6d8', primaryBorderColor: '#f6a019', lineColor: '#f6a019', clusterBkg: '#210810', clusterBorder: '#6b3a3d', titleColor: '#f6e6d8', edgeLabelBackground: '#2a0b11' } });
        for (const [i, c] of charts.entries()) { const box = c.closest('div.highlighter-rouge') || c.closest('pre'); try { const { svg } = await window.mermaid.render('chart' + i, c.textContent); const d = document.createElement('div'); d.className = 'chart'; d.tabIndex = 0; d.setAttribute('role', 'img'); d.setAttribute('aria-label', 'Diagram'); d.innerHTML = svg; box.replaceWith(d); } catch { /* the source stays readable */ } }
      };
      document.head.append(s);
    }
  }

  // earlier versions of this site registered a caching service worker
  if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.getRegistrations().then((rs) => rs.forEach((r) => r.unregister())).catch(() => {});
})();
