// @vitest-environment node
// Runs migrations 0020 and 0021 in an in-memory Postgres (PGlite): the daily AI cap counts per person and kind, demo
// (anonymous) visitors get a small cap, people cannot change their own counts, and old demo users are cleaned up
// with their data.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const ALICE = "11111111-1111-1111-1111-111111111111";
const GUEST = "22222222-2222-2222-2222-222222222222";
const OLD_GUEST = "33333333-3333-3333-3333-333333333333";
const migration = ["0020_ai_limits_and_demo.sql", "0021_lower_ai_limits.sql"]
  .map((f) => readFileSync(join(process.cwd(), "migrations", f), "utf8"))
  .join("\n");
let db: PGlite;

async function as(user: string | null, anonymous = false) {
  await db.exec("RESET ROLE");
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [user ?? ""]);
  await db.query("select set_config('request.jwt.claims', $1, false)", [
    JSON.stringify({ sub: user, is_anonymous: anonymous }),
  ]);
  if (user) await db.exec("SET ROLE authenticated");
}
const use = async (kind: string) =>
  (await db.query<{ use_ai: boolean }>("select use_ai($1)", [kind])).rows[0]?.use_ai;

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create schema if not exists auth;
    create table auth.users (id uuid primary key, is_anonymous boolean not null default false, created_at timestamptz not null default now());
    create or replace function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    create or replace function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
    do $$ begin if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
                if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role; end if;
                if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if; end $$;
    grant usage on schema auth to authenticated;
    grant usage on schema public to authenticated;
    create table public.profiles (id uuid primary key);
    create table public.recipes (id serial primary key, user_id uuid not null, title text);
    insert into auth.users (id, is_anonymous, created_at) values ('${ALICE}', false, now()), ('${GUEST}', true, now()), ('${OLD_GUEST}', true, now() - interval '5 days');
    insert into public.profiles values ('${ALICE}'), ('${GUEST}'), ('${OLD_GUEST}');
    insert into public.recipes (user_id, title) values ('${ALICE}', 'a'), ('${OLD_GUEST}', 'old');
  `);
  await db.exec(migration);
  await db.exec(migration);
});
afterAll(() => db.close());

describe("migration 0020", () => {
  it("caps AI calls per day and kind", async () => {
    await as(ALICE);
    for (let i = 0; i < 3; i++) expect(await use("plan")).toBe(true);
    expect(await use("plan")).toBe(false);
    expect(await use("gym_chat")).toBe(true);
  });
  it("gives demo visitors a small cap", async () => {
    await as(GUEST, true);
    for (let i = 0; i < 3; i++) expect(await use("cook_chat")).toBe(true);
    expect(await use("cook_chat")).toBe(false);
  });
  it("lets people read but not change their counts", async () => {
    await as(ALICE);
    expect((await db.query("select kind from ai_usage order by kind")).rows).toEqual([
      { kind: "gym_chat" },
      { kind: "plan" },
    ]);
    await expect(db.query("update ai_usage set count = 0")).rejects.toThrow();
    await expect(db.query("delete from ai_usage")).rejects.toThrow();
  });
  it("removes old demo visitors and their data, nobody else", async () => {
    await as(ALICE);
    await expect(db.query("select cleanup_demo_users()")).rejects.toThrow();
    await as(null);
    expect(
      (await db.query<{ cleanup_demo_users: number }>("select cleanup_demo_users()")).rows[0]
        ?.cleanup_demo_users,
    ).toBe(1);
    expect((await db.query("select id from auth.users order by id")).rows).toHaveLength(2);
    expect((await db.query("select title from recipes")).rows).toEqual([{ title: "a" }]);
  });
});
