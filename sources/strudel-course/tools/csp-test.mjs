// Reproduce the artifact viewer's script policy locally and check that worklet sounds load.
// Serves dist/ with a CSP that blocks data: scripts, opens a lesson in headless Chrome over the
// DevTools protocol, plays examples, and reports how every audioWorklet.addModule call ended.
// usage: node tools/csp-test.mjs <policy-name> <lesson-file> <example-label> [<example-label> …]
//   policy names: self (allows same-origin files), blob (allows blob: only), none (neither), off (no CSP)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawn } from 'node:child_process';

const HERE = path.dirname(new URL(import.meta.url).pathname);
const DIST = path.resolve(process.env.SITE_DIR || path.join(HERE, '../dist')); // SITE_DIR=../../docs tests the public site
const [policy, lesson, ...labels] = process.argv.slice(2);
const CDN = "https://unpkg.com https://cdn.jsdelivr.net https://cdnjs.cloudflare.com 'unsafe-inline' 'unsafe-eval'";
const CSP = {
  self: `script-src 'self' ${CDN}`,
  blob: `script-src blob: ${CDN}`,
  none: `script-src ${CDN}`,
  off: '', // no CSP at all, like GitHub Pages
}[policy];
if (CSP === undefined) throw new Error('policy must be self, blob, none, or off');

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.wav': 'audio/wav' };
const server = http.createServer((req, res) => {
  const p = path.join(DIST, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!p.startsWith(DIST) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream', ...(CSP ? { 'Content-Security-Policy': CSP } : {}) });
  fs.createReadStream(p).pipe(res);
}).listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
const port = server.address().port;

const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'csp-chrome-'));
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', [
  '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--autoplay-policy=no-user-gesture-required',
  '--no-first-run', '--no-default-browser-check', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const wsUrl = await new Promise((res, rej) => {
  let buf = '';
  chrome.stderr.on('data', (d) => { buf += d; const m = buf.match(/DevTools listening on (ws:\/\/\S+)/); if (m) res(m[1]); });
  setTimeout(() => rej(new Error('chrome did not start')), 15000);
});

// minimal CDP client
const ws = new WebSocket(wsUrl);
await new Promise((r) => ws.addEventListener('open', r));
let id = 0; const pending = new Map(), events = [];
ws.addEventListener('message', (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } else events.push(m);
});
const send = (method, params = {}, sessionId) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params, sessionId })); });
const { result: { targetId } } = await send('Target.createTarget', { url: 'about:blank' });
const { result: { sessionId } } = await send('Target.attachToTarget', { targetId, flatten: true });
const S = (m, p) => send(m, p, sessionId);
await S('Runtime.enable'); await S('Log.enable'); await S('Page.enable');
// Record every addModule outcome, wrapping BELOW the page's shim so each attempt is visible.
await S('Page.addScriptToEvaluateOnNewDocument', { source: `
  window.__wl = [];
  (function () { var W = window.AudioWorklet; if (!W) return; var o = W.prototype.addModule;
    W.prototype.addModule = function (u) { var kind = String(u).slice(0, 5); var p = o.apply(this, arguments);
      p.then(function () { __wl.push(kind + ' ok'); }, function (e) { __wl.push(kind + ' FAIL'); }); return p; }; })();` });
await S('Page.navigate', { url: `http://127.0.0.1:${port}/${lesson}` });
const evaluate = async (expr) => (await S('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })).result.result.value;
await new Promise((r) => setTimeout(r, 6000));

// A trusted click: the engine loads its worklets only on the first real user gesture (initAudioOnFirstClick).
for (const type of ['mousePressed', 'mouseReleased']) await S('Input.dispatchMouseEvent', { type, x: 5, y: 5, button: 'left', clickCount: 1 });
await new Promise((r) => setTimeout(r, 2500));
const out = { policy, engine: await evaluate(`document.getElementById('engine-msg').textContent`), examples: [] };
for (const label of labels) {
  const r = await evaluate(`(async () => {
    const ex = [...document.querySelectorAll('.ex[data-label]')].find((e) => e.dataset.label === ${JSON.stringify(label)});
    if (!ex) return 'no such example';
    ex.querySelector('.play').click();
    await new Promise((r) => setTimeout(r, 2500));
    const foot = ex.querySelector('.ex-foot').textContent;
    document.getElementById('stop-all').click();
    return (ex.classList.contains('playing') || !foot ? 'played' : 'not playing') + (foot ? ' | error: ' + foot : '');
  })()`);
  out.examples.push([label, r]);
}
out.addModule = await evaluate('window.__wl');
out.probe = await evaluate(`(() => { const W = window.AudioWorklet; const ctx = window.strudel && window.strudel.getAudioContext && window.strudel.getAudioContext();
  return { hasAudioWorklet: !!W, ownOnProto: W ? Object.prototype.hasOwnProperty.call(W.prototype, 'addModule') : null,
    ctxWorkletUsesPatched: ctx ? ctx.audioWorklet.addModule === W.prototype.addModule : null, ctxState: ctx && ctx.state }; })()`);
out.workletErrors = events.filter((e) => /worklet|Content Security Policy|refused/i.test(JSON.stringify(e.params || {})))
  .map((e) => (e.params.entry?.text || e.params.args?.map((a) => a.value).join(' ') || '').slice(0, 160)).filter(Boolean).slice(0, 6);
console.log(JSON.stringify(out, null, 1));
ws.close(); chrome.kill(); server.close();
try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch (e) {}
process.exit(0);
