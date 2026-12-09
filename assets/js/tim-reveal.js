/* The TIM wordmark builds itself the way it does on the app's welcome screen: each 36-unit cell
   condenses out of an ordered dither in one left-to-right sweep (TIM's REVEAL timing), then holds.
   Replays when the card is hovered after it has finished. */
(function () {
  var canvases = document.querySelectorAll('[data-tim-reveal]');
  if (!canvases.length) return;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var W = 396, H = 180, B = 36, SUB = 6;
  var START = 160, COLS = 120, ROWS = 30, DUR = 460;
  var INK = [150, 237, 115];
  // col, row, chamfer: 1 = keep ly <= lx (the t's foot), 2 = keep ly >= lx (the m's corner)
  var CELLS = [[0, 0], [0, 2], [0, 3], [0, 4, 1], [1, 1], [2, 1], [1, 4], [2, 4], [4, 1], [4, 2], [4, 3], [4, 4],
    [6, 1], [6, 2], [6, 3], [6, 4], [7, 1], [8, 2], [8, 3], [8, 4], [9, 1], [10, 1, 2], [10, 2], [10, 3], [10, 4]];
  var b2 = function (x, y) { x %= 2; y %= 2; return x * 2 + y * 3 - 4 * x * y; };
  var bayer8 = function (x, y) { return b2(x, y) * 16 + b2(x >> 1, y >> 1) * 4 + b2(x >> 2, y >> 2); };
  var inside = function (ch, lx, ly) { return !ch || (ch === 1 ? ly <= lx : ly >= lx); };
  var TOTAL = START + 10 * COLS + 4 * ROWS + DUR;

  function setup(cv) {
    var card = cv.closest('.welcome') || cv.parentElement;
    var ink = (cv.getAttribute('data-ink') || INK.join(',')).split(',').map(Number);
    // The app mark is the wordmark's t: its first three columns.
    var mark = cv.getAttribute('data-shape') === 'mark';
    var w = mark ? 3 * B : W, cells = mark ? CELLS.filter(function (c) { return c[0] <= 2; }) : CELLS;
    var total = mark ? START + 2 * COLS + 4 * ROWS + DUR : TOTAL;
    var ctx = cv.getContext('2d');
    var u = 1, t0 = null, raf = 0, done = false;
    function size() {
      var r = cv.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1);
      cv.width = Math.round(r.width * d); cv.height = Math.round(r.width * (H / w) * d);
      u = cv.width / w;
    }
    function draw(ms) {
      ctx.clearRect(0, 0, cv.width, cv.height);
      for (var i = 0; i < cells.length; i++) {
        var c = cells[i], col = c[0], row = c[1], ch = c[2];
        var p = Math.max(0, Math.min(1, (ms - (START + col * COLS + row * ROWS)) / DUR));
        if (p <= 0) continue;
        var x0 = col * B, y0 = row * B;
        if (p >= 1) {
          ctx.fillStyle = 'rgb(' + ink + ')';
          ctx.beginPath();
          var e = 0.6 / u; // overlap neighbours by a hair so no seams show between solid cells
          if (ch === 1) { ctx.moveTo(x0 * u, y0 * u); ctx.lineTo((x0 + B) * u, y0 * u); ctx.lineTo((x0 + B) * u, (y0 + B) * u); }
          else if (ch === 2) { ctx.moveTo(x0 * u, y0 * u); ctx.lineTo(x0 * u, (y0 + B) * u); ctx.lineTo((x0 + B) * u, (y0 + B) * u); }
          else ctx.rect((x0 - e) * u, (y0 - e) * u, (B + 2 * e) * u, (B + 2 * e) * u);
          ctx.fill();
          continue;
        }
        var ease = 1 - Math.pow(1 - p, 3), dens = ease * 1.12;
        var half = 0.5 * (0.55 + 0.45 * p) * B / SUB;
        // A hot white-green as the grain first lands, settling to the brand ink.
        var k = Math.min(1, p * 1.6);
        ctx.fillStyle = 'rgb(' + Math.round(235 + (ink[0] - 235) * k) + ',' + Math.round(255 + (ink[1] - 255) * k) + ',' + Math.round(220 + (ink[2] - 220) * k) + ')';
        ctx.beginPath();
        for (var j = 0; j < SUB; j++) for (var q = 0; q < SUB; q++) {
          var gx = col * SUB + q, gy = row * SUB + j;
          if (dens <= (bayer8(gx, gy) + 0.5) / 64) continue;
          var cx = (q + 0.5) * B / SUB, cy = (j + 0.5) * B / SUB;
          if (!inside(ch, cx, cy)) continue;
          ctx.rect((x0 + cx - half) * u, (y0 + cy - half) * u, half * 2 * u, half * 2 * u);
        }
        ctx.fill();
      }
    }
    function loop(now) {
      if (t0 === null) t0 = now;
      var ms = now - t0;
      draw(ms);
      if (ms < total) raf = requestAnimationFrame(loop);
      else { done = true; card.classList.add('built'); }
    }
    function play() {
      cancelAnimationFrame(raf); done = false; t0 = null;
      card.classList.add('building');
      raf = requestAnimationFrame(loop);
    }
    size();
    card.classList.add('has-reveal');
    window.addEventListener('resize', ((function(){var w=innerWidth;return function(f){return function(){if(innerWidth===w)return;w=innerWidth;f.apply(this,arguments)}}})())(function () { size(); if (done) draw(total); }));
    if (reduce) { draw(total); card.classList.add('building', 'built'); return; }
    draw(0);
    new IntersectionObserver(function (en, io) {
      if (en[0].isIntersecting) { io.disconnect(); play(); }
    }, { threshold: 0.5 }).observe(card);
    card.addEventListener('pointerenter', function () { if (done) play(); });
  }
  Array.prototype.forEach.call(canvases, setup);
})();
