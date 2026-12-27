import { useState } from 'react';
import { api, useData, State, Form } from './api.jsx';
const gender = ['gender', 'Gender', '', [['female', 'Female'], ['male', 'Male'], ['other', 'Other']]];
export const patientFields = [['name', 'Full name'], ['phone', 'Phone', 'tel'], ['dob', 'Date of birth', 'date'], gender];
const color = { pending: 'warning', approved: 'primary', completed: 'success', rejected: 'danger', cancelled: 'secondary' };

function Slip({ a, children }) {
  return <div className="panel slip">
    <div className="when">{a.appointmentDate}<br />{a.appointmentTime}</div>
    <div className="flex-grow-1"><b>{a.patientId?.userId?.name}</b> with {a.doctorId?.userId?.name}<div>{a.reason}</div></div>
    <span className={`badge text-bg-${color[a.status]}`}>{a.status}</span>{children}
  </div>;
}

export function Appointments({ user }) {
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState();
  const q = useData(`/appointments?page=${page}${status && `&status=${status}`}`);
  async function change(id, next) {
    if (['rejected', 'cancelled'].includes(next) && !confirm(`Mark this appointment as ${next}?`)) return;
    try { await api(`/appointments/${id}/status`, 'PATCH', { status: next }); q.load(); } catch (e) { alert(e.message); }
  }
  const btn = (a, next, text) => <button className="btn btn-sm btn-outline-primary" onClick={() => change(a._id, next)}>{text}</button>;
  return <><h2>Appointments</h2>
    <select className="form-select w-auto mb-3" aria-label="Filter by status" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
      <option value="">All statuses</option>{Object.keys(color).map((s) => <option key={s}>{s}</option>)}</select>
    <State q={q} empty="No appointments here yet.">{(d) => <>
      {d.items.map((a) => <Slip a={a} key={a._id}>
        {user.role !== 'patient' && a.status === 'pending' && <>{btn(a, 'approved', 'Approve')}{btn(a, 'rejected', 'Reject')}</>}
        {user.role !== 'doctor' && ['pending', 'approved'].includes(a.status) && btn(a, 'cancelled', 'Cancel')}
        {user.role === 'doctor' && a.status === 'approved' && <button className="btn btn-sm btn-primary" onClick={() => setOpen(a._id)}>Consult</button>}
        {open === a._id && a.status === 'approved' && <div className="w-100">
          <p>Phone {a.patientId.phone}, born {a.patientId.dob.slice(0, 10)}, {a.patientId.gender}</p>
          <Form label="Save and complete" fields={[['notes', 'Consultation notes'], ['diagnosis', 'Diagnosis'], ['prescription', 'Demo prescription']]}
            submit={async (v) => { await api('/consultations', 'POST', { ...v, appointmentId: a._id }); q.load(); }} /></div>}
      </Slip>)}
      <button className="btn btn-link" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>
      <button className="btn btn-link" disabled={page * 20 >= d.total} onClick={() => setPage(page + 1)}>Next</button></>}</State></>;
}

export function Doctors({ user }) {
  const q = useData('/doctors');
  const [find, setFind] = useState('');
  const [pick, setPick] = useState();
  const admin = user.role === 'admin';
  const fields = [['name', 'Name'], ['specialization', 'Specialization'], ['department', 'Department'], ['fee', 'Fee (₹)', 'number'], ['start', 'Starts', 'time'], ['end', 'Ends', 'time'], ['days', 'Days (0=Sun, e.g. 1,2,3)']];
  const clean = (v) => ({ ...v, days: v.days.split(',').map(Number) });
  async function toggle(d) {
    if (d.active && !confirm('Deactivate this doctor?')) return;
    try { await api(`/doctors/${d._id}`, 'PUT', { active: !d.active }); q.load(); } catch (e) { alert(e.message); }
  }
  return <><h2>Doctors</h2>
    {admin && <details className="panel"><summary>Add a doctor</summary>
      <Form label="Add doctor" fields={[...fields, ['email', 'Email', 'email'], ['password', 'Temporary password', 'password']]} submit={async (v) => { await api('/doctors', 'POST', clean(v)); q.load(); }} /></details>}
    <input className="form-control mb-3" placeholder="Search name or specialization" value={find} onChange={(e) => setFind(e.target.value)} />
    <State q={q} empty="No doctors available yet.">{(list) => list.filter((d) => `${d.userId.name} ${d.specialization}`.toLowerCase().includes(find.toLowerCase())).map((d) =>
      <div className="panel" key={d._id}><h5>{d.userId.name}{!d.active && ' (inactive)'}</h5>
        <p>{d.specialization}, {d.department} department. Fee ₹{d.fee}. {d.days.map((n) => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][n]).join(', ')}, {d.start} to {d.end}.</p>
        {user.role === 'patient' && <button className="btn btn-primary mb-2" onClick={() => setPick(d._id)}>Book appointment</button>}
        {pick === d._id && <Form label="Request appointment" fields={[['appointmentDate', 'Date', 'date'], ['appointmentTime', 'Time (on the hour or half hour)', 'time'], ['reason', 'Reason']]}
          submit={(v) => api('/appointments', 'POST', { ...v, doctorId: d._id })} />}
        {admin && <><details><summary>Edit details</summary><Form label="Save changes" fields={fields} initial={{ ...d, name: d.userId.name, days: d.days.join(',') }}
          submit={async (v) => { await api(`/doctors/${d._id}`, 'PUT', clean(v)); q.load(); }} /></details>
          <button className="btn btn-sm btn-outline-danger mt-2" onClick={() => toggle(d)}>{d.active ? 'Deactivate' : 'Reactivate'}</button></>}
      </div>)}</State></>;
}

export function Dashboard() {
  const q = useData('/admin/stats');
  return <><h2>Clinic overview</h2><State q={q}>{({ recent, ...stats }) => <>
    <div className="row">{Object.entries(stats).map(([k, v]) => <div className="col-6 col-lg" key={k}><div className="panel stat"><strong>{v}</strong>{k[0].toUpperCase() + k.slice(1)}</div></div>)}</div>
    <h4>Recent activity</h4>{recent.map((a) => <Slip a={a} key={a._id} />)}</>}</State></>;
}

export function Patients() {
  const q = useData('/patients');
  return <><h2>Patients</h2><State q={q} empty="No patients registered yet.">{(list) => <div className="panel table-responsive"><table className="table">
    <thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Born</th><th>Gender</th></tr></thead>
    <tbody>{list.map((p) => <tr key={p._id}><td>{p.userId.name}</td><td>{p.userId.email}</td><td>{p.phone}</td><td>{p.dob.slice(0, 10)}</td><td>{p.gender}</td></tr>)}</tbody></table></div>}</State></>;
}

export function Profile() {
  const q = useData('/patients/me');
  return <><h2>My profile</h2><State q={q}>{(p) => <div className="panel"><Form label="Save changes" fields={patientFields} initial={{ ...p, name: p.userId.name, dob: p.dob.slice(0, 10) }} submit={(v) => api('/patients/me', 'PUT', v)} /></div>}</State></>;
}

export function Records() {
  const q = useData('/consultations');
  return <><h2>Consultation records</h2><State q={q} empty="Records appear after a consultation.">{(list) => list.map((c) => <div className="panel" key={c._id}>
    <h5>{c.patientId.userId.name} with {c.doctorId.userId.name}</h5><div>Diagnosis: {c.diagnosis}</div><div>Notes: {c.notes}</div><div>Prescription: {c.prescription || 'None'}</div></div>)}</State></>;
}
