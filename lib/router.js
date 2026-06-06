'use strict';

const tasksHandler = require('./tasks-handler');
const util = require('./handler-util');

function route(req, res) {
  switch (req.url) {
    case '/tasks':
      tasksHandler.handle(req, res);
      break;
    case '/tasks/toggle':
      tasksHandler.handleToggle(req, res);
      break;
    case '/tasks/delete':
      tasksHandler.handleDelete(req, res);
      break;
    case '/changeTheme':
      util.handleChangeTheme(req, res);
      break;
    case '/taskboard.js':
      util.handleTaskboardJs(req, res);
      break;
    case '/style.css':
      util.handleStyleCss(req, res);
      break;
    case '/':
      res.writeHead(302, { 'Location': '/tasks' });
      res.end();
      break;
    default:
      util.handleNotFound(req, res);
      break;
  }
}

module.exports = { route };
