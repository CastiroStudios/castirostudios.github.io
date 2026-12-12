/* Castiro v3 scroll engine. One rAF loop, no libraries.
   Contract (see Redesign/SPEC-v3.md):
   - .scene[data-scene]  tall section; its first child .stage is sticky. Engine sets --p (0..1) on the scene:
                         0 when the scene top meets the viewport top, 1 when its bottom meets the viewport bottom.
   - [data-enter]        any element; engine sets --e (0..1) from the moment its top enters the viewport bottom
                         until its top reaches the viewport top. For parallax outside pinned scenes.
   - video[data-src]     src attached when within 1.5 screens, plays while visible, pauses otherwise. Always muted.
   - [data-full]         click opens the shared lightbox (#lightbox) with that full cut; data-title optional.
   - html.rm             set when prefers-reduced-motion: scenes collapse, --p and --e forced to 1 in CSS. */
(() => {
  const root = document.documentElement;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  root.classList.add('js');
  root.classList.toggle('rm', motion.matches);

  const scenes = [...document.querySelectorAll('.scene > .stage')];
  const enters = [...document.querySelectorAll('[data-enter]')];
  const clamp = v => v < 0 ? 0 : v > 1 ? 1 : v;
  let vh = innerHeight, ticking = false;

  const frame = () => {
    ticking = false;
    if (motion.matches) return;
    for (const stage of scenes) {
      const s = stage.parentElement;
      const r = s.getBoundingClientRect();
      if (r.bottom < -vh || r.top > vh * 2) continue;
      const span = r.height - stage.offsetHeight;
      const p = span > 0 ? (span + r.top < 1 ? 1 : clamp(-r.top / span)) : clamp(1 - r.top / vh);
      s.style.setProperty('--p', p.toFixed(4));
      s.classList.toggle('is-active', r.top <= 0 && r.bottom >= stage.offsetHeight);
    }
    for (const el of enters) {
      const r = el.getBoundingClientRect();
      if (r.bottom < -vh || r.top > vh * 2) continue;
      const remaining = root.scrollHeight - vh - scrollY;
      const travel = Math.min(vh, Math.max(1, vh - r.top + remaining));
      el.style.setProperty('--e', clamp((vh - r.top) / travel).toFixed(4));
    }
    document.dispatchEvent(new CustomEvent('scenes:frame'));
  };
  const request = () => { if (!ticking) { ticking = true; requestAnimationFrame(frame); } };
  addEventListener('scroll', request, { passive: true });
  addEventListener('resize', () => { vh = innerHeight; request(); });
  frame();

  // Lazy, visibility-driven muted videos.
  const vids = [...document.querySelectorAll('video[data-src]')];
  const visible = new Set();
  // phones get the lighter data-src-sm copy when one exists
  const small = matchMedia('(max-width: 700px)');
  const attach = video => { if (!video.hasAttribute('src')) video.src = (small.matches && video.dataset.srcSm) || video.dataset.src; };
  const syncVideo = video => {
    if (visible.has(video) && !motion.matches && !document.hidden && !document.body.classList.contains('lightbox-open')) {
      attach(video);
      video.play().catch(() => {});
    } else {
      video.pause();
    }
  };
  const syncVisible = () => visible.forEach(syncVideo);
  motion.addEventListener('change', () => {
    root.classList.toggle('rm', motion.matches);
    syncVisible();
    request();
  });
  document.addEventListener('visibilitychange', syncVisible);
  vids.forEach(v => { v.muted = true; v.playsInline = true; v.loop = true; });
  if ('IntersectionObserver' in window) {
    const near = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting && !motion.matches) attach(e.target);
    }), { rootMargin: '150% 0px' });
    const seen = new IntersectionObserver(es => es.forEach(e => {
      const v = e.target;
      if (e.isIntersecting && e.intersectionRatio > 0) visible.add(v);
      else visible.delete(v);
      syncVideo(v);
    }), { threshold: 0.01 });
    vids.forEach(v => { near.observe(v); seen.observe(v); });
  }

  // Shared lightbox.
  const box = document.getElementById('lightbox');
  if (box) {
    const video = box.querySelector('video');
    const title = box.querySelector('[data-lightbox-title]');
    const close = box.querySelector('[data-lightbox-close]');
    let opener = null;
    box.addEventListener('close', () => {
      video.pause(); video.removeAttribute('src'); video.load();
      document.body.classList.remove('lightbox-open');
      syncVisible();
      opener?.focus({ preventScroll: true });
      opener = null;
    });
    document.addEventListener('click', e => {
      const t = e.target.closest('[data-full]');
      if (!t) return;
      e.preventDefault();
      opener = t;
      video.src = t.dataset.full;
      video.classList.toggle('is-landscape', t.dataset.orient === 'landscape');
      if (title) title.textContent = t.dataset.title || '';
      box.showModal();
      document.body.classList.add('lightbox-open');
      syncVisible();
      close?.focus();
      video.play().catch(() => {});
    });
    close?.addEventListener('click', () => box.close());
    box.addEventListener('click', e => { if (e.target === box) box.close(); });
  }
})();
