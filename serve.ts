// Tiny static server for local play-testing: node serve.ts [port]
// Serves game/ at http://localhost:<port>/ with correct MIME types.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const root = join(import.meta.dirname, 'game');
const port = Number(process.argv[2] ?? 8901);
const mime: Record<string, string> = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json',
};

createServer(async (req, res) => {
  const path = normalize(join(root, req.url === '/' ? 'index.html' : req.url ?? ''));
  if (!path.startsWith(root)) { res.writeHead(403).end(); return; }
  try {
    const body = await readFile(path);
    res.writeHead(200, { 'content-type': mime[extname(path)] ?? 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404).end('not found');
  }
}).listen(port, () => console.log(`perihelion dev server: http://localhost:${port}/`));
