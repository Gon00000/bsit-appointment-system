// Data Access Layer: the only place that contains SQL (CRUD).
const db = require('./db');
const q = async (sql, p = []) => (await db.query(sql, p))[0];
const one = async (sql, p) => (await q(sql, p))[0];

module.exports = {
  // users
  findUserByEmail: e => one('SELECT * FROM users WHERE email=?', [e]),
  findUserByStudentNo: n => one('SELECT id FROM users WHERE student_no=?', [n]),
  createUser: async u => (await q(
    'INSERT INTO users (student_no,full_name,email,password_hash,role) VALUES (?,?,?,?,?)',
    [u.studentNo || null, u.fullName, u.email, u.hash, u.role || 'student'])).insertId,

  // appointments
  takenTimes: async d => (await q(
    "SELECT appt_time FROM appointments WHERE appt_date=? AND status IN ('pending','approved')", [d]))
    .map(r => r.appt_time.slice(0, 5)),
  createAppointment: a => q(
    'INSERT INTO appointments (user_id,type,appt_date,appt_time,notes) VALUES (?,?,?,?,?)',
    [a.userId, a.type, a.date, a.time, a.notes || null]),
  listAppointments: uid => q(
    `SELECT a.*, u.full_name, u.student_no FROM appointments a JOIN users u ON u.id=a.user_id
     ${
