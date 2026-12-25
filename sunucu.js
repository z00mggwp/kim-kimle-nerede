// Yerelde denemek için küçük bir dosya sunucusu: npm start
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const kok = fileURLToPath(new URL('./public/', import.meta.url));
const tur = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const port = Number(process.env.PORT) || 8080;

createServer(async (istek, yanit) => {
  const yol = normalize(new URL(istek.url, 'http://x').pathname).replace(/^[/\\]+/, '') || 'index.html';
  try {
    const veri = await readFile(join(kok, yol));
    yanit.writeHead(200, { 'content-type': `${tur[extname(yol)] ?? 'application/octet-stream'}; charset=utf-8` });
    yanit.end(veri);
  } catch {
    yanit.writeHead(404).end('Yok');
  }
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`));
