// Business Logic Layer: validation, scheduling rules, status updates. No SQL, no HTTP here.
const bcrypt = require('bcryptjs');
const repo = require('../data/repository');

const fail = (msg, status = 400) => { throw Object.assign(new Error(msg), { status }); };
const SLOTS = ['09:00', '10:00', '11:00', '1:00', '2:00', '3:00', '4:00','5:00'];
const APPT_TYPES = ['grade_verification', 'consultation'];
const REQ_TYPES = ['signature', 'inquiry', 'wifi_voucher'];
const APPT_FLOW = { pending: ['approved', 'rejected', 'cancelled'], approved: ['completed', 'rejected', 'cancelled'] };
const REQ_FLOW = { pending: ['in_progress', 'completed', 'rejected'], in_progress: ['completed', 'rejected'] };
const safe = u => ({ id: u.id, fullName: u.full_name, email: u.email, role: u.role });
const isWeekend = d => [0, 6].includes(new Date(d + 'T00:00:00').getDay());
const today = () => new Date().toLocaleDateString('en-CA');

async function register({ studentNo, fullName, email, password }) {
  if (!studentNo || !fullName || !/^\S+@\S+\.\S+$/.test(email || '')) fail('Enter your student number, full name, and a valid email.');
  if (!password || password.length < 6) fail('Password must be at least 6 characters.');
  if (await repo.findUserByEmail(email)) fail('That email is already registered.');
  if (await repo.findUserByStudentNo(studentNo)) fail('That student number is already registered.');
  await repo.createUser({ studentNo, fullName, email, hash: await bcrypt.hash(password, 10) });
  return safe(await repo.findUserByEmail(email));
}

async function login({ email, password }) {
  const u = await repo.findUserByEmail(email || '');
  if (!u || !(await bcrypt.compare(password || '', u.password_hash))) fail('Wrong email or password.', 401);
  return safe(u);
}

async function ensureAdmin() {
  const email = process.env.ADMIN_EMAIL || 'admin@bsit.local';
  if (!(await repo.findUserByEmail(email)))
    await repo.createUser({ fullName: 'BSIT Admin', email, role: 'admin', hash: await bcrypt.hash(process.env.ADMIN_PASS || 'admin123', 10) });
}

async function freeSlots(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '') || isWeekend(date)) return [];
  const taken = await repo.takenTimes(date);
  return SLOTS.filter(t => !taken.includes(t));
}

async function bookAppointment(user, { type, date, time, notes }) {
  if (!APPT_TYPES.includes(type)) fail('Choose an appointment type.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || '') || date < today()) fail('Pick a date that is today or later.');
  if (isWeekend(date)) fail('Appointments are Monday to Friday only.');
  if (!(await freeSlots(date)).includes(time)) fail('That time slot is taken. Pick another.');
  await repo.createAppointment({ userId: user.id, type, date, time, notes });
  await repo.addNotification(user.id, `Appointment requested for ${date} ${time}. Waiting for approval.`);
}

async function updateAppointmentStatus(user, id, status) {
  const a = await repo.getAppointment(id);
  if (!a || (user.role !== 'admin' && a.user_id !== user.id)) fail('Appointment not found.', 404);
  if (user.role !== 'admin' && status !== 'cancelled') fail('Students can only cancel.', 403);
  if (!(APPT_FLOW[a.status] || []).includes(status)) fail(`Cannot change from ${a.status} to ${status}.`);
  await repo.setAppointmentStatus(id, status);
  await repo.addNotification(a.user_id, `Your appointment on ${a.appt_date} is now ${status}.`);
}

async function submitRequest(user, { type, details }) {
  if (!REQ_TYPES.includes(type)) fail('Choose a request type.');
  if (!details || details.trim().length < 5) fail('Add a few details (at least 5 characters).');
  if (type === 'wifi_voucher') {
    const open = (await repo.listRequests(user.id)).some(r => r.type === type && ['pending', 'in_progress'].includes(r.status));
    if (open) fail('You already have an open Wi-Fi voucher request.');
  }
  await repo.createRequest({ userId: user.id, type, details: details.trim() });
  await repo.addNotification(user.id, 'Your request was submitted.');
}

async function updateRequestStatus(id, status, remarks) {
  const r = await repo.getRequest(id);
  if (!r) fail('Request not found.', 404);
  if (!(REQ_FLOW[r.status] || []).includes(status)) fail(`Cannot change from ${r.status} to ${status}.`);
  await repo.setRequestStatus(id, status, remarks);
  await repo.addNotification(r.user_id, `Your ${r.type.replace('_', ' ')} request is now ${status.replace('_', ' ')}.`);
}

const forUser = (u, list) => list(u.role === 'admin' ? null : u.id);
module.exports = {
  register, login, ensureAdmin, freeSlots, bookAppointment, updateAppointmentStatus, submitRequest, updateRequestStatus,
  listAppointments: u => forUser(u, repo.listAppointments), listRequests: u => forUser(u, repo.listRequests),
  notifications: u => repo.listNotifications(u.id), summary: repo.summary
};
