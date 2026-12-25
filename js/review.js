/* TIMEFOLD: daily review calculations and panel. */
(function (TF) {
  'use strict';

  var P = TF.planner;

  function compute(data, key, now) {
    var segs = P.segmentsForDay(data.blocks, key);
    var occupied = P.unionMinutes(segs.map(function (s) { return [s.from, s.to]; }));
    var scheduled = segs.reduce(function (n, s) { return n + (s.to - s.from); }, 0);
    var sessions = data.sessions.slice();
    if (data.active) sessions.push(data.active);

    var cats = {};
    function cat(id) { return cats[id] || (cats[id] = { id: id, planned: 0, actual: null }); }
    segs.forEach(function (s) { cat(s.block.category).planned += s.to - s.from; });
    var focusMs = null;
    sessions.forEach(function (s) {
      var ms = TF.focus.msOnDay(s, key, now);
      if (ms <= 0) return;
      focusMs = (focusMs || 0) + ms;
      var c = cat(s.category);
      c.actual = (c.actual || 0) + ms / 60000;
    });

    return {
      segments: segs,
      occupied: occupied,
      overlap: scheduled - occupied,
      unallocated: P.DAY - occupied,
      focusMinutes: focusMs === null ? null : focusMs / 60000,
      categories: Object.keys(P.CATEGORIES).filter(function (id) { return cats[id]; }).map(function (id) { return cats[id]; })
    };
  }

  function actualText(min) {
    if (min === null) return 'not recorded';
    return min < 1 ? '<1m' : P.formatDuration(min);
  }

  function render(root, data, key, now) {
    var h = TF.h, r = compute(data, key, now);
    root.textContent = '';
    if (!r.segments.length && r.focusMinutes === null) {
      root.append(h('div', { class: 'empty' },
        h('h3', null, 'Nothing to review yet'),
        h('p', null, 'Plan a block, then run a focus session from it. This panel compares what you planned with what you did.'),
        h('button', { class: 'btn primary', type: 'button', 'data-action': 'add' }, 'Add block')));
      return;
    }

    function stat(label, value) { return h('div', { class: 'stat' }, h('dt', null, label), h('dd', null, value)); }
    root.append(h('dl', { class: 'stats' },
      stat('Planned time', P.formatDuration(r.occupied)),
      stat('Unallocated', P.formatDuration(r.unallocated)),
      stat('Actual focus', r.focusMinutes === null ? '—' : actualText(r.focusMinutes))));
    if (r.overlap > 0) root.append(h('p', { class: 'hint' }, 'Overlaps (' + P.formatDuration(r.overlap) + ') are counted once in planned time. Category rows count each block in full.'));

    root.append(h('h3', null, 'Shape of the day'));
    var strip = h('div', { class: 'strip', role: 'img', 'aria-label': r.segments.length + ' blocks covering ' + P.formatDuration(r.occupied) + ' of 24 hours' });
    P.assignLanes(r.segments).forEach(function (s) {
      var bar = h('span');
      bar.style.left = (s.from / P.DAY * 100) + '%';
      bar.style.width = ((s.to - s.from) / P.DAY * 100) + '%';
      bar.style.top = (s.lane / s.lanes * 100) + '%';
      bar.style.height = (100 / s.lanes) + '%';
      bar.style.background = P.CATEGORIES[s.block.category].color;
      strip.append(bar);
    });
    root.append(strip, h('div', { class: 'strip-axis', 'aria-hidden': 'true' }, h('span', null, '00'), h('span', null, '06'), h('span', null, '12'), h('span', null, '18'), h('span', null, '24')));

    root.append(h('h3', null, 'Planned and actual'));
    var max = Math.max.apply(null, r.categories.map(function (c) { return Math.max(c.planned, c.actual || 0); }).concat(1));
    var list = h('ul', { class: 'compare' });
    r.categories.forEach(function (c) {
      var meta = P.CATEGORIES[c.id];
      var planned = h('i', { class: 'bar planned' }), actual = h('i', { class: 'bar actual' });
      planned.style.width = (c.planned / max * 100) + '%';
      actual.style.width = ((c.actual || 0) / max * 100) + '%';
      planned.style.color = actual.style.color = meta.color;
      list.append(h('li', null,
        h('div', { class: 'compare-head' }, h('strong', null, meta.label),
          h('span', null, 'Planned ' + P.formatDuration(c.planned) + ' · Actual ' + actualText(c.actual))),
        planned, actual));
    });
    root.append(list, h('p', { class: 'hint' }, 'Outlined bar: planned. Solid bar: recorded focus time.'));
  }

  TF.review = { compute: compute, render: render };
})(window.TF = window.TF || {});
