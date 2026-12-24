// First draft of the shared world data from Cliopatria (Seshat Global History Databank, CC BY 4.0).
//   node tools/import.js <cliopatria.geojson>
// Writes data/world/index.js (every state) and data/world/<era>.js (its shapes); never edit those by hand,
// corrections go in data/states/*.js. js/world.js puts them together. (Until December 2026 this script
// wrote one file per region instead.) Get the input from
// https://github.com/Seshat-Global-History-Databank/cliopatria (cliopatria.geojson.zip, v0.2.2).
// - Umbrella entries ("(Spring and Autumn States)") and relations between states are left out.
// - Ids come from tools/matches.json where the state is already on a map or a name was used by two
//   states, otherwise from the name. A match may depend on the date: [[until year, id], ...].
// - Shapes are simplified for the 0.1-0.2° grids. js/world.js marks them grade C, source 25: one source, unchecked.
// - A shape is [id, from, to, rings]; a ring is [x, y, dx, dy, ...] in hundredths of a degree.
//   One that crosses the edge of an era is in both files, with its full dates.
const fs = require('fs'), path = require('path');
const [file] = process.argv.slice(2), root = path.join(__dirname, '..');
if (!file) { console.log(fs.readFileSync(__filename, 'utf8').split('\nconst')[0]); process.exit(1); }
const matches = JSON.parse(fs.readFileSync(path.join(__dirname, 'matches.json'), 'utf8'));
// first year of each era; add one when a file passes MAXSIZE
const ERAS = [-3500, -500, 1, 500, 900, 1100, 1250, 1350, 1450, 1550, 1650, 1750, 1810, 1860, 1900, 1930, 1960, 1990];
const MAXSIZE = 2.5e6, TODAY = [2025, 2026.5];         // the data stops at the end of 2024: states alive then run to today
const TOL = 0.06, MINAREA = 0.015;                     // degrees; square degrees (smaller pieces go, unless they are all there is)

const area = r => Math.abs(r.reduce((s, [x, y], i) => { const p = r[(i || r.length) - 1]; return s + p[0] * y - x * p[1]; }, 0) / 2);
// Douglas-Peucker without recursion; the ring is closed, so its end points are kept
function simplify(r) {
  const keep = new Uint8Array(r.length), todo = [[0, r.length - 1]]; keep[0] = 1;
  while (todo.length) {
    const [a, b] = todo.pop(), dx = r[b][0] - r[a][0], dy = r[b][1] - r[a][1], l = dx * dx + dy * dy || 1e-12;
    let worst = TOL, at = 0;
    for (let i = a + 1; i < b; i++) {
      const u = Math.max(0, Math.min(1, ((r[i][0] - r[a][0]) * dx + (r[i][1] - r[a][1]) * dy) / l));
      const d = Math.hypot(r[i][0] - r[a][0] - u * dx, r[i][1] - r[a][1] - u * dy);
      if (d > worst) { worst = d; at = i; }
    }
    if (at) { keep[at] = 1; todo.push([a, at], [at, b]); }
  }
  return r.filter((_, i) => keep[i]).map(p => p.map(v => Math.round(v * 100)));
}
// holes stay in the list as rings of their own: the engine fills by the even-odd rule
function rings(g) {
  const all = (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).flat(), big = all.filter(r => area(r) >= MINAREA);
  const box = r => { const b = [0, 1].map(k => r.map(p => p[k])); return [Math.min(...b[0]), Math.min(...b[1]), Math.max(...b[0]), Math.max(...b[1])].map(v => Math.round(v * 100)); };
  return (big.length ? big : [all.sort((a, b) => area(b) - area(a))[0]]).map(r => {
    const s = simplify(r), [x0, y0, x1, y1] = box(r);
    return s.length > 2 ? s : [[x0, y0], [x1 + 1, y0], [x1 + 1, y1 + 1], [x0, y1 + 1]];         // too small for the tolerance: its box
  });
}
const slug = n => n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const idOf = (n, y) => { const m = matches[n]; return !m ? slug(n) : typeof m === 'string' ? m : m.find(([until]) => y < until)[1]; };

const states = new Map(), umbrella = new Set();
for (const { properties: p, geometry: g } of JSON.parse(fs.readFileSync(file, 'utf8')).features) {
  if (p.Type !== 'POLITY' || p.Name.startsWith('(')) { umbrella.add(p.Name); continue; }
  if (!g) continue;
  // its years are whole and include the last one; the data's run to the start of the next, and there is no year 0
  const f = p.FromYear, end = p.ToYear === -1 ? 1 : p.ToYear + 1, t = end >= TODAY[0] ? TODAY[1] : end, id = idOf(p.Name, f), r = rings(g);
  const s = states.get(id) || states.set(id, { id, frames: [] }).get(id);
  s.frames.push({ f, t, n: p.Name, wiki: p.Wikipedia, r });
}
const list = [...states.values()].sort((a, b) => a.id < b.id ? -1 : 1), same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
for (const s of list) {
  const years = {}, names = new Set(s.frames.map(f => f.n));
  if (names.size > 1 && ![...names].every(n => matches[n])) throw Error(`${[...names]} share the id ${s.id}: tell them apart in matches.json`);
  s.frames.sort((a, b) => a.f - b.f);
  s.frames.forEach((f, i) => { years[f.n] = (years[f.n] || 0) + f.t - f.f; if (i && f.f < s.frames[i - 1].t) console.log(`${s.id}: two shapes at once in ${f.f}`); });
  s.n = [...names].sort((a, b) => years[b] - years[a])[0];                                       // several names: the longest in use
  s.wiki = s.frames.find(f => f.n === s.n).wiki;
  s.frames = s.frames.reduce((l, f) => { const p = l[l.length - 1]; if (p && p.t === f.f && same(p.r, f.r)) p.t = f.t; else l.push(f); return l; }, []);
  s.f = s.frames[0].f; s.t = Math.max(...s.frames.map(f => f.t));
  const pts = s.frames.flatMap(f => f.r.flat()), b = pts.reduce((b, [x, y]) => [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)], [1e6, 1e6, -1e6, -1e6]);
  s.b = [Math.floor(b[0] / 100), Math.floor(b[1] / 100), Math.ceil(b[2] / 100), Math.ceil(b[3] / 100)];
}

// ---- short label: the name without its form of government, a country rather than an adjective
const FORM = "Sovereign|Grand|Great|Free|Early|Late|Old|New|First|Second|Third|Fourth|Fifth|Oriental|Bourbon|Centralist|Principality|Republic|Kingdoms?|Empire|Dynasty|Duchy|Duchies|County|Sultanate|Emirate|Khanates?|Caliphate|Khaganate|Taifa|Beylik|Despotate|Giudicato|Electorate|Margraviate|Patriarchate|Earldom|Lordship|Rajahnate|Imamate|Tsardom|Janapada|Federated|Federal|Democratic|People's|Socialist|Islamic|Arab|Commonwealth|States?|Union|Crown|City-States|[Cc]ivilization|Culture|[Cc]onfederacy|[Cc]onfederation|Colony|Territory|Regency|Protectorate|City|Shogunate|Unitary|Domain|House|Minor|Heavenly|Revolutionary|Nayaks|Nawabs?|Sultan";
const PLACE = Object.fromEntries(`Akkadian Akkad,Argentine Argentina,Austrian Austria,Balinese Bali,Batavian Batavia,Brazilian Brazil,British Britain,Bulgarian Bulgaria,Burgundian Burgundy,Byzantine Byzantium,
Carolingian Carolingians,Central African Central African Rep.,Corsican Corsica,Cretan Crete,Crimean Crimea,Dominican Dominican Rep.,Ethiopian Ethiopia,French France,Gallic Gaul,Gutian Gutium,Hellenic Greece,Helvetic Switzerland,Holy Roman Holy Roman Empire,Hungarian Hungary,
Icelandic Iceland,Illyrian Illyria,Iraqi Iraq,Irish Ireland,Libyan Libya,Ligurian Liguria,Macedonian Macedon,Median Media,Mexican Mexico,Minoan Minoans,Mongolian Mongolia,Neo-Assyrian Assyria,Neo-Babylonian Babylonia,Nicaean Nicaea,Odrysian Odrysians,Ottoman Ottomans,Papal Papal States,Parthian Parthia,
Polish Poland,Polish-Lithuanian Poland-Lithuania,Portuguese Portugal,Ptolemaic Ptolemies,Roman Rome,Eastern Roman Eastern Rome,Western Roman Western Rome,Russian Russia,Sasanian Sasanians,Serbian Serbia,Shan Shan States,Sharifian Morocco,South African South Africa,Spanish Spain,Sumerian Sumer,Swedish Sweden,Syrian Syria,Thracian Thrace,Trucial Trucial States,Ukrainian Ukraine,Visigothic Visigoths`
  .split(/,\n?/).map(l => { const k = l.match(/^(Central African|Holy Roman|Eastern Roman|Western Roman|South African|\S+) (.+)$/); return [k[1], k[2]]; }));
const SHORT = { 'United Kingdom': 'UK', 'United Kingdoms of Sweden and Norway': 'Sweden-Norway', 'Estado Novo': 'Portugal', 'Francoist Spain': 'Spain', 'Communist Cuba': 'Cuba', 'Communist Laos': 'Laos',
  'United States of America': 'USA', 'Confederate States of America': 'CSA', 'United States of Colombia': 'Colombia', 'United Provinces of Central America': 'Central America', 'Union of Soviet Socialist Republics': 'USSR', 'German Democratic Republic': 'East Germany', 'United Arab Republic': 'UAR',
  "Democratic People's Republic of Korea": 'North Korea', 'Republic of Korea': 'South Korea', 'Democratic Republic of the Congo': 'DR Congo', 'Democratic Republic of Vietnam': 'North Vietnam', 'Republic of Vietnam': 'South Vietnam', 'Holy Roman Empire Minor States': 'Holy Roman Empire', 'Neo-Hittite states': 'Neo-Hittites',
  'Republic of China': 'ROC', "People's Republic of China": 'PRC', 'Former Yugoslav Republic of Macedonia': 'Macedonia', 'Turkish Republic of Northern Cyprus': 'N. Cyprus', "Great Socialist People's Libyan Arab Jamahiriya": 'Libya', 'French Mandate for Syria and Lebanon': 'French Mandate', 'Abbasid Caliphate/Buyid Dynasty': 'Abbasid', 'Communist Party of China': 'CPC' };
function short(n) {
  if (SHORT[n]) return SHORT[n];
  n = n.replace(/ \(.*\)$/, '');
  const of = n.match(new RegExp(`^(?:(?:${FORM}|\\w+ish|French) )+of (?:the |The )?(.+)$`)), s = of ? of[1] : n.replace(new RegExp(`(?: (?:${FORM}))+$`), '');
  return PLACE[s.replace(/^(First|Second|Third|Napoleonic|Revolutionary) /, '')] || s || n;
}

// ---- colours: neighbours far apart, no two alike on one map at one time where possible; the China map's states keep theirs
const oklab = h => {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v > 0.04045 ? ((v + 0.055) / 1.055) ** 2.4 : v / 12.92);
  const [l, m, s] = [0.4122 * r + 0.5363 * g + 0.0514 * b, 0.2119 * r + 0.6807 * g + 0.1074 * b, 0.0883 * r + 0.2817 * g + 0.63 * b].map(Math.cbrt);
  return [0.2105 * l + 0.7936 * m - 0.0041 * s, 1.978 * l - 2.4286 * m + 0.4506 * s, 0.0259 * l + 0.7828 * m - 0.8087 * s];
};
const hex = (L, C, h) => {
  const a = C * Math.cos(h * Math.PI / 180), b = C * Math.sin(h * Math.PI / 180);
  const [l, m, s] = [L + 0.3963 * a + 0.2158 * b, L - 0.1056 * a - 0.0639 * b, L - 0.0895 * a - 1.2915 * b].map(v => v ** 3);
  return '#' + [4.0767 * l - 3.3077 * m + 0.231 * s, -1.2684 * l + 2.6098 * m - 0.3413 * s, -0.0042 * l - 0.7034 * m + 1.7076 * s]
    .map(v => Math.round(255 * Math.min(1, Math.max(0, v > 0.0031308 ? 1.055 * v ** (1 / 2.4) - 0.055 : 12.92 * v))).toString(16).padStart(2, '0')).join('');
};
const PALETTE = [];
for (const L of [0.44, 0.53, 0.62, 0.71]) for (const [C, n] of [[0.115, 20], [0.05, 9]]) for (let k = 0; k < n; k++) PALETTE.push(hex(L, C, (k + L * 5) * 360 / n));
const labs = Object.fromEntries(PALETTE.map(c => [c, oklab(c)]));
const views = fs.readdirSync(path.join(root, 'regions')).sort().map(f => { global.window = {}; (0, eval)(fs.readFileSync(path.join(root, 'regions', f), 'utf8')); return window.REGION.view; });
const cells = {}, near = list.map(() => new Set()), seen = views.map(() => list.map(() => []));      // cells: 1° squares and who touches them when
list.forEach((s, i) => s.frames.forEach(({ f, t, r }) => {
  const at = new Set(), on = views.map(() => false);
  for (const ring of r) ring.forEach(([x1, y1], k) => {
    const [x0, y0] = ring[(k || ring.length) - 1], n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) / 50) || 1;
    for (let u = 0; u < n; u++) at.add(Math.floor((x0 + (x1 - x0) * u / n) / 100) + 360 * Math.floor((y0 + (y1 - y0) * u / n) / 100));
  });
  for (let y = s.b[1]; y < s.b[3]; y++) {                                                             // and the inside
    const xs = r.flatMap(ring => ring.flatMap(([x1, y1], k) => { const [x0, y0] = ring[(k || ring.length) - 1], c = y * 100 + 50; return (y1 > c) !== (y0 > c) ? [x0 + (x1 - x0) * (c - y0) / (y1 - y0)] : []; })).sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.ceil(xs[k] / 100); x < Math.floor(xs[k + 1] / 100); x++) at.add(x + 360 * y);
  }
  for (const c of at) {
    (cells[c] = cells[c] || []).push([i, f, t]);
    const y = Math.floor((c + 180) / 360), x = c - 360 * y;
    views.forEach((v, k) => { if (x >= v.lon[0] && x < v.lon[1] && y >= v.lat[0] && y < v.lat[1]) on[k] = true; });
  }
  on.forEach((v, k) => v && seen[k][i].push([f, t]));
}));
for (const c of Object.values(cells)) for (let a = 0; a < c.length; a++) for (let b = 0; b < a; b++)
  if (c[a][0] !== c[b][0] && c[a][1] < c[b][2] && c[b][1] < c[a][2]) { near[c[a][0]].add(c[b][0]); near[c[b][0]].add(c[a][0]); }
const together = (a, b) => seen.some(v => v[a].some(([f, t]) => v[b].some(([g, u]) => f < u && g < t)));
global.window = {};
(0, eval)(fs.readFileSync(path.join(root, 'regions/china.js'), 'utf8'));
for (const f of window.REGION.scripts) if (/units|polities/.test(f)) (0, eval)(fs.readFileSync(path.join(root, f), 'utf8'));
const china = Object.fromEntries(window.POLITIES.map(p => [p.id, p.c.toLowerCase()]));
const dist = (a, b) => { const p = labs[a] || (labs[a] = oklab(a)), q = labs[b] || (labs[b] = oklab(b)); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
const order = list.map((_, i) => i).sort((a, b) => (list[b].id in china) - (list[a].id in china) || near[b].size - near[a].size || a - b);
let alike = 0, close = 0;
for (const i of order) {
  const others = order.filter(j => list[j].c && j !== i && together(i, j)), touching = [...near[i]].filter(j => list[j].c);
  const score = c => {
    const n = Math.min(...touching.map(j => dist(c, list[j].c)), 0.2), o = Math.min(...others.map(j => dist(c, list[j].c)), 0.08);
    return n + o / 2 - (o < 0.004 ? 1 : 0);
  };
  const own = china[list[i].id], h = [...list[i].id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) % PALETTE.length;
  // the hash decides between equally good colours
  const best = PALETTE.map((_, k) => PALETTE[(k + h) % PALETTE.length]).reduce((m, c) => { const s = score(c); return !m || s > m[1] + 1e-9 ? [c, s] : m; }, null);
  list[i].c = own && (score(own) > 0.1 || score(own) >= best[1]) ? own : best[0];
  alike += others.filter(j => list[j].c === list[i].c).length; close += touching.filter(j => dist(list[i].c, list[j].c) < 0.08).length;
}

// ---- write
const out = path.join(root, 'data/world'), eras = ERAS.map((f, i) => ({ n: f < 0 ? -f + 'bce' : String(f), f, t: ERAS[i + 1] || TODAY[1] }));
fs.mkdirSync(out, { recursive: true });
for (const f of fs.readdirSync(out)) if (f.endsWith('.js')) fs.unlinkSync(path.join(out, f));
const flat = r => r.flatMap((p, i) => i ? [p[0] - r[i - 1][0], p[1] - r[i - 1][1]] : p).slice(0, r[0][0] === r[r.length - 1][0] && r[0][1] === r[r.length - 1][1] ? -2 : undefined);
const head = '// Generated by tools/import.js from Cliopatria v0.2.2 (CC BY 4.0), simplified. Do not edit: corrections go in data/states/*.js\n';
const write = (name, text) => { fs.writeFileSync(path.join(out, name + '.js'), head + text); return Buffer.byteLength(text); };
for (const e of eras) {
  const shapes = list.flatMap(s => s.frames.filter(f => f.f < e.t && f.t > e.f).map(f => JSON.stringify([s.id, f.f, f.t, f.r.map(flat)])));
  const size = write(e.n, `WORLD.add('${e.n}',[\n${shapes.join(',\n')}\n]);\n`);
  console.log(`${e.n}: ${shapes.length} shapes, ${(size / 1e6).toFixed(2)} MB`);
  if (size > MAXSIZE) { console.log('  too big, split it in ERAS'); process.exitCode = 1; }
}
// a state: id, n name, a short label, c colour, f/t dates, b [west, south, east, north], w English Wikipedia article
write('index', `window.WORLD_INDEX={eras:${JSON.stringify(eras)},states:[\n${list.map(({ id, n, c, f, t, b, wiki }) => JSON.stringify({ id, n, a: short(n), c, f, t, b, w: wiki || undefined })).join(',\n')}\n]};\n`);
console.log(`${list.length} states, ${list.reduce((n, s) => n + s.frames.length, 0)} shapes, ${list.filter(s => s.id in china).length} of them on the China map; ${umbrella.size} umbrella entries left out`);
console.log(`colours: ${alike} pairs alike on one map at one time, ${close} pairs of neighbours closer than 0.08`);
const twice = list.filter(s => s.id in china && !Object.values(matches).flat(2).includes(s.id));
if (twice.length) console.log('same id as a state on the China map without a line in matches.json: ' + twice.map(s => s.id + ' ' + s.n));
