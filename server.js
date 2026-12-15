// Doces Delas – Natal | servidor sem dependências (Node 18+)
// Uso: ADMIN_PASSWORD="sua-senha" node server.js
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const UPLOADS = path.join(DATA_DIR, 'uploads');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const PUBLIC = path.join(__dirname, 'public');
const PASSWORD = process.env.ADMIN_PASSWORD || 'natal2026';
const SESSION_MS = 1000 * 60 * 60 * 12;

fs.mkdirSync(UPLOADS, { recursive: true });

if (PASSWORD === 'natal2026') {
  console.warn('\n⚠️  Usando a senha padrão "natal2026". Defina ADMIN_PASSWORD para trocar!\n');
}

// segredo da sessão (persistente)
const SECRET_FILE = path.join(DATA_DIR, '.secret');
let SECRET;
try { SECRET = fs.readFileSync(SECRET_FILE, 'utf8'); }
catch { SECRET = crypto.randomBytes(32).toString('hex'); fs.writeFileSync(SECRET_FILE, SECRET); }

const DEFAULT_DB = {
  settings: {
    deadline: '2026-12-20',
    whatsapp: '5586988143564',
    dates: ['2026-12-22', '2026-12-23', '2026-12-24'],
    slots: ['14h às 16h', '16h às 18h', '18h às 20h', '20h às 22h'],
  },
  products: [
    {
      id: 'ferrero-rocher',
      name: 'Travessa Ferrero Rocher',
      description: 'Creme de chocolate com avelã, castanhas crocantes e Ferrero Rocher por cima. Dá vontade de comer com colher! 🍫',
      image: '/seed/ferrero-rocher.webp',
      soldOut: false,
      sizes: [
        { id: 'pequena', name: 'Pequena', serves: '1 litro', price: 90, soldOut: false },
        { id: 'grande', name: 'Grande', serves: '2 litros', price: 175, soldOut: false },
      ],
    },
    {
      id: 'bombom-de-uva',
      name: 'Bombom de Uva',
      description: 'Camadas de creme com uvas verdes fresquinhas, cobertas com chocolate e granulado. Sabor de bombom em forma de sobremesa! 🍇',
      image: '/seed/bombom-de-uva.png',
      soldOut: false,
      sizes: [
        { id: 'pequena', name: 'Pequena', serves: '1 litro', price: 80, soldOut: false },
        { id: 'grande', name: 'Grande', serves: '2 litros', price: 150, soldOut: false },
      ],
    },
    {
      id: 'travessa-duo',
      name: 'Travessa Duo',
      description: 'Brigadeiro meio amargo, brigadeiro de ninho e pedaços de brownie. Uma dupla irresistível em camadas! 🍫',
      image: '/seed/travessa-duo.webp',
      soldOut: false,
      sizes: [
        { id: 'pequena', name: 'Pequena', serves: '1 litro', price: 80, soldOut: false },
        { id: 'grande', name: 'Grande', serves: '2 litros', price: 150, soldOut: false },
      ],
    },
  ],
};

function readDb() {
  try { return JSON.parse(fs.readFileSync(DB_FILE, 'utf8')); }
  catch { return JSON.parse(JSON.stringify(DEFAULT_DB)); }
}
function writeDb(db) {
  const tmp = DB_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DB_FILE);
}

// ---------- sanitização ----------
const str = (v, max) => String(v == null ? '' : v).trim().slice(0, max);
const ISO = /^\d{4}-\d{2}-\d{2}$/;
function clean(input) {
  const s = (input && input.settings) || {};
  const settings = {
    deadline: ISO.test(s.deadline) ? s.deadline : '',
    whatsapp: str(s.whatsapp, 20).replace(/\D/g, '') || DEFAULT_DB.settings.whatsapp,
    dates: [...new Set((Array.isArray(s.dates) ? s.dates : []).filter((d) => ISO.test(d)))].sort(),
    slots: (Array.isArray(s.slots) ? s.slots : []).map((x) => str(x, 40)).filter(Boolean).slice(0, 12),
  };
  const products = (Array.isArray(input && input.products) ? input.products : []).slice(0, 200).map((p) => ({
    id: str(p.id, 40) || crypto.randomBytes(5).toString('hex'),
    name: str(p.name, 80),
    description: str(p.description, 500),
    image: /^\/(uploads|seed)\/[\w.-]+$/.test(p.image || '') ? p.image : '',
    soldOut: !!p.soldOut,
    sizes: (Array.isArray(p.sizes) ? p.sizes : []).slice(0, 12).map((z) => ({
      id: str(z.id, 40) || crypto.randomBytes(5).toString('hex'),
      name: str(z.name, 40),
      serves: str(z.serves, 40),
      price: Math.max(0, Math.round((Number(z.price) || 0) * 100) / 100),
      soldOut: !!z.soldOut,
    })),
  })).filter((p) => p.name);
  return { settings, products };
}

// ---------- sessão ----------
function sign(v) { return crypto.createHmac('sha256', SECRET).update(v).digest('hex'); }
function makeToken() { const exp = String(Date.now() + SESSION_MS); return exp + '.' + sign(exp); }
function validToken(t) {
  if (!t) return false;
  const [exp, sig] = t.split('.');
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  const a = Buffer.from(sig), b = Buffer.from(sign(exp));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
function getCookie(req, name) {
  const m = (req.headers.cookie || '').split(/;\s*/).find((c) => c.startsWith(name + '='));
  return m ? decodeURIComponent(m.slice(name.length + 1)) : '';
}
const isAuthed = (req) => validToken(getCookie(req, 'dd_adm'));

const attempts = new Map(); // ip -> [timestamps]
function tooMany(ip) {
  const now = Date.now();
  const list = (attempts.get(ip) || []).filter((t) => now - t < 10 * 60 * 1000);
  attempts.set(ip, list);
  return list.length >= 8;
}

// ---------- helpers ----------
const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
  '.ico': 'image/x-icon', '.json': 'application/json; charset=utf-8', '.webmanifest': 'application/manifest+json',
};
function send(res, code, body, headers = {}) {
  res.writeHead(code, { 'X-Content-Type-Options': 'nosniff', ...headers });
  res.end(body);
}
function json(res, code, obj, headers = {}) {
  send(res, code, JSON.stringify(obj), { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
}
function readBody(req, limit = 6 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', (c) => { size += c.length; if (size > limit) { reject(new Error('big')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}
function serveFile(res, file, cache) {
  fs.readFile(file, (err, buf) => {
    if (err) return send(res, 404, 'Não encontrado', { 'Content-Type': 'text/plain; charset=utf-8' });
    send(res, 200, buf, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': cache });
  });
}

function cleanupUploads(db) {
  const used = new Set(db.products.map((p) => path.basename(p.image || '')));
  for (const f of fs.readdirSync(UPLOADS)) {
    const full = path.join(UPLOADS, f);
    if (!used.has(f) && Date.now() - fs.statSync(full).mtimeMs > 60 * 60 * 1000) fs.unlink(full, () => {});
  }
}

// ---------- rotas ----------
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://x');
    const p = decodeURIComponent(url.pathname);

    if (p === '/api/menu' && req.method === 'GET') return json(res, 200, readDb());

    if (p === '/api/login' && req.method === 'POST') {
      const ip = req.socket.remoteAddress || '';
      if (tooMany(ip)) return json(res, 429, { error: 'Muitas tentativas. Aguarde alguns minutos.' });
      const { password } = JSON.parse((await readBody(req, 4096)) || '{}');
      const a = crypto.createHash('sha256').update(String(password || '')).digest();
      const b = crypto.createHash('sha256').update(PASSWORD).digest();
      if (!crypto.timingSafeEqual(a, b)) { attempts.get(ip).push(Date.now()); return json(res, 401, { error: 'Senha incorreta.' }); }
      const secure = req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
      return json(res, 200, { ok: true }, {
        'Set-Cookie': `dd_adm=${encodeURIComponent(makeToken())}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${SESSION_MS / 1000}${secure}`,
      });
    }
    if (p === '/api/logout' && req.method === 'POST') {
      return json(res, 200, { ok: true }, { 'Set-Cookie': 'dd_adm=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0' });
    }

    if (p.startsWith('/api/admin/')) {
      if (!isAuthed(req)) return json(res, 401, { error: 'Faça login.' });
      if (p === '/api/admin/data' && req.method === 'GET') return json(res, 200, readDb());
      if (p === '/api/admin/data' && req.method === 'PUT') {
        const db = clean(JSON.parse(await readBody(req, 2 * 1024 * 1024)));
        writeDb(db); cleanupUploads(db);
        return json(res, 200, db);
      }
      if (p === '/api/admin/upload' && req.method === 'POST') {
        const { data } = JSON.parse(await readBody(req));
        const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(data || '');
        if (!m) return json(res, 400, { error: 'Imagem inválida.' });
        const name = crypto.randomBytes(8).toString('hex') + '.' + (m[1] === 'jpeg' ? 'jpg' : m[1]);
        fs.writeFileSync(path.join(UPLOADS, name), Buffer.from(m[2], 'base64'));
        return json(res, 200, { url: '/uploads/' + name });
      }
      return json(res, 404, { error: 'Não encontrado' });
    }

    if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Método não permitido');

    if (p.startsWith('/uploads/')) {
      const f = path.join(UPLOADS, path.basename(p));
      return serveFile(res, f, 'public, max-age=2592000, immutable');
    }
    if (p === '/admin' || p === '/admin/') return serveFile(res, path.join(PUBLIC, 'admin.html'), 'no-cache');

    const rel = p === '/' ? 'index.html' : p.slice(1);
    const file = path.join(PUBLIC, rel);
    if (!file.startsWith(PUBLIC + path.sep)) return send(res, 403, 'Proibido');
    return serveFile(res, file, rel.endsWith('.html') ? 'no-cache' : 'public, max-age=600');
  } catch (e) {
    json(res, 400, { error: 'Requisição inválida.' });
  }
});

server.listen(PORT, () => console.log(`Doces Delas rodando em http://localhost:${PORT}  (admin: /admin)`));
