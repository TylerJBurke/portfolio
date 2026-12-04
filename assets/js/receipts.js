/* Message details on iPhone, live: a long press on the message raises the details sheet, then each person moves from
   Delivered to Read as they open it, their read time landing beside them. Plays once on scroll-in
   and again on hover; at rest it holds the finished state. */
(function () {
  var card = document.querySelector('[data-receipts]');
  if (!card) return;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var list = card.querySelector('.rc-list');
  var secRead = list.querySelector('[data-sec="read"]');
  var secDel = list.querySelector('[data-sec="delivered"]');
  var rows = Array.prototype.slice.call(list.querySelectorAll('.rc-row'));
  var summary = card.querySelector('[data-rc-summary]');
  var status = card.querySelector('.rc-status');
  var SEC = 28, ROW = 46, GAP = 8;
  var timers = [];

  function layout(nRead) {
    var y = 0;
    secRead.style.transform = 'translateY(' + y + 'px)';
    secRead.querySelector('em').textContent = nRead;
    secRead.classList.toggle('empty', nRead === 0);
    if (nRead) y += SEC;
    rows.forEach(function (r, i) {
      if (i < nRead) {
        r.style.transform = 'translateY(' + y + 'px)';
        r.classList.add('read');
        r.querySelector('time').innerHTML = r.getAttribute('data-at');
        y += ROW;
      }
    });
    if (nRead) y += GAP;
    secDel.style.transform = 'translateY(' + y + 'px)';
    secDel.querySelector('em').textContent = rows.length - nRead;
    y += SEC;
    rows.forEach(function (r, i) {
      if (i >= nRead) {
        r.style.transform = 'translateY(' + y + 'px)';
        r.classList.remove('read');
        r.querySelector('time').innerHTML = r.getAttribute('data-dl') || '';
        y += ROW;
      }
    });
    list.style.height = y + 'px';
    summary.textContent = nRead ? 'Read by ' + nRead + ' of ' + rows.length : 'Delivered';
    status.classList.toggle('read', nRead > 0);
  }

  function clear() { timers.forEach(clearTimeout); timers = []; }
  function at(ms, fn) { timers.push(setTimeout(fn, ms)); }

  function play() {
    clear();
    // Bow out first: the pointer and panel fade, then the moment replays from the message.
    var wasOpen = card.classList.contains('open');
    card.classList.remove('open', 'click', 'aim');
    var lead = wasOpen ? 480 : 0;
    at(lead, function () {
      card.classList.add('run');
      rows.forEach(function (r) { r.classList.add('instant'); });
      layout(0);
      void list.offsetWidth;
      rows.forEach(function (r) { r.classList.remove('instant'); });
      card.classList.add('aim');
    });
    at(lead + 1050, function () { card.classList.add('click'); });
    at(lead + 1250, function () { card.classList.add('open'); card.classList.remove('aim'); });
    at(lead + 2100, function () { layout(1); });
    at(lead + 2850, function () { layout(2); });
    at(lead + 3600, function () { layout(3); });
    at(lead + 4300, function () { card.classList.remove('run', 'click'); });
  }

  function rest() { clear(); card.classList.remove('run', 'aim', 'click'); card.classList.add('open'); layout(3); }

  // Fit the whole stage inside the card at any width.
  var stage = card.querySelector('.rc-stage');
  function fit() {
    // The phone is drawn at 268px and scaled to the card, so it reads the same at any width.
    stage.style.setProperty('--fit', Math.min(1.15, card.clientWidth * 0.74 / 268).toFixed(3));
  }
  var chip = document.createElement('span');
  chip.className = 'play-chip';
  chip.setAttribute('aria-hidden', 'true');
  chip.innerHTML = '<svg viewBox="0 0 10 12"><path d="M1 1.2v9.6c0 .5.5.8.9.5l7.6-4.8c.4-.2.4-.8 0-1L1.9.7C1.5.4 1 .7 1 1.2z"/></svg>';
  card.appendChild(chip);
  rest();
  fit();
  window.addEventListener('resize', fit);
  if ('ResizeObserver' in window) new ResizeObserver(fit).observe(card);
  if (reduce) return;
  new IntersectionObserver(function (en, io) {
    if (en[0].isIntersecting) { io.disconnect(); play(); }
  }, { threshold: 0.6 }).observe(card);
  card.addEventListener('pointerenter', function () { card.classList.add('active'); play(); });
  card.addEventListener('pointerleave', function () { card.classList.remove('active'); });
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    new IntersectionObserver(function (en) { card.classList.toggle('active', en[0].intersectionRatio > 0.6); }, { threshold: [0, 0.6, 1] }).observe(card);
  }
})();
