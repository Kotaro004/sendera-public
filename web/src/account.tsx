import { useState } from 'react';
import { api, type Meetup, type Page, type RegStatus, type Role, type Route, type User } from './api';
import { Failed, Field, Loading, Pager, canOrganize, formValues, shortDate, time, useAction, useApp, useLoad } from './ui';
import { localized, tr } from './i18n';

export function SignIn() {
  const { signIn } = useApp();
  const { busy, run } = useAction();
  const [isNew, setNew] = useState(false);
  return (
    <div className="narrow">
      <h1>{isNew ? tr("Crea tu cuenta") : tr("Entra en Sendera")}</h1>
      <p className="muted">{tr("Para apuntarte a quedadas, guardar rutas y comentar.")}</p>
      <form className="stack" onSubmit={(e) => {
        const v = formValues(e);
        run(async () => {
          const res = await api<{ token: string; user: User }>(`/auth/${isNew ? 'register' : 'login'}`, 'POST', v);
          signIn(res.token, res.user); return `Hola, ${res.user.name}.`;
        });
      }}>
        {isNew && <Field label={tr("Nombre")}><input name="name" required minLength={2} maxLength={100} autoComplete="name" /></Field>}
        <Field label={tr("Email")}><input name="email" type="email" required autoComplete="email" /></Field>
        <Field label={isNew ? tr("Contraseña (mínimo 8 caracteres)") : tr("Contraseña")}><input name="password" type="password" required minLength={isNew ? 8 : 1} autoComplete={isNew ? 'new-password' : 'current-password'} /></Field>
        {isNew && (
          <Field label={tr("Tu papel en Sendera")}>
            <select name="role" defaultValue="PARTICIPANT">
              <option value="PARTICIPANT">{tr("Participar en quedadas")}</option>
              <option value="ORGANIZER">{tr("Organizar quedadas")}</option>
            </select>
          </Field>
        )}
        {isNew && <p className="muted">{tr("Como organizador podrás crear rutas y quedadas.")}</p>}
        <button className="btn primary" disabled={busy}>{busy ? tr("Un momento…") : isNew ? tr("Crear cuenta") : tr("Entrar")}</button>
      </form>
      <button className="btn link" onClick={() => setNew(!isNew)}>{isNew ? tr("Ya tengo cuenta") : tr("No tengo cuenta todavía")}</button>
    </div>
  );
}

const STATUS: Record<RegStatus, string> = { CONFIRMADA: 'Plaza confirmada', LISTA_ESPERA: 'En lista de espera', CANCELADA: 'Cancelada' };
type Notice = { id: string; title: string; message: string; titleCa?: string | null; messageCa?: string | null; read: boolean; meetupId: string | null };
type MyReg = { id: string; status: RegStatus; meetup: Meetup };

export function Account() {
  const { user, signOut } = useApp();
  const { busy, run } = useAction();
  const [page, setPage] = useState(1);
  const regs = useLoad(() => api<Page<MyReg>>(`/me/registrations?limit=10&page=${page}`), [page]);
  const notices = useLoad(() => api<Page<Notice>>('/me/notifications?limit=10'), []);
  const favs = useLoad(() => api<{ id: string; route: Route }[]>('/me/favorites'), []);
  const organized = useLoad(async () => canOrganize(user) ? (await api<Page<Meetup>>('/me/meetups?limit=50')).data : [], []);

  return (
    <div className="detail">
      <div className="title-line"><h1>{user!.name}</h1><button className="btn" onClick={signOut}>{tr("Cerrar sesión")}</button></div>
      <p className="muted">{user!.email}</p>

      {!!notices.data?.data.length && (
        <section>
          <h2>{tr("Avisos")}</h2>
          <ul className="plain">
            {notices.data.data.map((n) => (
              <li key={n.id} className={`comment${n.read ? ' read' : ''}`}>
                <div><strong>{localized(n.title, n.titleCa)}</strong><p>{localized(n.message, n.messageCa)}</p>{n.meetupId && <a href={`#/quedadas/${n.meetupId}`}>{tr("Ver quedada")}</a>}</div>
                {!n.read && <button className="btn" disabled={busy} onClick={() => run(async () => { await api(`/me/notifications/${n.id}/read`, 'PATCH'); notices.reload(); })}>{tr("Marcar leído")}</button>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2>{tr("Mis inscripciones")}</h2>
        {regs.error ? <Failed message={regs.error} retry={regs.reload} /> : !regs.data ? <Loading rows={2} /> : !regs.data.data.length
          ? <p className="muted">{tr("Aún no te has apuntado a nada.")} <a href="#/">{tr("Ver próximas quedadas")}</a></p>
          : <>
              <ul className="links">{regs.data.data.map((r) => <li key={r.id}><a href={`#/quedadas/${r.meetup.id}`}><strong>{r.meetup.route.title}</strong><span>{shortDate(r.meetup.dateTime)}, {time(r.meetup.dateTime)} · {tr(STATUS[r.status])}</span></a></li>)}</ul>
              <Pager page={page} totalPages={regs.data.totalPages} onPage={setPage} />
            </>}
      </section>

      {canOrganize(user) && (
        <section>
          <h2>{tr("Quedadas que organizo")}</h2>
          {organized.error ? <Failed message={organized.error} retry={organized.reload} /> : !organized.data ? <Loading rows={1} /> : !organized.data.length
            ? <p className="muted">{tr('Ninguna todavía. Elige una')} <a href="#/rutas">{tr("ruta")}</a> {tr('y programa la primera.')}</p>
            : <ul className="links">{organized.data.map((m) => <li key={m.id}><a href={`#/quedadas/${m.id}`}><strong>{m.route.title}</strong><span>{shortDate(m.dateTime)}, {time(m.dateTime)}{m.status === 'CANCELADA' ? ` ${tr(' · Cancelada')}` : ''}</span></a></li>)}</ul>}
        </section>
      )}

      <section>
        <h2>{tr("Rutas favoritas")}</h2>
        {favs.error ? <Failed message={favs.error} retry={favs.reload} /> : !favs.data ? <Loading rows={1} /> : !favs.data.length
          ? <p className="muted">{tr("Guarda una ruta desde su ficha para tenerla a mano.")}</p>
          : <ul className="links">{favs.data.map((f) => <li key={f.id}><a href={`#/rutas/${f.route.id}`}><strong>{f.route.title}</strong><span>{f.route.zone}</span></a></li>)}</ul>}
      </section>

      <section>
        <h2>{tr("Seguridad")}</h2>
        <details>
          <summary>{tr("Cambiar contraseña")}</summary>
          <form className="stack" onSubmit={(e) => {
            const form = e.currentTarget; const v = formValues(e);
            run(async () => { await api('/auth/change-password', 'POST', v); form.reset(); return tr("Contraseña cambiada."); });
          }}>
            <Field label={tr("Contraseña actual")}><input name="currentPassword" type="password" required autoComplete="current-password" /></Field>
            <Field label={tr("Contraseña nueva (mínimo 8)")}><input name="newPassword" type="password" required minLength={8} autoComplete="new-password" /></Field>
            <button className="btn" disabled={busy}>{tr("Cambiar contraseña")}</button>
          </form>
        </details>
      </section>

      {user!.role === 'ADMIN' && <Admin />}
    </div>
  );
}

const ROLES: Record<Role, string> = { PARTICIPANT: 'Participante', ORGANIZER: 'Organizador', ADMIN: 'Administrador' };

function Admin() {
  const { user } = useApp();
  const { busy, run } = useAction();
  const [page, setPage] = useState(1);
  const stats = useLoad(() => api<{ users: number; routes: number; meetups: number; registrations: { total: number } }>('/admin/stats'), []);
  const users = useLoad(() => api<Page<User>>(`/admin/users?limit=20&page=${page}`), [page]);
  return (
    <section>
      <h2>{tr("Administración")}</h2>
      {stats.data && <p>{stats.data.users} {tr('usuarios')} · {stats.data.routes} {tr('rutas')} · {stats.data.meetups} {tr('quedadas')} · {stats.data.registrations.total} {tr('inscripciones')}</p>}
      {users.error ? <Failed message={users.error} retry={users.reload} /> : !users.data ? <Loading rows={2} /> : (
        <>
          <ul className="plain">
            {users.data.data.map((u) => (
              <li key={u.id} className="comment">
                <div><strong>{u.name}</strong><p className="muted">{u.email}</p></div>
                {u.id === user!.id ? <span className="muted">{tr(ROLES[u.role])} ({tr('Tú')})</span> : (
                  <select aria-label={`${tr('Rol de ')}${u.name}`} value={u.role} disabled={busy} onChange={(e) => {
                    const role = e.target.value;
                    run(async () => { await api(`/admin/users/${u.id}/role`, 'PATCH', { role }); users.reload(); return `${u.name}${tr(' ahora es ')}${tr(ROLES[role as Role]).toLowerCase()}.`; });
                  }}>
                    {Object.entries(ROLES).map(([v, l]) => <option key={v} value={v}>{tr(l)}</option>)}
                  </select>
                )}
              </li>
            ))}
          </ul>
          <Pager page={page} totalPages={users.data.totalPages} onPage={setPage} />
        </>
      )}
    </section>
  );
}
