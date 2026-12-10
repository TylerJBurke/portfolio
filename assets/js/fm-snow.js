// Frosty snowfall in four depths. Far: faint specks. Mid: small six-armed crystals that spin.
// Near: larger crystals, a touch soft, that tumble as they fall, catching the light when they face you.
// Front: a few big out-of-focus flakes drifting past for depth. Every crystal is pre-drawn once
// to a sprite, so a frame is only drawImage calls. Runs only while on screen; still frame if reduced motion.
(() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fields = [...document.querySelectorAll('[data-fm-snow]')];
  if (!fields.length) return;

  const rand = (a, b) => a + Math.random() * (b - a);
  const canvas = (s) => { const c = document.createElement('canvas'); c.width = c.height = s; return c; };

  // A soft round flake: bright core falling off to nothing.
  const speck = (s, core) => {
    const c = canvas(s), g = c.getContext('2d'), m = s / 2, grd = g.createRadialGradient(m, m, 0, m, m, m);
    grd.addColorStop(0, 'rgba(255,255,255,1)');
    grd.addColorStop(core, 'rgba(236,244,255,0.85)');
    grd.addColorStop(1, 'rgba(225,236,255,0)');
    g.fillStyle = grd; g.fillRect(0, 0, s, s);
    return c;
  };

  // An out-of-focus flake: a pale disc with a slightly brighter rim, like lens bokeh.
  const bokeh = (s) => {
    const c = canvas(s), g = c.getContext('2d'), m = s / 2, grd = g.createRadialGradient(m, m, 0, m, m, m * 0.96);
    grd.addColorStop(0, 'rgba(235,243,255,0.35)');
    grd.addColorStop(0.72, 'rgba(235,243,255,0.42)');
    grd.addColorStop(0.9, 'rgba(245,250,255,0.6)');
    grd.addColorStop(1, 'rgba(245,250,255,0)');
    g.fillStyle = grd; g.beginPath(); g.arc(m, m, m, 0, Math.PI * 2); g.fill();
    return c;
  };

  // A stellar dendrite: six arms, each with a few side branches at 60 degrees, and a small hex plate
  // at the centre. Branch spacing and length vary per sprite so no two shapes match.
  const crystal = (s, soft) => {
    const c = canvas(s), g = c.getContext('2d'), m = s / 2, R = s * 0.4;
    const branches = Array.from({ length: 3 }, (_, i) => ({ at: 0.3 + i * 0.2 + rand(-0.05, 0.05), len: rand(0.18, 0.34) * (1 - i * 0.22) }));
    const plate = rand(0.08, 0.16);
    g.translate(m, m);
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = 'rgba(242,248,255,1)';
    g.lineWidth = Math.max(1, s * 0.04);
    g.shadowColor = 'rgba(180,210,255,0.9)';
    g.shadowBlur = s * 0.08;
    if (soft && 'filter' in g) g.filter = `blur(${(s * 0.025).toFixed(1)}px)`;
    for (let k = 0; k < 6; k++) {
      g.save(); g.rotate((k * Math.PI) / 3);
      g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -R);
      for (const b of branches) {
        const y = -R * b.at, l = R * b.len;
        g.moveTo(0, y); g.lineTo(l * Math.sin(Math.PI / 3), y - l * Math.cos(Math.PI / 3));
        g.moveTo(0, y); g.lineTo(-l * Math.sin(Math.PI / 3), y - l * Math.cos(Math.PI / 3));
      }
      g.stroke(); g.restore();
    }
    // Hex plate at the heart of the flake.
    g.beginPath();
    for (let k = 0; k < 6; k++) { const a = (k * Math.PI) / 3; g[k ? 'lineTo' : 'moveTo'](Math.sin(a) * R * plate, -Math.cos(a) * R * plate); }
    g.closePath(); g.fillStyle = 'rgba(248,251,255,0.95)'; g.fill();
    return c;
  };

  const SHARP = Array.from({ length: 6 }, () => crystal(96, false));
  const SOFT = Array.from({ length: 4 }, () => crystal(96, true));
  const SPECK = speck(16, 0.35);
  const BOKEH = bokeh(96);

  // size: drawn size in CSS px. speed: px/s. spin: rad/s. tumble: rad/s for the 3D flip.
  const LAYERS = [
    { kind: 'far', share: 0.5, size: [1.6, 3], speed: [14, 22], sway: 5, alpha: [0.3, 0.55] },
    { kind: 'mid', share: 0.34, size: [6, 10], speed: [26, 38], sway: 10, alpha: [0.55, 0.8], spin: 0.6, tumble: [0.4, 0.9], sprites: SHARP },
    { kind: 'near', share: 0.13, size: [13, 20], speed: [44, 62], sway: 18, alpha: [0.7, 0.9], spin: 0.9, tumble: [0.6, 1.3], sprites: SOFT },
    { kind: 'front', share: 0.03, size: [26, 42], speed: [60, 80], sway: 24, alpha: [0.12, 0.22] },
  ];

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
      const size = rand(...L.size);
      const img = L.sprites ? L.sprites[(Math.random() * L.sprites.length) | 0] : L.kind === 'front' ? BOKEH : SPECK;
      return {
        L, img, size, x: Math.random() * W, y: y ?? Math.random() * H,
        v: rand(...L.speed), a: rand(...L.alpha), ph: Math.random() * 6.28, f: rand(0.4, 1.1),
        rot: Math.random() * 6.28, spin: L.spin ? rand(-L.spin, L.spin) : 0,
        tu: Math.random() * 6.28, tv: L.tumble ? rand(...L.tumble) : 0,
      };
    };
    const size = () => {
      const r = host.getBoundingClientRect();
      dpr = Math.min(devicePixelRatio || 1, 2);
      W = r.width; H = r.height;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      const n = Math.max(Math.round(20 * density), Math.round((W * H) / 4600 * density));
      flakes = Array.from({ length: n }, () => make()).sort((p, q) => p.size - q.size);
    };
    const draw = (dt) => {
      t += dt;
      // Wind: a slow base drift plus an occasional gust; nearer flakes feel it more.
      const wind = 5 + Math.sin(t * 0.13) * 8 + Math.max(0, Math.sin(t * 0.37 + 1.3)) ** 6 * 22;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, cv.width, cv.height);
      for (const p of flakes) {
        const L = p.L, pad = p.size;
        p.y += p.v * dt;
        p.x += (wind * (0.35 + p.v / 70) + Math.cos(t * p.f + p.ph) * L.sway * 0.6) * dt;
        p.rot += p.spin * dt;
        p.tu += p.tv * dt;
        if (p.y > H + pad) { Object.assign(p, make(-pad)); continue; }
        if (p.x > W + pad) p.x -= W + pad * 2; else if (p.x < -pad) p.x += W + pad * 2;
        // Tumble: the flake flattens as it turns edge-on and brightens as it faces the viewer.
        const flip = p.tv ? Math.cos(p.tu) : 1;
        const sx = p.tv ? 0.25 + 0.75 * Math.abs(flip) : 1;
        const glint = p.tv ? 0.75 + 0.25 * Math.abs(flip) ** 4 : 0.9 + Math.sin(t * 2 * p.f + p.ph) * 0.1;
        const k = (p.size / p.img.width) * dpr, cs = Math.cos(p.rot), sn = Math.sin(p.rot);
        g.globalAlpha = p.a * glint;
        g.setTransform(cs * sx * k, sn * sx * k, -sn * k, cs * k, p.x * dpr, p.y * dpr);
        g.drawImage(p.img, -p.img.width / 2, -p.img.height / 2);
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
