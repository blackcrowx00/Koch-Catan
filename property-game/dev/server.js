import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
const root = path.resolve(import.meta.dirname, '..');
http.createServer(async (req, res) => {
  let u = req.url.split('?')[0];
  if (u === '/') { res.writeHead(302, { location: '/dev/index.html' }); return res.end(); }
  const file = path.join(root, u);
  try {
    if (!file.startsWith(root + path.sep)) throw 0;
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': file.endsWith('.js') ? 'text/javascript' : file.endsWith('.jpg') ? 'image/jpeg' : 'text/html; charset=utf-8' });
    res.end(body);
  } catch { res.writeHead(404); res.end('Not found'); }
}).listen(8080, () => console.log('http://localhost:8080'));
