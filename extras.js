/* Castiro v3 extras: touch and pointer interactions on top of the scroll engine. No libraries. */
(() => {
  const root = document.documentElement;
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');

  /* 1. Nav tucks away while scrolling down, returns on any upward scroll (phones: it is two rows tall). */
  const nav = document.querySelector('.nav');
  if (nav) {
    let lastY = scrollY, tucked = false, queued = false;
    const tuck = () => {
      queued = false;
      const y = scrollY, dy = y - lastY;
      if (Math.abs(dy) < 6) return;
      const hide = dy > 0 && y > 240 && matchMedia('(max-width: 820px)').matches && !nav.contains(document.activeElement);
      lastY = y;
      if (hide !== tucked) { tucked = hide; nav.classList.toggle('is-tucked', hide); }
    };
    addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(tuck); } }, { passive: true });
    nav.addEventListener('focusin', () => { tucked = false; nav.classList.remove('is-tucked'); });
  }

  /* 2. Views ring: drag sideways to spin it, it keeps turning a moment after release. */
  const spiral = document.querySelector('.views-spiral');
  if (spiral) {
    let angle = 0, velocity = 0, dragging = false, moved = 0, startX = 0, lastX = 0, lastT = 0, raf = 0;
    const apply = () => { spiral.style.rotate = `${angle.toFixed(2)}deg`; };
    const glide = () => {
      angle += velocity; velocity *= .94; apply();
      raf = Math.abs(velocity) > .05 ? requestAnimationFrame(glide) : 0;
    };
    if (!still.matches) spiral.style.touchAction = 'pan-y';
    spiral.addEventListener('pointerdown', e => {
      if (still.matches || dragging || !e.isPrimary || (e.pointerType === 'mouse' && e.button)) return;
      cancelAnimationFrame(raf); raf = 0;
      dragging = true; moved = 0; startX = lastX = e.clientX; lastT = e.timeStamp; velocity = 0;
    });
    spiral.addEventListener('pointermove', e => {
      if (!dragging) return;
      const dx = e.clientX - lastX, dt = Math.max(1, e.timeStamp - lastT);
      moved = Math.max(moved, Math.abs(e.clientX - startX));
      if (moved > 8 && !spiral.hasPointerCapture(e.pointerId)) spiral.setPointerCapture(e.pointerId);
      if (moved <= 8) return;
      const deg = dx * .4;
      angle += deg; velocity = Math.max(-14, Math.min(14, deg / dt * 16));
      lastX = e.clientX; lastT = e.timeStamp; apply();
    });
    const end = () => {
      if (!dragging) return;
      dragging = false;
      if (moved > 8 && Math.abs(velocity) > .3) raf = requestAnimationFrame(glide);
      setTimeout(() => { moved = 0; }, 60); // after the click that ends this gesture, so later taps and keys still work
    };
    // window-level, so releasing outside the ring (before pointer capture) never leaves a drag stuck
    addEventListener('pointerup', end);
    addEventListener('pointercancel', end);
    // a drag is not a tap: stop it opening the lightbox
    spiral.addEventListener('click', e => { if (moved > 8) { e.stopPropagation(); e.preventDefault(); moved = 0; } }, true);
  }

  /* 3. Lightbox: swipe or arrow keys step through every cut on the page; Prev / Next buttons for the rest. */
  const box = document.getElementById('lightbox');
  if (box) {
    const video = box.querySelector('video');
    const title = box.querySelector('[data-lightbox-title]');
    const cuts = () => {
      const seen = new Set();
      return [...document.querySelectorAll('[data-full]')].filter(el => !seen.has(el.dataset.full) && seen.add(el.dataset.full));
    };
    const step = dir => {
      if (!box.open) return;
      const list = cuts();
      const i = list.findIndex(el => video.getAttribute('src') === el.dataset.full);
      if (i < 0 || list.length < 2) return;
      const next = list[(i + dir + list.length) % list.length];
      video.src = next.dataset.full;
      video.classList.toggle('is-landscape', next.dataset.orient === 'landscape');
      if (title) title.textContent = next.dataset.title || '';
      video.play().catch(() => {});
    };
    const nav2 = document.createElement('div');
    nav2.className = 'lightbox-steps mono';
    nav2.innerHTML = '<button type="button" data-step="-1">Prev</button><button type="button" data-step="1">Next</button>';
    nav2.addEventListener('click', e => { const b = e.target.closest('[data-step]'); if (b) step(+b.dataset.step); });
    box.append(nav2);
    addEventListener('keydown', e => {
      if (e.target === video) return; // the player uses arrows to seek
      if (e.key === 'ArrowRight') step(1); else if (e.key === 'ArrowLeft') step(-1);
    });
    let sx = 0, sy = 0, fromControls = false;
    box.addEventListener('touchstart', e => {
      const t = e.touches[0], r = video.getBoundingClientRect();
      sx = t.clientX; sy = t.clientY;
      // the bottom strip of the video holds its seek bar: leave that gesture to the player
      fromControls = e.target === video && t.clientY > r.bottom - 64;
    }, { passive: true });
    box.addEventListener('touchend', e => {
      const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
      if (!fromControls && Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.6) step(dx < 0 ? 1 : -1);
    }, { passive: true });
  }

  /* 4. Pointer devices: a round "Play" label follows the cursor over any reel that opens the lightbox. */
  if (fine.matches) {
    const tip = document.createElement('div');
    tip.className = 'play-tip';
    tip.setAttribute('aria-hidden', 'true');
    tip.textContent = 'Play';
    document.body.append(tip);
    let x = 0, y = 0, queued = false, on = false;
    const place = () => { queued = false; tip.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%) scale(${on ? 1 : .4})`; };
    document.addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      x = e.clientX; y = e.clientY;
      const over = !!e.target.closest?.('[data-full]') && !document.body.classList.contains('lightbox-open');
      if (over !== on) { on = over; tip.classList.toggle('is-on', on); }
      if (!queued) { queued = true; requestAnimationFrame(place); }
    }, { passive: true });
    document.addEventListener('pointerleave', () => { on = false; tip.classList.remove('is-on'); place(); });
  }
})();
