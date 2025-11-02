const api = async (path, opts={}) => {
  const res = await fetch('/api' + path, opts);
  try { return await res.json(); } catch(e){ return { ok:false, error:'invalid json from server' }; }
};

function el(tag, text=''){ const d = document.createElement(tag); if (text) d.appendChild(document.createTextNode(text)); return d; }
function fmt(ms){ if (!ms) return ''; try { return new Date(Number(ms)).toLocaleString(); } catch(e){ return String(ms); } }

const errorDiv = document.getElementById('error');
function showError(msg){ errorDiv.textContent = msg || ''; setTimeout(()=>{ errorDiv.textContent = '' }, 5000); }

// ---------- COURSES ----------
const courseForm = document.getElementById('courseForm');
const coursesArea = document.getElementById('coursesArea');
const refreshCourses = document.getElementById('refreshCourses');

let currentCourse = null;
// listener
courseForm.addEventListener('submit', async (e)=>{
  e.preventDefault();
  const f = e.target;
  const body = { termCode: f.termCode.value.trim(), courseName: f.courseName.value.trim(), section: f.section.value.trim() || 1 };
  const j = await api('/courses', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(body) });
  if (!j.ok) return showError(j.error || 'Create failed');
  f.reset();
  loadCourses();
});
refreshCourses.addEventListener('click', loadCourses);
// load course sections
async function loadCourses(){
  coursesArea.innerHTML = '';
  const j = await api('/courses');
  if (!j.ok) return showError(j.error || 'Could not load courses');
  if (!j.courses || !j.courses.length){ coursesArea.appendChild(el('div','No courses')); return; }
  j.courses.forEach(c=>{
    const row = el('div');
    row.className = 'courseRow';
    row.appendChild(el('span', `${c.termCode} - ${c.courseName} (Sec ${c.section}) [id:${c.id}]`));
    const btnSelect = el('button', 'Select'); btnSelect.textContent = 'Select'; btnSelect.onclick = ()=>{ currentCourse = c; updateSelectedCourse(); loadMembers(); loadSheets(); };
    const btnDelete = el('button'); btnDelete.textContent = 'Delete'; btnDelete.onclick = async ()=>{
      const r = await fetch('/api/courses', { method:'DELETE', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ termCode: c.termCode, section: c.section })});
      const rr = await r.json();
      if (!rr.ok) showError(rr.error || 'Delete failed'); else { if (currentCourse && currentCourse.termCode===c.termCode && currentCourse.section===c.section) { currentCourse = null; updateSelectedCourse(); } loadCourses(); }
    };
    row.appendChild(btnSelect); row.appendChild(btnDelete);
    coursesArea.appendChild(row);
  });
}
function updateSelectedCourse(){ document.getElementById('selectedCourse').textContent = currentCourse ? `${currentCourse.termCode} Sec ${currentCourse.section} — ${currentCourse.courseName}` : 'None'; }

// ---------- MEMBERS ----------
const memberForm = document.getElementById('memberForm');
const membersArea = document.getElementById('membersArea');
const refreshMembers = document.getElementById('refreshMembers');
// listener
memberForm.addEventListener('submit', async (e)=>{
  e.preventDefault();
  if (!currentCourse) return showError('Select a course first');
  const f = e.target;
  const payload = { termCode: currentCourse.termCode, section: currentCourse.section, members: [{ memberId: f.memberId.value.trim(), firstName: f.firstName.value.trim(), lastName: f.lastName.value.trim(), role: f.role.value.trim() }]};
  const j = await api('/members', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(payload) });
  if (!j.ok) return showError(j.error || 'Add member failed'); f.reset(); loadMembers();
});
refreshMembers.addEventListener('click', loadMembers);
// display
async function loadMembers(){
  membersArea.innerHTML = '';
  if (!currentCourse) return;
  const j = await api(`/members?termCode=${currentCourse.termCode}&section=${currentCourse.section}`);
  if (!j.ok) return showError(j.error || 'Could not load members');
  if (!j.members.length) { membersArea.appendChild(el('div','No members')); return; }
  j.members.forEach(m=>{
    const li = document.createElement('li');
    li.textContent = `${m.memberId} • ${m.firstName || ''} ${m.lastName || ''} (${m.role || ''})`;
    const del = el('button'); del.textContent = 'Delete'; del.onclick = async ()=>{
      const r = await fetch('/api/members', { method:'DELETE', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ termCode: currentCourse.termCode, section: currentCourse.section, memberIds: [m.memberId] })});
      const rr = await r.json();
      if (!rr.ok) showError(rr.error || 'Delete failed'); else loadMembers();
    };
    li.appendChild(del);
    membersArea.appendChild(li);
  });
}

// ---------- SHEETS ----------
const sheetForm = document.getElementById('sheetForm');
const sheetsArea = document.getElementById('sheetsArea');
const refreshSheets = document.getElementById('refreshSheets');

sheetForm.addEventListener('submit', async (e)=>{
  e.preventDefault();
  if (!currentCourse) return showError('Select a course first');
  const f = e.target;
  const body = { termCode: currentCourse.termCode, section: currentCourse.section, assignmentName: f.assignmentName.value.trim(), notBefore: f.notBefore.value ? Number(f.notBefore.value) : 0, notAfter: f.notAfter.value ? Number(f.notAfter.value) : 0 };
  const j = await api('/sheets', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(body) });
  if (!j.ok) return showError(j.error || 'Create sheet failed'); f.reset(); loadSheets();
});
refreshSheets.addEventListener('click', loadSheets);

async function loadSheets(){
  sheetsArea.innerHTML = '';
  if (!currentCourse) return;
  const j = await api(`/sheets?termCode=${currentCourse.termCode}&section=${currentCourse.section}`);
  if (!j.ok) return showError(j.error || 'Could not load sheets');
  if (!j.sheets.length) { sheetsArea.appendChild(el('div','No sheets')); return; }
  j.sheets.forEach(s=>{
    const card = el('div');
    card.className = 'sheetCard';
    card.appendChild(el('div', `ID:${s.id} • ${s.assignmentName} • ${fmtTime(s.notBefore)}→${fmtTime(s.notAfter)}`));
    const btnSlots = el('button'); btnSlots.textContent = 'View Slots'; btnSlots.onclick = ()=> loadSlotsForSheet(s.id);
    const btnDelete = el('button'); btnDelete.textContent = 'Delete'; btnDelete.onclick = async ()=>{
      const r = await fetch('/api/sheets', { method:'DELETE', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ sheetId: s.id })});
      const rr = await r.json();
      if (!rr.ok) showError(rr.error || 'Delete failed'); else loadSheets();
    };
    card.appendChild(btnSlots); card.appendChild(btnDelete);
    sheetsArea.appendChild(card);
  });
}
function fmtTime(ms){ return ms ? new Date(Number(ms)).toLocaleString() : ''; }

// ---------- SLOTS ----------
const slotForm = document.getElementById('slotForm');
const slotsArea = document.getElementById('slotsArea');

slotForm.addEventListener('submit', async (e)=>{
  e.preventDefault();
  const f = e.target;
  const body = { sheetId: Number(f.sheetId.value), start: Number(f.start.value), slotDuration: Number(f.slotDuration.value) || 30, numSlots: Number(f.numSlots.value) || 1, maxMembers: Number(f.maxMembers.value) || 1 };
  const j = await api('/slots', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(body) });
  if (!j.ok) return showError(j.error || 'Add slots failed'); f.reset(); loadSlotsForSheet(body.sheetId);
});

async function loadSlotsForSheet(sheetId){
  slotsArea.innerHTML = '';
  const j = await api(`/slots?sheetId=${sheetId}`);
  if (!j.ok) return showError(j.error || 'Could not load slots');
  if (!j.slots.length) return slotsArea.appendChild(el('div','No slots'));
  j.slots.forEach(s=>{
    const card = el('div'); card.className = 'slotCard';
    card.appendChild(el('div', `SlotID:${s.id} #${s.slotNumber} • ${fmt(s.start)} • ${s.slotDuration}m • Max:${s.maxMembers} • Signed:${(s.members||[]).length}`));
    const view = el('button'); view.textContent = 'Members'; view.onclick = async ()=>{
      const mm = await api(`/slot-members?slotId=${s.id}`);
      const area = document.getElementById('slotMembersArea');
      area.innerHTML = '';
      if (!mm.ok) return showError(mm.error || 'Could not load members');
      mm.members.forEach(m => area.appendChild(el('div', `${m.memberId} • ${m.firstName || ''} ${m.lastName || ''} (${m.role || ''})`)));
    };
    const edit = el('button'); edit.textContent = 'Edit max'; edit.onclick = async ()=>{
      const nv = prompt('New maxMembers (1-99)', s.maxMembers);
      if (nv===null) return;
      const r = await fetch('/api/slots/' + s.id, { method:'PUT', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ maxMembers: Number(nv) })});
      const rr = await r.json();
      if (!rr.ok) showError(rr.error || 'Edit failed'); else if (rr.ok===false) alert('Cannot reduce: ' + JSON.stringify(rr.memberIds)); else loadSlotsForSheet(sheetId);
    };
    const del = el('button'); del.textContent = 'Delete'; del.onclick = async ()=>{
      const r = await fetch('/api/slots/' + s.id, { method:'DELETE' });
      const rr = await r.json();
      if (!rr.ok) showError(rr.error || 'Delete failed'); else loadSlotsForSheet(sheetId);
    };
    card.appendChild(view); card.appendChild(edit); card.appendChild(del);
    slotsArea.appendChild(card);
  });
}

// ---------- SIGNUPS ----------
const signupForm = document.getElementById('signupForm');
const removeSignupForm = document.getElementById('removeSignupForm');
const signupMsg = document.getElementById('signupMsg');

signupForm.addEventListener('submit', async (e)=>{
  e.preventDefault();
  const f = e.target;
  const body = { sheetId: Number(f.sheetId.value), slotNumber: Number(f.slotNumber.value), memberId: f.memberId.value.trim() };
  const j = await api('/signups', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(body) });
  signupMsg.textContent = j.ok ? 'Signed up' : ('Error: ' + (j.error || ''));
});

removeSignupForm.addEventListener('submit', async (e)=>{
  e.preventDefault();
  const f = e.target;
  const body = { sheetId: Number(f.sheetId.value), memberId: f.memberId.value.trim() };
  const r = await fetch('/api/signups', { method:'DELETE', headers:{'Content-Type':'application/json'}, body: JSON.stringify(body) });
  const j = await r.json();
  signupMsg.textContent = j.ok ? 'Removed' : ('Error: ' + (j.error || ''));
});

// ---------- SLOT MEMBERS & GRADES ----------
document.getElementById('listSlotMembers').addEventListener('click', async ()=>{
  const slotId = document.querySelector('#slotMembersForm input[name="slotId"]').value;
  if (!slotId) return showError('Enter slotId');
  const j = await api(`/slot-members?slotId=${slotId}`);
  const area = document.getElementById('slotMembersArea'); area.innerHTML = '';
  if (!j.ok) return showError(j.error || 'Could not load slot members');
  j.members.forEach(m => area.appendChild(el('div', `${m.memberId} • ${m.firstName || ''} ${m.lastName || ''} (${m.role || ''})`)));
});

document.getElementById('gradeForm').addEventListener('submit', async (e)=>{
  e.preventDefault();
  const f = e.target;
  const payload = { memberId: f.memberId.value.trim(), sheetId: Number(f.sheetId.value), grade: Number(f.grade.value), comment: f.comment.value.trim() };
  const j = await api('/grades', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(payload) });
  const gm = document.getElementById('gradeMsg'); gm.textContent = j.ok ? 'Grade saved' : ('Error: ' + (j.error || ''));
});
