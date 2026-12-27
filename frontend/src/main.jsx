import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route, NavLink, Navigate } from 'react-router-dom';
import 'bootstrap/dist/css/bootstrap.min.css';
import './styles.css';
import { api, Form } from './api.jsx';
import { Appointments, Doctors, Dashboard, Patients, Profile, Records, patientFields } from './pages.jsx';

const NAV = {
  admin: [['/', 'Overview', Dashboard], ['/appointments', 'Appointments', Appointments], ['/doctors', 'Doctors', Doctors], ['/patients', 'Patients', Patients]],
  doctor: [['/', 'Appointments', Appointments], ['/records', 'Records', Records]],
  patient: [['/', 'Doctors', Doctors], ['/appointments', 'Appointments', Appointments], ['/records', 'Records', Records], ['/profile', 'Profile', Profile]]
};

function Login({ done }) {
  const [join, setJoin] = useState(false);
  const creds = [['email', 'Email', 'email'], ['password', 'Password', 'password']];
  async function submit(v) {
    if (join) await api('/auth/register', 'POST', v);
    const { token, user } = await api('/auth/login', 'POST', v);
    sessionStorage.setItem('token', token); sessionStorage.setItem('user', JSON.stringify(user)); done(user);
  }
  return <div className="container py-5" style={{ maxWidth: 620 }}><h1>MediCare</h1><p>Book and manage clinic visits.</p><div className="panel">
    <Form key={String(join)} label={join ? 'Create account' : 'Log in'} fields={join ? [...patientFields, ...creds] : creds} submit={submit} />
    <button className="btn btn-link px-0" onClick={() => setJoin(!join)}>{join ? 'I already have an account' : 'Register as a patient'}</button></div></div>;
}

function App() {
  const [user, setUser] = useState(() => JSON.parse(sessionStorage.getItem('user')));
  if (!user) return <Login done={setUser} />;
  return <div className="shell"><nav className="side"><b>MediCare</b>
    {NAV[user.role].map(([to, text]) => <NavLink key={to} to={to} end>{text}</NavLink>)}
    <button onClick={() => { sessionStorage.clear(); setUser(null); history.replaceState(null, '', '/'); }}>Log out</button></nav>
    <main><Routes>{NAV[user.role].map(([to, , Page]) => <Route key={to} path={to} element={<Page user={user} />} />)}
      <Route path="*" element={<Navigate to="/" replace />} /></Routes></main></div>;
}
createRoot(document.getElementById('root')).render(<BrowserRouter><App /></BrowserRouter>);
