// Paginación común para los listados (GET /routes, /meetups, ...).
// Respuesta estándar: { data, page, limit, total, totalPages }.
export type Pagination = { page: number; limit: number; skip: number };

export function parsePagination(query: Record<string, unknown>): Pagination {
  const pageRaw = Number(query.page ?? 1);
  const limitRaw = Number(query.limit ?? 20);
  const page = Number.isFinite(pageRaw) ? Math.max(1, Math.floor(pageRaw)) : 1;
  const limit = Number.isFinite(limitRaw)
    ? Math.min(100, Math.max(1, Math.floor(limitRaw)))
    : 20;
  return { page, limit, skip: (page - 1) * limit };
}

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
