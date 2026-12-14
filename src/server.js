require('dotenv').config();
const path = require('path');
const express = require('express');
const cookieSession = require('cookie-session');
const app = express();


if (process.env.RENDER && (!process.env.SESSION_SECRET || !process.env.ADMIN_PASS)) {
  console.error('Set SESSION_SECRET and ADMIN_PASS in the environment first.');
  process.exit(1);
}

app.set('trust proxy', 1);
app.use(express.json());
app.use(cookieSession({
  name: 'bsit_session',
  keys: [process.env.SESSION_SECRET || 'dev-secret'],
  maxAge: 8 * 60 * 60 * 1000,
  httpOnly: true,
  sameSite: 'lax'
}));
app.use('/api', require('./presentation/routes'));
app.use(express.static(path.join(__dirname, '..', 'public')));
const port = process.env.PORT || 3000;
require('./business/service').ensureAdmin()
  .then(() => app.listen(port, () => console.log('Running on port ' + port)))
  .catch(e => console.error('Cannot reach MySQL. Check .env and that schema.sql was imported:', e.message));
