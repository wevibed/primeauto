(function () {
  document.documentElement.classList.add('js');
  var el = PA.el, money = PA.money, SITE = window.SITE;
  var S = { cars: [], loaded: false, failed: false, filter: 'all', sel: null, photoIdx: 0 };
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches;
  function $(id) { return document.getElementById(id); }

  function waLink(text) {
    var n = String(SITE.whatsapp || '').replace(/\D/g, '');
    return 'https://wa.me/' + n + '?text=' + encodeURIComponent(text);
  }
  function monthly(price, depPct, months) {
    var loan = price * (1 - depPct / 100);
    return loan * (1 + SITE.financeRate * months / 12) / months;
  }

  function fillStatic() {
    document.title = SITE.name + ' | ' + SITE.tagline;
    $('brandName').textContent = SITE.shortName || SITE.name; $('brandTag').textContent = SITE.tagline;
    $('logoLetter').textContent = (SITE.name || 'P').charAt(0).toUpperCase();
    $('cName').textContent = SITE.name; $('cTag').textContent = SITE.tagline;
    $('wordmark').textContent = SITE.shortName || SITE.name;
    $('cPhone').textContent = 'WhatsApp: ' + SITE.phoneDisplay;
    $('cAddr').textContent = 'Showroom: ' + SITE.address;
    $('cHours').textContent = 'Hours: ' + SITE.hours;
    var wa = waLink('Hi, I would like to enquire about a car.');
    $('navWa').href = wa; $('heroWa').href = wa;
    if (/^https:\/\//.test(SITE.facebook || '')) {
      var box = $('cFb'); box.appendChild(el('div', { 'class': 'label', text: 'Follow' }));
      box.appendChild(el('a', { href: SITE.facebook, target: '_blank', rel: 'noopener', text: 'Facebook page' }));
    }
  }

  /* ---------- reveal on scroll ---------- */
  var io = null;
  if ('IntersectionObserver' in window) {
    io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add('in'); io.unobserve(e.target);
        if (e.target.id === 'stats') countUp();
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
  }
  function watch(node) { if (io) io.observe(node); else node.classList.add('in'); }
  function watchAll() {
    document.querySelectorAll('[data-reveal]:not(.in)').forEach(watch);
    document.querySelectorAll('.step:not(.in)').forEach(function (s, i) { s.style.setProperty('--d', (i * 0.18) + 's'); watch(s); });
  }

  /* ---------- counters ---------- */
  function countUp() {
    document.querySelectorAll('[data-count]').forEach(function (n) {
      var to = Number(n.getAttribute('data-count')) || 0, isMoney = n.hasAttribute('data-money');
      var fmt = function (v) { return isMoney ? money(Math.round(v)) : String(Math.round(v)); };
      if (reduce || !to) { n.textContent = fmt(to); return; }
      var t0 = performance.now(), dur = 1400;
      (function tick(t) {
        var k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
        n.textContent = fmt(to * e);
        if (k < 1) requestAnimationFrame(tick);
      })(t0);
    });
  }
  function fillStats() {
    var c = S.cars, prices = c.map(function (x) { return x.price; });
    var kinds = {}; c.forEach(function (x) { kinds[x.kind] = 1; });
    $('statCars').setAttribute('data-count', c.length);
    $('statFrom').setAttribute('data-count', prices.length ? Math.min.apply(null, prices) : 0);
    $('statNew').setAttribute('data-count', c.filter(function (x) { return x.tag; }).length);
    $('statTypes').setAttribute('data-count', Object.keys(kinds).length);
    if ($('stats').classList.contains('in')) countUp();
  }

  /* ---------- hero ---------- */
  function fillHero() {
    var c = S.cars.filter(function (x) { return x.id === SITE.featuredId; })[0];
    if (!c) c = S.cars.slice().sort(function (a, b) { return b.price - a.price; })[0];
    if (!c) return;
    var pic = $('heroPic'), shine = pic.querySelector('.shine');
    Array.prototype.slice.call(pic.children).forEach(function (n) { if (n !== shine) pic.removeChild(n); });
    pic.insertBefore(PA.carPicture(c, 0), shine);
    $('chipPrice').textContent = money(c.price);
    $('chipSpec').textContent = c.name + ' · ' + PA.specs(c);
    $('chipTag').textContent = c.tag || 'Featured';
    pic.setAttribute('role', 'button'); pic.setAttribute('tabindex', '0'); pic.setAttribute('aria-label', 'View ' + c.name); pic.style.cursor = 'pointer';
    pic.onclick = function () { openSheet(c); };
    pic.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openSheet(c); } };
  }
  function heroTilt() {
    var stage = $('stage'), plate = $('plate');
    if (!fine || reduce) return;
    stage.addEventListener('pointermove', function (e) {
      var r = stage.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      plate.style.transform = 'rotateY(' + (x * 16).toFixed(2) + 'deg) rotateX(' + (-y * 12).toFixed(2) + 'deg)';
    });
    stage.addEventListener('pointerleave', function () { plate.style.transform = ''; });
  }
  function marquee() {
    var t = $('marqueeTrack'); t.textContent = '';
    var names = S.cars.map(function (c) { return c.name.replace(/^\d{4}\s+/, ''); });
    if (!names.length) { t.parentNode.hidden = true; return; }
    t.parentNode.hidden = false;
    for (var r = 0; r < 2; r++) {
      var group = names.concat(names);
      group.forEach(function (n) { t.appendChild(el('span', { text: n })); t.appendChild(el('span', { 'class': 'dot', text: '✦' })); });
    }
  }

  /* ---------- 3D ring ---------- */
  var R = { n: 0, step: 0, radius: 0, angle: 0, items: [], timer: null, paused: false, visible: true, drag: null, moved: false };
  function mod(a, n) { return ((a % n) + n) % n; }
  function ringBuild() {
    var ring = $('ring'); ring.textContent = '';
    R.items = []; R.n = S.cars.length;
    if (!R.n) { $('ringName').textContent = 'No cars listed right now'; $('ringMeta').textContent = ''; $('ringPrice').textContent = ''; $('ringOpen').hidden = true; return; }
    $('ringOpen').hidden = false;
    R.step = 360 / R.n;
    S.cars.forEach(function (c, i) {
      var hasPhoto = c.photos && c.photos.length;
      var tag = c.status === 'reserved' ? 'Reserved' : (c.tag || '');
      var b = el('button', { type: 'button', 'class': 'ritem', 'aria-label': c.name, tabindex: '-1' },
        el('div', { 'class': 'art' + (hasPhoto ? '' : ' drawing') }, PA.carPicture(c, 0)), tag ? el('span', { 'class': 'tag', text: tag }) : null);
      b.addEventListener('click', function () {
        if (R.moved) return;
        if (i === ringActive()) openSheet(c); else ringGo(i);
      });
      ring.appendChild(b); R.items.push(b);
    });
    ringSize(); ringApply(false);
  }
  function ringSize() {
    if (!R.n) return;
    var w = $('ring').getBoundingClientRect().width || 260;
    var m = Math.max(R.n, 6); // keep neighbours apart even with few cars
    R.radius = Math.round((w / 2) / Math.tan(Math.PI / m)) + 36;
    R.items.forEach(function (b, i) { b.style.transform = 'rotateY(' + (i * R.step) + 'deg) translateZ(' + R.radius + 'px)'; });
  }
  function ringActive() { return mod(Math.round(R.angle / R.step), R.n); }
  function ringApply(animate) {
    var ring = $('ring');
    ring.style.transition = animate ? 'transform .9s cubic-bezier(.2,.8,.2,1)' : 'none';
    ring.style.transform = 'translateZ(' + (-R.radius) + 'px) rotateY(' + (-R.angle) + 'deg)';
    var act = ringActive();
    R.items.forEach(function (b, i) {
      var d = Math.abs(mod(i * R.step - R.angle + 180, 360) - 180);
      b.style.filter = 'brightness(' + Math.max(0.3, 1 - d / 110).toFixed(2) + ')';
      b.setAttribute('aria-current', i === act ? 'true' : 'false');
    });
    var c = S.cars[act]; if (!c) return;
    $('ringName').textContent = c.name; $('ringMeta').textContent = PA.specs(c); $('ringPrice').textContent = money(c.price);
  }
  function ringGo(i) {
    if (!R.n) return;
    var cur = ringActive(), diff = mod(i - cur + R.n / 2, R.n) - R.n / 2; // shortest way round
    R.angle = (Math.round(R.angle / R.step) + diff) * R.step;
    ringApply(true);
  }
  function ringMove(d) { R.angle = (Math.round(R.angle / R.step) + d) * R.step; ringApply(true); }
  function ringDrag() {
    var w = $('ringWrap');
    w.addEventListener('pointerdown', function (e) {
      if (!R.n || (e.pointerType === 'mouse' && e.button !== 0)) return;
      R.drag = { x: e.clientX, a: R.angle, id: e.pointerId, cap: false }; R.moved = false;
    });
    w.addEventListener('pointermove', function (e) {
      var d = R.drag; if (!d || e.pointerId !== d.id) return;
      var dx = e.clientX - d.x;
      if (!d.cap && Math.abs(dx) > 6) { d.cap = true; R.moved = true; try { w.setPointerCapture(d.id); } catch (_) {} }
      if (d.cap) { R.angle = d.a - dx * 0.3; ringApply(false); }
    });
    function end(e) {
      var d = R.drag; if (!d || e.pointerId !== d.id) return;
      R.drag = null;
      if (d.cap) { R.angle = Math.round(R.angle / R.step) * R.step; ringApply(true); setTimeout(function () { R.moved = false; }, 60); }
    }
    w.addEventListener('pointerup', end); w.addEventListener('pointercancel', end);
    w.tabIndex = 0;
    w.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); ringMove(-1); }
      if (e.key === 'ArrowRight') { e.preventDefault(); ringMove(1); }
    });
    w.addEventListener('mouseenter', function () { R.paused = true; }); w.addEventListener('mouseleave', function () { R.paused = false; });
    w.addEventListener('focusin', function () { R.paused = true; }); w.addEventListener('focusout', function () { R.paused = false; });
    $('ringPrev').addEventListener('click', function () { ringMove(-1); });
    $('ringNext').addEventListener('click', function () { ringMove(1); });
    $('ringOpen').addEventListener('click', function () { var c = S.cars[ringActive()]; if (c) openSheet(c); });
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { R.visible = es[0].isIntersecting; }).observe(w);
    if (!reduce) R.timer = setInterval(function () {
      if (R.paused || !R.visible || document.hidden || R.drag || !R.n || !$('sheetBack').hidden) return;
      ringMove(1);
    }, 4200);
    window.addEventListener('resize', function () { ringSize(); ringApply(false); });
  }

  /* ---------- stock grid ---------- */
  function filters() {
    var box = $('filters'); box.textContent = '';
    var kinds = ['all'].concat(Object.keys(PA.KIND_LABEL).filter(function (k) { return S.cars.some(function (c) { return c.kind === k; }); }));
    kinds.forEach(function (k) {
      box.appendChild(el('button', { type: 'button', 'class': 'pill', 'aria-pressed': S.filter === k ? 'true' : 'false', text: k === 'all' ? 'All' : PA.KIND_LABEL[k] + 's', onclick: function () { S.filter = k; render(); } }));
    });
  }
  function emptyBox(t, s) { return el('div', { 'class': 'empty' }, el('b', { text: t }), s || ''); }
  function tilt(card) {
    if (!fine || reduce) return;
    card.addEventListener('pointermove', function (e) {
      var r = card.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      card.style.setProperty('--ry', ((x - 0.5) * 10).toFixed(2) + 'deg'); card.style.setProperty('--rx', ((0.5 - y) * 8).toFixed(2) + 'deg');
      card.style.setProperty('--gx', (x * 100) + '%'); card.style.setProperty('--gy', (y * 100) + '%'); card.style.setProperty('--go', 1);
    });
    card.addEventListener('pointerleave', function () { ['--rx', '--ry', '--go'].forEach(function (p) { card.style.removeProperty(p); }); });
  }
  function render() {
    filters();
    var box = $('list'); box.textContent = '';
    if (S.failed) { box.appendChild(emptyBox('The stock list could not load', 'Check your connection and refresh the page.')); return; }
    if (!S.loaded) { box.appendChild(emptyBox('Loading stock…')); return; }
    var list = S.cars.filter(function (c) { return S.filter === 'all' || c.kind === S.filter; });
    if (!list.length) { box.appendChild(emptyBox(S.cars.length ? 'No cars in this category' : 'No cars listed right now', 'Message us on WhatsApp and we will help you find one.')); return; }
    var g = el('div', { 'class': 'grid' });
    list.forEach(function (c, i) {
      var hasPhoto = c.photos && c.photos.length;
      var badge = c.status === 'reserved' ? 'Reserved' : (c.tag || '');
      var art = el('div', { 'class': 'art' + (hasPhoto ? '' : ' drawing') }, badge ? el('div', { 'class': 'badge' + (c.status === 'reserved' ? ' res' : ''), text: badge }) : null, PA.carPicture(c, 0));
      var card = el('button', { type: 'button', 'class': 'card', 'data-reveal': '', 'aria-label': 'View ' + c.name, onclick: function () { openSheet(c); } },
        art, el('div', { 'class': 'body' }, el('h3', { text: c.name }), el('div', { 'class': 'meta', text: PA.specs(c) }), el('div', { 'class': 'price', text: money(c.price) })));
      card.style.setProperty('--d', Math.min(i, 8) * 0.06 + 's');
      tilt(card); g.appendChild(card);
    });
    box.appendChild(g);
    watchAll();
  }

  /* ---------- detail sheet ---------- */
  function showPhoto(i) {
    S.photoIdx = i;
    var c = S.sel, hasPhoto = c.photos && c.photos.length;
    var art = $('shArt'); art.textContent = ''; art.className = 'art' + (hasPhoto ? '' : ' drawing');
    art.appendChild(PA.carPicture(c, i));
    var t = $('shThumbs'); t.textContent = '';
    if (c.photos && c.photos.length > 1) {
      t.hidden = false;
      c.photos.forEach(function (k, idx) {
        t.appendChild(el('button', { type: 'button', 'aria-label': 'Photo ' + (idx + 1), 'aria-pressed': idx === i ? 'true' : 'false', onclick: function () { showPhoto(idx); } }, el('img', { src: PA.photoUrl(k), alt: '' })));
      });
    } else t.hidden = true;
  }
  function openSheet(c) {
    S.sel = c; showPhoto(0);
    $('shName').textContent = c.name; $('shMeta').textContent = PA.specs(c); $('shPrice').textContent = money(c.price);
    var d = $('shDesc'); d.textContent = c.description || ''; d.hidden = !c.description;
    $('shWa').href = waLink('Hi, I am interested in the ' + c.name + ' (' + money(c.price) + '). Is it still available?');
    calc(); $('sheetBack').hidden = false; document.body.style.overflow = 'hidden'; $('shClose').focus();
  }
  function calc() {
    if (!S.sel) return;
    var dep = Number($('cDep').value), mon = Number($('cMon').value), p = S.sel.price;
    $('cDepT').textContent = dep + '%  (' + money(p * dep / 100) + ')'; $('cMonT').textContent = mon + ' months';
    $('cOut').textContent = money(monthly(p, dep, mon)) + ' / month';
  }
  function closeSheet() { $('sheetBack').hidden = true; S.sel = null; document.body.style.overflow = ''; }

  /* ---------- finance with gauge ---------- */
  function fillFinanceCars() {
    var sel = $('fCar'), keep = sel.value;
    sel.textContent = '';
    S.cars.forEach(function (c) { sel.appendChild(el('option', { value: c.id, text: c.name + ' (' + money(c.price) + ')' })); });
    if (keep && S.cars.some(function (c) { return c.id === keep; })) sel.value = keep;
    finance();
  }
  function finance() {
    var c = S.cars.filter(function (x) { return x.id === $('fCar').value; })[0];
    var dep = Number($('fDep').value), mon = Number($('fMon').value);
    $('fDepT').textContent = dep + '%'; $('fMonT').textContent = mon + ' months';
    $('gaugeArc').style.strokeDashoffset = (326.7 * (1 - dep / 100)).toFixed(1);
    if (!c) { $('fOut').textContent = '$0'; $('fOutSub').textContent = 'Choose a car'; $('fDepAmt').textContent = '$0'; $('fLoanAmt').textContent = '$0'; return; }
    $('fOut').textContent = money(Math.round(monthly(c.price, dep, mon)));
    $('fOutSub').textContent = 'for ' + mon + ' months';
    $('fDepAmt').textContent = money(Math.round(c.price * dep / 100)); $('fLoanAmt').textContent = money(Math.round(c.price * (1 - dep / 100)));
  }

  /* ---------- page chrome ---------- */
  function chrome() {
    var nav = $('nav'), bar = $('progress'), tick = false;
    function on() {
      tick = false;
      var y = window.scrollY, h = document.documentElement.scrollHeight - window.innerHeight;
      nav.classList.toggle('solid', y > 40);
      bar.style.transform = 'scaleX(' + (h > 0 ? Math.min(1, y / h) : 0) + ')';
    }
    window.addEventListener('scroll', function () { if (!tick) { tick = true; requestAnimationFrame(on); } }, { passive: true });
    on();
    if (fine && !reduce) {
      document.querySelectorAll('[data-magnet]').forEach(function (b) {
        b.addEventListener('pointermove', function (e) {
          var r = b.getBoundingClientRect();
          b.style.transform = 'translate(' + ((e.clientX - r.left - r.width / 2) * 0.18).toFixed(1) + 'px,' + ((e.clientY - r.top - r.height / 2) * 0.25).toFixed(1) + 'px)';
        });
        b.addEventListener('pointerleave', function () { b.style.transform = ''; });
      });
    }
  }

  function init() {
    fillStatic(); chrome(); heroTilt(); ringDrag();
    $('shClose').addEventListener('click', closeSheet);
    $('sheetBack').addEventListener('click', function (e) { if (e.target === $('sheetBack')) closeSheet(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('sheetBack').hidden) closeSheet(); });
    $('cDep').addEventListener('input', calc); $('cMon').addEventListener('input', calc);
    $('fCar').addEventListener('change', finance); $('fDep').addEventListener('input', finance); $('fMon').addEventListener('input', finance);
    $('sellForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var msg = 'Hi, I would like an offer for my car.\nMake and model: ' + $('sMake').value.trim() + '\nYear: ' + ($('sYear').value.trim() || 'n/a') + '\nMileage: ' + ($('sKm').value.trim() || 'n/a') + ' km';
      window.open(waLink(msg), '_blank', 'noopener');
    });
    $('demoBar').hidden = !(SITE.demoMode && SITE.showDemoBar);
    $('demoFine').hidden = !(SITE.demoMode && SITE.showDemoBar);
    watchAll(); render(); finance();
    fetch('/api/cars').then(function (r) { if (!r.ok) throw new Error('bad status'); return r.json(); })
      .catch(function (err) {
        // Demo mode only: show the sample cars when the database is not connected yet (for example a plain static deploy).
        if (!SITE.demoMode) throw err;
        return fetch('/demo/cars.json').then(function (r) { if (!r.ok) throw err; return r.json(); })
          .then(function (list) { return { cars: list.filter(function (c) { return c.status !== 'sold'; }) }; });
      })
      .then(function (d) {
        S.cars = d.cars || []; S.loaded = true;
        fillHero(); marquee(); ringBuild(); render(); fillFinanceCars(); fillStats();
      })
      .catch(function () { S.failed = true; render(); });
  }
  init();
})();
