// What a region still needs translated, as JSON on stdout.
//   node tools/texts.js <region>          every state name and text of the region
//   node tools/texts.js <region> <lang>   only those without a translation in i18n/<lang>/
// states: id, name, short label, dates -> names: { id: ['full name', 'short label'] }
// texts:  by kind, each source string once -> text: { 'source string': 'translation' }
//         A leading date ("1851年1月11日: ") is cut off here and written by the page: translate the rest only.
// shared: names, titles, temple, posthumous and era names used by rulers of several states. Where one of them is
//         read differently (建武: Jianwu in China, Kenmu in Japan), add it as 'who|source string', who as listed.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const LANGS = ['zh-Hans', 'zh-Hant', 'en', 'de', 'fr', 'es', 'ru', 'ar'];
const chinese = s => /[\u3400-\u9fff]/.test(s);
// source texts are Chinese or English, whatever the region (sources and islands are shared by all maps)
const needs = (s, lang, region) => region === 'china' && lang === 'zh-Hans' ? false : chinese(s) ? lang !== 'zh-Hans' : lang !== 'en' && /[A-Za-z]{2}/.test(s);

// a fresh js/i18n.js holding one language's files for this region
function dictionary(REGION, lang) {
  const run = f => fs.existsSync(path.join(root, f)) && (0, eval)(fs.readFileSync(path.join(root, f), 'utf8'));
  run('js/i18n.js');
  window.I18N.lang = lang;
  run(`i18n/${lang}/ui.js`);
  window.I18N.files(REGION, lang).forEach(run);
  return window.I18N;
}
const who = e => e.ln || [].concat(e.y)[0];

function texts({ REGION, ISLANDS, POLITIES, EMPERORS, SOURCES }) {
  const out = {}, seen = new Set(), I = window.I18N;
  const add = (kind, s) => {
    const d = s && I.dated(s); if (d) s = d.rest;
    if (s && !seen.has(s) && (chinese(s) || /[A-Za-z]{2}/.test(s))) { seen.add(s); (out[kind] = out[kind] || []).push(s); }
  };
  REGION.eras.forEach(e => add('eras', e[3]));
  const here = new Set(POLITIES.map(p => p.id));                      // several maps share the ruler files: only those whose state is on this map
  EMPERORS = EMPERORS.filter(e => [].concat(e.y).some(y => here.has(y)));
  for (const e of EMPERORS) {
    add('rulerTitle', e.t); add('rulerName', e.n); add('templeName', e.tm); add('posthumousName', e.sh);
    (e.e || []).forEach(x => add('eraName', x[0]));
  }
  for (const p of POLITIES) { add('capital', p.cap); add('founder', p.fdr); add('ending', p.lr); (p.pop || []).forEach(x => add('population', x[1])); add('stateNote', p.note); }
  POLITIES.forEach(p => p.frames.forEach(f => (f.note || '').split('\n').forEach(x => add('borderNote', x))));
  EMPERORS.forEach(e => add('rulerNote', e.note));
  // only islands whose holders are on this map are ever named on it
  const ids = new Set(POLITIES.map(p => p.id));
  for (const i of Object.values(ISLANDS)) for (const h of i.held) if (ids.has(h.y)) { add('islandName', i.n); add('islandNote', h.note); }
  SOURCES.forEach(s => { add('source', s.zh); add('sourceDetail', s.detail); });
  (REGION.notes || (REGION.id === 'china' ? window.SOURCE_NOTES : [])).forEach(s => add('accuracyNote', s));
  return out;
}

// states, texts and interface keys without a translation
function gaps(data, lang) {
  const keys = dictionary(data.REGION, 'zh-Hans').keys(), I = dictionary(data.REGION, lang), all = texts(data), out = {};
  for (const k in all) { const l = all[k].filter(s => needs(s, lang, data.REGION.id) && !I.has('text', s)); if (l.length) out[k] = l; }
  return { states: data.POLITIES.filter(p => needs(p.n, lang, data.REGION.id) && !I.has('names', p.id)), texts: out, keys: keys.filter(k => !I.has('ui', k)) };
}
module.exports = { gaps, LANGS };

if (require.main === module) {
  const lang = process.argv[3], data = require('./load').load(), { POLITIES, EMPERORS, REGION } = data;
  if (lang && !LANGS.includes(lang)) { console.error('no such language: ' + lang); process.exit(1); }
  const I = dictionary(REGION, lang || 'none'), g = lang ? gaps(data, lang) : { states: POLITIES, texts: texts(data), keys: [] };
  const uses = {};
  for (const e of EMPERORS) for (const s of [e.n, e.t, e.tm, e.sh, ...(e.e || []).map(x => x[0])]) if (s) {
    const u = uses[s] = uses[s] || {}; (u[who(e)] = u[who(e)] || []).push(e.t);
  }
  const year = t => t < 0 ? `${-Math.floor(t)} BCE` : String(Math.floor(t) || 1);
  const rows = l => '[\n' + l.map(v => '  ' + JSON.stringify(v)).join(',\n') + '\n ]';
  console.log(`{"region":"${REGION.id}","lang":${JSON.stringify(lang || null)},\n"states":` +
    rows(g.states.map(p => ({ id: p.id, name: p.n, short: p.abbr, from: year(p.f), to: year(p.t) }))) +
    ',\n"texts":{\n' + Object.entries(g.texts).map(([k, l]) => ` "${k}":${rows(l)}`).join(',\n') + '\n},\n"shared":{\n' +
    Object.entries(uses).filter(([s, u]) => Object.keys(u).length > 1).map(([s, u]) => ` ${JSON.stringify(s)}:${JSON.stringify(Object.fromEntries(Object.entries(u).map(([k, v]) => [k, [...new Set(v)].join(', ')])))}`).join(',\n') + '\n}}');
}
