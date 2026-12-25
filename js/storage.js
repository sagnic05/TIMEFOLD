/* TIMEFOLD: persistence, validation of saved and imported data. */
(function (TF) {
  'use strict';

  var KEY = 'timefold.v1';
  var BACKUP = 'timefold.corrupt-backup';
  var P = TF.planner;

  function blank() {
    return { blocks: [], sessions: [], active: null, settings: { motion: 'system', introSeen: false } };
  }

  function isObj(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }
  function isSpan(s) {
    return Array.isArray(s) && s.length === 2 && Number.isFinite(s[0]) && s[0] > 0 &&
      (s[1] === null || (Number.isFinite(s[1]) && s[1] >= s[0]));
  }

  function cleanBlock(b) {
    if (!isObj(b) || typeof b.id !== 'string' || !b.id || Object.keys(P.validate(b)).length) return null;
    var out = { id: b.id, title: b.title.trim(), date: b.date, start: b.start, duration: b.duration, category: b.category, notes: b.notes || '' };
    if (b.sample === true) out.sample = true;
    return out;
  }

  function cleanSession(s, live) {
    if (!isObj(s) || typeof s.id !== 'string' || typeof s.title !== 'string') return null;
    if (!Object.prototype.hasOwnProperty.call(P.CATEGORIES, s.category)) return null;
    if (!Number.isFinite(s.targetMs) || s.targetMs <= 0 || s.targetMs > P.MAX_DUR * 60000) return null;
    if (!Array.isArray(s.spans) || !s.spans.every(isSpan)) return null;
    /* Only the last span of a running session may be open. */
    var open = s.spans.filter(function (x) { return x[1] === null; }).length;
    if (open && (!live || open > 1 || s.spans[s.spans.length - 1][1] !== null)) return null;
    var out = { id: s.id, blockId: String(s.blockId || ''), title: s.title.slice(0, 80), category: s.category, targetMs: s.targetMs, spans: s.spans.map(function (x) { return x.slice(); }) };
    if (!live) out.status = s.status === 'completed' ? 'completed' : 'ended';
    return out;
  }

  /* Keeps every valid entry and counts what had to be dropped. */
  function sanitize(raw) {
    var data = blank(), dropped = 0, seen = {};
    if (!isObj(raw) || !Array.isArray(raw.blocks) || !Array.isArray(raw.sessions)) return null;
    raw.blocks.forEach(function (b) {
      var c = cleanBlock(b);
      if (c && !seen['b' + c.id]) { seen['b' + c.id] = 1; data.blocks.push(c); } else dropped++;
    });
    raw.sessions.forEach(function (s) {
      var c = cleanSession(s, false);
      if (c && !seen['s' + c.id]) { seen['s' + c.id] = 1; data.sessions.push(c); } else dropped++;
    });
    if (raw.active) {
      data.active = cleanSession(raw.active, true);
      if (!data.active) dropped++;
    }
    if (isObj(raw.settings)) {
      if (['system', 'reduce', 'full'].indexOf(raw.settings.motion) > -1) data.settings.motion = raw.settings.motion;
      data.settings.introSeen = raw.settings.introSeen === true;
    }
    return { data: data, dropped: dropped };
  }

  var backend = null;
  try {
    var probe = 'timefold.probe';
    window.localStorage.setItem(probe, '1');
    window.localStorage.removeItem(probe);
    backend = window.localStorage;
  } catch (e) {
    /* Storage may be blocked, or full. Reading can still work when full. */
    try { window.localStorage.getItem(KEY); backend = window.localStorage; } catch (e2) { backend = null; }
  }

  function load() {
    if (!backend) return { data: blank(), warning: 'Storage is unavailable in this browser. You can plan, but nothing will survive a refresh. Export your data to keep it.' };
    var text;
    try { text = backend.getItem(KEY); } catch (e) { return { data: blank(), warning: 'Saved data could not be read.' }; }
    if (text === null) return { data: blank() };
    var result = null;
    try { result = sanitize(JSON.parse(text)); } catch (e) { result = null; }
    if (result && !result.dropped) return { data: result.data };
    var kept = true;
    try { backend.setItem(BACKUP, text); } catch (e) { kept = false; }
    return {
      data: result ? result.data : blank(),
      warning: (result ? result.dropped + ' damaged item(s) were skipped. ' : 'Saved data was damaged, so TIMEFOLD started fresh. ') +
        (kept ? 'The original is kept in localStorage under "' + BACKUP + '".' : '')
    };
  }

  function save(data) {
    if (!backend) return false;
    try { backend.setItem(KEY, JSON.stringify(data)); return true; } catch (e) { return false; }
  }

  function exportText(data) {
    return JSON.stringify({ app: 'TIMEFOLD', version: 1, exportedAt: new Date().toISOString(), blocks: data.blocks, sessions: data.sessions }, null, 2);
  }

  /* Imports are strict: one bad entry rejects the whole file. */
  function parseImport(text) {
    var raw;
    try { raw = JSON.parse(text); } catch (e) { return { error: 'That file is not valid JSON.' }; }
    if (!isObj(raw) || raw.app !== 'TIMEFOLD') return { error: 'That file is not a TIMEFOLD export.' };
    if (raw.version !== 1) return { error: 'This export version is not supported.' };
    var result = sanitize({ blocks: raw.blocks, sessions: raw.sessions });
    if (!result) return { error: 'The export is missing its blocks or sessions list.' };
    if (result.dropped) return { error: result.dropped + ' entr' + (result.dropped === 1 ? 'y is' : 'ies are') + ' invalid or duplicated. Nothing was imported.' };
    return { blocks: result.data.blocks, sessions: result.data.sessions };
  }

  TF.storage = { KEY: KEY, load: load, save: save, exportText: exportText, parseImport: parseImport };
})(window.TF = window.TF || {});
