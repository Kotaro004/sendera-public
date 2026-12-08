import { createContext, useCallback, useContext, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { LuArrowUpRight, LuClock, LuRoute } from 'react-icons/lu';
import type { Difficulty, Route, User } from './api';
import { locale, tr } from './i18n';

export const AppContext = createContext<{ user: User | null; notify: (text: string, ok?: boolean) => void; signIn: (token: string, user: User) => void; signOut: () => void }>(null!);
export const useApp = () => useContext(AppContext);

export const canOrganize = (u: User | null) => !!u && u.role !== 'PARTICIPANT';

const DIFF: Record<Difficulty, [string, number]> = { FACIL: ['Fácil', 1], MEDIA: ['Media', 2], DIFICIL: ['Difícil', 3] };
export const difficultyLabel = (d: Difficulty) => tr(DIFF[d][0]);

export function Level({ value }: { value: Difficulty }) {
  const [label, n] = DIFF[value];
  return (
    <span className="level">
      <span className="bars" aria-hidden="true">{[1, 2, 3].map((i) => <i key={i} className={i <= n ? 'on' : ''} />)}</span>
      {tr(label)}
    </span>
  );
}

export const km = (n: number) => `${n.toLocaleString(locale())} km`;
export const duration = (min: number) => {
  const h = Math.floor(min / 60); const m = min % 60;
  return h ? `${h} h${m ? ` ${m} min` : ''}` : `${m} min`;
};
const fmt = (opts: Intl.DateTimeFormatOptions) => (iso: string) => new Intl.DateTimeFormat(locale(), opts).format(new Date(iso));
export const time = fmt({ hour: '2-digit', minute: '2-digit' });
export const longDate = fmt({ weekday: 'long', day: 'numeric', month: 'long' });
export const shortDate = fmt({ weekday: 'short', day: 'numeric', month: 'short' });

export function Stats({ route }: { route: Route }) {
  return (
    <ul className="stats">
      <li><LuRoute aria-hidden="true" />{km(route.distanceKm)}</li>
      <li><LuArrowUpRight aria-hidden="true" /><span>{route.elevationM} m<span className="sr">{tr("de desnivel")}</span></span></li>
      <li><LuClock aria-hidden="true" />{duration(route.durationMin)}</li>
    </ul>
  );
}

/** Carga datos y permite recargar sin parpadeo. */
export function useLoad<T>(load: () => Promise<T>, deps: unknown[]) {
  const [state, setState] = useState<{ data?: T; error?: string; loading: boolean }>({ loading: true });
  const [tick, setTick] = useState(0);
  const [key, setKey] = useState('');
  const nextKey = JSON.stringify(deps);
  useEffect(() => {
    let live = true;
    setState((s) => ({ data: key === nextKey ? s.data : undefined, loading: true }));
    setKey(nextKey);
    load().then(
      (data) => live && setState({ data, loading: false }),
      (e: Error) => live && setState({ error: e.message, loading: false }),
    );
    return () => { live = false; };
  }, [nextKey, tick]);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { ...state, reload };
}

/** Ejecuta una acción, avisa del resultado y bloquea el doble clic. */
export function useAction() {
  const { notify } = useApp();
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<string | void>) => {
    setBusy(true);
    try { const ok = await fn(); if (ok) notify(ok); return true; }
    catch (e) { notify((e as Error).message, false); return false; }
    finally { setBusy(false); }
  };
  return { busy, run };
}

export function Loading({ rows = 3 }: { rows?: number }) {
  return <div className="skeletons" role="status"><span className="sr">{tr("Cargando…")}</span>{Array.from({ length: rows }, (_, i) => <div key={i} className="skeleton" />)}</div>;
}
export function Failed({ message, retry }: { message: string; retry: () => void }) {
  return <div className="empty" role="alert"><p>{message}</p><button className="btn" onClick={retry}>{tr("Reintentar")}</button></div>;
}
export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="empty"><h3>{title}</h3>{children}</div>;
}

export function Pager({ page, totalPages, onPage }: { page: number; totalPages: number; onPage: (p: number) => void }) {
  if (totalPages <= 1) return null;
  return (
    <nav className="pager" aria-label={tr("Paginación")}>
      <button className="btn" disabled={page <= 1} onClick={() => onPage(page - 1)}>{tr("Anterior")}</button>
      <span>{page} de {totalPages}</span>
      <button className="btn" disabled={page >= totalPages} onClick={() => onPage(page + 1)}>{tr("Siguiente")}</button>
    </nav>
  );
}

/** Botón que pide una segunda pulsación para acciones que no se deshacen. */
export function Confirm({ label, question, onConfirm, busy }: { label: string; question: string; onConfirm: () => void; busy?: boolean }) {
  const [asking, setAsking] = useState(false);
  if (!asking) return <button type="button" className="btn danger" onClick={() => setAsking(true)}>{label}</button>;
  return (
    <span className="confirm" role="group" aria-label={question}>
      <span>{question}</span>
      <button type="button" className="btn danger solid" disabled={busy} onClick={() => { setAsking(false); onConfirm(); }}>{tr('Sí, ')}{label.toLowerCase()}</button>
      <button type="button" className="btn" onClick={() => setAsking(false)}>{tr("No")}</button>
    </span>
  );
}

export const formValues = (e: FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  return Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
};

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="field"><span>{tr(label)}</span>{children}</label>;
}
