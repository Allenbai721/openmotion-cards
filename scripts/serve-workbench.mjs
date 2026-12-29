/**
 * Zero-dependency local server for the openmotion-cards interactive Workbench.
 * Maps:
 *   /                -> workbench/index.html
 *   /registry.json   -> registry.json
 *   /tokens/*        -> tokens/*
 *   /qa-out/*        -> .qa-out/*
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const PORT = Number(process.env.PORT || 4180);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.wav': 'audio/wav',
};

function resolveSafePath(urlPath) {
  const clean = decodeURIComponent(urlPath.split('?')[0]);
  if (clean === '/' || clean === '/index.html') {
    return path.join(rootDir, 'workbench', 'index.html');
  }
  if (clean === '/registry.json') {
    return path.join(rootDir, 'registry.json');
  }
  if (clean.startsWith('/tokens/')) {
    return path.join(rootDir, clean.slice(1));
  }
  if (clean.startsWith('/qa-out/')) {
    return path.join(rootDir, '.qa-out', clean.slice('/qa-out/'.length));
  }
  return path.join(rootDir, 'workbench', clean.slice(1));
}

const server = http.createServer((req, res) => {
  const target = resolveSafePath(req.url || '/');
  if (!target.startsWith(rootDir) || !fs.existsSync(target) || fs.statSync(target).isDirectory()) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }
  const ext = path.extname(target).toLowerCase();
  const stat = fs.statSync(target);
  const range = req.headers.range;

  if (range && (ext === '.mp4' || ext === '.webm')) {
    const match = /bytes=(\d+)-(\d*)/.exec(range);
    const start = match ? parseInt(match[1], 10) : 0;
    const end = match && match[2] ? parseInt(match[2], 10) : stat.size - 1;
    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${stat.size}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': end - start + 1,
      'Content-Type': MIME[ext] || 'application/octet-stream',
    });
    fs.createReadStream(target, {start, end}).pipe(res);
    return;
  }

  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Content-Length': stat.size,
    'Cache-Control': 'no-cache',
  });
  fs.createReadStream(target).pipe(res);
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`openmotion-cards workbench running at http://127.0.0.1:${PORT}`);
});
