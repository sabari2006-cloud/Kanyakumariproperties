import { useEffect, useState } from 'react';

const API = import.meta.env.VITE_API_URL || 'http://localhost:5000';
const TABS = [{ label: 'Buy', purpose: 'sale' }, { label: 'Rent', purpose: 'rent' }, { label: 'Plots', purpose: 'sale', type: 'plot' }, { label: 'Land', purpose: 'sale', type: 'land' }, { label: 'Commercial', purpose: 'sale', type: 'commercial' }];
const TYPES = ['apartment', 'house', 'villa', 'plot', 'land', 'commercial'];
const ICON = { apartment: '🏢', house: '🏡', villa: '🏘️', plot: '📐', land: '🌴', commercial: '🏬' };
const AMENITIES = ['Parking', 'Lift', 'Power backup', 'Security', 'Gym', 'Garden', 'Borewell', 'Gated', 'Corner plot'];
const BUDGETS = [['', 'Any'], ['30000', 'Up to ₹30k/mo'], ['5000000', 'Up to ₹50 Lac'], ['10000000', 'Up to ₹1 Cr'], ['50000000', 'Up to ₹5 Cr']];
const EMPTY = { title: '', purpose: 'sale', type: 'apartment', city: '', locality: '', price: '', area: '', unit: 'sq ft', bedrooms: '', furnishing: 'unfurnished', description: '', amenities: [], images: [] };
const price = (p, purpose) => `₹${p >= 1e7 ? (p / 1e7).toFixed(2) + ' Cr' : p >= 1e5 ? (p / 1e5).toFixed(1) + ' Lac' : p.toLocaleString('en-IN')}${purpose === 'rent' ? '/mo' : ''}`;
const ago = t => { const d = Math.floor((Date.now() - t) / 864e5); return d ? `${d}d ago` : 'Today'; };
const store = (k, v) => { try { v === undefined ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };

async function call(path, opts = {}, token) {
  const r = await fetch(API + path, { ...opts, headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) } });
  const d = await r.json();
  if (!r.ok) throw new Error(d.error || 'Something went wrong');
  return d;
}
function Pic({ p, big }) {
  const [bad, setBad] = useState(false);
  const n = p.images?.length || 0;
  if (!n || bad) return <div className={`pic ${p.type} ${big ? 'big' : ''}`}>{ICON[p.type]}</div>;
  return <div className="pic-wrap"><img className={big ? 'pic big' : 'pic'} src={p.images[0]} alt={p.title} loading="lazy" onError={() => setBad(true)} />
    {!big && n > 1 && <span className="count">📷 {n}</span>}</div>;
}

function LogoMark() { return (
  <svg viewBox="0 0 48 48" width="40" height="40" aria-hidden="true"><defs><linearGradient id="kpg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6366F1"/><stop offset="1" stop-color="#3730A3"/></linearGradient></defs><rect width="48" height="48" rx="12" fill="url(#kpg)"/><circle cx="24" cy="13" r="6" fill="#F97316"/><path d="M10 28 24 17l14 11" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M15 27v10h18V27L24 20z" fill="#fff"/><rect x="21" y="30" width="6" height="7" rx="1" fill="#4338CA"/><path d="M6 42q4-3 8 0t8 0 8 0 8 0 4 0" fill="none" stroke="#A5B4FC" stroke-width="2" stroke-linecap="round"/></svg>
); }
export default function App() {
  const [auth, setAuth] = useState(() => load('pn-auth', null));
  const [page, setPage] = useState('home');
  const [theme, setTheme] = useState(() => load('pn-theme', 'dark'));
  useEffect(() => { document.documentElement.dataset.theme = theme; store('pn-theme', theme); }, [theme]);
  const [tab, setTab] = useState(0);
  const [fl, setFl] = useState({ q: '', type: '', maxPrice: '', bhk: '', furnishing: '', postedBy: '', verified: '', sort: 'new' });
  const [list, setList] = useState([]);
  const [error, setError] = useState('');
  const [open, setOpen] = useState(null);
  const [modal, setModal] = useState('');
  const [saved, setSaved] = useState(() => load('pn-saved', []));
  const t = TABS[tab];
  const set = (k, v) => setFl(s => ({ ...s, [k]: v }));

  const search = async () => {
    const params = new URLSearchParams(Object.entries({ ...fl, purpose: t.purpose, type: t.type || fl.type }).filter(([, v]) => v));
    try { setList(await call(`/api/properties?${params}`)); setError(''); if (fl.q) store('pn-searches', [`${t.label} in ${fl.q}`, ...load('pn-searches', []).filter(x => x !== `${t.label} in ${fl.q}`)].slice(0, 5)); }
    catch { setError('Can’t reach the server. Run “npm start” in the server folder.'); }
  };
  useEffect(() => { search(); }, [tab, fl.type, fl.maxPrice, fl.bhk, fl.furnishing, fl.postedBy, fl.verified, fl.sort]);
  useEffect(() => store('pn-saved', saved), [saved]);

  const toggleSave = id => setSaved(s => s.includes(id) ? s.filter(x => x !== id) : [...s, id]);
  const openProp = async id => { setOpen(await call(`/api/properties/${id}`)); store('pn-recent', [id, ...load('pn-recent', []).filter(x => x !== id)].slice(0, 8)); };
  const go = (i, extra = {}) => { setTab(i); setFl(s => ({ ...s, type: '', bhk: '', postedBy: '', ...extra })); setPage('search'); window.scrollTo(0, 0); };
  const logout = () => { setAuth(null); store('pn-auth'); setPage('search'); };
  const [pending, setPending] = useState(null); // action to finish after login
  const needLogin = then => { if (auth) return then(); setPending(() => then); setModal('login'); };
  const shown = page === 'saved' ? list.filter(p => saved.includes(p.id)) : list;

  return (
    <div className="app">
      <nav className="nav">
        <button className="logo" onClick={() => setPage('home')} aria-label="Kanyakumari Properties home"><LogoMark /><span className="lt"><strong>Kanyakumari</strong><em>Properties</em></span></button>
        <div className="links">
          {TABS.map((x, i) => <button key={x.label} className={page === 'search' && i === tab ? 'on' : ''} onClick={() => { setTab(i); setPage('search'); }}>{x.label}</button>)}
          <button className={page === 'saved' ? 'on' : ''} onClick={() => setPage('saved')}>♥ Shortlist ({saved.length})</button>
        </div>
        {auth ? <>
          <button className="link" onClick={() => setPage('dash')}>My dashboard</button>
          <button className="link" onClick={logout}>Log out</button>
        </> : <button className="link" onClick={() => setModal('login')}>Log in</button>}
        <button className="cta" onClick={() => needLogin(() => setModal('post'))}>+ Post property</button>
        <button className="theme" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`} title={theme === 'dark' ? 'Light mode' : 'Dark mode'}>{theme === 'dark' ? '☀️' : '🌙'}</button>
      </nav>

      {page === 'home' ? <Home auth={auth} go={go} openProp={openProp} needLogin={needLogin} saved={saved} toggle={id => needLogin(() => toggleSave(id))} onPost={() => needLogin(() => setModal('post'))} onLogin={() => setModal('login')} />
      : page === 'dash' ? <Dashboard auth={auth} onOpen={openProp} /> : <>
        <form className="bar" onSubmit={e => { e.preventDefault(); search(); }}>
          <span>📍</span>
          <input placeholder={`Search ${t.label.toLowerCase()} by city or locality`} value={fl.q} onChange={e => set('q', e.target.value)} />
          <button>Search</button>
        </form>
        <div className="layout">
          <aside className="filters">
            <div className="fhead"><b>🎯 Filters</b><button type="button" onClick={() => setFl(s => ({ ...s, type: '', maxPrice: '', bhk: '', furnishing: '', postedBy: '', verified: '' }))}>Clear all</button></div>
            {!t.type && <><h4><i>🏠</i>Property type</h4><Chips opts={['', ...TYPES]} val={fl.type} on={v => set('type', v)} /></>}
            <h4><i>💰</i>Budget</h4>
            {BUDGETS.map(([v, l]) => <label key={l} className="radio"><input type="radio" checked={fl.maxPrice === v} onChange={() => set('maxPrice', v)} /> {l}</label>)}
            {!['plot', 'land'].includes(t.type || fl.type) && <>
              <h4><i>🛏️</i>Bedrooms</h4><Chips opts={['', '1', '2', '3', '4']} val={fl.bhk} on={v => set('bhk', v)} fmt={v => v ? `${v}+ BHK` : 'Any'} />
              <h4><i>🛋️</i>Furnishing</h4><Chips opts={['', 'furnished', 'semi', 'unfurnished']} val={fl.furnishing} on={v => set('furnishing', v)} />
            </>}
            <h4><i>👤</i>Posted by</h4><Chips opts={['', 'owner', 'dealer', 'builder']} val={fl.postedBy} on={v => set('postedBy', v)} />
            <label className="radio check"><input type="checkbox" checked={!!fl.verified} onChange={e => set('verified', e.target.checked ? '1' : '')} /> ✅ Verified only</label>
          </aside>
          <main>
            <div className="head">
              <h2>{page === 'saved' ? `${shown.length} shortlisted` : `${shown.length} ${t.label === 'Rent' ? 'rentals' : 'properties'}`}</h2>
              <select value={fl.sort} onChange={e => set('sort', e.target.value)}>
                <option value="new">Newest first</option><option value="low">Price: low to high</option>
                <option value="high">Price: high to low</option><option value="popular">Most viewed</option>
              </select>
            </div>
            {error && <p className="note">{error}</p>}
            {!shown.length && !error && <p className="note">{page === 'saved' ? 'Tap ♡ on a property to shortlist it.' : 'Nothing matches. Widen the budget or clear a filter.'}</p>}
            {shown.map(p => (
              <article key={p.id} className="row" onClick={() => openProp(p.id)}>
                <Pic p={p} />
                <div className="info">
                  <h3>{p.title} {p.verified && <span className="ok">✓ Verified</span>}{p.views >= 3 && <span className="hot">🔥 Popular</span>}</h3>
                  <p className="loc">{p.locality}, {p.city}</p>
                  <div className="facts">
                    <span><b>{p.area}</b> {p.unit}</span>
                    {p.bedrooms > 0 && <span><b>{p.bedrooms}</b> BHK</span>}
                    {p.furnishing && p.furnishing !== 'na' && <span>{p.furnishing}</span>}
                  </div>
                  <p className="by">By {p.postedBy} · {ago(p.createdAt)}</p>
                </div>
                <div className="side">
                  <button className="heart" aria-label="Shortlist" onClick={e => { e.stopPropagation(); needLogin(() => toggleSave(p.id)); }}>{saved.includes(p.id) ? '♥' : '♡'}</button>
                  <strong>{price(p.price, p.purpose)}</strong>
                  {p.purpose === 'sale' && p.area > 0 && p.unit === 'sq ft' && <small>₹{Math.round(p.price / p.area).toLocaleString('en-IN')}/sq ft</small>}
                  <button className="outline" onClick={e => { e.stopPropagation(); needLogin(() => openProp(p.id)); }}>Contact</button>
                </div>
              </article>
            ))}
          </main>
        </div>
      </>}

      {open && <Detail p={open} close={() => setOpen(null)} saved={saved.includes(open.id)} toggle={() => needLogin(() => toggleSave(open.id))} auth={auth} needLogin={needLogin} />}
      {modal === 'login' && <Login reason={pending ? 'Log in to continue' : ''} close={() => { setModal(''); setPending(null); }}
        done={a => { setAuth(a); store('pn-auth', a); setModal(''); if (pending) { pending(a); setPending(null); } }} />}
      {modal === 'post' && <Post auth={auth} close={() => setModal('')} done={() => { setModal(''); search(); }} />}
    </div>
  );
}

function Chips({ opts, val, on, fmt = v => v ? `${ICON[v] || ''} ${v}` : 'All' }) {
  return <div className="chips">{opts.map(o => <button key={o || 'all'} type="button" className={val === o ? 'chip on' : 'chip'} onClick={() => on(o)}>{fmt(o)}</button>)}</div>;
}

function Detail({ p, close, saved, toggle, auth, needLogin }) {
  const [img, setImg] = useState(0);
  const [lead, setLead] = useState({ name: auth?.user.name || '', phone: auth?.user.phone || '', message: `I'm interested in “${p.title}”.` });
  const [sent, setSent] = useState('');
  const [emi, setEmi] = useState({ loan: Math.round(p.price * 0.8), rate: 8.5, years: 20 });
  const r = emi.rate / 1200, n = emi.years * 12;
  const monthly = r ? (emi.loan * r * (1 + r) ** n) / ((1 + r) ** n - 1) : emi.loan / n;
  const send = e => {
    e.preventDefault();
    needLogin(async a => {
      try { await call('/api/enquiries', { method: 'POST', body: JSON.stringify({ ...lead, propertyId: p.id }) }, (a || auth).token); setSent('Enquiry sent. The owner will call you.'); }
      catch (err) { setSent(err.message); }
    });
  };
  const ring = () => needLogin(() => { window.location.href = `tel:${p.phone}`; });
  return (
    <div className="shade" onClick={close}>
      <aside className="drawer" onClick={e => e.stopPropagation()}>
        <button className="x" onClick={close} aria-label="Close">✕</button>
        {p.images?.length ? <>
          <img className="pic big" src={p.images[img]} alt={p.title} onError={e => { e.currentTarget.style.visibility = 'hidden'; }} />
          {p.images.length > 1 && <div className="thumbs">{p.images.map((s, i) => <img key={i} src={s} alt="" className={i === img ? 'on' : ''} onClick={() => setImg(i)} onError={e => { e.currentTarget.style.display = 'none'; }} />)}</div>}
        </> : <Pic p={p} big />}
        <h2>{p.title}</h2>
        <p className="loc">{p.locality}, {p.city} · {p.views} views</p>
        <div className="price-row"><strong className="big-price">{price(p.price, p.purpose)}</strong><button className="outline" onClick={toggle}>{saved ? '♥ Shortlisted' : '♡ Shortlist'}</button></div>
        <div className="facts">
          <span><b>{p.area}</b> {p.unit}</span>{p.bedrooms > 0 && <span><b>{p.bedrooms}</b> BHK</span>}
          <span>{p.type}</span>{p.furnishing !== 'na' && <span>{p.furnishing}</span>}<span>by {p.postedBy}</span>
        </div>
        <p>{p.description}</p>
        {p.amenities?.length > 0 && <><h4>Amenities</h4><div className="chips">{p.amenities.map(a => <span key={a} className="chip">{a}</span>)}</div></>}
        <iframe className="map" title="Map" loading="lazy" src={`https://maps.google.com/maps?q=${encodeURIComponent(`${p.locality}, ${p.city}`)}&output=embed`} />

        <h4>Contact {p.contact}</h4>
        <button className="cta call wide" onClick={ring}>{auth ? `Call ${p.phone}` : 'Log in to see number and call'}</button>
        <form className="lead" onSubmit={send}>
          <div className="two"><input placeholder="Your name" required value={lead.name} onChange={e => setLead({ ...lead, name: e.target.value })} />
            <input placeholder="Phone" required value={lead.phone} onChange={e => setLead({ ...lead, phone: e.target.value })} /></div>
          <textarea rows="2" value={lead.message} onChange={e => setLead({ ...lead, message: e.target.value })} />
          <button className="cta wide">Send enquiry</button>
          {sent && <p className="note">{sent}</p>}
        </form>

        {p.purpose === 'sale' && <div className="emi">
          <h4>Home loan EMI</h4>
          <label>Loan ₹{emi.loan.toLocaleString('en-IN')}<input type="range" min="0" max={p.price} step="10000" value={emi.loan} onChange={e => setEmi({ ...emi, loan: +e.target.value })} /></label>
          <div className="two">
            <label>Rate %<input type="number" step="0.1" value={emi.rate} onChange={e => setEmi({ ...emi, rate: +e.target.value })} /></label>
            <label>Years<input type="number" value={emi.years} onChange={e => setEmi({ ...emi, years: +e.target.value || 1 })} /></label>
          </div>
          <p className="big-price">₹{Math.round(monthly).toLocaleString('en-IN')}/month</p>
        </div>}
      </aside>
    </div>
  );
}

function Login({ close, done, reason }) {
  const [mode, setMode] = useState('otp');
  const [step, setStep] = useState(1);
  const [f, setF] = useState({ name: '', email: '', phone: '', password: '', role: 'owner', code: '' });
  const [isNew, setIsNew] = useState(false);
  const [info, setInfo] = useState('');
  const [err, setErr] = useState('');
  const [wait, setWait] = useState(0);
  useEffect(() => { if (wait > 0) { const t = setTimeout(() => setWait(wait - 1), 1000); return () => clearTimeout(t); } }, [wait]);
  const inp = (k, ph, type = 'text', extra = {}) => <input type={type} placeholder={ph} required value={f[k]} onChange={e => setF({ ...f, [k]: e.target.value })} {...extra} />;
  const sendOtp = async () => {
    setErr('');
    try {
      const d = await call('/api/otp/send', { method: 'POST', body: JSON.stringify({ phone: f.phone }) });
      setIsNew(d.isNew); setStep(2); setWait(30);
      setInfo(d.devOtp ? `Test mode: your OTP is ${d.devOtp} (also printed in the server terminal)` : `OTP sent to +91 ${f.phone}`);
    } catch (x) { setErr(x.message); }
  };
  const go = async e => {
    e.preventDefault(); setErr('');
    try {
      if (mode === 'otp') return step === 1 ? sendOtp() : done(await call('/api/otp/verify', { method: 'POST', body: JSON.stringify(f) }));
      done(await call(mode === 'login' ? '/api/login' : '/api/register', { method: 'POST', body: JSON.stringify(f) }));
    } catch (x) { setErr(x.message); }
  };
  return (
    <div className="shade center" onClick={close}>
      <form className="dialog" onClick={e => e.stopPropagation()} onSubmit={go}>
        {reason && <p className="note">{reason}. Calling, shortlisting and enquiries need an account.</p>}
        <h2>{mode === 'otp' ? '📱 Log in with mobile' : mode === 'login' ? 'Log in with email' : 'Sign up with email'}</h2>
        {mode === 'otp' ? <>
          {step === 1 ? <>
            <div className="phone"><span>+91</span>{inp('phone', '10-digit mobile number', 'tel', { maxLength: 10, inputMode: 'numeric', autoFocus: true })}</div>
            <button className="cta wide">Get OTP</button>
          </> : <>
            <p className="muted">Enter the 6-digit OTP sent to +91 {f.phone} · <button type="button" className="linkbtn" onClick={() => { setStep(1); setInfo(''); }}>Change</button></p>
            {info && <p className="note">{info}</p>}
            {inp('code', '● ● ● ● ● ●', 'text', { maxLength: 6, inputMode: 'numeric', autoComplete: 'one-time-code', autoFocus: true, className: 'otp' })}
            {isNew && <>{inp('name', 'Your full name')}<Chips opts={['owner', 'dealer', 'builder']} val={f.role} on={v => setF({ ...f, role: v })} fmt={v => `I’m a ${v}`} /></>}
            <button className="cta wide">Verify and continue</button>
            <button type="button" className="linkbtn" disabled={wait > 0} onClick={sendOtp}>{wait > 0 ? `Resend OTP in ${wait}s` : 'Resend OTP'}</button>
          </>}
        </> : <>
          {mode === 'register' && <>{inp('name', 'Full name')}{inp('phone', 'Phone')}
            <Chips opts={['owner', 'dealer', 'builder']} val={f.role} on={v => setF({ ...f, role: v })} fmt={v => `I’m a ${v}`} /></>}
          {inp('email', 'Email', 'email')}{inp('password', 'Password', 'password')}
          <button className="cta wide">{mode === 'login' ? 'Log in' : 'Create account'}</button>
          <button type="button" className="linkbtn" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>{mode === 'login' ? 'New here? Sign up with email' : 'Have an account? Log in'}</button>
        </>}
        {err && <p className="note err">{err}</p>}
        <button type="button" className="linkbtn" onClick={() => { setMode(mode === 'otp' ? 'login' : 'otp'); setStep(1); setErr(''); }}>{mode === 'otp' ? 'Use email and password instead' : '📱 Use mobile OTP instead'}</button>
      </form>
    </div>
  );
}

function Post({ auth, close, done }) {
  const [form, setForm] = useState(EMPTY);
  const [err, setErr] = useState('');
  const f = k => ({ value: form[k], onChange: e => setForm({ ...form, [k]: e.target.value }) });
  const addImages = files => [...files].slice(0, 5).forEach(file => {
    const r = new FileReader();
    r.onload = () => setForm(s => ({ ...s, images: [...s.images, r.result].slice(0, 5) }));
    r.readAsDataURL(file);
  });
  const submit = async e => {
    e.preventDefault();
    try { await call('/api/properties', { method: 'POST', body: JSON.stringify(form) }, auth.token); done(); }
    catch (x) { setErr(x.message); }
  };
  return (
    <div className="shade center" onClick={close}>
      <form className="dialog" onClick={e => e.stopPropagation()} onSubmit={submit}>
        <h2>List your property</h2>
        <div className="seg">{['sale', 'rent'].map(v => <button type="button" key={v} className={form.purpose === v ? 'on' : ''} onClick={() => setForm({ ...form, purpose: v })}>{v === 'sale' ? 'Sell' : 'Rent out'}</button>)}</div>
        <Chips opts={TYPES} val={form.type} on={v => setForm({ ...form, type: v })} />
        <input placeholder="Title, e.g. 2 BHK near bus stand" required {...f('title')} />
        <div className="two"><input placeholder="City" required {...f('city')} /><input placeholder="Locality" {...f('locality')} /></div>
        <div className="two"><input type="number" placeholder="Price (₹)" required {...f('price')} /><input type="number" placeholder="Bedrooms" {...f('bedrooms')} /></div>
        <div className="two"><input type="number" placeholder="Area" {...f('area')} />
          <select {...f('unit')}><option>sq ft</option><option>cents</option><option>acres</option></select></div>
        <select {...f('furnishing')}><option value="unfurnished">Unfurnished</option><option value="semi">Semi-furnished</option><option value="furnished">Furnished</option><option value="na">Not applicable</option></select>
        <h4>Amenities</h4>
        <div className="chips">{AMENITIES.map(a => <button type="button" key={a} className={form.amenities.includes(a) ? 'chip on' : 'chip'}
          onClick={() => setForm(s => ({ ...s, amenities: s.amenities.includes(a) ? s.amenities.filter(x => x !== a) : [...s.amenities, a] }))}>{a}</button>)}</div>
        <textarea rows="3" placeholder="Description" {...f('description')} />
        <label className="upload">📷 Add up to 5 photos<input type="file" accept="image/*" multiple onChange={e => addImages(e.target.files)} /></label>
        {form.images.length > 0 && <div className="thumbs">{form.images.map((s, i) => <img key={i} src={s} alt="" />)}</div>}
        {err && <p className="note">{err}</p>}
        <button className="cta wide">Post property</button>
      </form>
    </div>
  );
}

function Dashboard({ auth, onOpen }) {
  const [d, setD] = useState({ properties: [], enquiries: [] });
  const get = () => call('/api/my/dashboard', {}, auth.token).then(setD).catch(() => {});
  useEffect(() => { get(); }, []);
  const del = async id => { await call(`/api/properties/${id}`, { method: 'DELETE' }, auth.token); get(); };
  const views = d.properties.reduce((s, p) => s + p.views, 0);
  return (
    <div className="dash">
      <h2>Hello, {auth.user.name}</h2>
      <div className="stats"><div><b>{d.properties.length}</b>Listings</div><div><b>{views}</b>Views</div><div><b>{d.enquiries.length}</b>Enquiries</div></div>
      <h3>My listings</h3>
      {!d.properties.length && <p className="note">You haven’t posted a property yet.</p>}
      {d.properties.map(p => <div key={p.id} className="row slim"><span onClick={() => onOpen(p.id)}>{p.title}, {p.city} — {price(p.price, p.purpose)} · {p.views} views</span><button className="outline" onClick={() => del(p.id)}>Delete</button></div>)}
      <h3>Enquiries received</h3>
      {!d.enquiries.length && <p className="note">Enquiries from buyers and tenants will show up here.</p>}
      {d.enquiries.map(e => <div key={e.id} className="row slim"><span><b>{e.name}</b> ({e.phone}): {e.message}</span><span className="acts2"><a href={`tel:${e.phone}`}>📞 Call</a><a href={`https://wa.me/91${String(e.phone).replace(/\D/g, '').slice(-10)}?text=${encodeURIComponent('Hi ' + e.name + ', thanks for your enquiry on Kanyakumari Properties.')}`} target="_blank" rel="noreferrer">💬 WhatsApp</a>{e.alert === 'sent' && <small>✅ alert sent</small>}</span></div>)}
    </div>
  );
}

// ================= Home page (99acres-style) =================
const U = id => `https://images.unsplash.com/photo-${id}?w=1200&q=70&auto=format&fit=crop`;
const SLIDES = [
  { title: 'Homes that are ready when you are', sub: '2 & 3 BHK apartments, ready to move', img: U('1545324418-cc1a3fa10c00') },
  { title: 'Own a plot, build your way', sub: 'DTCP approved plots with clear titles', img: U('1500382017468-9049fed747ef') },
  { title: 'Rent a home in days, not weeks', sub: 'Verified owners, zero brokerage options', img: U('1522708323590-d24dbb6b0267') },
];
const PROJECTS = [
  { name: 'Green Meadows Phase 2', builder: 'Sri Lakshmi Builders', loc: 'Vadasery, Nagercoil', bhk: '2, 3 BHK Apartments', price: '₹45 Lac – 82 Lac', img: U('1545324418-cc1a3fa10c00'), phone: '9876501001' },
  { name: 'Palm Grove Villas', builder: 'Cape Homes', loc: 'Kottar, Nagercoil', bhk: '3, 4 BHK Villas', price: '₹1.1 Cr – 1.6 Cr', img: U('1570129477492-45c003edd2be'), phone: '9876501002' },
  { name: 'Lakeview Residency', builder: 'Vasanth Constructions', loc: 'Velachery, Chennai', bhk: '2, 3 BHK Apartments', price: '₹78 Lac – 1.3 Cr', img: U('1564013799919-ab600027ffc6'), phone: '9876501003' },
];
const BUILDERS = [['Sri Lakshmi Builders', 12], ['Cape Homes', 8], ['Vasanth Constructions', 15], ['Kaveri Developers', 6]];

function Home({ auth, go, openProp, needLogin, saved, toggle, onPost, onLogin }) {
  const [all, setAll] = useState([]);
  const [slide, setSlide] = useState(0);
  const [htab, setHtab] = useState(0);
  const [q, setQ] = useState('');
  const [shown, setShown] = useState({});
  const recent = load('pn-recent', []), searches = load('pn-searches', []);
  useEffect(() => { call('/api/properties').then(setAll).catch(() => {}); }, []);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = setInterval(() => setSlide(s => (s + 1) % SLIDES.length), 6000); return () => clearInterval(t);
  }, []);
  const HT = ['Buy', 'Rent', 'New Launch', 'Commercial', 'Plots/Land', 'Projects'];
  const goTab = i => i === 2 || i === 5 ? document.getElementById('projects')?.scrollIntoView({ behavior: 'smooth' }) : setHtab(i);
  const submit = e => { e.preventDefault(); const map = [0, 1, 0, 4, 2, 0]; go(map[htab], { q }); };
  const count = f => all.filter(f).length;
  const S = SLIDES[slide];
  const Card = ({ p }) => (
    <article className="hcard" onClick={() => openProp(p.id)}>
      <div className="hpic">{p.images?.[0] ? <img src={p.images[0]} alt={p.title} loading="lazy" /> : <span>{ICON[p.type]}</span>}
        <button aria-label="Shortlist" onClick={e => { e.stopPropagation(); toggle(p.id); }}>{saved.includes(p.id) ? '♥' : '♡'}</button>
        <b>{price(p.price, p.purpose)}</b></div>
      <h4>{p.title}</h4><p>{p.locality}, {p.city}</p><small>Posted by {p.postedBy} · {ago(p.createdAt)}</small>
    </article>);
  return (
    <div className="home">
      <section className="hero" style={{ backgroundImage: `linear-gradient(90deg, rgba(30,27,75,.85), rgba(30,27,75,.2)), url(${S.img})` }}>
        <div className="hero-text"><span className="badge-live">✨ {all.length} homes, plots and lands listed</span><h1>{S.title}</h1><p>{S.sub}</p></div>
        <button className="arrow l" aria-label="Previous" onClick={() => setSlide((slide + SLIDES.length - 1) % SLIDES.length)}>‹</button>
        <button className="arrow r" aria-label="Next" onClick={() => setSlide((slide + 1) % SLIDES.length)}>›</button>
      </section>

      <form className="hsearch" onSubmit={submit}>
        <div className="htabs">{HT.map((l, i) => <button type="button" key={l} className={htab === i ? 'on' : ''} onClick={() => goTab(i)}>{l}{i === 2 && <i className="dot" />}</button>)}
          <button type="button" onClick={onPost}>Post Property <span className="free">FREE</span></button></div>
        <div className="hrow"><span>🔍</span><input placeholder="Enter locality, city or project" value={q} onChange={e => setQ(e.target.value)} /><button className="cta">Search</button></div>
        {searches.length > 0 && <div className="recent">Recent searches: {searches.map(s => <button type="button" key={s} className="chip" onClick={() => { const [l, c] = s.split(' in '); go(Math.max(0, TABS.findIndex(t => t.label === l)), { q: c }); }}>{s}</button>)}</div>}
      </form>

      <div className="trust">
        <div><span>🏘️</span><p><b>{all.length}+</b><small>Live listings</small></p></div>
        <div><span>✅</span><p><b>{all.filter(p => p.verified).length}</b><small>Verified properties</small></p></div>
        <div><span>🤝</span><p><b>Zero</b><small>Brokerage on owner listings</small></p></div>
        <div><span>⚡</span><p><b>24 hrs</b><small>Owner call-back</small></p></div>
      </div>

      <div className="hgrid">
        <div className="hmain">
          {recent.length > 0 && <Section title="Continue browsing" sub="Properties you viewed recently">
            <div className="scroller">{recent.map(id => all.find(p => p.id === id)).filter(Boolean).map(p => <Card key={p.id} p={p} />)}</div></Section>}

          <Section title="Recommended properties" sub="Curated for you">
            <div className="scroller">{all.slice(0, 8).map(p => <Card key={p.id} p={p} />)}</div></Section>

          <Section title="Apartments, villas and more" sub="Browse by property type">
            <div className="tiles">{[['Residential apartment', 'apartment', 'rgba(129,140,248,.14)'], ['Independent house', 'house', 'rgba(249,115,22,.13)'], ['Villa', 'villa', 'rgba(192,132,252,.14)'], ['Residential plot', 'plot', 'rgba(52,211,153,.13)'], ['Agricultural land', 'land', 'rgba(251,191,36,.13)'], ['Commercial space', 'commercial', 'rgba(56,189,248,.13)']].map(([l, t, bg]) =>
              <button key={t} className="tile" style={{ background: bg }} onClick={() => go(t === 'commercial' ? 4 : 0, { type: t === 'commercial' ? '' : t })}><span>{ICON[t]}</span><b>{l}</b><small>{count(p => p.type === t)} properties</small></button>)}</div></Section>

          <Section title="Newly launched projects" sub="Preferred units at zero brokerage" id="projects">
            <div className="scroller">{PROJECTS.map(p => <div key={p.name} className="hcard proj">
              <div className="hpic"><img src={p.img} alt={p.name} loading="lazy" /><em>NEW LAUNCH</em></div>
              <h4>{p.name}</h4><p>{p.loc}</p><p className="muted">{p.bhk} · by {p.builder}</p><b className="pp">{p.price}</b>
              <button className="outline" onClick={() => needLogin(() => setShown(s => ({ ...s, [p.name]: true })))}>{shown[p.name] && auth ? `📞 ${p.phone}` : 'View number'}</button>
            </div>)}</div></Section>

          <Section title="BHK choice in mind?" sub="Browse by number of bedrooms">
            <div className="tiles four">{[1, 2, 3, 4].map(n => <button key={n} className="tile plain" onClick={() => go(0, { bhk: String(n) })}><span>🛏️</span><b>{n === 4 ? '4+ BHK' : `${n} BHK`}</b><small>{count(p => n === 4 ? p.bedrooms >= 4 : p.bedrooms === n)} properties</small></button>)}</div></Section>

          <Section title="Choose type of advertiser" sub="Deal directly with owners or with trusted dealers and builders">
            <div className="tiles">{[['owner', '🙋', 'Owners', 'Talk to the owner, no middleman'], ['dealer', '🤝', 'Dealers', 'Local experts with many options'], ['builder', '🏗️', 'Builders', 'New projects and launch offers']].map(([v, i, l, d]) =>
              <button key={v} className="tile plain" onClick={() => go(0, { postedBy: v })}><span>{i}</span><b>{l}</b><small>{d}</small></button>)}</div></Section>

          <Section title="Popular builders" sub="Trusted names in your region">
            <div className="tiles four">{BUILDERS.map(([n, c]) => <div key={n} className="tile plain"><span className="mono">{n.split(' ').map(w => w[0]).join('').slice(0, 2)}</span><b>{n}</b><small>{c} projects</small></div>)}</div></Section>

          <section className="sellband"><div><h2>Sell or rent faster at the right price</h2><p>Your perfect buyer is waiting. List your property now.</p>
            <button className="cta" onClick={onPost}>Post property, it’s free</button></div><span>🏠</span></section>

          <Section title="Why people choose Kanyakumari Properties" sub="Everything you need to find the right place">
            <div className="why">{[['🛡️', 'Verified listings', 'Our team checks properties before they get the verified badge.'], ['💸', 'No hidden charges', 'Talk to owners directly and save on brokerage.'], ['📸', 'Real photos', 'See every room and plot before you visit.'], ['🧮', 'EMI calculator', 'Know your monthly payment before you call.']].map(([i, t, d]) =>
              <div key={t}><span>{i}</span><b>{t}</b><p>{d}</p></div>)}</div></Section>

          <Section title="Explore our services">
            <div className="tiles four">{[['Buying a home', 0, {}], ['Renting a home', 1, {}], ['Buy plots and land', 2, {}], ['Commercial spaces', 4, {}]].map(([l, i, x]) =>
              <button key={l} className="tile plain" onClick={() => go(i, x)}><b>{l}</b><small>Explore →</small></button>)}</div></Section>
        </div>

        <aside className="hside">
          <div className="box">{auth ? <><b>Hello, {auth.user.name}</b><p>Pick up where you left off.</p></> : <><b>👤 Guest user</b><p>No activity yet. Browse properties and projects to track them here.</p><button className="cta wide" onClick={onLogin}>Log in / Register</button></>}</div>
          <div className="box sell"><b>Sell or rent faster at the right price!</b><p>List your property now</p><button className="cta wide" onClick={onPost}>Post property, it’s free</button></div>
        </aside>
      </div>

      <a className="fab" href="https://wa.me/919876500000?text=Hi%20Kanyakumari%20Properties%2C%20I%20need%20help%20finding%20a%20property" target="_blank" rel="noreferrer" aria-label="Chat on WhatsApp">💬</a>
      <footer className="foot">
        <div><b className="flogo"><LogoMark /><span className="lt"><strong>Kanyakumari</strong><em>Properties</em></span></b><p>Buy, rent and sell homes, plots and land in Kanyakumari and across Tamil Nadu.</p></div>
        <div><h5>Properties</h5><button onClick={() => go(0)}>Buy</button><button onClick={() => go(1)}>Rent</button><button onClick={() => go(2)}>Plots</button><button onClick={() => go(3)}>Land</button></div>
        <div><h5>Company</h5><span>About us</span><span>Careers</span><span>Terms and conditions</span><span>Privacy policy</span></div>
        <div><h5>Contact us</h5><span>Toll free: 1800 000 000</span><span>Mon–Sat, 9:30 AM – 6:30 PM</span><span>info@kanyakumariproperties.in</span></div>
        <p className="copy">© {new Date().getFullYear()} Kanyakumari Properties. All rights reserved.</p>
      </footer>
    </div>
  );
}
function Section({ title, sub, id, children }) {
  return <section className="hsec" id={id}><h2>{title}</h2>{sub && <p className="muted">{sub}</p>}{children}</section>;
}
