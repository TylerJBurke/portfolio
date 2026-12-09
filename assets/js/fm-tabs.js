// Case study chapters: tab groups ([data-tabs] > [data-tab]) and the sticky chapter bar.
(function () {
  [].forEach.call(document.querySelectorAll('[data-tabs]'), function (box, n) {
    var panels = [].slice.call(box.children).filter(function (c) { return c.hasAttribute('data-tab'); });
    var bar = document.createElement('div');
    bar.className = 'fm-tabbar'; bar.setAttribute('role', 'tablist');
    var pill = document.createElement('i'); pill.className = 'fm-tabpill'; pill.setAttribute('aria-hidden', 'true');
    bar.appendChild(pill);
    var btns = panels.map(function (p, i) {
      var b = document.createElement('button');
      b.type = 'button'; b.setAttribute('role', 'tab'); b.id = 'fmt' + n + '-' + i;
      b.textContent = p.getAttribute('data-tab');
      p.setAttribute('role', 'tabpanel'); p.setAttribute('aria-labelledby', b.id);
      b.addEventListener('click', function () { show(i, true); });
      b.addEventListener('keydown', function (e) {
        var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (d) { e.preventDefault(); var k = (i + d + panels.length) % panels.length; show(k, true); btns[k].focus(); }
      });
      bar.appendChild(b); return b;
    });
    box.insertBefore(bar, box.firstChild);
    function place(i) { var b = btns[i]; pill.style.width = b.offsetWidth + 'px'; pill.style.transform = 'translateX(' + b.offsetLeft + 'px)'; }
    var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    function show(i, user) {
      // Ease the box between panel heights instead of letting the page jump.
      var from = user && !reduced ? box.offsetHeight : 0;
      panels.forEach(function (p, k) {
        var on = k === i; p.hidden = !on; p.classList.toggle('fm-pn-on', on && !!user);
        btns[k].setAttribute('aria-selected', on ? 'true' : 'false'); btns[k].tabIndex = on ? 0 : -1;
      });
      if (user) [].forEach.call(panels[i].querySelectorAll('.reveal'), function (r) { r.classList.add('in'); });
      place(i);
      if (from) {
        box.style.height = '';
        var to = box.offsetHeight;
        if (Math.abs(to - from) > 2) {
          box.classList.add('fm-sizing'); box.style.height = from + 'px';
          box.offsetHeight; // commit the start height
          box.style.height = to + 'px';
          clearTimeout(box._t);
          box._t = setTimeout(function () { box.style.height = ''; box.classList.remove('fm-sizing'); }, 520);
        }
      }
    }
    show(0);
    window.addEventListener('resize', function () { place(btns.findIndex(function (b) { return b.getAttribute('aria-selected') === 'true'; })); });
    if (document.fonts) document.fonts.ready.then(function () { show(btns.findIndex(function (b) { return b.getAttribute('aria-selected') === 'true'; })); });
  });
  var chap = document.querySelector('.fm-chap');
  if (!chap) return;
  var header = document.querySelector('.site-header');
  var links = [].slice.call(chap.querySelectorAll('a'));
  var secs = links.map(function (a) { return document.querySelector(a.getAttribute('href')); });
  var prog = chap.querySelector('.fm-chap-p');
  function tick() {
    if (header) document.documentElement.style.setProperty('--hh', header.offsetHeight + 'px');
    var y = window.scrollY + window.innerHeight * 0.35, cur = -1;
    secs.forEach(function (s, i) { if (s && s.getBoundingClientRect().top + window.scrollY <= y) cur = i; });
    links.forEach(function (a, i) { a.classList.toggle('on', i === cur); if (i === cur) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
    var top = secs[0].getBoundingClientRect().top + window.scrollY, end = document.documentElement.scrollHeight - window.innerHeight;
    prog.style.transform = 'scaleX(' + Math.max(0, Math.min(1, (window.scrollY - top + 200) / (end - top + 200))) + ')';
    chap.classList.toggle('show', window.scrollY > top - 300);
  }
  var raf = 0;
  window.addEventListener('scroll', function () { if (!raf) raf = requestAnimationFrame(function () { raf = 0; tick(); }); }, { passive: true });
  window.addEventListener('resize', tick); tick();
})();
