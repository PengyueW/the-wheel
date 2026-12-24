// Reference collection for state cards and ruler lists, from Wikidata (CC0) and English Wikipedia introductions.
//   node tools/wikidata.js <cache folder> <lists folder> <output folder> [offline]
// Reads data/world/index.js and <lists>/<region>.tsv (which state belongs to which region). Writes <out>/<region>.json
// (one line per state), <out>/<region>.tsv (overview) and <out>/doubtful.tsv (states without a sure match).
// Nothing in the site reads these files: they are material to check facts against, and a person still judges them.
// The introductions are CC BY-SA: for checking only, never copied into the site.
// - Every response is kept (gzip) in the cache folder, so a rerun downloads nothing twice. Two requests at a time.
//   With "offline" nothing is downloaded: it stops at an answer it does not have (new Chinese labels stay unconverted).
// - Dates come from Wikidata's JSON only. There -0063 is 63 BCE, as on our number line (no year 0), in the calendar
//   the statement names. The query service (RDF) counts 1 BCE as year 0 and turns Julian days into Gregorian ones,
//   so 63 BCE is -0062 there: it is used here to find items, never for their dates.
const fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto');
const [cache, lists, out, offline] = process.argv.slice(2), root = path.join(__dirname, '..');
if (!out) { console.log(fs.readFileSync(__filename, 'utf8').split('\nconst')[0]); process.exit(1); }
const WD = 'https://www.wikidata.org/w/api.php', WP = 'https://en.wikipedia.org/w/api.php', ZH = 'https://zh.wikipedia.org/w/api.php', SPARQL = 'https://query.wikidata.org/sparql';
const LANGS = ['zh-hans', 'zh-hant', 'en', 'de', 'fr', 'es', 'ru', 'ar'];
const VARIANTS = { 'zh-hans': ['zh-cn', 'zh-sg', 'zh-my', 'zh', 'zh-hant', 'zh-tw', 'zh-hk'], 'zh-hant': ['zh-tw', 'zh-hk', 'zh-mo', 'zh', 'zh-hans', 'zh-cn'] };
const TODAY = 2026.5, MAXGAP = 15, PACE = 1000;                  // years; ms between two requests to one host
fs.mkdirSync(cache, { recursive: true }); fs.mkdirSync(out, { recursive: true });

// ---- requests ----
const sleep = ms => new Promise(r => setTimeout(r, ms)), chunks = (a, n) => a.length ? [a.slice(0, n), ...chunks(a.slice(n), n)] : [];
let downloads = 0;
const free = {};                                         // host -> when it may be asked again: a pause holds for both workers
async function get(url, params) {
  const body = new URLSearchParams({ format: 'json', ...(url === SPARQL ? {} : { formatversion: 2, maxlag: 5 }), ...params }).toString();
  const file = path.join(cache, crypto.createHash('sha1').update(url + '?' + body).digest('hex') + '.json.gz');
  const answer = j => Object.assign(j, { file: path.basename(file) });
  if (fs.existsSync(file)) return answer(JSON.parse(zlib.gunzipSync(fs.readFileSync(file))));
  if (offline) throw Error('not in the cache: ' + body.slice(0, 200));
  for (let tries = 0; tries < 12; tries++) {
    let wait = 5 * 2 ** tries;
    for (let ms; (ms = (free[url] || 0) - Date.now()) > 0;) await sleep(ms);
    free[url] = Date.now() + PACE;
    try {
      // reads go by GET; POST only for what is too long for an address
      const post = body.length > 6000, r = await fetch(url + (post ? '' : '?' + body), { ...(post && { method: 'POST', body }), headers: { 'User-Agent': 'history-map-import/1.0', Accept: 'application/json', ...(post && { 'Content-Type': 'application/x-www-form-urlencoded' }) }, signal: AbortSignal.timeout(90000) });
      wait = +r.headers.get('retry-after') || wait;
      if (r.ok) {
        const j = JSON.parse(await r.text());
        if (!j.error) { fs.writeFileSync(file + '.part', zlib.gzipSync(JSON.stringify(j))); fs.renameSync(file + '.part', file); downloads++; return answer(j); }
        if (!/maxlag|busy|ratelimited/.test(j.error.code)) throw Error('refused: ' + JSON.stringify(j.error).slice(0, 300));
      } else if (r.status === 400) throw Error('refused: ' + (await r.text()).slice(0, 300));
    } catch (e) { if (/^refused/.test(e.message)) throw e; }
    if (process.env.VERBOSE) console.log(new Date().toTimeString().slice(0, 8), 'waiting', Math.min(wait, 120), 's for', url);
    free[url] = Math.max(free[url], Date.now() + Math.min(wait, 120) * 1000);
  }
  throw Error('no answer from ' + url);
}
// fn on each batch, two at a time
async function each(items, size, what, fn) {
  const todo = chunks(items, size), n = todo.length; let done = 0;
  await Promise.all([0, 1].map(async () => { while (todo.length) { await fn(todo.shift()); if (++done % 20 === 0 || done === n) console.log(`${what} ${done}/${n}`); } }));
}
const items = {};                                        // QID -> entity
// which cached file holds an entity: a rerun with another set of states makes other batches, but asks for no item twice
const INDEX = path.join(cache, 'entities.json'), where = fs.existsSync(INDEX) ? JSON.parse(fs.readFileSync(INDEX, 'utf8')) : {};
async function load(ids, what, claims = true) {
  const want = [...new Set(ids)].filter(q => q && !items[q]), key = q => (claims ? 'c' : 'l') + q, file = q => where[key(q)] || where['c' + q], files = {};
  for (const q of want) if (file(q)) (files[file(q)] ??= []).push(q);
  for (const [f, qs] of Object.entries(files)) { const { entities } = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(cache, f)))); for (const q of qs) items[q] = items[entities[q].id] = slim(entities[q]); }
  await each(want.filter(q => !items[q]), 50, what, async qs => {
    const r = await get(WD, { action: 'wbgetentities', ids: qs.join('|'), props: 'labels|sitelinks' + (claims ? '|claims' : ''), languages: [...LANGS, ...VARIANTS['zh-hans'], 'zh-mo', 'mul'].join('|'), sitefilter: LANGS.map(site).join('|') });
    for (const [q, e] of Object.entries(r.entities)) { items[q] = items[e.id] = slim(e); where[key(q)] = r.file; }
  });
  fs.writeFileSync(INDEX, JSON.stringify(where));
}
// only what is used below, or 20,000 people do not fit in memory
const KEEP = 'P31 P571 P576 P580 P582 P36 P112 P1082 P155 P156 P1365 P1366 P1906 P1313 P35 P6 P569 P570 P39 P53 P625 P1001 P2389 P279'.split(' ');
const slim = e => ({ id: e.id, labels: e.labels || {}, sitelinks: e.sitelinks || {}, claims: Object.fromEntries(KEEP.filter(p => e.claims?.[p]).map(p => [p, e.claims[p].map(c => ({ rank: c.rank, id: c.id, mainsnak: c.mainsnak, qualifiers: c.qualifiers }))])) });
const site = l => l.slice(0, 2) + 'wiki';
async function sparql(ids, size, what, query) {
  const rows = [];
  await each(ids, size, what, async qs => rows.push(...(await get(SPARQL, { query: query(qs.map(q => 'wd:' + q).join(' ')) })).results.bindings.map(b => Object.fromEntries(Object.entries(b).map(([k, v]) => [k, v.value.replace(/.*\/entity\/(statement\/)?/, '')])))));
  return rows;
}

// ---- reading an entity ----
const claims = (e, p) => (e?.claims[p] || []).filter(c => c.rank !== 'deprecated' && c.mainsnak.snaktype === 'value');
const best = (e, p) => { const c = claims(e, p), b = c.filter(x => x.rank === 'preferred'); return b.length ? b : c; };
const val = c => c.mainsnak.datavalue.value, ids = (e, p) => best(e, p).map(c => val(c).id);
const qual = (c, p) => c.qualifiers?.[p]?.find(q => q.snaktype === 'value')?.datavalue.value;
const DAYS = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334], UNIT = { 11: 'd', 10: 'm', 9: 'y', 8: '10y', 7: '100y', 6: '1000y' };
// a year is a plain number, anything finer or coarser [number, precision, as written]; -63.. is 63 BCE
function date(v) {
  const m = v && /^([+-])0*(\d+)-(\d\d)-(\d\d)/.exec(v.time);
  if (!m || +m[2] === 0 || v.precision < 6) return undefined;
  const y = +(m[1] + m[2]), p = UNIT[Math.min(v.precision, 11)];
  if (p === 'y') return y;
  const n = p === 'd' ? y + (DAYS[m[3] - 1] + +m[4] - 1) / 365 : p === 'm' ? y + (m[3] - 1) / 12 : y;
  return [+n.toFixed(4), p, `${y}-${m[3]}-${m[4]}`.slice(0, p === 'd' ? undefined : p === 'm' ? -3 : -6)];
}
const num = d => Array.isArray(d) ? d[0] : d, slack = d => Array.isArray(d) ? { '10y': 10, '100y': 100, '1000y': 1000 }[d[1]] || 0 : 0;
// the preferred statement, else the most precise one
const dateOf = (e, ...ps) => { for (const p of ps) { const c = best(e, p).filter(c => date(val(c)) !== undefined).sort((a, b) => val(b).precision - val(a).precision)[0]; if (c) return date(val(c)); } };
// other years that Wikidata also gives for the same event
const others = (e, p, d) => [...new Set(claims(e, p).map(c => date(val(c))).filter(x => x !== undefined && !slack(x)).map(x => Math.floor(num(x))))].filter(y => d !== undefined && y !== Math.floor(num(d)));

const ZHFILE = path.join(cache, 'zh.json'), zhWork = new Map(fs.existsSync(ZHFILE) ? Object.entries(JSON.parse(fs.readFileSync(ZHFILE, 'utf8'))) : []);                                // zh text -> its simplified and traditional forms
const zhTodo = new Set(), convert = (t, g) => { const z = zhWork.get(t)?.[g]; if (!z) zhTodo.add(t); return z; };
const SCRIPT = { 'zh-hans': /\p{Script=Han}/u, 'zh-hant': /\p{Script=Han}/u, ru: /\p{Script=Cyrillic}/u, ar: /\p{Script=Arabic}/u };
// labels, and in m where a label is not simply that language's own
function labels(e) {
  const l = {}, m = {}; if (!e) return { l, m };
  for (const g of LANGS) {
    const own = e.labels[g]?.value, title = e.sitelinks[site(g)]?.title.replace(/ ?[(（].*[)）]$/, ''), v = !own && VARIANTS[g]?.find(k => e.labels[k]);
    let t = own, from;
    if (v) { t = e.labels[v].value; from = v; if (/^zh/.test(v) && !(g === 'zh-hans' ? /cn|sg|my/ : /tw|hk|mo/).test(v)) { const z = convert(t, g); t = z || t; from = v + (z ? '>' : ''); } }
    else if (!own && title) { t = title; from = 'title'; if (/^zh/.test(g)) { const z = convert(t, g); t = z || t; from = z ? 'title>' : 'title'; } }
    else if (!own && e.labels.mul && !SCRIPT[g]) { t = e.labels.mul.value; from = 'mul'; }
    if (!t) { m[g] = '-'; continue; }
    l[g] = t;
    if (SCRIPT[g] && !SCRIPT[g].test(t)) m[g] = 'latin'; else if (from) m[g] = from; else if (g !== 'en' && t === e.labels.en?.value) m[g] = '=en';
  }
  return { l, m };
}
const named = q => { const { l, m } = labels(items[q]); return { q, l, ...(Object.keys(m).length && { m }) }; };
const enName = q => items[q]?.labels.en?.value || items[q]?.labels.mul?.value || q;

const human = q => !!items[q] && (ids(items[q], 'P31').includes('Q5') || !!claims(items[q], 'P570').length);
// offices that the items of these states do not name (tested on our id): pharaoh, king of the Franks
const EXTRA = { Q37110: /(old-kingdom|middle-kingdom|new-kingdom|period|dynasty)-of-egypt$|^(upper|lower)-egypt$|^ptolemaic-kingdom$/, Q29168087: /^west-francia$|^kingdom-of-france$/, Q22923081: /^kingdom-of-(france|the-franks)$|^(merovingian|carolingian)-empire$/ };
// states whose title in the index leads to the wrong item: the right article, or null if nothing fits
const FIX = {
  'georgia-1918': 'Democratic Republic of Georgia', 'iberia-georgia': 'Principality of Iberia', 'isle-of-man': null, gothia: null,
  aquitaine: 'Duchy of Aquitaine', 'county-of-bearn': 'Viscounty of Béarn', 'county-of-rosellon': 'County of Roussillon', 'caliphate-of-cordoba': 'Caliphate of Córdoba',
  'kingdoms-of-the-lombards': 'Kingdom of Italy (Holy Roman Empire)', 'kingdom-of-thuringia': 'Thuringii', 'harsha-s-empire': 'Pushyabhuti dynasty',
  'janapada-of-kuru': 'Kuru kingdom', 'janapada-of-kamboja': 'Kambojas', mongolia: 'Mongolia', 'united-kingdom': 'United Kingdom', 'swiss-confederation': 'Switzerland',
  'sultanate-of-brunei': 'Brunei', 'spanish-nationalists': 'Nationalist faction (Spanish Civil War)', laomedon: null, 'barghawata-conference': null,
};

(async () => {
  global.window = {}; (0, eval)(fs.readFileSync(path.join(root, 'data/world/index.js'), 'utf8'));
  const states = window.WORLD_INDEX.states, home = {};
  for (const f of fs.readdirSync(lists).filter(f => f.endsWith('.tsv'))) for (const l of fs.readFileSync(path.join(lists, f), 'utf8').split('\n').slice(1)) if (l) home[l.split('\t')[1]] = f.slice(0, -4);

  // ---- 1. the item of each state ----
  const pages = {};                                      // title asked for -> { title, q, section, dis }
  const look = titles => each([...new Set(titles.filter(t => t && !/[|<>[\]{}#]/.test(t)))], 50, 'titles', async ts => {
    const r = (await get(WP, { action: 'query', prop: 'pageprops', titles: ts.join('|'), redirects: 1 })).query;
    const step = Object.fromEntries([...(r.normalized || []), ...(r.redirects || [])].map(x => [x.from, x])), page = Object.fromEntries((r.pages || []).map(p => [p.title, p]));
    for (const t of ts) { let x = t, section; for (let i = 0; step[x] && i < 5; i++) { section = step[x].tofragment || section; x = step[x].to; } const p = page[x]; if (p && !p.missing) pages[t] = { title: x, q: p.pageprops?.wikibase_item, section, dis: p.pageprops?.disambiguation !== undefined }; }
  });
  await look(states.flatMap(s => [s.w, s.n])); await look(Object.values(FIX));
  await load(Object.values(pages).map(p => p.q), 'state items');
  // what an item is, judged by the classes above its own
  const kinds = { good: 'Q7275 Q6256 Q3024240 Q3624078 Q41710 Q465299 Q164950 Q8432 Q1048835 Q1620908 Q28171280 Q11042 Q133311 Q17149090 Q2472587 Q231002 Q11514315 Q133156 Q170156 Q19832712 Q2577883 Q161243 Q43702 Q182547 Q417175 Q13417114 Q82794 Q22676603'.split(' '),
    bad: 'Q8142 Q1145276 Q5 Q4167410 Q198 Q178561 Q180684 Q3839081 Q17537576 Q16521 Q202444 Q101352 Q13406463 Q41176 Q315 Q34770'.split(' ') };
  const classes = {};
  const judge = async () => {
    const all = [...new Set(Object.values(items).flatMap(e => ids(e, 'P31')))].filter(c => !classes[c]); all.forEach(c => classes[c] = new Set());
    for (const r of await sparql(all, 150, 'classes', v => `SELECT DISTINCT ?c ?r WHERE { VALUES ?c { ${v} } VALUES ?r { ${[...kinds.good, ...kinds.bad].map(q => 'wd:' + q).join(' ')} } ?c wdt:P279* ?r }`)) classes[r.c].add(r.r);
  };
  await judge();
  // the first letters of the telling words of a name: Barghawata Conference must not pass as Casablanca
  const stems = n => n.normalize('NFD').replace(/[\u0300-\u036f'’ʿʾ]/g, '').toLowerCase().split(/[^a-z]+/).filter(w => w.length > 2 && !/^(the|of|and|kingdom|empire|republic|dynasty|sultanate|duchy|county|principality|state|states|emirate|khanate|period|people|great|grand|house|confederation|early|later|eastern|western|northern|southern)$/.test(w)).map(w => w.slice(0, 4));
  const span = e => [dateOf(e, 'P571', 'P580'), dateOf(e, 'P576', 'P582')];
  const shared = {}; states.forEach(s => shared[s.w] = (shared[s.w] || 0) + 1);
  function rate(s, c) {
    const e = items[c.q]; if (!e) return { ...c, score: -9, why: ['no item'] };
    const up = ids(e, 'P31').map(k => [...classes[k]]), good = up.some(u => u.some(k => kinds.good.includes(k))), bad = up.length && !good && up.some(u => u.some(k => kinds.bad.includes(k)));
    const [a, b] = span(e), f = num(a), t = num(b), why = []; let score = c.from === 's' ? 0 : 1;
    if (c.dis || bad) return { ...c, score: -9, why: ['is not a state: ' + (c.dis ? 'disambiguation' : ids(e, 'P31').map(enName).join())] };
    const words = stems([c.title, e.labels.en?.value, ...LANGS.map(g => e.sitelinks[site(g)]?.title)].join(' '));
    if (stems(s.n).length && !stems(s.n).some(w => words.includes(w))) why.push('another name');
    if (good) score += 2; else why.push('kind unclear: ' + (ids(e, 'P31').map(enName).join() || 'none'));
    if (f !== undefined && f - slack(a) > s.t + 30 || t !== undefined && t + 1 + slack(b) < s.f - 30) return { ...c, score: -5, why: [`dates ${f ?? '?'}..${t ?? '?'} against ${s.f}..${s.t}`] };
    // the more of both spans is shared the better; doubtful when they share less than half of the shorter one
    const end = t ?? (s.t >= TODAY ? TODAY : undefined);
    if (f !== undefined && end !== undefined) {
      const both = Math.max(0, Math.min(end, s.t) - Math.max(f, s.f)), any = Math.max(end, s.t) - Math.min(f, s.f); score += both / (any || 1);
      if (both < 0.5 * Math.min(end - f, s.t - s.f) || s.t >= TODAY && t !== undefined) why.push(`dates ${f}..${t ?? ''} against ${s.f}..${s.t}`);
    }
    if (c.from === 's') why.push('found by a search for the name');
    if (c.section) { score -= 1.5; why.push('title leads to a section: ' + c.section); }
    if (c.from === 'w' && shared[s.w] > 1 && items[c.q]) { score -= 0.4; why.push('article shared by ' + shared[s.w] + ' states'); }
    return { ...c, score, why };
  }
  const match = {};
  const pick = (s, cs) => { const r = cs.map(c => rate(s, c)).sort((a, b) => b.score - a.score); match[s.id] = { ok: r[0]?.score > 0 ? r[0] : null, rest: r.filter((x, i) => i || x.score <= 0) }; };
  const cand = s => ['w', 'n'].filter(k => pages[s[k]]?.q).map(k => ({ from: k, ...pages[s[k]] })).filter((c, i, a) => !i || c.q !== a[0].q);
  states.forEach(s => pick(s, cand(s)));
  // the rest by a search for the name, which must then agree in kind and dates
  const lost = states.filter(s => !match[s.id].ok), found = {};
  await each(lost, 1, 'search', async ([s]) => found[s.id] = (await get(WD, { action: 'wbsearchentities', search: s.n, language: 'en', limit: 5 })).search.map(x => x.id));
  await load(Object.values(found).flat(), 'found items'); await judge();
  for (const s of lost) pick(s, [...cand(s), ...found[s.id].map(q => ({ from: 's', q, title: items[q].sitelinks.enwiki?.title }))].filter(c => c.from !== 's' || rate(s, c).score >= 2));

  await load(Object.keys(classes), 'names of kinds', false);
  states.forEach(s => match[s.id].ok && (match[s.id].ok.why = rate(s, match[s.id].ok).why)); // now with names

  // corrections last; the first choice stays in the lists of questions below, so that cached answers still serve
  const first = states.map(s => match[s.id]);
  for (const [id, title] of Object.entries(FIX)) {
    const s = states.find(s => s.id === id), old = match[id], c = pages[title]; if (!s) continue;
    match[id] = title && !c?.q ? old : { ok: title ? { ...c, from: 'f', score: 3, why: ['item chosen by hand'] } : null, rest: [...(old.ok ? [{ ...old.ok, score: 0 }] : []), ...old.rest] };
    if (title && !c?.q) console.log('FIX: no item for', title);
  }

  // ---- 2. what the cards need ----
  const Q = s => match[s.id].ok?.q, sq = [...new Set([...first.map(m => m.ok?.q), ...states.map(Q)].filter(Boolean))];
  const link = ['P36', 'P112', 'P155', 'P156', 'P1365', 'P1366'];
  await load(sq.flatMap(q => link.flatMap(p => claims(items[q], p).map(c => val(c).id))), 'capitals, founders');
  const intro = {};
  const shown = m => (m.ok || m.rest.find(r => r.from === 'w'))?.title;
  await each([...new Set([...first, ...states.map(s => match[s.id])].map(shown).filter(Boolean))], 20, 'introductions', async ts => {
    for (const p of (await get(WP, { action: 'query', prop: 'extracts', exintro: 1, explaintext: 1, exchars: 1200, exlimit: 20, titles: ts.join('|') })).query.pages) intro[p.title] = (p.extract || '').replace(/\s+/g, ' ').trim();
  });

  // ---- 3. rulers: offices of the state, then the people who held them ----
  const offices = {}, add = (q, o, k) => ((offices[q] ??= {})[o] ??= k);
  for (const q of sq) { ids(items[q], 'P1906').forEach(o => add(q, o, 's')); ids(items[q], 'P1313').forEach(o => add(q, o, 'g')); }
  // Q116 monarch, Q48352 head of state, Q1097498 ruler, Q2285706 head of government
  const up = 'VALUES ?r { wd:Q116 wd:Q48352 wd:Q1097498 wd:Q2285706 }';
  for (const r of await sparql(sq, 60, 'offices', v => `SELECT DISTINCT ?s ?o ?r WHERE { VALUES ?s { ${v} } ?o wdt:P1001|wdt:P2389 ?s . ${up} ?o wdt:P279* ?r }`)) if (r.r !== 'Q2285706') offices[r.s] = { ...offices[r.s], [r.o]: 's' }; else add(r.s, r.o, 'g');
  const officeOf = {}; for (const [q, os] of Object.entries(offices)) for (const o in os) (officeOf[o] ??= []).push(q);
  const people = {}, put = (q, p, v, k, office) => ((people[q] ??= {})[p] ??= []).push({ v, k, office });
  for (const r of await sparql(Object.keys(officeOf), 60, 'holders', v => `SELECT DISTINCT ?p ?o WHERE { VALUES ?o { ${v} } ?p p:P39/ps:P39 ?o . ?p wdt:P31 wd:Q5 }`)) officeOf[r.o].forEach(q => put(q, r.p, 'office', offices[q][r.o], r.o));
  // "king", with the state only in a qualifier; members of the ruling house who held a throne
  for (const r of await sparql(sq, 60, 'holders by qualifier', v => `SELECT DISTINCT ?s ?p ?o ?r WHERE { VALUES ?s { ${v} } ?st pq:P642|pq:P1001|pq:P2389 ?s ; ps:P39 ?o . ?p p:P39 ?st . ${up} ?o wdt:P279* ?r }`)) put(r.s, r.p, 'of', r.r === 'Q2285706' ? 'g' : 's', r.o);
  for (const r of await sparql(sq, 60, 'holders by house', v => `SELECT DISTINCT ?s ?p ?o WHERE { VALUES ?s { ${v} } ?p wdt:P53 ?s ; p:P39/ps:P39 ?o . VALUES ?r { wd:Q116 wd:Q1097498 } ?o wdt:P279* ?r }`)) put(r.s, r.p, 'house', 's', r.o);
  for (const q of sq) for (const [p, k] of [['P35', 's'], ['P6', 'g']]) for (const c of claims(items[q], p)) put(q, val(c).id, p, k, null);
  console.log('people', new Set(Object.values(people).flatMap(Object.keys)).size);
  await load(Object.values(people).flatMap(Object.keys), 'people');
  await load(Object.values(people).flatMap(o => Object.values(o).flatMap(a => a.map(x => x.office))), 'offices by name', false);
  // second round: "head of state" is sometimes the title itself (doge, mansa); offices found by hand are in EXTRA
  const second = {}, more = (q, o) => { if (!offices[q]?.[o]) { add(q, o, 's'); (second[o] ??= []).push(q); } };
  for (const q of sq) for (const c of claims(items[q], 'P35')) { const o = val(c).id; if (!human(o)) more(q, o); }
  // some states are matched to the title of their ruler (Sultan of Perak)
  for (const q of sq) if (ids(items[q], 'P31').some(k => /^(position|noble title|public office)$/.test(enName(k)))) more(q, q);
  for (const [o, names] of Object.entries(EXTRA)) for (const s of states) if (Q(s) && names.test(s.id)) more(Q(s), o);
  for (const r of await sparql(Object.keys(second), 60, 'more holders', v => `SELECT DISTINCT ?p ?o WHERE { VALUES ?o { ${v} } ?p p:P39/ps:P39 ?o . ?p wdt:P31 wd:Q5 }`)) second[r.o].forEach(q => put(q, r.p, 'office', 's', r.o));
  await load(Object.values(people).flatMap(Object.keys), 'more people');
  await load(Object.values(people).flatMap(o => Object.values(o).flatMap(a => a.map(x => x.office))), 'more offices', false);
  const reign = c => ({ f: date(qual(c, 'P580')), t: date(qual(c, 'P582')), at: date(qual(c, 'P585')), nr: qual(c, 'P1545') });
  // an office of several states says nothing about which one, for a holder without any date
  const holds = {}; for (const os of Object.values(offices)) for (const o in os) holds[o] = (holds[o] || 0) + 1;
  function rulers(s, q) {
    const list = [];
    for (const [p, all] of Object.entries(people[q] || {})) {
      const e = items[p], ways = all.filter(w => !/consort|queen mother|dowager|crown prince|pretender/i.test(enName(w.office))); if (!ways.length || !human(p)) continue;
      const b = dateOf(e, 'P569'), d = dateOf(e, 'P570'), got = [];
      for (const w of ways) {
        const cs = w.office ? claims(e, 'P39').filter(c => val(c).id === w.office && (w.v !== 'of' || ['P642', 'P1001', 'P2389'].some(k => c.qualifiers?.[k]?.some(x => x.datavalue?.value.id === q)))) : claims(items[q], w.v).filter(c => val(c).id === p);
        for (const c of cs) got.push({ ...reign(c), k: w.k, v: w.v, o: w.office });
      }
      // one entry per reign: the same start said twice counts once, one without dates only if there is nothing better
      const dated = got.filter(r => (r.f ?? r.t ?? r.at) !== undefined);
      const seen = [];
      for (const r of (dated.length ? dated : got.slice(0, 1)).sort((x, y) => ((y.f !== undefined) + (y.t !== undefined)) - ((x.f !== undefined) + (x.t !== undefined)))) {
        const [a, z] = [num(r.f ?? r.at ?? r.t), num(r.t ?? r.at ?? r.f)];
        if (seen.some(x => x.k === r.k && (a === undefined || Math.abs(num(x.f ?? x.at ?? x.t) - a) < 2 || Math.abs(num(x.t ?? x.at ?? x.f) - z) < 2))) continue;
        // an office can outlive the state (pharaoh, king of Persia): only reigns within its dates
        const from = a ?? num(b), to = z ?? num(d);
        if (from === undefined && to === undefined ? r.v === 'house' || r.o && holds[r.o] > 1 : (from ?? to) > s.t + 1 || (to ?? from) < s.f - 1) continue;
        seen.push(r);
      }
      for (const r of seen) list.push({ q: p, r, b, d, e });
    }
    return list.sort((x, y) => (num(x.r.f ?? x.r.at ?? x.r.t) ?? 9999) - (num(y.r.f ?? y.r.at ?? y.r.t) ?? 9999)).map(({ q: p, r, b, d, e }) => {
      const n = named(p), bo = others(e, 'P569', b), dO = others(e, 'P570', d);
      return { q: p, k: r.k, f: r.f, t: r.t, at: r.at, nr: r.nr, b, d, ...(bo.length && { b2: bo }), ...(dO.length && { d2: dO }), o: r.o ? enName(r.o) : r.v, v: r.v, l: n.l, m: n.m };
    });
  }
  // the longest stretch of the state's years without a head of state; an open end counts only for someone still in office
  function gap(s, rs) {
    let at = s.f, worst = 0, where = null; const see = y => { if (y - at > worst) { worst = y - at; where = [Math.round(at), Math.round(y)]; } };
    for (const r of rs) { const f = num(r.f ?? r.at ?? r.t); if (r.k !== 's' || f === undefined) continue; see(Math.min(f, s.t)); at = Math.max(at, Math.min(s.t, num(r.t) ?? (s.t >= TODAY && r.d === undefined && f > 1990 ? s.t : f))); }
    see(s.t); return { gap: Math.round(worst), where };
  }

  // ---- 4. records; twice, because the first pass collects the Chinese labels that need the other script ----
  const record = s => {
    const m = match[s.id], q = m.ok?.q, e = items[q], base = { id: s.id, n: s.n, f: s.f, t: s.t, w: s.w };
    if (!e) return { ...base, q: null, why: m.rest.map(r => `${r.q || ''} ${r.title || ''}: ${r.why.join('; ')}`), intro: intro[shown(m)] };
    const [a, z] = span(e), { l, m: lm } = labels(e), rs = rulers(s, q), g = gap(s, rs), rel = (...ps) => { const r = [...new Set(ps.flatMap(p => claims(e, p).map(c => val(c).id)))].map(x => [x, enName(x)]); return r.length ? r : undefined; };
    const cap = claims(e, 'P36').map(c => { const x = val(c).id, co = best(items[x], 'P625')[0]; return { ...named(x), f: date(qual(c, 'P580')), t: date(qual(c, 'P582')), ...(co && { xy: [+val(co).longitude.toFixed(3), +val(co).latitude.toFixed(3)] }) }; });
    const pop = claims(e, 'P1082').map(c => [+val(c).amount, date(qual(c, 'P585')) ?? null]);
    return { ...base, q, sure: m.ok.why.length ? 0 : 1, ...(m.ok.why.length && { why: m.ok.why, alt: m.rest.filter(r => r.score > 0).map(r => [r.q, r.title]) }), l, ...(Object.keys(lm).length && { m: lm }), art: Object.fromEntries(LANGS.filter(k => k !== 'zh-hant' && e.sitelinks[site(k)]).map(k => [k.slice(0, 2), e.sitelinks[site(k)].title])),
      from: a, to: z, cap: cap.length ? cap : undefined, founder: best(e, 'P112').length ? best(e, 'P112').map(c => named(val(c).id)) : undefined, pop: pop.length ? pop : undefined,
      prev: rel('P155', 'P1365'), next: rel('P156', 'P1366'), complete: rs.some(r => r.k === 's') && g.gap <= MAXGAP ? 1 : 0, gap: rs.length ? g : undefined, rulers: rs, intro: intro[m.ok.title] };
  };
  states.forEach(record);
  if (offline) console.log(zhTodo.size, 'Chinese labels not converted');
  else await each([...zhTodo].filter(t => !/[\n<>{}[\]|]/.test(t)).sort(), 400, 'zh script', async ts => {
    for (const [g, variant] of [['zh-hans', 'zh-hans'], ['zh-hant', 'zh-hant']]) {
      const html = (await get(ZH, { action: 'parse', contentmodel: 'wikitext', text: '<div>' + ts.map(t => `<p>${t}</p>`).join('') + '</div>', variant, prop: 'text', disablelimitreport: 1 })).parse.text;
      const got = [...html.matchAll(/<p>(.*?)\s*<\/p>/gs)].map(x => x[1].replace(/&amp;/g, '&').replace(/&#39;/g, "'"));
      if (got.length !== ts.length) { console.log('zh script: batch skipped', got.length, ts.length); continue; }
      ts.forEach((t, i) => zhWork.set(t, { ...zhWork.get(t), [g]: got[i] }));
    }
  });
  fs.writeFileSync(ZHFILE, JSON.stringify(Object.fromEntries(zhWork)));
  const by = {}; for (const s of states) (by[home[s.id] || 'other'] ??= []).push(record(s));
  for (const r in by) {
    fs.writeFileSync(path.join(out, r + '.json'), '[\n' + by[r].map(x => JSON.stringify(x)).join(',\n') + '\n]\n');
    fs.writeFileSync(path.join(out, r + '.tsv'), 'id\tqid\tsure\tlabels\trulers\theads of state\tcomplete\tlongest gap\trulers with a reign date\n' + by[r].map(x => [x.id, x.q || '-', x.sure ?? '-', LANGS.filter(g => x.l?.[g] && x.m?.[g] !== 'latin').join(','), x.rulers?.length || 0, x.rulers?.filter(p => p.k === 's').length || 0, x.complete ? 'yes' : 'no', x.gap ? x.gap.where?.join('..') || '-' : '-', x.rulers?.filter(p => (p.f ?? p.t ?? p.at) !== undefined).length || 0].join('\t')).join('\n') + '\n');
  }
  const doubt = Object.entries(by).flatMap(([r, a]) => a.filter(x => !x.sure).map(x => [r, x.id, x.n, x.f, x.t, x.q || '-', x.art?.en || '', x.why.join(' | ')].join('\t')));
  fs.writeFileSync(path.join(out, 'doubtful.tsv'), 'region\tid\tname\tfrom\tto\tqid (- = none)\tarticle\twhy\n' + doubt.join('\n') + '\n');
  console.log(`${states.length} states, ${states.filter(Q).length} matched, ${doubt.length} doubtful or without a match; ${downloads} downloads`);
  for (const r in by) console.log(r, by[r].length, 'matched', by[r].filter(x => x.q).length, 'sure', by[r].filter(x => x.sure).length, 'with rulers', by[r].filter(x => x.rulers?.length).length, 'complete', by[r].filter(x => x.complete).length);
})().catch(e => { console.error(e.message); process.exit(1); });
