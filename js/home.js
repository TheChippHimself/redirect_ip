import { createBackend } from './backend.js';

function fmtDateTime(iso){
  const d = new Date(iso);
  return d.toLocaleString([], { dateStyle:'medium', timeStyle:'short' });
}

function setBackendStatus(backend){
  const el = document.getElementById('backendStatus');
  if (!el) return;
  el.textContent = `Storage: ${backend.using === 'firebase' ? 'Firebase' : 'Local'}`;
}

function renderList(container, items){
  container.innerHTML = '';
  if (items.length === 0){
    container.innerHTML = '<div class="empty">All caught up! 🎉</div>';
    return;
  }
  for (const it of items){
    const div = document.createElement('div');
    div.className = 'list-item';
    div.innerHTML = `
      <div class="meta">
        <span class="subject-badge">${it.subject}</span>
        <strong>${it.title}</strong>
        <span class="due">Due: ${fmtDateTime(it.dueAt)}</span>
      </div>
      <div>
        <a class="button" href="/workspace/board.html">View</a>
      </div>
    `;
    container.appendChild(div);
  }
}

async function main(){
  const backend = await createBackend();
  setBackendStatus(backend);
  const container = document.getElementById('pendingList');

  async function load(){
    // Show only not done. Show all users only if admin; otherwise only mine.
    const onlyMine = backend.isAdmin() ? false : true;
    const items = await backend.listAssignments({ onlyNotDone: true, onlyMine });
    renderList(container, items);
  }

  document.getElementById('refreshBtn').addEventListener('click', load);
  await load();
}

main();

