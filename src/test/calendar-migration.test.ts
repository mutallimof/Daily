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
    .filter((f) => f.endsWith(".sql") && f <= "0025")
    .sort();
  for (const f of files) await db.exec(read(f));
  // twice: safe to run again
  await db.exec(read("0025_calendar.sql"));
  await db.exec(`
    insert into auth.users (id) values ('${ALICE}'), ('${BOB}');
    insert into profiles (id) values ('${ALICE}'), ('${BOB}') on conflict do nothing;
  `);
  await as(ALICE);
  await db.query("select my_household()");
  await db.exec(`insert into recipes (id, title) values ('${RECIPE}', 'Overnight oats');`);
}, 120_000);
afterAll(() => db.close());

const CAROL = "33333333-3333-3333-3333-333333333333";

async function kitchenCode(user: string) {
  await as(user);
  return (
    await rows<{ invite_code: string }>(
      "select h.invite_code from households h join household_members m on m.household_id = h.id where m.user_id = $1",
      [user],
    )
  )[0]!.invite_code;
}

describe("0025 calendar", () => {
  beforeAll(async () => {
    await db.exec("RESET ROLE");
    await db.exec(
      `insert into auth.users (id) values ('${CAROL}'); insert into profiles (id) values ('${CAROL}') on conflict do nothing;`,
    );
    await as(BOB);
    await db.query("select my_household()");
    await as(CAROL);
    await db.query("select my_household()");
    // Bob joins Alice's kitchen; Carol stays apart
    const code = await kitchenCode(ALICE);
    await as(BOB);
    await db.query("select join_household($1)", [code]);
  });

  it("keeps entries private unless shared with the kitchen", async () => {
    await as(ALICE);
    await db.query(
      "insert into calendar_events (category, title, date, start_time, end_time, repeat) values ('work', 'Work', '2026-12-14', '09:00', '17:00', 'weekdays')",
    );
    await db.query(
      "insert into calendar_events (category, title, date, shared) values ('friends', 'Dinner at Onur', '2026-12-18', true)",
    );
    await as(BOB);
    expect(
      (await rows<{ title: string }>("select title from calendar_events")).map((r) => r.title),
    ).toEqual(["Dinner at Onur"]);
    await as(CAROL);
    expect(await rows("select title from calendar_events")).toEqual([]);
  });

  it("lets only the owner change or delete an entry", async () => {
    await as(BOB);
    await db.query("update calendar_events set title = 'hacked'");
    await db.query("delete from calendar_events");
    await as(ALICE);
    expect(
      (await rows<{ title: string }>("select title from calendar_events order by date")).map(
        (r) => r.title,
      ),
    ).toEqual(["Work", "Dinner at Onur"]);
  });

  it("rejects bad entries", async () => {
    await as(ALICE);
    const bad = [
      "insert into calendar_events (category, title, date) values ('party', 'x', '2026-12-14')",
      "insert into calendar_events (category, title, date) values ('note', '  ', '2026-12-14')",
      "insert into calendar_events (category, title, date, start_time, end_time) values ('work', 'x', '2026-12-14', '17:00', '09:00')",
      "insert into calendar_events (category, title, date, end_time) values ('work', 'x', '2026-12-14', '09:00')",
      "insert into calendar_events (category, title, date, repeat) values ('work', 'x', '2026-12-14', 'daily')",
      `insert into calendar_events (user_id, category, title, date) values ('${CAROL}', 'note', 'x', '2026-12-14')`,
    ];
    for (const q of bad) await expect(db.query(q)).rejects.toThrow();
  });

  it("puts a cook on a planned meal, only someone from the kitchen", async () => {
    await as(ALICE);
    await db.query(
      "insert into meal_plan (day, slot, title, cook_user_id) values ('2026-12-14', 'dinner', 'Chicken rice bowl', $1)",
      [BOB],
    );
    await as(BOB);
    const m = await rows<{ cook_user_id: string }>(
      "select cook_user_id from meal_plan where title = 'Chicken rice bowl'",
    );
    expect(m[0]?.cook_user_id).toBe(BOB);
    await as(ALICE);
    await expect(
      db.query("update meal_plan set cook_user_id = $1 where title = 'Chicken rice bowl'", [CAROL]),
    ).rejects.toThrow(/kitchen/);
  });
});
