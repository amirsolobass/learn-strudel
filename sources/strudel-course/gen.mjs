// Strudel course builder.
//   node gen.mjs                 build every lesson + hub (library + dist/ for the hosted artifact)
//   node gen.mjs --only 04       build one lesson (still writes hub)
//   node gen.mjs --check [04]    evaluate every <x-play> in Node; report errors, warnings, unknown sounds
//   node gen.mjs --notes         write topics/*.md for the library graph from lesson meta
import fs from 'node:fs';
import path from 'node:path';
import * as core from '@strudel/core';
import { miniAllStrings } from '@strudel/mini';
import { hapsToEvents, renderStrip } from './shared/strip.mjs';

const HERE = path.dirname(new URL(import.meta.url).pathname);
const LIB = path.resolve(HERE, '../..');
const DIST = path.join(HERE, 'dist');
const COURSE_URL = process.env.STRUDEL_COURSE_URL || ''; // optional: where a hosted copy lives (used in topic notes)
const PRIMER_URL = process.env.STRUDEL_PRIMER_URL || 'strudel-fundamentals.html'; // primer link for the 'art' target
const args = process.argv.slice(2);
const only = (() => { const i = args.findIndex((a) => a === '--only' || a === '--check'); const v = args[i + 1]; return i >= 0 && v && /^\d+$/.test(v) ? +v : null; })();

// ---- quiet Strudel's load banner, then load core, mini, tonal into global scope
const _log = console.log;
console.log = () => {};
await core.evalScope(core, import('@strudel/mini'), import('@strudel/tonal'));
miniAllStrings();
console.log = _log;
for (const k of ['setcpm', 'setcps', 'setCpm', 'setCps', 'samples', 'hush', 'all', 'each']) globalThis[k] = () => {};

const course = JSON.parse(fs.readFileSync(path.join(HERE, 'course.json'), 'utf8'));
const lessons = course.modules.flatMap((m) => m.lessons.map((l) => ({ ...l, module: m })));
for (const l of lessons) if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(l.slug) || !Number.isInteger(l.n)) throw new Error(`course.json: bad slug or number for lesson ${l.n}: ${l.slug}`);
const pad = (n) => String(n).padStart(2, '0');
const fileOf = (l) => `strudel-${pad(l.n)}-${l.slug}.html`;
const slugOf = (l) => `strudel-${pad(l.n)}-${l.slug}`;
// Practice and Training Grounds: pages outside the lesson sequence (extras/*.html, <!--page {json}-->).
const EXTRAS = [
  { key: 'practice', file: 'strudel-practice.html', icon: '✎' },
  { key: 'training', file: 'strudel-training-grounds.html', icon: '⚑' },
].map((x) => {
  const src = fs.readFileSync(path.join(HERE, 'extras', x.key + '.html'), 'utf8');
  const m = src.match(/^<!--page\s*([\s\S]*?)-->\s*([\s\S]*)$/);
  const meta = JSON.parse(m[1]);
  return { ...x, meta, title: meta.title, body: m[2] };
});

// ---- helpers
const dec = (t) => t.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const attr = (a, k) => (a.match(new RegExp('\\b' + k + '="([^"]*)"')) || [])[1];
// mirror the editor transpiler: double-quoted and backtick strings become mini-notation
const transpile = (code) => code.replace(/\/\/[^\n]*/g, '').replace(/"([^"\n]*)"/g, 'mini("$1")').replace(/`([^`]*)`/g, 'mini(`$1`)');
const pat = (code) => new Function('return (' + transpile(code) + ')')();
const strip = (code, cycles) => renderStrip(hapsToEvents(pat(code).queryArc(0, cycles)), cycles, { label: code });
const hash = (code) => encodeURIComponent(Buffer.from(code, 'utf8').toString('base64'));
const ICON_PLAY = '<svg viewBox="0 0 12 12"><path d="M2 1l9 5-9 5z"/></svg>';
const ICON_STOP = '<svg viewBox="0 0 12 12"><rect x="2" y="2" width="8" height="8"/></svg>';

// Evaluate a whole editor program: $: blocks, named blocks, or a last expression.
function program(code) {
  const lines = transpile(code).split('\n');
  const blocks = [], pre = [];
  let cur = null;
  let depth = 0;
  for (const line of lines) {
    // a label only counts at bracket depth 0 (a key inside a multi-line object is not a block)
    const m = depth === 0 ? line.match(/^\s*(_?S?\$|[A-Za-z_][\w$]*_?):\s?(.*)$/) : null;
    for (const ch of line.replace(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`[^`]*`/g, '')) { if ('([{'.includes(ch)) depth++; else if (')]}'.includes(ch)) depth--; }
    if (m && !/^\s*(https?|default|case)\b/.test(line)) { cur = { muted: m[1].startsWith('_') || m[1].endsWith('_'), solo: m[1].length > 1 && m[1].startsWith('S'), src: [m[2]] }; blocks.push(cur); }
    else if (cur) cur.src.push(line);
    else pre.push(line);
  }
  if (blocks.length) {
    const body = pre.join('\n') + '\nreturn [' + blocks.map((b) => '(' + b.src.join('\n') + ')').join(',') + '];';
    const anySolo = blocks.some((b) => b.solo); // the editor solos blocks named S$: or S<name>:
    return new Function(body)().filter((_, i) => !blocks[i].muted && (!anySolo || blocks[i].solo));
  }
  const src = pre.join('\n').trim();
  try { return [new Function('return (' + src + ')')()]; } catch (e) {
    // evalScope replaces globalThis.SyntaxError with the mini parser class, so compare names
    if (e.name !== "SyntaxError") throw e;
    const ls = src.split('\n'); let k = ls.length - 1; while (k > 0 && !ls[k].trim()) k--;
    // re-join a trailing chain (.foo lines) to its head
    while (k > 0 && /^\s*\./.test(ls[k])) k--;
    return [new Function(ls.slice(0, k).join('\n') + '\nreturn (' + ls.slice(k).join('\n') + ')')()];
  }
}
const KIT = JSON.parse(fs.readFileSync(path.join(LIB, 'assets/uzu-drumkit/strudel.json'), 'utf8'));
const KNOWN = new Set([...Object.keys(KIT).filter((k) => k !== '_base'), 'triangle', 'square', 'sawtooth', 'sine', 'saw', 'tri', 'sqr', 'sin', 'supersaw', 'pulse', 'sbd', 'white', 'pink', 'brown', 'crackle', 'bytebeat', 'user', 'one', 'zzfx']);

// ---- placeholder expansion
function expand(html, ctx) {
  html = html.replace(/<x-strip([^>]*)>([\s\S]*?)<\/x-strip>/g, (_, a, body) => strip(dec(body.trim()), +(attr(a, 'cycles') || 1)));
  html = html.replace(/<x-play([^>]*)>([\s\S]*?)<\/x-play>/g, (_, a, body) => {
    const code = dec(body).replace(/^\n+|\s+$/g, '');
    const label = attr(a, 'label') || attr(a, 'name') || 'example';
    const id = `ex-${pad(ctx.n)}-${attr(a, 'name') || ++ctx.k}`;
    const st = attr(a, 'strip');
    ctx.plays.push({ id, label, code });
    return `<div class="ex${attr(a, 'banks') ? ' needs-banks' : ''}" data-label="${esc(label)}">
  <div class="ex-head"><span class="path">${esc(label)}</span>
    <button class="btn play" type="button">${ICON_PLAY}Play</button>
    <button class="btn stop" type="button" aria-label="Stop">${ICON_STOP}</button>
    <a class="btn open" href="https://strudel.cc/#${hash(code)}" target="_blank" rel="noopener">Open in Strudel ↗</a></div>
  <div class="ed"><pre aria-hidden="true">${esc(code)}\n</pre><textarea id="${id}" rows="${code.split('\n').length}" spellcheck="false" autocapitalize="off" autocomplete="off" aria-label="Strudel code: ${esc(label)}">${esc(code)}</textarea></div>
  ${st ? `<div class="strip-wrap scroll">${strip(code, +st)}</div>` : ''}
  <div class="ex-foot"></div>
</div>`;
  });
  html = html.replace(/<x-scope([^>]*)>([\s\S]*?)<\/x-scope>/g, (_, a, body) => {
    const fn = attr(a, 'fn') || 's', scale = attr(a, 'scale'), cycles = +(attr(a, 'cycles') || 2), val = dec(body.trim());
    const id = `scope-${pad(ctx.n)}-${++ctx.k}`;
    let first = `${fn}("${val}")`; if (scale) first += `.scale("${scale}")`;
    return `<div class="ex pscope" data-fn="${fn}"${scale ? ` data-scale="${esc(scale)}"` : ''}>
  <div class="ex-head"><span class="path">Pattern scope: ${fn}("…")${scale ? `.scale("${esc(scale)}")` : ''}</span>
    <label class="mono" style="font-size:.76rem;color:var(--muted)" for="${id}-c">cycles</label>
    <select id="${id}-c" class="btn">${[1, 2, 4].map((c) => `<option${c === cycles ? ' selected' : ''}>${c}</option>`).join('')}</select>
    <button class="btn play" type="button">${ICON_PLAY}Play</button></div>
  <div style="padding:12px 16px"><input id="${id}" value="${esc(val)}" spellcheck="false" autocomplete="off" aria-label="Mini-notation for the pattern scope"></div>
  <div class="strip-wrap scroll">${strip(first, cycles)}</div>
  <div class="ex-foot"></div>
</div>`;
  });
  html = html.replace(/<x-scale>([\s\S]*?)<\/x-scale>/g, (_, body) => {
    const code = dec(body.trim());
    const haps = pat(code).queryArc(0, 1).filter((h) => h.hasOnset()).sort((x, y) => x.whole.begin - y.whole.begin);
    const raw = pat(code.replace(/\.scale\([^)]*\)/, '')).queryArc(0, 1).filter((h) => h.hasOnset()).sort((x, y) => x.whole.begin - y.whole.begin);
    return `<div class="keys" style="grid-template-columns:repeat(${haps.length}, minmax(52px, 1fr))" role="img" aria-label="${esc(code)}">${haps
      .map((h, i) => `<div><span class="deg">${raw[i].value.n ?? raw[i].value}</span><span class="arr">↓</span><span class="nt">${h.value.note}</span></div>`).join('')}</div>`;
  });
  html = html.replace(/<x-vlane([^>]*)>([\s\S]*?)<\/x-vlane>/g, (_, a, body) => {
    const code = dec(body.trim());
    const cycles = +attr(a, 'cycles'), key = attr(a, 'key'), lo = +attr(a, 'min'), hi = +attr(a, 'max'), unit = attr(a, 'unit') || '';
    const haps = pat(code).queryArc(0, cycles).filter((h) => h.hasOnset()).sort((x, y) => x.whole.begin - y.whole.begin);
    const bars = haps.map((h) => {
      const v = h.value[key];
      const cb = h.whole.begin.valueOf() % 1 === 0 && h.whole.begin.valueOf() > 0 ? ' class="cb"' : '';
      return `<span${cb} style="height:${Math.max(0, Math.min(100, ((v - lo) / (hi - lo)) * 100)).toFixed(1)}%" title="${+(+v).toFixed(2)} ${unit}"></span>`;
    }).join('');
    let axis = ''; for (let c = 0; c <= cycles; c++) axis += `<span>${c === 0 ? 'cycle 0' : c}</span>`;
    return `<div class="vlane" role="img" aria-label="${esc(code)}">${bars}</div><div class="vlane-axis">${axis}</div><div class="mono muted" style="font-size:.7rem;padding:2px 0 8px">bar height: ${esc(key)} from ${lo} to ${hi} ${esc(unit)}</div>`;
  });
  html = html.replace(/<x-quiz([^>]*)>([\s\S]*?)<\/x-quiz>/g, (_, a, body) => {
    const ans = +attr(a, 'answer');
    const q = dec(body.match(/<q>([\s\S]*?)<\/q>/)[1]);
    const opts = [...body.matchAll(/<o>([\s\S]*?)<\/o>/g)].map((m) => dec(m[1]));
    const cycles = +(attr(a, 'cycles') || (/</.test(q) ? 2 : 1));
    return `<div class="quiz" data-fb="${esc(attr(a, 'fb') || '')}">
  <div class="eyebrow">Which diagram matches this code?</div>
  <div class="qcode">${esc(q)}</div>
  ${opts.map((o, i) => `<button type="button" class="opt" data-right="${i === ans ? 1 : 0}" data-code="${esc(o)}"><span class="letter">${'ABCD'[i]}</span><span class="scroll">${strip(o, cycles)}</span></button>`).join('\n  ')}
  <div class="fb" aria-live="polite"></div>
</div>`;
  });
  html = html.replace(/<x-mcq([^>]*)>([\s\S]*?)<\/x-mcq>/g, (_, a, body) => {
    const ans = +attr(a, 'answer');
    const q = body.match(/<q>([\s\S]*?)<\/q>/)[1];
    const opts = [...body.matchAll(/<o(?:\s+why="([^"]*)")?>([\s\S]*?)<\/o>/g)];
    return `<div class="mcq" data-fb="${esc(attr(a, 'fb') || '')}">
  <div class="eyebrow">Check yourself</div>
  <div class="qtext">${q}</div>
  ${opts.map((m, i) => `<button type="button" class="opt" data-right="${i === ans ? 1 : 0}"${m[1] ? ` data-why="${m[1]}"` : ''}><span class="letter">${'ABCD'[i]}</span><span>${m[2]}</span></button>`).join('\n  ')}
  <div class="fb" aria-live="polite"></div>
</div>`;
  });
  const left = html.match(/<x-[a-z]+/g);
  if (left) throw new Error(`lesson ${ctx.n}: unreplaced placeholders: ${left.join(',')}`);
  return html;
}

// ---- page shell
const CSS = fs.readFileSync(path.join(HERE, 'shared/style.css'), 'utf8');
const PLAYER = fs.readFileSync(path.join(HERE, 'shared/player.js'), 'utf8');
const STRIPJS = fs.readFileSync(path.join(HERE, 'shared/strip.mjs'), 'utf8').replace(/^export .*$/m, '');
// Subresource Integrity for the pinned @strudel/web bundle: sha384 of dist/index.js, verified identical
// between unpkg and the npm tarball. A changed or compromised CDN file is then refused by the browser.
// The engine loads its AudioWorklets (supersaw, pulse, distort, crush, coarse, …) from data: URLs.
// The artifact viewer's CSP blocks data: scripts, so those sounds were silent there. This shim runs
// before the engine and retries each blocked worklet as (1) a same-origin file extracted from the
// SRI-verified bundle (tools/extract-worklets.mjs), (2) a blob: URL, (3) the original data: URL.
const WORKLET_MAP = JSON.parse(fs.readFileSync(path.join(HERE, 'shared/worklets/map.json'), 'utf8'));
const workletShim = (base) => `(function () {
  var W = window.AudioWorklet; if (!W || !W.prototype || !W.prototype.addModule) return;
  var orig = W.prototype.addModule, MAP = ${JSON.stringify(WORKLET_MAP)}, BASE = ${JSON.stringify(base)}, P = 'data:text/javascript;base64,';
  W.prototype.addModule = function (url, opts) {
    var self = this, s = String(url);
    if (s.indexOf(P) !== 0) return orig.call(this, url, opts);
    var b64 = s.slice(P.length), tries = [], f = Object.prototype.hasOwnProperty.call(MAP, b64.length + ':' + b64.slice(-24)) ? MAP[b64.length + ':' + b64.slice(-24)] : null;
    if (f) tries.push(function () { return orig.call(self, new URL(BASE + f, location.href).href, opts); });
    tries.push(function () { var bin = atob(b64), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return orig.call(self, URL.createObjectURL(new Blob([u], { type: 'text/javascript' })), opts); });
    tries.push(function () { return orig.call(self, url, opts); });
    var k = 0;
    return (function next(err) { if (k >= tries.length) return Promise.reject(err); var t = tries[k++]; var r; try { r = t(); } catch (e) { return next(e); } return Promise.resolve(r).catch(next); })();
  };
})();`;
const STRUDEL_SRI = 'sha384-Be7toEZy01lox8utUZEOBM2nCd1jVX8R9A3YwfZ7j5kBTv/MKy+LlCbTWqE97W8x';
// The @strudel/web bundle listens for window "message" events with no origin check: "strudel-stop" stops
// playback and {dough: …} is forwarded to the audio worklet. Registered first, this listener drops only
// those two shapes when they come from another origin, so host (artifact viewer) messages still pass.
const MSG_GUARD = "window.addEventListener('message', function (e) { var d = e.data; if (e.origin !== location.origin && (d === 'strudel-stop' || (d && typeof d === 'object' && 'dough' in d))) e.stopImmediatePropagation(); }, true);";
const FONTS = '<link rel="preconnect" href="https://fonts.googleapis.com">\n<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@100..125,400..800&family=Source+Serif+4:ital,opsz,wght@0,8..60,400;0,8..60,600;1,8..60,400&family=JetBrains+Mono:wght@400;600&display=swap">';
const DOCHEAD = '<!doctype html>\n<html lang="en">\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n';
const mg = (m) => `mg${((m.id - 1) % 4) + 1}`; // module bank color: 808 red, orange, yellow, white, repeating

// The course as a step sequencer: one key per lesson, grouped by module.
function seq(here, mini) {
  let h = `<nav class="seq${mini ? ' mini' : ''}" aria-label="All ${lessons.length} lessons">`;
  for (const m of course.modules) {
    h += `<div class="bank"><div class="bank-keys">`;
    for (const l of m.lessons) {
      const cur = here && here.n === l.n;
      h += `<a class="step ${mg(m)}${cur ? ' here' : ''}" href="${fileOf(l)}" data-lesson="${slugOf(l)}" title="${pad(l.n)} ${esc(l.title)}" aria-label="Lesson ${l.n}: ${esc(l.title)}"${cur ? ' aria-current="page"' : ''}>${l.n}</a>`;
    }
    h += `</div><span class="bank-name">${esc(m.title)}</span></div>`;
  }
  return h + '</nav>';
}

function sidebar(target, here) {
  const hub = target === 'lib' ? 'strudel-course.html' : 'index.html';
  let h = `<aside class="side"><details><summary>Course contents</summary><a class="hub" href="${hub}">Strudel Course</a>${seq(here, true)}`;
  h += `<ol style="margin-top:14px">${EXTRAS.map((x) => `<li><a href="${x.file}"${here && here.extra === x.key ? ' class="here" aria-current="page"' : ''}><span class="num">${x.icon}</span><span>${esc(x.title)}</span></a></li>`).join('')}</ol>`;
  for (const m of course.modules) {
    h += `<div class="mod ${mg(m)}">Module ${m.id}: ${esc(m.title)}</div><ol>`;
    for (const l of m.lessons) h += `<li><a href="${fileOf(l)}" data-lesson="${slugOf(l)}"${here && here.n === l.n ? ' class="here" aria-current="page"' : ''}><span class="num">${pad(l.n)}</span><span>${esc(l.title)}</span></a></li>`;
    h += '</ol>';
  }
  return h + '</details></aside>';
}
const engineBar = `<div class="engine" id="engine" data-state="idle" role="status" aria-live="polite"><span class="dot"></span><span class="msg" id="engine-msg">Loading the Strudel engine…</span><button class="btn" type="button" id="stop-all"><svg viewBox="0 0 12 12"><rect x="2" y="2" width="8" height="8"/></svg>Stop</button></div>`;
function scripts(target, extra = '') {
  const kit = target === 'lib' ? '../assets/uzu-drumkit/' : 'kit/';
  const lib = target === 'lib' ? '<script src="../app/topics-data.js"></script>\n<script src="../app/resolve-topics.js"></script>\n' : '';
  const wl = target === 'lib' ? '../assets/strudel-worklets/' : 'worklets/';
  return `${lib}<script>window.COURSE_KIT = ${JSON.stringify(kit)};\n${MSG_GUARD}\n${workletShim(wl)}</script>\n<script src="https://unpkg.com/@strudel/web@1.3.0/dist/index.js" integrity="${STRUDEL_SRI}" crossorigin="anonymous"></script>\n<script>\n${STRIPJS}\n${PLAYER}\n</script>${extra ? `\n<script>\n${extra}\n</script>` : ''}`;
}
// Section labels "3 · Label" become a numbered step key (808 groups of four) plus the label.
function stepLabels(html) {
  return html.replace(/<span class="eyebrow">(\d+) · ([^<]*)<\/span>/g, (_, n, label) =>
    `<span class="eyebrow"><span class="key g${(Math.floor((+n - 1) / 4) % 4) + 1}">${n}</span>${label}</span>`);
}
function page(target, { title, body, here, standalone, extraScript }) {
  const head = standalone ? DOCHEAD : '';
  return `${head}<title>${esc(title)}</title>\n<meta name="claude:viewport-fit-sides" content="cover">\n${FONTS}\n<style>\n${CSS}\n</style>\n<div class="course">\n${sidebar(target, here)}\n<main class="page">\n${stepLabels(body)}\n</main>\n</div>\n${engineBar}\n${scripts(target, extraScript)}\n`;
}

function parseLesson(l) {
  const file = path.join(HERE, 'lessons', `${pad(l.n)}-${l.slug}.html`);
  if (!fs.existsSync(file)) return null;
  const src = fs.readFileSync(file, 'utf8');
  const m = src.match(/^<!--lesson\s*([\s\S]*?)-->\s*([\s\S]*)$/);
  if (!m) throw new Error(`${file}: must start with <!--lesson {json} -->`);
  let meta; try { meta = JSON.parse(m[1]); } catch (e) { throw new Error(`${file}: bad meta JSON: ${e.message}`); }
  return { meta, body: m[2], file };
}

function lessonBody(target, l, meta, inner) {
  const i = lessons.findIndex((x) => x.n === l.n);
  const prev = lessons[i - 1], next = lessons[i + 1];
  const builds = (meta.builds_on || []).map((n) => lessons.find((x) => x.n === n)).filter(Boolean);
  const primer = target === 'art' ? PRIMER_URL : 'strudel-fundamentals.html';
  return `<header class="lesson-head">
  <div class="where">${seq(l, true)}<span>Lesson ${l.n} of ${lessons.length}, module ${l.module.id}: ${esc(l.module.title)}</span></div>
  <h1>${esc(l.title)}</h1>
  <p class="hero-lede">${meta.lede}</p>
  <div class="chips"><span>Builds on</span>${builds.length ? builds.map((b) => `<a href="${fileOf(b)}">${pad(b.n)} ${esc(b.title)}</a>`).join('') : `<a href="${primer}"${target === 'art' ? ' target="_blank" rel="noopener"' : ''}>Strudel Fundamentals, the primer</a>`}</div>
  <div class="objectives"><h2>After this lesson you can</h2><ul>${(meta.objectives || []).map((o) => `<li>${o}</li>`).join('')}</ul></div>
</header>
${inner}
<footer class="lesson-foot">
  <button class="btn" type="button" id="mark-done" data-lesson="${slugOf(l)}">Mark this lesson as done</button>
  <div class="nav">${prev ? `<a class="btn" href="${fileOf(prev)}">Previous: ${esc(prev.title)}</a>` : ''}${next ? `<a class="btn play" href="${fileOf(next)}">Next: ${esc(next.title)}</a>` : ''}</div>
</footer>`;
}

function hubBody(target, parsed) {
  const primer = target === 'art' ? PRIMER_URL : 'strudel-fundamentals.html';
  const ext = target === 'art' ? ' target="_blank" rel="noopener"' : '';
  let h = `<header class="hub-hero">
<h1>Strudel Course</h1>
<p class="hero-lede">Learn Strudel, the pattern language from TidalCycles, by playing it. ${lessons.length} lessons in ${course.modules.length} modules. Each lesson takes one idea from the <a href="${primer}"${ext}>primer</a> and goes deep, with examples you can play and edit on the page.</p>
<div class="rack">
  <div class="rack-row"><span>Each key is one lesson. A lit LED means you finished it.</span><a class="btn play" id="continue" href="${fileOf(lessons[0])}">Start with lesson 1</a></div>
  <div class="scroll">${seq(null, false)}</div>
</div>
</header>
<section><div class="hub-tools">${EXTRAS.map((x) => `<div class="hub-tool"><h2>${esc(x.title)}</h2><p>${x.meta.lede}</p><a class="btn" href="${x.file}">Open ${esc(x.title)}</a></div>`).join('')}</div></section>
<section><h2>Modules</h2><p class="col muted">Do the lessons in order. Each lesson uses ideas from the lessons before it. Your progress stays in this browser only.</p><div class="hub-mods">`;
  for (const m of course.modules) {
    h += `<div class="hub-mod ${mg(m)}"><span class="modno">Module ${m.id}</span><h2>${esc(m.title)}</h2><ol>`;
    for (const l of m.lessons) {
      const p = parsed[l.n];
      h += `<li><a href="${fileOf(l)}" data-lesson="${slugOf(l)}"><span class="num">${pad(l.n)}</span><span>${esc(l.title)}${p ? `<small>${p.meta.lede.replace(/<[^>]+>/g, '')}</small>` : '<small>Not written yet.</small>'}</span></a></li>`;
    }
    h += '</ol></div>';
  }
  // "Continue" points at the first unfinished lesson (browser storage only).
  const order = JSON.stringify(lessons.map((l) => [slugOf(l), fileOf(l), l.n, l.title])).replace(/</g, '\\u003c');
  return h + `</div></section>
<script>
(function () {
  var order = ${order}, done = [];
  try { done = JSON.parse(localStorage.getItem('strudel-course-done') || '[]'); } catch (e) {}
  if (!Array.isArray(done)) done = [];
  var next = order.find(function (o) { return done.indexOf(o[0]) < 0; });
  var a = document.getElementById('continue');
  if (!done.length || !a) return;
  if (next) { a.href = next[1]; a.textContent = 'Continue with lesson ' + next[2] + ': ' + next[3]; }
  else { a.textContent = 'All lessons done. Open the Training Grounds'; a.href = 'strudel-training-grounds.html'; }
})();
</script>`;
}

// ---- check mode
if (args.includes('--check')) {
  let errors = 0, warnings = 0;
  for (const l of lessons) {
    if (only && l.n !== only) continue;
    const p = parseLesson(l);
    if (!p) { console.log(`${pad(l.n)} (missing)`); continue; }
    const ctx = { n: l.n, k: 0, plays: [] };
    try { expand(p.body, ctx); } catch (e) { console.log(`${pad(l.n)} EXPAND ERROR: ${e.message}`); errors++; continue; }
    for (const pl of ctx.plays) {
      const warn = [];
      const origLog = console.log, origWarn = console.warn;
      console.log = console.warn = (...a) => warn.push(a.join(' ').replace(/%c/g, '').slice(0, 160));
      let err = null, unknown = new Set();
      try {
        const pats = program(pl.code);
        for (const pt of pats) {
          if (!pt || typeof pt.queryArc !== 'function') { err = 'block is not a pattern: ' + String(pt).slice(0, 40); break; }
          for (const h of pt.queryArc(0, 4)) {
            const v = h.value;
            if (v && typeof v === 'object' && typeof v.s === 'string' && !v.bank && !KNOWN.has(v.s) && !KNOWN.has(v.s.split(':')[0])) unknown.add(v.s);
          }
        }
      } catch (e) { err = e.message; }
      console.log = origLog; console.warn = origWarn;
      const ws = warn.filter((w) => !/loaded|not in browser/.test(w));
      if (err || ws.length || unknown.size) {
        console.log(`${pad(l.n)} ${pl.id} [${pl.label}]`);
        if (err) { console.log('   ERROR', err); errors++; }
        for (const w of [...new Set(ws)]) { console.log('   WARN', w); warnings++; }
        if (unknown.size) { console.log('   UNKNOWN SOUND', [...unknown].join(', ')); warnings++; }
      }
    }
    console.log(`${pad(l.n)} checked ${ctx.plays.length} players`);
  }
  console.log(`check done: ${errors} errors, ${warnings} warnings (intentional-error examples are expected to show here)`);
  process.exit(errors ? 1 : 0);
}

// ---- notes mode
if (args.includes('--notes')) {
  const today = new Date().toISOString().slice(0, 10);
  for (const l of lessons) {
    const p = parseLesson(l); if (!p) continue;
    const i = lessons.indexOf(l);
    const links = [...new Set([...(l.links || []), ...(p.meta.builds_on || []).map((n) => slugOf(lessons.find((x) => x.n === n))), ...(lessons[i + 1] ? [slugOf(lessons[i + 1])] : [])])];
    fs.writeFileSync(path.join(LIB, 'topics', slugOf(l) + '.md'), `---
title: "Strudel ${pad(l.n)}: ${l.title}"
domain: music-programming
status: learned
learned: ${today}
tutorial: tutorials/${fileOf(l)}
artifact: ${COURSE_URL}
tags: [strudel, strudel-course, ${l.module.title.toLowerCase().replace(/[^a-z]+/g, '-')}]
---

${p.meta.recall}

## Connections

- Part of [[strudel-course]], module ${l.module.id} (${l.module.title}).
${links.map((s) => `- [[${s}]]`).join('\n')}
`);
  }
  fs.writeFileSync(path.join(LIB, 'topics', 'strudel-course.md'), `---
title: Strudel Course
domain: music-programming
status: learned
learned: ${today}
tutorial: tutorials/strudel-course.html
artifact: ${COURSE_URL}
tags: [strudel, strudel-course]
---

A ${lessons.length}-lesson course on Strudel in ${course.modules.length} modules: time, mini-notation, code, sound sources, pitch, synthesis, modulation, transformations, composition, and performance. It expands the primer. Each lesson has playable examples, parser-drawn diagrams, quizzes, and tasks.

## Connections

- Expands [[strudel-fundamentals]].
${lessons.map((l) => `- [[${slugOf(l)}]]`).join('\n')}
`);
  console.log('notes written');
  process.exit(0);
}

// ---- public site (e.g. GitHub Pages): node gen.mjs --site <dir>
if (args.includes('--site')) {
  const out = path.resolve(args[args.indexOf('--site') + 1] || 'site');
  fs.mkdirSync(out, { recursive: true });
  const parsed = {};
  for (const l of lessons) { const p = parseLesson(l); if (p) parsed[l.n] = p; }
  for (const l of lessons) {
    const p = parsed[l.n]; if (!p) continue;
    const inner = expand(p.body, { n: l.n, k: 0, plays: [] });
    fs.writeFileSync(path.join(out, fileOf(l)), page('site', { title: `Strudel ${pad(l.n)} ${l.title}`, body: lessonBody('site', l, p.meta, inner), here: l, standalone: true }));
  }
  for (const x of EXTRAS) {
    const inner = `<header class="lesson-head"><h1>${esc(x.title)}</h1><p class="hero-lede">${x.meta.lede}</p></header>\n` + expand(x.body, { n: 99, k: 0, plays: [] });
    const extraScript = x.key === 'training' ? fs.readFileSync(path.join(HERE, 'shared/training.js'), 'utf8') : '';
    fs.writeFileSync(path.join(out, x.file), page('site', { title: `Strudel ${x.title}`, body: inner, here: { extra: x.key }, standalone: true, extraScript }));
  }
  fs.writeFileSync(path.join(out, 'index.html'), page('site', { title: 'Strudel Course', body: hubBody('site', parsed), standalone: true }));
  fs.cpSync(path.join(LIB, 'assets/uzu-drumkit'), path.join(out, 'kit'), { recursive: true });
  fs.mkdirSync(path.join(out, 'worklets'), { recursive: true });
  for (const f of Object.values(WORKLET_MAP)) fs.copyFileSync(path.join(HERE, 'shared/worklets', f), path.join(out, 'worklets', f));
  fs.writeFileSync(path.join(out, '.nojekyll'), ''); // serve files as-is on GitHub Pages
  console.log(`site: ${Object.keys(parsed).length} lessons + hub + ${EXTRAS.length} tools -> ${out}`);
  process.exit(0);
}

// ---- build
fs.mkdirSync(DIST, { recursive: true });
const parsed = {};
for (const l of lessons) { const p = parseLesson(l); if (p) parsed[l.n] = p; }
let built = 0;
for (const l of lessons) {
  const p = parsed[l.n]; if (!p) continue;
  if (only && l.n !== only) continue;
  const ctx = { n: l.n, k: 0, plays: [] };
  const inner = expand(p.body, ctx);
  const title = `Strudel ${pad(l.n)} ${l.title}`;
  fs.writeFileSync(path.join(LIB, 'tutorials', fileOf(l)), page('lib', { title, body: lessonBody('lib', l, p.meta, inner), here: l, standalone: true }));
  fs.writeFileSync(path.join(DIST, fileOf(l)), page('art', { title, body: lessonBody('art', l, p.meta, inner), here: l, standalone: true }));
  built++;
}
for (const x of EXTRAS) {
  if (only) break;
  const ctx = { n: 99, k: 0, plays: [] };
  const inner = `<header class="lesson-head"><h1>${esc(x.title)}</h1><p class="hero-lede">${x.meta.lede}</p></header>\n` + expand(x.body, ctx);
  const extraScript = x.key === 'training' ? fs.readFileSync(path.join(HERE, 'shared/training.js'), 'utf8') : '';
  for (const [target, dir] of [['lib', path.join(LIB, 'tutorials')], ['art', DIST]]) {
    fs.writeFileSync(path.join(dir, x.file), page(target, { title: `Strudel ${x.title}`, body: inner, here: { extra: x.key }, standalone: true, extraScript }));
  }
}
// --only builds run in parallel (one per module author), so they must not touch shared outputs.
if (!only) {
  fs.writeFileSync(path.join(LIB, 'tutorials', 'strudel-course.html'), page('lib', { title: 'Strudel Course', body: hubBody('lib', parsed), standalone: true }));
  fs.writeFileSync(path.join(DIST, 'index.html'), page('art', { title: 'Strudel Course', body: hubBody('art', parsed), standalone: false }));
  fs.cpSync(path.join(LIB, 'assets/uzu-drumkit'), path.join(DIST, 'kit'), { recursive: true }); // bundled kit for the hosted artifact
  // worklet files for the CSP shim (hosted copy and library copy)
  for (const dir of [path.join(DIST, 'worklets'), path.join(LIB, 'assets/strudel-worklets')]) {
    fs.mkdirSync(dir, { recursive: true });
    for (const f of Object.values(WORKLET_MAP)) fs.copyFileSync(path.join(HERE, 'shared/worklets', f), path.join(dir, f));
  }
}
console.log(`built ${built} lesson(s)${only ? '' : ' + hub'} (${Object.keys(parsed).length}/${lessons.length} lessons exist)`);
