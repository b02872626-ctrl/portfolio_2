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

  // a critically damped spring, written as a CSS easing curve so the browser's compositor runs it
  // (smooth even while the page is busy); falls back to a close cubic-bezier
  var canLinear = !!(window.CSS && CSS.supports && CSS.supports('animation-timing-function', 'linear(0, 1)')), curves = {};
  M.curve = function (response) {
    var key = response.toFixed(3); if (curves[key]) return curves[key];
    var w = 2 * Math.PI / response, D = 0; while (D < 4 && (1 + w * D) * Math.exp(-w * D) > 0.0015) D += 0.01;
    var pts = [], N = 30; for (var i = 0; i <= N; i++) { var t = D * i / N; pts.push(i === N ? 1 : +(1 - (1 + w * t) * Math.exp(-w * t)).toFixed(4)); }
    return (curves[key] = { ms: Math.round(D * 1000), ease: canLinear ? 'linear(' + pts.join(', ') + ')' : 'cubic-bezier(.2,.8,.2,1)' });
  };
  M.enter = function (el, o) {
    o = o || {};
    if (!el.animate) return;
    if (M.reduce) { el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease-out', delay: o.delay || 0, fill: 'backwards' }); return; }
    // softened: a third of the travel, almost no scaling, and slower to settle
    var dx = (o.dx || 0) * 0.35, dy = (o.dy == null ? 16 : o.dy) * 0.35, sc = 1 - (1 - (o.scale == null ? 0.97 : o.scale)) * 0.25, c = M.curve((o.response || 0.42) * 1.7);
    el.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px) scale(' + sc + ')' }, { transform: 'none' }], { duration: c.ms, easing: c.ease, delay: o.delay || 0, fill: 'backwards' });
    el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: Math.round(c.ms * 0.55), easing: 'cubic-bezier(.4,0,.2,1)', delay: o.delay || 0, fill: 'backwards' });
  };
  // your message lifts out of the text box: its words start exactly where they were typed
  M.liftFrom = function (el, from, fromSize) {
    if (!el.animate) return;
    var to = el.getBoundingClientRect(), cs = getComputedStyle(el);
    if (M.reduce || !from || !to.width) { M.enter(el, { dy: 0 }); return; }
    var s = fromSize / parseFloat(cs.fontSize), pl = parseFloat(cs.paddingLeft), pt = parseFloat(cs.paddingTop);
    var dx = from.left - to.left - pl * s, dy = from.top - to.top - pt * s, c = M.curve(0.75);
    el.animate([{ transformOrigin: '0 0', transform: 'translate(' + dx + 'px,' + dy + 'px) scale(' + s + ')' }, { transformOrigin: '0 0', transform: 'none' }],
      { duration: c.ms, easing: c.ease });
    var bg = el.animate([{ backgroundColor: 'rgba(42,10,16,0)', color: '#1C1C1E' }, { backgroundColor: '#2A0A10', color: '#fff' }], { duration: 480, easing: 'cubic-bezier(.4,0,.2,1)' });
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
