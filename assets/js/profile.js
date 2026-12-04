/* A person's profile on iPhone, as TIM draws it, in the light theme. On hover (or when most in
   view on touch) the page settles in row by row, the Connected and verified pills pop, then the
   page scrolls down the company card to the notes and back. At rest it holds the top. */
(function () {
  var card = document.querySelector('[data-profile]');
  if (!card) return;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var parts = card.querySelectorAll('.pf-id > *, .pf-sec, .pf-row, .pf-note');
  var timers = [];
  function clear() { timers.forEach(clearTimeout); timers = []; }
  function at(ms, fn) { timers.push(setTimeout(fn, ms)); }

  function play() {
    clear();
    card.classList.remove('scrolled');
    card.classList.add('run', 'enter');
    void card.offsetWidth;
    // Stagger each part in, top to bottom.
    Array.prototype.forEach.call(parts, function (el, i) { el.style.transitionDelay = (0.25 + i * 0.07) + 's'; });
    at(60, function () { card.classList.remove('enter'); });
    at(2900, function () {
      Array.prototype.forEach.call(parts, function (el) { el.style.transitionDelay = ''; });
      card.classList.add('scrolled');
    });
    at(6400, function () { card.classList.remove('scrolled'); });
    at(9000, play);
  }
  function rest() {
    clear();
    Array.prototype.forEach.call(parts, function (el) { el.style.transitionDelay = ''; });
    card.classList.remove('run', 'enter', 'scrolled');
  }

  var chip = document.createElement('span');
  chip.className = 'play-chip';
  chip.setAttribute('aria-hidden', 'true');
  chip.innerHTML = '<svg viewBox="0 0 10 12"><path d="M1 1.2v9.6c0 .5.5.8.9.5l7.6-4.8c.4-.2.4-.8 0-1L1.9.7C1.5.4 1 .7 1 1.2z"/></svg>';
  card.appendChild(chip);

  // The phone is drawn at 268px and scaled to the card, so it reads the same at any width.
  var stage = card.querySelector('.pf-stage');
  function fit() { stage.style.setProperty('--fit', Math.min(1.15, card.clientWidth * 0.74 / 268).toFixed(3)); }
  fit();
  window.addEventListener('resize', fit);
  if ('ResizeObserver' in window) new ResizeObserver(fit).observe(card);

  if (reduce) return;
  function on() { card.classList.add('active'); play(); }
  function off() { card.classList.remove('active'); rest(); }
  if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    card.addEventListener('pointerenter', on);
    card.addEventListener('pointerleave', off);
  } else {
    new IntersectionObserver(function (en) {
      if (en[0].intersectionRatio > 0.6) { if (!card.classList.contains('active')) on(); }
      else if (card.classList.contains('active')) off();
    }, { threshold: [0, 0.6, 1] }).observe(card);
  }
})();
