/**
 * Servidor estático mínimo para testes locais.
 * Aplica os mesmos cabeçalhos de segurança do arquivo _headers (bloco "/*"),
 * então os testes validam a página exatamente como em produção.
 * Uso: node tests/serve.cjs [porta]
 */
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png',
  '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8',
};
const PUBLIC = /^\/(index\.html|favicon\.svg|site\.webmanifest|robots\.txt|assets\/(css|js|img|fonts)\/[\w.-]+)$/;

function readHeaders() {
  const text = fs.readFileSync(path.join(ROOT, '_headers'), 'utf8');
  const block = text.split(/^\/assets\/\*/m)[0];
  const out = {};
  for (const line of block.split('\n')) {
    const m = line.match(/^ {2}([A-Za-z-]+): (.*)$/);
    if (m) out[m[1]] = m[2];
  }
  return out;
}

function createServer() {
  const headers = readHeaders();
  return http.createServer((req, res) => {
    let pathname;
    try { pathname = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { pathname = ''; }
    if (pathname === '/') pathname = '/index.html';
    for (const [k, v] of Object.entries(headers)) res.setHeader(k, v);
    // só serve arquivos públicos conhecidos (bloqueia ../, .git, tests, etc.)
    if (!PUBLIC.test(pathname) || req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(404, { 'content-type': 'text/plain' }); return res.end('404');
    }
    const file = path.join(ROOT, pathname);
    fs.readFile(file, (err, buf) => {
      if (err) { res.writeHead(404, { 'content-type': 'text/plain' }); return res.end('404'); }
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
      res.end(req.method === 'HEAD' ? undefined : buf);
    });
  });
}

module.exports = { createServer };

if (require.main === module) {
  const port = Number(process.argv[2]) || 4173;
  createServer().listen(port, '127.0.0.1', () => console.log(`http://127.0.0.1:${port}`));
}
