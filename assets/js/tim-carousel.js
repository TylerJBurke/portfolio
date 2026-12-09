// Feature carousels: a snapping row of screens with previous / next carets and page dots.
(() => {
  for (const car of document.querySelectorAll('[data-carousel]')) {
    const track = car.querySelector('.car-track');
    const prev = car.querySelector('.car-prev');
    const next = car.querySelector('.car-next');
    const dots = car.querySelector('.car-dots');
    const count = car.querySelector('.car-count');
    const items = [...track.children];
    const step = () => items[1] ? items[1].offsetLeft - items[0].offsetLeft : track.clientWidth;
    const perPage = () => {
      const cs = getComputedStyle(track);
      const inner = track.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) + (parseFloat(cs.columnGap) || 0);
      return Math.max(1, Math.floor((inner + 2) / step()));
    };
    const pages = () => Math.ceil(items.length / perPage());
    const page = () => track.scrollLeft + track.clientWidth > track.scrollWidth - 4 ? pages() - 1 : Math.round(track.scrollLeft / (step() * perPage()));
    const go = (p) => track.scrollTo({ left: Math.max(0, Math.min(p, pages() - 1)) * step() * perPage(), behavior: 'smooth' });
    const draw = () => {
      const img = items[0] && items[0].querySelector('img');
      if (img) car.style.setProperty('--mid', track.offsetTop + img.offsetHeight / 2 + 'px');
      const n = pages(), p = Math.min(page(), n - 1), per = perPage();
      if (dots.children.length !== n) {
        dots.innerHTML = '';
        for (let i = 0; i < n; i++) {
          const b = document.createElement('button');
          b.type = 'button'; b.setAttribute('aria-label', `Page ${i + 1} of ${n}`);
          b.addEventListener('click', () => go(i)); dots.appendChild(b);
        }
      }
      [...dots.children].forEach((b, i) => b.setAttribute('aria-current', i === p ? 'true' : 'false'));
      prev.disabled = track.scrollLeft < 4;
      next.disabled = track.scrollLeft + track.clientWidth > track.scrollWidth - 4;
      car.classList.toggle('at-end', next.disabled);
      car.classList.toggle('at-start', prev.disabled);
      const first = p * per + 1, last = Math.min(items.length, first + per - 1);
      if (count) count.textContent = `${first}${last > first ? '–' + last : ''} of ${items.length}`;
    };
    prev.addEventListener('click', () => go(page() - 1));
    next.addEventListener('click', () => go(page() + 1));
    track.addEventListener('scroll', () => requestAnimationFrame(draw), { passive: true });
    track.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') { e.preventDefault(); go(page() + 1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(page() - 1); }
    });
    addEventListener('resize', draw);
    addEventListener('load', draw);
    draw();
  }
})();
