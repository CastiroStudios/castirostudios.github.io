(() => {
  const scene = document.querySelector('[data-scene="views"]');
  const count = scene?.querySelector('[data-views-count]');
  if (!count) return;
  const spiral = scene.querySelector('.views-spiral');
  const reels = [...spiral.querySelectorAll('.reel')];

  // Same geometry as the fallback rules in views.css, computed here so scroll frames don't re-resolve trig var chains.
  const lite = matchMedia('(max-width: 820px), (pointer: coarse)');
  let unit = 0, lastDrift = -1;
  const size = () => {
    unit = spiral.offsetWidth / 100;
    for (const reel of reels) {
      const t = parseFloat(reel.style.getPropertyValue('--i')) / 21;
      const h = unit * (3 + 18 * (.3 * t + .7 * t * t));
      reel.style.width = `${h * 9 / 16}px`;
      reel.style.height = `${h}px`;
      reel.style.borderRadius = `${Math.min(14, Math.max(2, h * .08))}px`;
    }
    lastDrift = -1;
  };
  const place = drift => {
    if (drift === lastDrift) return;
    lastDrift = drift;
    for (const reel of reels) {
      const i = parseFloat(reel.style.getPropertyValue('--i')), t = i / 21;
      const r = unit * (14 + 24.5 * t + (1.5 + 1.5 * t) * drift);
      const deg = -150 + i * 30.5, rad = deg * Math.PI / 180;
      reel.style.transform = `translate(${(Math.cos(rad) * r).toFixed(2)}px, ${(Math.sin(rad) * r).toFixed(2)}px) rotate(${deg - 6}deg)`;
    }
  };

  const update = () => {
    // inline value the engine wrote; the static layout (html.rm) means finished, matching the CSS --p: 1
    const raw = document.documentElement.classList.contains('rm') ? 1 : scene.sceneP;
    const progress = Number.isFinite(raw) ? Math.max(0, Math.min(1, raw)) : 1;
    const value = String(Math.floor(progress * 10));
    if (count.textContent !== value) count.textContent = value;
    // phones: the ring turns as one layer, its reels keep their finished places
    place(lite.matches ? 1 : Math.round(Math.max(0, Math.min(1, (progress - .55) / .45)) * 1000) / 1000);
  };

  spiral.classList.add('views-js');
  new ResizeObserver(() => { size(); update(); }).observe(spiral);
  document.addEventListener('scenes:frame', update);
  size(); update();
})();
