import { useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { LuCalendarDays, LuMap, LuUserRound } from 'react-icons/lu';
import { api, readSession, setExpiredHandler, writeSession, type User } from './api';
import { Account, SignIn } from './account';
import { MeetupDetail, MeetupList } from './meetups';
import { RouteDetail, RouteList } from './routes';
import { AppContext } from './ui';

function App() {
  const [user, setUser] = useState<User | null>(() => readSession()?.user ?? null);
  const [hash, setHash] = useState(location.hash);
  const [toast, setToast] = useState<{ text: string; ok: boolean } | null>(null);
  const [unread, setUnread] = useState(0);
  const timer = useRef<number>(undefined);
  const main = useRef<HTMLElement>(null);

  const notify = useCallback((text: string, ok = true) => {
    clearTimeout(timer.current);
    setToast({ text, ok });
    timer.current = window.setTimeout(() => setToast(null), ok ? 4000 : 7000);
  }, []);
  const signOut = () => { writeSession(null); setUser(null); location.hash = '#/'; };
  const signIn = (token: string, u: User) => { writeSession({ token, user: u }); setUser(u); location.hash = '#/'; };

  useEffect(() => {
    setExpiredHandler(() => { writeSession(null); setUser(null); location.hash = '#/entrar'; notify('Tu sesión ha caducado. Vuelve a entrar.', false); });
    const onHash = () => { setHash(location.hash); window.scrollTo(0, 0); main.current?.focus({ preventScroll: true }); };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [notify]);

  useEffect(() => {
    if (!user) { setUnread(0); return; }
    api<{ unread: number }>('/me/notifications/unread-count').then((r) => setUnread(r.unread), () => {});
  }, [user, hash]);

  const [section = '', id] = hash.replace(/^#\/?/, '').split('/');
  const view = section === 'rutas' ? (id ? <RouteDetail id={id} /> : <RouteList />)
    : section === 'quedadas' && id ? <MeetupDetail id={id} />
    : section === 'entrar' || section === 'cuenta' ? (user ? <Account /> : <SignIn />)
    : <MeetupList />;
  const current = section === 'rutas' ? 'rutas' : section === 'entrar' || section === 'cuenta' ? 'cuenta' : '';
  const link = (key: string, href: string) => ({ href, 'aria-current': current === key ? ('page' as const) : undefined });

  return (
    <AppContext.Provider value={{ user, notify, signIn, signOut }}>
      <header className="top">
        <a className="brand" href="#/"><span className="blaze" aria-hidden="true" />Sendera</a>
        <nav aria-label="Principal">
          <a {...link('', '#/')}><LuCalendarDays aria-hidden="true" />Quedadas</a>
          <a {...link('rutas', '#/rutas')}><LuMap aria-hidden="true" />Rutas</a>
          <a {...link('cuenta', user ? '#/cuenta' : '#/entrar')}>
            <LuUserRound aria-hidden="true" />{user ? 'Mi cuenta' : 'Entrar'}
            {unread > 0 && <span className="badge">{unread}<span className="sr"> avisos sin leer</span></span>}
          </a>
        </nav>
      </header>
      <main ref={main} tabIndex={-1} key={user?.id ?? 'anon'}>{view}</main>
      <div className="toast-area" aria-live="polite">{toast && <div className={`toast${toast.ok ? '' : ' bad'}`}>{toast.text}</div>}</div>
    </AppContext.Provider>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
