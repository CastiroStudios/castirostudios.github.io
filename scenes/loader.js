(() => {
  'use strict';
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const select = (s, scope = document) => scope.querySelector(s);
  const selectAll = (s, scope = document) => [...scope.querySelectorAll(s)];
  function startLoader() {
    const loader = select('.loader');
    if (!loader) return;

    const grid = select('.loader-grid', loader);
    if (motion.matches || !grid) {
      loader.remove();
      return;
    }

    const count = select('#load-count', loader);
    const markedPixels = selectAll('span[data-pixel]', grid);
    const pixels = markedPixels.length ? markedPixels : selectAll('span', grid);
    for (let index = pixels.length - 1; index > 0; index--) {
      const other = Math.floor(Math.random() * (index + 1));
      [pixels[index], pixels[other]] = [pixels[other], pixels[index]];
    }
    pixels.forEach(pixel => { pixel.style.visibility = 'hidden'; });
    loader.hidden = false;

    const pageLoaded = document.readyState === 'complete'
      ? Promise.resolve()
      : new Promise(resolve => window.addEventListener('load', resolve, { once: true }));
    const posters = selectAll('.hero video').filter(video => video.offsetParent).map(video => {
      const poster = new Image();
      poster.src = video.poster || video.dataset.poster;
      return poster.decode();
    });
    const ready = Promise.allSettled([pageLoaded, ...posters]);
    const wipeDuration = 320;
    const buildDuration = 1100;
    const start = performance.now();
    let loaded = false;
    let shown = 0;
    let progress = 0;
    let frame;
    let wiping = false;

    function draw(percent) {
      if (count) count.textContent = `${String(percent).padStart(2, '0')}%`;
      const visible = Math.floor(pixels.length * percent / 100);
      while (shown < visible) pixels[shown++].style.visibility = '';
    }

    function remove() {
      cancelAnimationFrame(frame);
      clearTimeout(wipeTimer);
      clearTimeout(deadline);
      motion.removeEventListener('change', skipIfReduced);
      loader.remove();
    }

    function wipe() {
      if (wiping) return;
      wiping = true;
      cancelAnimationFrame(frame);
      draw(100);
      if (!loader.animate) {
        remove();
        return;
      }
      const animation = loader.animate([
        { clipPath: 'inset(0 0 0 0)' },
        { clipPath: 'inset(0 0 100% 0)' }
      ], { duration: wipeDuration, easing: 'ease-in-out', fill: 'forwards' });
      animation.addEventListener('finish', remove, { once: true });
    }

    function skipIfReduced() {
      if (motion.matches) remove();
    }

    function update(now) {
      progress = Math.min(loaded ? 100 : 94, Math.floor((now - start) * 100 / buildDuration));
      draw(progress);
      if (progress === 100) wipe();
      else frame = requestAnimationFrame(update);
    }

    ready.then(() => { loaded = true; });
    draw(0);
    const wipeTimer = setTimeout(wipe, 2500 - wipeDuration);
    const deadline = setTimeout(remove, 2500);
    motion.addEventListener('change', skipIfReduced);
    frame = requestAnimationFrame(update);
  }  startLoader();
})();
