// @vitest-environment node
// Runs setup.sql and every migration up to 0023 in an in-memory Postgres (PGlite), then checks the food log: it runs
// twice, each person sees only their own entries (also inside a shared kitchen), the limits hold, a deleted recipe or
// planned meal leaves the entry in place, and targets on the profile accept sensible numbers only.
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
    .filter((f) => f.endsWith(".sql") && f <= "0023")
    .sort();
  for (const f of files) await db.exec(read(f));
  // twice: safe to run again
  await db.exec(read("0023_food_log.sql"));
  await db.exec(`
    insert into auth.users (id) values ('${ALICE}'), ('${BOB}');
    insert into profiles (id) values ('${ALICE}'), ('${BOB}') on conflict do nothing;
  `);
  await as(ALICE);
  await db.query("select my_household()");
  await db.exec(`insert into recipes (id, title) values ('${RECIPE}', 'Overnight oats');`);
}, 120_000);
afterAll(() => db.close());

describe("0023 food log", () => {
  it("keeps entries private to their owner", async () => {
    await as(ALICE);
    await db.query(
      "insert into food_log (slot, source, title, kcal, protein_g) values ('lunch', 'restaurant', 'Döner box', 850, 48)",
    );
    await as(BOB);
    await db.query(
      "insert into food_log (slot, source, title, kcal) values ('snack', 'barcode', 'Skyr', 150)",
    );
    expect(await rows<{ title: string }>("select title from food_log")).toEqual([
      { title: "Skyr" },
    ]);
    await as(ALICE);
    expect(await rows<{ title: string }>("select title from food_log")).toEqual([
      { title: "Döner box" },
    ]);
  });

  it("stays private when Bob joins Alice's kitchen", async () => {
    await as(ALICE);
    const code = (
      await rows<{ invite_code: string }>(
        "select invite_code from households h join household_members m on m.household_id = h.id where m.user_id = $1",
        [ALICE],
      )
    )[0]!.invite_code;
    await as(BOB);
    await db.query("select join_household($1)", [code]);
    // the kitchen is shared now: Bob sees Alice's recipe, but not her food log
    expect((await rows("select id from recipes where id = $1", [RECIPE])).length).toBe(1);
    expect(
      (await rows<{ title: string }>("select title from food_log")).map((r) => r.title),
    ).not.toContain("Döner box");
  });

  it("cannot write an entry for someone else", async () => {
    await as(BOB);
    await expect(
      db.query(
        "insert into food_log (user_id, slot, source, title, kcal) values ($1, 'lunch', 'restaurant', 'x', 1)",
        [ALICE],
      ),
    ).rejects.toThrow();
  });

  it("rejects bad values", async () => {
    await as(ALICE);
    const bad = [
      "insert into food_log (slot, source, title, kcal) values ('brunch', 'restaurant', 'x', 100)",
      "insert into food_log (slot, source, title, kcal) values ('lunch', 'magic', 'x', 100)",
      "insert into food_log (slot, source, title, kcal) values ('lunch', 'restaurant', '  ', 100)",
      "insert into food_log (slot, source, title, kcal) values ('lunch', 'restaurant', 'x', -1)",
      "insert into food_log (slot, source, title, kcal) values ('lunch', 'restaurant', 'x', 20000)",
      "insert into food_log (slot, source, title, kcal, barcode) values ('lunch', 'barcode', 'x', 1, 'abc')",
      "insert into food_log (slot, source, title, kcal, grams) values ('lunch', 'barcode', 'x', 1, 0)",
    ];
    for (const q of bad) await expect(db.query(q)).rejects.toThrow();
  });

  it("keeps the entry when its recipe is deleted", async () => {
    await as(ALICE);
    await db.query(
      "insert into food_log (slot, source, title, kcal, recipe_id, portions) values ('breakfast', 'recipe', 'Overnight oats', 420, $1, 1)",
      [RECIPE],
    );
    await db.query("delete from recipes where id = $1", [RECIPE]);
    const left = await rows<{ recipe_id: string | null }>(
      "select recipe_id from food_log where title = 'Overnight oats'",
    );
    expect(left).toEqual([{ recipe_id: null }]);
  });

  it("stores daily targets on the profile, within limits", async () => {
    await as(ALICE);
    await db.query(
      "update profiles set kcal_target = 2300, protein_target_g = 150, carbs_target_g = 260, fat_target_g = 75 where id = $1",
      [ALICE],
    );
    const p = await rows<{ kcal_target: number }>(
      "select kcal_target from profiles where id = $1",
      [ALICE],
    );
    expect(p[0]?.kcal_target).toBe(2300);
    await expect(
      db.query("update profiles set kcal_target = 100 where id = $1", [ALICE]),
    ).rejects.toThrow();
    await expect(
      db.query("update profiles set protein_target_g = 900 where id = $1", [ALICE]),
    ).rejects.toThrow();
  });
});
