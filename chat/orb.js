// The orb: a smooth sphere whose surface breaks into fine pixels where the pointer touches it.
// mountOrb(canvas, say, mode) draws it and calls say(text) when it reacts.
// mode: plain (default: no pixels, the colour drifts toward the pointer), or one of the pixel treatments:
// core, dust, dots, mosaic, dither, wave, ripple, sand, magnet.
window.mountOrb = function (cv, say, mode) {
  mode = mode || 'plain';
  if (!cv || !cv.getContext) return function () {};
  var dpr = Math.min(2, window.devicePixelRatio || 1), W = 340, H = 340, R = 116, S = 3, cx = W / 2, cy = H / 2, RAD = 86;
  cv.width = W * dpr; cv.height = H * dpr;
  var g = cv.getContext('2d'); g.scale(dpr, dpr);
  var off = document.createElement('canvas'); off.width = cv.width; off.height = cv.height;
  var og = off.getContext('2d', { willReadFrequently: true }); og.scale(dpr, dpr);
  var canBlur = typeof og.filter === 'string', px = null;
  // film grain: two fine speckle tiles, tinted with the orb's own colours and shifted a few times a second
  var mkTile = function (cover) {
    var c = document.createElement('canvas'), n = Math.round(150 * dpr); c.width = c.height = n; var x = c.getContext('2d'), count = Math.round(150 * 150 * cover);
    for (var q = 0; q < count; q++) { var z = dpr > 1 ? 1 + Math.round(Math.random()) : 1; x.fillStyle = 'rgba(0,0,0,' + (0.25 + Math.random() * 0.75) + ')'; x.fillRect(Math.random() * n, Math.random() * n, z, z); }
    return c;
  };
  var tileA = mkTile(.9), tileB = mkTile(.9), tmp = document.createElement('canvas'); tmp.width = tmp.height = tileA.width;
  var tg = tmp.getContext('2d'), nx = 0, ny = 0, grainAt = 0;
  var grain = function (tile, col, al, sx, sy) {
    tg.globalCompositeOperation = 'source-over'; tg.clearRect(0, 0, tmp.width, tmp.height); tg.drawImage(tile, 0, 0);
    tg.globalCompositeOperation = 'source-in'; tg.fillStyle = css(col, 1); tg.fillRect(0, 0, tmp.width, tmp.height);
    var n = tmp.width / dpr; sx = (sx / dpr) % n; sy = (sy / dpr) % n;
    og.globalAlpha = al; for (var yy = -sy; yy < H; yy += n) for (var xx = -sx; xx < W; xx += n) og.drawImage(tmp, xx, yy, n, n); og.globalAlpha = 1;
  };
  var dust = [], pvx = 0, pvy = 0, wasLoose = false;
  var cells = [];
  for (var y = -R - S; y <= R + S; y += S) for (var x = -R - S; x <= R + S; x += S) {
    var d2 = x * x + y * y;
    if (d2 <= (R + S) * (R + S)) cells.push({ hx: cx + x, hy: cy + y, x: cx + x, y: cy + y, vx: 0, vy: 0, j: .9 + Math.random() * .2, edge: d2 > (R - 1.5) * (R - 1.5) });
  }
  // base, tint, cloud, sky for each palette: blue, Kash's slate and sand, Afriwork's orange, maroon
  var pals = [[[23, 102, 245], [111, 208, 247], [251, 246, 228], [214, 241, 255]], [[61, 72, 89], [140, 158, 184], [244, 235, 211], [226, 232, 240]], [[240, 71, 31], [255, 160, 94], [255, 244, 220], [255, 220, 184]], [[176, 22, 48], [255, 138, 122], [255, 243, 230], [255, 214, 208]]];
  var lines = { hey: ['hey, what’s up', 'yo', 'hi hi'], angry: ['ow. easy.', 'hey!! stop', 'rude.'], happy: ['ok that’s nice', 'mmm. keep going', 'see, we’re friends'] };
  var T = { x: cx, y: cy }, P = { x: cx, y: cy }, inside = false, amt = 0;
  // colours the orb can take to match a chat
  var named = { blue: pals[0], kash: pals[1], afriwork: pals[2], maroon: pals[3], research: [[28, 28, 30], [120, 120, 132], [242, 240, 232], [216, 216, 224]], loop: [[84, 104, 224], [160, 180, 246], [246, 247, 255], [214, 224, 250]] };
  var lock = null, lockTo = null, lockK = 0, typing = false, typK = 0;
  var mood = 'idle', moodAt = 0, clicks = 0, clickTimer = null, stroke = 0, strokeAt = 0, moved = 0, last = 0, raf = 0;
  var mix = function (a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
  var css = function (c, al) { return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + al + ')'; };
  function emote(kind) {
    mood = kind; moodAt = performance.now();
    if (kind === 'angry') cells.forEach(function (c) { var dx = c.hx - cx, dy = c.hy - cy, d = Math.hypot(dx, dy) || 1, f = 2 + Math.random() * 5; c.vx += dx / d * f; c.vy += dy / d * f; });
    if (kind === 'hey') cells.forEach(function (c) { c.vy -= 1 + Math.random() * 1.6; });
    var arr = lines[kind];
    if (say) say(arr[Math.floor(Math.random() * arr.length)], kind);
  }
  function at(e) { var r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; }
  function onMove(e) {
    var q = at(e), now = performance.now();
    if (inside) {
      var d = Math.hypot(q[0] - T.x, q[1] - T.y); moved += d;
      if (Math.hypot(q[0] - cx, q[1] - cy) < R) { if (now - strokeAt > 1400) stroke = 0; if (stroke === 0) strokeAt = now; stroke += d; if (stroke > 620) { stroke = 0; emote('happy'); } }
    } else { P.x = q[0]; P.y = q[1]; }
    T.x = q[0]; T.y = q[1]; inside = true;
  }
  function onLeave() { inside = false; }
  function onDown() { moved = 0; }
  function onUp() {
    if (moved > 40) return;
    clicks += 1; clearTimeout(clickTimer);
    clickTimer = setTimeout(function () { emote(clicks >= 3 ? 'angry' : 'hey'); clicks = 0; }, 330);
  }
  cv.addEventListener('pointermove', onMove); cv.addEventListener('pointerleave', onLeave); cv.addEventListener('pointercancel', onLeave);
  cv.addEventListener('pointerdown', onDown); cv.addEventListener('pointerup', onUp);
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function frame(t) {
    var dt = last ? Math.min(2.5, (t - last) / 16.667) : 1; last = t;
    g.clearRect(0, 0, W, H);
    // hold each palette for a while, then blend to the next
    var ph = (t / 6000) % 4, i = Math.floor(ph), f = Math.max(0, (ph - i - .65) / .35), e = f * f * (3 - 2 * f), A = pals[i], B = pals[(i + 1) % 4];
    var dark = mix(A[0], B[0], e), mid = mix(A[1], B[1], e), light = mix(A[2], B[2], e), sky = mix(A[3], B[3], e);
    lockK += ((lock && lock === lockTo ? 1 : 0) - lockK) * Math.min(1, .07 * dt); if (!lock && lockK < .01) lockTo = null; else if (lock && lock !== lockTo && lockK < .05) lockTo = lock;
    if (lockTo) { dark = mix(dark, lockTo[0], lockK); mid = mix(mid, lockTo[1], lockK); light = mix(light, lockTo[2], lockK); sky = mix(sky, lockTo[3], lockK); }
    typK += ((typing ? 1 : 0) - typK) * Math.min(1, .1 * dt);
    var age = (t - moodAt) / 1000, k;
    if (mood === 'angry' && age < 1.6) { k = 1 - age / 1.6; dark = mix(dark, [200, 16, 30], k); mid = mix(mid, [255, 90, 60], k); light = mix(light, [255, 196, 170], k); sky = mix(sky, [255, 150, 120], k); }
    if (mood === 'happy' && age < 2.2) { k = 1 - age / 2.2; mid = mix(mid, [255, 200, 120], k * .7); light = mix(light, [255, 250, 225], k); sky = mix(sky, [255, 236, 190], k * .8); }
    var sh = mood === 'angry' && age < .4 ? 4 * (1 - age / .4) : 0, ox = Math.round(Math.sin(t * .09) * sh), oy = Math.round(Math.cos(t * .11) * sh);
    // ease the pointer and its strength so nothing jumps
    P.x += (T.x - P.x) * (1 - Math.pow(.72, dt)); P.y += (T.y - P.y) * (1 - Math.pow(.72, dt));
    amt += ((inside ? 1 : 0) - amt) * (1 - Math.pow(.9, dt));
    var lx = cx - 34 + Math.sin(t * .0007) * 14 + (P.x - cx) * .4 * amt, ly = cy - 44 + Math.cos(t * .0009) * 10 + (P.y - cy) * .4 * amt;
    var px0 = P.x, py0 = P.y;
    // the smooth orb is painted off screen, so parts of it can be removed cleanly
    og.clearRect(0, 0, W, H);
    og.save(); og.translate(ox, oy);
    og.beginPath(); og.arc(cx, cy, R, 0, Math.PI * 2); og.closePath(); og.clip();
    og.fillStyle = css(dark, 1); og.fillRect(0, 0, W, H);
    // soft drifting shapes, like clouds over a horizon
    var blob = function (bx, by, rx, ry, col, al) {
      if (canBlur) { og.filter = 'blur(' + Math.round(rx * .2 + 8) + 'px)'; og.fillStyle = css(col, al); og.beginPath(); og.ellipse(bx, by, rx, ry, 0, 0, Math.PI * 2); og.fill(); og.filter = 'none'; }
      else { og.save(); og.translate(bx, by); og.scale(1, ry / rx); var gr = og.createRadialGradient(0, 0, rx * .3, 0, 0, rx * 1.25); gr.addColorStop(0, css(col, al)); gr.addColorStop(1, css(col, 0)); og.fillStyle = gr; og.fillRect(-rx * 1.3, -rx * 1.3, rx * 2.6, rx * 2.6); og.restore(); }
    };
    var pxo = (P.x - cx) * .16 * amt, pyo = (P.y - cy) * .16 * amt;
    blob(cx + Math.sin(t * .0004) * 18, cy - R * .78, R * 1.2, R * .78, sky, 1);
    blob(cx + R * .72 + Math.sin(t * .0005 + 2) * 14, cy + R * .02 + Math.cos(t * .0006) * 8, R * .5, R * .4, mid, .9);
    blob(cx - 22 + Math.sin(t * .0006 + 1) * 24 + pxo, cy - R * .2 + Math.cos(t * .0005) * 9 + pyo, R * .95, R * .36, light, .97);
    blob(cx + 46 + Math.cos(t * .0007) * 20 + pxo, cy - R * .42 + Math.sin(t * .0006) * 10 + pyo, R * .56, R * .3, light, .9);
    blob(cx - R * .78, cy + R * .12 + Math.sin(t * .0008) * 9, R * .26, R * .24, light, .8);
    blob(cx + Math.sin(t * .0003) * 16 - pxo, cy + R * 1.02 - pyo * .5, R * 1.25, R * .72, dark, 1);
    if (t - grainAt > 90) { grainAt = t; nx = Math.floor(Math.random() * tileA.width); ny = Math.floor(Math.random() * tileA.height); }
    grain(tileA, mix(dark, [0, 0, 0], .35), .13, nx, ny); grain(tileB, [255, 255, 255], .16, ny, nx);
    og.restore();
    px = null;
    // read colours straight from the painted orb so loose pixels match it exactly
    var colAt = function (hx, hy) {
      if (!px) px = og.getImageData(0, 0, off.width, off.height).data;
      var qx = Math.max(0, Math.min(off.width - 1, Math.round(hx * dpr))), qy = Math.max(0, Math.min(off.height - 1, Math.round(hy * dpr))), k4 = (qy * off.width + qx) * 4;
      return px[k4 + 3] < 200 ? dark : [px[k4], px[k4 + 1], px[k4 + 2]];
    };
    var n, c, dx, dy, d, u;

    if (mode === 'plain') {
      // no pixels: the disc just breathes, and gives a small bounce when it reacts
      var pulse = age < .5 ? Math.sin(age / .5 * Math.PI) * (mood === 'angry' ? -.06 : mood === 'idle' ? 0 : .05) : 0, sc = 1 + pulse + Math.sin(t * .0012) * .006 + Math.sin(t * .011) * .028 * typK;
      g.save(); g.translate(cx, cy); g.scale(sc, sc); g.translate(-cx, -cy); g.drawImage(off, 0, 0, W, H); g.restore();
    } else if (mode === 'dots') {
      // a halftone lens: near the pointer the surface thins into round dots
      var G = 7, rr = RAD * (amt + (mood === 'angry' && age < 1 ? 1.2 * (1 - age) : 0));
      if (rr > 2) {
        og.save(); og.globalCompositeOperation = 'destination-out';
        var hole = og.createRadialGradient(P.x, P.y, rr * .25, P.x, P.y, rr);
        hole.addColorStop(0, 'rgba(0,0,0,1)'); hole.addColorStop(1, 'rgba(0,0,0,0)'); og.fillStyle = hole; og.fillRect(0, 0, W, H); og.restore();
      }
      g.drawImage(off, 0, 0, W, H);
      if (rr > 2) for (var gy = cy - R; gy <= cy + R; gy += G) for (var gx = cx - R + ((Math.round((gy - cy) / G) & 1) ? G / 2 : 0); gx <= cx + R; gx += G) {
        if ((gx - cx) * (gx - cx) + (gy - cy) * (gy - cy) > (R - 2) * (R - 2)) continue;
        d = Math.hypot(gx - P.x, gy - P.y); if (d > rr) continue;
        u = d / rr; var rad = (.9 + 2.9 * u * u) * (G / 7);
        g.fillStyle = css(colAt(gx, gy), 1); g.beginPath(); g.arc(gx + ox, gy + oy, rad, 0, Math.PI * 2); g.fill();
      }
    } else if (mode === 'mosaic') {
      // a pixelating lens: the surface under the pointer turns into chunky flat blocks
      g.drawImage(off, 0, 0, W, H);
      var mr = RAD * 1.05 * (amt + (mood === 'angry' && age < 1 ? 1.4 * (1 - age) : 0));
      if (mr > 2) {
        g.save(); g.translate(ox, oy); g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.clip();
        var Bq = 8;
        for (var my = Math.floor((cy - R) / Bq) * Bq; my < cy + R; my += Bq) for (var mx = Math.floor((cx - R) / Bq) * Bq; mx < cx + R; mx += Bq) {
          d = Math.hypot(mx + Bq / 2 - P.x, my + Bq / 2 - P.y); if (d > mr) continue;
          var big = d < mr * .55 ? 16 : 8, qx = Math.floor(mx / big) * big, qy = Math.floor(my / big) * big;
          g.fillStyle = css(colAt(qx + big / 2, qy + big / 2), 1); g.fillRect(mx, my, Bq + .5, Bq + .5);
        }
        g.restore();
      }
    } else if (mode === 'dither') {
      // an old-screen lens: under the pointer the shading becomes a two-colour dither pattern
      g.drawImage(off, 0, 0, W, H);
      var dr = RAD * 1.05 * (amt + (mood === 'angry' && age < 1 ? 1.4 * (1 - age) : 0));
      if (dr > 2) {
        var bay = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], D = 3;
        g.save(); g.translate(ox, oy); g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.clip();
        g.beginPath(); g.arc(P.x, P.y, dr, 0, Math.PI * 2); g.clip();
        g.fillStyle = css(light, 1); g.fillRect(0, 0, W, H);
        g.fillStyle = css(mix(dark, [0, 0, 0], .25), 1);
        for (var yy = Math.floor((P.y - dr) / D); yy * D < P.y + dr; yy++) for (var xx = Math.floor((P.x - dr) / D); xx * D < P.x + dr; xx++) {
          var pc = colAt(xx * D, yy * D), lum = 1 - (pc[0] * .3 + pc[1] * .59 + pc[2] * .11) / 255;
          if (lum * 16 > bay[(yy & 3) * 4 + (xx & 3)] + .5) g.fillRect(xx * D, yy * D, D, D);
        }
        g.restore();
      }
    } else if (mode === 'wave') {
      // the surface wobbles like jelly in thin slices around the pointer
      var wr = RAD * 1.2, amp = 16 * amt + (mood === 'angry' && age < 1 ? 22 * (1 - age) : 0);
      for (var sy2 = 0; sy2 < H; sy2 += 2) {
        var fall = Math.max(0, 1 - Math.abs(sy2 - P.y) / wr), sft = amp > .05 ? Math.sin(sy2 * .09 + t * .007) * amp * fall * fall : 0;
        g.drawImage(off, 0, sy2 * dpr, W * dpr, 2 * dpr, sft, sy2, W, 2);
      }
    } else if (mode === 'dust') {
      // the orb stays whole; fine grains lift off where the pointer passes
      g.drawImage(off, 0, 0, W, H);
      pvx = (P.x - px0); pvy = (P.y - py0);
      var burst = mood === 'angry' && age < .12;
      if (!reduce && (amt > .2 || burst)) {
        var want = burst ? 90 : Math.min(26, 5 + Math.hypot(T.x - P.x, T.y - P.y) * .9) * amt;
        for (n = 0; n < want && dust.length < 1400; n++) {
          var an = Math.random() * Math.PI * 2, ra = burst ? Math.sqrt(Math.random()) * R : Math.sqrt(Math.random()) * 34, sx = (burst ? cx : P.x) + Math.cos(an) * ra, sy = (burst ? cy : P.y) + Math.sin(an) * ra;
          if ((sx - cx) * (sx - cx) + (sy - cy) * (sy - cy) > R * R) continue;
          var sp = burst ? 1.5 + Math.random() * 4 : .3 + Math.random() * 1.3;
          dust.push({ x: sx, y: sy, vx: Math.cos(an) * sp + (T.x - P.x) * .05, vy: Math.sin(an) * sp - .35 + (T.y - P.y) * .05, life: 1, fade: .012 + Math.random() * .02, col: colAt(sx - 18, sy - 22), s: Math.random() < .25 ? 3 : 2 });
        }
      }
      for (n = dust.length - 1; n >= 0; n--) {
        var p = dust[n]; p.vx *= Math.pow(.97, dt); p.vy = p.vy * Math.pow(.97, dt) - .012 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= p.fade * dt;
        if (p.life <= 0) { dust.splice(n, 1); continue; }
        g.fillStyle = css(p.col, Math.min(1, p.life * 1.6)); g.fillRect(Math.round(p.x * dpr) / dpr, Math.round(p.y * dpr) / dpr, p.s, p.s);
      }
    } else {
      // 'core': pixels part like a curtain and show a glowing inside instead of the page
      var spring = .05 * dt, damp = Math.pow(.87, dt), loose = [];
      if (amt > .01 || wasLoose || (t - moodAt) < 2500) colAt(cx, cy);
      og.save(); og.translate(ox, oy);
      for (n = 0; n < cells.length; n++) {
        c = cells[n];
        if (!reduce) {
          dx = c.hx - P.x; dy = c.hy - P.y; d = Math.hypot(dx, dy) || 1;
          if (mode === 'ripple') {
            // rings travel outward from the pointer
            u = Math.max(0, 1 - d / (RAD * 1.35)); var o = Math.sin(d * .21 - t * .011) * 6 * u * u * amt;
            if (mood === 'angry' && age < 1.2) { var rd = Math.hypot(c.hx - cx, c.hy - cy), ring = age * R * 1.3; o += Math.max(0, 1 - Math.abs(rd - ring) / 18) * 9 * (1 - age / 1.2); dx = c.hx - cx; dy = c.hy - cy; d = rd || 1; }
            c.x = c.hx + dx / d * o; c.y = c.hy + dy / d * o;
          } else if (mode === 'sand') {
            // grains come loose under the pointer and pour down
            if (c.fall) { c.vy += .32 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.life -= .013 * dt; if (c.life <= 0) { c.fall = false; c.x = c.hx; c.y = c.hy; c.vx = c.vy = 0; c.cool = 50 + Math.random() * 40; } }
            else if (c.cool > 0) c.cool -= dt;
            else if (((amt > .3 && d < 26) || (mood === 'angry' && age < .1)) && Math.random() < (mood === 'angry' && age < .1 ? .25 : .3)) { c.fall = true; c.life = 1; c.vx = (Math.random() - .5) * 1.4 + (T.x - P.x) * .06; c.vy = -Math.random() * 1.6; }
          } else {
            var fx = (c.hx - c.x) * spring, fy = (c.hy - c.y) * spring;
            if (amt > .01) {
              dx = c.x - P.x; dy = c.y - P.y; d = Math.hypot(dx, dy) || 1;
              if (d < RAD) { u = (RAD - d) / RAD; var w = u * u * (3 - 2 * u) * (mode === 'magnet' ? -Math.min(1.1, d * .06) : 1.5) * amt * dt; fx += dx / d * w; fy += dy / d * w; }
            }
            c.vx = (c.vx + fx) * damp; c.vy = (c.vy + fy) * damp; c.x += c.vx * dt; c.y += c.vy * dt;
          }
        }
        if (Math.abs(c.x - c.hx) + Math.abs(c.y - c.hy) > .6) { og.clearRect(c.hx - 1, c.hy - 1, S, S); if (!c.edge) loose.push(c); }
      }
      og.restore(); wasLoose = loose.length > 0;
      // the inside of the orb, seen through the gap
      g.save(); g.translate(ox, oy); g.beginPath(); g.arc(cx, cy, R - .5, 0, Math.PI * 2); g.closePath();
      var core = g.createRadialGradient(cx, cy, 0, cx, cy, R);
      core.addColorStop(0, css(mix(light, [255, 255, 255], .55), 1)); core.addColorStop(.35, css(light, 1)); core.addColorStop(.8, css(mix(mid, dark, .55), 1)); core.addColorStop(1, css(dark, 1));
      g.fillStyle = core; g.fill(); g.restore();
      g.drawImage(off, 0, 0, W, H);
      for (n = 0; n < loose.length; n++) {
        c = loose[n]; var cc = colAt(c.hx, c.hy);
        if (mode === 'magnet') cc = mix(cc, light, .5);
        g.fillStyle = 'rgba(' + Math.min(255, cc[0] * c.j | 0) + ',' + Math.min(255, cc[1] * c.j | 0) + ',' + Math.min(255, cc[2] * c.j | 0) + ',' + (c.fall ? Math.max(0, Math.min(1, c.life * 1.5)) : 1) + ')';
        g.fillRect(Math.round((c.x + ox - 1) * dpr) / dpr, Math.round((c.y + oy - 1) * dpr) / dpr, S, S);
      }
    }
    if (!reduce) raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);
  return { stop: function () { cancelAnimationFrame(raf); clearTimeout(clickTimer); }, emote: emote, setColor: function (name) { lock = named[name] || null; }, setTyping: function (on) { typing = !!on; } };
};
