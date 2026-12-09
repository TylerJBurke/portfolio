// TIM case study devices: they rise into place once, and lean toward the pointer like a card under your hand.
(function () {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  // Reveal: each set rises in as it enters the viewport, the iPhone a beat after the window.
  var sets = document.querySelectorAll('.pair, .devices');
  document.documentElement.classList.add('dv-js');
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (!e.isIntersecting) return;
      e.target.classList.add('dv-in');
      io.unobserve(e.target);
    });
  }, { rootMargin: '0px 0px -12% 0px', threshold: 0.12 });
  sets.forEach(function (s) { io.observe(s); });

  if (!fine) return;

  // Tilt: a pair moves together, the phone leaning further for depth; a lone device tilts on its own.
  function bind(area, items) {
    var raf = 0, px = 0, py = 0;
    function apply() {
      raf = 0;
      items.forEach(function (it) {
        var k = it.k;
        it.el.style.setProperty('--rx', (-py * 5 * k).toFixed(2) + 'deg');
        it.el.style.setProperty('--ry', (px * 7 * k).toFixed(2) + 'deg');
        it.el.style.setProperty('--lift', (-6 * k).toFixed(1) + 'px');
        var r = it.el.getBoundingClientRect();
        it.el.style.setProperty('--gx', ((area.cx - r.left) / r.width * 100).toFixed(1) + '%');
        it.el.style.setProperty('--gy', ((area.cy - r.top) / r.height * 100).toFixed(1) + '%');
      });
    }
    area.el.addEventListener('pointermove', function (e) {
      var r = area.el.getBoundingClientRect();
      px = (e.clientX - r.left) / r.width - 0.5;
      py = (e.clientY - r.top) / r.height - 0.5;
      area.cx = e.clientX; area.cy = e.clientY;
      items.forEach(function (it) { it.el.classList.add('dv-touch'); });
      if (!raf) raf = requestAnimationFrame(apply);
    });
    area.el.addEventListener('pointerleave', function () {
      items.forEach(function (it) {
        it.el.classList.remove('dv-touch');
        ['--rx', '--ry', '--lift'].forEach(function (v) { it.el.style.removeProperty(v); });
      });
    });
  }
  document.querySelectorAll('.pair').forEach(function (f) {
    var items = [];
    var w = f.querySelector('.dv.win'), p = f.querySelector('.dv.ph');
    if (w) items.push({ el: w, k: 0.7 });
    if (p) items.push({ el: p, k: 1.4 });
    bind({ el: f }, items);
  });
  document.querySelectorAll('.devices .dv').forEach(function (d) { bind({ el: d }, [{ el: d, k: 1 }]); });
})();
