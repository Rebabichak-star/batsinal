export const STATS_PAGE_SIZE = 1000;

export interface PaginatedResult<T> {
  data: T[] | null;
  error: { message?: string } | null;
}

/**
 * Fetches all rows from a PostgREST query using deterministic `.range()` pages
 * so queries never silently truncate at the 1000-row default cap or build
 * oversized `.in(...)` query strings.
 */
export async function fetchAllPaginated<T>(
  fetchPage: (from: number, to: number) => PromiseLike<PaginatedResult<T>>,
  pageSize = STATS_PAGE_SIZE,
): Promise<T[]> {
  if (pageSize <= 0) {
    throw new Error('pageSize must be positive');
  }

  const rows: T[] = [];
  let offset = 0;

  while (true) {
    const to = offset + pageSize - 1;
    const { data, error } = await fetchPage(offset, to);
    if (error) {
      throw new Error(error.message ?? 'Falha ao paginar consulta no banco.');
    }

    const batch = data ?? [];
    rows.push(...batch);

    if (batch.length < pageSize) {
      break;
    }

    offset += pageSize;
  }

  return rows;
}
