/* TIMEFOLD: focus sessions. All timing comes from timestamps, never from tick counts. */
(function (TF) {
  'use strict';

  var P = TF.planner;

  function elapsed(session, now) {
    return session.spans.reduce(function (sum, s) {
      return sum + Math.max(0, (s[1] === null ? now : s[1]) - s[0]);
    }, 0);
  }
  function remaining(session, now) { return Math.max(0, session.targetMs - elapsed(session, now)); }
  function isRunning(session) {
    var last = session.spans[session.spans.length - 1];
    return !!last && last[1] === null;
  }

  function start(data, block, now) {
    if (data.active) return false;
    data.active = { id: P.newId(), blockId: block.id, title: block.title, category: block.category, targetMs: block.duration * 60000, spans: [[now, null]] };
    return true;
  }
  function pause(data, now) {
    var a = data.active;
    if (!a || !isRunning(a)) return;
    a.spans[a.spans.length - 1][1] = Math.max(now, a.spans[a.spans.length - 1][0]);
  }
  function resume(data, now) {
    if (data.active && !isRunning(data.active)) data.active.spans.push([now, null]);
  }
  function reset(data) { if (data.active) data.active.spans = []; }

  function finish(data, status) {
    var a = data.active;
    data.active = null;
    if (elapsed(a, 0) < 1000) return null; /* nothing worth recording */
    a.status = status;
    data.sessions.push(a);
    return a;
  }
  function end(data, now) {
    if (!data.active) return null;
    if (check(data, now)) return data.sessions[data.sessions.length - 1];
    pause(data, now);
    return finish(data, 'ended');
  }

  /* Completes the session if its target has passed, even if the tab slept through it.
     The final span is clipped to the exact moment the target was reached. */
  function check(data, now) {
    var a = data.active;
    if (!a || elapsed(a, now) < a.targetMs) return null;
    if (isRunning(a)) {
      var last = a.spans[a.spans.length - 1];
      last[1] = last[0];
      last[1] = last[0] + (a.targetMs - elapsed(a, now));
    }
    return finish(data, 'completed');
  }

  /* Milliseconds of a session that fall on one local calendar day. */
  function msOnDay(session, key, now) {
    var from = P.localDate(key).getTime(), to = P.localDate(P.addDays(key, 1)).getTime();
    return session.spans.reduce(function (sum, s) {
      return sum + Math.max(0, Math.min(s[1] === null ? now : s[1], to) - Math.max(s[0], from));
    }, 0);
  }

  function clockText(ms) {
    var s = Math.ceil(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
    return (h ? h + ':' : '') + P.pad(m) + ':' + P.pad(s % 60);
  }

  TF.focus = { elapsed: elapsed, remaining: remaining, isRunning: isRunning, start: start, pause: pause, resume: resume, reset: reset, end: end, check: check, msOnDay: msOnDay, clockText: clockText };
})(window.TF = window.TF || {});
