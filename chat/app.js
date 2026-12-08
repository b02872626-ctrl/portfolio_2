// The portfolio as a chat. Nahu's lines are scripted; the visitor answers by tapping a reply.
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var PROJECTS = window.PROJECTS || [];
  var M = window.Motion;
  var EMAIL = 'nahusenaygebreamlak@gmail.com';
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var scroll = $('scroll'), colN = $('col-nahu'), colP = $('col-project'), bar = $('bar'), sugg = $('sugg'), txt = $('txt'), send = $('send'), who = $('who');
  var orb = null, orbBox = null, busy = false, view = 'nahu';
  var short = { kash: 'Kash', afriwork: 'Afriwork', 'employer-research': 'Research', loop: 'Loop' };
  var tone = { kash: 'kash', afriwork: 'afriwork', 'employer-research': 'research', loop: 'loop' };

  var el = function (tag, cls, html) { var n = document.createElement(tag); if (cls) n.className = cls; if (html != null) n.innerHTML = html; return n; };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var wait = function (ms) { return new Promise(function (r) { setTimeout(r, reduce ? 0 : ms); }); };
  // the real bottom of the chat, from its laid-out height (scrollHeight also counts the chat's temporary glide offset)
  var bottomTop = function () { return 0; }; // the scroll box is column-reverse: 0 is the bottom, scrolling up goes negative
  var toBottom = function () { scroll.scrollTop = bottomTop(); };
  // every change to the chat goes through settle(): the layout changes at once, then the whole column glides from
  // where it was to where it now is (a single compositor animation), so nothing jumps and nothing jitters
  var settle = function (fn) {
    var col = view === 'nahu' ? colN : colP, kids = col.children, ref = null;
    for (var i = kids.length - 1; i >= 0; i--) if (kids[i] !== typingRow) { ref = kids[i]; break; }
    var still = document.body.classList.contains('intro') || M.reduce || !col.animate || !ref;
    var before = still ? 0 : ref.getBoundingClientRect().top;
    fn(); scroll.scrollTop = bottomTop();
    if (still || !ref.isConnected) return;
    var d = before - ref.getBoundingClientRect().top;
    if (Math.abs(d) < 0.5) return;
    var c = M.curve(0.42 + Math.min(0.38, Math.abs(d) / 700)); // bigger moves glide longer, so nothing ever rushes
    try { col.animate([{ transform: 'translateY(' + d + 'px)' }, { transform: 'translateY(0)' }], { duration: c.ms, easing: c.ease, composite: 'add' }); }
    catch (e) { col.animate([{ transform: 'translateY(' + d + 'px)' }, { transform: 'none' }], { duration: c.ms, easing: c.ease }); }
  };
  var project = function (id) { for (var i = 0; i < PROJECTS.length; i++) if (PROJECTS[i].id === id) return PROJECTS[i]; return null; };

  // ---------- building blocks ----------
  var row = function (side, node) { var r = el('div', 'row ' + side + ' in'); r.appendChild(node); return r; };
  var bubble = function (html, cls, tag) { return el(tag || 'p', 'b' + (cls ? ' ' + cls : ''), html); };
  // the avatar and the bubble tail sit on the last message of a run
  var markLast = function (col, avatarCls) {
    var rows = col.querySelectorAll('.row.g.last'); for (var i = 0; i < rows.length; i++) { rows[i].classList.remove('last'); var a = rows[i].querySelector('.av'); if (a) a.remove(); }
    var all = col.querySelectorAll('.row.g'); var lastRow = all[all.length - 1];
    if (lastRow && lastRow.querySelector('.b')) { lastRow.classList.add('last'); var av = el('span', 'av' + (avatarCls ? ' ' + avatarCls : ''), avatarCls ? '' : 'NG'); av.setAttribute('aria-hidden', 'true'); lastRow.appendChild(av); }
  };
  var C = function () { return view === 'nahu' ? colN : colP; };
  var avCls = function () { return view === 'nahu' ? '' : 'grad ' + tone[view]; };
  var gen = 0; // bumps when you switch chats, so a half-finished reply in the old chat stops
  var blurOld = function () {
    /* older messages stay sharp; they only blur as they slide under the top edge (see .fade) */
  };
  scroll.addEventListener('scroll', function () { C().classList.toggle('reading', scroll.scrollTop < -120); });

  var typingRow = null;
  var typing = function (on) {
    if (orb) orb.setTyping(on);
    if (on && !typingRow) { var tr = row('g', el('div', 'b typing', '<i></i><i></i><i></i>')); tr.setAttribute('aria-hidden', 'true'); settle(function () { C().appendChild(tr); }); typingRow = tr; fadeIn(tr, 200); }
    if (!on && typingRow) { typingRow.remove(); typingRow = null; }
  };
  // Nahu says a list of things, one after the other, with a short "typing" pause before each
  // Nahu's words stream in a few at a time, each fading up softly, like an AI writing. Returns how long it takes.
  var stream = function (b) {
    if (M.reduce || !b.animate) return 0;
    var words = [], walk = function (n) {
      Array.prototype.slice.call(n.childNodes).forEach(function (c) {
        if (c.nodeType === 3) {
          var parts = c.textContent.split(/(\s+)/), frag = document.createDocumentFragment();
          parts.forEach(function (p) { if (!p) return; if (/^\s+$/.test(p)) frag.appendChild(document.createTextNode(p)); else { var w = document.createElement('span'); w.className = 'w'; w.textContent = p; frag.appendChild(w); words.push(w); } });
          c.parentNode.replaceChild(frag, c);
        } else if (c.nodeType === 1 && c.tagName !== 'BR') walk(c);
      });
    };
    walk(b);
    var per = Math.max(14, Math.min(38, 1100 / Math.max(1, words.length)));
    words.forEach(function (w, i) { w.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 420, delay: i * per, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'backwards' }); });
    return words.length * per + 200;
  };
  var fadeIn = function (n, ms) { if (n.animate && !M.reduce) n.animate([{ opacity: 0 }, { opacity: 1 }], { duration: ms, easing: 'ease-out' }); };
  var say = function (items) {
    var chain = Promise.resolve(), g0 = gen, stop = function () { if (g0 !== gen) throw 'moved'; };
    items.forEach(function (item) {
      var hold = 0;
      chain = chain.then(function () {
        stop(); typing(true);
        // a natural pause: longer messages take longer to "type"; pictures and tiles a little less
        var len = typeof item === 'string' ? item.length : (item.textContent || '').trim().length, isText = typeof item === 'string' || (item.classList && item.classList.contains('row'));
        return wait(isText ? Math.max(700, Math.min(2400, 600 + len * 16)) + Math.random() * 250 : 700);
      }).then(function () {
        stop();
        var node = typeof item === 'string' ? row('g', bubble(item)) : item;
        node.classList.remove('in');
        // the dots make way for the message in the same moment, so the chat only moves once
        settle(function () { typing(false); C().appendChild(node); markLast(C(), avCls()); });
        var b = node.classList.contains('row') && node.classList.contains('g') ? node.querySelector('.b:not(.typing)') : null;
        if (b) { hold = stream(b); fadeIn(node, 220); }
        else fadeIn(node, 320);
        if (document.body.classList.contains('intro')) fit();
        return wait(Math.min(hold, 1300) * 0.85);
      });
    });
    return chain;
  };
  var ICON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a8.4 8.4 0 0 1-12.3 7.4L3 21l2.1-5.6A8.4 8.4 0 1 1 21 11.5z"/></svg>';
  var nahuList = null, suggAnim = null;
  var pills = function (list) {
    if (view === 'nahu') nahuList = list;
    if (suggAnim) { suggAnim.cancel(); suggAnim = null; }
    var h0 = sugg.classList.contains('shut') ? 0 : sugg.offsetHeight;
    sugg.classList.remove('shut'); sugg.innerHTML = ''; sugg.style.pointerEvents = '';
    var make = function (p, before) {
      var b = el('button', 'pill', ICON + '<span>' + esc(p[0]) + '</span>'); b.type = 'button'; if (p[2]) b.setAttribute('data-orb', p[2]);
      if (p[3] && p[3] !== 'fixed') b.setAttribute('data-q', p[3]);
      b.addEventListener('click', function () { if (busy) return; p[1](p[0]); });
      sugg.insertBefore(b, before || null); return b;
    };
    if (!list.fill) list.forEach(function (p) { make(p); });
    else {
      // fixed replies (Back to Nahu) go last; questions fill in ahead of them until the box holds two rows (three on a phone)
      list.forEach(function (p) { if (p[3] === 'fixed') make(p); });
      var anchor = sugg.firstChild, maxRows = window.innerWidth < 760 ? 3 : 2, shown = 0;
      var rows = function () { var tops = {}; Array.prototype.forEach.call(sugg.children, function (c) { tops[c.offsetTop] = 1; }); return Object.keys(tops).length; };
      for (var k = 0; k < list.length; k++) {
        if (list[k][3] === 'fixed') continue;
        var b = make(list[k], anchor);
        if (shown >= 2 && rows() > maxRows) { b.remove(); break; }
        shown++;
      }
    }
    Array.prototype.forEach.call(sugg.children, function (b, i) { if (b.animate && !M.reduce) b.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, delay: 60 + i * 60, easing: 'ease-out', fill: 'backwards' }); });
    var h1 = sugg.offsetHeight;
    if (h1 && h0 !== h1 && sugg.animate && !M.reduce) {
      var c = M.curve(0.45); sugg.style.overflow = 'hidden';
      suggAnim = sugg.animate([{ height: h0 + 'px', marginBottom: (h0 ? 6 : 0) + 'px' }, { height: h1 + 'px', marginBottom: '6px' }], { duration: c.ms, easing: c.ease });
      suggAnim.onfinish = function () { sugg.style.overflow = ''; suggAnim = null; };
    }
  };
  var clearPills = function () {
    // the old replies fade but keep their space until the new ones arrive, so the box never jumps in between
    // the old replies fade, then the reply area folds away so the box is just the text line while Nahu answers
    sugg.style.pointerEvents = 'none';
    Array.prototype.forEach.call(sugg.children, function (b) { if (b.animate) b.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, easing: 'ease-out', fill: 'forwards' }); else b.style.opacity = 0; });
    var h0 = sugg.offsetHeight;
    if (!h0 || M.reduce || !sugg.animate) { sugg.classList.add('shut'); return; }
    if (suggAnim) suggAnim.cancel();
    var c = M.curve(0.45); sugg.style.overflow = 'hidden';
    suggAnim = sugg.animate([{ height: h0 + 'px', marginBottom: '6px' }, { height: '0px', marginBottom: '0px' }], { duration: c.ms, easing: c.ease, delay: 120, fill: 'forwards' });
    suggAnim.onfinish = function () { sugg.classList.add('shut'); sugg.style.overflow = ''; if (suggAnim) suggAnim.cancel(); suggAnim = null; };
  };
  // once the visitor replies, the orb folds away and the conversation takes the space
  var dropOrb = function () {
    if (!orbBox) return; var box = orbBox, h = box.offsetHeight; orbBox = null;
    box.style.overflow = 'hidden'; box.style.pointerEvents = 'none';
    M.spring(1, function (p) {
      box.style.height = h * p + 'px'; box.style.marginBottom = -8 * (1 - p) + 'px';
      box.style.opacity = Math.max(0, p * 1.6 - 0.6); box.style.transform = 'scale(' + (0.8 + 0.2 * p) + ')';
    }, 0.002).to(0, { response: 0.5, damping: 1, done: function () { if (orb) { orb.stop(); orb = null; } box.remove(); } });
  };
  // the tapped reply types itself into the message box, then sends
  var resetBox = function () {
    txt.classList.remove('composing'); txt.innerHTML = '<span class="ph">Tap a question to send it</span>'; send.classList.remove('on');
    var ph = txt.firstChild; if (ph.animate && !M.reduce) ph.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320, delay: 80, easing: 'ease-out', fill: 'backwards' });
  };
  var typeOut = function (label) {
    return new Promise(function (done) {
      txt.innerHTML = '<span class="t"></span>'; txt.classList.add('composing');
      var t = txt.firstChild, n = label.length, total = M.reduce ? 0 : Math.min(1100, 30 * n + 200), t0 = performance.now();
      var step = function (now) {
        var k = total ? Math.min(1, (now - t0) / total) : 1; t.textContent = label.slice(0, Math.ceil(n * k));
        if (k < 1) requestAnimationFrame(step);
        else { send.classList.add('on'); txt.classList.remove('composing'); setTimeout(done, M.reduce ? 0 : 380); }
      };
      requestAnimationFrame(step);
    });
  };
  var ask = function (label, answer, after) {
    busy = true; clearPills(); dropOrb();
    if (view === 'nahu') {
      document.body.classList.remove('intro'); rest();
      if (greetEl) { var ge = greetEl; greetEl = null; ge.style.pointerEvents = 'none'; if (ge.animate && !M.reduce) ge.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-36px)' }], { duration: 520, easing: 'cubic-bezier(.32,.72,0,1)', fill: 'forwards' }); setTimeout(function () { ge.remove(); }, M.reduce ? 0 : 540); }
    }
    var g0 = gen;
    return typeOut(label).then(function () {
      if (g0 !== gen) throw 'moved';
      var r = row('d', bubble(esc(label))); r.classList.remove('in');
      settle(function () { C().appendChild(r); });
      resetBox();
      var rb = r.querySelector('.b');
      if (rb.animate && !M.reduce) rb.animate([{ opacity: 0, transform: 'scale(.82)' }, { opacity: 1, transform: 'scale(1.03)', offset: .6 }, { opacity: 1, transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.2,.8,.3,1)' });
      return wait(650);
    }).then(function () { if (g0 !== gen) throw 'moved'; return say(answer); }).then(function () { busy = false; pills(after()); }, function () { if (g0 === gen) busy = false; });
  };

  // ---------- Nahu's chat ----------
  var asked = {};
  var top = function (skip) {
    var all = [['Show me your work', flowWork, 'kash'], ['How do you work?', flowProcess, 'afriwork'], ['Are you available?', flowContact, 'maroon']];
    return all.filter(function (p) { return p[0] !== skip; });
  };
  var tiles = function () {
    var box = el('div', 'tiles');
    PROJECTS.forEach(function (p) {
      var b = el('button', 'tile', '<i class="grad ' + tone[p.id] + '" aria-hidden="true"></i><span><b>' + esc(p.title) + '</b><small>' + esc(p.kicker) + '</small></span><em aria-hidden="true">›</em>');
      b.type = 'button'; b.setAttribute('data-orb', tone[p.id]);
      b.addEventListener('click', function () { openInline(p); });
      box.appendChild(b);
    });
    return box;
  };
  function flowWork(label) {
    if (view === 'nahu') tint('nahu');
    asked.work = true;
    ask(label, ['four things I’m proud of. tap one to open it.', tiles()], function () {
      return [['Start with Kash', function (l) { openInline(project('kash'), l); }, 'kash']].concat(top('Show me your work'));
    });
  }

  var steps = [
    ['Understand', 'who uses it, and what gets in their way', 'How do you start a project?',
      'I start with the people using it: who they are, what they’re trying to do, and what stops them. I test the current product myself and look at what people actually do, not only what they say.',
      'On Afriwork I mapped both sign-up paths screen by screen, and found a bug that matched a real support complaint.'],
    ['Explore', 'a few directions before I pick one', 'How do you come up with the design?',
      'I draw several directions before choosing one, so the choice comes from comparing them and not from taste.',
      'For three questions in the Afriwork CV I explored eight versions. One question per screen won.'],
    ['Design every state', 'empty, loading, errors and small phones too', 'How detailed are your designs?',
      'Every screen, not only the happy path. I design what happens when there’s nothing to show, when it’s loading, when it fails, and on a small, cheap phone.',
      'Kash has 62 screens with empty, loading and error states, and the key ones are drawn again at 360 × 780.'],
    ['Build it', 'a working version, not only pictures', 'Do you build it too?',
      'Yes. I write the flows down step by step and build working versions with AI tools, so I’ve used the product myself before anyone else does.',
      'Kash and Loop were both made this way.'],
    ['Hand over', 'files, a prototype and notes developers can build from', 'How do you hand it over?',
      'You get organised files, a clickable prototype and notes developers can build from.',
      'Kash ships with a small system: one font, five corner sizes, 29 components and 23 icons.']
  ];
  var stepsDone = {};
  var stepPills = function () {
    var list = [];
    steps.forEach(function (s, i) { if (!stepsDone[i]) list.push([s[2], function (label) { flowStep(i, label); }]); });
    list.push(['Show me on Kash', function (l) { openInline(project('kash'), l); }, 'kash']);
    if (list.length < 5) list = list.concat(top('How do you work?'));
    return list;
  };
  function flowProcess(label) {
    if (view === 'nahu') tint('nahu');
    var list = el('div', 'b steps');
    steps.forEach(function (s, i) { list.appendChild(el('span', '', '<i>' + (i + 1) + '</i><span><b>' + s[0] + '</b><small>' + s[1] + '</small></span>')); });
    ask(label, ['five steps, every time.', row('g', list), 'ask me about any of them.'], stepPills);
  }
  function flowStep(i, label) {
    stepsDone[i] = true;
    ask(label, [steps[i][3], row('g', bubble('<span class="eg">for example</span> ' + steps[i][4], 'small'))], stepPills);
  }

  function flowContact(label) {
    if (view === 'nahu') tint('nahu');
    var card = el('div', 'card', '<a class="mail" href="mailto:' + EMAIL + '">' + EMAIL + '</a><div><button class="btn dark" type="button" id="copyMail">Copy email</button><a class="btn" href="https://www.linkedin.com/in/nahusenay-gebreamlak-a92832230/" target="_blank" rel="noopener">LinkedIn ↗</a><a class="btn" href="https://www.instagram.com/rass_nahu/" target="_blank" rel="noopener">Instagram ↗</a></div>');
    card.querySelector('#copyMail').addEventListener('click', function (e) {
      var b = e.currentTarget, done = function (t) { b.textContent = t; setTimeout(function () { b.textContent = 'Copy email'; }, 1800); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(EMAIL).then(function () { done('Copied'); }, function () { done('Press and hold the address'); });
      else done('Press and hold the address');
    });
    ask(label, ['yes. contract and part-time, remote.', 'tell me what you’re building, and I’ll reply with a plan and an estimate.', card, 'I’m in Addis Ababa, UTC+3.'], function () { return top('Are you available?'); });
  }

  var greetEl = null;
  var startNahu = function () {
    document.body.classList.add('intro');
    var g = el('div', 'greet', '<h1>Hey, I’m Nahu</h1><p>Product designer. Ask me anything.</p>');
    colN.appendChild(g); greetEl = g; M.enter(g, { dy: 10, response: 0.6 });
    pills(top()); fit();
  };
  // the orb takes the colour of whatever chat the pointer is on
  document.addEventListener('pointerover', function (e) {
    if (!orb || view !== 'nahu') return; var t = e.target.closest ? e.target.closest('[data-orb]') : null; orb.setColor(t ? t.getAttribute('data-orb') : null);
  });

  // ---------- project chats ----------
  var shots = [], shotAt = 0;
  var gallery = function (g) {
    var box = el('div', 'att'), items = g.items || [], wide = g.kind !== 'phone', showN = items.length > 6 ? 5 : items.length;
    var thumbs = [], open = function (i) { return function () { openViewer(items, i, thumbs); }; };
    for (var i = 0; i < showN; i++) {
      var b = el('button', wide ? 'wide' : '', '<img loading="lazy" src="' + esc(items[i][0]) + '" alt="' + esc(items[i][1] || '') + '">'); b.type = 'button';
      b.addEventListener('click', open(i)); box.appendChild(b); thumbs.push(b);
    }
    if (showN < items.length) { var m = el('button', 'more', '+' + (items.length - showN) + ' more'); m.type = 'button'; m.setAttribute('aria-label', 'Open ' + (items.length - showN) + ' more images'); m.addEventListener('click', open(showN)); box.appendChild(m); for (var k = showN; k < items.length; k++) thumbs.push(m); }
    return box;
  };
  // what a client would ask, section by section, in story order
  var QS = {
    kash: { role: 'What was your role?', problem: 'What problem does Kash solve?', goals: 'What did it need to do?', look: 'How did you pick the look?', permission: 'How do you ask for SMS access?', review: 'How does it know what a payment was for?', insight: 'How does it show where money goes?', small: 'Does it work on small phones?', system: 'Is there a design system?', outcome: 'Where is it now?' },
    afriwork: { role: 'What was your role?', problem: 'What was wrong with sign-up?', audit: 'How did you find the problems?', goals: 'What were you aiming for?', 'jobs-first': 'How does the new flow start?', explore: 'How did you design the CV questions?', flow: 'How does the CV work?', levels: 'What are Basic, Standard and Gold?', apply: 'What happens after applying?', signup: 'How does sign-up work now?', page: 'What does the CV page look like?', measure: 'How will you know it worked?' },
    'employer-research': { role: 'What was your role?', question: 'What were you trying to find out?', attention: 'What did you find first?', volume: 'What happens on busy jobs?', speed: 'How fast do employers shortlist?', 'hire-form': 'What went wrong with the hire form?', today: 'How do employers see candidates now?', fixes: 'What did you propose?', learned: 'What did you learn?' },
    loop: { role: 'What was your role?', problem: 'What problem does Loop solve?', goals: 'What were you aiming for?', checkin: 'How does the morning check-in work?', capture: 'How do you add tasks quickly?', setup: 'How do people learn the app?', everyday: 'What do the everyday screens look like?', layout: 'How does it work on a computer?', 'checkins-desk': 'How do check-ins work on desktop?', keyboard: 'Can you use it with the keyboard?', translate: 'How did phone patterns move to desktop?', edges: 'What about narrow windows?', dark: 'Is there a dark mode?', brand: 'What about the brand?' }
  };
  var answerFor = function (p, s) {
    var out = [], g = function (html, cls) { out.push(row('g', bubble(html, cls || 'small'))); };
    if (s.id === 'role') { g(p.snapshot.map(function (x) { return '<span>' + esc(x[0]) + '</span> &nbsp;' + esc(x[1]); }).join('<br>'), 'small info'); return out; }
    if (s.gallery) out.push(gallery(s.gallery));
    if (s.html) { var tmp = el('div', '', s.html); Array.prototype.slice.call(tmp.children).forEach(function (c) { g(c.tagName === 'P' ? c.innerHTML : c.outerHTML); }); }
    if (s.list) s.list.forEach(function (li) { g('<b>' + esc(li[0]) + '</b><br>' + esc(li[1])); });
    if (s.table) g('<table>' + s.table.map(function (r, i) { return '<tr>' + r.map(function (c) { return (i ? '<td>' : '<th>') + esc(c) + (i ? '</td>' : '</th>'); }).join('') + '</tr>'; }).join('') + '</table>');
    if (s.swatches) out.push(el('div', 'sw', s.swatches.map(function (w) { return '<span><i style="background:' + esc(w[1]) + '"></i><span>' + esc(w[0]) + '<br><em>' + esc(w[2]) + '</em></span></span>'; }).join('')));
    if (s.stats) out.push(el('div', 'stats', s.stats.map(function (st) { return '<span><b>' + esc(st[0]) + '</b>' + esc(st[1]) + '</span>'; }).join('')));
    return out;
  };
  // one project's questions. inline = inside your main chat (the conversation just carries on);
  // otherwise it is the project's own page, opened from the Chats panel or a link
  var threads = {};
  var makeThread = function (p, inline) {
    var key = (inline ? 'in:' : 'pg:') + p.id;
    if (inline && threads[key]) return threads[key];
    var q = QS[p.id] || {}, i = PROJECTS.indexOf(p), next = PROJECTS[(i + 1) % PROJECTS.length];
    var all = [{ id: 'role' }].concat(p.sections);
    var label = function (s) { return q[s.id] || (s.id === 'role' ? 'What was your role?' : 'Tell me about ' + s.title.toLowerCase()); };
    // the questions in story order; one the visitor skips past moves to the end, so it comes back last
    var queue = all.slice();
    var pick = function (s, l) {
      Array.prototype.forEach.call(sugg.querySelectorAll('[data-q]'), function (b) {
        var id = b.getAttribute('data-q'), j = -1;
        for (var k = 0; k < queue.length; k++) if (queue[k].id === id) j = k;
        if (j > -1 && j < queue.indexOf(s)) { var o = queue.splice(j, 1)[0]; queue.push(o); }
      });
      queue.splice(queue.indexOf(s), 1);
      if (inline) tint(p.id);
      ask(l, answerFor(p, s), after);
    };
    var after = function () {
      var list = queue.map(function (s) { return [label(s), function (l) { pick(s, l); }, tone[p.id], s.id]; });
      var nextName = short[next.id] || next.title;
      if (!queue.length) {
        var endNote = el('p', 'stamp', 'That’s all of ' + esc(short[p.id] || p.title) + '.'); settle(function () { C().appendChild(endNote); }); fadeIn(endNote, 300);
        if (inline) return [['Tell me about ' + nextName, function (l) { openInline(next, l); }, tone[next.id]], ['How do you work?', flowProcess, 'afriwork'], ['Are you available?', flowContact, 'maroon']];
        return [['Next: ' + nextName, function () { location.hash = next.id; }, tone[next.id]], ['Are you available?', function () { pendingContact = true; location.hash = 'nahu'; }, 'maroon'], ['← Back to Nahu', function () { location.hash = 'nahu'; }]];
      }
      var fixed = inline ? ['Other projects', function (l) { flowWork(l); }, 'kash', 'fixed'] : ['← Back to Nahu', function () { location.hash = 'nahu'; }, null, 'fixed'];
      var out = list.concat([fixed]); out.fill = true; return out;
    };
    var t = { after: after };
    if (inline) threads[key] = t;
    return t;
  };
  // a project, right inside your chat: the visitor asks about it, and its questions carry on below everything already said
  var openInline = function (p, label) {
    if (busy) return;
    if (view !== 'nahu') { location.hash = p.id; return; }
    var t = makeThread(p, true);
    tint(p.id);
    var kick = el('p', 'stamp', esc(p.kicker));
    ask(label || 'Tell me about ' + (short[p.id] || p.title), [kick, row('g', bubble(esc(p.summary)))], t.after);
  };
  var renderProject = function (p) {
    var t = makeThread(p, false);
    colP.innerHTML = '';
    colP.appendChild(el('p', 'stamp', esc(p.kicker)));
    busy = true; var g0 = gen;
    say([row('g', bubble(esc(p.summary), '', 'h1'))]).then(function () { if (g0 === gen) { busy = false; pills(t.after()); } }, function () {});
    sugg.innerHTML = '';
  };
  var pendingContact = false;

  // ---------- image viewer: opens from the thumbnail, swipe sideways for the next one, drag down to put it back ----------
  var vL = $('vL'), vR = $('vR');
  var viewer = $('viewer'), vImg = $('vImg'), lastFocus = null, vOpen = false, thumbs = [], R = null, T = null, moved = false;
  var chrome = [$('vClose'), $('vCap'), viewer.querySelector('.vnav')];
  var paintV = function () {
    var p = Math.max(0, Math.min(1.05, vp.x)), x = vx.x, y = vy.x, pull = Math.max(0, y) / (window.innerHeight || 800);
    viewer.style.backgroundColor = 'rgba(252,252,252,' + (1 * Math.min(1, p) * (1 - Math.min(1, pull * 1.6))) + ')';
    var ui = Math.min(1, p) * (1 - Math.min(1, pull * 4)); chrome.forEach(function (c) { c.style.opacity = ui; });
    var shrink = 1 - Math.min(0.3, pull * 0.5);
    if (R && T) {
      var q = 1 - Math.min(1, p), s0 = T.width / R.width, s = (1 + (s0 - 1) * q) * shrink;
      var tx = (T.left + T.width / 2 - (R.left + R.width / 2)) * q + x, ty = (T.top - R.top) * q + y;
      var cut = Math.max(0, R.height - T.height / s0) * q, rad = (18 + 6 * (1 - q)) / s;
      vImg.style.opacity = 1;
      vImg.style.transform = 'translate(' + tx + 'px,' + ty + 'px) scale(' + s + ')';
      vImg.style.clipPath = 'inset(0 0 ' + cut + 'px 0 round ' + rad + 'px)';
    } else {
      vImg.style.opacity = Math.min(1, p);
      vImg.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + (0.92 + 0.08 * Math.min(1, p)) * shrink + ')';
      vImg.style.clipPath = '';
    }
    // the images either side wait just off-screen and travel with the current one, so a swipe never shows a gap
    var showSides = R && vOpen && p > 0.97 && shots.length > 1;
    [[vL, -1], [vR, 1]].forEach(function (pair) {
      var im = pair[0];
      if (!showSides) { im.style.opacity = 0; return; }
      var D = (window.innerWidth + R.width) / 2 + 48;
      im.style.left = R.left + 'px'; im.style.top = R.top + 'px'; im.style.width = R.width + 'px'; im.style.height = R.height + 'px';
      im.style.opacity = 1;
      im.style.transform = 'translate(' + (pair[1] * D + x) + 'px,' + y + 'px) scale(' + shrink + ')';
    });
  };
  var vp = M.spring(0, paintV, 0.001), vx = M.spring(0, paintV, 0.3), vy = M.spring(0, paintV, 0.3);
  var thumbRect = function () {
    var t = thumbs[shotAt]; if (!t || !document.body.contains(t)) return null;
    var r = t.getBoundingClientRect(); return r.bottom > 0 && r.top < window.innerHeight && r.width ? r : null;
  };
  var measure = function () { var tf = vImg.style.transform, cp = vImg.style.clipPath; vImg.style.transform = 'none'; vImg.style.clipPath = 'none'; R = vImg.getBoundingClientRect(); vImg.style.transform = tf; vImg.style.clipPath = cp; };
  var ready = function (fn) { if (vImg.decode) vImg.decode().then(fn, fn); else if (vImg.complete) fn(); else vImg.onload = fn; };
  var showShot = function () {
    var n = shots.length, s = shots[shotAt];
    if (n > 1) { vL.src = shots[(shotAt - 1 + n) % n][0]; vR.src = shots[(shotAt + 1) % n][0]; }
    vImg.src = s[0]; vImg.alt = s[1] || ''; $('vCap').textContent = s[1] || ''; $('vCount').textContent = (shotAt + 1) + ' of ' + shots.length; $('vPrev').disabled = $('vNext').disabled = shots.length < 2; };
  function openViewer(items, i, from) {
    var again = !vOpen && !viewer.hidden; // grabbed again while it was closing: carry on from where it is
    shots = items; shotAt = i; thumbs = from || []; lastFocus = document.activeElement; vOpen = true;
    viewer.hidden = false; if (!again) { R = null; vp.set(0); vx.set(0); vy.set(0); }
    T = thumbRect(); showShot();
    ready(function () { if (!vOpen) return; measure(); vp.to(1, { response: 0.45, damping: 1 }); paintV(); });
    $('vClose').focus({ preventScroll: true });
  }
  var closeViewer = function (v) {
    if (!vOpen) return; vOpen = false; T = thumbRect(); measure();
    vx.to(0, { response: 0.42, damping: 1 }); vy.to(0, { response: 0.42, damping: 1, velocity: v || 0 });
    vp.to(0, { response: 0.42, damping: 1, done: function () { if (!vOpen) { viewer.hidden = true; viewer.style.backgroundColor = ''; } } });
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  };
  var step = function (d, v) {
    if (shots.length < 2) { vx.to(0, { velocity: v || 0, response: 0.35 }); return; }
    if (vx.done) vx.set(vx.target, true); // a quick second tap finishes the first slide straight away
    if (!R) measure();
    var D = (window.innerWidth + R.width) / 2 + 48;
    vx.to(-d * D, { response: 0.42, damping: 1, velocity: v || 0, done: function () {
      shotAt = (shotAt + d + shots.length) % shots.length; showShot();
      measure(); vx.set(0);
      if (!R.width) ready(function () { measure(); paintV(); });
      var cap = $('vCap'); if (cap.animate && !M.reduce) cap.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' });
    } });
  };
  $('vClose').addEventListener('click', function () { closeViewer(); });
  $('vPrev').addEventListener('click', function () { step(-1); }); $('vNext').addEventListener('click', function () { step(1); });
  viewer.addEventListener('click', function (e) { if (moved) { moved = false; return; } if (e.target === viewer) closeViewer(); });
  (function () {
    var id = null, sx = 0, sy = 0, axis = '', bx = 0, by = 0, tr = M.tracker();
    viewer.addEventListener('pointerdown', function (e) { if (e.button || (e.target.closest && e.target.closest('button'))) return; id = e.pointerId; sx = e.clientX; sy = e.clientY; axis = ''; moved = false; tr.reset(); tr.add(sx, sy); });
    viewer.addEventListener('pointermove', function (e) {
      if (e.pointerId !== id || !vOpen) return;
      var dx = e.clientX - sx, dy = e.clientY - sy;
      if (!axis) {
        if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
        axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'; moved = true; viewer.setPointerCapture(id);
        vx.halt(); vy.halt(); bx = vx.x - (axis === 'x' ? dx : 0); by = vy.x - (axis === 'y' ? dy : 0);
      }
      tr.add(e.clientX, e.clientY);
      if (axis === 'x') { var x = bx + dx; vx.set(shots.length < 2 ? M.rubber(x, window.innerWidth) : x); }
      else { var y = by + dy; vy.set(y < 0 ? M.rubber(y, window.innerHeight) : y); }
    });
    var end = function (e) {
      if (e.pointerId !== id) return; id = null; if (!axis) return;
      var v = tr.vel();
      if (axis === 'x') { var land = vx.x + M.project(v[0]), W = window.innerWidth / 4; if (land < -W) step(1, v[0]); else if (land > W) step(-1, v[0]); else vx.to(0, { velocity: v[0], response: 0.35, damping: Math.abs(v[0]) > 300 ? 0.8 : 1 }); }
      else { var landY = vy.x + M.project(v[1]); if (landY > 140) closeViewer(v[1]); else vy.to(0, { velocity: v[1], response: 0.35, damping: Math.abs(v[1]) > 300 ? 0.8 : 1 }); }
      axis = '';
    };
    viewer.addEventListener('pointerup', end); viewer.addEventListener('pointercancel', end);
  })();

  // ---------- chats panel: slides in from the left, and can be thrown back there ----------
  var panel = $('panel'), scrim = $('scrim'), chatsBtn = $('chatsBtn'), panelOpen = false, panelDragged = false;
  var pw = function () { return panel.offsetWidth + 32; };
  var px = M.spring(0, function (x) { panel.style.transform = 'translateX(' + x + 'px)'; scrim.style.opacity = Math.max(0, Math.min(1, 1 + x / pw())); }, 0.3);
  var buildPanel = function () {
    var list = $('panelList'); list.innerHTML = '';
    var item = function (id, avatar, title, sub) {
      var b = el('button', view === id ? 'on' : '', avatar + '<span><b>' + esc(title) + '</b><small>' + esc(sub) + '</small></span>'); b.type = 'button';
      if (view === id) b.setAttribute('aria-current', 'page');
      b.addEventListener('click', function () { if (panelDragged) return; closePanel(); location.hash = id; }); list.appendChild(b);
    };
    item('nahu', '<i class="ng" aria-hidden="true">NG</i>', 'Nahu Gebreamlak', 'Product designer · ask me anything');
    PROJECTS.forEach(function (p) { item(p.id, '<i class="grad ' + tone[p.id] + '" aria-hidden="true"></i>', p.title, p.kicker); });
  };
  var openPanel = function () {
    var wasHidden = panel.hidden; buildPanel(); panel.hidden = false; scrim.hidden = false; panelOpen = true;
    if (wasHidden) px.set(-pw());
    px.to(0, { response: 0.42, damping: 1 });
    chatsBtn.setAttribute('aria-expanded', 'true'); $('panelClose').focus({ preventScroll: true });
  };
  function closePanel(v) {
    if (!panelOpen) return; panelOpen = false; chatsBtn.setAttribute('aria-expanded', 'false');
    px.to(-pw(), { response: 0.38, damping: 1, velocity: v || 0, done: function () { if (!panelOpen) { panel.hidden = true; scrim.hidden = true; } } });
    chatsBtn.focus({ preventScroll: true });
  }
  chatsBtn.addEventListener('click', openPanel); $('panelClose').addEventListener('click', function () { closePanel(); }); scrim.addEventListener('click', function () { closePanel(); });
  (function () {
    var id = null, sx = 0, sy = 0, axis = '', base = 0, tr = M.tracker();
    panel.addEventListener('pointerdown', function (e) { if (e.button) return; id = e.pointerId; sx = e.clientX; sy = e.clientY; axis = ''; panelDragged = false; tr.reset(); tr.add(sx, 0); });
    panel.addEventListener('pointermove', function (e) {
      if (e.pointerId !== id || !panelOpen) return;
      var dx = e.clientX - sx, dy = e.clientY - sy;
      if (!axis) { if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return; axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'; if (axis === 'x') { panelDragged = true; panel.setPointerCapture(id); px.halt(); base = px.x - dx; } }
      if (axis !== 'x') return;
      tr.add(e.clientX, 0); var x = base + dx; px.set(x > 0 ? M.rubber(x, panel.offsetWidth) : x);
    });
    var end = function (e) {
      if (e.pointerId !== id) return; id = null; if (axis !== 'x') return; axis = '';
      var v = tr.vel()[0], land = px.x + M.project(v);
      if (land < -pw() / 2) closePanel(v); else px.to(0, { velocity: v, response: 0.35, damping: Math.abs(v) > 300 ? 0.8 : 1 });
      setTimeout(function () { panelDragged = false; }, 0);
    };
    panel.addEventListener('pointerup', end); panel.addEventListener('pointercancel', end);
  })();
  document.addEventListener('keydown', function (e) {
    if (vOpen) { if (e.key === 'Escape') closeViewer(); else if (e.key === 'ArrowLeft') step(-1); else if (e.key === 'ArrowRight') step(1); return; }
    if (e.key === 'Escape') closePanel();
  });

  // press feedback lands on pointer-down, everywhere you can tap
  M.press(document, '.pill, .tile, .btn, .round, .chats, .att button, .panel nav button', 0.97);
  M.press(document, '.orb button', 0.95);

  // translucent bars float over the chat; the chat leaves room for them
  var fit = function () {
    // the box sits in the page layout under the chat, so the chat follows its height in the same frame; no scroll fixing needed
    var r = document.documentElement.style, topH = $('top').offsetHeight, barH = bar.offsetHeight;
    r.setProperty('--topH', topH + 'px'); r.setProperty('--barH', barH + 'px');
    if (document.body.classList.contains('intro')) {
      var kids = Array.prototype.filter.call(colN.children, function (k) { return k !== typingRow; }), h = 0;
      if (kids.length) h = kids[kids.length - 1].offsetTop + kids[kids.length - 1].offsetHeight - kids[0].offsetTop;
      r.setProperty('--lift', Math.max(0, Math.round((scroll.clientHeight - topH - h - 8) / 2)) + 'px');
    }
  };
  if (window.ResizeObserver) { var ro = new ResizeObserver(fit); ro.observe($('top')); ro.observe(bar); } else window.addEventListener('resize', fit);
  fit();

  // ---------- aurora ----------
  var AUR = { nahu: ['#7C8CFF', '#F25AA0', '#FF9A4D'], kash: ['#5E6E86', '#C9B98E', '#8FA6C4'], afriwork: ['#FF7A3D', '#FFB36B', '#F0471F'], 'employer-research': ['#9A9AA6', '#5C5C66', '#C9C9D1'], loop: ['#5468E0', '#9FB0FF', '#7C5CFF'] };
  var aur = $('aurora');
  // while the aurora moves, nothing sits under the top edge, so the edge blur rests (it would re-blur the moving colours every frame)
  var restTimer = 0, rest = function () { document.body.classList.add('moving'); clearTimeout(restTimer); restTimer = setTimeout(function () { document.body.classList.remove('moving'); }, 1150); };
  var tint = function (id) { if (aur.getAttribute('data-c') !== id) { aur.setAttribute('data-c', id); rest(); } var c = AUR[id] || AUR.nahu; aur.style.setProperty('--a1', c[0]); aur.style.setProperty('--a2', c[1]); aur.style.setProperty('--a3', c[2]); };
  (function () {
    var leans = aur.querySelectorAll('.lean'), k = [[70, 34], [110, 46], [86, 40]], tx = 0, ty = 0, x = 0, y = 0, raf = 0;
    var tick = function () {
      x += (tx - x) * 0.045; y += (ty - y) * 0.045;
      for (var i = 0; i < leans.length; i++) leans[i].style.transform = 'translate(' + (x * k[i][0]).toFixed(1) + 'px,' + (y * k[i][1]).toFixed(1) + 'px) scale(' + (1 + Math.abs(x) * 0.03).toFixed(3) + ')';
      raf = (Math.abs(tx - x) > 0.001 || Math.abs(ty - y) > 0.001) ? requestAnimationFrame(tick) : 0;
    };
    var go = function () { if (!raf) raf = requestAnimationFrame(tick); };
    window.addEventListener('pointermove', function (e) {
      if (M.reduce || e.pointerType === 'touch') return;
      tx = Math.max(-1, Math.min(1, (e.clientX / window.innerWidth - 0.5) * 2)); ty = Math.max(-1, Math.min(1, (e.clientY / window.innerHeight - 0.3) * 2)); go();
    });
    document.addEventListener('pointerleave', function () { tx = 0; ty = 0; go(); });
    document.documentElement.addEventListener('mouseleave', function () { tx = 0; ty = 0; go(); });
  })();

  // ---------- routing ----------
  var started = false, nahuScroll = 0, wasIntro = false;
  var route = function () {
    var id = (location.hash || '').replace('#', ''), p = project(id);
    if (vOpen) closeViewer();
    if (p) {
      if (view === 'nahu') nahuScroll = scroll.scrollTop;
      gen++; busy = false; typing(false); resetBox(); wasIntro = document.body.classList.contains('intro') || wasIntro; document.body.classList.remove('intro');
      view = p.id; colN.hidden = true; colP.hidden = false;
      who.innerHTML = '<b>' + esc(p.title) + '</b> · ' + esc(p.kicker); document.title = p.title + ' · Nahu Gebreamlak';
      tint(p.id); renderProject(p); scroll.scrollTop = 0; M.enter(colP, { dx: 48, dy: 0, scale: 1, response: 0.45 });
    } else {
      tint('nahu'); var back = view !== 'nahu'; if (back) { gen++; busy = false; typing(false); resetBox(); if (wasIntro && !pendingContact && greetEl) document.body.classList.add('intro'); wasIntro = false; } view = 'nahu'; colP.hidden = true; colN.hidden = false; colP.innerHTML = '';
      who.innerHTML = '<b>Nahu Gebreamlak</b> · product designer'; document.title = 'Nahu Gebreamlak · Product designer';
      if (!started) { started = true; startNahu(); }
      else if (back) { M.enter(colN, { dx: -48, dy: 0, scale: 1, response: 0.45 }); pills(nahuList || top()); scroll.scrollTop = pendingContact ? bottomTop() : nahuScroll; if (orb) orb.setColor(null); }
      if (pendingContact) { pendingContact = false; var go = function () { if (busy) setTimeout(go, 200); else flowContact('Are you available?'); }; go(); }
    }
  };
  window.addEventListener('hashchange', route);
  route();
})();
