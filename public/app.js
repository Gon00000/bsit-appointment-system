
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const api = async (url, method = 'GET', body) => {
  const r = await fetch('/api' + url, { method, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
  const d = await r.json(); if (!r.ok) throw new Error(d.error); return d;
};
const LABEL = { grade_verification: 'Grade verification', consultation: 'Dept Head consultation', signature: 'Dept Head signature', inquiry: 'Other inquiry', wifi_voucher: 'Wi-Fi voucher' };
const ampm = t => { const [h, m] = String(t).split(':'); return `${h % 12 || 12}:${m} ${h < 12 ? 'AM' : 'PM'}`; };
const badge = s => `<span class="b ${s}">${s.replace('_', ' ')}</span>`;
const NEXT_A = { pending: ['approved', 'rejected'], approved: ['completed', 'rejected'] };
const NEXT_R = { pending: ['in_progress', 'completed', 'rejected'], in_progress: ['completed', 'rejected'] };
let me = null;

async function init() { try { me = (await api('/me')).user; } catch { me = null; } render(); }
function render() {
  $('#nav').innerHTML = me ? `<span>${esc(me.fullName)} (${me.role})</span><button id="out">Log out</button>` : '';
  if (me) $('#out').onclick = async () => { await api('/logout', 'POST'); me = null; render(); };
  me ? dash() : auth();
}

function auth(reg = false) {
  $('#app').innerHTML = `<form id="f" class="card"><h2>${reg ? 'Create student account' : 'Log in'}</h2>
  ${reg ? '<input name="studentNo" placeholder="Student number" required><input name="fullName" placeholder="Full name" required>' : ''}
  <input name="email" type="email" placeholder="Email" required><input name="password" type="password" placeholder="Password" minlength="6" required>
  <button>${reg ? 'Register' : 'Log in'}</button><p class="err" id="e"></p><a href="#" id="sw">${reg ? 'Already registered? Log in' : 'New student? Create an account'}</a></form>`;
  $('#sw').onclick = e => { e.preventDefault(); auth(!reg); };
  $('#f').onsubmit = async e => {
    e.preventDefault();
    try { me = (await api(reg ? '/register' : '/login', 'POST', Object.fromEntries(new FormData(e.target)))).user; render(); }
    catch (x) { $('#e').textContent = x.message; }
  };
}

async function dash() {
  const adm = me.role === 'admin';
  const [ap, rq, nt] = await Promise.all([api('/appointments'), api('/requests'), api('/notifications')]);
  const sum = adm ? await api('/summary') : null;
  const acts = (kind, r) => (adm ? (kind === 'a' ? NEXT_A : NEXT_R)[r.status] || [] : kind === 'a' && ['pending', 'approved'].includes(r.status) ? ['cancelled'] : [])
    .map(s => `<button class="sm" data-k="${kind}" data-id="${r.id}" data-s="${s}">${s === 'cancelled' ? 'Cancel' : s.replace('_', ' ')}</button>`).join('');
  const who = r => adm ? `<td>${esc(r.full_name)}<br>${esc(r.student_no)}</td>` : '';
  const head = adm ? '<th>Student</th>' : '';
  const table = (rows, cols, empty) => rows.length ? `<table><tr>${head}${cols}</tr>${rows.join('')}</table>` : `<p class="empty">${empty}</p>`;

  $('#app').innerHTML = `
  ${adm ? `<div class="stats">${[['Students', sum.students], ['Pending appointments', sum.pendingAppointments], ['Pending requests', sum.pendingRequests], ['All appointments', sum.totalAppointments]].map(([k, v]) => `<div class="card"><b>${v}</b><small>${k}</small></div>`).join('')}</div>` : `
  <div class="row">
    <form id="bf" class="card" style="margin:0;max-width:none"><h2>Book an appointment</h2>
      <select name="type"><option value="grade_verification">Grade verification</option><option value="consultation">Dept Head consultation</option></select>
      <input type="date" name="date" id="ad" min="${new Date().toLocaleDateString('en-CA')}" required>
      <select name="time" id="at" required><option value="">Pick a date first</option></select>
      <input name="notes" placeholder="Notes (optional)"><button>Book appointment</button></form>
    <form id="rf" class="card" style="margin:0;max-width:none"><h2>Send a request</h2>
      <select name="type"><option value="signature">Dept Head signature</option><option value="inquiry">Other inquiry</option><option value="wifi_voucher">Wi-Fi voucher</option></select>
      <textarea name="details" rows="3" placeholder="Describe what you need" required></textarea><button>Send request</button></form>
  </div>`}
  <div class="card"><h2>${adm ? 'All appointments' : 'My appointments'}</h2>${table(ap.map(a => `<tr>${who(a)}<td>${LABEL[a.type]}</td><td>${a.appt_date} ${a.appt_date} ${ampm(a.appt_time)}</td><td>${badge(a.status)}</td><td>${acts('a', a)}</td></tr>`), '<th>Type</th><th>When</th><th>Status</th><th></th>', 'No appointments yet.')}</div>
  <div class="card"><h2>${adm ? 'All requests' : 'My requests'}</h2>${table(rq.map(r => `<tr>${who(r)}<td>${LABEL[r.type]}<br><small>${esc(r.details)}</small></td><td>${badge(r.status)}<br><small>${esc(r.admin_remarks)}</small></td><td>${acts('r', r)}</td></tr>`), '<th>Request</th><th>Status</th><th></th>', 'No requests yet.')}</div>
  <div class="card"><h2>Notifications</h2>${nt.length ? `<ul>${nt.map(n => `<li>${esc(n.message)}</li>`).join('')}</ul>` : '<p class="empty">Nothing new.</p>'}</div>`;

  const submit = url => async e => { e.preventDefault(); try { await api(url, 'POST', Object.fromEntries(new FormData(e.target))); dash(); } catch (x) { alert(x.message); } };
  if (!adm) {
    $('#bf').onsubmit = submit('/appointments'); $('#rf').onsubmit = submit('/requests');
    $('#ad').onchange = async e => {
      const { free } = await api('/slots?date=' + e.target.value);
      $('#at').innerHTML = free.length ? free.map(t => `<option value="${t}">${ampm(t)}</option>`).join('') : '<option value="">No slots (weekends are closed)</option>';
    };
  }
  document.querySelectorAll('[data-k]').forEach(b => b.onclick = async () => {
    const { k, id, s } = b.dataset;
    const remarks = adm && k === 'r' ? prompt('Remarks for the student (optional)') : null;
    try { await api(`/${k === 'a' ? 'appointments' : 'requests'}/${id}/status`, 'PATCH', { status: s, remarks }); dash(); } catch (x) { alert(x.message); }
  });
}
init();
