// Row anatomy: pick a part in the list to light it up on the row. Cycles until touched.
document.querySelectorAll('[data-anat]').forEach((root) => {
  const btns = [...root.querySelectorAll('button[data-part]')];
  let cur = 0, timer = null, touched = false;
  const show = (i) => {
    cur = (i + btns.length) % btns.length;
    root.dataset.on = cur;
    btns.forEach((b, j) => b.setAttribute('aria-pressed', j === cur));
  };
  const stop = () => { touched = true; clearInterval(timer); };
  btns.forEach((b, i) => {
    b.addEventListener('click', () => { stop(); show(i); });
    b.addEventListener('mouseenter', () => { stop(); show(i); });
    b.addEventListener('focus', () => { stop(); show(i); });
  });
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  new IntersectionObserver(([en]) => {
    clearInterval(timer);
    if (en.isIntersecting && !touched) timer = setInterval(() => show(cur + 1), 2600);
  }, { threshold: 0.5 }).observe(root);
});
