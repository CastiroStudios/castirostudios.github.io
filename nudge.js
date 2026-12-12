(() => {
  const storageKey = 'castiro-scroll-nudge-complete';
  const idleDelay = 10000;
  const visibleDuration = 6000;
  const textField = 'textarea, input:not([type=button], [type=checkbox], [type=color], [type=file], [type=hidden], [type=image], [type=radio], [type=range], [type=reset], [type=submit]), [role="textbox"]';

  function init() {
    let completed = false;
    try { completed = sessionStorage.getItem(storageKey) === '1'; }
    catch { /* Keep the completion flag in memory if storage is unavailable. */ }
    if (completed) return;

    const root = document.documentElement;
    const body = document.body;
    const banner = document.getElementById('cookie-consent');
    const loader = document.querySelector('#loader, .loader');
    const note = document.createElement('div');
    note.className = 'scroll-nudge mono';
    note.setAttribute('role', 'status');
    note.setAttribute('aria-live', 'polite');
    body.append(note);

    let idleTimer;
    let dismissTimer;
    let appearances = 0;
    // page size cached: reading scrollHeight on every scroll event forced a layout per event on phones
    let scrollRange = 0, viewHeight = 0;
    function measure() {
      scrollRange = root.scrollHeight - root.clientHeight;
      viewHeight = root.clientHeight;
    }

    function dismiss() {
      clearTimeout(dismissTimer);
      note.classList.remove('is-visible');
      note.textContent = '';
    }

    function canShow() {
      const position = window.scrollY;
      if (!completed && scrollRange > 0 && position > scrollRange * 0.85) {
        completed = true;
        try { sessionStorage.setItem(storageKey, '1'); }
        catch { /* The in-memory flag still applies to this page load. */ }
      }

      const focused = document.activeElement;
      return !completed && appearances < 2 && !loader?.isConnected &&
        !document.hidden && !body.classList.contains('lightbox-open') &&
        (!banner || banner.hidden) && scrollRange - position > viewHeight &&
        !focused?.isContentEditable && !focused?.closest(textField);
    }

    function show() {
      measure();
      if (!canShow()) return;
      const behindNote = document.elementFromPoint(root.clientWidth / 2, root.clientHeight - 36);
      note.classList.toggle('on-grey-section', Boolean(behindNote?.closest('.on-grey')));
      note.textContent = "Keep scrolling, there's more below";
      note.classList.add('is-visible');
      appearances++;
      dismissTimer = setTimeout(dismiss, visibleDuration);
    }

    function restart() {
      clearTimeout(idleTimer);
      dismiss();
      if (canShow()) idleTimer = setTimeout(show, idleDelay);
    }

    measure();
    window.addEventListener('resize', measure, { capture: true, passive: true });
    for (const event of ['scroll', 'wheel', 'touchstart', 'touchmove', 'keydown', 'click', 'resize']) {
      window.addEventListener(event, restart, { capture: true, passive: true });
    }
    document.addEventListener('visibilitychange', restart);
    document.addEventListener('focusin', restart);
    document.addEventListener('focusout', () => queueMicrotask(restart));

    const overlays = new MutationObserver(restart);
    overlays.observe(body, { attributes: true, attributeFilter: ['class'] });
    if (banner) overlays.observe(banner, { attributes: true, attributeFilter: ['hidden'] });

    if (loader?.isConnected) {
      const loading = new MutationObserver(() => {
        if (loader.isConnected) return;
        loading.disconnect();
        restart();
      });
      loading.observe(body, { childList: true, subtree: true });
    }
    restart();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
