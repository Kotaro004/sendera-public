import { useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { LuCalendarDays, LuMap, LuMoon, LuSun, LuUserRound } from 'react-icons/lu';
import { api, readSession, setExpiredHandler, writeSession, type User } from './api';
import { Account, SignIn } from './account';
import { MeetupDetail, MeetupList } from './meetups';
import { RouteDetail, RouteList } from './routes';
import { PublicProfileView } from './social';
import { AppContext } from './ui';
import { getLanguage, setLanguage, tr, type Language } from './i18n';
import { applyTheme, expandDomainTheme, getInitialTheme, saveTheme, type Theme } from './theme';

function App() {
  const [user, setUser] = useState<User | null>(() => readSession()?.user ?? null);
  const [hash, setHash] = useState(location.hash);
  const [toast, setToast] = useState<{ text: string; ok: boolean } | null>(null);
  const [unread, setUnread] = useState(0);
  const [language, setLanguageState] = useState<Language>(() => getLanguage());
  const changeLanguage = (next: Language) => { setLanguage(next); setLanguageState(next); };
  // Modo oscuro (v0.7.0): se aplica al arrancar (también lo pone el
  // script en línea de index.html, antes del primer pintado).
  const [theme, setThemeState] = useState<Theme>(() => { const t = getInitialTheme(); applyTheme(t); return t; });
  const toggleTheme = (e: { currentTarget: HTMLButtonElement }) => {
    const next: Theme = theme === 'dark' ? 'light' : 'dark';
    // Expansión de dominio: el tema nuevo crece en círculo desde el
    // centro del botón (theme.ts espera un instante tras el commit
    // para que la captura ya lleve icono y aria-label nuevos).
    const rect = e.currentTarget.getBoundingClientRect();
    expandDomainTheme(next, rect.left + rect.width / 2, rect.top + rect.height / 2, () => {
      applyTheme(next); saveTheme(next);
      setThemeState(next);
    });
  };
  useEffect(() => { document.documentElement.lang = language; }, [language]);
  const timer = useRef<number>(undefined);
  const main = useRef<HTMLElement>(null);

  const notify = useCallback((text: string, ok = true) => {
    clearTimeout(timer.current);
    setToast({ text, ok });
    timer.current = window.setTimeout(() => setToast(null), ok ? 4000 : 7000);
  }, []);
  const signOut = () => { writeSession(null); setUser(null); location.hash = '#/'; };
  const signIn = (token: string, u: User) => { writeSession({ token, user: u }); setUser(u); location.hash = '#/'; };
  const updateUser = (u: User) => { const s = readSession(); if (s) writeSession({ token: s.token, user: u }); setUser(u); };

  useEffect(() => {
    setExpiredHandler(() => { writeSession(null); setUser(null); location.hash = '#/entrar'; notify(tr("Tu sesión ha caducado. Vuelve a entrar."), false); });
    const onHash = () => { setHash(location.hash); window.scrollTo(0, 0); main.current?.focus({ preventScroll: true }); };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, [notify]);

  useEffect(() => {
    if (!user) { setUnread(0); return; }
    api<{ unread: number }>('/me/notifications/unread-count').then((r) => setUnread(r.unread), () => {});
  }, [user, hash]);

  const [section = '', id] = hash.replace(/^#\/?/, '').split('/');
  const view = section === 'u' && id ? <PublicProfileView username={decodeURIComponent(id)} />
    : section === 'rutas' ? (id ? <RouteDetail id={id} /> : <RouteList />)
    : section === 'quedadas' && id ? <MeetupDetail id={id} />
    : section === 'entrar' || section === 'cuenta' ? (user ? <Account /> : <SignIn />)
    : <MeetupList />;
  const current = section === 'rutas' ? 'rutas' : section === 'entrar' || section === 'cuenta' ? 'cuenta' : '';
  const link = (key: string, href: string) => ({ href, 'aria-current': current === key ? ('page' as const) : undefined });

  return (
    <AppContext.Provider value={{ user, notify, signIn, signOut, updateUser }}>
      <header className="top">
        <a className="brand" href="#/"><span className="blaze" aria-hidden="true" />Sendera</a>
        <nav aria-label={tr("Principal")}>
          <a {...link('', '#/')}><LuCalendarDays aria-hidden="true" />{tr("Quedadas")}</a>
          <a {...link('rutas', '#/rutas')}><LuMap aria-hidden="true" />{tr("Rutas")}</a>
          <a {...link('cuenta', user ? '#/cuenta' : '#/entrar')}>
            <LuUserRound aria-hidden="true" />{user ? tr('Mi cuenta') : tr('Entrar')}
            {unread > 0 && <span className="badge">{unread}<span className="sr"> {tr('avisos sin leer')}</span></span>}
          </a>
        </nav>
        <label className="language-picker"><span className="sr">{tr("Idioma")}</span><select aria-label={tr("Idioma")} value={language} onChange={(e) => changeLanguage(e.target.value as Language)}><option value="es">Español</option><option value="ca">Català</option></select></label>
        <button className="btn icon theme-toggle" type="button" aria-label={theme === 'dark' ? tr("Cambiar a modo claro") : tr("Cambiar a modo oscuro")} title={theme === 'dark' ? tr("Modo claro") : tr("Modo oscuro")} onClick={toggleTheme}>
          {theme === 'dark' ? <LuSun aria-hidden="true" /> : <LuMoon aria-hidden="true" />}
        </button>
      </header>
      <main ref={main} tabIndex={-1} key={user?.id ?? 'anon'}>{view}</main>
      <div className="toast-area" aria-live="polite">{toast && <div className={`toast${toast.ok ? '' : ' bad'}`}>{toast.text}</div>}</div>
    </AppContext.Provider>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
