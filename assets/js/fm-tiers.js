// Frosty Metrics tier explorer. Picking a tier swaps the badge, its XP range and the map.
// Climbing up, the finished orange trail from the Figma map is revealed along the route by a
// brush, with a glowing climber at its head; passed camps turn green as it reaches them, then
// the exact Figma frame for the new tier fades in and its camp pings. Going down just crossfades.
(() => {
  const root = document.querySelector('[data-fm-tiers]');
  if (!root) return;
  const tiers = JSON.parse(root.dataset.fmTiers);
  const stops = [...root.querySelectorAll('.fm-stop')];
  const badge = root.querySelector('.fm-badge-big img');
  const $ = (s) => root.querySelector(s);
  const IMG = '../assets/img/frosty/';
  const map = (i) => IMG + `map-${i + 1}.webp?v=5`;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  tiers.forEach((_, i) => { new Image().src = map(i); new Image().src = IMG + `badge-${i + 1}.webp?v=3`; });

  // Route in map pixels (1584 x 1376), traced off the Figma trail. CAMP = index of each camp's point.
  const P = [[950,1115],[830,1196],[580,1090],[481,1068],[260,1166],[136,1090],[139,889],[150,756],[370,816],[290,656],[340,710],[418,697],[570,600],[700,736],[833,717],[1092,501],[1206,532],[1355,370]];
  const CAMP = [0, 3, 6, 11, 14, 15, 17];
  const R = 84; // marker radius in map pixels
  const cum = [0];
  for (let k = 1; k < P.length; k++) cum.push(cum[k - 1] + Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1]));
  const TOTAL = cum[cum.length - 1];
  const NS = 'http://www.w3.org/2000/svg';
  const base = $('.fm-m-base'), next = $('.fm-m-next'), brush = $('.fm-brush'), reveals = $('.fm-reveals'), climber = $('.fm-climber'), ping = $('.fm-ping');
  brush.setAttribute('d', 'M' + P.map((p) => p.join(' ')).join('L'));
  const at = (len) => {
    let k = 1;
    while (k < cum.length - 1 && cum[k] < len) k++;
    const t = (len - cum[k - 1]) / (cum[k] - cum[k - 1] || 1);
    return [P[k - 1][0] + (P[k][0] - P[k - 1][0]) * t, P[k - 1][1] + (P[k][1] - P[k - 1][1]) * t];
  };
  const svg = root.querySelector('.fm-map'), defs = svg.querySelector('defs'), layer = document.createElementNS(NS, 'g');
  svg.insertBefore(layer, climber);
  let uid = 0;
  const el = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); parent && parent.appendChild(e); return e; };
  // A camp from another frame, clipped to its marker, pops in with a little overshoot.
  const pop = (src, c, withLabel, delay = 0) => {
    const [x, y] = P[CAMP[c]], id = 'fmcp' + ++uid;
    const cp = el('clipPath', { id }, defs);
    el('circle', { cx: x + 14, cy: y + 10, r: R + 52 }, cp);
    if (withLabel) el('rect', { x: x - 300, y: c === 0 ? y + 110 : y - 230, width: 600, height: 120 }, cp);
    const g = el('g', {}, layer);
    g.style.transformBox = 'view-box'; g.style.transformOrigin = `${x}px ${y}px`;
    el('image', { href: src, width: 1584, height: 1376, 'clip-path': `url(#${id})` }, g);
    g.animate([{ transform: 'scale(.55)', opacity: 0 }, { transform: 'scale(1.1)', opacity: 1, offset: 0.6 }, { transform: 'scale(1)', opacity: 1 }], { duration: 520, delay, easing: 'cubic-bezier(.3,.7,.4,1)', fill: 'backwards' });
  };
  // Cover the old camp's name with plain sky from a frame where it is not shown.
  const clearLabel = (c) => {
    const [x, y] = P[CAMP[c]], id = 'fmcp' + ++uid, cp = el('clipPath', { id }, defs);
    el('rect', { x: x - 300, y: c === 0 ? y + 110 : y - 230, width: 600, height: 120 }, cp);
    const im = el('image', { href: map(c === 6 ? 0 : 6), width: 1584, height: 1376, 'clip-path': `url(#${id})` }, layer);
    im.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, fill: 'backwards' });
  };
  const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
  let cur = 3, timer = 0, auto = !still, anim = 0, job = 0;
  const reset = () => { layer.replaceChildren(); defs.querySelectorAll('[id^=fmcp]').forEach((n) => n.remove()); rest(); };
  const rest = () => { brush.style.strokeDasharray = `${cum[CAMP[cur]]} ${TOTAL + 10}`; };

  rest();

  function settle(i, pingIt) {
    next.setAttribute('href', map(i));
    next.style.transition = 'none'; next.style.opacity = 0;
    requestAnimationFrame(() => { next.style.transition = 'opacity .45s ease'; next.style.opacity = 1; });
    const my = ++job;
    setTimeout(() => {
      if (my !== job) return;
      base.setAttribute('href', map(i));
      next.style.transition = 'none'; next.style.opacity = 0;
      reset();
    }, 480);
    if (pingIt) doPing(i, 200);
  }
  function doPing(i, delay) {
    if (still) return;
    const [x, y] = P[CAMP[i]];
    ping.setAttribute('cx', x); ping.setAttribute('cy', y);
    ping.animate([{ r: R, opacity: 0.9, strokeWidth: 10 }, { r: R + 110, opacity: 0, strokeWidth: 2 }], { duration: 1200, delay, easing: 'cubic-bezier(.2,.7,.3,1)' });
  }

  function climb(from, to) {
    cancelAnimationFrame(anim); const my = ++job;
    reset();
    base.setAttribute('href', map(from));
    next.style.transition = 'none'; next.style.opacity = 0;
    const start = cum[CAMP[from]];
    brush.style.strokeDasharray = `${start} ${TOTAL + 10}`;
    const end = cum[CAMP[to]] - R * 0.85;
    const dur = Math.max(900, Math.min(3200, (end - start) * 2.1));
    pop(map(6), from, false);
    let passed = from + 1, t0 = 0;
    climber.style.transition = 'opacity .3s'; climber.style.opacity = 1;
    const step = (now) => {
      if (my !== job) return;
      t0 ||= now;
      const t = Math.min(1, (now - t0) / dur), len = start + (end - start) * ease(t);
      brush.style.strokeDasharray = `${len} ${TOTAL + 10}`;
      const [x, y] = at(len);
      climber.setAttribute('cx', x); climber.setAttribute('cy', y);
      while (passed < to && len >= cum[CAMP[passed]] - R * 0.6) pop(map(6), passed++, false);
      if (t < 1) { anim = requestAnimationFrame(step); return; }
      climber.style.opacity = 0;
      pop(map(to), to, false);
      doPing(to, 300);
      setTimeout(() => { if (my !== job) return; base.setAttribute('href', map(to)); reset(); }, 700);
    };
    anim = requestAnimationFrame(step);
  }

  function show(i) {
    if (i === cur) return;
    const from = cur, up = i > cur;
    cur = i;
    const t = tiers[i];
    root.style.setProperty('--c', t.c);
    root.style.setProperty('--p', (i / (tiers.length - 1)) * 100 + '%');
    stops.forEach((b, k) => { b.classList.toggle('on', k === i); b.classList.toggle('past', k < i); b.setAttribute('aria-pressed', k === i); });
    if (still || !up) { cancelAnimationFrame(anim); climber.style.opacity = 0; settle(i, !still); }
    else climb(from, i);
    badge.alt = `The ${t.n} badge`;
    if (still) badge.src = IMG + `badge-${i + 1}.webp?v=3`;
    else {
      badge.classList.remove('in'); badge.classList.add('out', up ? 'up' : 'down');
      setTimeout(() => {
        badge.src = IMG + `badge-${i + 1}.webp?v=3`;
        badge.classList.remove('out', 'up', 'down'); void badge.offsetWidth; badge.classList.add('in');
      }, 220);
    }
    const info = $('.fm-tier-info');
    info.classList.remove('swap'); void info.offsetWidth; info.classList.add('swap');
    $('[data-k]').textContent = i + 1;
    $('[data-n]').textContent = t.n;
    $('[data-x]').textContent = t.x;
    $('[data-ic]').textContent = t.ic;
  }
  stops.forEach((b) => b.addEventListener('click', () => { auto = false; clearInterval(timer); show(+b.dataset.i); }));
  if (!auto) return;
  let started = false;
  new IntersectionObserver(([e]) => {
    clearInterval(timer);
    if (!e.isIntersecting || !auto) return;
    if (!started) { started = true; show(0); }
    timer = setInterval(() => show((cur + 1) % tiers.length), 3400);
  }, { threshold: 0.45 }).observe(root);
})();
