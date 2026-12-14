// Screens vendor rows with the Tensorust Restricted Parties API and writes the result back.
// The database is passed in as `query(sql, params)`, so the same code runs on node-postgres (Neon, Supabase,
// any Postgres), the Neon serverless driver or PGlite.

export type Query = (sql: string, params?: unknown[]) => Promise<{ rows: Record<string, unknown>[] }>;
export type Fetch = typeof fetch;

export interface ScreenResult {
  query: { name: string; country?: string | null };
  decision: 'hit' | 'review' | 'clear';
  reasons: string[];
}

const BATCH = 25;
const API = 'https://feed.tensorust.com/v1/screen';

/** Screens up to 25 businesses per call; returns one result per input, in order. */
export async function screenNames(
  apiKey: string,
  entities: { name: string; country?: string | null; reference?: string }[],
  fetchImpl: Fetch = fetch,
): Promise<ScreenResult[]> {
  const out: ScreenResult[] = [];
  for (let i = 0; i < entities.length; i += BATCH) {
    const chunk = entities.slice(i, i + BATCH).map((e) => ({
      name: e.name,
      ...(e.country ? { country: e.country } : {}),
      ...(e.reference ? { reference: e.reference } : {}),
    }));
    const r = await fetchImpl(API, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': apiKey },
      body: JSON.stringify({ entities: chunk }),
    });
    const data = (await r.json()) as { results?: ScreenResult[]; error?: unknown };
    if (!r.ok) throw new Error(`Tensorust screening failed (${r.status}): ${JSON.stringify(data.error ?? data)}`);
    out.push(...(data.results ?? []));
  }
  return out;
}

/** Screens vendors never screened (or screened more than `maxAgeDays` ago) and stores decision and reasons. */
export async function screenPending(query: Query, apiKey: string, opts: { limit?: number; maxAgeDays?: number; fetch?: Fetch } = {}) {
  const { rows } = await query(
    `select id, name, country from vendors
      where screened_at is null or screened_at < now() - make_interval(days => $1)
      order by screened_at nulls first, id
      limit $2`,
    [opts.maxAgeDays ?? 30, opts.limit ?? 500],
  );
  if (!rows.length) return { screened: 0, hit: 0, review: 0, clear: 0 };
  const results = await screenNames(
    apiKey,
    rows.map((r) => ({ name: String(r.name), country: (r.country as string | null) ?? null, reference: String(r.id) })),
    opts.fetch,
  );
  const counts = { screened: results.length, hit: 0, review: 0, clear: 0 };
  for (let i = 0; i < results.length; i++) {
    const res = results[i];
    counts[res.decision] += 1;
    await query(
      `update vendors set screen_decision = $1, screen_reasons = $2::jsonb, screened_at = now() where id = $3`,
      [res.decision, JSON.stringify(res.reasons ?? []), rows[i].id],
    );
  }
  return counts;
}
