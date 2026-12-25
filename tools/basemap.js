// Builds data/basemap/<region>.js from Natural Earth (public domain).
//   node tools/basemap.js <region> <folder with the .geojson files>
// Needs ne_50m_land, ne_50m_lakes, ne_50m_rivers_lake_centerlines and ne_10m_land from
// https://github.com/nvkelso/natural-earth-vector (folder geojson). Not for the China map, whose file is older.
// - land: 1:50m coast cut to the grid of regions/<region>.js, with the islands that fill two cells or more. Border shapes colour it.
// - islands: tools/islands.js adds them at 1:10m, first those named in data/islands.js, then small ones that follow
//   the nearest coast; this script then drops the smallest and thins the outlines to keep the file small.
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const [region, folder] = process.argv.slice(2), root = path.join(__dirname, '..'), file = path.join(root, `data/basemap/${region}.js`);
if (!folder || region === 'china') { console.log(fs.readFileSync(__filename, 'utf8').split('\nconst')[0]); process.exit(1); }
global.window = {};
for (const f of [`regions/${region}.js`, 'data/islands.js']) (0, eval)(fs.readFileSync(path.join(root, f), 'utf8'));
const { REGION: { grid: G, view: V }, ISLANDS } = window;
const SMALL = 25, TOL = 0.01;                           // km², degrees
const box = [G.lon, G.lat, G.lon + G.nx * G.cell, G.lat + G.ny * G.cell];

const area = r => r.reduce((s, [x, y], i) => { const p = r[(i || r.length) - 1]; return s + p[0] * y - x * p[1]; }, 0) / 2;
const km2 = r => Math.abs(area(r)) * 111.2 ** 2 * Math.cos(r[0][1] * Math.PI / 180);
// Sutherland-Hodgman: cuts a ring to the grid
const clip = r => [[0, box[0], 1], [1, box[1], 1], [0, box[2], -1], [1, box[3], -1]].reduce((q, [k, v, s]) => q.flatMap((p, i) => {
  const a = q[(i || q.length) - 1], ia = s * (a[k] - v) >= 0, ib = s * (p[k] - v) >= 0, t = (v - a[k]) / (p[k] - a[k]);
  return [...(ia !== ib ? [[a[0] + t * (p[0] - a[0]), a[1] + t * (p[1] - a[1])]] : []), ...(ib ? [p] : [])];
}), r);
// Douglas-Peucker on a line; a ring is split at the point farthest from its start
function thin(p, tol) {
  const keep = new Uint8Array(p.length), todo = [[0, p.length - 1]]; keep[0] = keep[p.length - 1] = 1;
  while (todo.length) {
    const [a, b] = todo.pop(), dx = p[b][0] - p[a][0], dy = p[b][1] - p[a][1], l = dx * dx + dy * dy || 1e-12;
    let worst = tol, at = 0;
    for (let i = a + 1; i < b; i++) {
      const u = Math.max(0, Math.min(1, ((p[i][0] - p[a][0]) * dx + (p[i][1] - p[a][1]) * dy) / l));
      const d = Math.hypot(p[i][0] - p[a][0] - u * dx, p[i][1] - p[a][1] - u * dy);
      if (d > worst) { worst = d; at = i; }
    }
    if (at) { keep[at] = 1; todo.push([a, at], [at, b]); }
  }
  return p.filter((_, i) => keep[i]).map(q => q.map(v => +v.toFixed(3)));
}
const ring = (r, tol) => thin([...r, r[0]], tol).slice(0, -1);
const features = n => JSON.parse(fs.readFileSync(path.join(folder, n + '.geojson'), 'utf8')).features.filter(f => f.geometry);
const polygons = n => features(n).flatMap(f => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).flat())
  .map(r => clip(r.slice(0, -1))).filter(r => r.length > 2);
// how many cells of the grid have their centre in the ring
const cells = r => {
  let n = 0;
  for (let y = 0; y < G.ny; y++) {
    const c = G.lat + (y + 0.5) * G.cell, xs = r.flatMap(([x1, y1], i) => { const [x0, y0] = r[(i || r.length) - 1]; return (y1 > c) !== (y0 > c) ? [x0 + (x1 - x0) * (c - y0) / (y1 - y0)] : []; }).sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) n += Math.max(0, Math.floor((xs[k + 1] - G.lon) / G.cell - 0.5) - Math.ceil((xs[k] - G.lon) / G.cell - 0.5) + 1);
  }
  return n;
};
const named = Object.values(ISLANDS).filter(i => i.box).map(i => i.box);
const isNamed = r => named.some(b => r.every(([x, y]) => x > b[0] - 0.1 && y > b[1] - 0.1 && x < b[2] + 0.1 && y < b[3] + 0.1));

const land = polygons('ne_50m_land').filter(r => cells(r) > 1 || isNamed(r)).map(r => ring(r, TOL)).filter(r => r.length > 3);
const lakes = polygons('ne_50m_lakes').filter(r => km2(r) >= 400).map(r => ring(r, TOL)).filter(r => r.length > 3);
const rivers = features('ne_50m_rivers_lake_centerlines').filter(f => f.properties.scalerank <= 6).flatMap(f =>
  (f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.coordinates).flatMap(l => {
    const runs = [[]];                                     // the parts of the line inside the grid
    for (const p of l) if (p[0] > box[0] && p[0] < box[2] && p[1] > box[1] && p[1] < box[3]) runs[runs.length - 1].push(p); else runs.push([]);
    return runs.filter(r => r.length > 1).map(r => ({ n: f.properties.name || '', p: thin(r, TOL) }));
  }));
const save = o => fs.writeFileSync(file, 'window.BASEMAP=' + JSON.stringify(o) + ';\n');
save({ land, islands: [], rivers, lakes });
execFileSync('node', [path.join(__dirname, 'islands.js'), region, folder], { stdio: 'inherit' });
(0, eval)(fs.readFileSync(file, 'utf8'));
const B = window.BASEMAP;
const inside = ([x, y]) => x > box[0] && x < box[2] && y > box[1] && y < box[3];
B.islands = B.islands.filter(i => i.id ? i.r.some(r => r.some(inside)) : i.r.some(r => km2(r) >= SMALL))
  // an islet that thinning leaves without an area goes, the rest of its island stays
  .map(i => ({ ...i, r: (i.id ? i.r : i.r.map(r => ring(r, TOL / 2))).filter(r => r.length > 2) })).filter(i => i.r.length);
save(B);
console.log(`${region}: ${B.land.length} coast rings, ${B.islands.length} islands, ${B.rivers.length} rivers, ${B.lakes.length} lakes, ${Math.round(fs.statSync(file).size / 1000)} kB`);
