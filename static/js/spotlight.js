(() => {
  'use strict';

  // Cursor spotlight for glossy boxes (see .spot in style.css).
  // Tracks the pointer per card and exposes it as --mx/--my; the ::before
  // overlay renders a static sheen plus a cursor-following accent glow.
  // Skipped entirely on touch devices (no cursor to follow — the CSS also
  // hides the overlay) and under prefers-reduced-motion.
  const mq = window.matchMedia ? window.matchMedia.bind(window) : null;
  const SEL = '.novel-card,.stack-card,.stat-card,.chapter-card,.grid-item,.terminal,.playlist,.code-block,.dict-result,nav.top,.section-heading,.section-badge,.page-header h2,.chapter-body';

  function init() {
    if (mq && mq('(hover: none), (pointer: coarse)').matches) return null;
    if (mq && mq('(prefers-reduced-motion: reduce)').matches) return null;

    const ac = new AbortController();
    const signal = ac.signal;
    let touching = null;

    document.querySelectorAll(SEL).forEach((el) => el.classList.add('spot'));

    function spotFrom(e) {
      const target = e.target;
      if (!target || !target.closest) return null;
      return target.closest('.spot');
    }

    function track(e, el) {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--mx', (e.clientX - r.left) + 'px');
      el.style.setProperty('--my', (e.clientY - r.top) + 'px');
    }

    document.addEventListener('pointermove', (e) => {
      const el = spotFrom(e);
      if (el) track(e, el);
    }, { signal });

    document.addEventListener('pointerdown', (e) => {
      const el = spotFrom(e);
      if (!el) return;
      track(e, el);
      el.classList.add('touching');
      touching = el;
    }, { signal });

    function release() {
      if (touching) touching.classList.remove('touching');
      touching = null;
    }

    document.addEventListener('pointerup', release, { signal });
    document.addEventListener('pointercancel', release, { signal });
    document.addEventListener('pointerout', (e) => {
      const el = spotFrom(e);
      if (!el) return;
      if (e.relatedTarget && el.contains(e.relatedTarget)) return;
      el.classList.remove('touching');
      if (touching === el) touching = null;
    }, { signal });

    return function destroy() {
      ac.abort();
      release();
    };
  }

  let cleanup = null;
  function start() {
    stop();
    cleanup = init();
  }
  function stop() {
    if (cleanup) {
      cleanup();
      cleanup = null;
    }
  }

  if (window.ViyogaPage) {
    window.ViyogaPage.register('spotlight', { init: start, destroy: stop });
  } else {
    start();
  }
})();
