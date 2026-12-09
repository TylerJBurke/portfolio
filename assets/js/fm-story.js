// How it started: one chapter at a time, with a tab row that auto-advances while in view.
(function () {
  var list = document.querySelector('.fm-hs');
  if (!list || !window.matchMedia) return;
  var items = [].slice.call(list.children);
  var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var DUR = 7000, cur = 0, timer = null, visible = false, manual = false;
  var tabs = document.createElement('div');
  tabs.className = 'fm-st-tabs'; tabs.setAttribute('role', 'tablist');
  items.forEach(function (li, i) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'fm-st-tab'; b.setAttribute('role', 'tab');
    b.innerHTML = '<span class="fm-st-n">0' + (i + 1) + '</span><span class="fm-st-d">' + li.querySelector('.fm-hs-d').textContent + '</span><span class="fm-st-t">' + li.querySelector('h3').textContent + '</span><i class="fm-st-bar"><i></i></i>';
    b.addEventListener('click', function () { manual = true; show(i); });
    tabs.appendChild(b);
  });
  list.parentNode.insertBefore(tabs, list);
  list.classList.add('fm-st-on');
  function show(i) {
    cur = i;
    items.forEach(function (li, k) { li.classList.toggle('on', k === i); });
    [].forEach.call(tabs.children, function (b, k) {
      b.classList.toggle('on', k === i); b.classList.toggle('done', k < i);
      b.setAttribute('aria-selected', k === i ? 'true' : 'false');
      var f = b.querySelector('.fm-st-bar i'); f.style.transition = 'none'; f.style.transform = k < i ? 'scaleX(1)' : 'scaleX(0)';
    });
    clearTimeout(timer);
    if (manual || reduced || !visible) return;
    var f = tabs.children[i].querySelector('.fm-st-bar i');
    requestAnimationFrame(function () { requestAnimationFrame(function () { f.style.transition = 'transform ' + DUR + 'ms linear'; f.style.transform = 'scaleX(1)'; }); });
    timer = setTimeout(function () { show((i + 1) % items.length); }, DUR);
  }
  new IntersectionObserver(function (es) {
    var v = es[0].isIntersecting;
    if (v === visible) return; visible = v;
    if (v) show(cur); else clearTimeout(timer);
  }, { threshold: 0.35 }).observe(list);
  show(0);
})();
