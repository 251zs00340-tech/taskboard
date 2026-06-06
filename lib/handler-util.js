'use strict';

const fs = require('node:fs');
const Cookies = require('cookies');
const { currentThemeKey } = require('../config');

// 404 Not Found
function handleNotFound(req, res) {
  res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end('<h1>404 Not Found</h1><a href="/tasks">TaskBoard へ戻る</a>');
}

// 400 Bad Request
function handleBadRequest(req, res) {
  res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('未対応のリクエストです');
}

// ダークモード切り替え
function handleChangeTheme(req, res) {
  const cookies = new Cookies(req, res);
  const currentTheme =
    (cookies.get(currentThemeKey) !== 'light' ? 'light' : 'dark');
  cookies.set(currentThemeKey, currentTheme, { maxAge: 30 * 86400 * 1000 });
  res.writeHead(303, { 'Location': '/tasks' });
  res.end();
}

// taskboard.js 配信
function handleTaskboardJs(req, res) {
  res.writeHead(200, { 'Content-Type': 'text/javascript; charset=utf-8' });
  const file = fs.readFileSync('./public/taskboard.js');
  res.end(file);
}

// style.css 配信
function handleStyleCss(req, res) {
  res.writeHead(200, { 'Content-Type': 'text/css; charset=utf-8' });
  const file = fs.readFileSync('./public/style.css');
  res.end(file);
}

module.exports = {
  handleNotFound,
  handleBadRequest,
  handleChangeTheme,
  handleTaskboardJs,
  handleStyleCss,
};
