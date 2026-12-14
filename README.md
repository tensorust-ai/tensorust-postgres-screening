# Restricted-party screening for Supabase, Neon and any Postgres

Keep a `vendors` table screened against US restricted-party lists (DoD 1260H, Section 889, FCC Covered List, UFLPA, BIOSECURE, OFAC SDN and Consolidated) and the companies those parties own or control, with the [Tensorust Restricted Parties API](https://tensorust.com/restricted-parties?channel=postgres). Every row gets `screen_decision` (`hit`, `review` or `clear`), `screen_reasons` and `screened_at`; the view `vendors_needing_review` lists what a person should look at.

## 1. Create the table

Run [`sql/schema.sql`](sql/schema.sql) in the Supabase SQL editor, the Neon SQL editor or `psql`.

## 2a. Supabase: screen each vendor as it is inserted

```bash
supabase functions deploy screen-vendor
supabase secrets set TENSORUST_FEED_API_KEY=urp_...
```

Then in **Database > Webhooks**, add a webhook on `INSERT` into `public.vendors` that calls the `screen-vendor` function. Code: [`supabase/functions/screen-vendor/index.ts`](supabase/functions/screen-vendor/index.ts).

## 2b. Neon (or any Postgres): screen new and stale rows in batches

```bash
npm install
DATABASE_URL="postgres://...neon.tech/neondb?sslmode=require" TENSORUST_FEED_API_KEY=urp_... npm run screen
# { screened: 2, hit: 1, review: 0, clear: 1 }
```

It screens rows never screened or last screened more than 30 days ago, 25 names per API call. Run it from a scheduler you already use (a GitHub Actions cron, Neon with CI). The logic is in [`src/screen.ts`](src/screen.ts) and takes any `query(sql, params)` function, so it also works with the Neon serverless driver.

## Test

```bash
TENSORUST_FEED_API_KEY=urp_... npm test   # runs the schema and the screener on PGlite (in-process Postgres) against the live API
```

Get a key: https://tensorust.com/restricted-parties?channel=postgres. Privacy: https://feed.tensorust.com/privacy. License: MIT.
