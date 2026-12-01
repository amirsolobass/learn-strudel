// Extract the AudioWorklet modules that @strudel/web embeds as data: URLs, so pages whose CSP blocks
// data: scripts (the claude.ai artifact viewer) can load them as same-origin files instead.
// usage: node tools/extract-worklets.mjs <path to @strudel/web@1.3.0 dist/index.js>
// Refuses to run unless the bundle matches the SRI hash the pages pin, so the files are byte-identical.
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
const HERE = path.dirname(new URL(import.meta.url).pathname);
const SRI = 'sha384-Be7toEZy01lox8utUZEOBM2nCd1jVX8R9A3YwfZ7j5kBTv/MKy+LlCbTWqE97W8x';
const buf = fs.readFileSync(process.argv[2]);
const got = 'sha384-' + crypto.createHash('sha384').update(buf).digest('base64');
if (got !== SRI) { console.error('bundle hash mismatch:', got); process.exit(1); }
const out = path.join(HERE, '../shared/worklets');
fs.mkdirSync(out, { recursive: true });
const map = {};
let i = 0;
for (const m of buf.toString('utf8').matchAll(/data:text\/javascript;base64,([A-Za-z0-9+/=]+)/g)) {
  const b64 = m[1];
  const file = `w${i++}.js`;
  fs.writeFileSync(path.join(out, file), Buffer.from(b64, 'base64'));
  map[`${b64.length}:${b64.slice(-24)}`] = file;
}
fs.writeFileSync(path.join(out, 'map.json'), JSON.stringify(map, null, 1));
console.log('extracted', Object.keys(map).length, 'worklets');
