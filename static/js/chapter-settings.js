/* Reading settings for phones.
   The site nav is hidden on chapter pages at <=768px, so the weight, size,
   typeface and colour controls live in a glass sheet here. Everything
   writes to the same storage keys the desktop buttons use and fires the same
   events the canvas layers listen for, which keeps a phone and a laptop on one
   set of preferences. */
(function() {
  var cleanup = null;

  function init() {
    var root = document.documentElement;
    var btn = document.getElementById('chapter-settings-btn');
    var panel = document.getElementById('chapter-settings');
    var scrim = document.getElementById('chapter-settings-scrim');
    if (!btn || !panel || !scrim) return null;

    var ac = new AbortController();
    var signal = ac.signal;
    var mq = window.matchMedia('(max-width: 768px)');
    var onChange = function() { if (!mq.matches) close(false); };

    var FONTS = ['maple', 'iosevka', 'pragmasevka', 'caelusevka'];
    var THEMES = (window.__THEMES__ && window.__THEMES__.length)
      ? window.__THEMES__.slice()
      : ['amber', 'zeel', 'safelight', 'tungsten', 'ocean', 'nyctrophilia', 'toxic', 'caelus'];
    var WEIGHTS = {
      regular: { weight: '400', stroke: '0.35px' },
      medium: { weight: '400', stroke: '0.7px' },
      bold: { weight: '700', stroke: '0px' }
    };

    var fontBtns = panel.querySelectorAll('[data-font-choice]');
    var themeBtns = panel.querySelectorAll('[data-theme-choice]');
    var weightBtns = panel.querySelectorAll('[data-weight-choice]');
    var sizeBtns = panel.querySelectorAll('[data-size-step]');
    var sizeOut = document.getElementById('cs-size-out');
    var head = panel.querySelector('.cs-head');
    var body = panel.querySelector('.cs-body');

    function store(key, value) {
      try { localStorage.setItem(key, String(value)); } catch (e) {}
    }
    function load(key) {
      try { return localStorage.getItem(key); } catch (e) { return null; }
    }

    /* ── Font ── */
    function paintFont(name) {
      for (var i = 0; i < fontBtns.length; i++) {
        fontBtns[i].setAttribute('aria-pressed', fontBtns[i].dataset.fontChoice === name ? 'true' : 'false');
      }
    }
    function setFont(name, announce) {
      if (FONTS.indexOf(name) < 0) name = 'iosevka';
      root.setAttribute('data-font', name);
      store('font', name);
      paintFont(name);
      if (announce) document.dispatchEvent(new Event('fontchange'));
    }

    /* ── Weight ──
       The faces ship 400 and 700 only. Regular keeps the hairline stroke the
       reading column has always used; Bold uses the real bold cut and drops
       the stroke so it does not over-thicken. */
    function paintWeight(name) {
      for (var i = 0; i < weightBtns.length; i++) {
        weightBtns[i].setAttribute('aria-pressed', weightBtns[i].dataset.weightChoice === name ? 'true' : 'false');
      }
    }
    function setWeight(name, announce) {
      if (!WEIGHTS[name]) name = 'regular';
      var face = WEIGHTS[name];
      root.style.setProperty('--read-weight', face.weight);
      root.style.setProperty('--read-stroke', face.stroke);
      store('rweight', name);
      paintWeight(name);
      if (announce) document.dispatchEvent(new Event('fontchange'));
    }

    /* ── Theme ── */
    function paintTheme(name) {
      for (var i = 0; i < themeBtns.length; i++) {
        themeBtns[i].setAttribute('aria-pressed', themeBtns[i].dataset.themeChoice === name ? 'true' : 'false');
      }
    }
    function setTheme(name, announce) {
      if (name === 'nyctophobia') name = 'nyctrophilia';
      if (THEMES.indexOf(name) < 0) name = 'nyctrophilia';
      (window.__themeSwap || function (fn) { fn(); })(function () {
        root.setAttribute('data-theme', name);
        store('theme', name);
        paintTheme(name);
        if (announce) document.dispatchEvent(new Event('themechange'));
      });
    }

    /* ── Size ──
       A stepper, not a rail: 5% steps, 48px targets, and a tabular readout.
       One CSS variable is scoped to the chapter column on phones. */
    var MIN = 85, MAX = 130, STEP = 5, DEF = 100;
    var size = parseInt(load('rsize'), 10);
    if (isNaN(size)) size = DEF;
    size = Math.min(MAX, Math.max(MIN, size));

    function paintSize() {
      root.style.setProperty('--read-scale', String(size / 100));
      if (sizeOut) sizeOut.textContent = size + '%';
      for (var i = 0; i < sizeBtns.length; i++) {
        var next = size + Number(sizeBtns[i].dataset.sizeStep);
        sizeBtns[i].disabled = next < MIN || next > MAX;
      }
    }
    function setSize(next) {
      next = Math.min(MAX, Math.max(MIN, Math.round(next / STEP) * STEP));
      if (next === size) return;
      size = next;
      store('rsize', size);
      paintSize();
    }

    /* ── Popup ── */
    function isOpen() { return panel.classList.contains('is-open'); }

    function open() {
      if (isOpen()) return;
      panel.classList.remove('is-dragging');
      panel.style.removeProperty('--cs-drag-y');
      panel.classList.add('is-open');
      scrim.classList.add('is-open');
      panel.setAttribute('aria-hidden', 'false');
      btn.setAttribute('aria-expanded', 'true');
      root.classList.add('settings-open');
      if (window.__lenis) window.__lenis.stop();
      panel.focus({ preventScroll: true });
      requestAnimationFrame(function() {
        if (isOpen()) panel.focus({ preventScroll: true });
      });
    }

    function close(returnFocus) {
      if (!isOpen()) return;
      drag = null;
      panel.classList.remove('is-dragging');
      panel.classList.remove('is-open');
      scrim.classList.remove('is-open');
      panel.setAttribute('aria-hidden', 'true');
      btn.setAttribute('aria-expanded', 'false');
      root.classList.remove('settings-open');
      panel.style.removeProperty('--cs-drag-y');
      if (window.__lenis) window.__lenis.start();
      if (returnFocus !== false) btn.focus({ preventScroll: true });
    }

    /* ── Sheet drag ──
       The header is always a handle. The body joins in only when it is
       scrolled to the top, so swiping the sheet down closes it without
       fighting normal scrolling. */
    var drag = null;
    var suppressClick = 0;

    function dragStart(y, x, source) {
      drag = { y: y, x: x, dy: 0, source: source, started: Date.now(), active: false };
    }

    function dragMove(y, x, ev) {
      if (!drag) return false;
      var dy = y - drag.y;
      var dx = x - drag.x;
      if (!drag.active) {
        if (dy < 8 || Math.abs(dx) > Math.abs(dy)) return false;
        drag.active = true;
        panel.classList.add('is-dragging');
      }
      if (ev && ev.cancelable) ev.preventDefault();
      panel.style.setProperty('--cs-drag-y', dy + 'px');
      drag.dy = dy;
      return true;
    }

    function dragEnd() {
      if (!drag) return;
      var wasActive = drag.active;
      var dy = drag.dy;
      var velocity = dy / Math.max(1, Date.now() - drag.started);
      drag = null;
      panel.classList.remove('is-dragging');
      if (!wasActive) return;
      suppressClick = Date.now() + 350;
      if (dy > 90 || (dy > 30 && velocity > 0.5)) {
        panel.style.setProperty('--cs-drag-y', '105%');
        window.setTimeout(function() {
          close();
          panel.style.removeProperty('--cs-drag-y');
        }, 300);
      } else {
        panel.style.setProperty('--cs-drag-y', '0px');
        window.setTimeout(function() {
          if (!drag) panel.style.removeProperty('--cs-drag-y');
        }, 300);
      }
    }

    function isInteractive(target) {
      return !!(target && target.closest && target.closest('button, a, input, [role="button"]'));
    }

    if (head) {
      head.addEventListener('pointerdown', function(e) {
        if (!isOpen() || e.button !== 0 || isInteractive(e.target)) return;
        dragStart(e.clientY, e.clientX, 'head');
        try { head.setPointerCapture(e.pointerId); } catch (err) {}
      }, { signal: signal });

      head.addEventListener('pointermove', function(e) {
        if (!drag || drag.source !== 'head') return;
        dragMove(e.clientY, e.clientX, e);
      }, { signal: signal });

      head.addEventListener('pointerup', function(e) {
        if (!drag || drag.source !== 'head') return;
        dragEnd();
        try { head.releasePointerCapture(e.pointerId); } catch (err) {}
      }, { signal: signal });

      head.addEventListener('pointercancel', function() {
        if (!drag || drag.source !== 'head') return;
        dragEnd();
      }, { signal: signal });
    }

    if (body) {
      body.addEventListener('touchstart', function(e) {
        if (!isOpen() || e.touches.length !== 1 || body.scrollTop > 0 || isInteractive(e.target)) return;
        dragStart(e.touches[0].clientY, e.touches[0].clientX, 'body');
      }, { passive: true, signal: signal });

      body.addEventListener('touchmove', function(e) {
        if (!drag || drag.source !== 'body' || e.touches.length !== 1) return;
        var y = e.touches[0].clientY;
        if (body.scrollTop > 0 || y < drag.y - 8) { drag = null; return; }
        dragMove(y, e.touches[0].clientX, e);
      }, { passive: false, signal: signal });

      body.addEventListener('touchend', function() {
        if (!drag || drag.source !== 'body') return;
        dragEnd();
      }, { passive: true, signal: signal });

      body.addEventListener('touchcancel', function() {
        if (!drag || drag.source !== 'body') return;
        dragEnd();
      }, { passive: true, signal: signal });
    }

    panel.addEventListener('click', function(e) {
      if (Date.now() < suppressClick) {
        e.preventDefault();
        e.stopPropagation();
      }
    }, { capture: true, signal: signal });

    setFont(root.getAttribute('data-font') || load('font') || 'iosevka', false);
    setTheme(root.getAttribute('data-theme') || load('theme') || 'nyctrophilia', false);
    setWeight(load('rweight') || 'regular', false);
    paintSize();

    btn.addEventListener('click', function(e) {
      e.stopPropagation();
      if (isOpen()) close(); else open();
    }, { signal: signal });

    scrim.addEventListener('click', function() { close(); }, { signal: signal });

    document.addEventListener('keydown', function(e) {
      if (e.key === 'Escape' && isOpen()) {
        close();
      }
    }, { signal: signal });

    panel.addEventListener('keydown', function(e) {
      if (e.key !== 'Tab' || !isOpen()) return;
      var focusable = panel.querySelectorAll('button, input, [href], [tabindex]:not([tabindex="-1"])');
      if (!focusable.length) return;
      var first = focusable[0];
      var last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }, { signal: signal });

    for (var i = 0; i < weightBtns.length; i++) {
      weightBtns[i].addEventListener('click', function() {
        setWeight(this.dataset.weightChoice, true);
      }, { signal: signal });
    }
    for (var j = 0; j < sizeBtns.length; j++) {
      sizeBtns[j].addEventListener('click', function() {
        setSize(size + Number(this.dataset.sizeStep));
      }, { signal: signal });
    }
    for (var k = 0; k < fontBtns.length; k++) {
      fontBtns[k].addEventListener('click', function() {
        setFont(this.dataset.fontChoice, true);
      }, { signal: signal });
    }
    for (var l = 0; l < themeBtns.length; l++) {
      themeBtns[l].addEventListener('click', function() {
        setTheme(this.dataset.themeChoice, true);
      }, { signal: signal });
    }
    window.addEventListener('pagehide', function() { close(false); }, { signal: signal });

    // Desktop never shows the popup; if a resize crosses the breakpoint with it
    // open, drop the state so the hidden markup cannot trap focus.
    if (mq.addEventListener) mq.addEventListener('change', onChange, { signal: signal });
    else if (mq.addListener) mq.addListener(onChange);

    return function destroy() {
      close(false);
      if (mq.removeEventListener) mq.removeEventListener('change', onChange);
      else if (mq.removeListener) mq.removeListener('change', onChange);
      root.classList.remove('settings-open');
      ac.abort();
    };
  }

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
    window.ViyogaPage.register('chapter-settings', { init: start, destroy: stop });
  } else {
    start();
  }
})();
