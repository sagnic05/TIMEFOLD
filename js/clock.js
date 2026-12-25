/* TIMEFOLD: the SVG day clock. Draws blocks and turns pointer drags into proposals. */
(function (TF) {
  'use strict';

  var P = TF.planner;
  var NS = 'http://www.w3.org/2000/svg';
  var C = 500, OUTER = 408, INNER = 304;

  function el(tag, attrs, text) {
    var node = document.createElementNS(NS, tag);
    for (var k in attrs) node.setAttribute(k, attrs[k]);
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function point(r, min) {
    var a = min / P.DAY * Math.PI * 2 - Math.PI / 2;
    return [(C + r * Math.cos(a)).toFixed(2), (C + r * Math.sin(a)).toFixed(2)];
  }
  function sector(r1, r0, from, to) {
    if (to - from >= P.DAY) to = from + P.DAY - 0.05;
    var large = to - from > P.DAY / 2 ? 1 : 0;
    var a = point(r1, from), b = point(r1, to), c = point(r0, to), d = point(r0, from);
    return 'M' + a + 'A' + r1 + ' ' + r1 + ' 0 ' + large + ' 1 ' + b + 'L' + c + 'A' + r0 + ' ' + r0 + ' 0 ' + large + ' 0 ' + d + 'Z';
  }

  function create(svg, hooks) {
    var layers = {};
    var previous = {}, previousDate = null, segments = [], selected = null, drag = null, dateKey = null;

    function buildStatic() {
      var g = el('g', { 'aria-hidden': 'true' });
      [488, 472, 292, 252].forEach(function (r, i) {
        g.append(el('circle', { cx: C, cy: C, r: r, class: 'orbit o' + i }));
      });
      var spin = el('g', { class: 'drift' });
      spin.append(el('circle', { cx: C, cy: C, r: 272, class: 'dashes' }));
      spin.append(el('circle', { cx: C, cy: C - 272, r: 4, class: 'satellite' }));
      g.append(spin);
      svg.append(g);

      svg.append(el('circle', { cx: C, cy: C, r: (OUTER + INNER) / 2, class: 'track', 'stroke-width': OUTER - INNER }));

      var ticks = el('g', { 'aria-hidden': 'true' });
      for (var q = 0; q < 96; q++) {
        var hour = q % 4 === 0, a = point(hour ? 412 : 416, q * 15), b = point(hour ? 430 : 424, q * 15);
        ticks.append(el('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], class: hour ? 'tick hour' : 'tick' }));
      }
      for (var h = 0; h < 24; h++) {
        var at = point(453, h * 60);
        ticks.append(el('text', { x: at[0], y: at[1], class: 'label' + (h % 6 === 0 ? ' major' : '') + (h % 2 ? ' odd' : '') }, P.pad(h)));
        var s = point(INNER, h * 60), e = point(OUTER, h * 60);
        ticks.append(el('line', { x1: s[0], y1: s[1], x2: e[0], y2: e[1], class: 'spoke' }));
      }
      svg.append(ticks);

      layers.blocks = svg.appendChild(el('g', { class: 'blocks' }));
      layers.ghost = svg.appendChild(el('path', { class: 'proposal', d: '' }));
      layers.now = svg.appendChild(el('g', { class: 'now', 'aria-hidden': 'true' }));
      layers.now.append(
        el('line', { x1: C, y1: C - 252, x2: C, y2: C - 432 }),
        el('circle', { cx: C, cy: C - 432, r: 7, class: 'now-dot' }),
        el('circle', { cx: C, cy: C - 432, r: 14, class: 'now-halo' }));

      var mid = svg.appendChild(el('g', { class: 'clock-center', 'aria-hidden': 'true' }));
      layers.kicker = mid.appendChild(el('text', { x: C, y: C - 92, class: 'c-kicker' }));
      layers.big = mid.appendChild(el('text', { x: C, y: C + 4, class: 'c-big' }));
      layers.line1 = mid.appendChild(el('text', { x: C, y: C + 76, class: 'c-line' }));
      layers.line2 = mid.appendChild(el('text', { x: C, y: C + 118, class: 'c-line dim' }));
    }

    function renderCenter() {
      if (drag && drag.moved) {
        var p = drag.proposal;
        layers.kicker.textContent = drag.block ? 'MOVE BLOCK' : 'NEW BLOCK';
        layers.big.textContent = P.formatTime(p.start);
        layers.line1.textContent = 'until ' + P.formatTime(p.start + p.duration) + ' · ' + P.formatDuration(p.duration);
        layers.line2.textContent = p.date === dateKey ? '' : (p.date < dateKey ? 'starts the previous day' : 'starts the next day');
        return;
      }
      var now = new Date(), today = dateKey === P.todayKey();
      var minutes = P.unionMinutes(segments.map(function (s) { return [s.from, s.to]; }));
      var seg = segments.find(function (s) { return s.block.id === selected; });
      layers.kicker.textContent = seg ? P.CATEGORIES[seg.block.category].label.toUpperCase() : (today ? 'NOW' : P.localDate(dateKey).toLocaleDateString(undefined, { weekday: 'long' }).toUpperCase());
      layers.big.textContent = seg ? P.formatTime(seg.block.start) : (today ? P.formatTime(now.getHours() * 60 + now.getMinutes()) : String(P.localDate(dateKey).getDate()));
      var title = seg ? seg.block.title : (minutes ? P.formatDuration(minutes) + ' planned' : 'Open day');
      layers.line1.textContent = title.length > 24 ? title.slice(0, 23) + '…' : title;
      layers.line2.textContent = seg ? P.formatDuration(seg.block.duration) : (minutes ? P.formatDuration(P.DAY - minutes) + ' free' : 'drag the ring to plan');
    }

    function tick() {
      var now = new Date();
      var min = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;
      layers.now.style.display = dateKey === P.todayKey() ? '' : 'none';
      layers.now.setAttribute('transform', 'rotate(' + (min / 4).toFixed(3) + ' ' + C + ' ' + C + ')');
      renderCenter();
    }

    function render(blocks, key, selectedId) {
      var sameDay = previousDate === key;
      var focusedId = document.activeElement && layers.blocks.contains(document.activeElement) ? document.activeElement.dataset.id : null;
      dateKey = key;
      selected = selectedId;
      segments = P.assignLanes(P.segmentsForDay(blocks, key));
      var old = previous;
      previous = {};
      layers.blocks.textContent = '';
      segments.forEach(function (seg, i) {
        var b = seg.block, width = (OUTER - INNER) / seg.lanes;
        var r1 = OUTER - seg.lane * width - 3, r0 = OUTER - (seg.lane + 1) * width + 3;
        var d = sector(r1, r0, seg.from + 1.2, seg.to - 1.2);
        var path = el('path', {
          d: d, class: 'seg', tabindex: '0', role: 'button', 'data-id': b.id,
          'aria-pressed': String(b.id === selected),
          'aria-label': b.title + ', ' + P.CATEGORIES[b.category].label + ', ' + P.range(b) + (seg.fromPrev ? ', continued from previous day' : '') + '. Arrow keys move by 15 minutes.'
        });
        path.style.setProperty('--cat', P.CATEGORIES[b.category].color);
        path.style.animationDelay = (sameDay ? 0 : i * 45) + 'ms';
        if (!old[b.id]) path.classList.add('enter');
        else if (old[b.id].d !== d || old[b.id].category !== b.category) path.classList.add('changed');
        if (b.id === selected) path.classList.add('selected');
        previous[b.id] = { d: d, category: b.category, color: P.CATEGORIES[b.category].color };
        layers.blocks.append(path);
        if (b.id === focusedId) path.focus({ preventScroll: true });
      });
      if (sameDay) {
        Object.keys(old).forEach(function (id) {
          if (previous[id]) return;
          var gone = el('path', { d: old[id].d, class: 'seg leave', 'aria-hidden': 'true' });
          gone.style.setProperty('--cat', old[id].color);
          layers.blocks.append(gone);
          setTimeout(function () { gone.remove(); }, 350);
        });
      }
      previousDate = key;
      tick();
    }

    /* Pointer position as minutes and distance from centre, in viewBox units. */
    function locate(event) {
      var box = svg.getBoundingClientRect();
      var x = (event.clientX - box.left) / box.width * 1000 - C;
      var y = (event.clientY - box.top) / box.height * 1000 - C;
      var min = (Math.atan2(y, x) + Math.PI / 2) / (Math.PI * 2) * P.DAY;
      return { min: (min + P.DAY) % P.DAY, r: Math.hypot(x, y) };
    }

    function onTarget(event) {
      return event.target.classList.contains('seg') || event.target.classList.contains('track');
    }

    function propose(total) {
      var day = P.dayNumber(dateKey), start, duration;
      if (drag.block) {
        var abs = P.snap(P.absStart(drag.block) + total);
        var newDay = Math.floor(abs / P.DAY);
        return { date: P.addDays(dateKey, newDay - day), start: abs - newDay * P.DAY, duration: drag.block.duration };
      }
      var a = drag.anchor, z = P.snap(a + total);
      duration = Math.min(P.MAX_DUR, Math.max(P.MIN_DUR, Math.abs(z - a)));
      start = z < a ? a - duration : a;
      var shift = Math.floor(start / P.DAY);
      return { date: P.addDays(dateKey, shift), start: start - shift * P.DAY, duration: duration };
    }

    svg.addEventListener('pointerdown', function (event) {
      if (drag || event.button !== 0 || !onTarget(event)) return;
      var at = locate(event);
      var id = event.target.dataset.id;
      var seg = id && segments.find(function (s) { return s.block.id === id; });
      drag = { id: event.pointerId, block: seg ? seg.block : null, anchor: Math.min(P.snap(at.min), P.DAY - 15), last: at.min, first: at.min, total: 0, moved: false, x: event.clientX, y: event.clientY };
      try { svg.setPointerCapture(event.pointerId); } catch (e) { /* capture is optional */ }
    });

    svg.addEventListener('pointermove', function (event) {
      if (!drag || event.pointerId !== drag.id) return;
      var at = locate(event);
      /* Accumulate the shortest step each time so drags can cross midnight. */
      var step = at.min - drag.last;
      if (step > P.DAY / 2) step -= P.DAY;
      if (step < -P.DAY / 2) step += P.DAY;
      drag.total += step;
      drag.last = at.min;
      if (!drag.moved && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 6) return;
      drag.moved = true;
      svg.classList.add('dragging');
      drag.proposal = propose(drag.block ? drag.total : drag.total + drag.first - drag.anchor);
      var p = drag.proposal;
      var from = (P.dayNumber(p.date) - P.dayNumber(dateKey)) * P.DAY + p.start;
      layers.ghost.setAttribute('d', sector(OUTER + 2, INNER - 2, from, from + p.duration));
      renderCenter();
    });

    function finish(event, cancelled) {
      if (!drag || (event && event.pointerId !== drag.id)) return;
      var done = drag;
      drag = null;
      svg.classList.remove('dragging');
      layers.ghost.setAttribute('d', '');
      renderCenter();
      if (cancelled) return;
      if (!done.moved) { if (done.block) hooks.select(done.block.id); else hooks.select(null); return; }
      if (done.block) hooks.move(done.block.id, done.proposal);
      else hooks.create(done.proposal);
    }
    svg.addEventListener('pointerup', function (e) { finish(e, false); });
    svg.addEventListener('pointercancel', function (e) { finish(e, true); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && drag) finish(null, true); });

    /* Stop touch scrolling only when the finger starts on the ring. */
    svg.addEventListener('touchstart', function (e) { if (onTarget(e)) e.preventDefault(); }, { passive: false });

    svg.addEventListener('keydown', function (event) {
      var id = event.target.dataset && event.target.dataset.id;
      if (!id) return;
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); hooks.select(id); return; }
      var dir = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0;
      if (!dir) return;
      event.preventDefault();
      event.stopPropagation();
      var block = segments.find(function (s) { return s.block.id === id; }).block;
      var abs = P.absStart(block) + dir * 15, day = Math.floor(abs / P.DAY);
      hooks.move(id, { date: P.addDays(block.date, day - P.dayNumber(block.date)), start: abs - day * P.DAY, duration: block.duration });
    });

    buildStatic();
    return { render: render, tick: tick };
  }

  TF.clock = { create: create };
})(window.TF = window.TF || {});
