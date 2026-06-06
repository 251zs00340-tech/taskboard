'use strict';

// ページ読み込み時に最新タスクが見えるよう先頭へスクロール
window.addEventListener('load', () => {
  window.scrollTo(0, 0);
});

// BootstrapのTooltipを有効化
window.addEventListener('load', () => {
  const tooltipTriggerElements = document.querySelectorAll('[data-bs-toggle="tooltip"]');
  tooltipTriggerElements.forEach((el) => {
    new bootstrap.Tooltip(el);
  });
});

// Ctrl/Cmd + Enter でタスク追加フォームを送信
const form = document.getElementById('add-task-form');
const titleArea = document.getElementById('task-title');
if (titleArea) {
  titleArea.addEventListener('keydown', (event) => {
    if (isPressedSubmitKey(event)) {
      event.preventDefault();
      form.submit();
    }
  });
}

function isPressedSubmitKey(event) {
  if (event.key !== 'Enter') return false;
  if (event.ctrlKey) return true;
  if (event.metaKey) return true; // MacのCommand
  return false;
}

// 担当者フィルター
function filterByAssignee(value) {
  const cards = document.querySelectorAll('.task-card');
  cards.forEach((card) => {
    if (value === 'all' || card.dataset.assignee === value) {
      card.style.display = '';
    } else {
      card.style.display = 'none';
    }
  });
}
