import { useEffect, useRef, useState } from 'react';
import { ask, store, T, LIMITS, type Conv, type Lang, type Msg, type User } from './lib';

const MODES = ['chat', 'text', 'translate', 'ideas', 'student', 'product'] as const;
type Mode = (typeof MODES)[number];
const TARGETS = ['English', 'Français', 'Malagasy', 'Español', 'Deutsch', '中文', 'العربية'];

export default function App() {
  const [lang, setLang] = useState<Lang>(() => {
    const s = localStorage.getItem('skillora:lang');
    return s === 'fr' || s === 'en' ? s : navigator.language.startsWith('fr') ? 'fr' : 'en';
  });
  const [user, setUser] = useState<User | null>(store.current());
  const t = T[lang];
  useEffect(() => { localStorage.setItem('skillora:lang', lang); document.documentElement.lang = lang; }, [lang]);
  return (
    <div className="app">
      <header>
        <div className="brand"><span className="mark" aria-hidden="true" /><b>Skillora AI</b></div>
        <div className="hr">
          <button className="ghost" onClick={() => setLang(lang === 'fr' ? 'en' : 'fr')}>{lang === 'fr' ? 'EN' : 'FR'}</button>
          {user && <button className="ghost" onClick={() => { store.signOut(); setUser(null); }}>{t.out}</button>}
        </div>
      </header>
      {user ? <Main key={user.email} user={user} setUser={setUser} lang={lang} /> : <Auth lang={lang} onDone={setUser} />}
    </div>
  );
}

function Auth({ lang, onDone }: { lang: Lang; onDone: (u: User) => void }) {
  const t = T[lang];
  const [up, setUp] = useState(false);
  const [e, setE] = useState(''); const [p, setP] = useState('');
  const [err, setErr] = useState(''); const [b, setB] = useState(false);
  async function go() {
    setB(true); setErr('');
    try { onDone(await (up ? store.signUp(e, p) : store.signIn(e, p))); }
    catch (x) { setErr(t.err[(x as Error).message as keyof typeof t.err] || t.err.net); }
    setB(false);
  }
  return (
    <main className="auth">
      <h1>{t.tag}</h1>
      <p className="dim">{t.local}</p>
      <input type="email" autoComplete="email" placeholder={t.email} value={e} onChange={(x) => setE(x.target.value)} />
      <input type="password" autoComplete={up ? 'new-password' : 'current-password'} placeholder={t.pw} value={p}
        onChange={(x) => setP(x.target.value)} onKeyDown={(x) => x.key === 'Enter' && go()} />
      {err && <p className="err" role="alert">{err}</p>}
      <button className="primary" disabled={b} onClick={go}>{up ? t.up : t.in}</button>
      <button className="link" onClick={() => { setUp(!up); setErr(''); }}>{up ? t.toIn : t.toUp}</button>
    </main>
  );
}

function Main({ user, setUser, lang }: { user: User; setUser: (u: User) => void; lang: Lang }) {
  const t = T[lang];
  const [view, setView] = useState<'chat' | 'hist' | 'dash'>('chat');
  const [mode, setMode] = useState<Mode>('chat');
  const [conv, setConv] = useState<Conv | null>(null);
  const [list, setList] = useState(() => store.list(user));
  const [used, setUsed] = useState(() => store.used(user));
  const [input, setInput] = useState('');
  const [target, setTarget] = useState(TARGETS[0]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const end = useRef<HTMLDivElement>(null);
  const m = (conv?.mode ?? mode) as Mode;
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [conv, busy, view]);
  const refresh = () => { setList(store.list(user)); setUsed(store.used(user)); };

  async function send() {
    const text = input.trim();
    if (!text || busy) return;
    if (used >= LIMITS[user.plan]) { setErr(t.limit); return; }
    const sent = m === 'translate' ? `Translate into ${target}:\n${text}` : text;
    const base: Conv = conv ?? { id: crypto.randomUUID(), mode: m, title: text.slice(0, 40), msgs: [], at: Date.now() };
    const msgs: Msg[] = [...base.msgs, { role: 'user', text: sent }];
    setConv({ ...base, msgs }); setInput(''); setBusy(true); setErr('');
    try {
      const reply = await ask(base.mode, msgs, lang);
      const done: Conv = { ...base, msgs: [...msgs, { role: 'model', text: reply }], at: Date.now() };
      setConv(done); store.save(user, done); store.bump(user); refresh();
    } catch (x) { setErr((x as Error).message); }
    setBusy(false);
  }

  const lim = LIMITS[user.plan];
  return (
    <>
      {view === 'chat' && (
        <main className="chat">
          <div className="chips">
            {MODES.map((k) => (
              <button key={k} className={k === m ? 'chip on' : 'chip'} aria-pressed={k === m} onClick={() => { setMode(k); setConv(null); setErr(''); }}>{t.modes[k]}</button>
            ))}
            {conv && <button className="chip" onClick={() => { setConv(null); setErr(''); }}>{t.newc}</button>}
          </div>
          <div className="thread">
            {!conv && <div className="hello"><h1>{t.tag}</h1><p className="dim">{t.hint[m]}</p></div>}
            {conv?.msgs.map((x, i) => <p key={i} className={x.role === 'user' ? 'u' : 'a'}>{x.text}</p>)}
            {busy && <p className="a dim">{t.busy}</p>}
            {err && <p className="err" role="alert">{err}</p>}
            <div ref={end} />
          </div>
          <div className="composer">
            {m === 'translate' && !conv && (
              <select aria-label={t.target} value={target} onChange={(x) => setTarget(x.target.value)}>
                {TARGETS.map((x) => <option key={x}>{x}</option>)}
              </select>
            )}
            <textarea rows={2} placeholder={t.ph} value={input} onChange={(x) => setInput(x.target.value)} />
            <button className="primary" disabled={busy || !input.trim()} onClick={send}>{t.send}</button>
          </div>
        </main>
      )}
      {view === 'hist' && (
        <main className="list">
          {list.length === 0 ? <p className="dim">{t.empty}</p> : list.map((c) => (
            <div key={c.id} className="row">
              <button className="open" onClick={() => { setConv(c); setMode(c.mode as Mode); setView('chat'); }}>
                <b>{c.title}</b><small>{t.modes[c.mode as Mode]}, {new Date(c.at).toLocaleDateString(lang)}</small>
              </button>
              <button className="ghost" onClick={() => { store.remove(user, c.id); if (conv?.id === c.id) setConv(null); refresh(); }}>{t.del}</button>
            </div>
          ))}
        </main>
      )}
      {view === 'dash' && (
        <main className="dash">
          <h2>{user.email}</h2>
          <p className="big">{used}<span>/{lim}</span></p>
          <p className="dim">{t.used}</p>
          <div className="bar"><i style={{ width: Math.min(100, (used / lim) * 100) + '%' }} /></div>
          <dl><dt>{t.convs}</dt><dd>{list.length}</dd><dt>{t.plan}</dt><dd>{t[user.plan]}</dd></dl>
          <button className="primary" onClick={() => { const p = user.plan === 'free' ? 'premium' : 'free'; store.setPlan(user, p); setUser({ ...user, plan: p }); }}>
            {user.plan === 'free' ? t.toPrem : t.toFree}
          </button>
          <p className="dim">{t.demo}</p>
          <p className="dim">{t.local}</p>
        </main>
      )}
      <nav>
        {(['chat', 'hist', 'dash'] as const).map((v) => (
          <button key={v} className={view === v ? 'on' : ''} onClick={() => { setView(v); refresh(); }}>{t[v]}</button>
        ))}
      </nav>
    </>
  );
}
