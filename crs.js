/* CRS comps — shared behavior. Page jobs (plus the turning shoe, at the end):
   1. Header shadow on scroll (same logic previously inlined per page).
   2. YouTube facade: .yt[data-yt] slots show our art-directed poster;
      click/Enter/Space swaps in the youtube-nocookie iframe. Keeps the
      page fast (no embed JS until asked) and keeps posters real photos.
   Everything else on the site is CSS-only by design — no observers. */
(function () {
  var h = document.getElementById('siteHeader');
  if (h) {
    var s = function () { h.classList.toggle('scrolled', window.scrollY > 16); };
    s(); window.addEventListener('scroll', s, { passive: true });
  }

  function playYT(el) {
    if (!el || el.dataset.loaded) return;
    el.dataset.loaded = '1';
    var f = document.createElement('iframe');
    f.src = 'https://www.youtube-nocookie.com/embed/' + el.dataset.yt + '?autoplay=1&rel=0';
    f.title = el.dataset.vtitle || 'CRS Horseshoes video';
    f.allow = 'autoplay; encrypted-media; picture-in-picture';
    f.allowFullscreen = true;
    el.appendChild(f);
    var host = el.closest && el.closest('.hero-b, .hero-film');
    if (host) { host.classList.add('is-playing'); var hl = host.querySelector('video'); if (hl) hl.pause(); }
  }
  // ?state=final forces every animation to its finished state (review/screenshots)
  if (/[?&]state=final\b/.test(location.search)) document.documentElement.classList.add('state-final');
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-yt-trigger]');
    if (t) { playYT(document.querySelector(t.getAttribute('data-yt-trigger'))); return; }
    var y = e.target.closest && e.target.closest('.yt[data-yt]');
    if (y) playYT(y);
  });
  // close the hero film and go back to the loop
  document.addEventListener('click', function (e) {
    var c = e.target.closest && e.target.closest('[data-film-close]');
    if (!c) return;
    var host = c.closest('.hero-film'); if (!host) return;
    var y = host.querySelector('.yt[data-loaded]');
    if (y) { var f = y.querySelector('iframe'); if (f) f.remove(); delete y.dataset.loaded; }
    host.classList.remove('is-playing');
    var v = host.querySelector('video'); if (v && v.src) v.play().catch(function(){});
  });

  // hero loop: silent, muted, poster-first; only fetched once on screen,
  // never under reduced motion, paused when scrolled away (COMPONENTS P5)
  var loop = document.querySelector('.hero-loop video[data-src]');
  if (loop && loop.dataset.src && !matchMedia('(prefers-reduced-motion: reduce)').matches && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (es) {
      es.forEach(function (en) {
        if (en.isIntersecting) {
          if (!loop.src) { loop.src = loop.dataset.src; loop.addEventListener('error', function(){ loop.remove(); }); }
          loop.play().then(function(){ loop.classList.add('is-on'); }).catch(function(){});
        } else if (loop.src) { loop.pause(); }
      });
    }, { threshold: 0.15 }).observe(loop);
  }

  // product shots tilt toward the cursor (fine pointer + motion allowed only)
  if (matchMedia('(hover: hover) and (pointer: fine)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    document.querySelectorAll('.buy-img').forEach(function (box) {
      var img = box.querySelector('.ph-img'); if (!img) return;
      box.addEventListener('pointermove', function (e) {
        var r = box.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
        img.style.setProperty('--ry', (x * 10).toFixed(2) + 'deg'); img.style.setProperty('--rx', (-y * 8).toFixed(2) + 'deg');
      });
      box.addEventListener('pointerleave', function () { img.style.setProperty('--ry', '0deg'); img.style.setProperty('--rx', '0deg'); });
    });
  }

  document.addEventListener('keydown', function (e) {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('yt')) {
      e.preventDefault(); playYT(e.target);
    }
  });
})();

/* Turning shoe (Home + Science): 108 pre-rendered frames scrubbed by scroll.
   Frames load only when the section is near; phones get the smaller set. */
(function () {
  var box = document.querySelector('[data-turn]');
  if (!box || !window.IntersectionObserver) return;
  var conn = navigator.connection || {};
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || conn.saveData || innerHeight < 500 ||
      document.documentElement.classList.contains('state-final')) return;
  box.parentElement.classList.add('is-turn');

  var N = 108, small = matchMedia('(max-width: 899px)').matches;
  var dir = 'assets/turn/' + (small ? 's' : 'l') + '/';
  var pin = box.querySelector('.turn-pin'), cv = box.querySelector('canvas'), cx = cv.getContext('2d');
  var marks = box.querySelector('.turn-marks'), caps = box.querySelectorAll('.s3-cap');
  cv.width = cv.height = small ? 600 : 900;
  var imgs = [], cur = -1, drawn = -1, raf = 0, near = false;
  var clamp = function (v) { return Math.max(0, Math.min(1, v)); };

  function target() {
    var span = box.offsetHeight - pin.offsetHeight;
    var top = parseFloat(getComputedStyle(pin).top) || 0;
    var p = clamp((top - box.getBoundingClientRect().top) / span);
    return clamp((p - 0.06) / 0.88) * (N - 1);
  }
  function nearest(i) {
    for (var d = 0; d < N; d++) {
      if (imgs[i - d] && imgs[i - d].ok) return i - d;
      if (imgs[i + d] && imgs[i + d].ok) return i + d;
    }
    return -1;
  }
  function tick() {
    raf = 0;
    var t = target();
    cur = cur < 0 ? t : cur + (t - cur) * 0.22;
    if (Math.abs(t - cur) < 0.05) cur = t;
    var n = nearest(Math.round(cur));
    if (n >= 0 && n !== drawn) {
      cx.clearRect(0, 0, cv.width, cv.height);
      cx.drawImage(imgs[n], 0, 0, cv.width, cv.height);
      drawn = n;
    }
    marks.style.opacity = drawn < 0 ? 0 : 1 - clamp((cur - 1) / 4);
    caps[0].style.opacity = 1 - clamp((cur - 12) / 6);
    caps[1].style.opacity = Math.max(clamp((cur - 24) / 6) * (1 - clamp((cur - 39) / 4)), clamp((cur - 80) / 5));
    if (near && cur !== t) kick();
  }
  function kick() { if (!raf) raf = requestAnimationFrame(tick); }
  function load() {
    var order = [0], i, s;
    for (s = 8; s >= 1; s = s >> 1) for (i = 0; i < N; i += s) if (order.indexOf(i) < 0) order.push(i);
    var next = function () {
      if (!order.length) return;
      var k = order.shift(), im = new Image();
      imgs[k] = im;
      im.onload = function () { im.ok = true; kick(); next(); };
      im.onerror = next;
      im.src = dir + ('00' + k).slice(-3) + '.webp';
    };
    for (i = 0; i < 4; i++) next();
  }
  marks.style.opacity = 0;
  var started = false;
  new IntersectionObserver(function (es) {
    near = es[0].isIntersecting;
    if (near && !started) { started = true; load(); }
    if (near) kick();
  }, { rootMargin: '120% 0px' }).observe(box);
  addEventListener('scroll', function () { if (near) kick(); }, { passive: true });
  addEventListener('resize', kick);
})();
