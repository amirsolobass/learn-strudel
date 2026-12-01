// Training Grounds: random, auto-graded Strudel exercises.
// Grading compares events (begin, end, and the exercise's keys) between the target pattern and the
// learner's code over N cycles. Any code that makes the same events passes, so equivalent answers count.
(function () {
  const $ = (id) => document.getElementById(id);
  const root = $('tg');
  if (!root) return;

  // ---------- seeded random
  let seed = 0, rnd = Math.random;
  function reseed(s) {
    seed = s >>> 0; let a = seed;
    rnd = () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const ri = (lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1));
  const pickOne = (a) => a[Math.floor(rnd() * a.length)];
  const chance = (p) => rnd() < p;

  // ---------- compile learner code like the editor does
  const transpile = (code) => code.replace(/\/\/[^\n]*/g, '').replace(/"([^"\n]*)"/g, 'mini("$1")').replace(/`([^`]*)`/g, 'mini(`$1`)');
  const NOOP = () => {};
  function compile(code) {
    const lines = transpile(code).split('\n');
    const blocks = [], pre = [];
    let cur = null;
    let depth = 0;
    for (const line of lines) {
      // a label only counts at bracket depth 0 (a key inside a multi-line object is not a block)
      const m = depth === 0 ? line.match(/^\s*(_?S?\$|[A-Za-z_][\w$]*_?):\s?(.*)$/) : null;
      for (const ch of line.replace(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`[^`]*`/g, '')) { if ('([{'.includes(ch)) depth++; else if (')]}'.includes(ch)) depth--; }
      if (m) { cur = { muted: m[1].startsWith('_') || m[1].endsWith('_'), solo: m[1].length > 1 && m[1].startsWith('S'), src: [m[2]] }; blocks.push(cur); }
      else if (cur) cur.src.push(line); else pre.push(line);
    }
    const params = ['setcpm', 'setcps', 'samples', 'all', 'hush'];
    const run = (body) => new Function(...params, body)(NOOP, NOOP, NOOP, NOOP, NOOP);
    if (blocks.length) {
      const pats = run(pre.join('\n') + '\nreturn [' + blocks.map((b) => '(' + b.src.join('\n') + ')').join(',') + '];').filter((_, i) => !blocks[i].muted && (!blocks.some((b) => b.solo) || blocks[i].solo));
      return pats.length === 1 ? pats[0] : window.strudel.stack(...pats);
    }
    const src = pre.join('\n').trim();
    if (!src) throw new Error('Write some code first.');
    try { return run('return (' + src + ')'); } catch (e) {
      if (e.name !== 'SyntaxError') throw e; // evalScope replaces the global SyntaxError class, so compare names
      const ls = src.split('\n'); let k = ls.length - 1;
      while (k > 0 && /^\s*\./.test(ls[k])) k--;
      return run(ls.slice(0, k).join('\n') + '\nreturn (' + ls.slice(k).join('\n') + ')');
    }
  }

  // ---------- event normalization and comparison
  const r6 = (x) => Math.round(x * 1e6) / 1e6;
  function midi(v) {
    if (v === undefined || v === null) return undefined;
    if (typeof v === 'number') return r6(v);
    try { return window.strudel.noteToMidi(v); } catch (e) { return v; }
  }
  function events(pat, cycles, keys) {
    if (!pat || typeof pat.queryArc !== 'function') throw new Error('The code does not make a pattern.');
    return pat.queryArc(0, cycles).filter((h) => h.whole && h.hasOnset()).map((h) => {
      const v = typeof h.value === 'object' && h.value !== null ? h.value : { value: h.value };
      const o = { b: r6(h.whole.begin.valueOf()), e: r6(h.whole.end.valueOf()) };
      for (const k of keys) {
        if (k === 'note') o.note = midi(v.note !== undefined ? v.note : (v.s === undefined ? v.n : undefined));
        else if (k === 'n') o.n = v.s !== undefined && v.note === undefined ? (v.n ?? 0) : undefined;
        else if (k === 's') o.s = v.s !== undefined ? String(v.s).split(':')[0] : undefined;
        else o[k] = v[k];
      }
      return o;
    }).sort((x, y) => x.b - y.b || x.e - y.e || JSON.stringify(x).localeCompare(JSON.stringify(y)));
  }
  const escHtml = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const fmt = (o) => Object.entries(o).filter(([k, v]) => k !== 'b' && k !== 'e' && v !== undefined).map(([k, v]) => (k === 'note' ? 'note ' + v : k === 's' ? v : k + ' ' + v)).map(escHtml).join(' · ') || 'event';
  function diff(target, mine) {
    if (target.length !== mine.length) return `Your pattern makes ${mine.length} events. The target makes ${target.length}.`;
    for (let i = 0; i < target.length; i++) {
      const t = target[i], m = mine[i];
      if (JSON.stringify(t) !== JSON.stringify(m)) {
        if (t.b !== m.b) return `Event ${i + 1}: the target starts at ${t.b}. Yours starts at ${m.b}.`;
        if (t.e !== m.e) return `Event ${i + 1} at ${t.b}: the target ends at ${t.e}. Yours ends at ${m.e}.`;
        return `Event ${i + 1} at ${t.b}: the target is ${fmt(t)}. Yours is ${fmt(m)}.`;
      }
    }
    return null;
  }
  const stripOf = (pat, cycles) => renderStrip(hapsToEvents(pat.queryArc(0, cycles)), cycles);

  // ---------- generators
  const KIT = ['bd', 'sd', 'hh', 'cp', 'oh', 'rim'];
  function step(tier, depth) {
    const snd = pickOne(KIT);
    const opts = [() => snd, () => snd];
    if (tier >= 1) opts.push(() => '~');
    if (tier >= 2 && depth < 2) opts.push(() => '[' + seq(tier, depth + 1, 2, 3) + ']');
    if (tier >= 3) opts.push(() => snd + '*' + ri(2, 4), () => snd + '!' + ri(2, 3), () => snd + '@' + ri(2, 3));
    if (tier >= 4 && depth < 2) opts.push(() => '<' + seq(Math.min(tier, 3), depth + 1, 2, 3) + '>');
    if (tier >= 5 && depth === 0) opts.push(() => snd + '(' + pickOne([[3, 8], [5, 8], [3, 4], [2, 5], [5, 16]]).join(',') + ')');
    return pickOne(opts)();
  }
  function seq(tier, depth = 0, min = 2, max = 4 + Math.min(tier, 2)) {
    for (;;) {
      const out = Array.from({ length: ri(min, max) }, () => step(tier, depth));
      if (out.some((x) => x !== '~')) return out.join(' ');
    }
  }
  function rhythm(tier) {
    let m = seq(tier);
    if (tier >= 5 && chance(0.4)) m += ', ' + pickOne(['hh*8', 'hh*4', '[~ hh]*4', 'oh(3,8)']);
    return m;
  }
  const SCALES = ['C3:minor', 'D3:dorian', 'A2:minor', 'F3:major', 'E3:phrygian', 'G2:mixolydian', 'C3:minor:pentatonic'];
  function degrees(tier) {
    const n = ri(3, 5 + Math.min(tier, 3));
    const out = [];
    for (let i = 0; i < n; i++) {
      const d = String(ri(0, 7));
      out.push(tier >= 2 && chance(0.15) ? '~' : tier >= 3 && chance(0.2) ? `[${d} ${ri(0, 7)}]` : tier >= 4 && chance(0.15) ? `<${d} ${ri(0, 7)}>` : d);
    }
    if (!out.some((x) => x !== '~')) out[0] = '0';
    return out.join(' ');
  }
  const TRANSFORMS = [
    { t: 1, code: '.fast(2)', hint: 'The target is twice as dense.' },
    { t: 1, code: '.slow(2)', hint: 'The target takes two cycles for one round.' },
    { t: 1, code: '.rev()', hint: 'Read the target from right to left.' },
    { t: 2, code: '.ply(2)', hint: 'Every event repeats inside its own step.' },
    { t: 2, code: '.early(0.25)', hint: 'Everything moved by a quarter cycle.' },
    { t: 3, code: '.iter(4)', hint: 'Each cycle starts one quarter later in the pattern.' },
    { t: 3, code: '.palindrome()', hint: 'Compare cycle 0 with cycle 1.' },
    { t: 3, code: '.lastOf(4, x => x.fast(2))', hint: 'Only one cycle in four changes.' },
    { t: 4, code: '.jux(rev)', hint: 'Look at the L· and R· marks.' },
    { t: 4, code: '.linger(0.25)', hint: 'Only the first quarter of the cycle is used.' },
    { t: 4, code: '.chunk(4, x => x.hurry(2))', hint: 'A different quarter changes on each cycle.' },
    { t: 5, code: '.off(1/8, x => x.speed(2))', hint: 'A copy arrives 1/8 cycle later with a different speed.' },
  ];
  const FIXES = [
    { t: 1, make: () => { const m = seq(2); return { broken: `s('${m}'.fast(2))`, target: `s("${m}".fast(2))`, hint: 'Which kind of quote makes a pattern?', keys: ['s', 'n'], cycles: 1 }; } },
    { t: 2, make: () => { const sc = pickOne(SCALES), d = degrees(1); return { broken: `n("${d}").add("<0 3>").scale("${sc}")`, target: `n("${d}".add("<0 3>")).scale("${sc}")`, hint: 'Arithmetic on a control pattern does nothing. Add to the numbers before n() uses them.', keys: ['note'], cycles: 2 }; } },
    { t: 2, make: () => { const notes = pickOne(['c3 e3 g3 b3', 'a2 c3 e3 g3', 'd3 f3 a3 c4']); return { broken: `s("<sawtooth square>").note("${notes}")`, target: `note("${notes}").s("<sawtooth square>")`, hint: 'The leftmost pattern sets the rhythm.', keys: ['note', 's'], cycles: 2 }; } },
    { t: 2, make: () => { const a = seq(1, 0, 2, 3), b = pickOne(['hh*8', 'hh*4', '[~ cp]*2']); return { broken: `s("${a}")\ns("${b}")`, target: `stack(s("${a}"), s("${b}"))`, hint: 'Only the last expression plays. Use $: blocks or stack.', keys: ['s', 'n'], cycles: 1 }; } },
    { t: 3, make: () => { const x = pickOne(KIT), y = pickOne(KIT); return { broken: `s("${x}!3 ${y}")`, target: `s("${x}@3 ${y}")`, hint: 'The first sound must be ONE long event, not three.', keys: ['s', 'n'], cycles: 1 }; } },
    { t: 3, make: () => { const x = pickOne(KIT), y = pickOne(KIT); return { broken: `s("[${x} ${y}] hh")`, target: `s("<${x} ${y}> hh")`, hint: 'Compare cycle 0 with cycle 1 in the target.', keys: ['s', 'n'], cycles: 2 }; } },
  ];

  const TYPES = {
    rhythm: { name: 'Match the rhythm', minLesson: 1 },
    predict: { name: 'Predict the diagram', minLesson: 1 },
    melody: { name: 'Match the melody', minLesson: 12 },
    transform: { name: 'Transform it', minLesson: 1 },
    fix: { name: 'Fix the bug', minLesson: 7 },
  };

  function doneLessons() {
    try { const v = JSON.parse(localStorage.getItem('strudel-course-done') || '[]'); return Array.isArray(v) ? v.filter((s) => typeof s === 'string').map((s) => +s.split('-')[1]).filter(Boolean) : []; } catch (e) { return []; }
  }
  function tierFromSettings() {
    const d = $('tg-diff').value;
    if (d === 'easy') return 2;
    if (d === 'medium') return 4;
    if (d === 'hard') return 6;
    const done = doneLessons(), max = done.length ? Math.max(...done) : 0;
    return max >= 6 ? 6 : max >= 5 ? 5 : max >= 4 ? 4 : max >= 3 ? 3 : 2;
  }
  function allowedTypes() {
    const want = $('tg-type').value;
    if (want !== 'mixed') return [want];
    if ($('tg-diff').value !== 'lessons') return Object.keys(TYPES);
    const max = Math.max(0, ...doneLessons());
    return Object.keys(TYPES).filter((k) => TYPES[k].minLesson <= Math.max(max, 1));
  }

  // ---------- build one exercise
  function build(type, tier) {
    const S = window.strudel;
    if (type === 'rhythm') {
      const m = rhythm(tier), code = `s("${m}")`, cycles = /</.test(m) ? 2 : 1;
      return { type, cycles, keys: ['s', 'n'], target: code, starter: 's("bd")', solution: code,
        prompt: 'Write a pattern that makes exactly these events.', hint: `The target has ${m.split(' ').length > 1 ? 'several' : 'one'} top-level step${m.split(' ').length > 1 ? 's' : ''}. Count the top-level steps first, then the subdivisions.` };
    }
    if (type === 'melody') {
      const sc = pickOne(SCALES), d = degrees(Math.min(tier, 4)), code = `n("${d}").scale("${sc}").s("sawtooth")`, cycles = /</.test(d) ? 2 : 1;
      return { type, cycles, keys: ['note'], target: code, starter: `n("0").scale("${sc}").s("sawtooth")`, solution: code,
        prompt: `Write a melody in <code>${sc}</code> that makes exactly these notes. Note names or scale degrees both work.`, hint: 'Degree 0 is the root. Degree 7 is the octave.' };
    }
    if (type === 'transform') {
      const base = `s("${seq(Math.min(tier, 3), 0, 3, 4)}")`;
      const tr = pickOne(TRANSFORMS.filter((x) => x.t <= Math.max(1, tier - 1)));
      const code = base + tr.code, cycles = /lastOf|iter|chunk|palindrome|slow/.test(tr.code) ? 4 : 2;
      return { type, cycles, keys: ['s', 'n', 'pan', 'speed'], target: code, starter: base, solution: code,
        prompt: 'Add ONE transformation to the starter so that it makes the target.', hint: tr.hint };
    }
    if (type === 'fix') {
      const f = pickOne(FIXES.filter((x) => x.t <= Math.max(1, tier - 1))).make();
      return { type, cycles: f.cycles, keys: f.keys, target: f.target, starter: f.broken, solution: f.target,
        prompt: 'This code is wrong. Fix it so that it makes the target.', hint: f.hint };
    }
    // predict: one correct code, two mutations that draw different diagrams
    const m = rhythm(Math.min(tier, 5)), code = `s("${m}")`, cycles = /</.test(m) ? 2 : 1;
    const key = (c) => JSON.stringify(events(compile(c), cycles, ['s', 'n']));
    const seen = new Set([key(code)]), opts = [code];
    for (let tries = 0; opts.length < 3 && tries < 60; tries++) {
      const c = `s("${mutate(m, tier)}")`;
      try { const k = key(c); if (!seen.has(k)) { seen.add(k); opts.push(c); } } catch (e) {}
    }
    const order = opts.map((c, i) => ({ c, i, r: rnd() })).sort((a, b) => a.r - b.r);
    return { type, cycles, keys: ['s', 'n'], target: code, options: order.map((o) => o.c), answer: order.findIndex((o) => o.i === 0),
      prompt: 'Which diagram does this code make?', hint: 'Find the top-level steps first.' };
  }
  function mutate(m, tier) {
    const toks = m.split(' ');
    const ops = [
      () => { if (toks.length < 2) return m; const i = ri(0, toks.length - 2); const t = toks.slice(); [t[i], t[i + 1]] = [t[i + 1], t[i]]; return t.join(' '); },
      () => m.replace(/\[([^\]]+)\]/, '$1'),
      () => m.replace(/\*(\d)/, (_, d) => '*' + (+d === 2 ? 3 : 2)),
      () => m.replace(/!/, '@'),
      () => m.replace(/@/, '!'),
      () => m.replace(/<([^>]+)>/, '[$1]'),
      () => m.replace(/\((\d),(\d+)\)/, (_, k, n) => `(${+k === 3 ? 5 : 3},${n})`),
      () => toks.concat(pickOne(KIT)).join(' '),
      () => (toks.length > 2 ? toks.slice(0, -1).join(' ') : m + ' ~'),
    ];
    return pickOne(ops)();
  }

  // ---------- UI
  let ex = null, attempts = 0;
  const codeEl = () => $('tg-editor').querySelector('textarea');
  const stats = (() => {
    let v = {}; try { v = JSON.parse(localStorage.getItem('strudel-tg') || '{}'); } catch (e) {}
    const num = (x) => (Number.isFinite(x) && x >= 0 ? Math.floor(x) : 0);
    return v && typeof v === 'object' ? { solved: num(v.solved), streak: num(v.streak), best: num(v.best) } : { solved: 0, streak: 0, best: 0 };
  })();
  const saveStats = () => { try { localStorage.setItem('strudel-tg', JSON.stringify(stats)); } catch (e) {} };
  function paintStats() { $('tg-solved').textContent = stats.solved; $('tg-streak').textContent = stats.streak; $('tg-best').textContent = stats.best; }
  function setFeedback(kind, html) { const f = $('tg-feedback'); f.dataset.kind = kind; f.innerHTML = html; }

  function render() {
    const ear = $('tg-ear').checked && ex.type !== 'predict' && ex.type !== 'transform' && ex.type !== 'fix';
    $('tg-kind').textContent = TYPES[ex.type].name;
    $('tg-seed').textContent = 'exercise #' + seed.toString(36);
    $('tg-prompt').innerHTML = ex.prompt + (ear ? ' <b>Ear mode:</b> listen to the target. The diagram is hidden until you reveal it.' : '');
    const tgt = compile(ex.target);
    $('tg-target').innerHTML = stripOf(tgt, ex.cycles);
    $('tg-target-wrap').hidden = ex.type === 'predict' || ear;
    $('tg-reveal').hidden = !ear;
    $('tg-mine-wrap').hidden = true;
    $('tg-hint').hidden = true; $('tg-hint').innerHTML = '';
    $('tg-solution').hidden = true;
    setFeedback('', '');
    attempts = 0;
    const isPredict = ex.type === 'predict';
    $('tg-editor').hidden = isPredict;
    $('tg-options').hidden = !isPredict;
    $('tg-qcode').hidden = !isPredict;
    $('tg-check').hidden = isPredict;
    if (isPredict) {
      $('tg-qcode').textContent = ex.target;
      $('tg-options').innerHTML = ex.options.map((c, i) => `<button type="button" class="opt" data-i="${i}"><span class="letter">${'ABC'[i]}</span><span class="scroll">${stripOf(compile(c), ex.cycles)}</span></button>`).join('');
      $('tg-options').querySelectorAll('.opt').forEach((b) => b.addEventListener('click', () => answerPredict(b)));
    } else {
      const ta = codeEl();
      ta.value = ex.starter;
      ta.dispatchEvent(new Event('input'));
    }
  }
  function next() {
    reseed((Math.random() * 2 ** 32) >>> 0);
    const types = allowedTypes();
    const tier = tierFromSettings();
    for (let i = 0; i < 20; i++) {
      try {
        ex = build(pickOne(types), tier);
        const tgt = JSON.stringify(events(compile(ex.target), ex.cycles, ex.keys));
        // Reject degenerate exercises: the starter must not already pass (e.g. rev() on "bd sd bd").
        if (ex.type !== 'predict') {
          let same = false;
          try { same = JSON.stringify(events(compile(ex.starter), ex.cycles, ex.keys)) === tgt; } catch (e) { /* broken starters are expected */ }
          if (same) continue;
        }
        render(); return;
      } catch (e) { /* rare generator dead end: try again */ }
    }
    setFeedback('bad', 'The generator failed. Click New exercise.');
  }
  function pass(extra) {
    stats.solved++; stats.streak++; stats.best = Math.max(stats.best, stats.streak); saveStats(); paintStats();
    setFeedback('ok', `<b>Correct.</b> ${extra || ''} <button class="btn play" type="button" id="tg-next2">Next exercise →</button>`);
    $('tg-next2').addEventListener('click', next);
    window.course && window.course.stop();
  }
  function fail(msg) {
    attempts++;
    if (stats.streak) { stats.streak = 0; saveStats(); paintStats(); }
    setFeedback('bad', '<b>Not yet.</b> ' + msg);
    if (attempts >= 2) { $('tg-hint').hidden = false; $('tg-hint').innerHTML = '<b>Hint:</b> ' + ex.hint; }
    if (attempts >= 3) $('tg-solution').hidden = false;
  }
  function answerPredict(b) {
    if ($('tg-options').dataset.done === seed + '') return;
    if (+b.dataset.i === ex.answer) { b.classList.add('right'); $('tg-options').dataset.done = seed + ''; pass(); }
    else { b.classList.add('wrong'); fail('That diagram is <code>' + escHtml(ex.options[+b.dataset.i]) + '</code>.'); }
  }
  function check() {
    let mine;
    try { mine = compile(codeEl().value); } catch (e) { fail('The code has an error: <code>' + escHtml(e && e.message || e) + '</code>'); return; }
    let a, t;
    try { t = events(compile(ex.target), ex.cycles, ex.keys); a = events(mine, ex.cycles, ex.keys); } catch (e) { fail(escHtml(e && e.message || e)); return; }
    $('tg-mine-wrap').hidden = false;
    $('tg-mine').innerHTML = stripOf(mine, ex.cycles);
    const d = diff(t, a);
    if (!d) pass(attempts === 0 ? 'First try.' : '');
    else fail(d + ' Compare your diagram with the target.');
  }

  function wire() {
    const ta = codeEl();
    $('tg-new').addEventListener('click', next);
    $('tg-check').addEventListener('click', check);
    ta.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key === 's') { e.preventDefault(); check(); } });
    $('tg-play-target').addEventListener('click', () => window.course.play({ el: $('tg'), ta: { value: ex.target }, label: 'Training target', foot: $('tg-err') }));
    $('tg-play-mine').addEventListener('click', () => window.course.play({ el: $('tg'), ta: { value: ta.value }, label: 'your answer', foot: $('tg-err') }));
    $('tg-stop').addEventListener('click', () => window.course.stop());
    $('tg-reveal').addEventListener('click', () => { $('tg-target-wrap').hidden = false; $('tg-reveal').hidden = true; });
    $('tg-show-sol').addEventListener('click', () => { ta.value = ex.solution; ta.dispatchEvent(new Event('input')); stats.streak = 0; saveStats(); paintStats(); });
    ['tg-type', 'tg-diff', 'tg-ear'].forEach((id) => $(id).addEventListener('change', next));
    paintStats();
    next();
  }
  // Inspection hook for automated tests of the generator (read-only use).
  window.trainingGrounds = { current: () => ex, next, check, compile, events, build: (type, tier) => { reseed((Math.random() * 2 ** 32) >>> 0); return build(type, tier); }, nextOf: (type) => { $('tg-type').value = type; next(); return ex; } };
  window.course.onReady(wire);
})();
