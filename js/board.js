import { createBackend, SUBJECTS } from './backend.js';

function fmtDateTime(iso){
  const d = new Date(iso);
  return d.toLocaleString([], { dateStyle:'medium', timeStyle:'short' });
}

function setBackendStatus(backend){
  const el = document.getElementById('backendStatus');
  if (!el) return;
  el.textContent = `Storage: ${backend.using === 'firebase' ? 'Firebase' : 'Local'}`;
}

function createBoardColumn(title){
  const col = document.createElement('div');
  col.className = 'board-col';
  col.innerHTML = `<header>${title}</header><div class="col-body"></div>`;
  return col;
}

function createBoardItem(item, onStatusChange){
  const el = document.createElement('div');
  el.className = 'board-item';
  el.innerHTML = `
    <div class="row">
      <strong>${item.title}</strong>
      <select class="status-select" data-id="${item.id}">
        <option value="NOT_YET_DONE" ${item.status === 'NOT_YET_DONE' ? 'selected' : ''}>NOT YET DONE</option>
        <option value="DONE" ${item.status === 'DONE' ? 'selected' : ''}>DONE</option>
      </select>
    </div>
    <div class="row">
      <span class="due">Due: ${fmtDateTime(item.dueAt)}</span>
      <a class="button" href="/workspace/form.html">Add</a>
    </div>
  `;
  el.querySelector('select').addEventListener('change', (e)=>{
    const val = e.target.value;
    onStatusChange(val, item);
  });
  return el;
}

async function main(){
  const backend = await createBackend();
  setBackendStatus(backend);

  const boardEl = document.getElementById('board');
  const showAllEl = document.getElementById('showAllCheckbox');
  const isAdmin = backend.isAdmin();
  showAllEl.checked = isAdmin;
  if (!isAdmin){
    showAllEl.disabled = true;
    showAllEl.title = 'Admin only';
  }
  showAllEl.addEventListener('change', load);

  async function load(){
    boardEl.innerHTML = '';
    const onlyMine = isAdmin && showAllEl.checked ? false : true;
    const items = await backend.listAssignments({ onlyNotDone: false, onlyMine });

    const bySubject = new Map();
    for (const s of SUBJECTS) bySubject.set(s, []);
    for (const it of items){
      if (!bySubject.has(it.subject)) bySubject.set(it.subject, []);
      bySubject.get(it.subject).push(it);
    }

    for (const [subject, list] of bySubject.entries()){
      const col = createBoardColumn(subject);
      const body = col.querySelector('.col-body');
      if (list.length === 0){
        body.innerHTML = '<div class="empty">No items</div>';
      } else {
        list.sort((a,b)=> new Date(a.dueAt) - new Date(b.dueAt));
        for (const item of list){
          const node = createBoardItem(item, async (status, it) => {
            if (status === 'DONE'){
              // Auto delete when marked DONE
              await backend.deleteAssignment(it.id);
              await load();
            }
          });
          body.appendChild(node);
        }
      }
      boardEl.appendChild(col);
    }
  }

  document.getElementById('refreshBtn').addEventListener('click', load);
  await load();
}

main();

