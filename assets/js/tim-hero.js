// Hero motion: real TIM screenshots, layered and animated in the page.
// Desktop: the welcome screen opens into a group chat where a trade is agreed,
// then the group details drawer slides in. Phone: a contact's profile scrolls.
// One clock drives everything, so every frame is a pure function of time; it
// pauses off screen and shows the finished state under reduced motion.
(() => {
  const fig = document.querySelector('[data-hero-motion]');
  if (!fig) return;
  const desk = fig.querySelector('[data-hm-desk]');
  const phone = fig.querySelector('[data-hm-phone]');
  const $ = (r, s) => r.querySelector(s);
  const $$ = (r, s) => [...r.querySelectorAll(s)];

  const L = 18.8; // loop length, seconds
  const clamp = (x) => Math.max(0, Math.min(1, x));
  const prog = (t, a, d) => clamp((t - a) / d);
  const outQuint = (x) => 1 - Math.pow(1 - x, 5);
  const outCubic = (x) => 1 - Math.pow(1 - x, 3);
  const inOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const outBack = (x) => { const c = 1.6; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };

  // ---- desktop -----------------------------------------------------------
  const welcome = $(desk, '.hm-welcome');
  const slots = $$(desk, '.hm-slot');
  const hx = $$(desk, '.hm-hx img');
  const hist = $(desk, '.hm-hist');
  const rows = $$(desk, '.hm-row').map((el) => ({ el, img: el.firstElementChild, h: +el.dataset.h }));
  const ca = $(desk, '.hm-ca'), cb = $(desk, '.hm-cb'), text = $(desk, '.hm-text'), caret = $(desk, '.hm-caret');
  const dpane = $(desk, '.hm-dpane'), dpanel = $(desk, '.hm-dpanel');
  const STOPS = [14.5, 17, 22, 27.5, 30, 38, 46, 58.5, 70.5, 74, 85.5, 92.5, 101, 108, 116.5, 123, 136.5, 145, 153, 164.5, 167.5];
  const TEXT_W = 194;

  // When each new row lands, and which inbox preview it brings.
  const T_OPEN = 3.0;           // welcome hands over to the app
  const ROW_AT = [4.3, 5.7, 8.35, 9.15, 10.15, 11.2];
  const PREVIEW_AT = [4.3, 5.7, 8.35, 9.15, 10.15, 11.2]; // h1..h6
  const TYPE_AT = 6.7, TYPE_STEP = 0.062, SEND_AT = 8.2;
  const DRAWER_AT = 12.4, OUT_AT = L - 0.7;

  const u = () => desk.clientWidth / 1440;

  function renderDesk(t) {
    const k = u();
    // Welcome video in, then out on an eased fade while the app settles.
    const wOut = outCubic(prog(t, T_OPEN, 0.7));
    const wIn = inOut(prog(t, OUT_AT, 0.7));
    welcome.style.opacity = t >= OUT_AT ? wIn : 1 - wOut;

    // Inbox: Halvex moves from the fourth row to the top on the first message.
    const m = outQuint(prog(t, ROW_AT[0], 0.75));
    slots.forEach((s, i) => {
      const y = i === 3 ? 183 * (1 - m) : 61 * i + 61 * m;
      s.style.transform = `translateY(${y * k}px)`;
    });
    let cur = 0;
    PREVIEW_AT.forEach((a, i) => { if (t >= a) cur = i + 1; });
    hx.forEach((img, i) => {
      const a = i === 0 ? 1 : outCubic(prog(t, PREVIEW_AT[i - 1], 0.35));
      img.style.opacity = i <= cur ? a : 0;
    });

    // Messages grow in from the bottom, pushing history up.
    let y = 721; // pane-relative bottom of content
    for (let i = rows.length - 1; i >= 0; i--) {
      const r = rows[i];
      const p = outQuint(prog(t, ROW_AT[i], 0.6));
      const h = r.h * p;
      y -= h;
      r.el.style.top = y * k + 'px';
      r.el.style.height = h * k + 'px';
      const ip = i === 3 ? outBack(prog(t, ROW_AT[i], 0.5)) : outCubic(prog(t, ROW_AT[i] + 0.05, 0.5));
      r.img.style.opacity = clamp(ip * 1.2);
      r.img.style.transform = i === 3
        ? `scale(${0.85 + 0.15 * ip})`
        : `translateY(${(1 - ip) * 14 * k}px)`;
      r.img.style.transformOrigin = '7% 50%';
    }
    hist.style.top = (y - 721) * k + 'px';

    // Composer: caret appears, the reply types out, then sends.
    const typing = t >= TYPE_AT - 0.35 && t < SEND_AT;
    const n = Math.max(0, Math.min(STOPS.length, Math.floor((t - TYPE_AT) / TYPE_STEP) + 1));
    const w = t >= TYPE_AT && t < SEND_AT ? STOPS[n - 1] || 0 : 0;
    text.style.clipPath = `inset(0 ${(TEXT_W - w) * k}px 0 0)`;
    const hasText = w > 0;
    cb.style.opacity = hasText ? 1 : 0;
    ca.style.opacity = hasText ? 0 : 1;
    caret.style.left = (36 + w + 1) * k + 'px';
    const blink = n >= STOPS.length || t < TYPE_AT ? (Math.floor(t * 2.2) % 2 ? 0.15 : 1) : 1;
    caret.style.opacity = typing ? blink : 0;

    // Drawer: the chat reflows under a panel that slides in.
    const dp = outQuint(prog(t, DRAWER_AT, 0.8));
    dpanel.style.transform = `translateX(${(1 - dp) * 101}%)`;
    dpane.style.opacity = outCubic(prog(t, DRAWER_AT + 0.05, 0.45));
  }

  // ---- phone -------------------------------------------------------------
  // The phone waits its turn: it holds still while the desktop tells its
  // story, scrolls once the drawer has settled, and fades back with the loop.
  const pc = $(phone, '.hm-pc'), pblur = $(phone, '.hm-pblur');
  const pc0 = pc.cloneNode(); pc0.style.opacity = 0; pc0.alt = '';
  pc.after(pc0);
  const MAX = 736, P_AT = 13.8;
  function renderPhone(t) {
    const k = phone.clientWidth / 804;
    const s = MAX * inOut(prog(t, P_AT, 2.8));
    pc.style.transform = `translateY(${-s * k}px)`;
    const back = inOut(prog(t, OUT_AT, 0.7));
    pc0.style.opacity = back;
    pblur.style.opacity = clamp(s / 60) * (1 - back);
  }

  // ---- clock -------------------------------------------------------------
  let start = 0, raf = 0, running = false, last = 0;
  function frame(now) {
    const t = ((now - start) / 1000) % L;
    if (t < last) welcome.play().catch(() => {});
    if (last < OUT_AT && t >= OUT_AT) { welcome.pause(); welcome.currentTime = 0; }
    last = t;
    renderDesk(t);
    renderPhone(t);
    raf = requestAnimationFrame(frame);
  }
  function play() {
    if (running) return;
    running = true;
    start = performance.now() - last * 1000;
    if (last < T_OPEN || last >= OUT_AT) { welcome.currentTime = last < T_OPEN ? last : 0; welcome.play().catch(() => {}); }
    raf = requestAnimationFrame(frame);
  }
  function stop() { running = false; cancelAnimationFrame(raf); welcome.pause(); }

  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    welcome.remove();
    const still = () => { renderDesk(14); renderPhone(0); };
    still();
    new ResizeObserver(still).observe(desk);
    return;
  }
  renderDesk(0); renderPhone(0);
  new ResizeObserver(() => { renderDesk(last); renderPhone(last); }).observe(desk);
  new IntersectionObserver(([e]) => (e.isIntersecting ? play() : stop()), { threshold: 0.2 }).observe(fig);
})();
