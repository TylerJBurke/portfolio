// Message states: tabs on the left, one live chat on the right. Cycles on its own until touched.
document.querySelectorAll('[data-states]').forEach((root) => {
  const tabs = [...root.querySelectorAll('[role=tab]')];
  const panes = [...root.querySelectorAll('[role=tabpanel]')];
  let cur = 0, timer = null, touched = false;
  const show = (i, focus) => {
    cur = (i + tabs.length) % tabs.length;
    tabs.forEach((t, j) => { t.setAttribute('aria-selected', j === cur); t.tabIndex = j === cur ? 0 : -1; });
    panes.forEach((p, j) => { p.hidden = j !== cur; });
    if (focus) tabs[cur].focus();
    const list = tabs[cur].parentElement;
    if (list.scrollWidth > list.clientWidth) list.scrollTo({ left: tabs[cur].offsetLeft - 20, behavior: 'smooth' });
  };
  const stop = () => { touched = true; clearInterval(timer); };
  tabs.forEach((t, i) => t.addEventListener('click', () => { stop(); show(i); }));
  root.querySelector('[role=tablist]').addEventListener('keydown', (e) => {
    const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (d) { e.preventDefault(); stop(); show(cur + d, true); }
  });
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  new IntersectionObserver(([en]) => {
    clearInterval(timer);
    if (en.isIntersecting && !touched) timer = setInterval(() => show(cur + 1), 3800);
  }, { threshold: 0.5 }).observe(root);
});
