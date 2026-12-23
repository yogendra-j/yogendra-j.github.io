(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const L = window.Line, sheet = $('#write'), mail = 'yogendra.jaiswal.503@gmail.com';
  if (!L) return; // the page still works as plain links
  const wide = matchMedia('(min-width: 1000px)');

  // ---------- the draft, shared by every composer and kept between pages
  const store = (v) => { try { v ? localStorage.setItem(L.KEY, v) : localStorage.removeItem(L.KEY); } catch { /* private mode */ } };
  let draft = L.saved(), cords = new Map();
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
    const label = $('span', b); b.was ??= label.textContent; b.style.minWidth = Math.floor(b.getBoundingClientRect().width) + 'px'; label.textContent = text; $('.icon', b).replaceWith(icon(ok ? 'check' : 'copy')); // its neighbours stay put
    clearTimeout(b.timer); b.timer = setTimeout(() => { label.textContent = b.was; $('.icon', b).replaceWith(icon('copy')); b.style.minWidth = ''; }, 1600);
  }
  function say(help, text) { if (help.textContent === text) return; help.textContent = text; help.animate([{ opacity: 0 }, { opacity: 1 }], 250); }
  const HELP = 'Your draft stays in this browser. You send it from your own email.';
  const forms = $$('[data-composer]').map((form) => {
    const area = $('textarea', form), label = $('label', form), help = $('.composer-help', form);
    const ctx = document.createElement('canvas').getContext('2d');
    const show = () => {
      L.fill(form, draft);
      cords.get(form)?.writer?.read();
      $('[data-send=mail]', form).href = 'mailto:' + mail + '?subject=' + encodeURIComponent(subject()) + '&body=' + encodeURIComponent(whole().replace(/\n/g, '\r\n'));
      $('[data-send=gmail]', form).href = 'https://mail.google.com/mail/?view=cm&fs=1&to=' + mail + '&su=' + encodeURIComponent(subject()) + '&body=' + encodeURIComponent(whole());
    };
    area.addEventListener('input', () => {
      set(area.value); say(help, HELP);
      const cord = cords.get(form); if (!cord || cord.opt.signature) return;
      ctx.font = getComputedStyle(area).font; // the ripple starts under the caret
      const before = area.value.slice(0, area.selectionStart).split('\n').pop(), w = area.clientWidth, first = area.value.indexOf('\n') < 0 ? parseFloat(getComputedStyle(area).textIndent) : 0;
      const x = (first + ctx.measureText(before).width) % w; cord.pluck(cord.n - 1 - x / L.step, 300);
    });
    form.addEventListener('submit', (e) => e.preventDefault());
    form.addEventListener('click', async (e) => {
      const start = e.target.closest('[data-start]'); if (start) { set(start.dataset.start); focusEnd(area); return; }
      const b = e.target.closest('[data-send]'); if (!b) return; const kind = b.dataset.send;
      if (kind === 'clear') { set(''); area.focus(); say(help, 'Cleared.'); return; }
      if (kind === 'copy') { const ok = await copy(whole()); flash(b, $('span', b).textContent, ok); say(help, ok ? 'Copied. Send it to ' + mail : 'Copy was blocked. The address is ' + mail); return; }
      L.note(draft);
      if (b.href.length > 1900) { // some mail apps cut long links short
        const ok = await copy(whole()); say(help, ok ? 'Long message, so it is also on your clipboard in case your mail app cuts it short.' : 'Long message. Check that the end of it is there before you send.'); return;
      }
      say(help, kind === 'mail' ? 'Your mail app should be open now. If not, use Gmail, or copy the message and send it to ' + mail : 'Opened in Gmail. It goes out when you press send there.');
    });
    return { form, area, show };
  });
  function set(v) { draft = v; store(v); forms.forEach((f) => { f.form.classList.add('used'); f.show(); }); }
  function focusEnd(a) { a.focus(); a.setSelectionRange(a.value.length, a.value.length); }
  forms.forEach((f) => f.show());
  let width = innerWidth; // a phone also calls it a resize when its address bar slides away mid scroll
  addEventListener('resize', () => { if (innerWidth === width) return; width = innerWidth; forms.forEach((f) => f.show()); });
  addEventListener('storage', (e) => { if (e.key === L.KEY) { draft = e.newValue || ''; forms.forEach((f) => f.show()); } });

  // ---------- the writing sheet
  let pull = null, sheetCord = null;
  function open(opener, from) {
    if (sheet.open) return;
    if (opener) { const cur = draft.trim(); const known = !cur || $$('[data-opener]').some((b) => b.dataset.opener.trim() === cur); set(known ? opener : draft.replace(/\s*$/, '\n\n') + opener); }
    let x = innerWidth / 2, y = innerHeight;
    if (pull && pull.on && !from) [x, y] = pull.tip(); else if (from) { const r = from.getBoundingClientRect(); x = r.left + r.width / 2; y = r.top + r.height / 2; }
    sheet.style.setProperty('--x', x + 'px'); sheet.style.setProperty('--y', y + 'px');
    const root = document.documentElement; root.style.setProperty('--bar', innerWidth - root.clientWidth + 'px'); // the page behind keeps its width while its scrollbar is away
    sheet.showModal(); root.classList.add('is-writing');
    const f = forms.find((q) => q.form.id === 'sheet'); f.show(); focusEnd(f.area);
    sheetRope(); if (sheetCord) sheetCord.measure();
  }
  function sheetRope() {
    const f = forms.find((q) => q.form.id === 'sheet');
    if (!sheetCord && document.documentElement.classList.contains('cords')) {
      try {
        sheetCord = new L.Cord($('.sheet-in'), (h) => { const w = h.clientWidth, X = [w * 0.86], Y = [-30]; L.tail(X, Y, h, f.area, 0.93); return [X, Y, wide.matches ? 9 : 6]; }, { tone: L.MAROON, tip: true, tap: () => f.area.focus() });
        cords.set(f.form, sheetCord); new ResizeObserver(() => { if (sheet.open) sheetCord.measure(); }).observe(f.area);
      } catch { document.documentElement.classList.remove('cords'); }
    }
  }
  function close() { sheet.close(); }
  sheet.addEventListener('close', () => document.documentElement.classList.remove('is-writing'));
  $('[data-close]').onclick = close;
  document.addEventListener('click', async (e) => {
    const w = e.target.closest('[data-write]');
    if (w) { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); open(w.dataset.opener, w.classList.contains('pull') && wide.matches ? null : w); return; }
    const code = e.target.closest('[data-copy-code]');
    if (code) { const ok = await copy($('code', code.closest('.highlighter-rouge')).textContent); flash(code, ok ? 'Copied' : 'Blocked', ok); return; }
    const c = e.target.closest('[data-copy]');
    if (c) { const ok = await copy(c.dataset.copy); flash(c, ok ? 'Copied' : 'Press Ctrl+C or Cmd+C', ok); if (!ok) getSelection().selectAllChildren(c.previousElementSibling || c); }
  });

  // ---------- cords
  const idle = window.requestIdleCallback ? (f) => requestIdleCallback(f, { timeout: 600 }) : (f) => setTimeout(f, 50);
  {
    const hero = $('[data-hero]');
    if (hero?.cord) cords.set($('form', hero), hero.cord);
    // figures further down keep their SVG line until the cord is drawn over it, one at a time and well before they scroll in
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (!e.isIntersecting) return; io.unobserve(e.target);
      const fig = e.target;
      idle(() => { if (!fig.cord) fig.classList.add('fade'); L.figure(fig); });
    }), { rootMargin: '150% 0px' });
    $$('[data-cord]').forEach((f) => io.observe(f));
    addEventListener('load', () => { idle(sheetRope); idle(() => { const face = $('.end .face'); if (face) face.loading = 'eager'; }); }); // both ready before they are needed

    const link = $('.pull');
    const setup = () => {
      if (!wide.matches || pull) return;
      try { pull = new L.Pull(link, () => open()); } catch { document.documentElement.classList.remove('cords'); return; }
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
    if (toc) {
      const links = $$('a', toc), shown = matchMedia('(min-width: 1241px)'); let tick = false;
      const mark = () => { tick = false; const i = heads.findLastIndex((h) => h.getBoundingClientRect().top < innerHeight * 0.3); links.forEach((a, j) => a.toggleAttribute('data-now', j === i)); const r = prose.getBoundingClientRect(); toc.style.setProperty('--read', Math.max(0, Math.min(1, (innerHeight * 0.3 - r.top) / (r.height - innerHeight * 0.5))).toFixed(4)); };
      addEventListener('scroll', () => { if (!tick && shown.matches) { tick = true; requestAnimationFrame(mark); } }, { passive: true }); mark();
    }
    const scrolls = () => $$('pre, table', prose).forEach((el) => { if (el.scrollWidth > el.clientWidth + 1) el.tabIndex = 0; else el.removeAttribute('tabindex'); });
    document.fonts.ready.then(scrolls); addEventListener('resize', scrolls);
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

  }

  // earlier versions of this site registered a caching service worker
  if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.getRegistrations().then((rs) => rs.forEach((r) => r.unregister())).catch(() => {});
})();