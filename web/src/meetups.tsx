import { useState } from 'react';
import { LuCheck, LuChevronLeft, LuMapPin, LuSearch, LuTrash2 } from 'react-icons/lu';
import { api, type Meetup, type Page, type RegStatus, type Route } from './api';
import { Confirm, Empty, Failed, Field, Level, Loading, Pager, Stats, difficultyLabel, formValues, longDate, time, useAction, useApp, useLoad } from './ui';

const myReg = (m: Meetup, userId?: string) => m.registrations.find((r) => r.userId === userId && r.status !== 'CANCELADA');

function availability(m: Meetup): { text: string; tone: string } {
  if (m.status === 'CANCELADA') return { text: 'Cancelada', tone: 'off' };
  if (new Date(m.dateTime) <= new Date()) return { text: 'Ya realizada', tone: 'off' };
  const free = m.totalSpots - m.attendees.length;
  if (m.status !== 'ABIERTA') return { text: 'Inscripción cerrada', tone: 'off' };
  if (free <= 0) {
    const waiting = m.registrations.filter((r) => r.status === 'LISTA_ESPERA').length;
    return { text: waiting ? `Completa · ${waiting} en espera` : 'Completa · lista de espera', tone: 'full' };
  }
  return { text: free === 1 ? 'Queda 1 plaza' : `Quedan ${free} plazas`, tone: free <= 2 ? 'few' : 'free' };
}

const MINE: Record<RegStatus, string> = { CONFIRMADA: 'Vas', LISTA_ESPERA: 'En lista de espera', CANCELADA: '' };

function MeetupRow({ m }: { m: Meetup }) {
  const { user } = useApp();
  const mine = myReg(m, user?.id);
  const a = availability(m);
  const date = new Date(m.dateTime);
  return (
    <li>
      <a className="row" href={`#/quedadas/${m.id}`}>
        <time className="hour" dateTime={m.dateTime}>{time(m.dateTime)}<span className="sr"> del {date.toLocaleDateString('es-ES')}</span></time>
        <div className="row-body">
          <h3>{m.route.title}</h3>
          <p className="place"><LuMapPin aria-hidden="true" />{m.meetingPoint}</p>
          <div className="meta"><Level value={m.route.difficulty} /><Stats route={m.route} /></div>
          <p className="row-foot">
            <span className={`spots ${a.tone}`}>{a.text}</span>
            {mine && <span className="mine"><LuCheck aria-hidden="true" />{MINE[mine.status]}</span>}
          </p>
        </div>
      </a>
    </li>
  );
}

export function MeetupList() {
  const [filters, setFilters] = useState({ q: '', difficulty: '', zone: '' });
  const [page, setPage] = useState(1);
  const zones = useLoad(async () => [...new Set((await api<Page<Route>>('/routes?limit=100')).data.map((r) => r.zone))].sort(), []);
  const list = useLoad(async () => {
    const qs = new URLSearchParams({ page: String(page), limit: '10', dateFrom: new Date().toISOString() });
    Object.entries(filters).forEach(([k, v]) => v && qs.set(k, v));
    const res = await api<Page<{ id: string }>>(`/meetups?${qs}`);
    // El listado no trae distancia ni plazas confirmadas: se piden con el detalle.
    return { ...res, data: await Promise.all(res.data.map((m) => api<Meetup>(`/meetups/${m.id}`))) };
  }, [filters, page]);
  const set = (patch: Partial<typeof filters>) => { setFilters((f) => ({ ...f, ...patch })); setPage(1); };
  const filtered = Object.values(filters).some(Boolean);

  const days = new Map<string, Meetup[]>();
  list.data?.data.forEach((m) => { const d = longDate(m.dateTime); days.set(d, [...(days.get(d) || []), m]); });

  return (
    <>
      <h1>Próximas quedadas</h1>
      <form className="filters" role="search" onSubmit={(e) => set({ q: formValues(e).q.trim() })}>
        <div className="search">
          <input name="q" type="search" placeholder="Ruta o punto de encuentro" aria-label="Buscar quedadas" />
          <button className="btn" aria-label="Buscar"><LuSearch aria-hidden="true" /></button>
        </div>
        <select aria-label="Zona" value={filters.zone} onChange={(e) => set({ zone: e.target.value })}>
          <option value="">Todas las zonas</option>
          {zones.data?.map((z) => <option key={z}>{z}</option>)}
        </select>
        <select aria-label="Dificultad" value={filters.difficulty} onChange={(e) => set({ difficulty: e.target.value })}>
          <option value="">Cualquier nivel</option>
          {(['FACIL', 'MEDIA', 'DIFICIL'] as const).map((d) => <option key={d} value={d}>{difficultyLabel(d)}</option>)}
        </select>
      </form>
      {list.error ? <Failed message={list.error} retry={list.reload} />
        : !list.data ? <Loading />
        : !list.data.data.length ? (
          <Empty title={filtered ? 'Ninguna quedada coincide' : 'Todavía no hay quedadas programadas'}>
            <p>{filtered ? 'Prueba con otra zona o nivel.' : 'Mientras tanto, echa un vistazo a las rutas.'}</p>
            {!filtered && <a className="btn" href="#/rutas">Ver rutas</a>}
          </Empty>
        ) : (
          <>
            {[...days].map(([day, items]) => (
              <section key={day} className="day">
                <h2>{day}</h2>
                <ul className="rows">{items.map((m) => <MeetupRow key={m.id} m={m} />)}</ul>
              </section>
            ))}
            <Pager page={page} totalPages={list.data.totalPages} onPage={setPage} />
          </>
        )}
    </>
  );
}

const localInput = (iso: string) => {
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};

export function MeetupFields({ m }: { m?: Meetup }) {
  return (
    <>
      <Field label="Fecha y hora"><input name="dateTime" type="datetime-local" required defaultValue={m && localInput(m.dateTime)} /></Field>
      <Field label="Punto de encuentro"><input name="meetingPoint" required minLength={3} maxLength={300} defaultValue={m?.meetingPoint} /></Field>
      <Field label="Plazas"><input name="totalSpots" type="number" required min={1} max={200} defaultValue={m?.totalSpots ?? 12} /></Field>
      <Field label="Cancelación permitida hasta (horas antes)"><input name="cancelCutoffHours" type="number" required min={0} max={720} defaultValue={m?.cancelCutoffHours ?? 24} /></Field>
      <Field label="Descripción (opcional)"><textarea name="description" maxLength={5000} rows={3} defaultValue={m?.description ?? ''} /></Field>
    </>
  );
}
export const meetupBody = (v: Record<string, string>) => ({
  dateTime: new Date(v.dateTime).toISOString(), meetingPoint: v.meetingPoint,
  totalSpots: Number(v.totalSpots), cancelCutoffHours: Number(v.cancelCutoffHours), description: v.description,
});

function Comments({ meetupId }: { meetupId: string }) {
  const { user } = useApp();
  const { busy, run } = useAction();
  const [page, setPage] = useState(1);
  const list = useLoad(() => api<Page<{ id: string; text: string; createdAt: string; user: { id: string; name: string } }>>(`/meetups/${meetupId}/comments?limit=20&page=${page}`), [meetupId, page]);
  return (
    <section>
      <h2>Comentarios</h2>
      {list.error ? <Failed message={list.error} retry={list.reload} /> : !list.data ? <Loading rows={1} /> : (
        <>
          {!list.data.data.length && <p className="muted">Nadie ha comentado todavía. Pregunta lo que necesites saber antes de ir.</p>}
          <ul className="plain">
            {list.data.data.map((c) => (
              <li key={c.id} className="comment">
                <div><strong>{c.user.name}</strong> <span className="muted">{new Date(c.createdAt).toLocaleDateString('es-ES')}</span><p>{c.text}</p></div>
                {user && (user.id === c.user.id || user.role === 'ADMIN') && (
                  <button className="btn icon" aria-label={`Borrar el comentario de ${c.user.name}`} disabled={busy}
                    onClick={() => run(async () => { await api(`/meetups/${meetupId}/comments/${c.id}`, 'DELETE'); list.reload(); return 'Comentario borrado.'; })}>
                    <LuTrash2 aria-hidden="true" />
                  </button>
                )}
              </li>
            ))}
          </ul>
          <Pager page={page} totalPages={list.data.totalPages} onPage={setPage} />
        </>
      )}
      {user ? (
        <form className="stack" onSubmit={(e) => {
          const form = e.currentTarget; const { text } = formValues(e);
          run(async () => { await api(`/meetups/${meetupId}/comments`, 'POST', { text }); form.reset(); list.reload(); return 'Comentario publicado.'; });
        }}>
          <textarea name="text" required maxLength={500} rows={2} aria-label="Tu comentario" placeholder="Escribe un comentario" />
          <button className="btn" disabled={busy}>Publicar comentario</button>
        </form>
      ) : <p><a href="#/entrar">Entra</a> para comentar.</p>}
    </section>
  );
}

export function MeetupDetail({ id }: { id: string }) {
  const { user } = useApp();
  const { busy, run } = useAction();
  const [editing, setEditing] = useState(false);
  const { data: m, error, reload } = useLoad(() => api<Meetup>(`/meetups/${id}`), [id]);
  if (error) return <Failed message={error} retry={reload} />;
  if (!m) return <Loading />;

  const mine = myReg(m, user?.id);
  const a = availability(m);
  const past = new Date(m.dateTime) <= new Date();
  const live = !past && m.status !== 'CANCELADA';
  const manages = !!user && (user.id === m.organizerId || user.role === 'ADMIN');
  const cutoff = new Date(new Date(m.dateTime).getTime() - m.cancelCutoffHours * 3600000);
  const canCancel = new Date() < cutoff;
  const act = (path: string, method: string, ok: (res: any) => string) => run(async () => { const res = await api(path, method); reload(); return ok(res); });

  return (
    <article className="detail">
      <a className="back" href="#/"><LuChevronLeft aria-hidden="true" />Quedadas</a>
      <header className="sign">
        <p className="sign-when"><span className="sign-hour">{time(m.dateTime)}</span><span>{longDate(m.dateTime)}</span></p>
        <h1>{m.route.title}</h1>
        <p className="place"><LuMapPin aria-hidden="true" />{m.meetingPoint}</p>
        <div className="meta"><Level value={m.route.difficulty} /><Stats route={m.route} /></div>
      </header>

      <div className="action">
        <p>
          <strong className={`spots ${a.tone}`}>{mine?.status === 'CONFIRMADA' ? 'Tienes plaza' : mine ? 'Estás en lista de espera' : a.text}</strong>
          {live && <span className="muted">{mine?.status === 'LISTA_ESPERA' ? 'Si se libera una plaza, pasas automáticamente.' : canCancel ? `Puedes cancelar hasta el ${longDate(cutoff.toISOString())} a las ${time(cutoff.toISOString())}.` : 'El plazo para cancelar ya ha terminado.'}</span>}
        </p>
        <div className="buttons">
          {live && !user && <a className="btn primary" href="#/entrar">Entrar para apuntarme</a>}
          {live && user && !mine && m.status === 'ABIERTA' && (
            <button className="btn primary" disabled={busy} onClick={() => act(`/meetups/${id}/registrations`, 'POST', (r) => r.status === 'CONFIRMADA' ? '¡Apuntado! Tienes plaza.' : 'Estás en la lista de espera.')}>
              {m.attendees.length >= m.totalSpots ? 'Unirme a la lista de espera' : 'Apuntarme'}
            </button>
          )}
          {live && mine?.status === 'CONFIRMADA' && (mine.attendanceConfirmed
            ? <span className="mine"><LuCheck aria-hidden="true" />Asistencia confirmada</span>
            : <button className="btn primary" disabled={busy} onClick={() => act(`/meetups/${id}/registrations/me/confirm`, 'POST', () => 'Asistencia confirmada.')}>Confirmar asistencia</button>)}
          {live && mine && canCancel && <Confirm label="Cancelar inscripción" question="¿Perder tu sitio?" busy={busy} onConfirm={() => act(`/meetups/${id}/registrations/me`, 'DELETE', () => 'Inscripción cancelada.')} />}
        </div>
      </div>

      {m.description && <p className="prose">{m.description}</p>}
      <section>
        <h2>La ruta</h2>
        {m.route.coverImageUrl && <img className="cover" src={m.route.coverImageUrl} alt={`Foto de ${m.route.title}`} />}
        <p className="prose">{m.route.description}</p>
        <p className="muted">{m.route.zone} · {m.route.terrainType} · Organiza {m.organizer.name}</p>
        <a href={`#/rutas/${m.route.id}`}>Ver ficha y valoraciones de la ruta</a>
      </section>
      <section>
        <h2>Quién va <span className="count">{m.attendees.length} de {m.totalSpots}</span></h2>
        {m.attendees.length ? (
          <ul className="people">
            {m.attendees.map((p) => <li key={p.userId}>{p.name}{p.attendanceConfirmed && <><LuCheck aria-hidden="true" /><span className="sr"> (confirmado)</span></>}</li>)}
          </ul>
        ) : <p className="muted">Aún no se ha apuntado nadie.</p>}
      </section>
      <Comments meetupId={id} />

      {manages && m.status !== 'CANCELADA' && (
        <section>
          <h2>Gestionar quedada</h2>
          {editing ? (
            <form className="stack" onSubmit={(e) => {
              const body: Record<string, unknown> = meetupBody(formValues(e));
              // La API rechaza fechas pasadas: solo se envía si ha cambiado.
              if (localInput(body.dateTime as string) === localInput(m.dateTime)) delete body.dateTime;
              run(async () => { await api(`/meetups/${id}`, 'PATCH', body); setEditing(false); reload(); return 'Quedada actualizada.'; });
            }}>
              <MeetupFields m={m} />
              <div className="buttons"><button className="btn primary" disabled={busy}>Guardar cambios</button><button type="button" className="btn" onClick={() => setEditing(false)}>Descartar</button></div>
            </form>
          ) : (
            <div className="buttons">
              <button className="btn" onClick={() => setEditing(true)}>Editar quedada</button>
              <Confirm label="Cancelar quedada" question="Se cancelarán todas las inscripciones." busy={busy} onConfirm={() => act(`/meetups/${id}/cancel`, 'POST', () => 'Quedada cancelada.')} />
            </div>
          )}
        </section>
      )}
    </article>
  );
}
