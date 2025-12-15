const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { readJSON } = require('./helpers');

const JWT_SECRET = process.env.JWT_SECRET || 'CHANGE_THIS_SECRET_FOR_PRODUCTION';
const TOKEN_EXPIRY = '2h';

function generateToken(user) {
  const payload = {
    id: user.id,
    username: user.username,
    role: user.role,
    mustChangePassword: !!user.mustChangePassword,
    firstName: user.firstName || '',
    lastName: user.lastName || ''
  };
  return jwt.sign(payload, JWT_SECRET, { expiresIn: TOKEN_EXPIRY });
}

function verifyToken(req, res, next) {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing token' });
  }
  const token = auth.slice(7);
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

function requireRole(role) {
  return function(req, res, next) {
    if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
    if (req.user.role !== role && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Insufficient privileges' });
    }
    next();
  };
}

async function verifyCredentials(username, password) {
  const users = readJSON('users.json') || [];
  const user = users.find(u => u.username === username);
  if (!user) return null;
  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) return null;
  const { passwordHash, ...safe } = user;
  return safe;
}

module.exports = { generateToken, verifyToken, requireRole, verifyCredentials };
