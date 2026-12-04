import { describe, expect, it } from 'vitest';

import { fetchAllPaginated, STATS_PAGE_SIZE } from '@/lib/stats-query';

describe('fetchAllPaginated', () => {
  it('fetches more than 1000 rows across multiple .range() pages', async () => {
    const totalRows = 2350;
    const allRows = Array.from({ length: totalRows }, (_, i) => ({
      id: `row-${i}`,
    }));
    const calls: Array<[number, number]> = [];

    const result = await fetchAllPaginated(async (from, to) => {
      calls.push([from, to]);
      return {
        data: allRows.slice(from, to + 1),
        error: null,
      };
    });

    expect(STATS_PAGE_SIZE).toBe(1000);
    expect(result).toHaveLength(totalRows);
    expect(result[0]?.id).toBe('row-0');
    expect(result[totalRows - 1]?.id).toBe(`row-${totalRows - 1}`);
    expect(calls).toEqual([
      [0, 999],
      [1000, 1999],
      [2000, 2999],
    ]);
  });

  it('handles an exact page-size multiple cleanly without dropping or duplicating rows', async () => {
    const totalRows = 2000;
    const allRows = Array.from({ length: totalRows }, (_, i) => i);
    const calls: Array<[number, number]> = [];

    const result = await fetchAllPaginated(async (from, to) => {
      calls.push([from, to]);
      return {
        data: allRows.slice(from, to + 1),
        error: null,
      };
    });

    expect(result).toHaveLength(totalRows);
    expect(calls).toEqual([
      [0, 999],
      [1000, 1999],
      [2000, 2999],
    ]);
  });

  it('throws when a page returns a database error', async () => {
    await expect(
      fetchAllPaginated(async () => ({
        data: null,
        error: { message: 'PostgREST timeout' },
      })),
    ).rejects.toThrow('PostgREST timeout');
  });
});
