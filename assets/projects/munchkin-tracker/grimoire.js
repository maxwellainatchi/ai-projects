/* Grimoire — behaviour for the CSS components. Plain script, no dependencies. Assigns window.Grimoire. */
(function () {
  var NS = 'http://www.w3.org/2000/svg';
  var RUNES = 'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗᛚᛜᛞᛟ';
  var WALL_GLYPHS = Array.from('ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗᛚᛜᛞᛟᚪᚫᚣᛡᛠᛣᛤᛥᛦᛨ');
  var SEALS = {
    info: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="14" cy="14" r="12"/><circle cx="14" cy="14" r="9" stroke-dasharray="1.5 2.5"/><path d="M14 12v7M14 8.5v.5" stroke-linecap="round" stroke-width="2"/></svg>',
    success: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="14" cy="14" r="12"/><circle cx="14" cy="14" r="9" stroke-dasharray="1.5 2.5"/><path d="M9.5 14.5l3 3 6-7" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"/></svg>',
    warning: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M14 2.5l11.5 20h-23z" stroke-linejoin="round"/><path d="M14 10v6M14 19.5v.5" stroke-linecap="round" stroke-width="2"/></svg>',
    danger: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M14 2l3.4 8.3L26 14l-8.6 3.7L14 26l-3.4-8.3L2 14l8.6-3.7z" stroke-linejoin="round"/><path d="M11 11l6 6M17 11l-6 6" stroke-linecap="round" stroke-width="2"/></svg>'
  };

  function reduced() {
    try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
  }
  function $(el) { return typeof el === 'string' ? document.getElementById(el) : el; }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function each(root, sel, fn) { var l = root.querySelectorAll(sel); for (var i = 0; i < l.length; i++) fn(l[i]); }
  function ms(name, fallback) {
    try {
      var v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
      var n = parseFloat(v);
      if (!isNaN(n)) return /ms$/.test(v) ? n : (/s$/.test(v) ? n * 1000 : n);
    } catch (e) {}
    return fallback;
  }
  function seeded(seed) {
    var s = seed >>> 0;
    return function () { s += 0x6D2B79F5; var t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  /* ── Lightning geometry ─────────────────────────────────── */
  function bolt(ax, ay, bx, by, depth, rough) {
    var pts = [[ax, ay], [bx, by]];
    var disp = Math.hypot(bx - ax, by - ay) * (rough || 0.32);
    for (var d = 0; d < (depth || 4); d++) {
      var np = [pts[0]];
      for (var i = 0; i < pts.length - 1; i++) {
        var p = pts[i], q = pts[i + 1];
        var dx = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dx, dy) || 1, off = (Math.random() - 0.5) * disp;
        np.push([(p[0] + q[0]) / 2 - dy / len * off, (p[1] + q[1]) / 2 + dx / len * off], q);
      }
      pts = np; disp /= 2;
    }
    return pts;
  }
  function d(pts) {
    var s = 'M' + pts[0][0].toFixed(1) + ' ' + pts[0][1].toFixed(1);
    for (var i = 1; i < pts.length; i++) s += 'L' + pts[i][0].toFixed(1) + ' ' + pts[i][1].toFixed(1);
    return s;
  }
  /* A point on a rectangle's perimeter at distance s, with its outward normal. */
  function perim(w, h, s) {
    var P = 2 * (w + h); s = ((s % P) + P) % P;
    if (s < w) return [s, 0, 0, -1];
    s -= w; if (s < h) return [w, s, 1, 0];
    s -= h; if (s < w) return [w - s, h, 0, 1];
    s -= w; return [0, h - s, -1, 0];
  }
  function edgeBolt(w, h) {
    var P = 2 * (w + h), s0 = Math.random() * P, L = rand(22, Math.min(110, P / 3)), pts = [];
    for (var s = 0; s <= L; s += 5) {
      var p = perim(w, h, s0 + s), j = (s === 0 || s + 5 > L) ? 0 : rand(-2.6, 2.6) + (Math.random() < 0.18 ? rand(2, 6) : 0);
      pts.push([p[0] + p[2] * j, p[1] + p[3] * j]);
    }
    return pts;
  }

  /* ── Crackle: arcs of power that crawl an element's edge or leap out from its centre ── */
  function hostFor(el) {
    var host = /^(INPUT|SELECT|TEXTAREA|IMG|CANVAS)$/.test(el.tagName) ? el.parentElement : el;
    if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
    return host;
  }
  function crackle(el, opts) {
    el = $(el); opts = opts || {};
    var none = { stop: function () {} };
    if (!el || reduced()) return none;
    var host = hostFor(el), pad = 12;
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'gr-crackle' + (opts.tone === 'danger' ? ' gr-crackle--danger' : ''));
    svg.setAttribute('aria-hidden', 'true');
    host.appendChild(svg);
    var w = 0, h = 0;
    function layout() {
      var hr = host.getBoundingClientRect(), er = el.getBoundingClientRect();
      w = er.width; h = er.height;
      svg.style.left = (er.left - hr.left - host.clientLeft + host.scrollLeft - pad) + 'px';
      svg.style.top = (er.top - hr.top - host.clientTop + host.scrollTop - pad) + 'px';
      svg.setAttribute('width', w + pad * 2); svg.setAttribute('height', h + pad * 2);
      svg.setAttribute('viewBox', -pad + ' ' + -pad + ' ' + (w + pad * 2) + ' ' + (h + pad * 2));
    }
    var started = performance.now(), mode = opts.mode || 'edge', count = opts.bolts || 2, life = opts.duration == null ? 0 : opts.duration;
    function draw() {
      var html = '';
      if (Math.random() > 0.14) {
        for (var i = 0; i < count; i++) {
          if (Math.random() < 0.25) continue;
          var pts;
          if (mode === 'burst' || (mode === 'mixed' && Math.random() < 0.45)) {
            var e = perim(w, h, Math.random() * 2 * (w + h));
            pts = bolt(w / 2 + rand(-6, 6), h / 2 + rand(-4, 4), e[0] + e[2] * rand(0, 8), e[1] + e[3] * rand(0, 8), 5, 0.36);
          } else {
            pts = edgeBolt(w, h);
          }
          var path = d(pts);
          html += '<path class="gr-arc-glow" d="' + path + '"/><path class="gr-arc-core" d="' + path + '"/>';
          if (Math.random() < 0.3) {
            var k = pts[Math.floor(pts.length * rand(0.3, 0.7))], a = rand(0, Math.PI * 2), l = rand(8, 18);
            var fork = d(bolt(k[0], k[1], k[0] + Math.cos(a) * l, k[1] + Math.sin(a) * l, 3, 0.4));
            html += '<path class="gr-arc-core" style="stroke-width:.7" d="' + fork + '"/>';
          }
        }
      }
      svg.innerHTML = html;
    }
    layout(); draw();
    var timer = setInterval(function () {
      if (life && performance.now() - started > life) { stop(); return; }
      if (!el.isConnected || !el.getClientRects().length) { stop(); return; }
      layout(); draw();
    }, ms('--dur-arc', 60));
    function stop() {
      clearInterval(timer);
      if (svg.parentNode) svg.parentNode.removeChild(svg);
      if (el._grCharge && el._grCharge._svg === svg) el._grCharge = null;
    }
    return { stop: stop, _svg: svg };
  }

  /* Hover and keyboard focus charge primary buttons and anything marked data-gr-crackle. */
  var CHARGE = '.gr-btn--primary:not(:disabled):not([aria-busy="true"]), [data-gr-crackle]';
  function charge(el, on) {
    if (on && !el._grCharge) el._grCharge = crackle(el, { bolts: el.hasAttribute('data-gr-crackle') ? +(el.getAttribute('data-gr-crackle') || 2) : 2 });
    if (!on && el._grCharge) { el._grCharge.stop(); el._grCharge = null; }
  }
  document.addEventListener('pointerover', function (e) {
    var el = e.target.closest && e.target.closest(CHARGE);
    if (el && !(e.relatedTarget && el.contains(e.relatedTarget))) charge(el, true);
  });
  document.addEventListener('pointerout', function (e) {
    var el = e.target.closest && e.target.closest(CHARGE);
    if (el && !(e.relatedTarget && el.contains(e.relatedTarget))) charge(el, false);
  });
  document.addEventListener('focusin', function (e) {
    var el = e.target.closest && e.target.closest(CHARGE);
    if (el && el.matches(':focus-visible')) charge(el, true);
  });
  document.addEventListener('focusout', function (e) {
    var el = e.target.closest && e.target.closest(CHARGE);
    if (el) charge(el, false);
  });
  document.addEventListener('click', function (e) {
    var el = e.target.closest && e.target.closest(CHARGE);
    if (el && el.disabled) charge(el, false);
  }, true);
  /* A toggle switched on throws a single spark. */
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t.matches && t.matches('.gr-toggle input') && t.checked) crackle(t, { duration: 380, bolts: 2 });
  });

  /* ── Sigils and seals ──────────────────────────────────── */
  function sigil(glyphs) {
    var g = Array.from(glyphs || 'ᚠᚱᛉᛟᛏᛒᛗᛞ'), runes = '';
    for (var i = 0; i < g.length; i++) runes += '<text x="50" y="16.5" transform="rotate(' + (i * 360 / g.length) + ' 50 50)">' + g[i] + '</text>';
    return '<svg viewBox="0 0 100 100" aria-hidden="true">' +
      '<circle class="gr-sigil__ring" cx="50" cy="50" r="46"/>' +
      '<g class="gr-sigil__runes">' + runes + '</g>' +
      '<g class="gr-sigil__inner"><circle class="gr-sigil__ring gr-sigil__ring--inner" cx="50" cy="50" r="31"/>' +
      '<path class="gr-sigil__star" pathLength="1" d="M50 22L74.25 64H25.75Z M50 78L25.75 36H74.25Z"/></g>' +
      '<circle class="gr-sigil__core" cx="50" cy="50" r="4"/></svg>';
  }
  function seal(tone) { return SEALS[tone] || SEALS.info; }

  /* ── Rune wall: carved blocks with a rune fixed in every cell.
        Runes transmute into other runes, vanish and reappear through a glitch, shimmer,
        and flare; arcs of power leap between them (both ends glow) and surge along the seams.
        Also drives the one-row rune bands inside the Divider. ── */
  function runeWall(el, opts) {
    el = $(el); opts = opts || {};
    var strip = !!opts.strip;
    var cell = opts.cell || +(el.getAttribute('data-cell') || 0) || (strip ? 17 : 28);
    var arcsOn = opts.arcs != null ? opts.arcs : (!strip && el.getAttribute('data-arcs') !== 'off');
    var seamsOn = opts.seams != null ? opts.seams : (!strip && el.getAttribute('data-seams') !== 'off');
    var density = opts.density || (strip ? 1 : 0.9);
    var canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    if (strip) { el.textContent = ''; el.appendChild(canvas); }
    else { el.classList.add('gr-runewall'); canvas.className = 'gr-runewall__canvas'; el.insertBefore(canvas, el.firstChild); }
    var ctx = canvas.getContext('2d');
    var W = 0, H = 0, dpr = 1, cols = 0, rows = 0, ox = 0, oy = 0, cells = [], arcs = [], colors = {}, nextArc = 0, last = 0, running = true, visible = true, raf = 0, additive = true;
    var still = reduced(), N = WALL_GLYPHS.length;

    function lum(hex) {
      var m = /^#([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return 0;
      var n = parseInt(m[1], 16); return (0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
    }
    function readColors() {
      var cs = getComputedStyle(el);
      function v(n, f) { return cs.getPropertyValue(n).trim() || f; }
      colors.rune = v('--rune', '#d4a54a'); colors.flare = v('--rune-flare', '#f2d283'); colors.seam = v('--rune-seam', 'rgba(212,165,74,.12)');
      colors.core = v('--arc-core', '#fff2cf'); colors.glow = v('--arc-glow', 'rgba(242,210,131,.6)');
      colors.splitA = v('--crimson-text', '#ec7079'); colors.splitB = v('--gold-text', '#d4a54a');
      /* Light adds up on a dark wall; on parchment it is ink, so draw normally. */
      additive = lum(v('--surface-void', '#110c0d')) < 0.4;
    }
    function other(g) { var n = Math.floor(Math.random() * (N - 1)); return n >= g ? n + 1 : n; }
    function build() {
      /* Layout size, not the transformed box, so a band that is still drawing in gets its full width. */
      W = Math.max(1, canvas.clientWidth); H = Math.max(1, canvas.clientHeight); dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      cols = Math.max(1, Math.floor(W / cell)); rows = Math.max(1, Math.floor(H / cell));
      ox = (W - cols * cell) / 2; oy = (H - rows * cell) / 2;
      var srand = seeded(opts.seed || 1337), now = performance.now();
      cells = [];
      for (var y = 0; y < rows; y++) for (var x = 0; x < cols; x++) {
        var filled = srand() < density;
        cells.push({
          x: x, y: y, filled: filled,
          g: filled ? Math.floor(srand() * N) : -1,
          base: strip ? 0.5 + srand() * 0.35 : 0.26 + srand() * 0.4,
          phase: srand(), rate: 900 + srand() * 1400,
          next: now + rand(400, 8000), glitch: null, flare: 0, glowFrom: 0, glowUntil: 0, linkedUntil: 0
        });
      }
      readColors(); draw(now);
    }
    function cx(c) { return ox + c.x * cell + cell / 2; }
    function cy(c) { return oy + c.y * cell + cell / 2; }
    function glitchTo(c, t, to) { c.glitch = { from: c.g, to: to, start: t, end: t + rand(140, 260) }; }
    function update(t) {
      for (var i = 0; i < cells.length; i++) {
        var c = cells[i];
        if (!c.filled) continue;
        if (c.glitch && t >= c.glitch.end) { c.g = c.glitch.to; c.glitch = null; }
        if (c.glitch || t < c.next || t < c.linkedUntil) continue;
        var r = Math.random();
        if (c.g < 0) { glitchTo(c, t, Math.floor(Math.random() * N)); c.next = t + rand(3000, 9000); }
        else if (r < 0.5) { glitchTo(c, t, other(c.g)); c.next = t + rand(2500, 8000); }
        else if (r < 0.78) { glitchTo(c, t, -1); c.next = t + rand(500, 2400); }
        else { c.flare = t + rand(260, 600); c.next = c.flare + rand(1800, 6000); }
      }
      if (arcsOn && t >= nextArc && cells.length > 4) {
        nextArc = t + rand(700, 2600) / (opts.arcRate || 1);
        if (seamsOn && Math.random() < 0.35) {
          var by = 2 * Math.floor(Math.random() * Math.max(1, rows / 2));
          var bx = 4 * Math.floor(Math.random() * Math.max(1, cols / 4)) + (Math.floor(by / 2) % 2 ? 2 : 0);
          var horizontal = Math.random() < 0.6, len = (horizontal ? rand(3, 8) : rand(2, 4)) * cell;
          var sx = ox + bx * cell, sy = oy + by * cell;
          arcs.push({ ax: sx, ay: sy, bx: horizontal ? sx + len : sx, by: horizontal ? sy : sy + len, until: t + rand(240, 440), pts: null, at: 0 });
        } else {
          var a = cells[Math.floor(Math.random() * cells.length)];
          var dx = Math.round(rand(-6, 6)), dy = Math.round(rand(-3, 3));
          var b = cells[(a.y + dy) * cols + (a.x + dx)];
          if (b && b !== a && a.g >= 0 && b.g >= 0 && !a.glitch && !b.glitch && Math.abs(dx) + Math.abs(dy) >= 2 && Math.abs(b.x - a.x) === Math.abs(dx)) {
            var until = t + rand(260, 480);
            [a, b].forEach(function (c) { c.glowFrom = t; c.glowUntil = until + 520; c.linkedUntil = until + 520; });
            arcs.push({ ax: cx(a), ay: cy(a), bx: cx(b), by: cy(b), until: until, pts: null, at: 0 });
          }
        }
      }
    }
    function sweep(c, t) {
      if (strip) return 0;
      var period = 7000, span = W + H + 400, s = (t % period) / period * span - 200;
      var dd = (cx(c) + cy(c) * 0.6) - s;
      return 0.32 * Math.exp(-(dd * dd) / 3600);
    }
    function glyph(g, x, y) { ctx.fillText(WALL_GLYPHS[g], x, y); }
    /* The glitch keeps the rune at its resting strength: slices shift a little and a faint colour split shows, nothing brightens. */
    function drawGlitch(c, t, x, y) {
      var G = c.glitch, p = (t - G.start) / (G.end - G.start);
      var g = Math.random() < p ? G.to : G.from;
      if (g < 0) { if (Math.random() < 0.6) return; g = G.to >= 0 ? G.to : G.from; }
      var alpha = c.base * (0.8 + 0.2 * Math.sin(t / c.rate + c.phase * 6.283));
      ctx.shadowBlur = 0;
      ctx.globalAlpha = alpha * 0.45; ctx.fillStyle = colors.splitA; glyph(g, x - 1.2, y);
      ctx.fillStyle = colors.splitB; glyph(g, x + 1.2, y);
      ctx.globalAlpha = alpha; ctx.fillStyle = colors.rune;
      var bands = 3, bh = cell / bands;
      for (var k = 0; k < bands; k++) {
        ctx.save(); ctx.beginPath(); ctx.rect(x - cell / 2, y - cell / 2 + k * bh, cell, bh + 0.5); ctx.clip();
        glyph(g, x + (Math.random() < 0.35 ? rand(-2.5, 2.5) : 0), y);
        ctx.restore();
      }
    }
    function draw(t) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, W, H);
      if (seamsOn) {
        ctx.globalAlpha = 1; ctx.shadowBlur = 0;
        ctx.strokeStyle = colors.seam; ctx.lineWidth = 1; ctx.beginPath();
        for (var by = 0; by <= rows; by += 2) { ctx.moveTo(ox, oy + by * cell + 0.5); ctx.lineTo(ox + cols * cell, oy + by * cell + 0.5); }
        for (var r = 0; r < rows; r += 2) {
          var shift = (r / 2) % 2 ? 2 : 0;
          for (var bx = shift; bx <= cols; bx += 4) { ctx.moveTo(ox + bx * cell + 0.5, oy + r * cell); ctx.lineTo(ox + bx * cell + 0.5, oy + Math.min(rows, r + 2) * cell); }
        }
        ctx.stroke();
      }
      /* Halo behind runes that power is flowing through */
      for (var h = 0; h < cells.length; h++) {
        var hc = cells[h];
        if (hc.glowUntil <= t) continue;
        var gk = glowK(hc, t), x0 = cx(hc), y0 = cy(hc), rad = cell * (0.75 + 0.35 * gk);
        var grd = ctx.createRadialGradient(x0, y0, 0, x0, y0, rad);
        grd.addColorStop(0, colors.glow); grd.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalCompositeOperation = additive ? 'lighter' : 'source-over';
        ctx.globalAlpha = gk; ctx.fillStyle = grd; ctx.fillRect(x0 - rad, y0 - rad, rad * 2, rad * 2);
      }
      ctx.globalCompositeOperation = 'source-over';
      ctx.font = Math.round(cell * (strip ? 0.84 : 0.6)) + 'px "Noto Sans Runic", "Segoe UI Historic", serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (var i = 0; i < cells.length; i++) {
        var c = cells[i], x = cx(c), y = cy(c) + 1;
        if (c.glitch) { drawGlitch(c, t, x, y); continue; }
        if (c.g < 0) continue;
        var gk2 = c.glowUntil > t ? glowK(c, t) : 0;
        if (gk2 > 0 || c.flare > t) {
          var k = Math.max(gk2, c.flare > t ? 0.7 : 0);
          ctx.globalAlpha = 1; ctx.fillStyle = colors.flare; ctx.shadowColor = colors.glow; ctx.shadowBlur = 8 + 14 * k;
          glyph(c.g, x, y);
          if (additive) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5 * k; glyph(c.g, x, y); ctx.globalCompositeOperation = 'source-over'; }
          continue;
        }
        /* Shimmer: each rune breathes a little on its own rhythm, and a slow band of light passes across the wall. */
        var shimmer = 0.8 + 0.2 * Math.sin(t / c.rate + c.phase * 6.283) + (Math.random() < 0.004 ? 0.4 : 0);
        var bright = Math.min(1, c.base * shimmer + sweep(c, t));
        ctx.globalAlpha = bright; ctx.fillStyle = colors.rune;
        ctx.shadowBlur = bright > 0.6 ? 4 : 0; ctx.shadowColor = colors.glow;
        glyph(c.g, x, y);
      }
      ctx.shadowBlur = 0; ctx.globalAlpha = 1;
      for (var j = arcs.length - 1; j >= 0; j--) {
        var a = arcs[j];
        if (t > a.until) { arcs.splice(j, 1); continue; }
        if (!a.pts || t - a.at > 55) { a.pts = bolt(a.ax, a.ay, a.bx, a.by, 5, 0.3); a.at = t; }
        if (Math.random() < 0.14) continue;
        ctx.save();
        ctx.lineJoin = 'round'; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(a.pts[0][0], a.pts[0][1]);
        for (var p = 1; p < a.pts.length; p++) ctx.lineTo(a.pts[p][0], a.pts[p][1]);
        if (additive) ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.22; ctx.strokeStyle = colors.glow; ctx.lineWidth = 9; ctx.stroke();
        ctx.globalAlpha = 0.85; ctx.lineWidth = 3.2; ctx.shadowColor = colors.glow; ctx.shadowBlur = 20; ctx.stroke();
        ctx.globalAlpha = 1; ctx.strokeStyle = colors.core; ctx.lineWidth = 1.2; ctx.shadowColor = colors.core; ctx.shadowBlur = 6; ctx.stroke();
        ctx.restore();
      }
    }
    function glowK(c, t) {
      var rise = Math.min(1, (t - c.glowFrom) / 80);
      var fall = Math.min(1, (c.glowUntil - t) / 520);
      return Math.max(0, Math.min(rise, fall));
    }
    var colorTick = 0;
    function loop(t) {
      raf = requestAnimationFrame(loop);
      if (!running || !visible || document.hidden) { last = t; return; }
      if (t - last < 33) return;
      last = t;
      if (t - colorTick > 500) { readColors(); colorTick = t; }
      update(t); draw(t);
    }
    build();
    if (document.fonts && document.fonts.load) document.fonts.load('16px "Noto Sans Runic"').then(function () { readColors(); draw(performance.now()); }, function () {});
    try { new ResizeObserver(function () { build(); }).observe(canvas); } catch (e) {}
    try { new IntersectionObserver(function (en) { visible = en[0].isIntersecting; }).observe(canvas); } catch (e) {}
    if (!still) raf = requestAnimationFrame(loop);
    else { try { new MutationObserver(function () { readColors(); draw(performance.now()); }).observe(document.documentElement, { attributes: true }); } catch (e) {} }
    var api = {
      pause: function () { running = false; },
      resume: function () { running = true; },
      stop: function () { cancelAnimationFrame(raf); if (canvas.parentNode) canvas.parentNode.removeChild(canvas); },
      canvas: canvas
    };
    el._grWall = api;
    return api;
  }

  /* ── Frame shine: now and then a small glint appears on a frame's gilt edge, runs quickly to the next corner and goes out ── */
  var shineFrames = [], shineVisible = new Set(), shineIO = null, shineTimer = 0;
  function watchShine(el) {
    if (reduced()) return;
    shineFrames.push(el);
    try {
      if (!shineIO) shineIO = new IntersectionObserver(function (en) { en.forEach(function (e) { if (e.isIntersecting) shineVisible.add(e.target); else shineVisible.delete(e.target); }); });
      shineIO.observe(el);
    } catch (e) { shineVisible.add(el); }
    if (!shineTimer) scheduleShine();
  }
  function scheduleShine() {
    shineTimer = setTimeout(function () {
      var list = Array.from(shineVisible).filter(function (f) { return f.isConnected && f.getClientRects().length; });
      if (list.length && !document.hidden) shine(list[Math.floor(Math.random() * list.length)]);
      scheduleShine();
    }, rand(2200, 5200));
  }
  function shine(el) {
    el = $(el);
    if (!el || reduced()) return;
    var w = el.offsetWidth, h = el.offsetHeight;
    if (w < 40 || h < 40) return;
    var P = 2 * (w + h), corners = [0, w, w + h, 2 * w + h, P], seg = 34;
    var s0 = Math.random() * P, cw = Math.random() < 0.5, s1;
    if (cw) { s1 = corners.filter(function (c) { return c > s0 + 30; })[0]; if (s1 == null) s1 = P + w; }
    else { var before = corners.filter(function (c) { return c < s0 - 30; }); s1 = before.length ? before[before.length - 1] : -(2 * h + w); }
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'gr-shine'); svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
    svg.innerHTML = '<rect x=".5" y=".5" width="' + (w - 1) + '" height="' + (h - 1) + '" pathLength="' + P + '" stroke-dasharray="' + seg + ' ' + (P - seg) + '"/>';
    el.appendChild(svg);
    var rect = svg.firstChild, dur = Math.min(900, 260 + Math.abs(s1 - s0) * 1.1);
    try {
      var anim = rect.animate([
        { strokeDashoffset: -(s0 - seg / 2), opacity: 0 },
        { opacity: 1, offset: 0.2 },
        { opacity: 1, offset: 0.75 },
        { strokeDashoffset: -(s1 - seg / 2), opacity: 0 }
      ], { duration: dur, easing: 'cubic-bezier(0.3, 0, 0.2, 1)' });
      anim.onfinish = function () { svg.remove(); };
    } catch (e) { svg.remove(); }
  }

  function hydrate(root) {
    root = root || document;
    each(root, '.gr-sigil:not([data-gr-ready])', function (el) {
      el.innerHTML = sigil(el.getAttribute('data-glyphs'));
      el.setAttribute('data-gr-ready', '');
      if (!el.hasAttribute('role') && !el.hasAttribute('aria-hidden') && !el.closest('[aria-busy]')) { el.setAttribute('role', 'img'); el.setAttribute('aria-label', el.getAttribute('data-label') || 'Loading'); }
    });
    each(root, '.gr-seal[data-tone]:not([data-gr-ready])', function (el) {
      el.innerHTML = seal(el.getAttribute('data-tone'));
      el.setAttribute('data-gr-ready', '');
    });
    each(root, '.gr-divider:not([data-gr-ready])', function (el) {
      el.setAttribute('data-gr-ready', '');
      var mark = el.querySelector('.gr-divider__mark');
      ['start', 'end'].forEach(function (side, i) {
        var band = document.createElement('span');
        band.className = 'gr-divider__band gr-divider__band--' + side;
        band.setAttribute('aria-hidden', 'true');
        if (side === 'start' && mark) el.insertBefore(band, mark); else el.appendChild(band);
        runeWall(band, { strip: true, cell: 13, seed: ((el.getAttribute('data-seed') | 0) || 7) + i * 101 });
      });
      el.classList.add('gr-divider--runes');
    });
    each(root, '.gr-frame:not([data-gr-shine])', function (el) { el.setAttribute('data-gr-shine', ''); watchShine(el); });
    each(root, '[data-gr-runewall]:not([data-gr-ready]), [data-gr-ambience]:not([data-gr-ready])', function (el) {
      el.setAttribute('data-gr-ready', '');
      runeWall(el, { seed: (el.getAttribute('data-seed') | 0) || 1337 });
    });
    each(root, '[data-gr-tabs]:not([data-gr-ready])', bindTabs);
    each(root, '.gr-chapter__head:not([data-gr-ready])', function (btn) {
      btn.setAttribute('data-gr-ready', '');
      btn.addEventListener('click', function () {
        var ch = btn.closest('.gr-chapter'), open = !ch.classList.contains('is-open');
        ch.classList.toggle('is-open', open);
        btn.setAttribute('aria-expanded', String(open));
      });
    });
  }

  function bindTabs(wrap) {
    wrap.setAttribute('data-gr-ready', '');
    var tabs = wrap.querySelectorAll('[role="tab"]');
    function select(tab, focus) {
      for (var i = 0; i < tabs.length; i++) {
        var on = tabs[i] === tab;
        tabs[i].setAttribute('aria-selected', String(on));
        tabs[i].tabIndex = on ? 0 : -1;
        var p = document.getElementById(tabs[i].getAttribute('aria-controls'));
        if (p) p.hidden = !on;
      }
      if (focus) tab.focus();
    }
    for (var i = 0; i < tabs.length; i++) {
      (function (i) {
        tabs[i].addEventListener('click', function () { select(tabs[i]); });
        tabs[i].addEventListener('keydown', function (e) {
          var dd = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
          if (dd) { e.preventDefault(); select(tabs[(i + dd + tabs.length) % tabs.length], true); }
        });
      })(i);
    }
  }

  /* ── Modal: unfurls like a scroll; Escape and the scrim close it ── */
  var lastFocus = null;
  function open(modal) {
    modal = $(modal);
    lastFocus = document.activeElement;
    modal.classList.remove('is-closing');
    modal.hidden = false;
    var f = modal.querySelector('[autofocus], button, input, select, textarea, [href]');
    setTimeout(function () { if (f) f.focus(); }, reduced() ? 0 : 320);
    modal._esc = function (e) { if (e.key === 'Escape') close(modal); };
    document.addEventListener('keydown', modal._esc);
    var scrim = modal.querySelector('.gr-modal__scrim');
    if (scrim) scrim.onclick = function () { close(modal); };
  }
  function close(modal) {
    modal = $(modal);
    if (modal.hidden) return;
    document.removeEventListener('keydown', modal._esc);
    modal.classList.add('is-closing');
    setTimeout(function () { modal.hidden = true; modal.classList.remove('is-closing'); if (lastFocus) lastFocus.focus(); }, reduced() ? 180 : 320);
  }

  /* ── Toast: arrives from the side, a fuse burns down, then the note burns away ── */
  function toast(opts) {
    opts = opts || {};
    var host = opts.host || document.querySelector('.gr-toasts');
    if (!host) { host = document.createElement('div'); host.className = 'gr-toasts'; document.body.appendChild(host); }
    host.setAttribute('role', 'status');
    host.setAttribute('aria-live', 'polite');
    var tone = opts.tone || 'info';
    var life = opts.duration == null ? 5000 : opts.duration;
    var el = document.createElement('div');
    el.className = 'gr-toast gr-toast--' + tone;
    el.style.setProperty('--toast-life', life + 'ms');
    el.innerHTML = '<span class="gr-toast__seal">' + seal(tone) + '</span>' +
      '<div><p class="gr-toast__title"></p>' + (opts.body ? '<p class="gr-toast__body"></p>' : '') + '</div>' +
      '<button class="gr-toast__close" type="button" aria-label="Dismiss">×</button>' +
      (life ? '<span class="gr-toast__fuse"></span>' : '');
    el.querySelector('.gr-toast__title').textContent = opts.title || '';
    if (opts.body) el.querySelector('.gr-toast__body').textContent = opts.body;
    var gone = false;
    function dismiss() {
      if (gone) return; gone = true;
      el.classList.add('is-burning');
      setTimeout(function () { el.remove(); }, reduced() ? 180 : 560);
    }
    el.querySelector('.gr-toast__close').onclick = dismiss;
    if (life) setTimeout(dismiss, life);
    host.appendChild(el);
    return { el: el, dismiss: dismiss };
  }

  /* ── Page curl: the top leaf peels from its lower outer corner, folds back over itself
        and lifts away, casting a shadow on the leaf beneath. dir -1 curls a leaf back in. ── */
  function clipHalf(poly, f) {
    var out = [];
    for (var i = 0; i < poly.length; i++) {
      var A = poly[i], B = poly[(i + 1) % poly.length], fa = f(A), fb = f(B);
      if (fa <= 0) out.push(A);
      if ((fa < 0 && fb > 0) || (fa > 0 && fb < 0)) { var t = fa / (fa - fb); out.push([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t]); }
    }
    return out;
  }
  function poly(pts) { return pts.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' '); }
  var curlId = 0;
  function turnPage(book, dir) {
    book = $(book); dir = dir || 1;
    if (book._turning) return false;
    var pages = book.querySelectorAll('.gr-book__page');
    var cur = book.querySelector('.gr-book__page.is-current') || pages[0];
    var idx = Array.prototype.indexOf.call(pages, cur);
    var next = pages[(idx + dir + pages.length) % pages.length];
    if (next === cur) return false;
    book._turning = true;
    function finish() {
      cur.classList.remove('is-current', 'is-lifting', 'is-under', 'is-fading');
      cur.hidden = true; cur.style.clipPath = '';
      next.classList.remove('is-under', 'is-lifting'); next.style.clipPath = '';
      next.classList.add('is-current');
      setTimeout(function () { next.classList.remove('is-revealed'); }, 700);
      book._turning = false;
    }
    if (reduced()) {
      next.hidden = false; next.classList.add('is-under');
      cur.classList.add('is-fading');
      setTimeout(finish, 180);
      return true;
    }
    /* Forward: cur peels away to reveal next. Back: next curls in over cur. */
    var top = dir > 0 ? cur : next, under = dir > 0 ? next : cur;
    next.hidden = false;
    under.classList.add('is-under'); top.classList.add('is-lifting');
    if (dir > 0) next.classList.add('is-revealed');
    var W = book.clientWidth, H = book.clientHeight, id = 'grc' + (++curlId);
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'gr-book__curl'); svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    svg.innerHTML =
      '<defs>' +
      '<linearGradient id="' + id + 'f" gradientUnits="userSpaceOnUse"><stop offset="0" style="stop-color:var(--surface-sunken)"/><stop offset=".1" style="stop-color:var(--surface)"/><stop offset=".26" style="stop-color:var(--line)"/><stop offset=".42" style="stop-color:var(--surface-raised)"/><stop offset=".8" style="stop-color:var(--surface)"/><stop offset="1" style="stop-color:var(--surface-sunken)"/></linearGradient>' +
      '<linearGradient id="' + id + 's" gradientUnits="userSpaceOnUse"><stop offset="0" style="stop-color:var(--holder-shade)"/><stop offset="1" style="stop-color:var(--holder-shade);stop-opacity:0"/></linearGradient>' +
      '<filter id="' + id + 'd" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="-2" dy="3" stdDeviation="5" style="flood-color:var(--holder-shade)"/></filter>' +
      '</defs><polygon class="gr-curl-shadow" fill="url(#' + id + 's)"/><polygon class="gr-curl-flap" fill="url(#' + id + 'f)" filter="url(#' + id + 'd)" style="stroke:var(--line-gilt);stroke-width:1"/>';
    book.appendChild(svg);
    var shadowEl = svg.querySelector('.gr-curl-shadow'), flapEl = svg.querySelector('.gr-curl-flap');
    var gf = svg.querySelector('#' + id + 'f'), gs = svg.querySelector('#' + id + 's');
    var rect = [[0, 0], [W, 0], [W, H], [0, H]], D = ms('--dur-turn', 1100), t0 = performance.now();
    function frame(now) {
      var p = Math.min(1, (now - t0) / D);
      var e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      var t = dir > 0 ? e : 1 - e;
      var Px = W - 2.05 * W * t, Py = H - Math.sin(Math.PI * Math.min(1, t * 1.15)) * H * 0.32;
      var Mx = (W + Px) / 2, My = (H + Py) / 2, dx = W - Px, dy = H - Py, len = Math.hypot(dx, dy);
      if (len < 0.5) {
        top.style.clipPath = ''; flapEl.setAttribute('points', ''); shadowEl.setAttribute('points', '');
      } else {
        var nx = dx / len, ny = dy / len;
        var f = function (X) { return (X[0] - Mx) * nx + (X[1] - My) * ny; };
        var front = clipHalf(rect, f);
        /* The curled part is a cylinder seen from above, so its underside is foreshortened (k < 1). */
        var fs = 0.62 + 0.25 * t;
        var flap = clipHalf(rect, function (X) { return -f(X); }).map(function (X) { var k = (1 + fs) * f(X); return [X[0] - k * nx, X[1] - k * ny]; });
        top.style.clipPath = front.length > 2 ? 'polygon(' + front.map(function (X) { return X[0].toFixed(1) + 'px ' + X[1].toFixed(1) + 'px'; }).join(',') + ')' : 'polygon(0 0,0 0,0 0)';
        flapEl.setAttribute('points', poly(flap));
        var depth = Math.max(30, Math.min(len / 2 * fs, 240));
        gf.setAttribute('x1', Mx); gf.setAttribute('y1', My); gf.setAttribute('x2', Mx - nx * depth); gf.setAttribute('y2', My - ny * depth);
        var S = 18 + 22 * Math.sin(Math.PI * t);
        var band = clipHalf(clipHalf(rect, function (X) { return -f(X); }), function (X) { return f(X) - S; });
        shadowEl.setAttribute('points', poly(band));
        gs.setAttribute('x1', Mx); gs.setAttribute('y1', My); gs.setAttribute('x2', Mx + nx * S); gs.setAttribute('y2', My + ny * S);
      }
      if (p < 1) requestAnimationFrame(frame);
      else { svg.remove(); finish(); }
    }
    frame(t0);
    return true;
  }

  /* ── Cast: arcs of power leap across the target on success; it falters with sputtering danger arcs on failure ── */
  function cast(el, outcome) {
    el = $(el);
    var fail = outcome === 'fail', cls = fail ? 'gr-cast--fail' : 'gr-cast--success';
    el.classList.remove('gr-cast--success', 'gr-cast--fail');
    void el.offsetWidth;
    el.classList.add(cls);
    if (fail) crackle(el, { duration: 520, bolts: 2, tone: 'danger' });
    else crackle(el, { duration: 900, bolts: 4, mode: 'mixed' });
    setTimeout(function () { el.classList.remove(cls); }, 900);
  }

  window.Grimoire = {
    hydrate: hydrate,
    modal: { open: open, close: close },
    toast: toast,
    crackle: crackle,
    shine: shine,
    runeWall: runeWall,
    ambience: function (el) { return runeWall(el); },
    turnPage: turnPage,
    cast: cast,
    sigil: sigil,
    seal: seal,
    runes: RUNES
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { hydrate(); });
  else hydrate();
})();
