// Shared by the check scripts: loads a region's page data and border engine into node (no browser),
// and splits work over the processor's cores.
const fs = require('fs'), path = require('path'), os = require('os');
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const root = path.join(__dirname, '..');

// the region named on the command line (node tools/check.js europe --all), china if none
const region = process.argv.slice(2).find(a => !a.startsWith('-')) || 'china';
if (!/^(china|mideast|europe|india|africa|latam)$/.test(region)) { console.error('no such region: ' + region); process.exit(1); }

exports.load = () => {
  const run = f => (0, eval)(fs.readFileSync(path.join(root, f), 'utf8'));
  global.window = global;                               // the data files use both window.X and plain X
  run('regions/' + region + '.js');
  [...window.REGION.scripts, 'js/borders.js'].forEach(run);
  if (window.WORLD) window.WORLD.all(root);              // the browser loads the world data era by era, here all of it
  const { REGION, BASEMAP, ISLANDS = {}, POLITIES, EMPERORS = [], SOURCES } = window;
  const engine = window.Borders(REGION, BASEMAP, ISLANDS);
  // every moment anything on the map changes
  const dates = [...new Set([...POLITIES.flatMap(p => p.frames), ...Object.values(ISLANDS).flatMap(i => i.held)]
    .flatMap(f => [f.f, f.t]))].sort((a, b) => a - b);
  // cellsOnly: who holds which grid cell, without outlines and labels (quicker)
  const at = (t, cellsOnly) => { const items = engine.activeAt(POLITIES, t); return { items, stripes: items.length ? engine.refineItems(items, cellsOnly) : [] }; };
  return { root, REGION, BASEMAP, ISLANDS, POLITIES, EMPERORS, SOURCES, engine, dates, at };
};

// Runs work(job) for every job in up to 4 threads (or WHEEL_THREADS); results come back in the order of the jobs.
// Call it at the top level of a script: the threads run the same file again.
exports.spread = async (jobs, work) => {
  if (!isMainThread) { parentPort.postMessage(workerData.map(([i, job]) => [i, work(job)])); return new Promise(() => {}); }
  const n = Number(process.env.WHEEL_THREADS) || Math.min(4, Math.max(1, os.cpus().length - 1)), out = [];
  await Promise.all(Array.from({ length: n }, (_, k) => new Promise((done, fail) => {
    const w = new Worker(process.argv[1], { argv: process.argv.slice(2), workerData: jobs.map((j, i) => [i, j]).filter(([i]) => i % n === k) });
    w.on('message', r => { r.forEach(([i, v]) => { out[i] = v; }); done(); });
    w.on('error', fail);
  })));
  return out;
};
