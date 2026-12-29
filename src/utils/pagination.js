/**
 * Sequential Supabase `.range()` pagination helper.
 * Prevents silent truncation at PostgREST's default 1000-row limit.
 * Pure helper with zero Supabase singleton dependency so it is unit-testable with node --test.
 */

export const DEFAULT_PAGE_SIZE = 500;

export const fetchAllRows = async (buildQuery, { pageSize = DEFAULT_PAGE_SIZE, maxPages = 200 } = {}) => {
  const all = [];
  for (let page = 0; page < maxPages; page += 1) {
    const from = page * pageSize;
    const to = from + pageSize - 1;
    const res = await buildQuery().range(from, to);
    if (res?.error) {
      return { data: all.length > 0 ? all : null, error: res.error, truncated: false };
    }
    const rows = Array.isArray(res?.data) ? res.data : [];
    if (rows.length === 0) {
      return { data: all, error: null, truncated: false };
    }
    all.push(...rows);
    if (rows.length < pageSize) {
      return { data: all, error: null, truncated: false };
    }
  }
  return { data: all, error: null, truncated: true };
};
