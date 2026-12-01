(function () {
  'use strict';

  var clockTimer = null;
  var typeRaf = null;
  var typeResize = null;
  var typeFallback = null;
  var typeRun = 0;

  function stopTypewriter() {
    typeRun++;
    if (typeRaf) {
      cancelAnimationFrame(typeRaf);
      typeRaf = null;
    }
    if (typeResize) {
      window.removeEventListener('resize', typeResize);
      typeResize = null;
    }
    if (typeFallback) {
      clearTimeout(typeFallback);
      typeFallback = null;
    }
    document.documentElement.classList.remove('is-typing');
    var wrap = document.querySelector('.typewriter-wrap.is-typing');
    if (wrap) wrap.classList.remove('is-typing');
  }

  function stop() {
    if (clockTimer) {
      clearInterval(clockTimer);
      clockTimer = null;
    }
    stopTypewriter();
  }

  function startClock() {
    var clock = document.getElementById('live-clock');
    var date = document.getElementById('live-date');
    if (!clock) return;

    function tick() {
      var d = new Date();
      var opts = { timeZone: 'Asia/Kolkata', hour12: false };
      clock.textContent = d.toLocaleTimeString('en-US', opts);
      if (date) {
        date.textContent = d.toLocaleDateString('en-US', {
          timeZone: 'Asia/Kolkata',
          weekday: 'long',
          year: 'numeric',
          month: 'long',
          day: 'numeric'
        });
      }
    }

    tick();
    clockTimer = setInterval(tick, 1000);
  }

  function startTypewriter() {
    var tw = document.getElementById('typewriter');
    var cursor = document.getElementById('cursor');
    var tag = document.querySelector('.tagline');
    if (!tw || !tag) return;

    var wrap = tw.parentElement;
    while (wrap && !wrap.classList.contains('typewriter-wrap')) wrap = wrap.parentElement;
    if (!wrap) wrap = tw.parentElement || tag;

    var chars = Array.from(tw.dataset.text || '');
    var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var row = document.getElementById('cursor-row');
    var run = ++typeRun;

    function moveCursorBelow() {
      if (cursor) {
        cursor.style.transform = '';
        cursor.classList.add('below');
        if (row) row.appendChild(cursor);
      }
      wrap.classList.remove('is-typing');
      document.documentElement.classList.remove('is-typing');
    }

    if (reduceMotion || chars.length === 0) {
      tw.textContent = chars.join('');
      moveCursorBelow();
      return;
    }

    if (cursor) {
      if (cursor.parentNode !== wrap) wrap.appendChild(cursor);
      cursor.classList.remove('below');
      cursor.style.transform = 'translate3d(0, -50%, 0)';
    }

    var msPerChar = 45;
    var fadeMs = 120;
    var spans = [];
    var positions = [];
    var revealed = 0;
    var start = 0;
    var lastFrame = 0;
    var cursorX = 0;
    var targetX = 0;
    var finished = false;

    tw.textContent = '';
    var frag = document.createDocumentFragment();
    for (var c = 0; c < chars.length; c++) {
      var span = document.createElement('span');
      span.className = 'tw-char';
      span.textContent = chars[c];
      frag.appendChild(span);
      spans.push(span);
    }
    tw.appendChild(frag);

    wrap.classList.add('is-typing');
    document.documentElement.classList.add('is-typing');

    function measure() {
      positions.length = 0;
      for (var k = 0; k < spans.length; k++) {
        positions.push(spans[k].offsetLeft + spans[k].offsetWidth);
      }
    }

    function placeCursor(count) {
      targetX = count ? (positions[count - 1] || 0) : 0;
    }

    function reveal(count) {
      var changed = false;
      for (var j = revealed; j < count; j++) {
        spans[j].classList.add('is-on');
        changed = true;
      }
      if (changed) {
        revealed = count;
        placeCursor(count);
      }
    }

    function finish() {
      if (finished || run !== typeRun) return;
      finished = true;
      if (typeRaf) {
        cancelAnimationFrame(typeRaf);
        typeRaf = null;
      }
      if (typeResize) {
        window.removeEventListener('resize', typeResize);
        typeResize = null;
      }
      if (typeFallback) {
        clearTimeout(typeFallback);
        typeFallback = null;
      }
      if (revealed < chars.length) reveal(chars.length);
      moveCursorBelow();
    }

    function tick(now) {
      if (run !== typeRun) return;
      if (!start) {
        start = now;
        lastFrame = now;
      }
      var dt = now - lastFrame;
      lastFrame = now;
      var elapsed = now - start;
      var target = Math.min(chars.length, Math.floor(elapsed / msPerChar) + 1);
      if (target > revealed) reveal(target);
      if (cursor && cursor.parentNode === wrap) {
        var alpha = 1 - Math.exp(-dt / 45);
        cursorX += (targetX - cursorX) * alpha;
        if (Math.abs(targetX - cursorX) < 0.05) cursorX = targetX;
        cursor.style.transform = 'translate3d(' + cursorX.toFixed(2) + 'px, -50%, 0)';
      }
      if (elapsed >= (chars.length - 1) * msPerChar + fadeMs) {
        finish();
        return;
      }
      typeRaf = requestAnimationFrame(tick);
    }

    measure();

    typeResize = function () {
      measure();
      if (revealed) placeCursor(revealed);
    };
    window.addEventListener('resize', typeResize, { passive: true });

    typeFallback = setTimeout(function () {
      if (run === typeRun) finish();
    }, (chars.length - 1) * msPerChar + fadeMs + 250);

    if (document.fonts && document.fonts.ready && document.fonts.ready.then) {
      document.fonts.ready.then(function () {
        if (run !== typeRun) return;
        measure();
        if (revealed && cursor && cursor.parentNode === wrap) placeCursor(revealed);
      });
    }

    typeRaf = requestAnimationFrame(tick);
  }

  function init() {
    stop();
    startClock();
    startTypewriter();
  }

  if (window.ViyogaPage) {
    window.ViyogaPage.register('home', { init: init, destroy: stop });
  } else {
    init();
  }
})();
