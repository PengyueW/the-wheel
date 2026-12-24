// Data check, to run after every data change. Exits 1 if anything is found.
//   node tools/check.js [region]          counts, and the first lines of each group (region: china if left out)
//   node tools/check.js [region] --all    every finding
// Facts live in tools/facts/<region>.json (and <region>-2.json ...): who held a place, an island or a throne on a date.
// Dates are on the number line used by the data: mid-210 BCE is -209.5. "-" means no state.
// "qing/taiping": both are there; "qing/taiping!": those two and nobody else.
const fs = require('fs'), path = require('path');
const { load, spread } = require('./load');
const data = load(), { REGION, BASEMAP, ISLANDS, POLITIES, EMPERORS, SOURCES, engine, dates, at } = data;
const facts = { places: [], islands: [], rulers: [] };
for (const f of fs.readdirSync(path.join(__dirname, 'facts')).filter(f => f.replace(/(-\d)?\.json$/, '') === REGION.id).sort())
  for (const [k, l] of Object.entries(JSON.parse(fs.readFileSync(path.join(__dirname, 'facts', f), 'utf8')))) facts[k].push(...l);
const { nx, lat: lat0, cell } = REGION.grid;
const OVERLAP = 20000;   // km²: hand-drawn neighbours always overlap a little, report only more than this
const EDGE = 0.05;       // years: smaller gaps and overlaps in time are rounding

const year = t => t < 0 ? `${-Math.floor(t)} BCE` : `${+t.toFixed(2)}`;
const byId = Object.fromEntries(POLITIES.map(p => [p.id, p])), known = new Set(SOURCES.map(s => s.id));
const found = {}, add = (group, text) => (found[group] = found[group] || []).push(text);
const cellKm2 = c => (111.2 * cell) ** 2 * Math.cos((lat0 + (Math.floor(c / nx) + 0.5) * cell) * Math.PI / 180);
// islands still in the raster coastline: any of them can be cut by a border drawn too short
const rasterIslands = BASEMAP.land.filter(r => r.length < 400).map(r => {
  const cells = [], xs = r.map(p => p[0]), ys = r.map(p => p[1]);
  for (let y = Math.min(...ys); y < Math.max(...ys); y += cell) for (let x = Math.min(...xs); x < Math.max(...xs); x += cell) {
    const c = engine.cellAt(x, y);
    if (x < REGION.view.lon[1] && y > REGION.view.lat[0] && engine.isLand(c) && r.reduce((s, [x1, y1], i) => { const [x0, y0] = r[(i || r.length) - 1]; return (y1 > y) !== (y0 > y) && x < (x0 - x1) * (y - y1) / (y0 - y1) + x1 ? !s : s; }, false)) cells.push(c);
  }
  return { at: `${((Math.min(...xs) + Math.max(...xs)) / 2).toFixed(1)}E ${((Math.min(...ys) + Math.max(...ys)) / 2).toFixed(1)}N`, cells };
}).filter(i => i.cells.length > 5);

// ---- at every moment the map changes: overlaps not marked contested, part-coloured islands
function moment(t, i) {
  const { items } = at(t, i % 10 > 0), overlaps = [], cut = [], alike = [], sum = {};      // outlines too at every tenth moment, so that a fault there shows up
  for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
    const [a, b] = [items[i], items[j]];
    if (a.p.c === b.p.c) alike.push([a.p.id, b.p.id].sort().join(' + '));
  }
  const by = {}, first = new Map();                       // cells claimed by two or more states
  items.forEach((it, i) => it.fr.ov || it.cells.forEach(c => first.has(c) ? (by[c] = by[c] || [first.get(c)]).push(i) : first.set(c, i)));
  for (const c in by) if (engine.isLand(+c)) by[c].forEach((i, n) => by[c].slice(n + 1).forEach(j => { sum[i + ' ' + j] = (sum[i + ' ' + j] || 0) + cellKm2(+c); }));
  for (const k in sum) if (sum[k] > OVERLAP) overlaps.push([k.split(' ').map(i => items[i].p.id).sort().join(' + '), Math.round(sum[k])]);
  for (const isl of rasterIslands) {
    const share = isl.cells.filter(c => items.some(it => it.fin[c])).length / isl.cells.length;
    if (share > 0.02 && share < 0.98) cut.push([isl.at, Math.round(share * 100)]);
  }
  return { overlaps, cut, alike };
}
// ---- who holds a place (allowing one grid cell, about 15 km) or an island
function holders([t, place, x, y]) {
  const { items } = at(t, true), who = new Set();
  if (typeof y !== 'number') {
    items.forEach(it => it.isles.forEach(s => s.id === place && who.add(it.p.id)));
    return { here: [...who], near: [[...who]] };
  }
  const c = engine.cellAt(x, y), on = k => items.filter(it => it.fin[k] || (it.fr.ov && it.mask[k])).map(it => it.p.id);
  return { here: on(c), near: [-1, 0, 1].flatMap(dy => [-1, 0, 1].map(dx => on(c + dy * nx + dx))) };
}

(async () => {
  const moments = dates.slice(1).map((d, i) => (dates[i] + d) / 2), asked = [...facts.places, ...facts.islands];
  const out = await spread([...moments.map((t, i) => ['m', t, i]), ...asked.map(f => ['f', f])], ([k, v, i]) => k === 'm' ? moment(v, i) : holders(v));

  const china = REGION.id === 'china';
  // shapes, dates, texts
  for (const p of POLITIES) {
    const bare = p.frames.filter(f => !f.g || !f.srcs);
    if (bare.length) add('Shapes without their own grade or source', `${p.id}: ${bare.length} of ${p.frames.length}`);
    const fs = [...p.frames].sort((a, b) => a.f - b.f);
    [{ t: p.f }, ...fs].forEach((f, i) => {
      const next = fs[i] ? fs[i].f : p.t, gap = next - f.t;
      if (Math.abs(gap) > EDGE) add('Gaps or overlaps in a state\'s dates', `${p.id}: ${gap > 0 ? 'no shape' : 'two shapes'} ${year(Math.min(f.t, next))} to ${year(Math.max(f.t, next))}`);
    });
    // the other maps give a full card only to states that lasted 50 years, and population only where a source has it
    const card = china || p.t - p.f >= 50 ? ['cap', 'fdr', 'lr', 'note'] : [];
    for (const k of ['n', 'abbr', 'c', ...card]) if (!p[k]) add('Missing texts', `${p.id}: ${k}`);
    if (china && !(p.pop || []).length) add('Missing texts', `${p.id}: pop`);
    for (const id of [p, ...p.frames].flatMap(o => o.srcs || [])) if (!known.has(id)) add('Unknown sources', `${p.id}: ${id}`);
  }
  if (new Set(POLITIES.map(p => p.id)).size < POLITIES.length) add('Gaps or overlaps in a state\'s dates', 'two states share an id');

  if (window.WORLD) for (const l of WORLD.lost) add('Shapes with an outline this map does not load', l);

  // islands
  // (the table is shared by all maps: elsewhere than china, an island counts only if it lies in the view, a holder only if it is on the map)
  const { lon, lat } = REGION.view;
  const inView = ({ box, pt }) => { const [w, s, e, n] = box || [...pt[0], ...pt[0]]; return w < lon[1] && e > lon[0] && s < lat[1] && n > lat[0]; };
  for (const [id, isl] of Object.entries(ISLANDS)) if (inView(isl)) isl.held.forEach((h, i) => {
    const p = byId[h.y], say = s => add('Islands', `${id}, ${h.y} ${year(h.f)} to ${year(h.t)}: ${s}`);
    if (!p) return china && say('no such state');
    if (h.f < p.f - EDGE || h.t > p.t + EDGE) say(`outside the state's dates (${year(p.f)} to ${year(p.t)})`);
    if (!h.g || !(h.srcs || []).length) say('no grade or source');
    for (const s of h.srcs || []) if (!known.has(s)) say('unknown source ' + s);
    const same = isl.held.filter((o, j) => j !== i && o.f < h.t && o.t > h.f);
    if (!h.ov && same.length) say('overlaps ' + same.map(o => o.y));
    if (h.ov && !same.length) say('marked contested, but nobody else holds it');
  });
  const cuts = {}, overs = {};
  for (const k of new Set(out.slice(0, moments.length).flatMap(o => o.alike))) add('Two states on the map at once in the same colour', k);
  moments.forEach((t, i) => {
    for (const [k, share] of out[i].cut) (cuts[k] = cuts[k] || []).push([t, share]);
    for (const [k, km2] of out[i].overlaps) (overs[k] = overs[k] || []).push([t, km2]);
  });
  const span = l => `${year(l[0][0])} to ${year(l[l.length - 1][0])}`;
  for (const k in cuts) add('Islands', `island at ${k} only partly coloured, ${span(cuts[k])}`);
  for (const [k, l] of Object.entries(overs).sort((a, b) => Math.max(...b[1].map(v => v[1])) - Math.max(...a[1].map(v => v[1]))))
    add('States overlapping without being marked contested', `${k}: up to ${Math.max(...l.map(v => v[1])).toLocaleString('en')} km², around ${span(l)}`);

  // rulers
  const layer = window.STATES || [], dropped = new Set(layer.filter(s => s.drop).map(s => s.id));
  const elsewhere = new Set([...(window.WORLD_INDEX ? WORLD_INDEX.states : []), ...layer].map(s => s.id).filter(id => !dropped.has(id)));
  const last = {};
  for (const e of EMPERORS) {
    // y may list several states and ln name a line of its own (Japan's emperors); pre: a founder from before
    // the state's first shape; ov: set up as a rival while the last ruler still reigned
    const ys = [].concat(e.y), ps = ys.map(y => byId[y]), line = e.ln || e.y, say = s => add('Rulers', `${ys[0]} ${e.t} (${year(e.rf)} to ${year(e.rt)}): ${s}`);
    if (ys.some(y => !byId[y] && elsewhere.has(y))) continue;            // his state is on another map only
    if (ps.includes(undefined)) { say('no such state: ' + ys.filter(y => !byId[y])); continue; }
    const f = Math.min(...ps.map(p => p.f)), t = Math.max(...ps.map(p => p.t));
    if (!e.pre && (e.rf < f - 1 || e.rt > t + 1)) say(`outside the state's dates (${year(f)} to ${year(t)})`);
    if (last[line] && !e.ov && e.rf < last[line].rt - EDGE) say('overlaps ' + last[line].t);
    last[line] = e;
  }

  // facts
  let right = 0;
  asked.forEach((f, i) => {
    const isle = typeof f[3] !== 'number', exact = f[isle ? 2 : 4].endsWith('!'), want = f[isle ? 2 : 4].replace('!', ''), why = f[isle ? 3 : 5], { here, near } = out[moments.length + i];
    const lost = want.split('/').filter(w => w !== '-' && !byId[w]);
    if (lost.length) return add('States missing from the map', `${lost}: ${f[1]}, ${year(f[0])} (${why})`);
    if (want === '-' ? !here.length : exact ? near.some(l => l.sort().join('/') === want.split('/').sort().join('/')) : want.split('/').every(w => near.flat().includes(w))) right++;
    else add('Wrong facts', `${f[1]}, ${year(f[0])}: should be ${want}, map shows ${[...new Set(here)].join('/') || 'nobody'} (${why})`);
  });
  for (const [t, y, n, why] of facts.rulers) {
    const r = EMPERORS.filter(e => [].concat(e.y).includes(y) && t >= e.rf && t < e.rt).map(e => e.n);
    if (r.some(v => v.includes(n))) right++;
    else add('Wrong facts', `ruler of ${y}, ${year(t)}: should be ${n}, map shows ${r.join('/') || 'nobody'} (${why})`);
  }

  // translations: one line per language; the texts themselves come from tools/texts.js
  const { gaps, LANGS } = require('./texts');
  for (const lang of LANGS) {
    const { states, texts, keys } = gaps(data, lang), n = Object.values(texts).flat().length;
    if (states.length || n || keys.length) add('Missing translations', `${lang}: ${states.length} state names, ${n} texts` + (keys.length ? `, interface: ${keys.join(' ')}` : ''));
  }

  const all = process.argv.includes('--all'), total = asked.length + facts.rulers.length;
  for (const [g, l] of Object.entries(found)) {
    console.log(`\n${g}: ${l.length}`);
    (all ? l : l.slice(0, 6)).forEach(s => console.log('  ' + s));
    if (!all && l.length > 6) console.log(`  ... ${l.length - 6} more (--all)`);
  }
  console.log(`\n${right} of ${total} facts right. ${Object.keys(found).length ? Object.values(found).flat().length + ' findings.' : 'No findings.'}`);
  process.exitCode = Object.keys(found).length ? 1 : 0;
})();
