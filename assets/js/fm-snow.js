// Frosty snowfall: three depth layers of flakes on a canvas. Far flakes are small, slow and dim;
// near ones are larger, softer and faster. Each flake sways on its own phase, and a slow gust
// pushes the whole field sideways now and then. Runs only while on screen; still frame if reduced motion.
(() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fields = [...document.querySelectorAll('[data-fm-snow]')];
  // A pre-blurred sprite per depth, so drawing stays cheap.
  const sprite = (r, blur) => {
    const s = Math.ceil((r + blur) * 2 + 2), c = document.createElement('canvas');
    c.width = c.height = s;
    const g = c.getContext('2d'), m = s / 2, grd = g.createRadialGradient(m, m, 0, m, m, m);
    const core = r / (r + blur);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(Math.max(0.05, core * 0.7), 'rgba(240,246,255,0.95)');
    grd.addColorStop(1, 'rgba(235,242,255,0)');
    g.fillStyle = grd; g.fillRect(0, 0, s, s);
    return c;
  };
  const LAYERS = [
    { r: 0.9, blur: 0.6, speed: 18, sway: 6, alpha: 0.45, share: 0.55 },
    { r: 1.6, blur: 1.0, speed: 34, sway: 12, alpha: 0.7, share: 0.32 },
    { r: 2.8, blur: 2.6, speed: 60, sway: 22, alpha: 0.85, share: 0.13 },
  ].map((l) => ({ ...l, img: sprite(l.r * 2, l.blur * 2) }));

  fields.forEach((host) => {
    const density = +host.dataset.fmSnow || 1;
    const cv = document.createElement('canvas');
    cv.className = 'fm-snow-cv';
    cv.setAttribute('aria-hidden', 'true');
    host.appendChild(cv);
    const g = cv.getContext('2d');
    let W = 0, H = 0, dpr = 1, flakes = [], raf = 0, last = 0, t = 0, on = false;

    const make = (y) => {
      const roll = Math.random();
      let acc = 0, L = LAYERS[0];
      for (const l of LAYERS) { acc += l.share; if (roll <= acc) { L = l; break; } }
      const k = 0.75 + Math.random() * 0.5;
      return { L, x: Math.random() * W, y: y ?? Math.random() * H, k, ph: Math.random() * 6.28, f: 0.4 + Math.random() * 0.8, a: L.alpha * (0.6 + Math.random() * 0.4) };
    };
    const size = () => {
      const r = host.getBoundingClientRect();
      dpr = Math.min(devicePixelRatio || 1, 2);
      W = r.width; H = r.height;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      const n = Math.round((W * H) / 5200 * density);
      flakes = Array.from({ length: n }, () => make());
    };
    const draw = (dt) => {
      t += dt;
      // Wind: a slow base drift plus an occasional gust.
      const wind = 6 + Math.sin(t * 0.13) * 10 + Math.max(0, Math.sin(t * 0.37 + 1.3)) ** 6 * 26;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, H);
      for (const p of flakes) {
        const L = p.L;
        p.y += L.speed * p.k * dt;
        p.x += (wind * (0.4 + L.speed / 60) + Math.cos(t * p.f + p.ph) * L.sway * 0.6) * dt;
        if (p.y > H + 8) { Object.assign(p, make(-8)); }
        if (p.x > W + 8) p.x -= W + 16; else if (p.x < -8) p.x += W + 16;
        const s = L.img.width / 2 * p.k;
        // Flakes twinkle a touch as they turn.
        g.globalAlpha = p.a * (0.85 + Math.sin(t * 2 * p.f + p.ph) * 0.15);
        g.drawImage(L.img, p.x - s / 2, p.y - s / 2, s, s);
      }
      g.globalAlpha = 1;
    };
    const loop = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now; draw(dt);
      if (on) raf = requestAnimationFrame(loop);
    };
    size();
    new ResizeObserver(() => { size(); if (still) draw(0); }).observe(host);
    if (still) { draw(0); return; }
    new IntersectionObserver(([e]) => {
      on = e.isIntersecting; cancelAnimationFrame(raf);
      if (on) { last = performance.now(); raf = requestAnimationFrame(loop); }
    }).observe(host);
  });
})();
