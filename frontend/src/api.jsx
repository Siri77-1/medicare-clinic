import { useCallback, useEffect, useState } from 'react';
const BASE = import.meta.env.VITE_API_URL || '/api';
export async function api(path, method = 'GET', body) {
  const token = sessionStorage.getItem('token');
  const res = await fetch(BASE + path, { method, headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) }, body: body && JSON.stringify(body) });
  const json = await res.json().catch(() => ({ message: 'Server unreachable' }));
  if (res.status === 401 && token) { sessionStorage.clear(); location.assign('/'); }
  if (!res.ok) throw new Error(json.message);
  return json.data;
}
export function useData(path) {
  const [s, set] = useState({});
  const load = useCallback(() => api(path).then((data) => set({ data })).catch((e) => set({ error: e.message })), [path]);
  useEffect(() => { set({}); load(); }, [load]);
  return { ...s, load };
}
export function State({ q, empty, children }) {
  if (q.error) return <div className="alert alert-danger">{q.error}</div>;
  if (!q.data) return <div className="spinner-border text-info" role="status" aria-label="Loading" />;
  const list = q.data.items || q.data;
  return Array.isArray(list) && !list.length ? <div className="panel">{empty}</div> : children(q.data);
}
export function Form({ fields, submit, label, initial = {} }) {
  const [msg, setMsg] = useState();
  const [busy, setBusy] = useState(false);
  async function onSubmit(e) {
    e.preventDefault(); setBusy(true); setMsg();
    const form = e.target;
    try { await submit(Object.fromEntries(new FormData(form))); setMsg({ type: 'success', text: 'Saved' }); }
    catch (err) { setMsg({ type: 'danger', text: err.message }); }
    setBusy(false);
  }
  return <form onSubmit={onSubmit} className="row g-2">
    {fields.map(([name, text, type = 'text', options]) => <label className="col-md-6" key={name}>{text}
      {options ? <select name={name} className="form-select" required defaultValue={initial[name]}>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
        : <input name={name} type={type} className="form-control" required={name !== 'prescription'} defaultValue={initial[name]} />}</label>)}
    {msg && <div className={`alert alert-${msg.type} mb-0`}>{msg.text}</div>}
    <div><button className="btn btn-primary" disabled={busy}>{busy ? 'Please wait…' : label}</button></div>
  </form>;
}
