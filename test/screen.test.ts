// Runs the schema and screenPending on PGlite (in-process Postgres) against the live API.
// TENSORUST_FEED_API_KEY=urp_... npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { screenPending } from '../src/screen.ts';

test('schema + screenPending on Postgres', { skip: !process.env.TENSORUST_FEED_API_KEY && 'TENSORUST_FEED_API_KEY not set' }, async () => {
  const db = new PGlite();
  await db.exec(readFileSync(new URL('../sql/schema.sql', import.meta.url), 'utf8'));
  await db.query(`insert into vendors (name, country) values ('Huawei Technologies', 'CN'), ('Acme Plumbing LLC', 'US')`);
  const counts = await screenPending((sql, params) => db.query(sql, params), process.env.TENSORUST_FEED_API_KEY!);
  assert.deepEqual(counts, { screened: 2, hit: 1, review: 0, clear: 1 });
  const { rows } = await db.query(`select name from vendors_needing_review`);
  assert.deepEqual(rows, [{ name: 'Huawei Technologies' }]);
  assert.deepEqual(await screenPending((sql, params) => db.query(sql, params), 'unused'), { screened: 0, hit: 0, review: 0, clear: 0 });
});
