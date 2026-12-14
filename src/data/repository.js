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
     ${uid ? 'WHERE a.user_id=?' : ''} ORDER BY a.appt_date DESC, a.appt_time`, uid ? [uid] : []),
  getAppointment: id => one('SELECT * FROM appointments WHERE id=?', [id]),
  setAppointmentStatus: (id, s) => q('UPDATE appointments SET status=? WHERE id=?', [s, id]),

  // requests
  createRequest: r => q('INSERT INTO requests (user_id,type,details) VALUES (?,?,?)', [r.userId, r.type, r.details]),
  listRequests: uid => q(
    `SELECT r.*, u.full_name, u.student_no FROM requests r JOIN users u ON u.id=r.user_id
     ${uid ? 'WHERE r.user_id=?' : ''} ORDER BY r.created_at DESC`, uid ? [uid] : []),
  getRequest: id => one('SELECT * FROM requests WHERE id=?', [id]),
  setRequestStatus: (id, s, remarks) => q('UPDATE requests SET status=?, admin_remarks=? WHERE id=?', [s, remarks || null, id]),

  // notifications + dashboard
  addNotification: (uid, msg) => q('INSERT INTO notifications (user_id,message) VALUES (?,?)', [uid, msg]),
  listNotifications: uid => q('SELECT * FROM notifications WHERE user_id=? ORDER BY created_at DESC LIMIT 10', [uid]),
  summary: () => one(`SELECT
    (SELECT COUNT(*) FROM users WHERE role='student') AS students,
    (SELECT COUNT(*) FROM appointments WHERE status='pending') AS pendingAppointments,
    (SELECT COUNT(*) FROM requests WHERE status='pending') AS pendingRequests,
    (SELECT COUNT(*) FROM appointments) AS totalAppointments`)
};
