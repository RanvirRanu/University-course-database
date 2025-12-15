const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const { readJSON } = require('../helpers');
const { generateToken } = require('../auth');

// POST /api/open/login
router.post('/login', async (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) {
    return res.status(400).json({ error: 'username and password required' });
  }

  const users = readJSON('users.json') || [];
  const user = users.find(u => u.username === username);
  if (!user) {
    return res.status(401).json({ error: 'Unknown user' });
  }

  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) {
    return res.status(401).json({ error: 'Incorrect password' });
  }

  const token = generateToken(user);
  res.json({
    token,
    role: user.role,
    mustChangePassword: !!user.mustChangePassword,
    username: user.username,
    firstName: user.firstName || '',
    lastName: user.lastName || ''
  });
});

// GET /api/open/search?q=...
router.get('/search', (req, res) => {
  const q = (req.query.q || '').trim().toLowerCase();
  const courses = readJSON('courses.json') || [];
  const sheets = readJSON('sheets.json') || [];

  let results = courses;
  if (q) {
    results = courses.filter(c =>
      (c.termCode + ' ' + c.section + ' ' + c.name).toLowerCase().includes(q)
    );
  }

  const enriched = results.map(c => {
    const courseSheets = sheets.filter(s => s.courseId === c.id);
    const sheetsSummary = courseSheets.map(s => {
      const totalSlots = (s.slots || []).length;
      const totalCapacity = (s.slots || []).reduce((acc, slot) => acc + (slot.maxMembers || 0), 0);
      const totalSignups = (s.slots || []).reduce(
        (acc, slot) => acc + ((slot.signups || []).length),
        0
      );
      return {
        id: s.id,
        assignment: s.assignment,
        totalSlots,
        totalCapacity,
        totalSignups
      };
    });
    return { ...c, sheets: sheetsSummary };
  });

  res.json(enriched);
});

// GET /api/open/courses/:id/sheets
router.get('/courses/:id/sheets', (req, res) => {
  const courseId = req.params.id;
  const courses = readJSON('courses.json') || [];
  const course = courses.find(c => c.id === courseId);
  if (!course) return res.status(404).json({ error: 'Course not found' });

  const sheets = readJSON('sheets.json') || [];
  const courseSheets = sheets
    .filter(s => s.courseId === courseId)
    .map(s => ({
      id: s.id,
      assignment: s.assignment,
      slots: (s.slots || []).map((slot, idx) => ({
        index: idx,
        startTime: slot.startTime,
        endTime: slot.endTime,
        maxMembers: slot.maxMembers,
        numSignups: (slot.signups || []).length
      }))
    }));

  res.json({ course, sheets: courseSheets });
});

module.exports = router;
