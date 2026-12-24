// Builds data/units/*.js: outlines used as building blocks for shapes (a frame may say u:['kai','shinano']
// instead of listing points). All units of a file lie on one 0.15° grid, so they join without seams.
//   node tools/units.js <folder with Natural Earth 1:10m files>
// Needs ne_10m_admin_1_states_provinces.geojson and ne_10m_admin_0_disputed_areas.geojson (public domain),
// https://github.com/nvkelso/natural-earth-vector
//   japan.js   the old provinces: modern prefectures, divided by the nearest town where one prefecture
//              held several provinces. A line inside a prefecture is good to about 15 km.
//              Mutsu and Dewa are cut into the lordships of the 16th century.
//   modern.js  China by province and its neighbours by country, for borders since the 18th century
//   node tools/units.js <folder with geoBoundaries-CHN-ADM2_simplified.geojson> districts
//   districts.js  the provinces of modern.js divided among their main towns along county lines (tools/districts.js),
//              for borders of 1840-1951. County outlines: geoBoundaries, public domain (PDDL),
//              https://www.geoboundaries.org/api/current/gbOpen/CHN/ADM2/
const fs = require('fs'), path = require('path');
const { load } = require('./load'), { REGION, engine } = load();
const { lon, lat, cell, nx, ny } = REGION.grid, dir = process.argv[2];

// prefecture: one unit, or { unit: [lon,lat, lon,lat, ...] towns }
const JAPAN = {
Aomori: { tsugaru: [140.47,40.6, 140.3,40.78, 140.45,41.05, 140.74,40.82, 140.0,40.65], nukanobu: [141.49,40.51, 141.15,40.87, 141.18,41.29, 141.25,40.37, 140.95,41.3, 141.22,40.61] },
Iwate: { nanbu: [141.15,39.7, 141.27,40.27, 141.77,40.19, 141.95,39.64, 141.0,39.95, 141.16,39.55, 141.8,40.0], isawa: [141.13,39.13, 141.13,38.93, 141.12,39.29, 141.53,39.33, 141.71,39.08, 141.88,39.27] },
Miyagi: { osaki: [140.95,38.58, 141.3,38.43, 141.02,38.73, 141.57,38.9, 141.19,38.7], sendai: [140.87,38.27, 140.62,38.0, 140.77,37.95, 140.88,38.1, 141.02,38.32] },
Akita: { akita: [140.1,39.72, 140.02,40.21, 140.56,40.27, 140.79,40.2, 140.37,40.23, 139.85,39.9], senboku: [140.48,39.45, 140.55,39.31, 140.5,39.16, 140.05,39.39, 140.56,39.6, 140.73,39.7] },
Yamagata: { shonai: [139.83,38.73, 139.84,38.91, 139.6,38.55, 139.9,39.05], mogami: [140.34,38.25, 140.37,38.36, 140.3,38.76, 140.27,38.15, 140.39,38.48], okitama: [140.12,37.92, 140.1,38.06, 139.75,38.05, 140.27,38.0] },
Fukushima: { aizu: [139.93,37.49, 139.87,37.65, 139.77,37.2, 139.32,37.35, 140.11,37.56, 139.55,37.45], nakadori: [140.47,37.76, 140.43,37.59, 140.36,37.4, 140.21,37.13, 140.37,37.28, 140.56,37.82], hamadori: [140.96,37.64, 140.92,37.79, 140.89,37.05, 141.0,37.4, 140.98,37.22, 140.75,37.2] },
Ibaraki: { hitachi: [140.47,36.37, 140.65,36.6, 140.71,36.8, 140.2,36.08, 140.29,36.2, 140.1,36.31, 140.64,35.97, 139.98,36.3, 140.37,36.54, 140.35,36.77], shimosa: [139.7,36.18, 139.97,36.02, 140.07,35.91, 139.88,36.12] },
Tochigi: 'shimotsuke', Gunma: 'kozuke', Saitama: 'musashi', Tokyo: 'musashi',
Kanagawa: { musashi: [139.64,35.45, 139.7,35.53, 139.6,35.55], sagami: [139.16,35.26, 139.55,35.32, 139.36,35.44, 139.67,35.25, 139.35,35.33] },
Chiba: { shimosa: [140.12,35.6, 140.23,35.72, 139.93,35.72, 140.83,35.73, 140.5,35.9, 140.32,35.78, 139.9,35.95], kazusa: [139.93,35.38, 140.3,35.55, 140.32,35.43, 140.24,35.25, 139.82,35.32], awa: [139.87,34.99, 140.1,35.11, 139.86,35.1] },
Yamanashi: 'kai', Nagano: 'shinano', Niigata: 'echigo', Toyama: 'etchu',
Ishikawa: { kaga: [136.65,36.56, 136.45,36.4, 136.6,36.2], noto: [136.97,37.04, 136.9,37.39, 137.26,37.44, 136.78,36.9, 136.73,37.15] },
Fukui: { echizen: [136.22,36.06, 136.5,35.98, 136.17,35.9, 136.07,35.65, 136.23,36.21], wakasa: [135.75,35.5, 135.55,35.48, 135.9,35.6] },
Shizuoka: { izu: [138.95,35.04, 139.1,35.1, 138.95,34.68, 139.1,34.97, 138.78,34.75], suruga: [138.38,34.97, 138.68,35.16, 138.86,35.1, 138.92,35.31, 138.26,34.87, 138.35,35.3], totomi: [137.73,34.71, 138.01,34.77, 137.86,34.86, 138.12,34.75, 138.18,34.83, 137.8,35.05, 138.05,35.1] },
Aichi: { owari: [136.9,35.18, 136.8,35.3, 136.95,35.38, 137.08,35.22, 136.84,34.89, 136.93,34.9], mikawa: [137.17,34.95, 137.15,35.08, 137.0,34.99, 137.39,34.77, 137.05,34.87, 137.32,35.13, 137.57,35.1] },
Gifu: { mino: [136.76,35.42, 136.61,35.36, 137.13,35.33, 137.5,35.49, 136.92,35.75, 137.25,35.53, 136.6,35.6], hida: [137.25,36.14, 137.19,36.24, 137.25,35.81, 136.9,36.25, 137.3,36.33] },
Mie: { ise: [136.62,34.97, 136.51,34.72, 136.53,34.58, 136.71,34.49, 136.68,35.06, 136.35,34.45], iga: [136.13,34.77, 136.11,34.63], shima: [136.84,34.48, 136.83,34.33], kii: [136.2,34.07, 136.1,33.89, 136.34,34.21] },
Shiga: { omikita: [136.27,35.38, 136.26,35.51, 136.03,35.35], omiminami: [136.06,35.13, 135.86,35.0, 136.17,34.97, 136.2,35.11, 136.25,35.27] },
Kyoto: { yamashiro: [135.77,35.01, 135.8,34.88, 135.81,34.74], tanba: [135.57,35.01, 135.47,35.1, 135.13,35.3, 135.26,35.3, 135.55,35.25], tango: [135.2,35.54, 135.06,35.62, 135.33,35.47] },
Osaka: { settsu: [135.5,34.69, 135.62,34.85, 135.47,34.82], kawachi: [135.6,34.63, 135.57,34.45, 135.65,34.81], izumi: [135.47,34.55, 135.37,34.46, 135.31,34.41] },
Hyogo: { settsu: [135.19,34.69, 135.35,34.75, 135.22,34.89], tanba: [135.22,35.07, 135.04,35.18], harima: [134.69,34.82, 134.99,34.65, 134.84,34.76, 134.39,34.75, 134.54,35.0, 134.97,34.93], tajima: [134.82,35.54, 134.87,35.46, 134.85,35.3, 134.45,35.62], awaji: [134.9,34.34, 134.8,34.29, 134.98,34.55] },
Nara: 'yamato', Wakayama: 'kii', Tottori: { inaba: [134.23,35.5, 134.23,35.26, 134.05,35.5], hoki: [133.82,35.43, 133.33,35.43, 133.4,35.2, 133.7,35.5] },
Shimane: { izumo: [133.05,35.47, 132.75,35.37, 132.9,35.3, 133.25,35.43, 133.09,35.19], iwami: [132.44,35.19, 132.08,34.9, 131.85,34.68, 131.77,34.47, 132.22,35.01, 132.5,34.9], oki: [133.3,36.25, 133.05,36.1] },
Okayama: { bizen: [133.93,34.66, 134.19,34.74, 133.95,34.49, 134.1,34.83], bitchu: [133.77,34.6, 133.62,34.79, 133.46,34.98, 133.5,34.52], mimasaka: [134.0,35.07, 133.75,35.08, 134.15,35.01, 133.7,35.2] },
Hiroshima: { bingo: [133.36,34.49, 133.2,34.41, 132.85,34.8, 133.02,34.86, 133.25,34.63], aki: [132.46,34.4, 132.74,34.43, 132.56,34.23, 132.7,34.65, 132.32,34.65, 132.22,34.35] },
Yamaguchi: { suo: [131.47,34.18, 131.57,34.05, 132.22,34.17, 131.81,34.05, 132.1,33.96], nagato: [130.94,33.95, 131.4,34.41, 131.18,34.0, 131.18,34.37, 131.25,34.0] },
Tokushima: 'awa_s', Kagawa: 'sanuki', Ehime: 'iyo', Kochi: 'tosa',
Fukuoka: { chikuzen: [130.4,33.59, 130.52,33.51, 130.69,33.65, 130.71,33.86, 130.67,33.42], chikugo: [130.51,33.32, 130.41,33.16, 130.45,33.03, 130.6,33.21], buzen: [130.88,33.88, 130.98,33.73, 130.8,33.64, 131.13,33.61] },
Oita: { buzen: [131.19,33.6, 131.35,33.53, 131.1,33.47], bungo: [131.61,33.24, 131.5,33.28, 130.94,33.32, 131.4,32.97, 131.9,32.96, 131.7,33.56, 131.23,33.28] },
Saga: 'hizen', Nagasaki: 'hizen', Kumamoto: 'higo', Miyazaki: 'hyuga',
Kagoshima: { satsuma: [130.55,31.6, 130.3,31.82, 130.2,32.02, 130.3,31.27, 130.6,32.05, 130.32,31.4, 130.63,31.25], osumi: [130.77,31.74, 130.85,31.38, 130.72,31.92, 130.8,31.2], hyuga: [131.1,31.48, 131.02,31.65] },
Hokkaido: { wajinchi: [140.11,41.43, 140.13,41.87, 140.6,41.75, 140.45,41.6, 140.02,41.6], ezo: [140.74,42.1, 140.3,42.45, 140.6,42.25, 141.35,43.06, 142.37,43.77, 144.38,42.98, 141.68,45.4, 144.27,44.02, 143.2,42.9, 142.0,42.3, 145.58,43.33, 140.0,42.2] }
};

// the same for the mainland; the key is "country code + name", or the country code alone
const MODERN = {
'CHN Xinjiang': 'xinjiang', 'CHN Tibet': 'xizang', 'CHN Gansu': 'gansu', 'CHN Qinghai': 'qinghai', 'CHN Ningxia': 'ningxia', 'CHN Shaanxi': 'shaanxi', 'CHN Shanxi': 'shanxi',
'CHN Inner Mongolia': { mengdong: [119.77,49.21, 122.05,46.08, 122.24,43.65, 118.89,42.26, 119.4,43.97, 117.43,49.6, 123.7,50.6], mengxi: [116.05,43.93, 115.0,42.24, 113.1,41.03, 111.75,40.84, 109.84,40.66, 106.8,39.66, 101.07,41.95, 111.98,43.65, 117.0,45.5, 107.4,40.75] },
'CHN Hebei': { rehe: [117.95,40.97, 117.75,41.95, 118.7,41.0, 117.33,40.94], hebei: [114.9,40.8, 114.7,41.85, 118.2,39.63, 119.6,39.93, 117.96,40.19, 114.5,38.04, 116.6,41.2, 116.4,39.9] },
'CHN Beijing': 'hebei', 'CHN Tianjin': 'hebei', 'CHN Shandong': 'shandong', 'CHN Henan': 'henan', 'CHN Hubei': 'hubei', 'CHN Hunan': 'hunan', 'CHN Anhui': 'anhui', 'CHN Jiangsu': 'jiangsu', 'CHN Shanghai': 'jiangsu', 'CHN Zhejiang': 'zhejiang', 'CHN Fujian': 'fujian', 'CHN Jiangxi': 'jiangxi',
'CHN Guangdong': 'guangdong', 'CHN Guangxi': 'guangxi', 'CHN Guizhou': 'guizhou', 'CHN Yunnan': 'yunnan',
'CHN Sichuan': { sichuan: [104.07,30.67, 105.4,28.9, 104.6,28.8, 106.1,30.8, 103.0,30.0, 105.8,32.4, 102.27,27.9, 103.8,29.6, 107.5,31.2, 103.7,31.5, 104.7,31.5], chuanxi: [100.0,31.6, 101.96,30.05, 99.1,30.0, 98.6,32.9, 100.3,29.0, 102.2,31.9, 101.7,32.9, 102.5,32.8] },
'CHN Chongqing': 'sichuan', 'CHN Heilongjiang': 'heilongjiang', 'CHN Jilin': 'jilin', 'CHN Liaoning': 'liaoning', 'HKG': 'hongkong', 'MAC': 'hongkong',
'MNG': 'mongolia', 'RUS Tuva Republic': 'tuva', 'RUS Amur': 'amur', 'RUS Jewish': 'amur', 'RUS Primorsky Krai': 'ussuri',
'RUS Khabarovsk Krai': { amur: [137.0,50.55, 140.73,53.14, 135.3,54.7, 133.0,51.12, 135.17,49.25, 136.0,49.9, 138.1,51.6, 137.5,53.5], ussuri: [135.07,48.35, 140.25,49.09, 136.57,49.4, 140.78,51.4, 137.6,50.2, 139.3,51.3, 135.9,47.7, 138.5,48.5] },
'RUS': 'russia', 'KAZ': 'CA', 'KGZ': 'CA', 'TJK': 'CA', 'UZB': 'centralasia', 'TKM': 'centralasia',
'IND Arunachal Pradesh': 'arunachal', 'IND': 'india', 'NPL': 'nepal', 'BTN': 'bhutan', 'PHL': 'philippines', 'PRK': 'dprk', 'KOR': 'rok',
'VNM': { vietnamn: [105.85,21.03, 106.68,20.85, 105.68,18.67, 103.97,22.48, 103.02,21.39, 106.6,17.47, 107.95,21.52, 105.9,18.34], vietnams: [107.6,16.46, 108.2,16.05, 106.7,10.78, 109.2,12.24, 108.05,12.67, 105.1,10.0, 107.1,16.8, 108.0,13.98] }
};
// the far side of Lake Balkhash and the Pamirs, inside the Qing border of 1759, and the rest
const CA = { yili: [76.9,43.25, 80.0,44.16, 78.4,45.0, 78.4,42.5, 76.0,41.43, 84.87,47.47, 80.4,47.6, 81.6,47.1, 74.6,42.87, 73.97,38.17, 73.26,37.75], centralasia: [74.98,47.3, 71.37,42.9, 72.8,40.5, 80.25,50.4, 82.6,49.95, 71.55,37.49, 73.1,49.8, 73.0,41.2, 69.6,42.3, 77.0,52.3, 82.0,48.9, 72.0,39.5] };

const read = f => JSON.parse(fs.readFileSync(path.join(dir, f + '.geojson'), 'utf8')).features;
const near = (l, x, y) => { let b = 1e9; for (let i = 0; i < l.length; i += 2) b = Math.min(b, Math.hypot((l[i] - x) * 0.82, l[i + 1] - y)); return b; };
const pick = (rule, x, y) => typeof rule === 'string' ? rule : Object.keys(rule).reduce((a, k) => near(rule[k], x, y) < near(rule[a], x, y) ? k : a);
const at = c => [lon + (c % nx + 0.5) * cell, lat + (Math.floor(c / nx) + 0.5) * cell];
// every grid cell whose centre lies in the shape (even-odd rule)
function scan(g, mark) {
  const rings = (g.type === 'Polygon' ? [g.coordinates] : g.coordinates).flat();
  const rows = {};
  for (const r of rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [x0, y0] = r[j], [x1, y1] = r[i], a = Math.ceil((Math.min(y0, y1) - lat) / cell - 0.5), b = Math.ceil((Math.max(y0, y1) - lat) / cell - 0.5);
    for (let gy = Math.max(0, a); gy < Math.min(ny, b); gy++) (rows[gy] = rows[gy] || []).push(x0 + (lat + (gy + 0.5) * cell - y0) / (y1 - y0) * (x1 - x0));
  }
  for (const gy in rows) { const xs = rows[gy].sort((a, b) => a - b); for (let k = 0; k + 1 < xs.length; k += 2) for (let gx = Math.max(0, Math.ceil((xs[k] - lon) / cell - 0.5)); gx <= Math.min(nx - 1, Math.floor((xs[k + 1] - lon) / cell - 0.5)); gx++) mark(gy * nx + gx); }
}
// the map's coast (1:50m) and these outlines (1:10m) differ a little: land left over joins its nearest neighbour
function fillCoast(owner, steps) {
  for (let s = 0; s < steps; s++) {
    const add = [];
    for (let c = nx; c < nx * (ny - 1); c++) if (!owner[c] && engine.isLand(c)) { const n = [1, -1, nx, -nx, nx + 1, nx - 1, -nx + 1, -nx - 1].map(d => owner[c + d]).find(v => v && v !== '-'); if (n) add.push([c, n]); }
    add.forEach(([c, n]) => { owner[c] = n; });
  }
}
function write(name, head, owner, tail = '', source = 'Natural Earth 1:10m') {
  const cells = {};
  owner.forEach((id, c) => { if (id && id !== '-') (cells[id] = cells[id] || []).push(c); });
  const lines = Object.keys(cells).sort().map(id => {
    const m = new Uint8Array(nx * ny); cells[id].forEach(c => { m[c] = 1; });
    return `${id}:${JSON.stringify(engine.traceMask(m).map(r => r.map(p => p.map(v => +v.toFixed(2)))))}`;
  });
  const out = path.join(__dirname, '../data/units', name + '.js');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, `// ${head}\n// 由 tools/units.js 生成 (${source}, 公有领域), 勿手工修改。用法: 疆界帧写 u:['单元', …] 代替 ps\nwindow.UNITS=Object.assign(window.UNITS||{},{\n${lines.join(',\n')}\n});\n${tail}`);
  console.log(name, lines.length, 'units,', Math.round(fs.statSync(out).size / 1024), 'KB:', Object.entries(cells).map(([k, v]) => k + ' ' + v.length).join(', '));
}

if (process.argv[3] === 'districts') {
  const towns = require('./districts'), names = Object.values(towns).flatMap(Object.keys);
  // units share one namespace: a district must not take the name of a province, a Japanese province or another district
  const older = f => (new Function('window', fs.readFileSync(path.join(__dirname, '../data/units', f + '.js'), 'utf8') + ';return window.UNITS'))({});
  const units = older('modern'), taken = Object.keys({ ...units, ...older('japan') }), clash = names.filter((d, i) => taken.includes(d) || names.indexOf(d) !== i);
  if (clash.length) throw Error('names already in use: ' + clash);
  const province = [], county = [], home = [], owner = new Array(nx * ny);
  for (const p in towns) for (const r of units[p]) scan({ type: 'Polygon', coordinates: [r] }, c => { province[c] = province[c] === p ? undefined : p; });
  read('geoBoundaries-CHN-ADM2_simplified').forEach((f, i) => {
    let x = 0, y = 0, n = 0;
    scan(f.geometry, c => { county[c] = i; const q = at(c); x += q[0]; y += q[1]; n++; });
    if (n) home[i] = [x / n, y / n];
  });
  // a cell goes with its county when the county's middle lies in the same province, otherwise with the nearest town
  province.forEach((p, c) => {
    const q = home[county[c]], same = q && province[Math.floor((q[1] - lat) / cell) * nx + Math.floor((q[0] - lon) / cell)] === p;
    if (p) owner[c] = pick(towns[p], ...(same ? q : at(c)));
  });
  const lost = names.filter(d => !owner.includes(d));
  if (lost.length) throw Error('towns without land: ' + lost);
  write('districts', '1840-1951年疆界用: 各省按主要城镇再分, 界线循县界 (tools/districts.js)', owner,
    `// 省 → 所辖各区\nwindow.DISTRICTS=${JSON.stringify(Object.fromEntries(Object.entries(towns).map(([p, t]) => [p, Object.keys(t)])))};\n`, 'geoBoundaries');
  process.exit();
}
const all = read('ne_10m_admin_1_states_provinces').map(f => ({ a: f.properties.adm0_a3, n: (f.properties.name_en || f.properties.name || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ Prefecture$/, ''), g: f.geometry }));
const japan = new Array(nx * ny), modern = new Array(nx * ny);
for (const f of all) {
  if (f.a === 'JPN') { if (JAPAN[f.n]) scan(f.g, c => { if (engine.isLand(c)) japan[c] = pick(JAPAN[f.n], ...at(c)); }); continue; }
  const rule = MODERN[f.a + ' ' + f.n] || MODERN[f.a];
  // countries not on the map yet are marked '-', so that fillCoast does not hand their land to a neighbour
  scan(f.g, c => { if (engine.isLand(c)) modern[c] = rule ? pick(rule === 'CA' ? CA : rule, ...at(c)) : '-'; });
}
for (const f of read('ne_10m_admin_0_disputed_areas')) if ((f.properties.BRK_NAME || f.properties.NAME) === 'Aksai Chin') scan(f.geometry, c => { modern[c] = 'aksaichin'; });
fillCoast(japan, 2);
japan.forEach((v, c) => { if (v) modern[c] = '-'; });
fillCoast(modern, 2);
write('japan', '日本令制国; 陆奥、出羽按16世纪领主范围细分', japan);
write('modern', '近现代: 中国分省, 邻国分国; 亚克赛钦、藏南另列', modern);
