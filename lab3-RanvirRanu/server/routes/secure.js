const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const { readJSON, writeJSON } = require('../helpers');
const { verifyToken } = require('../auth');

router.use(verifyToken);

// POST /api/secure/change-password
router.post('/change-password', async (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (!currentPassword || !newPassword) {
    return res.status(400).json({ error: 'currentPassword and newPassword required' });
  }

  const users = readJSON('users.json') || [];
  const idx = users.findIndex(u => u.username === req.user.username);
  if (idx < 0) return res.status(404).json({ error: 'User not found' });

  const user = users[idx];
  const ok = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!ok) {
    return res.status(401).json({ error: 'Current password incorrect' });
  }

  const hash = await bcrypt.hash(newPassword, 10);
  user.passwordHash = hash;
  user.mustChangePassword = false;
  user.audit = user.audit || [];
  user.audit.push({
    action: 'password_change',
    by: req.user.username,
    at: new Date().toISOString()
  });

  users[idx] = user;
  writeJSON('users.json', users);

  res.json({ success: true, message: 'Password changed. Please log in again.' });
});

// Student endpoints
router.get('/student/my-signups', (req, res) => {
  if (!['student', 'ta', 'admin'].includes(req.user.role)) {
    return res.status(403).json({ error: 'Student access only' });
  }
  const sheets = readJSON('sheets.json') || [];
  const username = req.user.username;
  const results = [];

  sheets.forEach(sheet => {
    (sheet.slots || []).forEach((slot, idx) => {
      if ((slot.signups || []).some(s => s.username === username)) {
        results.push({
          sheetId: sheet.id,
          assignment: sheet.assignment,
          courseId: sheet.courseId,
          slotIndex: idx,
          slot
        });
      }
    });
  });

  res.json(results);
});

router.get('/student/available', (req, res) => {
  if (!['student', 'ta', 'admin'].includes(req.user.role)) {
    return res.status(403).json({ error: 'Student access only' });
  }
  const now = new Date();
  const username = req.user.username;

  const courses = readJSON('courses.json') || [];
  const enrolledCourseIds = courses
    .filter(c => (c.members || []).includes(username))
    .map(c => c.id);

  const sheets = readJSON('sheets.json') || [];
  const available = [];

  sheets.forEach(sheet => {
    if (!enrolledCourseIds.includes(sheet.courseId)) return;
    (sheet.slots || []).forEach((slot, idx) => {
      const start = new Date(slot.startTime);
      if (start - now < 60 * 60 * 1000) return; // less than 1 hour away
      if ((slot.signups || []).length >= slot.maxMembers) return;
      available.push({
        sheetId: sheet.id,
        assignment: sheet.assignment,
        courseId: sheet.courseId,
        slotIndex: idx,
        slot
      });
    });
  });

  res.json(available);
});

router.post('/student/signup', (req, res) => {
  if (!['student', 'ta', 'admin'].includes(req.user.role)) {
    return res.status(403).json({ error: 'Student access only' });
  }
  const { sheetId, slotIndex } = req.body || {};
  if (sheetId == null || slotIndex == null) {
    return res.status(400).json({ error: 'sheetId and slotIndex required' });
  }

  const sheets = readJSON('sheets.json') || [];
  const sheet = sheets.find(s => s.id === sheetId);
  if (!sheet) return res.status(404).json({ error: 'Sign-up sheet not found' });
  const slot = sheet.slots[slotIndex];
  if (!slot) return res.status(404).json({ error: 'Slot not found' });

  const now = new Date();
  const start = new Date(slot.startTime);
  if (start - now < 60 * 60 * 1000) {
    return res.status(400).json({ error: 'Sign-up allowed only for slots at least 1 hour ahead' });
  }
  if ((slot.signups || []).length >= slot.maxMembers) {
    return res.status(400).json({ error: 'Slot is full' });
  }
  if ((slot.signups || []).some(s => s.username === req.user.username)) {
    return res.status(400).json({ error: 'You are already signed up for this slot' });
  }

  slot.signups = slot.signups || [];
  slot.signups.push({
    username: req.user.username,
    firstName: req.user.firstName || '',
    lastName: req.user.lastName || ''
  });

  writeJSON('sheets.json', sheets);
  res.json({ success: true });
});

router.post('/student/leave', (req, res) => {
  if (!['student', 'ta', 'admin'].includes(req.user.role)) {
    return res.status(403).json({ error: 'Student access only' });
  }
  const { sheetId, slotIndex } = req.body || {};
  if (sheetId == null || slotIndex == null) {
    return res.status(400).json({ error: 'sheetId and slotIndex required' });
  }

  const sheets = readJSON('sheets.json') || [];
  const sheet = sheets.find(s => s.id === sheetId);
  if (!sheet) return res.status(404).json({ error: 'Sign-up sheet not found' });
  const slot = sheet.slots[slotIndex];
  if (!slot) return res.status(404).json({ error: 'Slot not found' });

  const now = new Date();
  const start = new Date(slot.startTime);
  if (start - now < 2 * 60 * 60 * 1000) {
    return res.status(400).json({ error: 'Cannot leave less than 2 hours before the slot' });
  }

  slot.signups = slot.signups || [];
  const idx = slot.signups.findIndex(s => s.username === req.user.username);
  if (idx < 0) {
    return res.status(400).json({ error: 'You are not signed up for this slot' });
  }
  slot.signups.splice(idx, 1);

  writeJSON('sheets.json', sheets);
  res.json({ success: true });
});

module.exports = router;
