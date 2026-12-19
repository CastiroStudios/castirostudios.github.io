/* Castiro v3 scroll engine. One rAF loop, no libraries.
   Contract (see Redesign/SPEC-v3.md):
   - .scene[data-scene]  tall section; its first child .stage is sticky. Engine sets --p (0..1) on the scene:
                         0 when the scene top meets the viewport top, 1 when its bottom meets the viewport bottom.
   - [data-enter]        any element; engine sets --e (0..1) from the moment its top enters the viewport bottom
                         until its top reaches the viewport top. For parallax outside pinned scenes.
   - video[data-src]     src attached when within 1.5 screens, plays while visible, pauses otherwise. Always muted.
   - [data-full]         click opens the shared lightbox (#lightbox) with that full cut; data-title optional.
   - html.rm             set only for prefers-reduced-motion: scenes collapse, --p and --e forced to 1 in CSS.
   Phones/touch (lite) keep the animations; at most LITE_VIDEOS videos play at once. */
(() => {
  const root = document.documentElement;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  // phones and touch screens keep every scroll animation but get a cheaper frame: only scenes near the screen are
  // updated and few videos decode at once. Only prefers-reduced-motion gets the static layout.
  const lite = matchMedia('(max-width: 820px), (pointer: coarse)');
  const LITE_VIDEOS = 5;
  const still = () => motion.matches;
  root.classList.add('js');
  root.classList.toggle('rm', still());

  const scenes = [...document.querySelectorAll('.scene > .stage')];
  const enters = [...document.querySelectorAll('[data-enter]')];
  const clamp = v => v < 0 ? 0 : v > 1 ? 1 : v;
  let vh = innerHeight, ticking = false;

  // an unchanged custom property still invalidates the whole subtree's style, so only write real changes
  const set = (el, name, value) => { if (el.style.getPropertyValue(name) !== value) el.style.setProperty(name, value); };
  const near = r => lite.matches ? !(r.bottom < -vh * .5 || r.top > vh * 1.5) : !(r.bottom < -vh || r.top > vh * 2);
  const frame = () => {
    ticking = false;
    if (still()) return;
    // read all geometry first, then write: interleaving forced a style + layout pass per scene on phones
    const sceneReads = [], enterReads = [];
    for (const stage of scenes) {
      const r = stage.parentElement.getBoundingClientRect();
      if (near(r)) sceneReads.push([stage, r, stage.offsetHeight]);
    }
    for (const el of enters) {
      const r = el.getBoundingClientRect();
      if (near(r)) enterReads.push([el, r]);
    }
    const remaining = enterReads.length ? root.scrollHeight - vh - scrollY : 0;
    for (const [stage, r, sh] of sceneReads) {
      const s = stage.parentElement;
      const span = r.height - sh;
      const p = span > 0 ? (span + r.top < 1 ? 1 : clamp(-r.top / span)) : clamp(1 - r.top / vh);
      set(s, '--p', p.toFixed(4));
      s.classList.toggle('is-active', r.top <= 0 && r.bottom >= sh);
    }
    for (const [el, r] of enterReads) {
      const travel = Math.min(vh, Math.max(1, vh - r.top + remaining));
      set(el, '--e', clamp((vh - r.top) / travel).toFixed(4));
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
  // plays visible videos in page order; lite caps how many decode at once
  const syncVisible = () => {
    let slots = lite.matches ? LITE_VIDEOS : Infinity;
    const allowed = !motion.matches && !document.hidden && !document.body.classList.contains('lightbox-open');
    for (const video of vids) {
      if (allowed && visible.has(video) && slots-- > 0) {
        attach(video);
        video.play().catch(() => {});
      } else if (!video.paused) {
        video.pause();
      }
    }
  };
  const restyle = () => {
    root.classList.toggle('rm', still());
    syncVisible();
    request();
  };
  motion.addEventListener('change', restyle);
  lite.addEventListener('change', restyle);
  document.addEventListener('visibilitychange', syncVisible);
  vids.forEach(v => { v.muted = true; v.playsInline = true; v.loop = true; });
  if ('IntersectionObserver' in window) {
    const near = new IntersectionObserver(es => es.forEach(e => {
      // lite attaches on play instead: preloading every nearby video is what it can't afford
      if (e.isIntersecting && !still() && !lite.matches) attach(e.target);
    }), { rootMargin: '150% 0px' });
    const seen = new IntersectionObserver(es => {
      for (const e of es) {
        if (e.isIntersecting && e.intersectionRatio > 0) visible.add(e.target);
        else visible.delete(e.target);
      }
      syncVisible();
    }, { threshold: 0.01 });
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
