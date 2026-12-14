// npx tsx src/cli.ts   (DATABASE_URL = your Supabase or Neon connection string, TENSORUST_FEED_API_KEY = urp_...)
// Run it from a scheduler you already have (GitHub Actions cron, Supabase pg_cron + Edge Function, Neon + CI).
import pg from 'pg';
import { screenPending } from './screen.ts';

const url = process.env.DATABASE_URL;
const key = process.env.TENSORUST_FEED_API_KEY;
if (!url || !key) {
  console.error('Set DATABASE_URL and TENSORUST_FEED_API_KEY (https://tensorust.com/restricted-parties?channel=postgres).');
  process.exit(2);
}
const pool = new pg.Pool({ connectionString: url, ssl: url.includes('localhost') ? undefined : { rejectUnauthorized: false } });
try {
  console.log(await screenPending((sql, params) => pool.query(sql, params as unknown[]), key));
} finally {
  await pool.end();
}
