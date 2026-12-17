import { useState } from 'react';
import { LuChevronLeft, LuHeart, LuSearch, LuStar } from 'react-icons/lu';
import { api, type Page, type PublicUser, type Route } from './api';
import { Comments } from './social';
import { RouteMap } from './map';
import { MeetupFields, meetupBody } from './meetups';
import { Empty, Failed, Field, Level, Loading, MetricsPanel, Pager, ParallaxCover, Stats, UserChip, canOrganize, difficultyLabel, formValues, shortDate, time, useAction, useApp, useLoad } from './ui';
import { locale, localized, tr } from './i18n';

const levels = () => (['FACIL', 'MEDIA', 'DIFICIL'] as const).map((d) => <option key={d} value={d}>{difficultyLabel(d)}</option>);

/** Cuerpo de crear/editar ruta: números y coordenadas opcionales desde el formulario. */
const numOpt = (s?: string) => (s && s.trim() !== '' ? Number(s) : undefined);
const strOpt = (s?: string) => (s && s.trim() !== '' ? s.trim() : undefined);
const routeBody = (v: Record<string, string>) => ({
  title: v.title,
  description: v.description,
  descriptionCa: v.descriptionCa?.trim() ? v.descriptionCa : undefined,
  zone: v.zone,
  distanceKm: Number(v.distanceKm),
  elevationM: Number(v.elevationM),
  durationMin: Number(v.durationMin),
  difficulty: v.difficulty,
  terrainType: v.terrainType,
  latitude: numOpt(v.latitude),
  longitude: numOpt(v.longitude),
  guide: v.guide?.trim() ? v.guide : undefined,
  guideCa: v.guideCa?.trim() ? v.guideCa : undefined,
  // Métricas (v0.8.0): todas opcionales, en el formulario.
  driveKm: numOpt(v.driveKm),
  driveMinutes: numOpt(v.driveMinutes),
  transitMinutes: numOpt(v.transitMinutes),
  transitNote: strOpt(v.transitNote),
  transitNoteCa: strOpt(v.transitNoteCa),
  fuelCostEur: numOpt(v.fuelCostEur),
  foodInfo: strOpt(v.foodInfo),
  foodInfoCa: strOpt(v.foodInfoCa),
  trailStatus: v.trailStatus || undefined,
  trailStatusNote: strOpt(v.trailStatusNote),
  trailStatusNoteCa: strOpt(v.trailStatusNoteCa),
});

export function RouteList() {
  const { user } = useApp();
  const { busy, run } = useAction();
  const [filters, setFilters] = useState({ q: '', difficulty: '' });
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const list = useLoad(() => {
    const qs = new URLSearchParams({ page: String(page), limit: '12' });
    Object.entries(filters).forEach(([k, v]) => v && qs.set(k, v));
    return api<Page<Route>>(`/routes?${qs}`);
  }, [filters, page]);
  const set = (patch: Partial<typeof filters>) => { setFilters((f) => ({ ...f, ...patch })); setPage(1); };

  return (
    <>
      <div className="title-line">
        <h1>{tr("Rutas")}</h1>
        {canOrganize(user) && <button className="btn" aria-expanded={creating} onClick={() => setCreating(!creating)}>{creating ? tr("Cerrar") : tr("Nueva ruta")}</button>}
      </div>
      {creating && (
        <form className="stack panel" onSubmit={(e) => {
          const v = formValues(e);
          run(async () => {
            const r = await api<Route>('/routes', 'POST', routeBody(v));
            setCreating(false); location.hash = `#/rutas/${r.id}`; return tr("Ruta creada.");
          });
        }}>
          <Field label={tr("Título")}><input name="title" required minLength={3} maxLength={200} /></Field>
          <Field label={tr("Descripción")}><textarea name="description" required minLength={10} maxLength={5000} rows={3} /></Field>
          <Field label={tr("Descripción en catalán (opcional)")}><textarea name="descriptionCa" maxLength={5000} rows={3} /></Field>
          <Field label={tr("Zona")}><input name="zone" required minLength={2} maxLength={100} /></Field>
          <Field label={tr("Distancia (km)")}><input name="distanceKm" type="number" step="0.1" min="0.1" required /></Field>
          <Field label={tr("Desnivel (m)")}><input name="elevationM" type="number" min="0" required /></Field>
          <Field label={tr("Duración (minutos)")}><input name="durationMin" type="number" min="1" required /></Field>
          <Field label={tr("Dificultad")}><select name="difficulty" defaultValue="MEDIA">{levels()}</select></Field>
          <Field label={tr("Terreno")}><input name="terrainType" required minLength={2} defaultValue={tr("Sendero")} /></Field>
          <Field label={tr("Latitud del punto de inicio (opcional)")}><input name="latitude" type="number" step="any" min="-90" max="90" placeholder={tr("p. ej. 41,42152")} /></Field>
          <Field label={tr("Longitud del punto de inicio (opcional)")}><input name="longitude" type="number" step="any" min="-180" max="180" placeholder={tr("p. ej. 2,11907")} /></Field>
          <Field label={tr("Guía de la ruta (opcional)")}><textarea name="guide" rows={5} maxLength={20000} placeholder={tr("Cómo llegar, recorrido paso a paso, puntos de interés, dificultad y consejos. Separa los párrafos con una línea en blanco.")} /></Field>
          <Field label={tr("Guía en catalán (opcional)")}><textarea name="guideCa" rows={5} maxLength={20000} /></Field>
          <Field label={tr("Distancia en coche (km)")}><input name="driveKm" type="number" step="0.1" min="0.1" placeholder={tr("p. ej. 29,4")} /></Field>
          <Field label={tr("Tiempo en coche (min)")}><input name="driveMinutes" type="number" min="1" placeholder={tr("p. ej. 31")} /></Field>
          <Field label={tr("Tiempo en tren (min)")}><input name="transitMinutes" type="number" min="1" placeholder={tr("p. ej. 35")} /></Field>
          <Field label={tr("Cómo llegar en tren")}><input name="transitNote" maxLength={1000} placeholder={tr("p. ej. R2 Sud hasta Garraf, 35 min desde Sants + 5 min andando")} /></Field>
          <Field label={tr("Gasolina estimada (€)")}><input name="fuelCostEur" type="number" step="0.5" min="0" placeholder={tr("ida y vuelta")} /></Field>
          <Field label={tr("Comida cerca")}><textarea name="foodInfo" rows={2} maxLength={2000} placeholder={tr("Bar, restaurante o tienda cerca del inicio, o aviso de que no hay nada y hay que llevar comida y agua.")} /></Field>
          <Field label={tr("Estado del sendero")}><select name="trailStatus" defaultValue="ABIERTO"><option value="ABIERTO">{tr("Abierto")}</option><option value="PRECAUCION">{tr("Precaución")}</option><option value="CERRADO">{tr("Cerrado")}</option></select></Field>
          <Field label={tr("Nota del estado")}><input name="trailStatusNote" maxLength={1000} placeholder={tr("p. ej. En invierno puede haber hielo en la cresta.")} /></Field>
          <button className="btn primary" disabled={busy}>{tr("Crear ruta")}</button>
        </form>
      )}
      <form className="filters two" role="search" onSubmit={(e) => set({ q: formValues(e).q.trim() })}>
        <div className="search">
          <input name="q" type="search" maxLength={100} placeholder={tr("Nombre, zona o descripción")} aria-label={tr("Buscar rutas")} />
          <button className="btn" aria-label={tr("Buscar")}><LuSearch aria-hidden="true" /></button>
        </div>
        <select aria-label={tr("Dificultad")} value={filters.difficulty} onChange={(e) => set({ difficulty: e.target.value })}><option value="">{tr("Cualquier nivel")}</option>{levels()}</select>
      </form>
      {list.error ? <Failed message={list.error} retry={list.reload} />
        : !list.data ? <Loading />
        : !list.data.data.length ? <Empty title={tr("Ninguna ruta coincide")}><p>{tr("Prueba con otra búsqueda o nivel.")}</p></Empty>
        : (
          <>
            <ul className="rows routes">
              {list.data.data.map((r) => (
                <li key={r.id}>
                  <a className="row" href={`#/rutas/${r.id}`}>
                    {r.coverImageUrl && <img className="thumb" src={r.coverImageUrl} alt="" />}
                    <div className="row-body">
                      <h2>{r.title}</h2>
                      <p className="place">{r.zone}</p>
                      <div className="meta"><Level value={r.difficulty} /><Stats route={r} /></div>
                    </div>
                  </a>
                </li>
              ))}
            </ul>
            <Pager page={page} totalPages={list.data.totalPages} onPage={setPage} />
          </>
        )}
    </>
  );
}

type Rating = { id: string; score: number; comment: string | null; user: PublicUser };

export function RouteDetail({ id }: { id: string }) {
  const { user } = useApp();
  const { busy, run } = useAction();
  const route = useLoad(() => api<Route>(`/routes/${id}`), [id]);
  const ratings = useLoad(() => api<Page<Rating>>(`/routes/${id}/ratings?limit=20`), [id]);
  const fav = useLoad(async () => user ? (await api<{ favorite: boolean }>(`/routes/${id}/favorite`)).favorite : false, [id, user?.id]);
  const r = route.data;
  if (route.error) return <Failed message={route.error} retry={route.reload} />;
  if (!r) return <Loading />;

  const upcoming = (r.meetups || []).filter((m) => m.status !== 'CANCELADA' && new Date(m.dateTime) > new Date());
  const own = ratings.data?.data.find((x) => x.user.id === user?.id);
  const manages = !!user && (user.id === r.createdById || user.role === 'ADMIN');

  return (
    <article className="detail">
      <a className="back" href="#/rutas"><LuChevronLeft aria-hidden="true" />{tr("Rutas")}</a>
      <header className="sign">
        <h1>{r.title}</h1>
        <p className="place">{r.zone} · {r.terrainType}</p>
        <div className="meta"><Level value={r.difficulty} /><Stats route={r} /></div>
      </header>
      {r.coverImageUrl && <ParallaxCover src={r.coverImageUrl} alt={`${tr('Foto de ')}${r.title}`} />}
      <p className="prose">{localized(r.description, r.descriptionCa)}</p>
      {r.createdBy && <p className="organizer-line"><span className="muted">{tr('Ruta creada por')}</span> <UserChip user={r.createdBy} /></p>}

      <MetricsPanel route={r} />

      {(r.photos?.length ?? 0) > 0 && (
        <section>
          <h2>{tr("Fotos de las vistas")}</h2>
          <ul className="gallery">
            {r.photos!.map((p) => (
              <li key={p.id}>
                <img src={p.imageUrl} alt={localized(p.caption, p.captionCa) || r.title} loading="lazy" />
                {localized(p.caption, p.captionCa) && <p className="muted">{localized(p.caption, p.captionCa)}</p>}
                {manages && (
                  <button className="btn" disabled={busy} onClick={() => run(async () => { await api(`/routes/${id}/photos/${p.id}`, 'DELETE'); route.reload(); return tr("Foto borrada."); })}>{tr("Borrar foto")}</button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {manages && (
        <section>
          <h2>{tr("Añadir foto")}</h2>
          <form className="stack" onSubmit={(e) => {
            e.preventDefault(); const form = e.currentTarget;
            run(async () => {
              const v = formValues(e);
              if (v.imageUrl?.trim()) await api(`/routes/${id}/photos`, 'POST', { imageUrl: v.imageUrl.trim(), caption: v.caption || undefined, captionCa: v.captionCa || undefined });
              else await api(`/routes/${id}/photos`, 'POST', new FormData(form));
              form.reset(); route.reload(); return tr("Foto añadida.");
            });
          }}>
            <Field label={tr("URL de la foto (https)")}><input name="imageUrl" type="url" placeholder="https://…" /></Field>
            <Field label={tr("o sube una imagen")}><input name="photo" type="file" accept="image/jpeg,image/png,image/webp" /></Field>
            <Field label={tr("Pie de foto")}><input name="caption" maxLength={500} /></Field>
            <Field label={tr("Pie de foto en catalán (opcional)")}><input name="captionCa" maxLength={500} /></Field>
            <button className="btn" disabled={busy}>{tr("Añadir foto")}</button>
          </form>
          <p className="muted">{tr("Máximo 5 fotos por ruta")}</p>
        </section>
      )}

      <section>
        <h2>{tr("Mapa · punto de inicio")}</h2>
        {r.latitude != null && r.longitude != null ? (
          <>
            <RouteMap latitude={r.latitude} longitude={r.longitude} title={r.title} />
            <p className="muted">{tr("Punto de inicio: ")}{r.latitude.toLocaleString(locale())}, {r.longitude.toLocaleString(locale())}. Mapa: © Esri, HERE, Garmin, © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> {tr("contributors.")}</p>
          </>
        ) : (
          <p className="muted">{tr("Esta ruta aún no tiene coordenadas de inicio, así que no se puede mostrar su mapa.")}</p>
        )}
      </section>

      {localized(r.guide, r.guideCa) && (
        <section>
          <h2>{tr("Guía de la ruta")}</h2>
          {localized(r.guide, r.guideCa).split('\n\n').map((p, i) => <p className="prose" key={i}>{p}</p>)}
        </section>
      )}
      {user && (
        <button className="btn" aria-pressed={!!fav.data} disabled={busy || fav.loading} onClick={() => run(async () => {
          await api(`/routes/${id}/favorite`, fav.data ? 'DELETE' : 'POST'); fav.reload();
          return fav.data ? tr("Quitada de favoritas.") : tr("Guardada en favoritas.");
        })}>
          <LuHeart aria-hidden="true" className={fav.data ? 'filled' : ''} />{fav.data ? tr("En favoritas") : tr("Guardar en favoritas")}
        </button>
      )}

      <section>
        <h2>{tr("Quedadas en esta ruta")}</h2>
        {upcoming.length ? (
          <ul className="links">{upcoming.map((m) => <li key={m.id}><a href={`#/quedadas/${m.id}`}><strong>{shortDate(m.dateTime)}, {time(m.dateTime)}</strong><span>{m.meetingPoint}</span></a></li>)}</ul>
        ) : <p className="muted">{tr("No hay ninguna programada.")}</p>}
        {canOrganize(user) && (
          <details>
            <summary>{tr("Programar una quedada")}</summary>
            <form className="stack" onSubmit={(e) => {
              const body = meetupBody(formValues(e));
              run(async () => { const m = await api<{ id: string }>('/meetups', 'POST', { ...body, routeId: id }); location.hash = `#/quedadas/${m.id}`; return tr("Quedada creada."); });
            }}>
              <MeetupFields />
              <button className="btn primary" disabled={busy}>{tr("Crear quedada")}</button>
            </form>
          </details>
        )}
      </section>

      <section>
        <h2>{tr("Valoraciones")} {r.averageRating != null && <span className="count"><LuStar aria-hidden="true" className="filled" />{r.averageRating.toLocaleString('es-ES', { maximumFractionDigits: 1 })} de 5 ({r._count?.ratings})</span>}</h2>
        {ratings.error ? <Failed message={ratings.error} retry={ratings.reload} /> : !ratings.data ? <Loading rows={1} /> : (
          <>
            {!ratings.data.data.length && <p className="muted">{tr("Sin valoraciones todavía.")}</p>}
            <ul className="plain">{ratings.data.data.map((x) => <li key={x.id} className="comment"><div><UserChip user={x.user} /> <span className="muted">{x.score} de 5</span>{x.comment && <p>{x.comment}</p>}</div></li>)}</ul>
            {user && (
              <form className="stack" key={own?.id ?? 'new'} onSubmit={(e) => {
                const v = formValues(e);
                run(async () => { await api(`/routes/${id}/ratings`, 'POST', { score: Number(v.score), comment: v.comment || undefined }); ratings.reload(); route.reload(); return tr("Valoración guardada."); });
              }}>
                <Field label={own ? tr("Tu nota (ya la has valorado)") : tr("Tu nota")}><select name="score" defaultValue={own?.score ?? 5}>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} de 5</option>)}</select></Field>
                <Field label={tr("Comentario (opcional)")}><textarea name="comment" rows={2} maxLength={1000} defaultValue={own?.comment ?? ''} /></Field>
                <button className="btn" disabled={busy}>{own ? tr("Actualizar valoración") : tr("Valorar ruta")}</button>
              </form>
            )}
          </>
        )}
      </section>

      <Comments kind="routes" id={id} />

      {manages && (
        <section>
          <h2>{tr("Editar ruta")}</h2>
          <form className="stack" onSubmit={(e) => {
            const v = formValues(e);
            run(async () => { await api(`/routes/${id}`, 'PATCH', routeBody(v)); route.reload(); return tr("Ruta actualizada."); });
          }}>
            <Field label={tr("Título")}><input name="title" required minLength={3} maxLength={200} defaultValue={r.title} /></Field>
            <Field label={tr("Descripción")}><textarea name="description" required minLength={10} maxLength={5000} rows={3} defaultValue={r.description} /></Field>
            <Field label={tr("Descripción en catalán (opcional)")}><textarea name="descriptionCa" maxLength={5000} rows={3} defaultValue={r.descriptionCa ?? ''} /></Field>
            <Field label={tr("Zona")}><input name="zone" required minLength={2} maxLength={100} defaultValue={r.zone} /></Field>
            <Field label={tr("Distancia (km)")}><input name="distanceKm" type="number" step="0.1" min="0.1" required defaultValue={r.distanceKm} /></Field>
            <Field label={tr("Desnivel (m)")}><input name="elevationM" type="number" min="0" required defaultValue={r.elevationM} /></Field>
            <Field label={tr("Duración (minutos)")}><input name="durationMin" type="number" min="1" required defaultValue={r.durationMin} /></Field>
            <Field label={tr("Dificultad")}><select name="difficulty" defaultValue={r.difficulty}>{levels()}</select></Field>
            <Field label={tr("Terreno")}><input name="terrainType" required minLength={2} defaultValue={r.terrainType} /></Field>
            <Field label={tr("Latitud del punto de inicio (opcional)")}><input name="latitude" type="number" step="any" min="-90" max="90" defaultValue={r.latitude ?? ''} /></Field>
            <Field label={tr("Longitud del punto de inicio (opcional)")}><input name="longitude" type="number" step="any" min="-180" max="180" defaultValue={r.longitude ?? ''} /></Field>
            <Field label={tr("Guía de la ruta (opcional)")}><textarea name="guide" rows={5} maxLength={20000} defaultValue={r.guide ?? ''} /></Field>
            <Field label={tr("Guía en catalán (opcional)")}><textarea name="guideCa" rows={5} maxLength={20000} defaultValue={r.guideCa ?? ''} /></Field>
            <Field label={tr("Distancia en coche (km)")}><input name="driveKm" type="number" step="0.1" min="0.1" defaultValue={r.driveKm ?? ''} /></Field>
            <Field label={tr("Tiempo en coche (min)")}><input name="driveMinutes" type="number" min="1" defaultValue={r.driveMinutes ?? ''} /></Field>
            <Field label={tr("Tiempo en tren (min)")}><input name="transitMinutes" type="number" min="1" defaultValue={r.transitMinutes ?? ''} /></Field>
            <Field label={tr("Cómo llegar en tren")}><input name="transitNote" maxLength={1000} defaultValue={r.transitNote ?? ''} /></Field>
            <Field label={tr("Gasolina estimada (€)")}><input name="fuelCostEur" type="number" step="0.5" min="0" defaultValue={r.fuelCostEur ?? ''} /></Field>
            <Field label={tr("Comida cerca")}><textarea name="foodInfo" rows={2} maxLength={2000} defaultValue={r.foodInfo ?? ''} /></Field>
            <Field label={tr("Estado del sendero")}><select name="trailStatus" defaultValue={r.trailStatus ?? 'ABIERTO'}><option value="ABIERTO">{tr("Abierto")}</option><option value="PRECAUCION">{tr("Precaución")}</option><option value="CERRADO">{tr("Cerrado")}</option></select></Field>
            <Field label={tr("Nota del estado")}><input name="trailStatusNote" maxLength={1000} defaultValue={r.trailStatusNote ?? ''} /></Field>
            <button className="btn" disabled={busy}>{tr("Guardar cambios")}</button>
          </form>
        </section>
      )}

      {manages && (
        <section>
          <h2>{tr("Foto de portada")}</h2>
          <form className="stack" onSubmit={(e) => {
            e.preventDefault(); const form = e.currentTarget;
            run(async () => { await api(`/routes/${id}/cover`, 'POST', new FormData(form)); form.reset(); route.reload(); return tr("Foto actualizada."); });
          }}>
            <Field label={tr("JPG, PNG o WebP, máximo 5 MB")}><input name="cover" type="file" accept="image/jpeg,image/png,image/webp" required /></Field>
            <button className="btn" disabled={busy}>{tr("Subir foto")}</button>
          </form>
        </section>
      )}
    </article>
  );
}
