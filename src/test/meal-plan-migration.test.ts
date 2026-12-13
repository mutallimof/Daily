// @vitest-environment node
// Runs migration 0016 (the meal calendar) in an in-memory Postgres (PGlite): it runs twice without error, keeps one meal
// per day and slot, keeps people apart, and keeps the meal when its recipe is deleted.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const ALICE = "11111111-1111-1111-1111-111111111111";
const BOB = "22222222-2222-2222-2222-222222222222";
const RECIPE = "33333333-3333-3333-3333-333333333333";
const migration = readFileSync(join(process.cwd(), "migrations", "0016_meal_plan.sql"), "utf8");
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
    create table public.recipes (id uuid primary key, title text);
    grant select, delete on public.recipes to authenticated;
    insert into auth.users values ('${ALICE}'), ('${BOB}');
    insert into public.recipes values ('${RECIPE}', 'Dal');
  `);
  await db.exec(migration);
  await db.exec(migration);
});
afterAll(() => db.close());

describe("migration 0016 meal_plan", () => {
  it("keeps one meal per day and slot, and keeps people apart", async () => {
    await as(ALICE);
    await db.query(
      "insert into meal_plan (user_id, day, slot, title) values ($1, '2026-03-09', 'dinner', 'Dal')",
      [ALICE],
    );
    await expect(
      db.query(
        "insert into meal_plan (user_id, day, slot, title) values ($1, '2026-03-09', 'dinner', 'Soup')",
        [ALICE],
      ),
    ).rejects.toThrow();
    await db.query(
      "insert into meal_plan (user_id, day, slot, title) values ($1, '2026-03-09', 'lunch', 'Soup')",
      [ALICE],
    );
    await as(BOB);
    expect((await db.query("select * from meal_plan")).rows).toEqual([]);
    await expect(
      db.query(
        "insert into meal_plan (user_id, day, slot, title) values ($1, '2026-03-10', 'dinner', 'x')",
        [ALICE],
      ),
    ).rejects.toThrow();
    await db.query("delete from meal_plan");
    await as(ALICE);
    expect((await db.query("select * from meal_plan")).rows).toHaveLength(2);
  });

  it("only accepts breakfast, lunch or dinner, a title and a sensible number of people", async () => {
    await as(ALICE);
    await expect(
      db.query(
        "insert into meal_plan (user_id, day, slot, title) values ($1, '2026-03-11', 'snack', 'x')",
        [ALICE],
      ),
    ).rejects.toThrow();
    await expect(
      db.query(
        "insert into meal_plan (user_id, day, slot, title) values ($1, '2026-03-11', 'dinner', '  ')",
        [ALICE],
      ),
    ).rejects.toThrow();
    await expect(
      db.query(
        "insert into meal_plan (user_id, day, slot, title, people) values ($1, '2026-03-11', 'dinner', 'x', 0)",
        [ALICE],
      ),
    ).rejects.toThrow();
  });

  it("keeps the planned meal when its recipe is deleted", async () => {
    await as(ALICE);
    await db.query(
      "insert into meal_plan (user_id, day, slot, title, recipe_id) values ($1, '2026-03-12', 'dinner', 'Dal', $2)",
      [ALICE, RECIPE],
    );
    await db.query("delete from recipes where id = $1", [RECIPE]);
    expect(
      (await db.query("select title, recipe_id from meal_plan where day = '2026-03-12'")).rows,
    ).toEqual([{ title: "Dal", recipe_id: null }]);
  });
});
