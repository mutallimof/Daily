// @vitest-environment node
// Runs migration 0015 (the AI answer cache) in an in-memory Postgres (PGlite): it runs twice without error, and one
// person cannot read or change another person's cached answers.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const ALICE = "11111111-1111-1111-1111-111111111111";
const BOB = "22222222-2222-2222-2222-222222222222";
const migration = readFileSync(join(process.cwd(), "migrations", "0015_ai_cache.sql"), "utf8");
let db: PGlite;

async function as(user: string | null) {
  await db.exec("RESET ROLE");
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [user ?? ""]);
  if (user) await db.exec("SET ROLE authenticated");
}

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create schema if not exists auth;
    create table auth.users (id uuid primary key);
    create or replace function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    do $$ begin if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
                if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role; end if; end $$;
    grant usage on schema auth to authenticated;
    grant usage on schema public to authenticated;
    insert into auth.users values ('${ALICE}'), ('${BOB}');
  `);
  await db.exec(migration);
  await db.exec(migration);
});
afterAll(() => db.close());

describe("migration 0015 ai_cache", () => {
  it("keeps one row per person and key, and keeps people apart", async () => {
    await as(ALICE);
    await db.query("insert into ai_cache (user_id, key, value) values ($1, 'k', '{\"a\":1}')", [
      ALICE,
    ]);
    await db.query(
      "insert into ai_cache (user_id, key, value) values ($1, 'k', '{\"a\":2}') on conflict (user_id, key) do update set value = excluded.value",
      [ALICE],
    );
    expect((await db.query("select value from ai_cache")).rows).toEqual([{ value: { a: 2 } }]);
    await as(BOB);
    expect((await db.query("select * from ai_cache")).rows).toEqual([]);
    await expect(
      db.query("insert into ai_cache (user_id, key, value) values ($1, 'x', '{}')", [ALICE]),
    ).rejects.toThrow();
    await db.query("delete from ai_cache");
    await as(ALICE);
    expect((await db.query("select * from ai_cache")).rows).toHaveLength(1);
  });
  it("rejects an empty or very long key", async () => {
    await as(ALICE);
    await expect(
      db.query("insert into ai_cache (user_id, key, value) values ($1, '', '{}')", [ALICE]),
    ).rejects.toThrow();
    await expect(
      db.query("insert into ai_cache (user_id, key, value) values ($1, $2, '{}')", [
        ALICE,
        "x".repeat(301),
      ]),
    ).rejects.toThrow();
  });
});
