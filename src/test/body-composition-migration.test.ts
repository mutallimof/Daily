// @vitest-environment node
// Runs setup.sql and every migration up to 0024 in an in-memory Postgres (PGlite), then checks body scans: the new
// weigh-in fields are optional and limited, the scan schedule on the profile has sensible bounds, and it runs twice.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const ALICE = "11111111-1111-1111-1111-111111111111";
const BOB = "22222222-2222-2222-2222-222222222222";
const RECIPE = "a2000000-0000-0000-0000-000000000001";
const dir = join(process.cwd(), "migrations");
const read = (f: string) => readFileSync(join(dir, f), "utf8");
let db: PGlite;

async function as(user: string | null) {
  await db.exec("RESET ROLE");
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [user ?? ""]);
  await db.query("select set_config('request.jwt.claims', $1, false)", [
    JSON.stringify({ sub: user }),
  ]);
  if (user) await db.exec("SET ROLE authenticated");
}
const rows = async <T>(q: string, p: unknown[] = []) => (await db.query<T>(q, p)).rows;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create schema auth;
    create table auth.users (id uuid primary key, is_anonymous boolean not null default false, created_at timestamptz not null default now());
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
    create role authenticated; create role service_role; create role anon;
    grant usage on schema public to authenticated, service_role; grant usage on schema auth to authenticated, service_role;
  `);
  await db.exec(readFileSync(join(process.cwd(), "setup.sql"), "utf8"));
  const files = readdirSync(dir)
    .filter((f) => f.endsWith(".sql") && f <= "0024")
    .sort();
  for (const f of files) await db.exec(read(f));
  // twice: safe to run again
  await db.exec(read("0024_body_composition.sql"));
  await db.exec(`
    insert into auth.users (id) values ('${ALICE}'), ('${BOB}');
    insert into profiles (id) values ('${ALICE}'), ('${BOB}') on conflict do nothing;
  `);
  await as(ALICE);
  await db.query("select my_household()");
  await db.exec(`insert into recipes (id, title) values ('${RECIPE}', 'Overnight oats');`);
}, 120_000);
afterAll(() => db.close());

describe("0024 body composition", () => {
  it("keeps old weigh-ins working and stores a full scan", async () => {
    await as(ALICE);
    await db.query("insert into body_weight_logs (date, weight_kg) values ('2026-11-30', 69.1)");
    await db.query(
      "insert into body_weight_logs (date, weight_kg, body_fat_pct, muscle_kg, water_pct) values ('2026-12-14', 67.8, 12.8, 33.5, 61.8)",
    );
    const r = await rows<{ body_fat_pct: string | null }>(
      "select body_fat_pct from body_weight_logs order by date",
    );
    expect(r.map((x) => (x.body_fat_pct === null ? null : Number(x.body_fat_pct)))).toEqual([
      null,
      12.8,
    ]);
  });

  it("rejects impossible scan values", async () => {
    await as(ALICE);
    const bad = [
      "insert into body_weight_logs (date, weight_kg, body_fat_pct) values ('2026-12-01', 70, 90)",
      "insert into body_weight_logs (date, weight_kg, muscle_kg) values ('2026-12-02', 70, 80)",
      "insert into body_weight_logs (date, weight_kg, water_pct) values ('2026-12-03', 70, 5)",
    ];
    for (const q of bad) await expect(db.query(q)).rejects.toThrow();
  });

  it("has a scan schedule on the profile: every 14 days by default, a picked date optional", async () => {
    await as(ALICE);
    const p = await rows<{ measure_every_days: number; next_measure_on: string | null }>(
      "select measure_every_days, next_measure_on from profiles where id = $1",
      [ALICE],
    );
    expect(p[0]).toEqual({ measure_every_days: 14, next_measure_on: null });
    await db.query(
      "update profiles set next_measure_on = '2026-12-28', measure_every_days = 28 where id = $1",
      [ALICE],
    );
    await expect(
      db.query("update profiles set measure_every_days = 2 where id = $1", [ALICE]),
    ).rejects.toThrow();
  });
});
