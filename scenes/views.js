(() => {
  const scene = document.querySelector('[data-scene="views"]');
  const count = scene?.querySelector('[data-views-count]');
  if (!count) return;

  const update = () => {
    const raw = parseFloat(getComputedStyle(scene).getPropertyValue('--p'));
    const progress = Number.isFinite(raw) ? Math.max(0, Math.min(1, raw)) : 1;
    const value = String(Math.floor(progress * 10));
    if (count.textContent !== value) count.textContent = value;
  };

  document.addEventListener('scenes:frame', update);
  update();
})();
