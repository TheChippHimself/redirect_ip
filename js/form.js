import { createBackend, SUBJECTS } from './backend.js';

function combineDateTimeToIso(dateStr, timeStr) {
  // Build ISO in local timezone
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = timeStr.split(':').map(Number);
  const dt = new Date(y, (m - 1), d, hh, mm, 0, 0);
  return dt.toISOString();
}

function setBackendStatus(backend){
  const el = document.getElementById('backendStatus');
  if (!el) return;
  el.textContent = `Storage: ${backend.using === 'firebase' ? 'Firebase' : 'Local'}`;
}

async function main(){
  const backend = await createBackend();
  setBackendStatus(backend);

  const subjectSelect = document.getElementById('subject');
  // Ensure subjects list matches constants (in case HTML stale)
  if (subjectSelect && subjectSelect.options.length <= 2) {
    subjectSelect.innerHTML = '<option value="">Select a subject</option>' + SUBJECTS.map(s=>`<option value="${s}">${s}</option>`).join('');
  }

  const form = document.getElementById('assignmentForm');
  form.addEventListener('submit', async (e)=>{
    e.preventDefault();
    const subject = /** @type {HTMLSelectElement} */(document.getElementById('subject')).value.trim();
    const title = /** @type {HTMLInputElement} */(document.getElementById('title')).value.trim();
    const dueDate = /** @type {HTMLInputElement} */(document.getElementById('dueDate')).value;
    const dueTime = /** @type {HTMLInputElement} */(document.getElementById('dueTime')).value;
    if (!subject || !title || !dueDate || !dueTime){
      alert('Please fill all fields.');
      return;
    }
    const dueAt = combineDateTimeToIso(dueDate, dueTime);

    try{
      await backend.addAssignment({ subject, title, dueAt });
      window.location.href = '/workspace/board.html';
    }catch(err){
      console.error(err);
      alert('Failed to save. Please try again.');
    }
  });
}

main();

