// Static files: client/ at /, shared/ at /shared/, and the parts of property-game/ a phone
// needs. Nothing else is reachable.
import fs from 'node:fs';
import path from 'node:path';

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
};

export function makeStaticHandler({ clientDir, sharedDir, propertyDir }) {
  const roots = [
    { prefix: '/shared/', dir: sharedDir },
    // Only the screen, the rules, and the config: not its tests, notes, or dev server.
    ...(propertyDir ? ['ui', 'engine'].map((d) => ({ prefix: `/property-game/${d}/`, dir: path.join(propertyDir, d) })) : []),
    ...(propertyDir ? [{ prefix: '/property-game/config.js', file: path.join(propertyDir, 'config.js') }] : []),
    { prefix: '/', dir: clientDir },
  ];

  return function serveStatic(req, res, pathname) {
    if (req.method !== 'GET' && req.method !== 'HEAD') return false;
    let decoded;
    try { decoded = decodeURIComponent(pathname); } catch { return false; }
    if (decoded.includes('\0')) return false;

    for (const { prefix, dir, file: only } of roots) {
      if (only ? decoded !== prefix : !decoded.startsWith(prefix)) continue;
      let rel = decoded.slice(prefix.length);
      if (rel === '' || rel.endsWith('/')) rel += 'index.html';
      const file = only || path.resolve(dir, rel);
      // Block path traversal out of the root.
      if (!only && file !== dir && !file.startsWith(dir + path.sep)) return false;
      let stat;
      try { stat = fs.statSync(file); } catch { return false; }
      if (!stat.isFile()) return false;
      const type = TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream';
      // no-store: browsers never reuse an old copy, so a reload always gets the current version.
      res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' });
      if (req.method === 'HEAD') { res.end(); return true; }
      fs.createReadStream(file).pipe(res);
      return true;
    }
    return false;
  };
}
