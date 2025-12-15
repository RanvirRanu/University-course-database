const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const path = require('path');
const fs = require('fs');

const openRoutes = require('./routes/open');
const secureRoutes = require('./routes/secure');
const adminRoutes = require('./routes/admin');

const app = express();

app.use(cors());
app.use(bodyParser.json());

// ensure uploads dir exists
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir);

// API routes
app.use('/api/open', openRoutes);
app.use('/api/secure', secureRoutes);
app.use('/api/admin', adminRoutes);

// static front-end
const publicDir = path.join(__dirname, 'public');
app.use('/', express.static(publicDir));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log('Lab4 server listening on port', PORT);
});
