import { getLanguage, tr } from './i18n';
export type Role = 'PARTICIPANT' | 'ORGANIZER' | 'ADMIN';
export type Difficulty = 'FACIL' | 'MEDIA' | 'DIFICIL';
export type RegStatus = 'CONFIRMADA' | 'LISTA_ESPERA' | 'CANCELADA';
export interface User {
  id: string; name: string; email: string; role: Role;
  username?: string | null; avatarUrl?: string | null; bio?: string | null;
}
/** Usuario público: lo que se ve de otra persona, nunca su email. */
export interface PublicUser {
  id: string; name: string; username?: string | null;
  avatarUrl?: string | null; role: Role;
}
export interface CommentItem {
  id: string; text: string; createdAt: string; user: PublicUser;
  likeCount: number; likedByMe: boolean;
}
export interface MeetupPhoto {
  id: string; meetupId: string; imageUrl: string; caption?: string | null;
  createdAt: string; user: PublicUser;
}
export interface PublicProfile extends PublicUser {
  bio?: string | null; createdAt: string;
  stats: { organizedCount: number; attendedCount: number; upcomingCount: number; photosCount: number; commentsCount: number };
  recentMeetups: { id: string; dateTime: string; meetingPoint: string; status: string; route: { id: string; title: string; zone: string } }[];
  recentPhotos: { id: string; imageUrl: string; caption?: string | null; meetupId: string; createdAt: string }[];
}
export type TrailStatus = 'ABIERTO' | 'PRECAUCION' | 'CERRADO';
export interface RoutePhoto {
  id: string; routeId: string; imageUrl: string;
  caption?: string | null; captionCa?: string | null; createdAt: string;
}
export interface Route {
  id: string; title: string; description: string; zone: string; distanceKm: number;
  elevationM: number; durationMin: number; difficulty: Difficulty; terrainType: string;
  coverImageUrl?: string | null; createdById: string; createdBy?: PublicUser; averageRating?: number | null;
  // Punto de inicio y guía escrita (Fase 5); null si la ruta no los tiene.
  latitude?: number | null; longitude?: number | null; guide?: string | null;
  // Contenido en catalán (v0.6.0); null si la ruta no lo tiene. El
  // frontend muestra el catalán cuando el idioma es ca (con fallback
  // al español) mediante localized() de i18n.ts.
  descriptionCa?: string | null; guideCa?: string | null;
  // Métricas (v0.8.0): lo que se mira antes de una quedada. Todo
  // opcional; null si la ruta no lo tiene. El panel de métricas
  // oculta la fila del dato que falta.
  driveKm?: number | null; driveMinutes?: number | null;
  transitMinutes?: number | null; transitNote?: string | null; transitNoteCa?: string | null;
  fuelCostEur?: number | null; foodInfo?: string | null; foodInfoCa?: string | null;
  trailStatus?: TrailStatus | null; trailStatusNote?: string | null; trailStatusNoteCa?: string | null;
  // Galería de fotos de las vistas (v0.8.0); solo en el detalle.
  photos?: RoutePhoto[];
  _count?: { favorites: number; ratings: number };
  meetups?: { id: string; dateTime: string; meetingPoint: string; status: string }[];
}
export interface Registration { id: string; userId: string; status: RegStatus; attendanceConfirmed: boolean }
export interface Meetup {
  id: string; dateTime: string; meetingPoint: string; totalSpots: number; description?: string | null;
  // Descripción en catalán (v0.6.0); null si la quedada no la tiene.
  descriptionCa?: string | null;
  status: 'ABIERTA' | 'COMPLETA' | 'CANCELADA'; cancelCutoffHours: number; organizerId: string;
  organizer: PublicUser; route: Route;
  // Solo confirmadas (+ la propia si estás en espera/cancelada);
  // organizador/admin reciben todas. La espera ajena va en conteo.
  registrations: Registration[];
  registrationCounts?: { confirmed: number; waitlist: number };
  attendees: { userId: string; name: string; username?: string | null; avatarUrl?: string | null; attendanceConfirmed: boolean }[];
}
export interface Page<T> { data: T[]; page: number; total: number; totalPages: number }

export type ProposalStatus = 'ABIERTA' | 'ACEPTADA' | 'RECHAZADA' | 'CANCELADA';
export interface ProposalVote { id: string; userId: string; vote: boolean; user: PublicUser }
export interface MeetupProposal {
  id: string; meetupId: string; proposedBy: PublicUser;
  proposedDateTime: string; note?: string | null; status: ProposalStatus;
  eligibleUserIds: string[]; createdAt: string; resolvedAt?: string | null;
  votes: ProposalVote[]; yesCount: number; noCount: number; votedCount: number; eligibleCount: number;
}

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

const KEY = 'sendera.session';
export interface Session { token: string; user: User }
export function readSession(): Session | null {
  try { return JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch { return null; }
}
export function writeSession(s: Session | null) {
  try { s ? sessionStorage.setItem(KEY, JSON.stringify(s)) : sessionStorage.removeItem(KEY); } catch { /* sin almacenamiento */ }
}

let onExpired = () => {};
export const setExpiredHandler = (fn: () => void) => { onExpired = fn; };

export async function api<T = unknown>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const headers: Record<string, string> = {};
  const token = readSession()?.token;
  if (token) headers.Authorization = `Bearer ${token}`;
  const isForm = body instanceof FormData;
  if (body && !isForm) headers['Content-Type'] = 'application/json';
  let res: Response;
  try {
    res = await fetch(path, { method, headers, body: isForm ? body : body ? JSON.stringify(body) : undefined });
  } catch {
    throw new ApiError(0, 'No hay conexión con Sendera. Revisa tu red y vuelve a intentarlo.');
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    // change-password responde 401 si la contraseña actual falla: eso no es una sesión caducada.
    if (res.status === 401 && token && !path.startsWith('/auth/')) onExpired();
    const raw: string = data?.error?.message || 'Algo ha fallado. Vuelve a intentarlo.';
    // Los mensajes de la API llegan en español: se pasan por el
    // diccionario para mostrarlos en catalán cuando el idioma es ca
    // (los que no están en el diccionario se quedan en español).
    const stripped = raw.replace(/^[a-zA-Z.]+: /, '');
    // El mensaje de plazo de cancelación lleva las horas
    // interpoladas, así que no cabe en el diccionario: se traduce
    // aquí con el número que trae la API.
    const closed = stripped.match(/^Ya no se puede cancelar: el plazo de cancelación terminó (\d+) h antes de la quedada$/);
    if (closed) {
      throw new ApiError(res.status, getLanguage() === 'ca'
        ? `Ja no es pot cancel·lar: el termini de cancel·lació va acabar ${closed[1]} h abans de la trobada`
        : stripped);
    }
    throw new ApiError(res.status, tr(stripped));
  }
  return data as T;
}
