/* Місток між сторінкою креслярки й застосунком. Виконується до самої сторінки, сторінку не змінює. */
(function () {
  var H = window.webkit.messageHandlers.app, SITE = 'https://bohdanbazura25091-beep.github.io/7seven/', APP = 'kreslyarka://app/';
  function call(o) { return H.postMessage(o); }
  /* посилання для цеху мають вести на сайт, а не всередину застосунку */
  function fix(s) { return typeof s === 'string' ? s.split(APP).join(SITE) : s; }

  /* ---- запасна копія даних у файлі застосунку: якщо iOS очистить пам'ять сторінки, дані повернуться ---- */
  var mine = /^7s/, LS = window.localStorage, set = Storage.prototype.setItem, del = Storage.prototype.removeItem, t = 0, dirty = false;
  try {
    if (LS.getItem('7s_set') === null) {
      var x = new XMLHttpRequest(); x.open('GET', APP + '__copy', false); x.send();
      if (x.status === 200 && x.responseText) { var o = JSON.parse(x.responseText); for (var k in o) try { set.call(LS, k, o[k]); } catch (e) {} }
    }
  } catch (e) {}
  function snap() {
    clearTimeout(t); t = 0; if (!dirty) return; dirty = false;
    var o = {}; for (var i = 0; i < LS.length; i++) { var k = LS.key(i); if (mine.test(k)) o[k] = LS.getItem(k); }
    if (o['7s_set']) call({ t: 'copy', d: JSON.stringify(o) }).catch(function () { dirty = true; });
  }
  function mark(s, k) { if (s === LS && mine.test(k)) { dirty = true; if (!t) t = setTimeout(snap, 2000); } }
  Storage.prototype.setItem = function (k, v) { set.call(this, k, v); mark(this, k); };
  Storage.prototype.removeItem = function (k) { del.call(this, k); mark(this, k); };
  document.addEventListener('visibilitychange', function () { if (document.hidden) snap(); });
  window.addEventListener('pagehide', snap);

  /* ---- «Поділитися» й збереження файлів — через вікно iOS ---- */
  function b64(f) { return new Promise(function (ok, no) { var r = new FileReader(); r.onload = function () { ok({ n: f.name || 'file', d: String(r.result).split(',')[1] || '' }); }; r.onerror = function () { no(r.error); }; r.readAsDataURL(f); }); }
  function share(d) {
    return Promise.all([].slice.call(d.files || []).map(b64)).then(function (fs) { return call({ t: 'share', files: fs, text: fix(d.text) || '', url: fix(d.url) || '' }); })
      .then(function (ok) { if (!ok) throw new DOMException('Скасовано', 'AbortError'); });
  }
  function def(o, k, v) { try { Object.defineProperty(o, k, { value: v, configurable: true, writable: true }); } catch (e) {} }
  def(navigator, 'share', share);
  def(navigator, 'canShare', function () { return true; });
  def(navigator, 'clipboard', { writeText: function (s) { return call({ t: 'clip', s: fix(String(s)) }).then(function () {}); } });
  window.print = function () { call({ t: 'print', s: document.title || '7Seven' }); };

  /* можливості застосунку, яких немає в браузері (з v 1.31): нагадування, Bluetooth, сканування кімнати. Події з iOS приходять у on(o) */
  var wait = [], on = null;
  window.__app = { can: ['nt', 'bt', 'scan', 'sr'], call: call, ev: function (o) { if (o.e === 'sr') heard(o); else if (on) on(o); else wait.push(o); }, listen: function (f) { on = f; wait.splice(0).forEach(f); } };

  /* голос: розпізнавання iOS під виглядом звичайного webkitSpeechRecognition — у вбудованій сторінці iOS його немає */
  var rec = null;
  function Rec() { this.lang = 'uk-UA'; }
  function fire(r, n, e) { if (typeof r[n] === 'function') r[n](e || {}); }
  function bye(r) { if (rec === r) rec = null; if (!r.over) { r.over = true; fire(r, 'onend'); } }
  function heard(o) {
    var r = rec; if (!r) return;
    if (o.k === 'text') {
      var a = [{ transcript: o.s, confidence: 1 }]; a.isFinal = !!o.f;
      if (o.f || r.interimResults) fire(r, 'onresult', { resultIndex: 0, results: [a] });
      if (o.f && !r.continuous) r.stop();
    } else if (o.k === 'err') fire(r, 'onerror', { error: o.m }); else if (o.k === 'end') bye(r);
  }
  Rec.prototype.start = function () {
    var r = this; if (rec && rec !== r) { var p = rec; rec = null; bye(p); }
    rec = r; r.over = false;
    call({ t: 'sr', op: 'start', lang: r.lang || 'uk-UA' }).then(function (x) {
      if (rec !== r) { if (!rec) call({ t: 'sr', op: 'stop' }); return; }
      if (x === 'ok') fire(r, 'onstart'); else { fire(r, 'onerror', { error: x }); bye(r); }
    }, function () { fire(r, 'onerror', { error: 'audio-capture' }); bye(r); });
  };
  Rec.prototype.stop = function () { if (rec === this) call({ t: 'sr', op: 'stop', keep: true }); };
  Rec.prototype.abort = function () { if (rec !== this) return; rec = null; call({ t: 'sr', op: 'stop' }); bye(this); };
  def(window, 'webkitSpeechRecognition', Rec); def(window, 'SpeechRecognition', Rec);

  /* смуга під меню (біля нижньої риски iPhone) — у темі креслярки */
  var mq = window.matchMedia('(prefers-color-scheme: dark)'), was = null;
  function low() {
    var th = document.documentElement.getAttribute('data-theme'), d = th ? th === 'dark' : mq.matches;
    if (d !== was) { was = d; call({ t: 'low', dark: d }).catch(function () {}); }
  }
  mq.addEventListener('change', low);
  document.addEventListener('DOMContentLoaded', function () { low(); new MutationObserver(low).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); });

  document.addEventListener('click', function (e) {
    var g = e.target && e.target.closest; if (!g) return;
    if (e.target.closest('#updChk')) { e.preventDefault(); e.stopImmediatePropagation(); call({ t: 'upd' }); return; }
    var a = e.target.closest('a[download]');
    if (a && /^(blob|data):/.test(a.href)) {
      e.preventDefault();
      var n = a.download || 'file';
      fetch(a.href).then(function (r) { return r.blob(); }).then(function (b) { return share({ files: [new File([b], n, { type: b.type })] }); }).catch(function () {});
    }
  }, true);

  /* кнопка «Встановити» зайва: програма вже встановлена */
  var s = document.createElement('style'); s.textContent = '#inst{display:none!important}'; 
  document.addEventListener('DOMContentLoaded', function () { document.head.appendChild(s); });
})();
