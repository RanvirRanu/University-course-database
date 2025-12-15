const express = require('express');
const router = express.Router();
const fs = require('fs');
const multer = require('multer');
const csvParse = require('csv-parse');
const bcrypt = require('bcryptjs');
const { readJSON, writeJSON } = require('../helpers');
const { verifyToken, requireRole } = require('../auth');

router.use(verifyToken);

// Admin-only
router.post('/promote-ta', requireRole('admin'), (req, res) => {
  const { username } = req.body || {};
  if (!username) return res.status(400).json({ error: 'username required' });

  const users = readJSON('users.json') || [];
  const user = users.find(u => u.username === username);
  if (!user) return res.status(404).json({ error: 'User not found' });

  user.role = 'ta';
  writeJSON('users.json', users);
  res.json({ success: true });
});

router.post('/reset-password', requireRole('admin'), async (req, res) => {
  const { username, newPassword } = req.body || {};
  if (!username || !newPassword) {
    return res.status(400).json({ error: 'username and newPassword required' });
  }

  const users = readJSON('users.json') || [];
  const idx = users.findIndex(u => u.username === username);
  if (idx < 0) return res.status(404).json({ error: 'User not found' });

  const hash = await bcrypt.hash(newPassword, 10);
  users[idx].passwordHash = hash;
  users[idx].mustChangePassword = true;
  users[idx].audit = users[idx].audit || [];
  users[idx].audit.push({
    action: 'reset_password',
    by: req.user.username,
    at: new Date().toISOString()
  });

  writeJSON('users.json', users);
  res.json({ success: true });
});

// TA/admin from here on
router.use(requireRole('ta'));

// GET /api/admin/courses
router.get('/courses', (req, res) => {
  const courses = readJSON('courses.json') || [];
  res.json(courses);
});

// POST /api/admin/courses
router.post('/courses', (req, res) => {
  const { termCode, name, section } = req.body || {};
  if (!termCode || !name || !section) {
    return res.status(400).json({ error: 'termCode, name and section required' });
  }
  const courses = readJSON('courses.json') || [];
  if (courses.some(c => c.termCode === termCode && c.section === section)) {
    return res.status(400).json({ error: 'Course with same term and section already exists' });
  }
  const id = 'c' + Date.now();
  courses.push({ id, termCode, name, section, members: [] });
  writeJSON('courses.json', courses);
  res.json({ success: true, id });
});

// DELETE /api/admin/courses/:id
router.delete('/courses/:id', (req, res) => {
  const { id } = req.params;
  const courses = readJSON('courses.json') || [];
  const sheets = readJSON('sheets.json') || [];

  if (sheets.some(s => s.courseId === id)) {
    return res.status(400).json({ error: 'Cannot delete course with existing sign-up sheets' });
  }

  const idx = courses.findIndex(c => c.id === id);
  if (idx < 0) return res.status(404).json({ error: 'Course not found' });

  courses.splice(idx, 1);
  writeJSON('courses.json', courses);
  res.json({ success: true });
});

// POST /api/admin/courses/:id/members
router.post('/courses/:id/members', async (req, res) => {
  const courseId = req.params.id;
  const { lastName, firstName, username, password } = req.body || {};
  if (!username || !password) {
    return res.status(400).json({ error: 'username and password required' });
  }

  const courses = readJSON('courses.json') || [];
  const course = courses.find(c => c.id === courseId);
  if (!course) return res.status(404).json({ error: 'Course not found' });

  const users = readJSON('users.json') || [];

  if (users.some(u => u.username === username)) {
    if (!course.members.includes(username)) {
      course.members.push(username);
      writeJSON('courses.json', courses);
    }
    return res.json({ success: true, existingUser: true });
  }

  const hash = await bcrypt.hash(password, 10);
  const id = 'u' + Date.now();
  users.push({
    id,
    username,
    firstName: firstName || '',
    lastName: lastName || '',
    passwordHash: hash,
    role: 'student',
    mustChangePassword: true,
    audit: []
  });
  course.members.push(username);

  writeJSON('users.json', users);
  writeJSON('courses.json', courses);

  res.json({ success: true, existingUser: false });
});

// CSV upload
const upload = multer({ dest: 'uploads' });

// POST /api/admin/courses/:id/members/csv
router.post('/courses/:id/members/csv', upload.single('csv'), (req, res) => {
  const courseId = req.params.id;
  if (!req.file) return res.status(400).json({ error: 'No CSV file uploaded' });

  const courses = readJSON('courses.json') || [];
  const course = courses.find(c => c.id === courseId);
  if (!course) return res.status(404).json({ error: 'Course not found' });

  const users = readJSON('users.json') || [];

  const content = fs.readFileSync(req.file.path, 'utf8');
  csvParse(content, { trim: true }, async (err, rows) => {
    if (err) {
      fs.unlinkSync(req.file.path);
      return res.status(400).json({ error: 'Invalid CSV file' });
    }
    const added = [];
    for (const row of rows) {
      if (row.length < 4) continue;
      const lastName = row[0];
      const firstName = row[1];
      const username = row[2];
      const password = row[3];
      if (users.some(u => u.username === username)) {
        if (!course.members.includes(username)) course.members.push(username);
        continue;
      }
      const hash = await bcrypt.hash(password, 10);
      users.push({
        id: 'u' + Date.now() + Math.random().toString(36).slice(2, 7),
        username,
        firstName,
        lastName,
        passwordHash: hash,
        role: 'student',
        mustChangePassword: true,
        audit: []
      });
      course.members.push(username);
      added.push(username);
    }
    writeJSON('users.json', users);
    writeJSON('courses.json', courses);
    fs.unlinkSync(req.file.path);
    res.json({ success: true, added });
  });
});

// Sheets & slots
router.post('/courses/:id/sheets', (req, res) => {
  const courseId = req.params.id;
  const { assignment } = req.body || {};
  if (!assignment) return res.status(400).json({ error: 'assignment required' });

  const courses = readJSON('courses.json') || [];
  const course = courses.find(c => c.id === courseId);
  if (!course) return res.status(404).json({ error: 'Course not found' });

  const sheets = readJSON('sheets.json') || [];
  if (sheets.some(s => s.courseId === courseId && s.assignment === assignment)) {
    return res.status(400).json({ error: 'Sign-up sheet with same assignment exists' });
  }

  const id = 's' + Date.now();
  sheets.push({ id, courseId, assignment, slots: [] });
  writeJSON('sheets.json', sheets);
  res.json({ success: true, id });
});

// DELETE /api/admin/sheets/:id
router.delete('/sheets/:id', (req, res) => {
  const id = req.params.id;
  const sheets = readJSON('sheets.json') || [];
  const idx = sheets.findIndex(s => s.id === id);
  if (idx < 0) return res.status(404).json({ error: 'Sign-up sheet not found' });

  if ((sheets[idx].slots || []).some(slot => (slot.signups || []).length > 0)) {
    return res.status(400).json({ error: 'Cannot delete sheet with existing sign-ups' });
  }

  sheets.splice(idx, 1);
  writeJSON('sheets.json', sheets);
  res.json({ success: true });
});

// POST /api/admin/sheets/:id/slots
router.post('/sheets/:id/slots', (req, res) => {
  const sheetId = req.params.id;
  const { startTime, endTime, maxMembers } = req.body || {};
  if (!startTime || !endTime || !maxMembers) {
    return res.status(400).json({ error: 'startTime, endTime and maxMembers required' });
  }

  const sheets = readJSON('sheets.json') || [];
  const sheet = sheets.find(s => s.id === sheetId);
  if (!sheet) return res.status(404).json({ error: 'Sign-up sheet not found' });

  const newStart = new Date(startTime);
  const newEnd = new Date(endTime);
  for (const slot of sheet.slots || []) {
    const a = new Date(slot.startTime);
    const b = new Date(slot.endTime);
    if (newStart < b && newEnd > a) {
      return res.status(400).json({ error: 'Slot time overlaps with an existing slot' });
    }
  }

  sheet.slots = sheet.slots || [];
  sheet.slots.push({
    startTime,
    endTime,
    maxMembers,
    signups: [],
    marks: {}
  });

  writeJSON('sheets.json', sheets);
  res.json({ success: true });
});

// PUT /api/admin/sheets/:sheetId/slots/:slotIndex
router.put('/sheets/:sheetId/slots/:slotIndex', (req, res) => {
  const { sheetId, slotIndex } = req.params;
  const { startTime, endTime, maxMembers } = req.body || {};

  const sheets = readJSON('sheets.json') || [];
  const sheet = sheets.find(s => s.id === sheetId);
  if (!sheet) return res.status(404).json({ error: 'Sign-up sheet not found' });
  const idx = parseInt(slotIndex, 10);
  const slot = sheet.slots[idx];
  if (!slot) return res.status(404).json({ error: 'Slot not found' });

  const newStart = new Date(startTime || slot.startTime);
  const newEnd = new Date(endTime || slot.endTime);

  for (let i = 0; i < sheet.slots.length; i++) {
    if (i === idx) continue;
    const s = sheet.slots[i];
    const a = new Date(s.startTime);
    const b = new Date(s.endTime);
    if (newStart < b && newEnd > a) {
      return res.status(400).json({ error: 'New slot time overlaps with another slot' });
    }
  }

  if (maxMembers != null) {
    if ((slot.signups || []).length > maxMembers) {
      return res.status(400).json({ error: 'maxMembers less than existing sign-ups' });
    }
    slot.maxMembers = maxMembers;
  }
  if (startTime) slot.startTime = startTime;
  if (endTime) slot.endTime = endTime;

  writeJSON('sheets.json', sheets);
  res.json({ success: true });
});

// DELETE /api/admin/sheets/:sheetId/slots/:slotIndex
router.delete('/sheets/:sheetId/slots/:slotIndex', (req, res) => {
  const { sheetId, slotIndex } = req.params;

  const sheets = readJSON('sheets.json') || [];
  const sheet = sheets.find(s => s.id === sheetId);
  if (!sheet) return res.status(404).json({ error: 'Sign-up sheet not found' });

  const idx = parseInt(slotIndex, 10);
  const slot = sheet.slots[idx];
  if (!slot) return res.status(404).json({ error: 'Slot not found' });

  if ((slot.signups || []).length > 0) {
    return res.status(400).json({ error: 'Cannot delete slot with existing sign-ups' });
  }

  sheet.slots.splice(idx, 1);
  writeJSON('sheets.json', sheets);
  res.json({ success: true });
});

// Grading
router.get('/grading/current', (req, res) => {
  const sheets = readJSON('sheets.json') || [];
  const now = new Date();
  let best = null;

  sheets.forEach(sheet => {
    (sheet.slots || []).forEach((slot, idx) => {
      const start = new Date(slot.startTime);
      const end = new Date(slot.endTime);
      if (start <= now && end >= now) {
        if (!best) best = { sheet, slotIndex: idx, slot };
      } else if (start > now) {
        if (!best || new Date(best.slot.startTime) > start) {
          best = { sheet, slotIndex: idx, slot };
        }
      }
    });
  });

  res.json(best || {});
});

router.post('/grading/:sheetId/:slotIndex/grade', (req, res) => {
  const { sheetId, slotIndex } = req.params;
  const { username, mark, bonus, penalty, comment } = req.body || {};

  if (!username) return res.status(400).json({ error: 'username required' });
  if (!comment) {
    return res.status(400).json({ error: 'A comment is required when modifying a grade' });
  }

  const sheets = readJSON('sheets.json') || [];
  const sheet = sheets.find(s => s.id === sheetId);
  if (!sheet) return res.status(404).json({ error: 'Sign-up sheet not found' });

  const idx = parseInt(slotIndex, 10);
  const slot = sheet.slots[idx];
  if (!slot) return res.status(404).json({ error: 'Slot not found' });

  slot.marks = slot.marks || {};
  const prev = slot.marks[username] || { history: [], comment: '' };

  const combinedComment = prev.comment ? `${prev.comment}\n${comment}` : comment;

  const history = prev.history || [];
  history.push({
    by: req.user.username,
    at: new Date().toISOString(),
    note: comment
  });

  slot.marks[username] = {
    mark,
    bonus,
    penalty,
    comment: combinedComment,
    gradedBy: req.user.username,
    gradedAt: new Date().toISOString(),
    history
  };

  writeJSON('sheets.json', sheets);
  res.json({ success: true });
});

router.get('/grading/:sheetId/:slotIndex/audit/:username', (req, res) => {
  const { sheetId, slotIndex, username } = req.params;
  const sheets = readJSON('sheets.json') || [];
  const sheet = sheets.find(s => s.id === sheetId);
  if (!sheet) return res.status(404).json({ error: 'Sign-up sheet not found' });

  const idx = parseInt(slotIndex, 10);
  const slot = sheet.slots[idx];
  if (!slot) return res.status(404).json({ error: 'Slot not found' });

  const m = slot.marks && slot.marks[username];
  if (!m) return res.status(404).json({ error: 'No grade found for this user' });

  const lastChange = (m.history || [])[ (m.history || []).length - 1 ] || null;
  res.json({ lastChange, history: m.history || [] });
});

module.exports = router;
