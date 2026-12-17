import { useEffect, useRef, useState } from 'react';
import { LuCheck, LuChevronLeft, LuMapPin, LuSearch, LuTrash2 } from 'react-icons/lu';
import { api, type Meetup, type MeetupProposal, type Page, type ProposalStatus, type RegStatus, type Route } from './api';
import { Confirm, Empty, Failed, Field, Level, Loading, MetricsPanel, Pager, ParallaxCover, Stats, UserChip, difficultyLabel, formValues, longDate, time, useAction, useApp, useLoad } from './ui';
import { Comments, MeetupPhotos } from './social';
import { WeatherForecast } from './weather';
import { locale, localized, tr } from './i18n';
// Escena épica generada (agujas tipo Montserrat al amanecer, mar de
// nubes): plano de fondo del hero parallax, con niebla, pájaros y
// silueta cercana en capas SVG/CSS a distinta velocidad.
import { heroPhoto } from './assets/hero-image';

const myReg = (m: Meetup, userId?: string) => m.registrations.find((r) => r.userId === userId && r.status !== 'CANCELADA');

function availability(m: Meetup): { text: string; tone: string } {
  if (m.status === 'CANCELADA') return { text: tr("Cancelada"), tone: 'off' };
  if (new Date(m.dateTime) <= new Date()) return { text: tr("Ya realizada"), tone: 'off' };
  const free = m.totalSpots - m.attendees.length;
  if (m.status !== 'ABIERTA') return { text: tr("Inscripción cerrada"), tone: 'off' };
  if (free <= 0) {
    const waiting = m.registrationCounts?.waitlist ?? 0;
    return { text: waiting ? `${tr('Completa · ')}${waiting} ${tr('en espera')}` : tr("Completa · lista de espera"), tone: 'full' };
  }
  return { text: free === 1 ? tr("Queda 1 plaza") : `${tr('Quedan')} ${free} ${tr('plazas')}`, tone: free <= 2 ? 'few' : 'free' };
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
        <time className="hour" dateTime={m.dateTime}>{time(m.dateTime)}<span className="sr"> {tr("del ")}{date.toLocaleDateString(locale())}</span></time>
        <div className="row-body">
          <h3>{m.route.title}</h3>
          <p className="place"><LuMapPin aria-hidden="true" />{m.meetingPoint}</p>
          <div className="meta"><Level value={m.route.difficulty} /><Stats route={m.route} /></div>
          <p className="row-foot">
            <span className={`spots ${a.tone}`}>{a.text}</span>
            {mine && <span className="mine"><LuCheck aria-hidden="true" />{tr(MINE[mine.status])}</span>}
          </p>
        </div>
      </a>
    </li>
  );
}


/** Portada con parallax fotográfico: panorámica real de Montserrat
 * ampliada dentro de su marco, desplazándose más despacio que el
 * scroll; degradado oscuro encima para legibilidad y texto que se
 * mueve más rápido y se desvanece (transform + rAF, listener pasivo).
 * Sin efecto con prefers-reduced-motion y menos recorrido en móvil. */
function Hero() {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      const h = el.offsetHeight || 1;
      const y = Math.min(Math.max(scrollY, 0), h);
      const k = innerWidth < 720 ? 0.65 : 1;
      el.style.setProperty('--p-photo', `${(y * 0.42 * k).toFixed(1)}px`);
      el.style.setProperty('--p-mist', `${(y * 0.22 * k).toFixed(1)}px`);
      el.style.setProperty('--p-birds', `${(y * 0.3 * k).toFixed(1)}px`);
      el.style.setProperty('--p-near', `${(-y * 0.12 * k).toFixed(1)}px`);
      el.style.setProperty('--p-text', `${(y * 0.55 * k).toFixed(1)}px`);
      el.style.setProperty('--p-fade', `${Math.max(0, 1 - y / (h * 0.85)).toFixed(3)}`);
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    addEventListener('scroll', onScroll, { passive: true });
    addEventListener('resize', onScroll, { passive: true });
    return () => { removeEventListener('scroll', onScroll); removeEventListener('resize', onScroll); cancelAnimationFrame(raf); };
  }, []);
  return (
    <section className="hero" ref={ref}>
      <img className="hero-photo" src={heroPhoto} alt="" aria-hidden="true" />
      <div className="hero-mist hero-mist-a" aria-hidden="true" />
      <svg className="hero-birds" viewBox="0 0 1440 400" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
        <path d="M1062 86 q5 -5 10 0 q5 -5 10 0 M1112 110 q4 -4 8 0 q4 -4 8 0 M1018 124 q4 -4 8 0 q4 -4 8 0" fill="none" />
      </svg>
      <div className="hero-shade" aria-hidden="true" />
      <svg className="hero-near" viewBox="0 0 1440 400" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
        <path d="M0 400 L0 378 L140 360 L300 376 L470 350 L650 372 L840 346 L1020 368 L1200 352 L1440 374 L1440 400 Z" />
        <path className="hero-trail" d="M90 400 C 340 380, 610 384, 860 360 S 1230 362, 1440 376" fill="none" />
        <g className="hero-hiker" transform="translate(884 312)">
          <circle cx="2" cy="0" r="4" />
          <path d="M1 5 L-1 19 M-1 19 L-8 33 M-1 19 L7 26 L9 38 M0 9 L10 15 M0 10 L-9 17" fill="none" />
          <rect x="-12" y="5" width="8" height="14" rx="3.5" />
          <path d="M10 15 L15 37 M-9 17 L-14 35" fill="none" />
        </g>
      </svg>
      <div className="hero-text">
        <h1>{tr("Próximas quedadas")}</h1>
        <p>{tr("Senderismo y quedadas en Barcelona y Catalunya")}</p>
      </div>
    </section>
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
      <Hero />
      <form className="filters" role="search" onSubmit={(e) => set({ q: formValues(e).q.trim() })}>
        <div className="search">
          <input name="q" type="search" maxLength={100} placeholder={tr("Ruta o punto de encuentro")} aria-label={tr("Buscar quedadas")} />
          <button className="btn" aria-label={tr("Buscar")}><LuSearch aria-hidden="true" /></button>
        </div>
        <select aria-label={tr("Zona")} value={filters.zone} onChange={(e) => set({ zone: e.target.value })}>
          <option value="">{tr("Todas las zonas")}</option>
          {zones.data?.map((z) => <option key={z}>{z}</option>)}
        </select>
        <select aria-label={tr("Dificultad")} value={filters.difficulty} onChange={(e) => set({ difficulty: e.target.value })}>
          <option value="">{tr("Cualquier nivel")}</option>
          {(['FACIL', 'MEDIA', 'DIFICIL'] as const).map((d) => <option key={d} value={d}>{difficultyLabel(d)}</option>)}
        </select>
      </form>
      {list.error ? <Failed message={list.error} retry={list.reload} />
        : !list.data ? <Loading />
        : !list.data.data.length ? (
          <Empty title={filtered ? tr("Ninguna quedada coincide") : tr("Todavía no hay quedadas programadas")}>
            <p>{filtered ? tr("Prueba con otra zona o nivel.") : tr("Mientras tanto, echa un vistazo a las rutas.")}</p>
            {!filtered && <a className="btn" href="#/rutas">{tr("Ver rutas")}</a>}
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
      <Field label={tr("Fecha y hora")}><input name="dateTime" type="datetime-local" required defaultValue={m && localInput(m.dateTime)} /></Field>
      <Field label={tr("Punto de encuentro")}><input name="meetingPoint" required minLength={3} maxLength={300} defaultValue={m?.meetingPoint} /></Field>
      <Field label={tr("Plazas")}><input name="totalSpots" type="number" required min={1} max={200} defaultValue={m?.totalSpots ?? 12} /></Field>
      <Field label={tr("Cancelación permitida hasta (horas antes)")}><input name="cancelCutoffHours" type="number" required min={0} max={720} defaultValue={m?.cancelCutoffHours ?? 24} /></Field>
      <Field label={tr("Descripción (opcional)")}><textarea name="description" maxLength={5000} rows={3} defaultValue={m?.description ?? ''} /></Field>
      <Field label={tr("Descripción en catalán (opcional)")}><textarea name="descriptionCa" maxLength={5000} rows={3} defaultValue={m?.descriptionCa ?? ''} /></Field>
    </>
  );
}
export const meetupBody = (v: Record<string, string>) => ({
  dateTime: new Date(v.dateTime).toISOString(), meetingPoint: v.meetingPoint,
  totalSpots: Number(v.totalSpots), cancelCutoffHours: Number(v.cancelCutoffHours), description: v.description,
  descriptionCa: v.descriptionCa?.trim() ? v.descriptionCa : undefined,
});

const PROPOSAL_STATUS: Record<ProposalStatus, string> = {
  ABIERTA: 'Propuesta abierta', ACEPTADA: 'Propuesta aceptada',
  RECHAZADA: 'Propuesta rechazada', CANCELADA: 'Propuesta cancelada',
};

/**
 * Propuestas de cambio de día/hora (v0.7.0): las ven los inscritos
 * y el organizador. Propone quien tiene plaza CONFIRMADA; votan los
 * confirmados al crear la propuesta (la lista de espera ve pero no
 * vota). Cuando todos votan, la mayoría decide y la fecha cambia sola.
 */
function Proposals({ meetupId, dateTime, mine, manages, live, reloadMeetup }: {
  meetupId: string; dateTime: string; mine?: { status: RegStatus }; manages: boolean; live: boolean;
  reloadMeetup: () => void;
}) {
  const { user } = useApp();
  const { busy, run } = useAction();
  const list = useLoad(() => api<MeetupProposal[]>(`/meetups/${meetupId}/proposals`), [meetupId]);
  if (!user) return null;
  const open = list.data?.find((p) => p.status === 'ABIERTA');
  const canPropose = live && mine?.status === 'CONFIRMADA' && !open;
  const vote = (p: MeetupProposal, v: boolean) => run(async () => {
    await api(`/meetups/${meetupId}/proposals/${p.id}/vote`, 'POST', { vote: v });
    list.reload(); reloadMeetup(); return tr("Voto registrado.");
  });
  return (
    <section>
      <h2>{tr("Propuestas de cambio de fecha")}</h2>
      {list.error ? <Failed message={list.error} retry={list.reload} />
        : !list.data ? <Loading rows={1} />
        : (<>
          {!list.data.length && <p className="muted">{tr("No hay propuestas todavía.")}</p>}
          {list.data.map((p) => {
            const myVote = p.votes.find((v) => v.userId === user.id);
            const canVote = p.status === 'ABIERTA' && mine?.status === 'CONFIRMADA' && p.eligibleUserIds.includes(user.id);
            const canCancel = p.status === 'ABIERTA' && (p.proposedBy.id === user.id || manages);
            return (
              <article key={p.id} className="panel">
                <p><strong>{tr("Fecha propuesta")}: {longDate(p.proposedDateTime)}, {time(p.proposedDateTime)}</strong></p>
                <p className="muted">{tr("Propuesta por")} <UserChip user={p.proposedBy} /> · {tr(PROPOSAL_STATUS[p.status])}</p>
                {p.note && <p className="prose">{p.note}</p>}
                <p>{tr("A favor")}: {p.yesCount} · {tr("En contra")}: {p.noCount}</p>
                {p.votes.length ? (
                  <ul className="plain">
                    {p.votes.map((v) => <li key={v.id}><UserChip user={v.user} /> — {v.vote ? tr("A favor") : tr("En contra")}</li>)}
                  </ul>
                ) : <p className="muted">{tr("Aún no hay votos.")}</p>}
                {myVote && <p className="mine">{myVote.vote ? tr("Tu voto: a favor") : tr("Tu voto: en contra")}</p>}
                {p.status === 'ACEPTADA' && <p>{tr("La propuesta fue aceptada y la fecha cambió.")} {tr("Se cambió la fecha a")} {longDate(p.proposedDateTime)}, {time(p.proposedDateTime)}.</p>}
                {p.status === 'RECHAZADA' && <p>{tr("La propuesta fue rechazada y la fecha no cambia.")}</p>}
                <div className="buttons">
                  {canVote && (
                    <>
                      <button className="btn" aria-pressed={myVote?.vote === true} disabled={busy} onClick={() => vote(p, true)}>{tr("A favor")}</button>
                      <button className="btn" aria-pressed={myVote?.vote === false} disabled={busy} onClick={() => vote(p, false)}>{tr("En contra")}</button>
                    </>
                  )}
                  {canCancel && (
                    <Confirm label={tr("Cancelar propuesta")} question={tr("¿Cancelar la propuesta?")} busy={busy} onConfirm={() => run(async () => { await api(`/meetups/${meetupId}/proposals/${p.id}/cancel`, 'POST'); list.reload(); reloadMeetup(); return tr("Propuesta cancelada."); })} />
                  )}
                </div>
              </article>
            );
          })}
          {canPropose && (
            <details>
              <summary>{tr("Proponer otro día/hora")}</summary>
              <form className="stack" onSubmit={(e) => {
                const v = formValues(e);
                run(async () => {
                  await api(`/meetups/${meetupId}/proposals`, 'POST', {
                    proposedDateTime: new Date(v.proposedDateTime).toISOString(),
                    note: v.note?.trim() ? v.note.trim() : undefined,
                  });
                  list.reload(); reloadMeetup(); return tr("Propuesta creada.");
                });
              }}>
                <Field label={tr("Nueva fecha y hora")}><input name="proposedDateTime" type="datetime-local" required defaultValue={localInput(dateTime)} /></Field>
                <Field label={tr("Motivo (opcional)")}><textarea name="note" maxLength={500} rows={2} /></Field>
                <button className="btn primary" disabled={busy}>{tr("Proponer cambio")}</button>
              </form>
            </details>
          )}
          {live && mine?.status !== 'CONFIRMADA' && <p className="muted">{tr("Solo quienes tienen plaza confirmada pueden proponer y votar.")}</p>}
        </>)}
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
      <a className="back" href="#/"><LuChevronLeft aria-hidden="true" />{tr("Quedadas")}</a>
      <header className="sign">
        <p className="sign-when"><span className="sign-hour">{time(m.dateTime)}</span><span>{longDate(m.dateTime)}</span></p>
        <h1>{m.route.title}</h1>
        <p className="place"><LuMapPin aria-hidden="true" />{m.meetingPoint}</p>
        <div className="meta"><Level value={m.route.difficulty} /><Stats route={m.route} /></div>
      </header>

      <div className="action">
        <p>
          <strong className={`spots ${a.tone}`}>{mine?.status === 'CONFIRMADA' ? tr("Tienes plaza") : mine ? tr("Estás en lista de espera") : a.text}</strong>
          {live && <span className="muted">{mine?.status === 'LISTA_ESPERA' ? tr("Si se libera una plaza, pasas automáticamente.") : canCancel ? `${tr('Puedes cancelar hasta el ')}${longDate(cutoff.toISOString())}${tr(' a las ')}${time(cutoff.toISOString())}.` : tr("El plazo para cancelar ya ha terminado.")}</span>}
        </p>
        <div className="buttons">
          {live && !user && <a className="btn primary" href="#/entrar">{tr("Entrar para apuntarme")}</a>}
          {live && user && !mine && m.status === 'ABIERTA' && (
            <button className="btn primary" disabled={busy} onClick={() => act(`/meetups/${id}/registrations`, 'POST', (r) => r.status === 'CONFIRMADA' ? tr("¡Apuntado! Tienes plaza.") : tr("Estás en la lista de espera."))}>
              {m.attendees.length >= m.totalSpots ? tr("Unirme a la lista de espera") : tr("Apuntarme")}
            </button>
          )}
          {live && mine?.status === 'CONFIRMADA' && (mine.attendanceConfirmed
            ? <span className="mine"><LuCheck aria-hidden="true" />{tr("Asistencia confirmada")}</span>
            : <button className="btn primary" disabled={busy} onClick={() => act(`/meetups/${id}/registrations/me/confirm`, 'POST', () => tr("Asistencia confirmada"))}>{tr("Confirmar asistencia")}</button>)}
          {live && mine && canCancel && <Confirm label={tr("Cancelar inscripción")} question={tr("¿Perder tu sitio?")} busy={busy} onConfirm={() => act(`/meetups/${id}/registrations/me`, 'DELETE', () => tr("Inscripción cancelada."))} />}
        </div>
      </div>

      {localized(m.description, m.descriptionCa) && <p className="prose">{localized(m.description, m.descriptionCa)}</p>}
      <section>
        <h2>{tr("La ruta")}</h2>
        {m.route.coverImageUrl && <ParallaxCover src={m.route.coverImageUrl} alt={`${tr('Foto de ')}${m.route.title}`} />}
        <p className="prose">{localized(m.route.description, m.route.descriptionCa)}</p>
        <p className="muted">{m.route.zone} · {m.route.terrainType}</p>
        <p className="organizer-line"><span className="muted">{tr('Organiza')}</span> <UserChip user={m.organizer} /></p>
        <MetricsPanel route={m.route} />
        <section aria-label={tr('Previsión del día')}>
          <h2>{tr('Previsión del día')}</h2>
          <WeatherForecast latitude={m.route.latitude} longitude={m.route.longitude} date={m.dateTime} />
        </section>
        <a href={`#/rutas/${m.route.id}`}>{tr("Ver ficha y valoraciones de la ruta")}</a>
      </section>
      <section>
        <h2>{tr("Quién va")} <span className="count">{m.attendees.length} de {m.totalSpots}</span></h2>
        {m.attendees.length ? (
          <ul className="people">
            {m.attendees.map((p) => (
              <li key={p.userId}>
                <UserChip user={{ id: p.userId, name: p.name, username: p.username, avatarUrl: p.avatarUrl, role: 'PARTICIPANT' }} />
                {p.attendanceConfirmed && <><LuCheck aria-hidden="true" /><span className="sr"> ({tr("confirmado")})</span></>}
              </li>
            ))}
          </ul>
        ) : <p className="muted">{tr("Aún no se ha apuntado nadie.")}</p>}
      </section>
      <MeetupPhotos meetupId={id} organizerId={m.organizerId} canUpload={manages || mine?.status === 'CONFIRMADA'} />
      <Comments kind="meetups" id={id} />
      {user && (mine || manages) && (
        <Proposals meetupId={id} dateTime={m.dateTime} mine={mine} manages={manages} live={live} reloadMeetup={reload} />
      )}

      {manages && m.status !== 'CANCELADA' && (
        <section>
          <h2>{tr("Gestionar quedada")}</h2>
          {editing ? (
            <form className="stack" onSubmit={(e) => {
              const body: Record<string, unknown> = meetupBody(formValues(e));
              // La API rechaza fechas pasadas: solo se envía si ha cambiado.
              if (localInput(body.dateTime as string) === localInput(m.dateTime)) delete body.dateTime;
              run(async () => { await api(`/meetups/${id}`, 'PATCH', body); setEditing(false); reload(); return tr("Quedada actualizada."); });
            }}>
              <MeetupFields m={m} />
              <div className="buttons"><button className="btn primary" disabled={busy}>{tr("Guardar cambios")}</button><button type="button" className="btn" onClick={() => setEditing(false)}>{tr("Descartar")}</button></div>
            </form>
          ) : (
            <div className="buttons">
              <button className="btn" onClick={() => setEditing(true)}>{tr("Editar quedada")}</button>
              <Confirm label={tr("Cancelar quedada")} question={tr("Se cancelarán todas las inscripciones.")} busy={busy} onConfirm={() => act(`/meetups/${id}/cancel`, 'POST', () => tr("Quedada cancelada."))} />
            </div>
          )}
        </section>
      )}
    </article>
  );
}
