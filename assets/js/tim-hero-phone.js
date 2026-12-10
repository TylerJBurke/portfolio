// Hero motion on phones: the desktop story is hidden there, so the iPhone tells
// its own. The TIM mark builds in its dither and gives way to the inbox, a tap opens the Northlake chat, the keyboard rises and a reply
// types out and sends, then a tap on Tomás opens his profile. Everything sits on
// a 1206 x 2622 stage (the screenshots' native size) scaled to the phone, and one
// clock drives every frame.
(() => {
  const fig = document.querySelector('[data-hero-motion]');
  const phone = fig && fig.querySelector('[data-hm-phone]');
  if (!phone) return;
  const mq = matchMedia('(max-width: 960px)');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const IMG = '../assets/img/tim/hero/';
  const VID = '../assets/video/tim/';

  // ---- timeline (seconds) -------------------------------------------------
  const INBOX = 1.75;                      // dither mark gives way to the inbox
  const ROW = 3.35, CHAT = 3.65;           // tap Northlake → chat pushes in
  const KB_UP = 4.3;                       // keyboard rises
  const TYPE = 4.85;                       // reply starts typing
  const MSG = 'Page 4 goes straight into the IC pack.';
  // A thumb's rhythm: steady letters, a beat after each word, a breath before the period.
  const AT = [];
  for (let i = 0, at = TYPE; i < MSG.length; i++) {
    AT.push(at);
    const c = MSG[i], next = MSG[i + 1];
    at += 0.085 + 0.022 * Math.sin(i * 2.3) + (c === ' ' ? 0.07 : 0) + (next === '.' ? 0.16 : 0) + (i === 5 ? 0.12 : 0);
  }
  const TYPED = AT[AT.length - 1];
  const SEND = TYPED + 0.5;                // bubble sends
  const KB_DOWN = SEND + 0.7;              // keyboard tucks away
  const AVA = SEND + 1.45, PROF = AVA + 0.25; // tap Tomás → profile pushes in
  const OUT = PROF + 2.6, L = OUT + 0.7;   // fade back to the start
  const SHIFT = 118;                       // how far the history moves up on send
  const KH = 1010;                         // keyboard height on the stage
  const LIFT = 887;                        // composer rides on top of the keyboard

  const clamp = (x) => Math.max(0, Math.min(1, x));
  const prog = (t, a, d) => clamp((t - a) / d);
  const outQuint = (x) => 1 - Math.pow(1 - x, 5);
  const outQuart = (x) => 1 - Math.pow(1 - x, 4);
  const outCubic = (x) => 1 - Math.pow(1 - x, 3);
  const inOut = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
  const outBack = (x) => { const c = 1.4; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };

  // ---- keyboard ----------------------------------------------------------
  const KW = 102.6, GAP = 18, KHT = 126, PAD = 9;
  const ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
  const TOPS = [132, 291, 450, 609];
  let keys = '';
  ROWS.forEach((row, r) => {
    const w = row.length * KW + (row.length - 1) * GAP;
    const x0 = (1206 - w) / 2;
    [...row].forEach((ch, i) => {
      keys += `<span class="hmp-k" data-k="${ch}" style="left:${x0 + i * (KW + GAP)}px;top:${TOPS[r]}px">${ch}</span>`;
    });
  });
  keys += `<span class="hmp-k hmp-k2 hmp-shift" style="left:${PAD}px;top:${TOPS[2]}px;width:135px"><svg viewBox="0 0 24 24"><path d="M12 4 3.5 13H8v6h8v-6h4.5z"/></svg></span>`;
  keys += `<span class="hmp-k hmp-k2" style="right:${PAD}px;top:${TOPS[2]}px;width:135px"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"><path d="M8 5h12v14H8l-6-7z"/><path d="m11 9 6 6m0-6-6 6" stroke-linecap="round"/></svg></span>`;
  keys += `<span class="hmp-k hmp-k2" style="left:${PAD}px;top:${TOPS[3]}px;width:230px;font-size:46px">123</span>`;
  keys += `<span class="hmp-k hmp-space" data-k=" " style="left:${PAD + 248}px;top:${TOPS[3]}px;width:${1206 - 2 * (PAD + 248)}px;font-size:46px">space</span>`;
  keys += `<span class="hmp-k hmp-k2" style="right:${PAD}px;top:${TOPS[3]}px;width:230px;font-size:46px">return</span>`;

  // ---- build -------------------------------------------------------------
  const wrap = document.createElement('div');
  wrap.className = 'hmp';
  wrap.setAttribute('aria-hidden', 'true');
  wrap.innerHTML = `
    <div class="hmp-stage">
      <video class="hmp-intro" src="${VID}hero-intro.mp4" muted playsinline preload="auto"></video>
      <div class="hmp-scr hmp-inbox"><img src="${IMG}m-inbox.jpg?v=1" alt=""><i class="hmp-hl"></i><i class="hmp-dim"></i></div>
      <div class="hmp-scr hmp-chat">
        <img class="hmp-body" src="${IMG}m-chat.jpg?v=1" alt="">
<i class="hmp-veil"></i>
        <img class="hmp-head" src="${IMG}m-chat.jpg?v=1" alt="">
        <div class="hmp-bubble"><p>${MSG}</p><small>10:35 AM <b>✓✓</b></small></div>
        <div class="hmp-comp"><span class="hmp-plus">+</span><span class="hmp-ph">Message Northlake Research</span><span class="hmp-txt"></span><i class="hmp-caret"></i>
          <svg class="hmp-mic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>
          <span class="hmp-send"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19V5M6 11l6-6 6 6"/></svg></span>
        </div>
        <div class="hmp-kb">
          <div class="hmp-pred"><span>the</span><span class="hmp-pw">I</span><span>IC</span></div>
          ${keys}
          <span class="hmp-pop"></span>
          <svg class="hmp-globe" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.2 3 14.8 0 18M12 3c-3 3.2-3 14.8 0 18"/></svg>
          <svg class="hmp-dict" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>
          <i class="hmp-home"></i>
        </div>
        <i class="hmp-dim"></i>
      </div>
      <div class="hmp-scr hmp-prof"><img src="${IMG}m-user-profile.jpg?v=1" alt=""></div>
      <i class="hmp-tap"></i>
      <i class="hmp-fade"></i>
    </div>`;
  phone.appendChild(wrap);

  const $ = (s) => wrap.querySelector(s);
  const stage = $('.hmp-stage'), intro = $('.hmp-intro');
  const inbox = $('.hmp-inbox'), hl = $('.hmp-inbox .hmp-hl'), inDim = $('.hmp-inbox .hmp-dim');
  const chat = $('.hmp-chat'), body = $('.hmp-body'), chatDim = $('.hmp-chat .hmp-dim');
  const bubble = $('.hmp-bubble'), comp = $('.hmp-comp'), ph = $('.hmp-ph'), txt = $('.hmp-txt'), caret = $('.hmp-caret');
  const mic = $('.hmp-mic'), send = $('.hmp-send');
  const kb = $('.hmp-kb'), pop = $('.hmp-pop'), pw = $('.hmp-pw'), shift = $('.hmp-shift');
  const keyEls = {};
  wrap.querySelectorAll('.hmp-k[data-k]').forEach((k) => { keyEls[k.dataset.k] = k; });
  const prof = $('.hmp-prof'), tap = $('.hmp-tap'), fade = $('.hmp-fade');

  function fit() { stage.style.transform = `scale(${phone.clientWidth / 1206})`; }

  // A soft touch: a ring that blooms and fades where the finger lands.
  function touch(t, at, x, y) {
    const p = prog(t, at - 0.12, 0.55);
    if (p <= 0 || p >= 1) return false;
    tap.style.left = x + 'px'; tap.style.top = y + 'px';
    tap.style.opacity = (p < 0.25 ? p / 0.25 : 1 - (p - 0.25) / 0.75) * 0.9;
    tap.style.transform = `translate(-50%, -50%) scale(${0.55 + 0.75 * outCubic(p)})`;
    return true;
  }

  let lit = null, caretX = 155;
  function press(el, on) {
    if (lit && lit !== el) lit.classList.remove('is-down');
    if (el) el.classList.toggle('is-down', on);
    lit = on ? el : null;
  }

  // ---- render ------------------------------------------------------------
  function render(t) {
    // The dither build, then the inbox rises in over it.
    const inP = outQuint(prog(t, INBOX, 0.7));
    intro.style.opacity = 1 - inOut(prog(t, INBOX - 0.05, 0.45));
    inbox.style.opacity = inP;

    // Chat pushes in from the right; the inbox slides a little and dims.
    const cP = outQuint(prog(t, CHAT, 0.62));
    const pP = outQuart(prog(t, PROF, 0.5));
    inbox.style.transform = `translate3d(${-28 * cP}%, ${(1 - inP) * 70}px, 0) scale(${1 + 0.03 * (1 - inP)})`;
    inDim.style.opacity = 0.55 * cP;
    chat.style.transform = `translate3d(${(1 - cP) * 100 - 28 * pP}%, 0, 0)`;
    chat.style.visibility = cP > 0 ? 'visible' : 'hidden';
    chatDim.style.opacity = 0.55 * pP;
    prof.style.transform = `translate3d(${(1 - pP) * 100}%, 0, 0)`;
    prof.style.visibility = pP > 0 ? 'visible' : 'hidden';
    hl.style.opacity = t > ROW - 0.1 && t < CHAT + 0.5 ? 0.09 * (1 - prog(t, CHAT + 0.1, 0.4)) : 0;

    // Keyboard rises with the composer riding on it, and tucks away after send.
    const k = outQuint(prog(t, KB_UP, 0.5)) * (1 - outQuint(prog(t, KB_DOWN, 0.5)));
    kb.style.transform = `translate3d(0, ${(1 - k) * KH}px, 0)`;
    const lift = LIFT * k;
    comp.style.transform = `translate3d(0, ${-lift}px, 0)`;

    // Typing: letters land one by one; each key dips and pops its letter.
    let n = 0;
    while (n < AT.length && AT[n] <= t) n++;
    const typing = t >= TYPE && t < SEND;
    const shown = typing ? MSG.slice(0, n) : '';
    if (shown !== txt.textContent) {          // only touch layout when a letter lands
      txt.textContent = shown;
      caretX = 152 + (shown ? txt.offsetWidth : 0) + 3;
    }
    caret.style.transform = `translate3d(${caretX - 152}px, 0, 0)`;
    ph.style.opacity = typing || (t >= SEND && t < SEND + 0.25) ? 0 : 1;
    caret.style.opacity = t >= KB_UP && t < SEND ? (n >= MSG.length || t < TYPE ? (Math.floor(t * 2.4) % 2 ? 0.15 : 1) : 1) : 0;
    // Mic gives way to the send button, which springs in and drops away on send.
    const arm = outBack(prog(t, TYPE, 0.32)) * (1 - inOut(prog(t, SEND, 0.18)));
    send.style.opacity = clamp(arm * 1.4);
    send.style.transform = `scale(${0.5 + 0.5 * arm})`;
    mic.style.opacity = 1 - clamp(arm * 1.4);
    shift.classList.toggle('is-on', t < AT[1]);

    // The key under the thumb dims and its letter pops up, briefly and softly.
    const since = n > 0 ? t - AT[n - 1] : 9;
    const held = typing && since < 0.075;
    const ch = held ? MSG[n - 1] : '';
    const el = keyEls[ch.toLowerCase()];
    press(el || null, !!el);
    if (el && ch !== ' ') {
      if (pop.textContent !== ch) pop.textContent = ch;
      const q = outCubic(clamp(since / 0.03));
      pop.style.left = parseFloat(el.style.left) + KW / 2 + 'px';
      pop.style.top = parseFloat(el.style.top) + 'px';
      pop.style.opacity = q * (1 - clamp((since - 0.055) / 0.02));
      pop.style.transform = `translate(-50%, -100%) translateY(${(1 - q) * 14}px) scale(${0.92 + 0.08 * q})`;
    } else pop.style.opacity = 0;
    const word = typing ? MSG.slice(0, n).split(' ').pop() : '';
    const pred = word ? `“${word}”` : 'I';
    if (pw.textContent !== pred) pw.textContent = pred;

    // Send: the bubble rises out of the composer as the history makes room.
    const sP = prog(t, SEND, 0.6);
    body.style.transform = `translate3d(0, ${-SHIFT * outQuint(sP) - lift}px, 0)`;
    const b = outBack(sP);
    bubble.style.opacity = clamp(sP * 3);
    bubble.style.transform = `translate3d(0, ${(1 - b) * 150 - lift}px, 0) scale(${0.86 + 0.14 * b})`;

    // Touches: Log in, the Northlake row, Tomás's avatar.
    touch(t, ROW, 600, 1180) || touch(t, AVA, 97, 925 - SHIFT) || (tap.style.opacity = 0);

    // Loop: fade to black and back to the start.
    fade.style.opacity = t >= OUT ? inOut(prog(t, OUT, 0.6)) : 1 - outCubic(prog(t, 0, 0.3));
  }

  // ---- clock -------------------------------------------------------------
  // Each video plays only for its slice of the loop, so both stay in step.
  let start = 0, raf = 0, running = false, last = 0;
  function sync(t, force) {
    [[intro, t < INBOX + 0.5, t]].forEach(([v, want, at]) => {
      if (want && (v.paused || force)) { if (force || at < 0.2) v.currentTime = Math.max(0, at); v.play().catch(() => {}); }
      if (!want && !v.paused) v.pause();
    });
  }
  function frame(now) {
    const t = ((now - start) / 1000) % L;
    sync(t, t < last);
    last = t;
    render(t);
    raf = requestAnimationFrame(frame);
  }
  function play() {
    if (running || !mq.matches) return;
    running = true;
    start = performance.now() - last * 1000;
    sync(last, true);
    raf = requestAnimationFrame(frame);
  }
  function stop() { running = false; cancelAnimationFrame(raf); intro.pause(); }

  fit();
  new ResizeObserver(fit).observe(phone);
  phone.hmpFrame = (t) => { stop(); last = t; render(t); }; // lets a frame be inspected
  if (still) { intro.remove(); render(PROF + 1.2); return; }
  render(0);
  let seen = false;
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; seen ? play() : stop(); }, { threshold: 0.25 }).observe(phone);
  mq.addEventListener('change', () => (mq.matches && seen ? play() : stop()));
})();
