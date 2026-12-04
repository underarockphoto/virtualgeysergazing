// ==UserScript==
// @name         YGH Tools → GeyserTimes entry
// @namespace    ygh-tools
// @version      2026.12.3
// @description  Fills the GeyserTimes entry form from YGH Tools, and steps through a list of entries. You check each one and press Submit.
// @match        https://geysertimes.org/*
// @match        https://www.geysertimes.org/*
// @run-at       document-start
// @grant        none
// ==/UserScript==

// YGH Tools opens https://geysertimes.org/enterform.php#ygh=<entry or list of entries, as JSON>.
// This script keeps the list for this browser tab (sessionStorage), fills the form with the first entry,
// and after each Submit shows a small box with "Next entry". It never presses Submit itself.
// Entry: { g: geyser, d: 'yyyy-MM-dd', t: 'HHmm', ti: 'e', dur: '8m07s', obs: observer, c: comment }
(function () {
  'use strict';
  var KEY = 'ygh.gtQueue';
  var FORM = '/enterform.php';

  function load() { try { return JSON.parse(sessionStorage.getItem(KEY)); } catch (e) { return null; } }
  function store(q) { if (q) sessionStorage.setItem(KEY, JSON.stringify(q)); else sessionStorage.removeItem(KEY); }

  // 1. Take the entries from the address as early as possible (before any redirect can drop the #…)
  var m = location.hash.match(/ygh=([^&]+)/);
  if (m) {
    try {
      var list = JSON.parse(decodeURIComponent(m[1]));
      if (!Array.isArray(list)) list = [list];
      store({ list: list, i: 0, fill: true, submitted: -1 });
    } catch (e) { /* not ours */ }
    history.replaceState(null, '', location.pathname + location.search);
  }

  function ready(fn) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn); else fn();
  }

  // Wait (up to 5 s) for the page's own pickers to be set up before filling
  function whenFormReady(fn) {
    var t0 = Date.now();
    (function poll() {
      var ok = document.getElementById('geyserID') && (!window.jQuery || document.getElementById('geyserID_chosen'));
      if (ok || Date.now() - t0 > 5000) fn(); else setTimeout(poll, 150);
    })();
  }

  function fill(d) {
    var $ = window.jQuery, missed = [];
    function fire(el) { ['input', 'change'].forEach(function (t) { el.dispatchEvent(new Event(t, { bubbles: true })); }); }
    function setInput(id, v) { var el = document.getElementById(id); if (!el) { missed.push(id); return; } el.value = v; fire(el); }
    function setSelect(sel, text, custom, what) {
      if (!sel) { missed.push(what); return; }
      var o = [].filter.call(sel.options, function (x) { return x.text.trim() === text || x.value === text; })[0];
      if (!o && custom) { o = new Option(text, text); sel.add(o); }
      if (!o) { missed.push(what + ' "' + text + '"'); return; }
      sel.value = o.value;
      if ($) $(sel).val(o.value).trigger('chosen:updated').trigger('change'); else fire(sel);
    }
    setSelect(document.getElementById('geyserID'), d.g, false, 'geyser');
    setInput('date', d.d);
    try { if ($ && $('#date').data('DateTimePicker')) $('#date').data('DateTimePicker').date(d.d); } catch (e) { /* text is set */ }
    setSelect(document.getElementById('time'), d.t, true, 'time');
    var r = document.querySelector('input[name=timeinfo][value="' + d.ti + '"]'); if (r) r.click(); else missed.push('Electronic');
    setInput('duration', d.dur || '');
    setInput('observer', d.obs || '');
    setInput('comment', d.c || '');
    return missed;
  }

  // A small box in the corner of GeyserTimes pages while a list is in progress
  function box(html, buttons) {
    var old = document.getElementById('ygh-box'); if (old) old.remove();
    var b = document.createElement('div');
    b.id = 'ygh-box';
    b.style.cssText = 'position:fixed;right:12px;bottom:12px;z-index:99999;max-width:300px;padding:10px 12px;'
      + 'background:#111;color:#eee;border:1px solid #c8262d;border-radius:6px;font:13px/1.4 system-ui,sans-serif;'
      + 'box-shadow:0 2px 10px rgba(0,0,0,.4)';
    b.innerHTML = '<div style="font-weight:600;margin-bottom:4px">YGH Tools</div><div>' + html + '</div>';
    var row = document.createElement('div'); row.style.cssText = 'margin-top:8px;display:flex;gap:6px;flex-wrap:wrap';
    (buttons || []).forEach(function (x) {
      var btn = document.createElement('button'); btn.type = 'button'; btn.textContent = x[0];
      btn.style.cssText = 'padding:3px 10px;cursor:pointer';
      btn.onclick = x[1]; row.appendChild(btn);
    });
    b.appendChild(row);
    document.body.appendChild(b);
  }

  function describe(d) { return d.g + ' · ' + d.d + ' ' + d.t + (d.dur ? ' · d=' + d.dur : ''); }
  function goTo(i) { var q = load(); q.i = i; q.fill = true; store(q); location.href = FORM; }
  function stop() { store(null); var b = document.getElementById('ygh-box'); if (b) b.remove(); }

  ready(function () {
    var q = load();
    if (!q || !q.list || !q.list.length) return;
    var n = q.list.length, i = q.i, onForm = location.pathname.indexOf(FORM) === 0;

    if (onForm && q.fill) {
      whenFormReady(function () {
        var missed = fill(q.list[i]);
        q.fill = false; store(q);
        // remember that this entry was sent, so the next page offers the next one
        var form = document.getElementById('comment') && document.getElementById('comment').form;
        if (form) form.addEventListener('submit', function () {
          var s = load(); if (s) { s.submitted = i; store(s); }
          setTimeout(status, 2000); // if the form sends without leaving the page
        });
        box('Entry ' + (i + 1) + ' of ' + n + ' filled: ' + describe(q.list[i])
          + (missed.length ? '<br><b>Please fill in:</b> ' + missed.join(', ') : '')
          + '<br>Check it, then press Submit.',
          n > 1 ? [['Skip this one', function () { if (i + 1 < n) goTo(i + 1); else stop(); }], ['Stop', stop]] : [['Close', function () { document.getElementById('ygh-box').remove(); }]]);
      });
      return;
    }

    status();
  });

  // any other page (usually the one after Submit): what was sent and what's next
  function status() {
    var q = load();
    if (!q || !q.list) return;
    var n = q.list.length, i = q.i, sent = q.submitted === i;
    if (i + 1 < n) {
      box((sent ? 'Entry ' + (i + 1) + ' of ' + n + ' sent.' : 'Entry ' + (i + 1) + ' of ' + n + ' not sent yet.')
        + '<br>Next: ' + describe(q.list[i + 1]),
        [['Next entry', function () { goTo(i + 1); }]].concat(sent ? [] : [['Back to entry ' + (i + 1), function () { goTo(i); }]]).concat([['Stop', stop]]));
    } else if (sent) {
      box(n > 1 ? 'All ' + n + ' entries sent.' : 'Entry sent.', [['Close', stop]]);
      store(null);
    } else {
      box('Entry ' + (i + 1) + ' of ' + n + ' not sent yet.', [['Back to it', function () { goTo(i); }], ['Stop', stop]]);
    }
  }
})();
