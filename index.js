'use strict';

const http = require('node:http');
const fs = require('node:fs');
const router = require('./lib/router');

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
  const htpasswdPath = './users.htpasswd';
  if (!fs.existsSync(htpasswdPath)) return false;

  const lines = fs.readFileSync(htpasswdPath, 'utf8').split('\n');
  const bcrypt = require('bcrypt');
  const password = decoded.slice(username.length + 1);

  for (const line of lines) {
    const [fileUser, fileHash] = line.split(':');
    if (fileUser === username) {
      try {
        return bcrypt.compareSync(password, fileHash);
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
