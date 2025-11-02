// server/server.js
const express = require('express');
const path = require('path');
const fs = require('fs');

const app = express();
app.use(express.json());

// --- Data files ---
const DATA_DIR = path.join(__dirname, 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const FILES = {
  courses: path.join(DATA_DIR, 'courses.json'),
  members: path.join(DATA_DIR, 'members.json'),
  sheets: path.join(DATA_DIR, 'sheets.json'),
  slots: path.join(DATA_DIR, 'slots.json'),
  signups: path.join(DATA_DIR, 'signups.json'),
  grades: path.join(DATA_DIR, 'grades.json')
};

function ensure(f){ if (!fs.existsSync(f)) fs.writeFileSync(f, '[]', 'utf8'); }
Object.values(FILES).forEach(ensure);

function read(name){ return JSON.parse(fs.readFileSync(FILES[name], 'utf8') || '[]'); }
function write(name, obj){
  const tmp = FILES[name] + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(obj, null, 2), 'utf8');
  fs.renameSync(tmp, FILES[name]);
}
function nextId(arr){ return arr.length ? Math.max(...arr.map(x => Number(x.id||0))) + 1 : 1; }

// --- Sanitizers & validators ---
const s = {
  str: (v, max=500)=>{ if (v===undefined||v===null) return ''; v = String(v); return v.length>max ? v.slice(0,max) : v; },
  memberId: (v)=>{ const t = String(v||'').trim(); return t.length===8 ? t : null; },
  int: (v, fallback=0)=>{ const n = Number(v); return Number.isFinite(n) ? Math.trunc(n) : fallback; },
  timestamp: (v)=>{ const n = Number(v); return Number.isFinite(n) ? Math.trunc(n) : null; }
};
function bad(res, msg, code=400){ return res.status(code).json({ ok:false, error: String(msg) }); }

// ---------------- COURSES ----------------
// POST /api/courses  { termCode, courseName, section }
app.post('/api/courses', (req,res)=>{
  const term = s.int(req.body.termCode, null);
  const section = s.int(req.body.section, 1);
  const name = s.str(req.body.courseName || '', 100);
  if (term === null || term < 1 || term > 9999) return bad(res, 'termCode required (1-9999)');
  if (!name) return bad(res, 'courseName required (max 100 chars)');
  if (section < 1 || section > 99) return bad(res, 'section must be 1-99');

  const courses = read('courses');
  if (courses.some(c=>c.termCode===term && c.section===section)) return bad(res, 'course exists', 409);

  const course = { id: nextId(courses), termCode: term, section, courseName: name, createdAt: Date.now() };
  courses.push(course);
  write('courses', courses);
  return res.json({ ok:true, course });
});

// GET /api/courses
app.get('/api/courses', (req,res)=>{
  const courses = read('courses');
  return res.json({ ok:true, courses });
});

// DELETE /api/courses  body/query: { termCode, section }
app.delete('/api/courses', (req,res)=>{
  const term = s.int(req.body.termCode ?? req.query.termCode, null);
  const section = s.int(req.body.section ?? req.query.section, 1);
  if (term === null) return bad(res, 'termCode required');
  let courses = read('courses');
  const idx = courses.findIndex(c => c.termCode===term && c.section===section);
  if (idx === -1) return bad(res, 'course not found', 404);
  courses.splice(idx,1);
  write('courses', courses);
  // remove associated sheets/slots/signups/grades/members for that term+section
  let sheets = read('sheets').filter(s => !(s.termCode===term && s.section===section));
  write('sheets', sheets);
  // remove slots & signups & grades that reference removed sheets
  const aliveSheetIds = new Set(sheets.map(s=>s.id));
  write('slots', read('slots').filter(sl => aliveSheetIds.has(sl.sheetId)));
  write('signups', read('signups').filter(su => aliveSheetIds.has(su.sheetId)));
  write('grades', read('grades').filter(g => aliveSheetIds.has(g.sheetId)));
  // remove members
  write('members', read('members').filter(m => !(m.termCode===term && m.section===section)));
  return res.json({ ok:true });
});

// ---------------- MEMBERS ----------------
// POST /api/members { termCode, section, members: [{ memberId, firstName, lastName, role }, ...] }
app.post('/api/members', (req,res)=>{
  const term = s.int(req.body.termCode, null);
  const section = s.int(req.body.section, 1);
  const list = req.body.members;
  if (term === null) return bad(res, 'termCode required');
  if (!Array.isArray(list)) return bad(res, 'members must be an array');

  // check course exists
  if (!read('courses').some(c=>c.termCode===term && c.section===section)) return bad(res, 'course not found', 404);

  const members = read('members');
  let added = 0, ignored = [];
  for (const m of list){
    const mid = s.memberId(m.memberId || m.id || '');
    if (!mid){ ignored.push(m.memberId || m.id || null); continue; }
    if (members.some(x=>x.memberId===mid && x.termCode===term && x.section===section)){ ignored.push(mid); continue; }
    const first = s.str(m.firstName || m.first || '', 200);
    const last = s.str(m.lastName || m.last || '', 200);
    const role = s.str(m.role || '', 10);
    members.push({ memberId: mid, termCode: term, section, firstName: first, lastName: last, role });
    added++;
  }
  write('members', members);
  return res.json({ ok:true, addedCount: added, ignored });
});

// GET /api/members?termCode=...&section=...&role=...
app.get('/api/members', (req,res)=>{
  const term = s.int(req.query.termCode, null);
  const section = s.int(req.query.section, 1);
  if (term === null) return bad(res, 'termCode required');
  const roleQ = s.str(req.query.role || '', 10).toLowerCase();
  let members = read('members').filter(m => m.termCode===term && m.section===section);
  if (roleQ) members = members.filter(m => (m.role||'').toLowerCase() === roleQ);
  return res.json({ ok:true, members });
});

// DELETE /api/members  body: { termCode, section, memberIds: [...] }
app.delete('/api/members', (req,res)=>{
  const term = s.int(req.body.termCode, null);
  const section = s.int(req.body.section, 1);
  const ids = req.body.memberIds;
  if (term === null) return bad(res, 'termCode required');
  if (!Array.isArray(ids)) return bad(res, 'memberIds must be array');
  let members = read('members');
  const before = members.length;
  members = members.filter(m => !(m.termCode===term && m.section===section && ids.includes(m.memberId)));
  write('members', members);
  return res.json({ ok:true, deleted: before - members.length });
});

// ---------------- SHEETS ----------------
// POST /api/sheets { termCode, section, assignmentName, notBefore, notAfter }
app.post('/api/sheets', (req,res)=>{
  const term = s.int(req.body.termCode, null);
  const section = s.int(req.body.section, 1);
  const assignmentName = s.str(req.body.assignmentName || '', 100);
  const notBefore = s.timestamp(req.body.notBefore ?? 0) ?? 0;
  const notAfter = s.timestamp(req.body.notAfter ?? 0) ?? 0;
  if (term === null) return bad(res, 'termCode required');
  if (!assignmentName) return bad(res, 'assignmentName required');
  const sheets = read('sheets');
  const sheet = { id: nextId(sheets), termCode: term, section, assignmentName, notBefore, notAfter, createdAt: Date.now() };
  sheets.push(sheet);
  write('sheets', sheets);
  return res.json({ ok:true, sheet });
});

// GET /api/sheets?termCode=&section=
app.get('/api/sheets', (req,res)=>{
  const term = s.int(req.query.termCode, null);
  const section = s.int(req.query.section, 1);
  if (term === null) return bad(res, 'termCode required');
  const sheets = read('sheets').filter(s => s.termCode===term && s.section===section);
  return res.json({ ok:true, sheets });
});

// DELETE /api/sheets body/query: { sheetId }
app.delete('/api/sheets', (req,res)=>{
  const sheetId = s.int(req.body.sheetId ?? req.query.sheetId, null);
  if (sheetId === null) return bad(res, 'sheetId required');
  let sheets = read('sheets');
  const idx = sheets.findIndex(s => s.id === sheetId);
  if (idx === -1) return bad(res, 'sheet not found', 404);
  sheets.splice(idx,1);
  write('sheets', sheets);
  // cascade: remove slots, signups, grades related to this sheet
  write('slots', read('slots').filter(sl => sl.sheetId !== sheetId));
  write('signups', read('signups').filter(su => su.sheetId !== sheetId));
  write('grades', read('grades').filter(g => g.sheetId !== sheetId));
  return res.json({ ok:true });
});

// ---------------- SLOTS ----------------
// POST /api/slots { sheetId, start, slotDuration (1-240), numSlots (1-99), maxMembers (1-99) }
app.post('/api/slots', (req,res)=>{
  const sheetId = s.int(req.body.sheetId, null);
  const start = s.timestamp(req.body.start);
  let slotDuration = s.int(req.body.slotDuration, 30);
  let numSlots = s.int(req.body.numSlots, 1);
  let maxMembers = s.int(req.body.maxMembers, 1);
  if (sheetId === null) return bad(res, 'sheetId required');
  if (start === null) return bad(res, 'start timestamp required (ms)');
  slotDuration = Math.min(Math.max(slotDuration,1),240);
  numSlots = Math.min(Math.max(numSlots,1),99);
  maxMembers = Math.min(Math.max(maxMembers,1),99);
  const sheets = read('sheets');
  if (!sheets.some(s=>s.id===sheetId)) return bad(res, 'sheetId not found', 404);
  const slots = read('slots');
  const created = [];
  for (let i=0;i<numSlots;i++){
    const sheetSlotsCount = slots.filter(s=>s.sheetId===sheetId).length;
    const slotNumber = sheetSlotsCount + 1;
    const id = nextId(slots);
    const startTime = start + i * slotDuration * 60 * 1000;
    const slot = { id, sheetId, slotNumber, start: startTime, slotDuration, maxMembers, members: [] };
    slots.push(slot);
    created.push(slot);
  }
  write('slots', slots);
  return res.json({ ok:true, created });
});

// GET /api/slots?sheetId=
app.get('/api/slots', (req,res)=>{
  const sheetId = s.int(req.query.sheetId, null);
  if (sheetId === null) return bad(res, 'sheetId required');
  const slots = read('slots').filter(s => s.sheetId === sheetId);
  return res.json({ ok:true, slots });
});

// PUT /api/slots/:slotId  modify
app.put('/api/slots/:slotId', (req,res)=>{
  const slotId = s.int(req.params.slotId, null);
  if (slotId === null) return bad(res, 'slotId required');
  const slots = read('slots');
  const idx = slots.findIndex(s=>s.id===slotId);
  if (idx === -1) return bad(res, 'slot not found', 404);
  const slot = slots[idx];
  if (req.body.maxMembers !== undefined){
    const newMax = Math.min(Math.max(s.int(req.body.maxMembers, slot.maxMembers),1),99);
    if ((slot.members||[]).length > newMax) return res.json({ ok:false, message:'maxMembers less than signed members', memberIds: slot.members });
    slot.maxMembers = newMax;
  }
  if (req.body.slotDuration !== undefined) slot.slotDuration = Math.min(Math.max(s.int(req.body.slotDuration, slot.slotDuration),1),240);
  if (req.body.start !== undefined){
    const ns = s.timestamp(req.body.start);
    if (ns !== null) slot.start = ns;
  }
  if (req.body.slotNumber !== undefined) slot.slotNumber = s.int(req.body.slotNumber, slot.slotNumber);
  slots[idx] = slot;
  write('slots', slots);
  return res.json({ ok:true, slot });
});

// DELETE /api/slots/:slotId
app.delete('/api/slots/:slotId', (req,res)=>{
  const slotId = s.int(req.params.slotId, null);
  if (slotId === null) return bad(res, 'slotId required');
  let slots = read('slots');
  const idx = slots.findIndex(s=>s.id===slotId);
  if (idx === -1) return bad(res, 'slot not found', 404);
  const removed = slots.splice(idx,1)[0];
  write('slots', slots);
  write('signups', read('signups').filter(su=>su.slotId!==slotId));
  return res.json({ ok:true, removed });
});

// ---------------- SIGNUPS ----------------
// POST /api/signups { sheetId, slotNumber, memberId }
app.post('/api/signups', (req,res)=>{
  const sheetId = s.int(req.body.sheetId, null);
  const slotNumber = s.int(req.body.slotNumber, null);
  const memberId = s.memberId(req.body.memberId || '');
  if (sheetId === null || slotNumber === null || !memberId) return bad(res, 'sheetId, slotNumber, memberId required');
  const slots = read('slots');
  const slot = slots.find(sl => sl.sheetId===sheetId && sl.slotNumber===slotNumber);
  if (!slot) return bad(res, 'slot not found', 404);
  if ((slot.members||[]).includes(memberId)) return bad(res, 'member already signed up');
  if ((slot.members||[]).length >= slot.maxMembers) return bad(res, 'slot is full');
  slot.members.push(memberId);
  write('slots', slots);
  const signups = read('signups');
  signups.push({ id: nextId(signups), sheetId, slotId: slot.id, memberId, timestamp: Date.now() });
  write('signups', signups);
  return res.json({ ok:true, slot });
});

// DELETE /api/signups  body: { sheetId, memberId }
app.delete('/api/signups', (req,res)=>{
  const sheetId = s.int(req.body.sheetId, null);
  const memberId = s.memberId(req.body.memberId || '');
  if (sheetId === null || !memberId) return bad(res, 'sheetId and memberId required');
  const slots = read('slots');
  const idx = slots.findIndex(sl => sl.sheetId===sheetId && (sl.members||[]).includes(memberId));
  if (idx === -1) return bad(res, 'sign-up not found', 404);
  const slot = slots[idx];
  slot.members = (slot.members||[]).filter(m => m !== memberId);
  slots[idx] = slot;
  write('slots', slots);
  write('signups', read('signups').filter(su => !(su.sheetId===sheetId && su.memberId===memberId)));
  return res.json({ ok:true, slot });
});

// ---------------- GRADING ----------------
// GET /api/slot-members?slotId=XXX
app.get('/api/slot-members', (req,res)=>{
  const slotId = s.int(req.query.slotId, null);
  if (slotId === null) return bad(res, 'slotId required');
  const slots = read('slots');
  const slot = slots.find(sl => sl.id===slotId);
  if (!slot) return bad(res, 'slot not found', 404);
  const members = read('members');
  const slotMembers = (slot.members || []).map(id => members.find(m=>m.memberId===id) || { memberId: id });
  return res.json({ ok:true, members: slotMembers, slot });
});

// POST /api/grades { memberId, sheetId, grade, comment }
// If exists return original
app.post('/api/grades', (req,res)=>{
  const memberId = s.memberId(req.body.memberId || '');
  const sheetId = s.int(req.body.sheetId, null);
  const gradeVal = s.int(req.body.grade, null);
  const comment = s.str(req.body.comment || '', 500);
  if (!memberId || sheetId === null || gradeVal === null) return bad(res, 'memberId, sheetId, grade required');
  if (gradeVal < 0 || gradeVal > 999) return bad(res, 'grade must be 0-999');
  const grades = read('grades');
  const idx = grades.findIndex(g => g.memberId===memberId && g.sheetId===sheetId);
  if (idx !== -1){
    const original = { ...grades[idx] };
    grades[idx].grade = gradeVal;
    grades[idx].comment = (grades[idx].comment || '') + '\n' + comment;
    grades[idx].modifiedAt = Date.now();
    write('grades', grades);
    return res.json({ ok:true, original });
  } else {
    const g = { id: nextId(grades), memberId, sheetId, grade: gradeVal, comment, createdAt: Date.now() };
    grades.push(g);
    write('grades', grades);
    return res.json({ ok:true, grade: g });
  }
});

// Health
app.get('/api/ping', (req,res)=>res.json({ ok:true, now: Date.now() }));

// Unknown api
app.use('/api/*', (req,res)=>bad(res, 'unknown endpoint', 404));

// Serve client static
app.use(express.static(path.join(__dirname, '..', 'client')));

const PORT = process.env.PORT || 3000;
app.listen(PORT, ()=>console.log(`Server listening on ${PORT}`));
