// Shared by gen.mjs (Node, static diagrams) and the page (live pattern scope).
// Keep it dependency-free: the page inlines this source verbatim.
const DRUMS = ['bd', 'sd', 'hh', 'oh', 'cp', 'rim', 'lt', 'mt', 'ht', 'cr'];
function esc(t) {
  return String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
}
function hapLabel(v) {
  if (v === null || typeof v !== 'object') return { label: String(v), cls: 'tone' };
  let label;
  if (v.note !== undefined) label = String(v.note);
  else if (v.s !== undefined && v.n !== undefined) label = v.s + ':' + v.n;
  else if (v.s !== undefined) label = String(v.s);
  else if (v.n !== undefined) label = String(v.n);
  else label = Object.values(v).join(' ');
  const cls = v.s !== undefined && DRUMS.includes(v.s) ? 's-' + v.s : 'tone';
  return { label, cls, pan: v.pan };
}
function hapsToEvents(haps) {
  return haps
    .filter((h) => h.whole && (!h.hasOnset || h.hasOnset()))
    .map((h) => ({ b: h.whole.begin.valueOf(), e: h.whole.end.valueOf(), ...hapLabel(h.value) }))
    .sort((x, y) => x.b - y.b || x.e - y.e);
}
function renderStrip(events, cycles, opts = {}) {
  const lanes = [];
  for (const ev of events) {
    let lane = lanes.find((l) => l[l.length - 1].e <= ev.b + 1e-9);
    if (!lane) lanes.push((lane = []));
    lane.push(ev);
  }
  const pct = (x) => ((x / cycles) * 100).toFixed(3) + '%';
  let html = `<div class="strip" style="--cycles:${cycles}"${opts.label ? ` aria-label="${esc(opts.label)}"` : ''}>`;
  html += '<div class="strip-grid">';
  for (let c = 0; c < cycles; c++) html += `<span class="cyc" style="left:${pct(c)};width:${pct(1)}"></span>`;
  html += '</div><div class="lanes">';
  for (const lane of lanes.length ? lanes : [[]]) {
    html += '<div class="lane">';
    for (const ev of lane) {
      const pan = ev.pan === 0 ? ' pan-l' : ev.pan === 1 ? ' pan-r' : '';
      html += `<span class="ev ${ev.cls}${pan}" style="left:${pct(ev.b)};width:${pct(ev.e - ev.b)}" title="${esc(ev.label)} · ${+ev.b.toFixed(3)}→${+ev.e.toFixed(3)}"><i>${esc(ev.label)}</i></span>`;
    }
    html += '</div>';
  }
  html += '</div><div class="ruler">';
  for (let c = 0; c < cycles; c++) html += `<span style="left:${pct(c)};width:${pct(1)}">cycle ${c}</span>`;
  html += '</div></div>';
  return html;
}
export { hapsToEvents, renderStrip };
