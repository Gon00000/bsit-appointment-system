require('dotenv').config();
const path = require('path');
const express = require('express');
const session = require('express-session');
const app = express();
app.use(express.json());
app.use(session({ secret: process.env.SESSION_SECRET || 'dev-secret', resave: false, saveUninitialized: false }));
app.use('/api', require('./presentation/routes'));
app.use(express.static(path.join(__dirname, '..', 'public')));
const port = process.env.PORT || 3000;
require('./business/service').ensureAdmin()
  .then(() => app.listen(port, () => console.log('Running on port ' + port)))
  .catch(e => console.error('Cannot reach MySQL. Check .env and that schema.sql was imported:', e.message));
