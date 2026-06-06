'use strict';

const http = require('node:http');
const fs = require('node:fs');
const router = require('./lib/router');

function findHtpasswdPath() {
  const candidates = [
    process.env.HTPASSWD_PATH,
    './users.htpasswd',
    '/etc/secrets/users.htpasswd',
  ].filter(Boolean);

  return candidates.find((path) => fs.existsSync(path));
}

function normalizeBcryptHash(hash) {
  // Apache htpasswd can emit $2y$ hashes. bcrypt for Node expects $2a$ or $2b$.
  if (hash.startsWith('$2y$')) {
    return `$2b$${hash.slice(4)}`;
  }
  return hash;
}

// Basic認証ミドルウェア
function basicAuth(req, res) {
  const authHeader = req.headers['authorization'];
  if (!authHeader || !authHeader.startsWith('Basic ')) {
    return false;
  }
  const base64 = authHeader.slice('Basic '.length);
  const decoded = Buffer.from(base64, 'base64').toString('utf8');
  const [username] = decoded.split(':');
  req.user = username;

  // htpasswdファイルで認証
  const htpasswdPath = findHtpasswdPath();
  if (!htpasswdPath) return false;

  const lines = fs.readFileSync(htpasswdPath, 'utf8').split('\n');
  const bcrypt = require('bcrypt');
  const password = decoded.slice(username.length + 1);

  for (const line of lines) {
    const separatorIndex = line.indexOf(':');
    if (separatorIndex === -1) continue;

    const fileUser = line.slice(0, separatorIndex).trim();
    const fileHash = line.slice(separatorIndex + 1).trim();
    if (fileUser === username) {
      try {
        return bcrypt.compareSync(password, normalizeBcryptHash(fileHash));
      } catch (e) {
        return false;
      }
    }
  }
  return false;
}

const port = process.env.PORT || 8000;

const server = http.createServer((req, res) => {
  // 本番環境でHTTP禁止
  if (process.env.NODE_ENV === 'production' &&
      req.headers['x-forwarded-proto'] === 'http') {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not Found');
    return;
  }

  // 静的ファイルはBasic認証スキップ
  if (req.url === '/taskboard.js' || req.url === '/style.css') {
    router.route(req, res);
    return;
  }

  // Basic認証チェック
  if (!basicAuth(req, res)) {
    res.writeHead(401, {
      'WWW-Authenticate': 'Basic realm="TaskBoard"',
      'Content-Type': 'text/plain; charset=utf-8',
    });
    res.end('認証が必要です');
    return;
  }

  router.route(req, res);
});

server.listen(port, () => {
  console.info(`TaskBoard listening on port ${port}`);
});
