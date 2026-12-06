/* ============================================================
   moom.design — shared motion & generative art
   ============================================================ */
(function () {
  'use strict';

  var REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var EASE = 'cubic-bezier(0.16,1,0.3,1)';

  /* ---------------------------------------------------------
     Generative art — deterministic canvas visuals so every
     former "image slot" renders a real, on-brand visual.
     Usage: <div class="art" data-art="seed" data-palette="fire"></div>
     --------------------------------------------------------- */

  function hashSeed(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  var PALETTES = {
    fire:   { bg: ['#1a0f08', '#3d1a08'], blobs: ['#FF7A1A', '#FFB020', '#FFD84D', '#F94F1E'], line: '#FFD84D' },
    gold:   { bg: ['#241d08', '#4a3a10'], blobs: ['#E4C626', '#C9A24B', '#F6F2EC', '#B96A3C'], line: '#E4C626' },
    terra:  { bg: ['#2b150c', '#B96A3C'], blobs: ['#B96A3C', '#E8A06C', '#F6F2EC', '#7a3c1e'], line: '#F6F2EC' },
    mauve:  { bg: ['#241a1e', '#5c3a44'], blobs: ['#B98088', '#E3B7BE', '#F6F2EC', '#7a4a56'], line: '#E3B7BE' },
    slate:  { bg: ['#141821', '#2c3document550'], blobs: ['#4C5C7D', '#8FA3CC', '#C9D3E8', '#14141A'], line: '#C9D3E8' },
    forest: { bg: ['#12211a', '#2c4a38'], blobs: ['#5C7A5A', '#9CC49A', '#DCEBD8', '#1F6F5C'], line: '#DCEBD8' },
    cream:  { bg: ['#E5E0D8', '#F6F2EC'], blobs: ['#C9A24B', '#B96A3C', '#B98088', '#4C5C7D'], line: '#14141A' },
    ink:    { bg: ['#0c0c11', '#1E1E26'], blobs: ['#FFB020', '#4C5C7D', '#B98088', '#F6F2EC'], line: '#FFB020' }
  };
  // (fix a typo guard)
  PALETTES.slate.bg = ['#141821', '#2c3550'];

  function drawArt(canvas, seedStr, paletteName, variant) {
    var rng = mulberry32(hashSeed(seedStr));
    var pal = PALETTES[paletteName] || PALETTES.fire;
    var w = canvas.width = canvas.offsetWidth * 2 || 800;
    var h = canvas.height = canvas.offsetHeight * 2 || 800;
    var ctx = canvas.getContext('2d');

    // background gradient
    var g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, pal.bg[0]);
    g.addColorStop(1, pal.bg[1]);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);

    // soft blobs
    var nBlobs = 4 + Math.floor(rng() * 3);
    for (var i = 0; i < nBlobs; i++) {
      var cx = rng() * w, cy = rng() * h;
      var r = (0.25 + rng() * 0.5) * Math.max(w, h);
      var rg = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      var col = pal.blobs[Math.floor(rng() * pal.blobs.length)];
      rg.addColorStop(0, col);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.5 + rng() * 0.35;
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.globalAlpha = 1;

    // structural lines / arcs
    ctx.strokeStyle = pal.line;
    ctx.globalAlpha = 0.5;
    var nLines = 2 + Math.floor(rng() * 3);
    for (var j = 0; j < nLines; j++) {
      ctx.lineWidth = 2 + rng() * 6;
      ctx.beginPath();
      if (rng() > 0.5) {
        var ax = rng() * w, ay = rng() * h, ar = (0.2 + rng() * 0.6) * Math.max(w, h);
        ctx.arc(ax, ay, ar, rng() * Math.PI * 2, rng() * Math.PI * 2 + 1 + rng() * 3);
      } else {
        ctx.moveTo(rng() * w, rng() * h);
        ctx.bezierCurveTo(rng() * w, rng() * h, rng() * w, rng() * h, rng() * w, rng() * h);
      }
      ctx.stroke();
    }

    // dot-grid accent
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = pal.line;
    var gx = rng() * w * 0.6, gy = rng() * h * 0.6, step = 26 + rng() * 30;
    for (var x = gx; x < gx + step * 6; x += step) {
      for (var y = gy; y < gy + step * 6; y += step) {
        ctx.beginPath();
        ctx.arc(x, y, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // grain
    ctx.globalAlpha = 0.07;
    var grain = 900;
    for (var k = 0; k < grain; k++) {
      ctx.fillStyle = rng() > 0.5 ? '#000' : '#fff';
      ctx.fillRect(rng() * w, rng() * h, 2, 2);
    }
    ctx.globalAlpha = 1;
  }

  function initArt(root) {
    (root || document).querySelectorAll('.art[data-art]').forEach(function (el) {
      if (el.dataset.artDone) return;
      el.dataset.artDone = '1';
      var canvas = document.createElement('canvas');
      el.appendChild(canvas);
      var render = function () {
        drawArt(canvas, el.dataset.art, el.dataset.palette || 'fire');
      };
      render();
      var ro = new ResizeObserver(function () { render(); });
      ro.observe(el);
    });
  }

  /* ---------------------------------------------------------
     Header shrink
     --------------------------------------------------------- */
  function initHeader() {
    var header = document.querySelector('.site-header');
    if (!header) return;
    var themed = Array.prototype.slice.call(document.querySelectorAll('[data-theme]'));
    var BAND = 70; // y-position just under the fixed header
    var onScroll = function () {
      header.classList.toggle('is-scrolled', window.scrollY > 24);
      if (!themed.length) return;
      var mode = 'dark';
      for (var i = 0; i < themed.length; i++) {
        var r = themed[i].getBoundingClientRect();
        if (r.top <= BAND && r.bottom > BAND) { mode = themed[i].getAttribute('data-theme'); break; }
      }
      header.classList.toggle('on-light', mode === 'light');
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    onScroll();
  }

  /* ---------------------------------------------------------
     Scroll reveals — staggered by sibling position
     --------------------------------------------------------- */
  function initReveals() {
    if (REDUCED) {
      document.querySelectorAll('[data-reveal]').forEach(function (el) { el.classList.add('is-in'); });
      document.querySelectorAll('.mask-line').forEach(function (el) { el.classList.add('is-in'); });
      return;
    }
    var revealIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var el = entry.target;
        var sibs = Array.prototype.filter.call(el.parentElement ? el.parentElement.children : [el], function (n) {
          return n.hasAttribute && n.hasAttribute('data-reveal');
        });
        var i = Math.max(sibs.indexOf(el), 0);
        el.style.animationDelay = Math.min(i, 5) * 0.09 + 's';
        el.classList.add('is-in');
        revealIO.unobserve(el);
      });
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.08 });

    var maskIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var el = entry.target;
        var group = el.parentElement ? el.parentElement.querySelectorAll('.mask-line') : [el];
        var i = Array.prototype.indexOf.call(group, el);
        var inner = el.querySelector('.mask-inner');
        if (inner) inner.style.animationDelay = Math.max(i, 0) * 0.085 + 's';
        el.classList.add('is-in');
        maskIO.unobserve(el);
      });
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.1 });

    document.querySelectorAll('[data-reveal]').forEach(function (el) { revealIO.observe(el); });
    document.querySelectorAll('.mask-line').forEach(function (el) { maskIO.observe(el); });
  }

  /* ---------------------------------------------------------
     Parallax — gentle counter-drift based on viewport centre
     --------------------------------------------------------- */
  function initParallax() {
    if (REDUCED) return;
    var els = Array.prototype.slice.call(document.querySelectorAll('[data-parallax]'));
    if (!els.length) return;
    var queued = false;
    var apply = function () {
      queued = false;
      var vh = window.innerHeight;
      els.forEach(function (el) {
        var r = el.getBoundingClientRect();
        if (r.bottom < -200 || r.top > vh + 200) return;
        var amt = parseFloat(el.getAttribute('data-parallax')) || 0.05;
        var off = (r.top + r.height / 2 - vh / 2) * amt;
        // preserve hover scale: write parallax to a wrapper variable
        el.style.setProperty('--py', off.toFixed(2) + 'px');
        el.style.translate = '0 ' + off.toFixed(2) + 'px';
      });
    };
    var onScroll = function () {
      if (queued) return;
      queued = true;
      requestAnimationFrame(apply);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    apply();
  }

  /* ---------------------------------------------------------
     Custom cursor bubble (e.g. "View" over the work grid)
     --------------------------------------------------------- */
  function initCursorBubble() {
    if (REDUCED || window.matchMedia('(pointer: coarse)').matches) return;
    var zone = document.querySelector('[data-cursor-zone]');
    if (!zone) return;
    var bubble = document.createElement('div');
    bubble.className = 'cursor-bubble';
    bubble.textContent = zone.getAttribute('data-cursor-label') || 'View';
    document.body.appendChild(bubble);

    var x = 0, y = 0, tx = 0, ty = 0, active = false, raf = null, scale = 0.4;
    var loop = function () {
      x += (tx - x) * 0.16;
      y += (ty - y) * 0.16;
      scale += ((active ? 1 : 0.4) - scale) * 0.18;
      bubble.style.transform = 'translate(' + x + 'px,' + y + 'px) translate(-50%,-50%) scale(' + scale.toFixed(3) + ')';
      raf = (active || Math.abs(tx - x) > 0.5 || Math.abs(scale - (active ? 1 : 0.4)) > 0.01)
        ? requestAnimationFrame(loop) : null;
    };
    zone.addEventListener('pointermove', function (e) {
      tx = e.clientX; ty = e.clientY;
      if (!raf) { x = tx; y = ty; raf = requestAnimationFrame(loop); }
    });
    zone.addEventListener('pointerenter', function () {
      active = true; bubble.style.opacity = '1';
      if (!raf) raf = requestAnimationFrame(loop);
    });
    zone.addEventListener('pointerleave', function () { active = false; bubble.style.opacity = '0'; });
  }

  /* ---------------------------------------------------------
     Magnetic buttons
     --------------------------------------------------------- */
  function initMagnetic() {
    if (REDUCED || window.matchMedia('(pointer: coarse)').matches) return;
    document.querySelectorAll('[data-magnetic]').forEach(function (el) {
      var strength = parseFloat(el.getAttribute('data-magnetic')) || 0.3;
      el.addEventListener('pointermove', function (e) {
        var r = el.getBoundingClientRect();
        var dx = e.clientX - (r.left + r.width / 2);
        var dy = e.clientY - (r.top + r.height / 2);
        el.style.transition = 'transform 0.1s linear';
        el.style.transform = 'translate(' + dx * strength + 'px,' + dy * strength + 'px)';
      });
      el.addEventListener('pointerleave', function () {
        el.style.transition = 'transform 0.5s ' + EASE;
        el.style.transform = 'translate(0,0)';
      });
    });
  }

  /* ---------------------------------------------------------
     Capabilities — expanding rows + cursor-following preview
     --------------------------------------------------------- */
  function initCapabilities() {
    var list = document.querySelector('.cap-list');
    if (!list) return;
    var rows = Array.prototype.slice.call(list.querySelectorAll('.cap-row'));

    rows.forEach(function (row) {
      row.addEventListener('click', function () {
        var open = row.classList.contains('is-open');
        rows.forEach(function (r) { r.classList.remove('is-open'); });
        if (!open) row.classList.add('is-open');
      });
    });

    if (REDUCED || window.matchMedia('(pointer: coarse)').matches) return;

    // floating preview
    var preview = document.createElement('div');
    preview.className = 'cap-preview';
    var canvas = document.createElement('canvas');
    canvas.width = 640; canvas.height = 440;
    preview.appendChild(canvas);
    document.body.appendChild(preview);

    var x = 0, y = 0, tx = 0, ty = 0, scale = 0.6, raf = null, on = false;
    var loop = function () {
      x += (tx - x) * 0.12;
      y += (ty - y) * 0.12;
      scale += ((on ? 1 : 0.6) - scale) * 0.14;
      preview.style.transform = 'translate(' + x + 'px,' + y + 'px) translate(-50%,-58%) scale(' + scale.toFixed(3) + ') rotate(' + ((tx - x) * 0.02).toFixed(2) + 'deg)';
      if (on || Math.abs(scale - 0.6) > 0.01) raf = requestAnimationFrame(loop);
      else raf = null;
    };

    rows.forEach(function (row) {
      row.addEventListener('pointerenter', function (e) {
        drawArt(canvas, row.dataset.artSeed || row.querySelector('.cap-name').textContent,
          row.dataset.palette || 'gold');
        tx = e.clientX; ty = e.clientY;
        if (!raf) { x = tx; y = ty; raf = requestAnimationFrame(loop); }
        on = true;
        preview.classList.add('is-on');
      });
    });
    list.addEventListener('pointermove', function (e) {
      tx = e.clientX; ty = e.clientY;
    });
    list.addEventListener('pointerleave', function () {
      on = false;
      preview.classList.remove('is-on');
    });
  }

  /* ---------------------------------------------------------
     Stat count-up (only for plain numeric values)
     --------------------------------------------------------- */
  function initStats() {
    if (REDUCED) return;
    var els = document.querySelectorAll('.stat-value[data-count]');
    if (!els.length) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var el = entry.target;
        io.unobserve(el);
        var target = parseInt(el.getAttribute('data-count'), 10);
        var pad = el.textContent.length >= 2 && el.textContent.charAt(0) === '0' ? 2 : 0;
        var start = null;
        var dur = 1400;
        var stepFn = function (ts) {
          if (!start) start = ts;
          var p = Math.min((ts - start) / dur, 1);
          var eased = 1 - Math.pow(1 - p, 3);
          var val = Math.round(target * eased);
          el.textContent = pad ? String(val).padStart(pad, '0') : String(val);
          if (p < 1) requestAnimationFrame(stepFn);
        };
        requestAnimationFrame(stepFn);
      });
    }, { threshold: 0.4 });
    els.forEach(function (el) { io.observe(el); });
  }

  /* ---------------------------------------------------------
     Contact form — posts to contact.php, honest success/error states
     --------------------------------------------------------- */
  function initForm() {
    var form = document.querySelector('.contact-form');
    if (!form) return;
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var btn = form.querySelector('.form-submit');
      var note = form.querySelector('.form-note');
      var nameInput = form.querySelector('input[name="name"]');
      var firstName = nameInput ? (nameInput.value.trim().split(/\s+/)[0] || '') : '';
      if (btn) { btn.disabled = true; btn.textContent = 'Sending…'; }
      fetch('contact.php', {
        method: 'POST',
        body: new FormData(form),
        headers: { 'Accept': 'application/json' }
      }).then(function (r) { return r.json(); }).then(function (res) {
        if (res && res.ok) {
          if (btn) { btn.textContent = 'Message sent ✓'; btn.style.background = '#5C7A5A'; btn.disabled = false; }
          if (note) note.textContent = (firstName ? 'Thanks ' + firstName + ' — ' : 'Thanks — ') + 'I will get back to you within one business day.';
          form.reset();
        } else {
          throw new Error((res && res.error) ? res.error : 'Something went wrong.');
        }
      }).catch(function () {
        if (btn) { btn.disabled = false; btn.textContent = 'Send message'; btn.style.background = ''; }
        if (note) note.innerHTML = 'Could not send. Please email me directly: <a href="mailto:vladimir@moom.design" style="color:inherit;">vladimir@moom.design</a>';
      });
    });
  }

  /* ---------------------------------------------------------
     Rotating hero word + live-reel chip
     --------------------------------------------------------- */
  function initRotator() {
    var el = document.getElementById('rotator-word');
    if (!el) return;
    var rotator = el.parentElement;
    var words = [
      { t: 'remembering', c: '#FFD84D' },   // warm gold
      { t: 'watching',    c: '#7FE7E0' },   // bright aqua
      { t: 'loving',      c: '#FF9FB2' },   // soft rose
      { t: 'sharing',     c: '#B98CFF' },   // violet
      { t: 'feeling',     c: '#FFB020' }    // amber
    ];
    var i = 0;

    // Fix the slot width to the widest word so the line never jumps.
    // Measure after the webfont is ready so widths are correct.
    function fixWidth() {
      var max = 0;
      var orig = el.textContent;
      words.forEach(function (w) {
        el.textContent = w.t;
        max = Math.max(max, el.offsetWidth);
      });
      el.textContent = orig;
      if (max > 0) rotator.style.width = Math.ceil(max + 2) + 'px';
    }
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(fixWidth);
    } else {
      fixWidth();
    }
    // Font size changes with the viewport (clamp), so re-measure on resize.
    var rwT;
    window.addEventListener('resize', function () {
      clearTimeout(rwT);
      rwT = setTimeout(fixWidth, 180);
    });

    el.style.color = words[0].c;
    if (REDUCED) return;
    setInterval(function () {
      el.classList.add('is-out');
      setTimeout(function () {
        i = (i + 1) % words.length;
        el.textContent = words[i].t;
        el.style.color = words[i].c;
        el.classList.remove('is-out');
        el.classList.add('is-in');
        setTimeout(function () { el.classList.remove('is-in'); }, 620);
      }, 420);
    }, 2600);

    var chip = document.getElementById('reel-chip');
    if (chip) {
      chip.addEventListener('click', function () {
        if (window.heroBurst) window.heroBurst();
      });
    }
  }

  /* --------------------------------------------------------- */
  document.addEventListener('DOMContentLoaded', function () {
    initRotator();
    initArt();
    initHeader();
    initReveals();
    initParallax();
    initCursorBubble();
    initMagnetic();
    initCapabilities();
    initStats();
    initForm();
  });
})();
