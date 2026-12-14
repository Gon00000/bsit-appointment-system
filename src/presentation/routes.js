
const router = require('express').Router();
const svc = require('../business/service');

const h = fn => (req, res) => fn(req, res)
  .then(data => res.json(data ?? { ok: true }))
  .catch(e => { if (!e.status) console.error(e); res.status(e.status || 500).json({ error: e.status ? e.message : 'Server error. Is MySQL running?' }); });
const need = role => (req, res, next) => !req.session.user ? res.status(401).json({ error: 'Please log in.' })
  : role && req.session.user.role !== role ? res.status(403).json({ error: 'Admins only.' }) : next();
const login = (req, user) => { req.session.user = user; return { user }; };

// Login rate limit: 5 wrong attempts per device blocks logins for 10 minutes.
const fails = new Map();
const WINDOW = 10 * 60 * 1000;
const limiter = (req, res, next) => {
  const f = fails.get(req.ip);
  if (f && f.n >= 5 && Date.now() - f.t < WINDOW) return res.status(429).json({ error: 'Too many attempts. Try again in 10 minutes.' });
  next();
};
const loginHandler = h(async (req) => {
  try { const r = login(req, await svc.login(req.body)); fails.delete(req.ip); return r; }
  catch (e) {
    const f = fails.get(req.ip);
    fails.set(req.ip, { n: f && Date.now() - f.t < WINDOW ? f.n + 1 : 1, t: Date.now() });
    throw e;
  }
});

router.post('/register', h(async (req) => login(req, await svc.register(req.body))));
router.post('/login', limiter, loginHandler);
router.post('/logout', h(async (req) => { req.session = null; }));
router.get('/me', need(), h(async (req) => ({ user: req.session.user })));

router.get('/slots', need(), h(async (req) => ({ free: await svc.freeSlots(req.query.date) })));
router.get('/appointments', need(), h(req => svc.listAppointments(req.session.user)));
router.post('/appointments', need('student'), h(req => svc.bookAppointment(req.session.user, req.body)));
router.patch('/appointments/:id/status', need(), h(req => svc.updateAppointmentStatus(req.session.user, +req.params.id, req.body.status)));

router.get('/requests', need(), h(req => svc.listRequests(req.session.user)));
router.post('/requests', need('student'), h(req => svc.submitRequest(req.session.user, req.body)));
router.patch('/requests/:id/status', need('admin'), h(req => svc.updateRequestStatus(+req.params.id, req.body.status, req.body.remarks)));

router.get('/notifications', need(), h(req => svc.notifications(req.session.user)));
router.get('/summary', need('admin'), h(() => svc.summary()));
module.exports = router;
