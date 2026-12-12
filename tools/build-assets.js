// Regenerasi aset: node tools/build-assets.js   (butuh: npm i playwright; server statis otomatis)
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..');
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json' };
const srv = http.createServer((q, r) => {
  const f = path.join(root, decodeURIComponent(q.url.split('?')[0]));
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); r.end(d); } });
}).listen(0, async () => {
  const port = srv.address().port;
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const p = await b.newPage();
  p.on('pageerror', e => console.error('PAGEERR', e.message));
  await p.goto(`http://localhost:${port}/tools/export-models.html`);
  await p.waitForFunction('window.ready === true');
  const all = await p.evaluate('window.exportAll()');
  const keys = Object.keys(all).sort();
  for (const k of keys) {
    const f = path.join(root, 'assets/models', k + '.glb');
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, Buffer.from(all[k], 'base64'));
  }
  fs.writeFileSync(path.join(root, 'assets/models/available.json'), JSON.stringify(keys, null, 1));
  console.log('Model dibuat:', keys.length);
  await b.close(); srv.close();
});
