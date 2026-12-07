// Motion, after Apple's "Designing Fluid Interfaces": every move starts from where the thing is right now,
// carries the finger's speed, and can be grabbed again mid-flight. Springs use Apple's two dials:
// response (how quickly it gets there, in seconds) and damping (1 = no bounce).
(function () {
  var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  var M = { reduce: !!(mq && mq.matches) };
  if (mq && mq.addEventListener) mq.addEventListener('change', function () { M.reduce = mq.matches; });

  var live = [], raf = 0, last = 0;
  function tick(t) {
    var dt = Math.min(0.05, Math.max(0.001, (t - last) / 1000)); last = t;
    var n = Math.ceil(dt / 0.004), h = dt / n;
    for (var i = live.length - 1; i >= 0; i--) {
      var s = live[i];
      for (var j = 0; j < n; j++) { var a = -s.k * (s.x - s.target) - s.c * s.v; s.v += a * h; s.x += s.v * h; }
      var done = Math.abs(s.x - s.target) < s.eps && Math.abs(s.v) < s.eps * 20;
      if (done) { s.x = s.target; s.v = 0; live.splice(i, 1); s.on = false; }
      if (s.cb) s.cb(s.x);
      if (done && s.done) { var f = s.done; s.done = null; f(); }
    }
    raf = live.length ? requestAnimationFrame(tick) : 0;
  }
  function Spring(x, cb, eps) { this.x = x; this.v = 0; this.target = x; this.cb = cb; this.eps = eps || 0.01; this.on = false; this.done = null; }
  Spring.prototype.to = function (target, o) {
    o = o || {};
    var r = o.response || 0.4, d = o.damping == null ? 1 : o.damping;
    this.k = Math.pow(2 * Math.PI / r, 2); this.c = 4 * Math.PI * d / r; this.target = target;
    if (o.velocity != null) this.v = o.velocity;
    this.done = o.done || null;
    if (M.reduce && !o.always) return this.set(target, true);
    if (!this.on) { this.on = true; live.push(this); }
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
    return this;
  };
  // jump to a value (used while a finger is dragging: 1:1, no lag)
  Spring.prototype.set = function (x, finish) {
    this.x = x; this.v = 0; this.target = x; this.halt(); if (this.cb) this.cb(x);
    if (finish && this.done) { var f = this.done; this.done = null; f(); }
    return this;
  };
  Spring.prototype.halt = function () { if (this.on) { live.splice(live.indexOf(this), 1); this.on = false; } return this; };
  M.spring = function (x, cb, eps) { return new Spring(x, cb, eps); };

  // pointer speed from the last 100 ms, so a release keeps the finger's velocity
  M.tracker = function () {
    var pts = [];
    return {
      reset: function () { pts = []; },
      add: function (x, y) { var t = performance.now(); pts.push([x, y, t]); while (pts.length > 2 && t - pts[0][2] > 100) pts.shift(); },
      vel: function () {
        if (pts.length < 2 || performance.now() - pts[pts.length - 1][2] > 80) return [0, 0];
        var a = pts[0], b = pts[pts.length - 1], dt = (b[2] - a[2]) / 1000 || 0.016;
        return [(b[0] - a[0]) / dt, (b[1] - a[1]) / dt];
      }
    };
  };
  // where a flick would come to rest (Apple's projection), and soft resistance past an edge
  M.project = function (v, d) { d = d || 0.998; return (v / 1000) * d / (1 - d); };
  M.rubber = function (o, dim, c) { c = c || 0.55; return (o * dim * c) / (dim + c * Math.abs(o)); };

  // something new arrives: rises a little and settles, no overshoot
  M.enter = function (el, o) {
    o = o || {};
    if (M.reduce) { if (el.animate) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-out' }); return; }
    var dx = o.dx || 0, dy = o.dy == null ? 16 : o.dy, sc = o.scale == null ? 0.97 : o.scale;
    el.style.opacity = 0;
    var go = function () {
      M.spring(0, function (p) {
        el.style.opacity = Math.min(1, p * 1.5);
        el.style.transform = p >= 1 ? '' : 'translate(' + dx * (1 - p) + 'px,' + dy * (1 - p) + 'px) scale(' + (sc + (1 - sc) * p) + ')';
      }, 0.002).to(1, { response: o.response || 0.42, damping: 1, done: function () { el.style.opacity = ''; el.style.transform = ''; } });
    };
    if (o.delay) setTimeout(go, o.delay); else go();
  };

  // something that came from somewhere else on screen travels from there (the reply you tapped becomes your message)
  M.flipFrom = function (el, from) {
    var to = el.getBoundingClientRect();
    if (M.reduce || !from || !to.width) { M.enter(el, { dy: 0 }); return; }
    var dx = from.right - to.right, dy = from.bottom - to.bottom, s = from.height / to.height;
    el.style.transformOrigin = '100% 100%';
    M.spring(0, function (p) {
      var q = 1 - p;
      el.style.transform = p >= 1 ? '' : 'translate(' + dx * q + 'px,' + dy * q + 'px) scale(' + (1 + (s - 1) * q) + ')';
    }, 0.001).to(1, { response: 0.45, damping: 1, done: function () { el.style.transformOrigin = ''; } });
  };

  // feedback on press, not on release
  M.press = function (root, sel, amount) {
    root.addEventListener('pointerdown', function (e) {
      var el = e.target.closest ? e.target.closest(sel) : null;
      if (!el || el.disabled) return;
      var s = el._press || (el._press = M.spring(1, function (v) { el.style.scale = v === 1 ? '' : v; }, 0.0005));
      s.to(amount || 0.97, { response: 0.16, damping: 1, always: true });
      var up = function () { s.to(1, { response: 0.32, damping: 1, always: true }); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); };
      window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    });
  };

  window.Motion = M;
})();
