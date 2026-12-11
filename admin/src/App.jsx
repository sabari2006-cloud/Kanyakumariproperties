import { useEffect, useState } from 'react';

const API = import.meta.env.VITE_API_URL || 'http://localhost:5000';
const SITE = import.meta.env.VITE_SITE_URL || 'http://localhost:5173';
const price = (p, purpose) => `₹${p >= 1e7 ? (p / 1e7).toFixed(2) + ' Cr' : p >= 1e5 ? (p / 1e5).toFixed(1) + ' Lac' : p.toLocaleString('en-IN')}${purpose === 'rent' ? '/mo' : ''}`;
const date = t => new Date(t).toLocaleDateString('en-IN');

function LogoMark() { return (
  <svg viewBox="0 0 48 48" width="32" height="32" aria-hidden="true"><defs><linearGradient id="kpg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6366F1"/><stop offset="1" stop-color="#3730A3"/></linearGradient></defs><rect width="48" height="48" rx="12" fill="url(#kpg)"/><circle cx="24" cy="13" r="6" fill="#F97316"/><path d="M10 28 24 17l14 11" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M15 27v10h18V27L24 20z" fill="#fff"/><rect x="21" y="30" width="6" height="7" rx="1" fill="#4338CA"/><path d="M6 42q4-3 8 0t8 0 8 0 8 0 4 0" fill="none" stroke="#A5B4FC" stroke-width="2" stroke-linecap="round"/></svg>
); }
export default function App() {
  const [token, setToken] = useState(() => { try { return localStorage.getItem('pn-admin') || ''; } catch { return ''; } });
  const [tab, setTab] = useState('overview');
  const [data, setData] = useState(null);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('all');
  const [err, setErr] = useState('');

  const call = async (path, method = 'GET', body) => {
    const r = await fetch(API + path, { method, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: body && JSON.stringify(body) });
    const d = await r.json();
    if (r.status === 401) { logout(); throw new Error(d.error); }
    if (!r.ok) throw new Error(d.error);
    return d;
  };
  const refresh = () => call('/api/admin/overview').then(setData).catch(e => setErr(e.message));
  useEffect(() => { if (token) refresh(); }, [token]);
  const logout = () => { setToken(''); setData(null); try { localStorage.removeItem('pn-admin'); } catch {} };
  const act = async (path, method, body, ask) => { if (ask && !window.confirm(ask)) return; await call(path, method, body); refresh(); };

  if (!token) return <Login onIn={t => { setToken(t); try { localStorage.setItem('pn-admin', t); } catch {} }} />;
  if (!data) return <p className="wait">{err || 'Loading…'}</p>;

  const s = q.toLowerCase();
  const props = data.properties.filter(p =>
    (filter === 'all' || (filter === 'pending' && !p.verified) || (filter === 'hidden' && p.hidden) || p.purpose === filter) &&
    `${p.title} ${p.city} ${p.locality} ${p.contact}`.toLowerCase().includes(s));
  const users = data.users.filter(u => `${u.name} ${u.email} ${u.phone}`.toLowerCase().includes(s));
  const enquiries = data.enquiries.filter(e => `${e.name} ${e.phone} ${e.property}`.toLowerCase().includes(s));
  const TABS = [['overview', 'Overview'], ['properties', `Properties (${data.properties.length})`], ['users', `Users (${data.users.length})`], ['enquiries', `Enquiries (${data.enquiries.length})`]];

  return (
    <div className="shell">
      <aside className="side">
        <div className="brand"><LogoMark /> <span className="bt"><b>Kanyakumari</b> Properties <i>Admin</i></span></div>
        {TABS.map(([k, l]) => <button key={k} className={tab === k ? 'on' : ''} onClick={() => { setTab(k); setQ(''); }}>{l}</button>)}
        <a href={SITE} target="_blank" rel="noreferrer">Open website ↗</a>
        <button className="out" onClick={logout}>Log out</button>
      </aside>

      <main>
        <header>
          <h1>{TABS.find(t => t[0] === tab)[1].replace(/ \(.*/, '')}</h1>
          {tab !== 'overview' && <input placeholder="Search…" value={q} onChange={e => setQ(e.target.value)} />}
          <button className="ghost" onClick={refresh}>Refresh</button>
        </header>
        {err && <p className="err" onClick={() => setErr('')}>{err}</p>}

        {tab === 'overview' && <>
          <div className="stats">
            {[['Total listings', data.stats.properties], ['For sale', data.stats.forSale], ['For rent', data.stats.forRent], ['Awaiting verification', data.stats.pending],
              ['Registered users', data.stats.users], ['Enquiries', data.stats.enquiries], ['Total views', data.stats.views]].map(([l, v]) =>
              <div key={l}><b>{v}</b>{l}</div>)}
          </div>
          <h2>Waiting for verification</h2>
          <Table rows={data.properties.filter(p => !p.verified).slice(0, 5)} act={act} />
        </>}

        {tab === 'properties' && <>
          <div className="pills">{['all', 'pending', 'sale', 'rent', 'hidden'].map(f => <button key={f} className={filter === f ? 'on' : ''} onClick={() => setFilter(f)}>{f}</button>)}</div>
          <Table rows={props} act={act} />
        </>}

        {tab === 'users' && <div className="table"><table>
          <thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Role</th><th>Listings</th><th>Status</th><th></th></tr></thead>
          <tbody>{users.map(u => <tr key={u.id}>
            <td>{u.name}</td><td>{u.email}</td><td>{u.phone}</td><td className="cap">{u.role}</td><td>{u.listings}</td>
            <td><span className={u.blocked ? 'badge red' : 'badge brand'}>{u.blocked ? 'Blocked' : 'Active'}</span></td>
            <td><button className="ghost" onClick={() => act(`/api/admin/users/${u.id}`, 'PATCH', { blocked: !u.blocked }, u.blocked ? '' : `Block ${u.name}? They will be logged out.`)}>{u.blocked ? 'Unblock' : 'Block'}</button></td>
          </tr>)}</tbody></table>{!users.length && <p className="empty">No users yet.</p>}</div>}

        {tab === 'enquiries' && <div className="table"><table>
          <thead><tr><th>Date</th><th>Name</th><th>Phone</th><th>Property</th><th>Message</th><th></th></tr></thead>
          <tbody>{enquiries.map(e => <tr key={e.id}>
            <td>{date(e.createdAt)}</td><td>{e.name}</td><td><a href={`tel:${e.phone}`}>{e.phone}</a></td><td>{e.property}</td><td>{e.message}</td>
            <td><button className="ghost red" onClick={() => act(`/api/admin/enquiries/${e.id}`, 'DELETE', null, 'Delete this enquiry?')}>Delete</button></td>
          </tr>)}</tbody></table>{!enquiries.length && <p className="empty">No enquiries yet.</p>}</div>}
      </main>
    </div>
  );
}

function Table({ rows, act }) {
  if (!rows.length) return <p className="empty">Nothing here.</p>;
  return <div className="table"><table>
    <thead><tr><th>Property</th><th>Location</th><th>Price</th><th>Posted by</th><th>Views</th><th>Status</th><th>Actions</th></tr></thead>
    <tbody>{rows.map(p => <tr key={p.id} className={p.hidden ? 'dim' : ''}>
      <td><b>{p.title}</b><br /><small className="cap">{p.type}, {p.purpose === 'rent' ? 'rent' : 'sale'} · {date(p.createdAt)}</small></td>
      <td>{p.locality}, {p.city}</td><td>{price(p.price, p.purpose)}</td>
      <td className="cap">{p.contact}<br /><small>{p.postedBy} · {p.phone}</small></td><td>{p.views}</td>
      <td>{p.verified ? <span className="badge brand">Verified</span> : <span className="badge amber">Pending</span>}{p.hidden && <span className="badge red">Hidden</span>}</td>
      <td className="acts">
        <button className="ghost" onClick={() => act(`/api/admin/properties/${p.id}`, 'PATCH', { verified: !p.verified })}>{p.verified ? 'Unverify' : 'Verify'}</button>
        <button className="ghost" onClick={() => act(`/api/admin/properties/${p.id}`, 'PATCH', { hidden: !p.hidden })}>{p.hidden ? 'Show' : 'Hide'}</button>
        <button className="ghost red" onClick={() => act(`/api/admin/properties/${p.id}`, 'DELETE', null, `Delete “${p.title}” permanently?`)}>Delete</button>
      </td>
    </tr>)}</tbody></table></div>;
}

function Login({ onIn }) {
  const [f, setF] = useState({ email: '', password: '' });
  const [err, setErr] = useState('');
  const go = async e => {
    e.preventDefault();
    try {
      const r = await fetch(`${API}/api/admin/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(f) });
      const d = await r.json();
      r.ok ? onIn(d.token) : setErr(d.error);
    } catch { setErr('Can’t reach the server. Run “npm start” in the server folder.'); }
  };
  return <div className="login"><form onSubmit={go}>
    <div className="brand"><LogoMark /> <span className="bt"><b>Kanyakumari</b> Properties <i>Admin</i></span></div>
    <input type="email" placeholder="Admin email" required value={f.email} onChange={e => setF({ ...f, email: e.target.value })} />
    <input type="password" placeholder="Password" required value={f.password} onChange={e => setF({ ...f, password: e.target.value })} />
    {err && <p className="err">{err}</p>}
    <button>Log in</button>
  </form></div>;
}
