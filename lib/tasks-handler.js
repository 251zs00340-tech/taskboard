'use strict';

const pug = require('pug');
const crypto = require('node:crypto');
const Cookies = require('cookies');
const { PrismaClient } = require('@prisma/client');
const dayjs = require('dayjs');
const utc = require('dayjs/plugin/utc');
const timezone = require('dayjs/plugin/timezone');
const relativeTime = require('dayjs/plugin/relativeTime');
require('dayjs/locale/ja');

dayjs.locale('ja');
dayjs.extend(utc);
dayjs.extend(timezone);
dayjs.extend(relativeTime);
dayjs.tz.setDefault('Asia/Tokyo');

const { currentThemeKey } = require('../config');
const util = require('./handler-util');

const prisma = new PrismaClient();

// CSRFトークン管理
const oneTimeTokenMap = new Map();

// /tasks へリダイレクト
function handleRedirectTasks(req, res) {
  res.writeHead(303, { 'Location': '/tasks' });
  res.end();
}

// GET /tasks・POST /tasks
async function handle(req, res) {
  if (req.method === 'GET') {
    await handleGet(req, res);
  } else if (req.method === 'POST') {
    await handlePost(req, res);
  } else {
    util.handleNotFound(req, res);
  }
}

// GET: タスク一覧表示
async function handleGet(req, res) {
  const cookies = new Cookies(req, res);
  const currentTheme = cookies.get(currentThemeKey) || 'light';
  cookies.set(currentThemeKey, currentTheme, { maxAge: 30 * 86400 * 1000 });

  // CSRFトークン生成
  const oneTimeToken = crypto.randomBytes(8).toString('hex');
  oneTimeTokenMap.set(req.user, oneTimeToken);

  // 全タスク取得（新しい順）
  const tasks = await prisma.task.findMany({
    orderBy: { createdAt: 'desc' },
  });

  // 日付フォーマット付与
  tasks.forEach((task) => {
    if (task.dueDate) {
      const due = dayjs(task.dueDate).tz();
      task.relativeDueDate = due.fromNow();
      task.absoluteDueDate = due.format('YYYY年MM月DD日');
      // 期限切れ判定
      task.isOverdue = due.isBefore(dayjs()) && task.status === 'todo';
    } else {
      task.relativeDueDate = null;
      task.absoluteDueDate = null;
      task.isOverdue = false;
    }
    task.relativeCreatedAt = dayjs(task.createdAt).tz().fromNow();
  });

  // 完了率計算
  const total = tasks.length;
  const done = tasks.filter((t) => t.status === 'done').length;
  const completionRate = total > 0 ? Math.round((done / total) * 100) : 0;

  // 担当者一覧（ユニーク）
  const assignees = [...new Set(tasks.map((t) => t.assignee))].sort();

  res.writeHead(200, {
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Security-Policy':
      "default-src 'self'; script-src https://* http://localhost:8000/; " +
      "style-src https://* http://localhost:8000/; font-src https://*;",
  });
  res.end(
    pug.renderFile('./views/tasks.pug', {
      tasks,
      user: req.user,
      currentTheme,
      oneTimeToken,
      completionRate,
      done,
      total,
      assignees,
    })
  );
}

// POST: タスク新規作成
async function handlePost(req, res) {
  let body = '';
  req.on('data', (chunk) => { body += chunk; });
  req.on('end', async () => {
    const params = new URLSearchParams(body);
    const title = params.get('title');
    const description = params.get('description') || null;
    const dueDateStr = params.get('dueDate') || null;
    const requestedOneTimeToken = params.get('oneTimeToken');

    // バリデーション
    if (!title) { handleRedirectTasks(req, res); return; }
    if (!requestedOneTimeToken) { util.handleBadRequest(req, res); return; }
    if (oneTimeTokenMap.get(req.user) !== requestedOneTimeToken) {
      util.handleBadRequest(req, res); return;
    }

    let dueDate = null;
    if (dueDateStr) {
      dueDate = new Date(dueDateStr);
    }

    await prisma.task.create({
      data: {
        title,
        description,
        assignee: req.user, // ログインユーザー名＝担当者
        dueDate,
        status: 'todo',
        postedBy: req.user,
      },
    });

    // トークン破棄
    oneTimeTokenMap.delete(req.user);
    handleRedirectTasks(req, res);
  });
}

// POST /tasks/toggle: Todo⇔Done切り替え
async function handleToggle(req, res) {
  let body = '';
  req.on('data', (chunk) => { body += chunk; });
  req.on('end', async () => {
    const params = new URLSearchParams(body);
    const id = parseInt(params.get('id'));
    const requestedOneTimeToken = params.get('oneTimeToken');

    if (!id) { util.handleBadRequest(req, res); return; }
    if (!requestedOneTimeToken) { util.handleBadRequest(req, res); return; }
    if (oneTimeTokenMap.get(req.user) !== requestedOneTimeToken) {
      util.handleBadRequest(req, res); return;
    }

    const task = await prisma.task.findUnique({ where: { id } });
    if (!task) { util.handleNotFound(req, res); return; }

    const newStatus = task.status === 'todo' ? 'done' : 'todo';
    await prisma.task.update({
      where: { id },
      data: { status: newStatus },
    });

    oneTimeTokenMap.delete(req.user);
    handleRedirectTasks(req, res);
  });
}

// POST /tasks/delete: タスク削除
async function handleDelete(req, res) {
  let body = '';
  req.on('data', (chunk) => { body += chunk; });
  req.on('end', async () => {
    const params = new URLSearchParams(body);
    const id = parseInt(params.get('id'));
    const requestedOneTimeToken = params.get('oneTimeToken');

    if (!id) { util.handleBadRequest(req, res); return; }
    if (!requestedOneTimeToken) { util.handleBadRequest(req, res); return; }
    if (oneTimeTokenMap.get(req.user) !== requestedOneTimeToken) {
      util.handleBadRequest(req, res); return;
    }

    const task = await prisma.task.findUnique({ where: { id } });
    if (!task) { util.handleNotFound(req, res); return; }

    // 本人 or admin のみ削除可能
    if (req.user === task.postedBy || req.user === 'admin') {
      await prisma.task.delete({ where: { id } });
    }

    oneTimeTokenMap.delete(req.user);
    handleRedirectTasks(req, res);
  });
}

module.exports = { handle, handleToggle, handleDelete };
