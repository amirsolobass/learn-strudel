(function () {
  // window.COURSE_KIT is set by the page: the bundled public-domain uzu-drumkit folder.
  const KIT = new URL(window.COURSE_KIT || 'kit/', location.href).href;
  const MACHINES = 'https://raw.githubusercontent.com/felixroos/dough-samples/main/tidal-drum-machines.json';
  const engineEl = document.getElementById('engine');
  const msgEl = document.getElementById('engine-msg');
  let mode = 'loading';
  let banks = false;
  let current = null;
  let initP = null;
  function status(state, msg) { engineEl.dataset.state = state; msgEl.textContent = msg; }
  function idleMsg() {
    const b = banks ? ' Drum-machine banks are loaded.' : ' Drum-machine banks (.bank) are not available here. Use Open in Strudel for them.';
    if (mode === 'samples') status('ready', 'Ready. The drum kit is loaded.' + b);
    else if (mode === 'standin') status('standin', 'Ready. The drum kit did not load. You hear synth stand-ins. Use Open in Strudel for the real kit.');
    document.documentElement.dataset.banks = banks ? 'yes' : 'no';
  }
  function withTimeout(p, ms) { return Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms))]); }

  // Synth stand-ins: same names as the samples, built from Strudel's own synth voices.
  function registerStandIns() {
    const S = window.strudel;
    const wrap = (src, extra) => (t, v, onended) => S.getSound(src).onTrigger(t, Object.assign({}, v, extra(v)), onended);
    const kit = {
      bd: wrap('sbd', () => ({})),
      sd: wrap('pink', (v) => ({ attack: .001, decay: v.decay ?? .14, sustain: 0, gain: (v.gain ?? 1) * 1.6 })),
      cp: wrap('white', (v) => ({ attack: .001, decay: v.decay ?? .07, sustain: 0, hpf: 900, gain: (v.gain ?? 1) * 1.2 })),
      hh: wrap('white', (v) => ({ attack: .001, decay: v.decay ?? .035, sustain: 0, hpf: 6000, gain: (v.gain ?? 1) * .8 })),
      oh: wrap('white', (v) => ({ attack: .001, decay: v.decay ?? .25, sustain: 0, hpf: 5000, gain: (v.gain ?? 1) * .7 })),
    };
    for (const [name, fn] of Object.entries(kit)) {
      for (const prefix of ['']) {
        S.registerSound((prefix + name).toLowerCase(), fn, { type: 'synth' });
        S.registerSound(prefix + name, fn, { type: 'synth' });
      }
    }
  }

  function boot() {
    if (initP) return initP;
    if (!window.initStrudel || !window.strudel) {
      status('error', 'The Strudel engine did not load. Use Open in Strudel on any example.');
      initP = Promise.reject(new Error('no engine'));
      initP.catch(() => {});
      return initP;
    }
    status('loading', 'Loading the engine and the drum samples…');
    initP = window.initStrudel({
      prebake: async () => {
        // Banks are optional and online only. They must not block the kit.
        const bankP = withTimeout(window.strudel.samples(MACHINES), 8000).then(() => { banks = true; }, () => { banks = false; });
        try {
          const json = await withTimeout(fetch(KIT + 'strudel.json').then((r) => r.json()), 8000);
          delete json._base;
          await window.strudel.samples(json, KIT);
          if (!window.strudel.getSound('bd')) throw new Error('kit missing');
          mode = 'samples';
        } catch (e) {
          registerStandIns();
          mode = 'standin';
        }
        await bankP;
      },
      onEvalError: (err) => { if (current) current.foot.textContent = String(err && err.message || err); },
    }).then((r) => { idleMsg(); return r; });
    return initP;
  }

  async function play(ex) {
    try { window.strudel && window.strudel.getAudioContext().resume(); } catch (e) {}
    try { await boot(); } catch (e) { return; }
    // Wait for the effect worklets (distort, crush, …). They load after the first mouse press.
    // Without this, the first event of a worklet effect fails. The timeout covers keyboard-only use.
    try { await withTimeout(window.strudel.initAudioOnFirstClick(), 2000); } catch (e) {}
    if (current && current !== ex) current.el.classList.remove('playing');
    current = ex;
    ex.foot.textContent = '';
    try {
      await window.strudel.evaluate(ex.ta.value);
      if (ex.foot.textContent) { const err = ex.foot.textContent; stop(); ex.foot.textContent = err; return; }
      ex.el.classList.add('playing');
      status('playing', 'Playing: ' + ex.label + '. Press Ctrl+. or Stop to stop.');
    } catch (e) { ex.foot.textContent = String(e && e.message || e); }
  }
  function stop() {
    try { window.strudel && window.strudel.hush(); } catch (e) {}
    if (current) current.el.classList.remove('playing');
    current = null;
    idleMsg();
  }
  document.getElementById('stop-all').addEventListener('click', stop);

  // Tiny highlighter: strings, labels, functions, numbers, comments.
  function hl(src) {
    const esc = (t) => t.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
    const re = /(\/\/[^\n]*)|("(?:[^"\\\n]|\\.)*"?|'(?:[^'\\\n]|\\.)*'?|`[^`]*`?)|(^\s*_?\$:|^\s*\w+:(?=\s))|(\b\d*\.?\d+\b)|(\b[a-zA-Z_]\w*(?=\())/gm;
    let out = '', last = 0, m;
    while ((m = re.exec(src))) {
      out += esc(src.slice(last, m.index));
      const cls = m[1] ? 'tk-c' : m[2] ? 'tk-s' : m[3] ? 'tk-l' : m[4] ? 'tk-n' : 'tk-f';
      out += '<span class="' + cls + '">' + esc(m[0]) + '</span>';
      last = re.lastIndex;
    }
    return out + esc(src.slice(last)) + '\n';
  }
  function b64(code) { const bytes = new TextEncoder().encode(code); let s = ''; bytes.forEach((b) => (s += String.fromCharCode(b))); return encodeURIComponent(btoa(s)); }

  document.querySelectorAll('.ex[data-label]').forEach((el) => {
    const ta = el.querySelector('textarea');
    const pre = el.querySelector('pre');
    const open = el.querySelector('a.open');
    const ex = { el, ta, label: el.dataset.label, foot: el.querySelector('.ex-foot') };
    const sync = () => {
      pre.innerHTML = hl(ta.value);
      ta.style.height = 'auto';
      ta.style.height = ta.scrollHeight + 'px';
      open.href = 'https://strudel.cc/#' + b64(ta.value);
    };
    ta.addEventListener('input', sync);
    ta.addEventListener('scroll', () => { pre.scrollLeft = ta.scrollLeft; });
    ta.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); play(ex); }
      else if ((e.ctrlKey || e.metaKey) && e.key === '.') { e.preventDefault(); stop(); }
      else if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); document.execCommand('insertText', false, '  '); }
    });
    el.querySelector('.play').addEventListener('click', () => play(ex));
    el.querySelector('.stop').addEventListener('click', stop);
    sync();
  });
  document.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key === '.') { e.preventDefault(); stop(); } });

  // Quizzes: a right answer locks the card. A wrong answer stays marked.
  document.querySelectorAll('.quiz').forEach((q) => {
    const fb = q.querySelector('.fb');
    q.querySelectorAll('.opt').forEach((o) => o.addEventListener('click', () => {
      if (q.dataset.done) return;
      if (o.dataset.right === '1') {
        o.classList.add('right'); q.dataset.done = '1';
        fb.innerHTML = '<b style="color:var(--ok)">Correct.</b> ' + q.dataset.fb;
        q.querySelectorAll('.opt').forEach((x) => (x.disabled = true));
      } else {
        o.classList.add('wrong');
        fb.innerHTML = '<b style="color:var(--bad)">No.</b> That strip is <code>' + o.dataset.code.replace(/</g, '&lt;') + '</code>.';
      }
    }));
  });

  // Pattern scopes: live diagrams from the real parser. Markup comes from <x-scope> in gen.mjs.
  // data-fn is the control that wraps the input: s, note, or n.
  const scopes = [];
  document.querySelectorAll('.pscope').forEach((el) => {
    const inp = el.querySelector('input'), out = el.querySelector('.strip-wrap'), err = el.querySelector('.ex-foot'), cyc = el.querySelector('select');
    const fn = el.dataset.fn || 's';
    const scale = el.dataset.scale; // optional, e.g. C3:minor (only for fn = n)
    const code = () => fn + '("' + inp.value.replace(/"/g, '') + '")' + (scale ? '.scale("' + scale + '")' : '') + (fn === 's' ? '' : '.s("triangle")');
    const draw = () => {
      if (!window.strudel || !window.strudel.evaluate) return;
      try {
        const n = +cyc.value;
        let pat = window.strudel[fn](window.strudel.mini(inp.value));
        if (scale) pat = pat.scale(scale);
        out.innerHTML = renderStrip(hapsToEvents(pat.queryArc(0, n)), n);
        err.textContent = '';
      } catch (e) { err.textContent = 'Parse error: ' + (e.message || e); }
    };
    const ex = { el, ta: { get value() { return code(); } }, label: 'pattern scope', foot: err };
    inp.addEventListener('input', draw);
    cyc.addEventListener('change', draw);
    el.querySelector('.play').addEventListener('click', () => play(ex));
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); play(ex); } });
    scopes.push(draw);
  });

  // Text quizzes (x-mcq): same lock-in rule as the diagram quizzes.
  document.querySelectorAll('.mcq').forEach((q) => {
    const fb = q.querySelector('.fb');
    q.querySelectorAll('.opt').forEach((o) => o.addEventListener('click', () => {
      if (q.dataset.done) return;
      if (o.dataset.right === '1') {
        o.classList.add('right'); q.dataset.done = '1';
        fb.innerHTML = '<b style="color:var(--ok)">Correct.</b> ' + q.dataset.fb;
        q.querySelectorAll('.opt').forEach((x) => (x.disabled = true));
      } else {
        o.classList.add('wrong');
        fb.innerHTML = '<b style="color:var(--bad)">No.</b> ' + (o.dataset.why || 'Try again.');
      }
    }));
  });

  // Per-viewer progress (browser storage only; a convenience, never required).
  const doneBtn = document.getElementById('mark-done');
  const KEY = 'strudel-course-done';
  const readDone = () => {
    try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []; } catch (e) { return []; }
  };
  const writeDone = (a) => { try { localStorage.setItem(KEY, JSON.stringify(a)); } catch (e) {} };
  function paintDone() {
    const done = readDone();
    document.querySelectorAll('[data-lesson]').forEach((a) => a.classList.toggle('done', done.includes(a.dataset.lesson)));
    if (doneBtn) doneBtn.textContent = done.includes(doneBtn.dataset.lesson) ? 'Done ✓ (click to undo)' : 'Mark this lesson as done';
  }
  if (doneBtn) doneBtn.addEventListener('click', () => {
    const d = readDone(), id = doneBtn.dataset.lesson;
    writeDone(d.includes(id) ? d.filter((x) => x !== id) : d.concat(id));
    paintDone();
  });
  paintDone();
  const side = document.querySelector('.side details');
  if (side && matchMedia('(min-width: 1180px)').matches) side.open = true;

  // Shared with page scripts (Training Grounds, Practice).
  window.course = { play, stop, boot, onReady: (fn) => boot().then(fn, () => {}) };
  boot().then(() => scopes.forEach((d) => d())).catch(() => {});
})();
