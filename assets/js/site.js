// Tyler Burke portfolio. Progressive enhancement only: every page reads fine without this file.
// Sections: headline lines, scroll reveals, parallax, header, reading progress, platform toggle.
(function () {
  var root = document.documentElement;
  root.classList.add('js');
  // A reload starts at the top. Browsers otherwise restore the old scroll offset, and when the page has
  // changed length since (a new deploy, a phone rotating) that offset lands somewhere arbitrary, often the end.
  try {
    var navEntry = performance.getEntriesByType('navigation')[0];
    if (navEntry && navEntry.type === 'reload' && !location.hash && 'scrollRestoration' in history) {
      history.scrollRestoration = 'manual';
      window.scrollTo(0, 0);
      window.addEventListener('pagehide', function () { history.scrollRestoration = 'auto'; });
    }
  } catch (e) {}
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Phones and tablets: no parallax, no idle camera drift, no motion blur. Scrolling stays on the compositor.
  var LITE = window.matchMedia('(hover: none), (pointer: coarse), (max-width: 760px)').matches;
  if (LITE) document.documentElement.classList.add('lite');
  // Arriving from another page of the site (the head script sets `quiet`): whatever is on screen at
  // load is simply there, with no entrance, so switching pages never shows content and then replays it.
  // Entrances further down the page still play as they scroll into view.
  var quiet = !reduced && root.classList.contains('quiet');
  var onScreen = function (el) { return el.getBoundingClientRect().top < window.innerHeight; };
  if (quiet) {
    root.classList.add('loaded');
    setTimeout(function () { root.classList.add('settled'); }, 700);
  }

  /* ---------- Headline lines: wrap each visual line so it can rise out of a mask ---------- */
  function splitLines(el) {
    // Phones keep the heading as ordinary text and bring it in whole. Frozen line breaks measured at
    // load came out different between a first visit and later ones there, which moved the page under it.
    if (LITE) { el.classList.add('is-split', 'plain-in'); return; }
    var text = el.textContent.replace(/\s+/g, ' ').trim();
    el.setAttribute('aria-label', text);
    // Collect words, remembering which sit inside <em> so emphasis survives the split, and which
    // butt against the previous node with no space (a comma right after an <em>), so none is added.
    var tokens = [], prev = ' ';
    Array.prototype.forEach.call(el.childNodes, function (node) {
      var em = node.nodeType === 1 && node.tagName === 'EM';
      var txt = node.textContent || '';
      // Split on ordinary spaces only, so a no-break space keeps its words together on one line.
      var touching = !/^[ \t\n\r]/.test(txt) && !/[ \t\n\r]$/.test(prev);
      var first = true;
      txt.split(/[ \t\n\r]+/).forEach(function (w) {
        if (w) { tokens.push({ w: w, em: em, glue: first && touching && tokens.length > 0 }); first = false; }
      });
      if (txt) prev = txt;
    });
    el.textContent = '';
    // A glued token (punctuation or a no-break space after an <em>) measures inside the previous
    // word's box, so the two can never land on different lines.
    var spans = [];
    tokens.forEach(function (tk, i) {
      var piece = document.createElement(tk.em ? 'em' : 'span');
      piece.textContent = tk.w;
      if (tk.glue && i) { spans[i - 1].appendChild(piece); spans.push(spans[i - 1]); return; }
      var s = document.createElement('span');
      // Plain inline words, so the lines found here are the ones the heading wraps to on its own
      // (balanced wrapping treats inline-block words differently in Safari and gave other breaks).
      s.appendChild(piece);
      if (el.lastChild) el.appendChild(document.createTextNode(' '));
      el.appendChild(s);
      spans.push(s);
    });
    var lines = [], top = null;
    spans.forEach(function (s, i) {
      var mid = s.offsetTop + s.offsetHeight / 2;
      if (top === null || Math.abs(mid - top) > s.offsetHeight * 0.5) { lines.push([]); top = mid; }
      lines[lines.length - 1].push(tokens[i]);
    });
    var original = el.innerHTML;
    el.textContent = '';
    lines.forEach(function (tks, i) {
      var line = document.createElement('span');
      line.className = 'line';
      line.setAttribute('aria-hidden', 'true');
      var inner = document.createElement('span');
      inner.style.setProperty('--i', i);
      tks.forEach(function (tk, j) {
        if (j && !tk.glue) inner.appendChild(document.createTextNode(' '));
        if (tk.em) { var e = document.createElement('em'); e.textContent = tk.w; inner.appendChild(e); }
        else inner.appendChild(document.createTextNode(tk.w));
      });
      line.appendChild(inner);
      el.appendChild(line);
    });
    el.classList.add('is-split');
    el._unsplit = function () { el.innerHTML = original; el.removeAttribute('aria-label'); };
    // Line breaks are only valid at this width: fall back to plain text when it changes.
    var w = window.innerWidth;
    window.addEventListener('resize', function once() {
      if (window.innerWidth === w) return;
      window.removeEventListener('resize', once);
      el.innerHTML = original;
      el.querySelectorAll('[style]').forEach(function (n) { n.removeAttribute('style'); });
      el.removeAttribute('aria-label');
    });
  }

  // Mark the page loaded and split the headlines together, as one entrance, once the display font is
  // ready so the line breaks are measured with it. Everything enters in a single pass, so the content
  // never fades in and then re-animates a beat later. Capped so a slow font CDN cannot hold the
  // entrance: past the cap we enter on whatever font is active. The headline stays hidden
  // (see `.js [data-lines]:not(.is-split)`) until it splits; reduced motion is shown by its own rule.
  function intro() {
    if (!reduced) {
      // Section titles split now but rise only when their block scrolls into view (see Scroll entrances).
      document.querySelectorAll('[data-lines-scroll]').forEach(function (el) { if (!(quiet && onScreen(el))) splitLines(el); });
      document.querySelectorAll('[data-lines]').forEach(function (el) {
        if (quiet) return;
        splitLines(el);
        requestAnimationFrame(function () { requestAnimationFrame(function () { el.classList.add('lines-in'); }); });
      });
    }
    requestAnimationFrame(function () { requestAnimationFrame(function () { root.classList.add('loaded'); }); });
  }
  if (document.fonts && document.fonts.load) {
    var started = false;
    var go = function () { if (!started) { started = true; intro(); } };
    Promise.all([
      document.fonts.load('500 1em "General Sans"'),
      document.fonts.load('600 1em "General Sans"')
    ]).then(function () {
      // Entered on the fallback font because the real one was slow: its line breaks are wrong for the
      // real font, so hand the headlines back to normal wrapping once it arrives.
      if (started) document.querySelectorAll('[data-lines].is-split, [data-lines-scroll].is-split').forEach(function (el) { if (el._unsplit) el._unsplit(); });
      go();
    }, go);
    setTimeout(go, 450);
  } else {
    intro();
  }

  /* ---------- Hero: local time in New York ---------- */
  var nyTime = document.querySelector('[data-ny-time]');
  if (nyTime && window.Intl) {
    var fmt = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'America/New_York' });
    var tick = function () { nyTime.textContent = fmt.format(new Date()); };
    tick();
    setInterval(tick, 15000);
  }


  /* ---------- Text reveals: each line item of a project head, section head and the footer
     fades in on its own as it scrolls up into view. Items arriving together stagger in order. ---------- */
  var txItems = document.querySelectorAll('.project-head > :not(.project-facts), .project-facts > div, .work-head > *, .site-footer .label, .site-footer .footer-cta, .site-footer .footer-links li');
  if (txItems.length && 'IntersectionObserver' in window && !reduced) {
    root.classList.add('stage-ready');
    Array.prototype.forEach.call(txItems, function (el) { el.classList.add('tx'); if (quiet && onScreen(el)) el.classList.add('tx-in'); });
    var tio = new IntersectionObserver(function (entries) {
      var arriving = entries.filter(function (e) { return e.isIntersecting; }).map(function (e) { return e.target; });
      arriving.sort(function (a, b) { return a.compareDocumentPosition(b) & 4 ? -1 : 1; });
      arriving.forEach(function (el, n) {
        el.style.setProperty('--sd', Math.min(n, 5) * 0.07 + 's');
        el.classList.add('tx-in');
        tio.unobserve(el);
      });
    }, { rootMargin: '0px 0px -14% 0px', threshold: 0 });
    Array.prototype.forEach.call(txItems, function (el) { tio.observe(el); });
    // The hairline under "Selected work" draws once its row is in view.
    var wh = document.querySelector('.work-head');
    if (wh && quiet && onScreen(wh)) wh.classList.add('is-in');
    else if (wh) new IntersectionObserver(function (en, o) { if (en[0].isIntersecting) { wh.classList.add('is-in'); o.disconnect(); } }, { rootMargin: '0px 0px -14% 0px' }).observe(wh);
  }

  /* ---------- Edge fades: sideways scrollers fade out at whichever edge still has more to show ---------- */
  document.querySelectorAll('[data-edge-fade]').forEach(function (el) {
    var queued = false;
    function edges() {
      queued = false;
      var max = el.scrollWidth - el.clientWidth;
      el.classList.toggle('has-more-left', max > 2 && el.scrollLeft > 2);
      el.classList.toggle('has-more-right', max > 2 && el.scrollLeft < max - 2);
    }
    function queue() { if (!queued) { queued = true; requestAnimationFrame(edges); } }
    el.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue);
    el.querySelectorAll('img').forEach(function (img) { img.addEventListener('load', queue); });
    edges();
  });

  /* ---------- Scroll reveals ---------- */
  var revealEls = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && revealEls.length) {
    // Siblings that enter together are staggered.
    revealEls.forEach(function (el) {
      var sibs = Array.prototype.filter.call(el.parentElement.children, function (c) { return c.classList.contains('reveal'); });
      var i = sibs.indexOf(el);
      if (i > 0) el.style.setProperty('--d', Math.min(i, 4) * 0.07 + 's');
    });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        // Cards that belong together (the TIM welcome card and its film) reveal as one.
        var group = entry.target.closest('[data-reveal-together]');
        var els = group ? group.querySelectorAll(':scope > .reveal') : [entry.target];
        Array.prototype.forEach.call(els, function (el) { el.classList.add('in'); io.unobserve(el); });
      });
    // Fire once the block's top is about a quarter of the way up the screen, so it plays
    // while you are looking at it rather than just below the fold.
    }, { rootMargin: '0px 0px -24% 0px', threshold: 0 });
    // On phones a showcase row waits until it is well into view, so its entrance is seen rather than
    // finishing while only the card's top edge is on screen.
    var ioRow = LITE ? new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var group = entry.target.closest('[data-reveal-together]');
        var els = group ? group.querySelectorAll(':scope > .reveal') : [entry.target];
        Array.prototype.forEach.call(els, function (el) { ioRow.unobserve(el); });
        // Big screenshots that are still decoding stall the first painted frame, and the entrance is
        // over by the time the cards show. Wait for the row's images (briefly) before starting it.
        var shown = false;
        var show = function () {
          if (shown) return; shown = true;
          requestAnimationFrame(function () { Array.prototype.forEach.call(els, function (el) { el.classList.add('in'); }); });
        };
        var waits = [];
        Array.prototype.forEach.call(els, function (el) { Array.prototype.forEach.call(el.querySelectorAll('img'), function (img) { waits.push(warm(img)); }); });
        if (!waits.length || !window.Promise) show(); else { Promise.all(waits).then(show); setTimeout(show, 900); }
      });
    }, { rootMargin: '0px 0px -42% 0px', threshold: 0 }) : null;
    function warm(img) {
      if (img._warm) return img._warm;
      img.loading = 'eager';
      return (img._warm = img.decode ? img.decode().catch(function () {}) : Promise.resolve());
    }
    // Start fetching and decoding a row's images about a screen before it arrives.
    var ioWarm = LITE ? new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        ioWarm.unobserve(entry.target);
        Array.prototype.forEach.call(entry.target.querySelectorAll('img'), warm);
      });
    }, { rootMargin: '0px 0px 120% 0px', threshold: 0 }) : null;
    if (ioWarm) document.querySelectorAll('.showcase[data-reveal-together]').forEach(function (row) { ioWarm.observe(row); });
    revealEls.forEach(function (el) {
      if (quiet && onScreen(el)) el.classList.add('in');
      else (ioRow && el.matches('.showcase > .shot-card') ? ioRow : io).observe(el);
    });
    // The page can still be settling when this runs (images sizing, the browser bar), so until the
    // quiet window closes keep showing whatever has come on screen, without an entrance.
    if (quiet) [0, 120, 300, 600].forEach(function (ms) {
      setTimeout(function () {
        if (root.classList.contains('settled')) return;
        revealEls.forEach(function (el) { if (!el.classList.contains('in') && onScreen(el)) { el.classList.add('in'); io.unobserve(el); if (ioRow) ioRow.unobserve(el); } });
        document.querySelectorAll('.tx:not(.tx-in)').forEach(function (el) { if (onScreen(el)) el.classList.add('tx-in'); });
      }, ms);
    });
  } else {
    revealEls.forEach(function (el) { el.classList.add('in'); });
  }

  /* ---------- Parallax ---------- */
  // Positive speed lags behind the page (reads as further away); negative runs ahead (closer).
  var PARALLAX = [
    ['.cs-stage .window', 0.07],
    ['.phones .phone:nth-child(1)', 0.06],
    ['.phones .phone:nth-child(2)', -0.05],
    ['.phones .phone:nth-child(3)', 0.1],
    ['figure .window', 0.04],
    ['.project-art > img', 0.09],
    ['.shot-card .phone', 0.05],
    ['.shot-card .window', 0.03],
    ['.shot-card .float', 0.04],
    ['.about-photo img', 0.06],
    ['.tile .phone', 0.03]
  ];
  var layers = [];
  if (!reduced) {
    PARALLAX.forEach(function (pair) {
      document.querySelectorAll(pair[0]).forEach(function (el) {
        if (el.hasAttribute('data-speed')) return;
        el.setAttribute('data-speed', pair[1]);
        if (!LITE) layers.push({ el: el, speed: pair[1], y: 0 });
      });
    });
  }

  /* ---------- Header, progress and the scroll loop ---------- */
  var header = document.querySelector('.site-header');
  // Phones: the hero's identity row already names the page, so the header name waits until that
  // row has scrolled under the header, then fades in, like a large title collapsing into a nav bar.
  var heroId = document.querySelector('.hero-id');
  if (header && heroId && 'IntersectionObserver' in window) {
    var idIO = null;
    var watchId = function () {
      if (idIO) idIO.disconnect();
      idIO = new IntersectionObserver(function (en) {
        // The name returns once most of the row has slid under the header.
        header.classList.toggle('brand-quiet', en[0].intersectionRatio > 0.5);
      }, { rootMargin: '-' + Math.round(header.offsetHeight) + 'px 0px 0px 0px', threshold: [0, 0.5, 1] });
      idIO.observe(heroId);
    };
    watchId();
    window.addEventListener('resize', watchId, { passive: true });
  }
  var article = document.querySelector('article');
  var bar = null;
  if (article) {
    bar = document.createElement('div');
    bar.className = 'progress';
    bar.setAttribute('aria-hidden', 'true');
    document.body.appendChild(bar);
  }

  var lastY = window.scrollY, ticking = false;
  var COARSE = window.matchMedia('(hover: none) and (pointer: coarse)').matches;
  function frame() {
    ticking = false;
    var y = window.scrollY, vh = window.innerHeight;
    if (header) {
      header.classList.toggle('is-stuck', y > 2);
      // Hide on the way down, return on the way up.
      if (y > 400 && y > lastY + 4) header.classList.add('is-hidden');
      else if (y < lastY - 4 || y <= 400) header.classList.remove('is-hidden');
    }
    lastY = y;
    if (bar) {
      var max = document.documentElement.scrollHeight - vh;
      bar.style.transform = 'scaleX(' + (max > 0 ? Math.min(1, y / max) : 0) + ')';
    }
    var k = COARSE ? 0 : (window.innerWidth < 700 ? 0.5 : 1);
    for (var i = 0; k && i < layers.length; i++) {
      var l = layers[i];
      var r = l.el.getBoundingClientRect();
      if (r.width === 0) continue; // hidden by the platform toggle
      var center = r.top - l.y + r.height / 2;
      if (center < -vh || center > vh * 2) continue;
      l.y = (vh / 2 - center) * l.speed * k;
      l.el.style.setProperty('--py', l.y.toFixed(1) + 'px');
    }
  }
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  frame();

  /* ---------- Showcase cards: tilt toward the pointer like a floating glass card ---------- */
  if (!reduced && window.matchMedia('(hover: hover)').matches) {
    document.querySelectorAll('.shot-card').forEach(function (card) {
      card.addEventListener('pointermove', function (e) {
        var r = card.getBoundingClientRect();
        var x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
        // Wide cards tilt less, so their edges travel about as far as a narrow card's.
        var k = Math.min(1, 420 / r.width);
        card.style.setProperty('--ry', ((x - 0.5) * 9 * k).toFixed(2) + 'deg');
        card.style.setProperty('--rx', ((0.5 - y) * 9 * k).toFixed(2) + 'deg');
        card.style.setProperty('--gx', (x * 100).toFixed(1) + '%');
        card.style.setProperty('--gy', (y * 100).toFixed(1) + '%');
      });
      card.addEventListener('pointerleave', function () {
        card.style.setProperty('--rx', '0deg');
        card.style.setProperty('--ry', '0deg');
      });
    });
  }

  /* ---------- Two-screen cards: hover (or a slow cycle on touch) shows the second screen ---------- */
  var flipCards = document.querySelectorAll('[data-screens]');
  if (flipCards.length && !reduced) {
    if (window.matchMedia('(hover: hover)').matches) {
      flipCards.forEach(function (c) {
        c.addEventListener('pointerenter', function () { c.classList.add('flip'); });
        c.addEventListener('pointerleave', function () { c.classList.remove('flip'); });
      });
    } else if ('IntersectionObserver' in window) {
      var onScreen = new Set();
      var fio = new IntersectionObserver(function (en) {
        en.forEach(function (e) { if (e.isIntersecting) onScreen.add(e.target); else onScreen.delete(e.target); });
      }, { threshold: 0.6 });
      flipCards.forEach(function (c) { fio.observe(c); });
      setInterval(function () { onScreen.forEach(function (c) { c.classList.toggle('flip'); }); }, 3800);
    }
  }

  /* ---------- Video cards: clips play while on screen, with a camera that follows the action ----------
     data-cam is "time,x%,y%,scale;..." keyframes on the clip's own timeline. The camera eases
     toward the keyframe target with a damped spring, so moves feel shot rather than scripted, and a
     soft vignette closes in around the focus while the camera is pushed in. */
  var videoCards = document.querySelectorAll('[data-video]');
  if (videoCards.length && !reduced && 'IntersectionObserver' in window) {
    var ease = function (k) { return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; };
    var camAt = function (keys, t) {
      if (t <= keys[0][0]) return keys[0].slice(1);
      for (var i = 1; i < keys.length; i++) {
        if (t <= keys[i][0]) {
          var a = keys[i - 1], b = keys[i], k = ease((t - a[0]) / Math.max(0.001, b[0] - a[0]));
          return [a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k, a[3] + (b[3] - a[3]) * k];
        }
      }
      return keys[keys.length - 1].slice(1);
    };
    var live = [];
    videoCards.forEach(function (card) {
      var screens = card.querySelector('.screens');
      var v = document.createElement('video');
      v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'none';
      v.setAttribute('aria-hidden', 'true');
      v.preload = 'none';
      screens.appendChild(v);
      // Load the clip only as its card nears the viewport, so the page itself loads first.
      new IntersectionObserver(function (en, io) {
        if (!en[0].isIntersecting) return;
        io.disconnect();
        v.preload = 'auto';
        v.src = card.getAttribute('data-video');
      }, { rootMargin: '400px 0px' }).observe(card);
      // The idle still is the clip's own first frame, so starting to play never jumps.
      var still = screens.querySelector('img');
      v.addEventListener('loadeddata', function () {
        if (!still || v.currentTime > 0.05) return;
        try {
          var c = document.createElement('canvas');
          c.width = v.videoWidth; c.height = v.videoHeight;
          c.getContext('2d').drawImage(v, 0, 0);
          still.src = c.toDataURL('image/jpeg', 0.92);
          still.removeAttribute('srcset');
        } catch (e) {}
      }, { once: true });
      var focus = document.createElement('span');
      focus.className = 'cam-focus';
      focus.setAttribute('aria-hidden', 'true');
      screens.appendChild(focus);
      var keys = (card.getAttribute('data-cam') || '0,50,50,1').split(';').map(function (k) { return k.split(',').map(Number); });
      var taps = (card.getAttribute('data-taps') || '').split(';').filter(Boolean).map(function (k) { return k.split(',').map(Number); });
      var beats = (card.getAttribute('data-beats') || '').split('|').filter(Boolean).map(function (k) { var p = k.split(','); return [Number(p[0]), Number(p[1]), p.slice(2).join(',')]; });
      var tapLayer = document.createElement('span');
      tapLayer.className = 'cam-taps';
      tapLayer.setAttribute('aria-hidden', 'true');
      screens.appendChild(tapLayer);
      var cap = null;
      if (beats.length) {
        cap = document.createElement('p');
        cap.className = 'cam-cap';
        cap.setAttribute('aria-hidden', 'true');
        card.appendChild(cap);
      }
      // Focus brackets: four corners that lock onto whatever the camera pushes in on.
      // A pointer that glides in, clicks where the clip clicks, and leaves: the camera's subject.
      var cur = null;
      if (taps.length && card.querySelector('.window')) {
        cur = document.createElement('span');
        cur.className = 'cam-cursor';
        cur.innerHTML = '<svg viewBox="0 0 22 26" aria-hidden="true"><path d="M3 2.5v18.2l4.6-4.4 2.9 6.9 3.3-1.4-2.9-6.8h6.4z" fill="#fff" stroke="#0b0d0b" stroke-width="1.4" stroke-linejoin="round"/></svg>';
        tapLayer.appendChild(cur);
      }
      // At rest a small play mark sits in the corner; it hides while the spot plays.
      var chip = document.createElement('span');
      chip.className = 'play-chip';
      chip.setAttribute('aria-hidden', 'true');
      chip.innerHTML = '<svg viewBox="0 0 10 12"><path d="M1 1.2v9.6c0 .5.5.8.9.5l7.6-4.8c.4-.2.4-.8 0-1L1.9.7C1.5.4 1 .7 1 1.2z"/></svg>';
      card.appendChild(chip);
      var notes = Array.prototype.map.call(card.querySelectorAll('.cam-notes .note'), function (n) { return { el: n, t: +n.getAttribute('data-t'), d: +n.getAttribute('data-d'), rest: +(n.getAttribute('data-rest') || 0) }; });
      var st = { notes: notes, cur: cur, headText: '', card: card, v: v, keys: keys, taps: taps, beats: beats, tapLayer: tapLayer, cap: cap, beat: -1, last: 0, x: 50, y: 50, s: 1, on: false };
      v.addEventListener('playing', function () { card.classList.add('playing'); });
      live.push(st);
    });
    // One spot plays at a time: the hovered card on a pointer device, the card most in view on touch.
    var current = null;
    var stop = function (st) {
      st.on = false; st.v.pause();
      // Crossfade back to the first frame, then rewind out of sight.
      clearTimeout(st.rewind);
      st.rewind = setTimeout(function () { if (!st.on) { try { st.v.currentTime = 0; } catch (e) {} } }, 700);
      // The headline leaves with the hover; the card at rest is the product alone.
      if (st.cap) {
        clearTimeout(st.headTimer); st.headText = ''; st.beat = -1;
        var old = st.cap.querySelector('span');
        if (old) {
          Array.prototype.forEach.call(old.querySelectorAll('i'), function (n, k) { n.style.transitionDelay = (k * 0.025) + 's'; });
          old.classList.remove('in'); old.classList.add('leave');
          st.headTimer = setTimeout(function () { st.cap.innerHTML = ''; }, 420);
        }
      }
      st.card.classList.remove('playing', 'active');
    };
    var start = function (st) {
      if (current && current !== st) stop(current);
      current = st; st.on = true; st.card.classList.add('active');
      clearTimeout(st.rewind); clearTimeout(st.startTimer);
      if (st.v.currentTime > 0.05) { try { st.v.currentTime = 0; } catch (e) {} }
      st.beat = -1; st.last = 0; st.cur && (st.cur.style.opacity = 0);
      // Let the device settle into frame before the action starts.
      st.startTimer = setTimeout(function () { if (st.on) { var p = st.v.play(); if (p && p.catch) p.catch(function () {}); } }, 900);
    };
    var canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    live.forEach(function (st) {
      if (canHover) {
        st.card.addEventListener('pointerenter', function () { start(st); });
        st.card.addEventListener('pointerleave', function () { if (current === st) { stop(st); current = null; } });
      }
    });
    var ratios = new Map();
    var cio = new IntersectionObserver(function (en) {
      en.forEach(function (e) {
        var st = live.filter(function (l) { return l.card === e.target; })[0];
        st.vis = e.isIntersecting; ratios.set(st, e.intersectionRatio);
        if (canHover && !st.vis && current === st) { stop(st); current = null; }
      });
      if (!canHover) settleSoon();
    }, { threshold: [0, 0.25, 0.5, 0.75, 1] });
    live.forEach(function (st) { cio.observe(st.card); });
    // Touch: the card nearest the middle of the screen plays, decided only once scrolling rests.
    // The playing card keeps the spot while it is still mostly on screen, so small scrolls and
    // two half-visible cards never make playback flick back and forth.
    var settleTimer = 0;
    function settleSoon() { clearTimeout(settleTimer); settleTimer = setTimeout(settle, 220); }
    function settle() {
      var vh = window.innerHeight, mid = vh / 2;
      var shown = function (st) {
        var r = st.card.getBoundingClientRect();
        return Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0)) / Math.min(r.height, vh);
      };
      var dist = function (st) { var r = st.card.getBoundingClientRect(); return Math.abs(r.top + r.height / 2 - mid); };
      if (current && shown(current) > 0.6) return;
      var best = null, bd = Infinity;
      live.forEach(function (st) { if (st.vis && shown(st) > 0.6) { var d = dist(st); if (d < bd) { bd = d; best = st; } } });
      if (best && best !== current) start(best);
      else if (!best && current && shown(current) < 0.3) { stop(current); current = null; }
    }
    if (!canHover) window.addEventListener('scroll', settleSoon, { passive: true });
    // Headlines hand over: the old line lifts out word by word, then the new one rises in.
    var setHead = function (st, head) {
      if (st.headText === head) return;
      st.headText = head;
      clearTimeout(st.headTimer);
      var old = st.cap.querySelector('span');
      var build = function () {
        st.cap.innerHTML = '';
        var hh = document.createElement('span');
        head.split(' ').forEach(function (w, wi) {
          var m = document.createElement('b'), inner = document.createElement('i');
          inner.textContent = w; inner.style.transitionDelay = (0.18 + wi * 0.06) + 's';
          m.appendChild(inner); hh.appendChild(m); hh.appendChild(document.createTextNode(' '));
        });
        st.cap.appendChild(hh);
        void hh.offsetWidth; hh.classList.add('in');
        st.cap.classList.add('show');
      };
      if (old) {
        Array.prototype.forEach.call(old.querySelectorAll('i'), function (n, k) { n.style.transitionDelay = (k * 0.03) + 's'; });
        old.classList.remove('in'); old.classList.add('leave');
        st.headTimer = setTimeout(build, 380);
      } else build();
    };
    var easeIO = function (k) { k = Math.max(0, Math.min(1, k)); return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; };
    // Pointer for one moment: rests off to the lower right, glides to the target, presses, lingers, fades.
    var cursorAt = function (taps, t) {
      for (var i = 0; i < taps.length; i++) {
        var tp = taps[i], d = t - tp[0];
        if (d < -1.25 || d > 1.1) continue;
        var g = easeIO((d + 1.15) / 0.95);
        var x = tp[1] + 16 * (1 - g), y = tp[2] + 20 * (1 - g);
        var a = d < -1.0 ? (d + 1.25) / 0.25 : d > 0.8 ? 1 - (d - 0.8) / 0.3 : 1;
        var press = Math.abs(d) < 0.14 ? 1 - Math.abs(d) / 0.14 : 0;
        return [x, y, Math.max(0, Math.min(1, a)), press];
      }
      return null;
    };
    var camFrame = function () {
      requestAnimationFrame(camFrame);
      for (var i = 0; i < live.length; i++) {
        var st = live[i];
        if (!st.vis) continue;
        // An idle card that has settled needs no work until it plays again.
        if (!st.on && st.rest) continue;
        var now = st.on ? (st.v.currentTime || 0) : 0;
        // Idle cards settle back to the full frame.
        var target = st.on ? camAt(st.keys, now) : [50, 50, 1];
        // A slow breathing drift so the shot never sits dead still.
        var wall = performance.now() / 1000;
        if (st.on && !LITE) target = [target[0] + Math.sin(wall * 0.31) * 0.8, target[1] + Math.cos(wall * 0.27) * 0.6, target[2] * (1.012 + Math.sin(wall * 0.23) * 0.006)];
        // Taps: a ring where the pointer clicks, on the clip's own timeline.
        for (var j = 0; st.on && j < st.taps.length; j++) {
          var tp = st.taps[j];
          if (st.last < tp[0] && now >= tp[0] && now - st.last < 1) {
            var ring = document.createElement('i');
            ring.style.left = tp[1] + '%'; ring.style.top = tp[2] + '%';
            st.tapLayer.appendChild(ring);
            setTimeout(function (r) { return function () { r.remove(); }; }(ring), 1200);
          }
        }
        if (st.cur) {
          var cp = st.on ? cursorAt(st.taps, now) : null;
          if (cp) {
            st.cur.style.left = cp[0].toFixed(2) + '%'; st.cur.style.top = cp[1].toFixed(2) + '%';
            st.cur.style.opacity = cp[2].toFixed(3); st.cur.style.setProperty('--press', cp[3].toFixed(3));
          } else st.cur.style.opacity = 0;
        }
        // Notifications: banners drop in on the clip's timeline and stack, newest on top, like iOS.
        if (st.notes.length) {
          var shown = st.notes.filter(function (n) { return st.on ? now >= n.t && now < n.t + n.d : n.rest > 0; });
          shown.sort(function (a, b) { return st.on ? b.t - a.t : a.rest - b.rest; });
          st.notes.forEach(function (n) {
            var k = shown.indexOf(n);
            n.el.classList.toggle('on', k > -1);
            if (k > -1) n.el.style.setProperty('--k', Math.min(k, 2));
            n.el.classList.toggle('back', k > 0);
          });
        }
        // Captions: one short line per beat, set in and out with the clip.
        if (st.cap && st.on) {
          var b = -1;
          for (var q = 0; q < st.beats.length; q++) if (now >= st.beats[q][0] - 0.2) b = q;
          if (b < 0) b = 0;
          if (b !== st.beat) {
            st.beat = b;
            if (b >= 0) {
              // The headline, store-page style, set word by word.
              var txt = st.beats[b][2], ci = txt.indexOf(':');
              var head = ci > -1 ? txt.slice(ci + 1) : txt;
              setHead(st, head);
            }
          }
        }
        st.last = now;
        // Damped follow: smooths the seam when the clip loops and any jitter between keyframes.
        var dx = (target[0] - st.x) * 0.07, dy = (target[1] - st.y) * 0.07, ds = (target[2] - st.s) * 0.07;
        st.x += dx; st.y += dy; st.s += ds;
        st.rest = !st.on && Math.abs(dx) + Math.abs(dy) + Math.abs(ds) < 0.002;
        var cs = st.card.style;
        // Motion blur on a fast camera move, like a whip in a cut.
        var speed = Math.abs(dx) * 0.9 + Math.abs(dy) * 0.9 + Math.abs(ds) * 60;
        cs.setProperty('--mblur', LITE ? '0px' : Math.min(0.8, Math.max(0, speed - 0.3) * 0.7).toFixed(2) + 'px');
        cs.setProperty('--cx', st.x.toFixed(2) + '%');
        cs.setProperty('--cy', st.y.toFixed(2) + '%');
        cs.setProperty('--cs', st.s.toFixed(4));
        var push = Math.min(1, Math.max(0, (st.s - 1.03) / 0.3));
        cs.setProperty('--push', push.toFixed(3));
        // The device turns a few degrees toward what the camera is looking at.
        cs.setProperty('--dry', (((st.x - 50) / 50) * 5 * (0.35 + push)).toFixed(2) + 'deg');
        cs.setProperty('--drx', (((50 - st.y) / 50) * 3.5 * (0.35 + push)).toFixed(2) + 'deg');
      }
    };
    requestAnimationFrame(camFrame);
  }

  /* ---------- Demo clips: play only while on screen ---------- */
  // Markup: <video data-clip muted loop playsinline preload="none" poster="..."> with <source>s.
  var clips = document.querySelectorAll('video[data-clip]');
  if (clips.length) {
    if (reduced) {
      // No autoplay for people who asked for less motion: the poster shows, with controls.
      clips.forEach(function (v) { v.controls = true; });
    } else if ('IntersectionObserver' in window) {
      var vio = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          var v = entry.target;
          if (entry.isIntersecting) { var p = v.play(); if (p && p.catch) p.catch(function () {}); }
          else v.pause();
        });
      }, { threshold: 0.35 });
      clips.forEach(function (v) { v.muted = true; vio.observe(v); });
    }
  }

  /* ---------- Mobile / desktop platform toggle ---------- */
  var toggle = document.querySelector('.platform-toggle');
  if (!toggle) return;

  var KEY = 'tb-platform';
  var buttons = toggle.querySelectorAll('button[data-set-platform]');
  var status = document.getElementById('platform-status');

  function stored() {
    try { return localStorage.getItem(KEY); } catch (e) { return null; }
  }

  function apply(platform, animate) {
    if (platform !== 'mobile' && platform !== 'desktop') platform = 'mobile';
    root.setAttribute('data-platform', platform);
    buttons.forEach(function (b) {
      var on = b.getAttribute('data-set-platform') === platform;
      b.setAttribute('aria-checked', on ? 'true' : 'false');
      b.tabIndex = on ? 0 : -1;
    });
    if (status) status.textContent = 'Showing ' + platform + ' work';
    if (animate) {
      document.querySelectorAll('.only-' + platform).forEach(function (el) {
        el.classList.remove('swap');
        void el.offsetWidth;
        el.classList.add('swap');
        // Newly shown blocks may hold reveals that never fired while hidden.
        el.querySelectorAll('.reveal').forEach(function (r) { r.classList.add('in'); });
        if (el.classList.contains('reveal')) el.classList.add('in');
      });
    }
    try { localStorage.setItem(KEY, platform); } catch (e) {}
    onScroll();
  }

  // Default follows the device the reader is on, unless they chose before.
  apply(stored() || (window.matchMedia('(min-width: 900px)').matches ? 'desktop' : 'mobile'), false);
  toggle.hidden = false;

  buttons.forEach(function (b) {
    b.addEventListener('click', function () {
      // Keep the reader's place: the two versions of a section differ in height.
      var anchor = null;
      var sections = document.querySelectorAll('main section, main header');
      for (var i = 0; i < sections.length; i++) {
        var r = sections[i].getBoundingClientRect();
        if (r.bottom > 80) { anchor = { el: sections[i], top: r.top }; break; }
      }
      apply(b.getAttribute('data-set-platform'), true);
      if (anchor) window.scrollBy(0, anchor.el.getBoundingClientRect().top - anchor.top);
    });
  });

  toggle.addEventListener('keydown', function (e) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    var next = root.getAttribute('data-platform') === 'mobile' ? 'desktop' : 'mobile';
    apply(next, true);
    toggle.querySelector('[data-set-platform="' + next + '"]').focus();
  });

  // Step aside while the footer is on screen so the toggle never covers its links.
  var footer = document.querySelector('.site-footer');
  if (footer && 'IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      toggle.classList.toggle('is-away', entries[0].isIntersecting);
    }).observe(footer);
  }
})();

/* ---------- Product film: drawn by tim-card.js (the film composited over the card's dither) ---------- */

/* ---------- Artwork viewer: open a painting full screen, step through with arrows or swipe ---------- */
(function () {
  var view = document.querySelector('.art-view');
  var links = Array.prototype.slice.call(document.querySelectorAll('[data-art]'));
  if (!view || !links.length || typeof view.showModal !== 'function') return;
  var img = view.querySelector('img'), at = 0;
  function show(i) {
    at = (i + links.length) % links.length;
    var a = links[at];
    img.src = a.getAttribute('href');
    img.alt = a.querySelector('img').alt;
  }
  links.forEach(function (a, i) {
    // Focus the viewer itself on open, so the close button doesn't show a focus ring after a tap.
    a.addEventListener('click', function (e) { e.preventDefault(); show(i); view.showModal(); view.focus(); });
  });
  view.querySelector('.art-x').addEventListener('click', function () { view.close(); });
  view.querySelector('.art-prev').addEventListener('click', function () { show(at - 1); });
  view.querySelector('.art-next').addEventListener('click', function () { show(at + 1); });
  view.addEventListener('click', function (e) { if (e.target === view || e.target.tagName === 'FIGURE') view.close(); });
  view.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowRight') show(at + 1);
    if (e.key === 'ArrowLeft') show(at - 1);
  });
  view.addEventListener('close', function () { links[at].focus({ preventScroll: true }); });
  var x0 = null;
  view.addEventListener('touchstart', function (e) { x0 = e.touches[0].clientX; }, { passive: true });
  view.addEventListener('touchend', function (e) {
    if (x0 === null) return;
    var dx = e.changedTouches[0].clientX - x0; x0 = null;
    if (Math.abs(dx) > 50) show(at + (dx < 0 ? 1 : -1));
  });
})();

/* ---------- About strip: keep the "01 / 06" counter in step with the swipe ---------- */
(function () {
  var strip = document.querySelector('.ab-strip');
  var count = document.querySelector('.ab-strip-count');
  if (!strip || !count) return;
  var slides = strip.children, total = slides.length, raf = 0;
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function update() {
    raf = 0;
    var left = strip.getBoundingClientRect().left + parseFloat(getComputedStyle(strip).paddingLeft || 0), best = 0, bestD = Infinity;
    for (var i = 0; i < total; i++) {
      var d = Math.abs(slides[i].getBoundingClientRect().left - left);
      if (d < bestD) { bestD = d; best = i; }
    }
    if (strip.scrollLeft + strip.clientWidth >= strip.scrollWidth - 4) best = total - 1;
    count.textContent = pad(best + 1) + ' / ' + pad(total);
  }
  strip.addEventListener('scroll', function () { if (!raf) raf = requestAnimationFrame(update); }, { passive: true });
})();

/* ---------- Screenshot viewer: tap a desktop screenshot on a phone to see it full screen ---------- */
(function () {
  var imgs = document.querySelectorAll('.pair:not(.hero-pair):not(.tswipe) > .dv.win > img');
  if (!imgs.length || typeof HTMLDialogElement === 'undefined') return;
  var mq = window.matchMedia('(max-width: 960px)');
  var view = document.createElement('dialog');
  view.className = 'art-view shot-view';
  view.setAttribute('aria-label', 'Screenshot viewer');
  view.tabIndex = -1;
  view.innerHTML = '<figure><img alt=""></figure><button class="art-x" type="button" aria-label="Close">×</button>';
  document.body.appendChild(view);
  var big = view.querySelector('img'), from = null;
  view.querySelector('.art-x').addEventListener('click', function () { view.close(); });
  view.addEventListener('click', function (e) { if (e.target === view || e.target.tagName === 'FIGURE') view.close(); });
  view.addEventListener('close', function () { if (from) from.focus({ preventScroll: true }); });
  Array.prototype.forEach.call(imgs, function (img) {
    var win = img.parentElement;
    win.setAttribute('role', 'button');
    win.setAttribute('aria-label', 'Enlarge desktop screenshot');
    function open(e) {
      if (!mq.matches) return;
      if (e) e.preventDefault();
      from = win;
      big.src = img.currentSrc || img.src;
      big.alt = img.alt;
      view.showModal(); view.focus();
    }
    win.addEventListener('click', open);
    win.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') open(e); });
    mq.addEventListener('change', function () { win.tabIndex = mq.matches ? 0 : -1; });
    win.tabIndex = mq.matches ? 0 : -1;
  });
})();
