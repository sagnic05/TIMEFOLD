/* TIMEFOLD: application state and interface wiring. */
(function (TF) {
  'use strict';

  var P = TF.planner, F = TF.focus, S = TF.storage;
  var $ = function (id) { return document.getElementById(id); };

  /* Tiny DOM builder. Strings become text nodes, so user content is never parsed as HTML. */
  TF.h = function (tag, attrs) {
    var node = document.createElement(tag);
    for (var k in attrs) node.setAttribute(k, attrs[k]);
    for (var i = 2; i < arguments.length; i++) if (arguments[i] != null) node.append(arguments[i]);
    return node;
  };
  var h = TF.h;

  var loaded = S.load();
  var data = loaded.data;
  var current = P.todayKey();
  var lastToday = current;
  var selected = null;
  var tab = 'schedule';
  var clock;
  var undoAction = null, toastTimer = null;

  /* ---------- persistence and rendering ---------- */

  function banner(text) {
    $('banner').textContent = text || '';
    $('banner').hidden = !text;
  }
  function commit() {
    if (!S.save(data)) banner('Changes could not be saved. Storage is unavailable or full, so export your data to keep it.');
    render();
  }
  function find(id) { return data.blocks.find(function (b) { return b.id === id; }); }

  function render() {
    var date = P.localDate(current);
    $('date-title').textContent = (current === P.todayKey() ? 'Today · ' : '') + date.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
    $('date-pick').value = current;
    if (selected && !P.segmentsForDay(data.blocks, current).some(function (s) { return s.block.id === selected; })) selected = null;
    clock.render(data.blocks, current, selected);
    renderList();
    renderDetails();
    if (tab === 'review') TF.review.render($('view-review'), data, current, Date.now());
    renderFocus();
  }

  function renderList() {
    var list = $('list'), foot = $('list-foot');
    var segs = P.segmentsForDay(data.blocks, current);
    var had = list.contains(document.activeElement) ? document.activeElement.dataset.id : null;
    list.textContent = '';
    foot.textContent = '';
    segs.forEach(function (seg) {
      var b = seg.block;
      var clash = segs.some(function (o) { return o !== seg && o.from < seg.to && seg.from < o.to; });
      var note = [P.formatDuration(b.duration), P.CATEGORIES[b.category].label];
      if (seg.fromPrev) note.push('from previous day');
      if (seg.toNext) note.push('into next day');
      if (b.sample) note.push('sample');
      var button = h('button', { type: 'button', class: 'item' + (b.id === selected ? ' selected' : ''), 'data-id': b.id, 'aria-pressed': String(b.id === selected) },
        h('span', { class: 'time' }, P.formatTime(seg.from), h('small', null, seg.to === P.DAY ? '24:00' : P.formatTime(seg.to))),
        h('span', { class: 'what' }, h('strong', null, b.title), h('small', null, note.join(' · '))),
        clash ? h('span', { class: 'flag' }, 'Overlap') : null);
      button.style.setProperty('--cat', P.CATEGORIES[b.category].color);
      list.append(h('li', null, button));
      if (b.id === had) button.focus({ preventScroll: true });
    });

    var sampleExists = data.blocks.some(function (b) { return b.sample; });
    if (!segs.length) {
      foot.append(h('div', { class: 'empty' },
        h('h3', null, data.blocks.length ? 'This day is open' : 'Fold your first day'),
        h('p', null, 'Drag across the clock ring, or add a block with the form.'),
        h('div', { class: 'row center' },
          h('button', { type: 'button', class: 'btn primary', 'data-action': 'add' }, 'Add block'),
          h('button', { type: 'button', class: 'btn', 'data-action': 'sample' }, 'Load sample day'))));
    }
    if (sampleExists) foot.append(h('button', { type: 'button', class: 'btn small', 'data-action': 'unsample' }, 'Remove sample blocks'));
  }

  function renderDetails() {
    var root = $('details'), b = selected && find(selected);
    root.textContent = '';
    if (!b) return;
    var focused = data.active && data.active.blockId === b.id;
    function act(name, label, cls) { return h('button', { type: 'button', class: 'btn small ' + (cls || ''), 'data-action': name }, label); }
    var card = h('section', { class: 'card', 'aria-label': 'Selected block' },
      h('p', { class: 'kicker' }, P.CATEGORIES[b.category].label),
      h('h2', null, b.title),
      h('p', null, P.localDate(b.date).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) + ' · ' + P.range(b) + ' · ' + P.formatDuration(b.duration)),
      b.notes ? h('p', { class: 'notes' }, b.notes) : null,
      h('div', { class: 'row' },
        act('focus', focused ? 'Open focus' : 'Start focus', 'primary'),
        act('edit', 'Edit'), act('duplicate', 'Duplicate'), act('delete', 'Delete', 'warn')));
    card.style.setProperty('--cat', P.CATEGORIES[b.category].color);
    root.append(card);
  }

  /* ---------- toast and confirmation ---------- */

  function toast(text, undo) {
    clearTimeout(toastTimer);
    undoAction = undo || null;
    /* A modal dialog sits above the page, so the toast has to live inside it to be usable. */
    ($('focus').open ? $('focus') : document.body).append($('toast'));
    $('toast-text').textContent = text;
    $('toast-undo').hidden = !undo;
    $('toast').hidden = false;
    toastTimer = setTimeout(function () { $('toast').hidden = true; undoAction = null; }, undo ? 9000 : 4500);
  }

  function ask(title, text, yesLabel) {
    var dialog = $('confirm');
    $('confirm-title').textContent = title;
    $('confirm-text').textContent = text;
    $('confirm-yes').textContent = yesLabel;
    dialog.returnValue = '';
    dialog.showModal();
    $('confirm-no').focus();
    return new Promise(function (resolve) {
      dialog.addEventListener('close', function () { resolve(dialog.returnValue === 'yes'); }, { once: true });
    });
  }

  /* ---------- editor ---------- */

  var form = $('form');
  var editing = null;      /* id of the block being edited, or null for a new one */
  var overlapOk = false;

  function openEditor(block, title) {
    editing = block.id || null;
    $('editor-title').textContent = title || (editing ? 'Edit block' : 'New block');
    form.elements.title.value = block.title || '';
    form.elements.date.value = block.date;
    form.elements.start.value = P.formatTime(block.start);
    form.elements.hours.value = Math.floor(block.duration / 60);
    form.elements.minutes.value = block.duration % 60;
    form.elements.category.value = block.category || 'study';
    form.elements.notes.value = block.notes || '';
    clearErrors();
    updateEndHint();
    $('editor').showModal();
    form.elements.title.focus();
  }

  function readForm() {
    var hours = form.elements.hours.value, minutes = form.elements.minutes.value;
    var duration = Number(hours || 0) * 60 + Number(minutes || 0);
    if (Number(minutes) > 59 || Number(minutes) < 0 || Number(hours) < 0) duration = NaN;
    return {
      id: editing, title: form.elements.title.value.trim(), date: form.elements.date.value,
      start: P.parseTime(form.elements.start.value), duration: duration,
      category: form.elements.category.value, notes: form.elements.notes.value.trim()
    };
  }

  function clearErrors() {
    form.querySelectorAll('.error').forEach(function (n) { n.textContent = ''; });
    form.querySelectorAll('[aria-invalid]').forEach(function (n) { n.removeAttribute('aria-invalid'); });
    $('conflict').hidden = true;
    $('save').hidden = false;
    overlapOk = false;
  }

  function updateEndHint() {
    var b = readForm();
    $('end-hint').textContent = b.start !== null && b.duration >= P.MIN_DUR && b.duration <= P.MAX_DUR
      ? 'Ends at ' + P.formatTime(b.start + b.duration) + (b.start + b.duration > P.DAY ? ' the next day' : (b.start + b.duration === P.DAY ? ' (midnight)' : ''))
      : '';
  }

  function submit() {
    var b = readForm(), errors = P.validate(b), keys = Object.keys(errors);
    var allowed = overlapOk;
    clearErrors();
    if (keys.length) {
      keys.forEach(function (k) {
        $('err-' + k).textContent = errors[k];
        var input = form.elements[k === 'duration' ? 'hours' : k];
        input.setAttribute('aria-invalid', 'true');
      });
      form.querySelector('[aria-invalid]').focus();
      return;
    }
    var clashes = P.conflicts(data.blocks, b);
    if (clashes.length && !allowed) {
      var ul = $('conflict-list');
      ul.textContent = '';
      clashes.slice(0, 5).forEach(function (c) {
        var from = Math.max(P.absStart(b), P.absStart(c));
        var to = Math.min(P.absStart(b) + b.duration, P.absStart(c) + c.duration);
        ul.append(h('li', null, '“' + c.title + '” (' + P.range(c) + ') shares ' + P.formatDuration(to - from) + '.'));
      });
      if (clashes.length > 5) ul.append(h('li', null, 'And ' + (clashes.length - 5) + ' more.'));
      $('conflict').hidden = false;
      $('save').hidden = true;
      $('adjust').focus();
      return;
    }
    var existing = editing && find(editing);
    if (existing) {
      delete existing.sample; /* an edited sample block is now the user's own */
      Object.assign(existing, b);
    } else {
      b.id = P.newId();
      data.blocks.push(b);
    }
    selected = b.id;
    if (!P.segmentsForDay([b], current).length) current = b.date;
    $('editor').close();
    commit();
    toast(existing ? 'Block updated.' : 'Block added.');
  }

  function addBlock() {
    var now = new Date();
    var from = current === P.todayKey() ? now.getHours() * 60 + now.getMinutes() : 540;
    var start = P.freeSlot(data.blocks, current, from, 60);
    openEditor({ date: current, start: start === null ? 540 : start, duration: 60 });
  }

  function duplicate(b) {
    var slot = P.freeSlot(data.blocks, b.date, b.start + b.duration, b.duration);
    openEditor({ title: b.title, date: b.date, start: slot === null ? b.start : slot, duration: b.duration, category: b.category, notes: b.notes }, 'Duplicate block');
  }

  function remove(b) {
    var index = data.blocks.indexOf(b);
    data.blocks.splice(index, 1);
    selected = null;
    commit();
    toast('Deleted “' + b.title + '”.', function () {
      if (!find(b.id)) data.blocks.splice(index, 0, b);
      selected = b.id;
      commit();
    });
  }

  /* A drag or arrow-key move: save straight away unless it creates an overlap. */
  function moveBlock(id, p) {
    var b = find(id);
    if (!b || (b.date === p.date && b.start === p.start)) { selected = id; render(); return; }
    var candidate = Object.assign({}, b, p);
    if (P.conflicts(data.blocks, candidate).length) {
      openEditor(candidate, 'Move block');
      submit(); /* shows the conflict explanation */
      return;
    }
    var before = { date: b.date, start: b.start, sample: b.sample };
    Object.assign(b, p);
    delete b.sample;
    selected = id;
    commit();
    toast('Moved to ' + P.formatTime(b.start) + '.', function () {
      b.date = before.date;
      b.start = before.start;
      if (before.sample) b.sample = true;
      commit();
    });
  }

  function loadSample() {
    var added = 0, skipped = 0;
    P.sampleBlocks(current).forEach(function (b) {
      if (P.conflicts(data.blocks, b).length) skipped++;
      else { data.blocks.push(b); added++; }
    });
    commit();
    toast(added + ' sample blocks added.' + (skipped ? ' ' + skipped + ' skipped to protect your own blocks.' : ''));
  }

  function removeSample() {
    var before = data.blocks.slice();
    data.blocks = data.blocks.filter(function (b) { return !b.sample; });
    var removed = before.filter(function (b) { return b.sample; });
    commit();
    toast('Removed ' + removed.length + ' sample blocks.', function () {
      removed.forEach(function (b) { if (!find(b.id)) data.blocks.push(b); });
      commit();
    });
  }

  function select(id) {
    selected = id;
    if (id) showTab('schedule'); else render();
  }

  /* ---------- focus mode ---------- */

  var completed = null;   /* last session that reached zero, shown until dismissed */

  function startFocus(b) {
    if (data.active) {
      openFocus();
      if (data.active.blockId !== b.id) toast('A session is already running for “' + data.active.title + '”. End it first.');
      return;
    }
    completed = null;
    F.start(data, b, Date.now());
    commit();
    openFocus();
  }

  function openFocus() {
    if (!$('focus').open) $('focus').showModal();
    renderFocus();
    $('f-toggle').focus();
  }

  function renderFocus() {
    var a = data.active, now = Date.now();
    var shown = a || completed;
    $('dock').hidden = !a;
    if (!shown) {
      if ($('focus').open) $('focus').close();
      document.title = 'TIMEFOLD: 24-hour planner';
      return;
    }
    var left = a ? F.remaining(a, now) : 0;
    var running = a && F.isRunning(a);
    var done = shown.targetMs - left;
    var state = !a ? 'Session complete' : running ? 'Focusing' : 'Paused';
    $('dock-state').textContent = state;
    $('dock-title').textContent = shown.title;
    $('dock-time').textContent = F.clockText(left);
    $('focus-state').textContent = state;
    $('focus-title').textContent = shown.title;
    $('countdown').textContent = a ? F.clockText(left) : 'Done';
    $('focus-sub').textContent = a ? 'remaining of ' + P.formatDuration(shown.targetMs / 60000) : P.formatDuration(shown.targetMs / 60000) + ' recorded';
    $('ring-fill').style.strokeDashoffset = String(100 - Math.min(100, done / shown.targetMs * 100));
    $('focus').classList.toggle('complete', !a);
    $('f-toggle').textContent = running ? 'Pause' : 'Resume';
    ['f-toggle', 'f-reset', 'f-end'].forEach(function (id) { $(id).hidden = !a; });
    $('f-close').textContent = a ? 'Minimise' : 'Close';
    document.title = a ? F.clockText(left) + ' · ' + shown.title : 'Session complete · TIMEFOLD';
  }

  function checkFocus() {
    var done = F.check(data, Date.now());
    if (!done) return false;
    completed = done;
    commit();
    if (!$('focus').open && !document.querySelector('dialog[open]')) openFocus();
    else toast('Focus session complete: ' + done.title);
    return true;
  }

  function wireFocus() {
    $('dock').addEventListener('click', openFocus);
    $('f-toggle').addEventListener('click', function () {
      if (checkFocus() || !data.active) return;
      if (F.isRunning(data.active)) F.pause(data, Date.now()); else F.resume(data, Date.now());
      commit();
    });
    $('f-reset').addEventListener('click', function () {
      if (!data.active) return;
      var before = data.active.spans.map(function (s) { return s.slice(); });
      var id = data.active.id;
      F.reset(data);
      commit();
      toast('Timer reset. It is paused at the full length.', function () {
        if (data.active && data.active.id === id) { data.active.spans = before; commit(); }
      });
    });
    $('f-end').addEventListener('click', function () {
      var saved = F.end(data, Date.now());
      if (saved && saved.status === 'completed') completed = saved;
      else $('focus').close();
      commit();
      if (!completed) toast(saved ? 'Session saved: ' + P.formatDuration(F.elapsed(saved, 0) / 60000) + ' of focus.' : 'Session discarded. No time had passed.');
    });
    $('f-close').addEventListener('click', function () { $('focus').close(); });
    $('focus').addEventListener('close', function () {
      completed = null;
      document.body.append($('toast'));
      renderFocus();
    });
  }

  /* ---------- tabs, data, motion ---------- */

  var TABS = ['schedule', 'review', 'settings'];
  function showTab(name) {
    tab = name;
    TABS.forEach(function (t) {
      $('tab-' + t).setAttribute('aria-selected', String(t === name));
      $('tab-' + t).tabIndex = t === name ? 0 : -1;
      $('view-' + t).hidden = t !== name;
    });
    render();
  }

  function exportData() {
    var url = URL.createObjectURL(new Blob([S.exportText(data)], { type: 'application/json' }));
    var a = h('a', { href: url, download: 'timefold-' + P.todayKey() + '.json' });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    toast('Export downloaded.');
  }

  function importData(file) {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) { toast('That file is too large to be a TIMEFOLD export.'); return; }
    var reader = new FileReader();
    reader.onerror = function () { toast('The file could not be read.'); };
    reader.onload = function () {
      var result = S.parseImport(String(reader.result));
      if (result.error) { toast(result.error); return; }
      if (data.active) { toast('End the running focus session before importing.'); return; }
      ask('Replace your data?', 'This replaces ' + data.blocks.length + ' block(s) and ' + data.sessions.length + ' session(s) with ' + result.blocks.length + ' block(s) and ' + result.sessions.length + ' session(s).', 'Replace').then(function (yes) {
        if (!yes) return;
        var before = { blocks: data.blocks, sessions: data.sessions };
        data.blocks = result.blocks;
        data.sessions = result.sessions;
        selected = null;
        commit();
        toast('Import complete.', function () {
          data.blocks = before.blocks;
          data.sessions = before.sessions;
          commit();
        });
      });
    };
    reader.readAsText(file);
  }

  var systemMotion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  function reduced() {
    var m = data.settings.motion;
    return m === 'reduce' || (m === 'system' && !!(systemMotion && systemMotion.matches));
  }
  function applyMotion() {
    document.documentElement.classList.toggle('reduce', reduced());
    $('motion').value = data.settings.motion;
  }

  /* ---------- intro ---------- */

  var introTimer = null;
  function endIntro() {
    clearTimeout(introTimer);
    var intro = $('intro');
    if (intro.hidden) return;
    intro.hidden = true;
    setInert(false);
  }
  function setInert(on) {
    document.querySelectorAll('body > header, body > main').forEach(function (n) { n.inert = on; });
  }
  function playIntro() {
    try {
      var intro = $('intro'), marks = $('intro-marks');
      marks.textContent = '';
      for (var i = 0; i < 24; i++) {
        var a = i / 24 * Math.PI * 2 - Math.PI / 2;
        var line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        line.setAttribute('x1', 200 + 142 * Math.cos(a));
        line.setAttribute('y1', 200 + 142 * Math.sin(a));
        line.setAttribute('x2', 200 + (i % 6 ? 150 : 128) * Math.cos(a));
        line.setAttribute('y2', 200 + (i % 6 ? 150 : 128) * Math.sin(a));
        line.style.animationDelay = (250 + i * 55) + 'ms';
        marks.append(line);
      }
      intro.hidden = false;
      setInert(true);
      $('skip').focus();
      introTimer = setTimeout(function () {
        endIntro();
        /* Reveal the day's blocks around the ring. */
        var svg = $('clock');
        svg.querySelectorAll('.seg').forEach(function (seg, n) {
          seg.classList.remove('enter', 'changed');
          void seg.getBoundingClientRect();
          seg.style.animationDelay = (n * 70) + 'ms';
          seg.classList.add('enter');
        });
      }, 2500);
    } catch (e) { endIntro(); }
  }

  /* ---------- events ---------- */

  function go(key) {
    if (!P.isDateKey(key)) return;
    current = key;
    selected = null;
    render();
  }

  var actions = {
    add: addBlock,
    sample: loadSample,
    unsample: removeSample,
    edit: function () { openEditor(find(selected)); },
    duplicate: function () { duplicate(find(selected)); },
    delete: function () { remove(find(selected)); },
    focus: function () { startFocus(find(selected)); }
  };

  function wire() {
    document.addEventListener('click', function (e) {
      var button = e.target.closest('[data-action]');
      if (button) actions[button.dataset.action]();
    });
    $('list').addEventListener('click', function (e) {
      var item = e.target.closest('.item');
      if (item) { selected = item.dataset.id; render(); }
    });
    $('prev').addEventListener('click', function () { go(P.addDays(current, -1)); });
    $('next').addEventListener('click', function () { go(P.addDays(current, 1)); });
    $('today').addEventListener('click', function () { go(P.todayKey()); });
    $('date-pick').addEventListener('change', function (e) { go(e.target.value); });

    form.addEventListener('submit', function (e) { e.preventDefault(); submit(); });
    form.addEventListener('input', function () {
      $('conflict').hidden = true;
      $('save').hidden = false;
      overlapOk = false;
      updateEndHint();
    });
    $('cancel').addEventListener('click', function () { $('editor').close(); });
    $('adjust').addEventListener('click', function () {
      $('conflict').hidden = true;
      $('save').hidden = false;
      form.elements.start.focus();
    });
    $('keep').addEventListener('click', function () { overlapOk = true; submit(); });

    $('confirm-yes').addEventListener('click', function () { $('confirm').close('yes'); });
    $('confirm-no').addEventListener('click', function () { $('confirm').close('no'); });

    $('toast-undo').addEventListener('click', function () {
      var undo = undoAction;
      undoAction = null;
      $('toast').hidden = true;
      if (undo) undo();
    });

    TABS.forEach(function (name, i) {
      var t = $('tab-' + name);
      t.addEventListener('click', function () { showTab(name); });
      t.addEventListener('keydown', function (e) {
        var dir = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (!dir) return;
        e.preventDefault();
        e.stopPropagation();
        var next = TABS[(i + dir + TABS.length) % TABS.length];
        showTab(next);
        $('tab-' + next).focus();
      });
    });

    $('export').addEventListener('click', exportData);
    $('import').addEventListener('click', function () { $('import-file').click(); });
    $('import-file').addEventListener('change', function (e) { importData(e.target.files[0]); e.target.value = ''; });
    $('motion').addEventListener('change', function (e) { data.settings.motion = e.target.value; applyMotion(); commit(); });
    if (systemMotion && systemMotion.addEventListener) systemMotion.addEventListener('change', applyMotion);
    $('replay').addEventListener('click', function () {
      if (reduced()) toast('The intro is off while reduced motion is on.');
      else playIntro();
    });
    $('skip').addEventListener('click', endIntro);

    document.addEventListener('keydown', function (e) {
      if (!$('intro').hidden) { if (e.key === 'Escape') endIntro(); return; }
      if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return;
      if (e.target.closest && e.target.closest('input, select, textarea')) return;
      if (e.key === 'n' || e.key === 'N') { e.preventDefault(); addBlock(); }
      else if (e.key === 't' || e.key === 'T') go(P.todayKey());
      else if (e.key === 'ArrowLeft') go(P.addDays(current, -1));
      else if (e.key === 'ArrowRight') go(P.addDays(current, 1));
    });

    document.addEventListener('visibilitychange', function () {
      document.documentElement.classList.toggle('paused', document.hidden);
      if (!document.hidden) { if (!checkFocus()) render(); }
    });

    /* Another tab changed the data: adopt it so two sessions can never run at once. */
    window.addEventListener('storage', function (e) {
      if (e.key !== S.KEY && e.key !== null) return;
      data = S.load().data;
      if ($('editor').open) $('editor').close();
      applyMotion();
      render();
    });
  }

  function tick() {
    var today = P.todayKey();
    if (today !== lastToday) {
      if (current === lastToday) current = today;
      lastToday = today;
      render();
    }
    if (checkFocus()) return;
    clock.tick();
    if (data.active) {
      renderFocus();
      if (tab === 'review' && F.isRunning(data.active)) TF.review.render($('view-review'), data, current, Date.now());
    }
  }

  function init() {
    Object.keys(P.CATEGORIES).forEach(function (id) {
      var c = P.CATEGORIES[id];
      form.elements.category.append(h('option', { value: id }, c.label));
      var item = h('li', null, c.label);
      item.style.setProperty('--cat', c.color);
      $('legend').append(item);
    });
    clock = TF.clock.create($('clock'), {
      select: select,
      move: moveBlock,
      create: function (p) { openEditor({ date: p.date, start: p.start, duration: p.duration }); }
    });
    wire();
    wireFocus();
    applyMotion();
    banner(loaded.warning);
    render();
    checkFocus();
    setInterval(tick, 500);
    if (!data.settings.introSeen) {
      data.settings.introSeen = true;
      S.save(data);
      if (!reduced() && !data.active && !completed) playIntro();
    }
  }

  init();
})(window.TF = window.TF || {});
