// Paginación y parámetros de búsqueda comunes (GET /routes,
// /meetups, /me/registrations, /admin/users…).
// Respuesta estándar: { data, page, limit, total, totalPages }.
//
// ITV bloque 2: los parámetros se validan con zod. Antes, un
// page=abc se recortaba en silencio y un difficulty/status/fecha
// inválidos llegaban a Prisma y salían como 500. Ahora cualquier
// valor fuera de rango o de formato es un 400 legible: q/zone con
// longitud máxima, page 1–10000, limit 1–100, enums cerrados y
// fechas ISO. Un parámetro vacío (?q=) se trata como ausente.
import { z, type ZodType, type ZodTypeDef } from 'zod';
import { badRequest } from './errors';

export type Pagination = { page: number; limit: number; skip: number };

const MAX_PAGE = 10_000;
const MAX_LIMIT = 100;
export const MAX_SEARCH_LENGTH = 100;

function intParam(name: string, min: number, max: number) {
  return z
    .string({ invalid_type_error: `${name} debe ser un número entero` })
    .regex(/^\d+$/, `${name} debe ser un número entero`)
    .transform(Number)
    .refine((n) => n >= min && n <= max, `${name} debe estar entre ${min} y ${max}`);
}

const paginationFields = {
  page: intParam('page', 1, MAX_PAGE).optional(),
  limit: intParam('limit', 1, MAX_LIMIT).optional(),
};

export const paginationQuerySchema = z.object(paginationFields);

/** Valida la query con zod; si no cumple, 400 (nunca 500). */
export function parseQuery<T>(
  schema: ZodType<T, ZodTypeDef, unknown>,
  query: Record<string, unknown>,
): T {
  const result = schema.safeParse(query);
  if (!result.success) {
    const first = result.error.issues[0];
    const where = first?.path.join('.');
    throw badRequest(
      first ? `${where ? `${where}: ` : ''}${first.message}` : 'Parámetros inválidos',
      'VALIDATION_ERROR',
    );
  }
  return result.data;
}

export function toPagination(input: { page?: number; limit?: number }): Pagination {
  const page = input.page ?? 1;
  const limit = input.limit ?? 20;
  return { page, limit, skip: (page - 1) * limit };
}

export function parsePagination(query: Record<string, unknown>): Pagination {
  return toPagination(parseQuery(paginationQuerySchema, query));
}

// Texto opcional de búsqueda/filtro: recortado, con tope de
// longitud; vacío = ausente.
function optionalText(name: string, max: number) {
  return z.preprocess(
    (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
    z.string({ invalid_type_error: `${name} debe ser texto` })
      .trim()
      .max(max, `${name} no puede superar los ${max} caracteres`)
      .optional(),
  );
}

function optionalEnum<T extends readonly [string, ...string[]]>(name: string, values: T) {
  return z.preprocess(
    (v) => (v === '' ? undefined : v),
    z.enum(values, {
      errorMap: () => ({ message: `${name} debe ser uno de: ${values.join(', ')}` }),
    }).optional(),
  );
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?)?$/;

function optionalIsoDate(name: string) {
  return z.preprocess(
    (v) => (v === '' ? undefined : v),
    z.string({ invalid_type_error: `${name} debe ser una fecha ISO válida` })
      .max(40, `${name} debe ser una fecha ISO válida`)
      .refine(
        (v) => ISO_DATE.test(v) && !Number.isNaN(Date.parse(v)),
        `${name} debe ser una fecha ISO válida`,
      )
      .optional(),
  );
}

const dateRange = (data: { dateFrom?: string; dateTo?: string }) =>
  !data.dateFrom || !data.dateTo || Date.parse(data.dateFrom) <= Date.parse(data.dateTo);

/** GET /routes?zone=&difficulty=&q=&page=&limit= */
export const routeSearchQuerySchema = z.object({
  ...paginationFields,
  zone: optionalText('zone', 100),
  difficulty: optionalEnum('difficulty', ['FACIL', 'MEDIA', 'DIFICIL'] as const),
  q: optionalText('q', MAX_SEARCH_LENGTH),
});

/** GET /meetups?zone=&difficulty=&status=&dateFrom=&dateTo=&q=&page=&limit= */
export const meetupSearchQuerySchema = z.object({
  ...paginationFields,
  zone: optionalText('zone', 100),
  difficulty: optionalEnum('difficulty', ['FACIL', 'MEDIA', 'DIFICIL'] as const),
  status: optionalEnum('status', ['ABIERTA', 'COMPLETA', 'CANCELADA'] as const),
  dateFrom: optionalIsoDate('dateFrom'),
  dateTo: optionalIsoDate('dateTo'),
  q: optionalText('q', MAX_SEARCH_LENGTH),
}).refine(dateRange, 'dateFrom no puede ser posterior a dateTo');

/** GET /me/registrations?status=&dateFrom=&dateTo=&page=&limit= */
export const myRegistrationsQuerySchema = z.object({
  ...paginationFields,
  status: optionalEnum('status', ['CONFIRMADA', 'LISTA_ESPERA', 'CANCELADA'] as const),
  dateFrom: optionalIsoDate('dateFrom'),
  dateTo: optionalIsoDate('dateTo'),
}).refine(dateRange, 'dateFrom no puede ser posterior a dateTo');

/** GET /admin/users?role=&page=&limit= */
export const adminUsersQuerySchema = z.object({
  ...paginationFields,
  role: optionalEnum('role', ['PARTICIPANT', 'ORGANIZER', 'ADMIN'] as const),
});

export function paginatedResponse<T>(
  data: T[],
  pagination: Pagination,
  total: number,
) {
  return {
    data,
    page: pagination.page,
    limit: pagination.limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / pagination.limit)),
  };
}
