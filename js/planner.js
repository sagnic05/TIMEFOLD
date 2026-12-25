/* TIMEFOLD: dates, block model and scheduling rules. Pure functions, no DOM. */
(function (TF) {
  'use strict';

  var DAY = 1440;
  var MIN_DUR = 60;
  var MAX_DUR = 1440;
  var CATEGORIES = {
    study:    { label: 'Study',    color: '#3fd5f5' },
    work:     { label: 'Work',     color: '#a78bfa' },
    personal: { label: 'Personal', color: '#f48fb1' },
    rest:     { label: 'Rest',     color: '#7d9be8' },
    exercise: { label: 'Exercise', color: '#5ee0a0' },
    other:    { label: 'Other',    color: '#f2c14e' }
  };

  function pad(n) { return String(n).padStart(2, '0'); }

  /* Date keys are local calendar dates. Arithmetic on them goes through Date.UTC
     purely as a day counter, so time zones and DST can never shift a date. */
  function keyFromDate(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function todayKey() { return keyFromDate(new Date()); }
  function dayNumber(key) {
    var p = key.split('-').map(Number);
    return Math.round(Date.UTC(p[0], p[1] - 1, p[2]) / 864e5);
  }
  function keyFromDayNumber(n) {
    var d = new Date(n * 864e5);
    return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
  }
  function isDateKey(k) {
    return typeof k === 'string' && /^(19|20|21)\d\d-\d\d-\d\d$/.test(k) && keyFromDayNumber(dayNumber(k)) === k;
  }
  function addDays(key, n) { return keyFromDayNumber(dayNumber(key) + n); }
  function localDate(key) {
    var p = key.split('-').map(Number);
    return new Date(p[0], p[1] - 1, p[2]);
  }

  function formatTime(min) {
    var m = ((min % DAY) + DAY) % DAY;
    return pad(Math.floor(m / 60)) + ':' + pad(m % 60);
  }
  function parseTime(str) {
    var m = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(str || '');
    return m ? Number(m[1]) * 60 + Number(m[2]) : null;
  }
  function formatDuration(min) {
    min = Math.round(min);
    var h = Math.floor(min / 60), m = min % 60;
    if (!h) return m + 'm';
    return h + 'h' + (m ? ' ' + m + 'm' : '');
  }
  function range(block) {
    var end = block.start + block.duration;
    return formatTime(block.start) + '–' + formatTime(end) + (end > DAY ? ' (+1 day)' : '');
  }

  function absStart(b) { return dayNumber(b.date) * DAY + b.start; }

  function newId() { return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8); }

  /* Returns {field: message}. Empty object means valid. */
  function validate(b) {
    var errors = {};
    if (!b || typeof b.title !== 'string' || !b.title.trim()) errors.title = 'Enter a title.';
    else if (b.title.trim().length > 80) errors.title = 'Keep the title to 80 characters or fewer.';
    if (!b || !isDateKey(b.date)) errors.date = 'Choose a valid date.';
    if (!b || !Number.isInteger(b.start) || b.start < 0 || b.start >= DAY) errors.start = 'Enter a valid start time.';
    if (!b || !Number.isInteger(b.duration) || b.duration < MIN_DUR || b.duration > MAX_DUR) errors.duration = 'Duration must be between 1 and 24 hours.';
    if (!b || !Object.prototype.hasOwnProperty.call(CATEGORIES, b.category)) errors.category = 'Choose a category.';
    if (b && b.notes != null && (typeof b.notes !== 'string' || b.notes.length > 1000)) errors.notes = 'Keep notes to 1000 characters or fewer.';
    return errors;
  }

  /* Blocks that share any time with the candidate, including across midnight. */
  function conflicts(blocks, candidate) {
    var s = absStart(candidate), e = s + candidate.duration;
    return blocks.filter(function (b) {
      if (b.id === candidate.id) return false;
      var bs = absStart(b);
      return bs < e && s < bs + b.duration;
    });
  }

  /* The portions of all blocks that fall on one day, in minutes from 00:00. */
  function segmentsForDay(blocks, key) {
    var from = dayNumber(key) * DAY, to = from + DAY;
    return blocks.reduce(function (out, b) {
      var s = absStart(b), e = s + b.duration;
      if (s < to && e > from) {
        out.push({ block: b, from: Math.max(s, from) - from, to: Math.min(e, to) - from, fromPrev: s < from, toNext: e > to });
      }
      return out;
    }, []).sort(function (a, b) { return a.from - b.from || a.to - b.to || a.block.title.localeCompare(b.block.title); });
  }

  /* Greedy lane assignment so overlapping segments draw side by side. */
  function assignLanes(segments) {
    var ends = [];
    segments.forEach(function (seg) {
      var lane = 0;
      while (lane < ends.length && ends[lane] > seg.from) lane++;
      ends[lane] = seg.to;
      seg.lane = lane;
    });
    segments.forEach(function (seg) {
      var cluster = segments.filter(function (o) { return o.from < seg.to && seg.from < o.to; });
      seg.lanes = Math.max.apply(null, cluster.map(function (o) { return o.lane; })) + 1;
    });
    return segments;
  }

  /* Total minutes covered by a set of [from, to] intervals, counting overlap once. */
  function unionMinutes(intervals) {
    var sorted = intervals.slice().sort(function (a, b) { return a[0] - b[0]; });
    var total = 0, end = -Infinity;
    sorted.forEach(function (iv) {
      if (iv[1] <= end) return;
      total += iv[1] - Math.max(iv[0], end);
      end = iv[1];
    });
    return total;
  }

  function snap(min) { return Math.round(min / 15) * 15; }

  /* First 15-minute start at or after `from` on `key` where `duration` fits; null if none. */
  function freeSlot(blocks, key, from, duration) {
    for (var start = Math.ceil(from / 15) * 15; start < DAY; start += 15) {
      if (!conflicts(blocks, { id: null, date: key, start: start, duration: duration }).length) return start;
    }
    return null;
  }

  function sampleBlocks(key) {
    var prev = addDays(key, -1);
    return [
      [prev, 1380, 420, 'rest', 'Sleep', 'Carries over from the previous evening.'],
      [key, 390, 60, 'exercise', 'Morning run', 'Easy pace.'],
      [key, 465, 60, 'personal', 'Breakfast and planning', ''],
      [key, 540, 150, 'study', 'Deep study: algorithms', 'Phone in another room.'],
      [key, 720, 60, 'rest', 'Lunch break', ''],
      [key, 795, 180, 'work', 'Portfolio project', 'Ship one visible improvement.'],
      [key, 1020, 60, 'other', 'Errands', ''],
      [key, 1140, 90, 'study', 'Reading and notes', ''],
      [key, 1380, 420, 'rest', 'Sleep', 'Crosses midnight.']
    ].map(function (r) {
      return { id: newId(), date: r[0], start: r[1], duration: r[2], category: r[3], title: r[4], notes: r[5], sample: true };
    });
  }

  TF.planner = {
    DAY: DAY, MIN_DUR: MIN_DUR, MAX_DUR: MAX_DUR, CATEGORIES: CATEGORIES,
    pad: pad, todayKey: todayKey, keyFromDate: keyFromDate, isDateKey: isDateKey, addDays: addDays,
    dayNumber: dayNumber, localDate: localDate, formatTime: formatTime, parseTime: parseTime,
    formatDuration: formatDuration, range: range, absStart: absStart, newId: newId, validate: validate,
    conflicts: conflicts, segmentsForDay: segmentsForDay, assignLanes: assignLanes,
    unionMinutes: unionMinutes, snap: snap, freeSlot: freeSlot, sampleBlocks: sampleBlocks
  };
})(window.TF = window.TF || {});
