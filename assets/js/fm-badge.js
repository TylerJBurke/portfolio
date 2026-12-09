// Badge anatomy: the Summit badge splits into its six layers and closes again while on screen.
(() => {
  const el = document.querySelector('.fm-anat');
  if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) { el && el.classList.add('split'); return; }
  let t = 0;
  new IntersectionObserver(([e]) => {
    clearInterval(t);
    if (!e.isIntersecting) return;
    setTimeout(() => el.classList.add('split'), 500);
    t = setInterval(() => el.classList.toggle('split'), 3400);
  }, { threshold: 0.45 }).observe(el);
})();
