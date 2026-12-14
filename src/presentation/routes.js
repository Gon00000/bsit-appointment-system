// Presentation Layer (HTTP): receives requests, calls the business layer, returns JSON.
const router = require('express').Router();
const svc = require('../business/service');

const h = fn => (req, res) => fn(req, res)
  .then(data => res.json(data ?? { ok: true }))
  .catch(e => { if (!e.status) console.error(e); res.status(e.status || 500).json({ error: e.status ? e.message : 'Server error. Is MySQL running?' }); });
const need = role => (req, res, next) => !req.session.user ? res.status(401).json({ error: 'Please log in.' })
  : role && req.session.user.role !== role ? res.status(403).json({ error: 'Admins only.' }) : next();
const login = (req, user) => { req.session.user = user; return { user }; };

router.post('/register', h(async (req) => login(req, await svc.register(req.body))));
router.post('/login', h(async (req) => login(req, await svc.login(req.body))));
router.post('/logout', h(async (req) => req.session.destroy()));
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
