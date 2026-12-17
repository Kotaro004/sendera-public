import { useState } from 'react';
import { LuCamera, LuHeart, LuTrash2 } from 'react-icons/lu';
import { api, type CommentItem, type MeetupPhoto, type Page, type PublicProfile } from './api';
import { Avatar, Empty, Failed, Field, Loading, Pager, UserChip, formValues, shortDate, time, useAction, useApp, useLoad } from './ui';
import { locale, tr } from './i18n';

/** Comentarios de una quedada o de una ruta, con @usuario y me gusta. */
export function Comments({ kind, id }: { kind: 'meetups' | 'routes'; id: string }) {
  const { user } = useApp();
  const { busy, run } = useAction();
  const [page, setPage] = useState(1);
  const list = useLoad(
    () => api<Page<CommentItem>>(`/${kind}/${id}/comments?limit=20&page=${page}`),
    [kind, id, page],
  );
  return (
    <section>
      <h2>{tr('Comentarios')}</h2>
      {list.error ? <Failed message={list.error} retry={list.reload} /> : !list.data ? <Loading rows={1} /> : (
        <>
          {!list.data.data.length && <p className="muted">{tr('Nadie ha comentado todavía. Pregunta lo que necesites saber antes de ir.')}</p>}
          <ul className="plain">
            {list.data.data.map((c) => (
              <li key={c.id} className="comment social-comment">
                <div className="comment-body">
                  <UserChip user={c.user} />
                  <span className="muted"> {new Date(c.createdAt).toLocaleDateString(locale())}</span>
                  <p>{c.text}</p>
                  <button
                    type="button"
                    className={`btn link like-btn${c.likedByMe ? ' liked' : ''}`}
                    aria-pressed={c.likedByMe}
                    disabled={busy || !user}
                    title={user ? tr('Me gusta') : tr('Entra para dar me gusta')}
                    onClick={() => run(async () => {
                      await api(`/${kind}/${id}/comments/${c.id}/like`, 'POST');
                      list.reload();
                    })}
                  >
                    <span className={c.likedByMe ? 'filled-icon' : undefined}><LuHeart aria-hidden="true" /></span>
                    {c.likeCount > 0 ? c.likeCount : tr('Me gusta')}
                  </button>
                </div>
                {user && (user.id === c.user.id || user.role === 'ADMIN') && (
                  <button className="btn icon" aria-label={`${tr('Borrar el comentario de ')}${c.user.name}`} disabled={busy}
                    onClick={() => run(async () => { await api(`/${kind}/${id}/comments/${c.id}`, 'DELETE'); list.reload(); return tr('Comentario borrado.'); })}>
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
          run(async () => { await api(`/${kind}/${id}/comments`, 'POST', { text }); form.reset(); list.reload(); return tr('Comentario publicado.'); });
        }}>
          <textarea name="text" required maxLength={500} rows={2} aria-label={tr('Tu comentario')} placeholder={tr('Escribe un comentario')} />
          <button className="btn" disabled={busy}>{tr('Publicar comentario')}</button>
        </form>
      ) : <p><a href="#/entrar">{tr('Entra')}</a> {tr('para comentar.')}</p>}
    </section>
  );
}

/** Galería de fotos de la quedada, subidas por la gente. */
export function MeetupPhotos({ meetupId, organizerId, canUpload }: { meetupId: string; organizerId: string; canUpload: boolean }) {
  const { user } = useApp();
  const { busy, run } = useAction();
  const list = useLoad(() => api<MeetupPhoto[]>(`/meetups/${meetupId}/photos`), [meetupId]);
  const canDelete = (p: MeetupPhoto) => !!user
    && (user.id === p.user.id || user.id === organizerId || user.role === 'ADMIN');
  return (
    <section>
      <h2>{tr('Fotos de la quedada')}</h2>
      {list.error ? <Failed message={list.error} retry={list.reload} /> : !list.data ? <Loading rows={1} /> : (
        <>
          {!list.data.length && <p className="muted">{tr('Todavía no hay fotos. Sube la primera del camino.')}</p>}
          {!!list.data.length && (
            <ul className="gallery photo-grid">
              {list.data.map((p) => (
                <li key={p.id}>
                  <img src={p.imageUrl} alt={p.caption || tr('Foto de la quedada')} loading="lazy" />
                  {p.caption && <p>{p.caption}</p>}
                  <div className="photo-by">
                    <UserChip user={p.user} />
                    {canDelete(p) && (
                      <button className="btn icon" aria-label={tr('Borrar foto')} disabled={busy}
                        onClick={() => run(async () => { await api(`/meetups/${meetupId}/photos/${p.id}`, 'DELETE'); list.reload(); return tr('Foto borrada.'); })}>
                        <LuTrash2 aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {user && !canUpload ? (
        <p className="muted">{tr('Solo quien tiene plaza confirmada en la quedada puede subir fotos.')}</p>
      ) : user ? (
        <form className="stack" onSubmit={(e) => {
          e.preventDefault(); const form = e.currentTarget;
          run(async () => {
            await api(`/meetups/${meetupId}/photos`, 'POST', new FormData(form));
            form.reset(); list.reload(); return tr('Foto subida.');
          });
        }}>
          <Field label={tr('Sube una foto (JPG, PNG o WebP, máximo 5 MB)')}>
            <input name="photo" type="file" accept="image/jpeg,image/png,image/webp" required />
          </Field>
          <Field label={tr('Pie de foto (opcional)')}><input name="caption" maxLength={200} /></Field>
          <button className="btn" disabled={busy}><LuCamera aria-hidden="true" />{tr('Subir foto')}</button>
          <p className="muted">{tr('Las fotos se guardan en el servidor y pueden perderse si se reinicia.')}</p>
        </form>
      ) : <p><a href="#/entrar">{tr('Entra')}</a> {tr('para subir fotos.')}</p>}
    </section>
  );
}

const ROLE_LABEL: Record<string, string> = {
  PARTICIPANT: 'Participante', ORGANIZER: 'Organizador', ADMIN: 'Administrador',
};

/** Perfil público: #/u/<username>. Sin email ni datos privados. */
export function PublicProfileView({ username }: { username: string }) {
  const { data: p, error, reload } = useLoad(
    () => api<PublicProfile>(`/users/${encodeURIComponent(username)}`),
    [username],
  );
  if (error) return <Failed message={error} retry={reload} />;
  if (!p) return <Loading />;
  const stats: [number, string][] = [
    [p.stats.organizedCount, 'quedadas organizadas'],
    [p.stats.attendedCount, 'quedadas hechas'],
    [p.stats.upcomingCount, 'próximas quedadas'],
    [p.stats.photosCount, 'fotos subidas'],
    [p.stats.commentsCount, 'comentarios'],
  ];
  return (
    <article className="detail">
      <header className="profile-head">
        <Avatar user={p} size={84} />
        <div>
          <h1>{p.name}</h1>
          <p className="muted">@{p.username} · {tr(ROLE_LABEL[p.role] ?? p.role)}</p>
          <p className="muted">{tr('En Sendera desde')} {new Date(p.createdAt).toLocaleDateString(locale(), { month: 'long', year: 'numeric' })}</p>
        </div>
      </header>
      {p.bio && <p className="prose">{p.bio}</p>}
      <ul className="profile-stats">
        {stats.map(([n, label]) => (
          <li key={label}><strong>{n}</strong><span>{tr(label)}</span></li>
        ))}
      </ul>
      {!!p.recentPhotos.length && (
        <section>
          <h2>{tr('Sus fotos')}</h2>
          <ul className="gallery photo-grid">
            {p.recentPhotos.map((photo) => (
              <li key={photo.id}>
                <a href={`#/quedadas/${photo.meetupId}`}>
                  <img src={photo.imageUrl} alt={photo.caption || tr('Foto de la quedada')} loading="lazy" />
                </a>
                {photo.caption && <p>{photo.caption}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
      <section>
        <h2>{tr('Quedadas que organiza')}</h2>
        {p.recentMeetups.length ? (
          <ul className="links">
            {p.recentMeetups.map((m) => (
              <li key={m.id}>
                <a href={`#/quedadas/${m.id}`}>
                  <strong>{m.route.title}</strong>
                  <span>{shortDate(m.dateTime)}, {time(m.dateTime)} · {m.meetingPoint}</span>
                </a>
              </li>
            ))}
          </ul>
        ) : <Empty title={tr('Todavía no organiza ninguna quedada')} />}
      </section>
    </article>
  );
}
