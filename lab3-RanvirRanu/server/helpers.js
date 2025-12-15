const fs = require('fs');
const path = require('path');

function dataPath(rel) {
  return path.join(__dirname, 'data', rel);
}

function readJSON(file) {
  const full = dataPath(file);
  if (!fs.existsSync(full)) return null;
  const raw = fs.readFileSync(full, 'utf8');
  return JSON.parse(raw || 'null');
}

function writeJSON(file, obj) {
  const full = dataPath(file);
  fs.writeFileSync(full, JSON.stringify(obj, null, 2), 'utf8');
}

module.exports = { readJSON, writeJSON };
