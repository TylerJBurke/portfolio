// Dark/light compare: drag the line to wipe the light screens over the dark ones.
document.querySelectorAll('[data-tswipe]').forEach((fig) => {
  const line = fig.querySelector('.ts-line');
  const knob = fig.querySelector('.ts-knob');
  const lyrs = [...fig.querySelectorAll('.lyr-l')];
  let pct = 50;
  const set = (p) => {
    pct = Math.max(0, Math.min(100, p));
    const fr = fig.getBoundingClientRect();
    const x = (pct / 100) * fr.width;
    line.style.setProperty('--x', x + 'px');
    lyrs.forEach((img) => {
      const r = img.getBoundingClientRect();
      const cut = Math.max(0, Math.min(r.width, fr.left + x - r.left));
      const rad = parseFloat(getComputedStyle(img.previousElementSibling).borderTopRightRadius) || 0;
      img.style.setProperty('--cut', cut + 'px');
      img.style.setProperty('--r', rad + 'px');
      img.style.setProperty('--rl', (cut < 1 ? rad : 0) + 'px');
    });
    knob.setAttribute('aria-valuenow', Math.round(pct));
  };
  const fromEvent = (e) => { const fr = fig.getBoundingClientRect(); set(((e.clientX - fr.left) / fr.width) * 100); };
  let drag = false, hinted = false, raf = 0;
  const stopHint = () => { hinted = true; cancelAnimationFrame(raf); fig.classList.remove('hinting'); };
  fig.addEventListener('pointerdown', (e) => { stopHint(); drag = true; fig.setPointerCapture(e.pointerId); fromEvent(e); });
  fig.addEventListener('pointermove', (e) => { if (drag) fromEvent(e); });
  const end = () => { drag = false; };
  fig.addEventListener('pointerup', end); fig.addEventListener('pointercancel', end);
  knob.addEventListener('keydown', (e) => {
    const k = { ArrowLeft: -5, ArrowRight: 5, Home: -100, End: 100 }[e.key];
    if (k) { e.preventDefault(); stopHint(); set(pct + k); }
  });
  addEventListener('resize', () => set(pct));
  fig.querySelectorAll('img').forEach((i) => i.addEventListener('load', () => set(pct)));
  set(pct);
  // Hint: once it scrolls into view, ease the line left and right so people see it moves.
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const keys = [[0, 50], [700, 30], [1500, 70], [2200, 50]];
    const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
    const run = () => {
      fig.classList.add('hinting');
      const t0 = performance.now();
      const tick = (now) => {
        if (hinted) return;
        const t = now - t0;
        let k = keys.findIndex((kk) => kk[0] > t);
        if (k === -1) { set(50); fig.classList.remove('hinting'); hinted = true; return; }
        const [a, pa] = keys[k - 1], [b, pb] = keys[k];
        set(pa + (pb - pa) * ease((t - a) / (b - a)));
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    };
    new IntersectionObserver(([en], ob) => {
      if (en.isIntersecting && !hinted) { ob.disconnect(); setTimeout(run, 500); }
    }, { threshold: 0.6 }).observe(fig);
  }
});
