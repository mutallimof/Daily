// @vitest-environment node
// Runs setup.sql and every migration in an in-memory Postgres (PGlite), with kitchen data made BEFORE 0022, then
// checks 0022: existing data moves into a household of its own, a partner joins with the invite code and brings
// their kitchen (places merged), both then see and edit the same kitchen while training stays private, leaving
// starts an empty kitchen, cooking works on the shared pantry, friends see only nickname/avatar/progress, and XP,
// level and streak add up.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const ALICE = "11111111-1111-1111-1111-111111111111";
const BOB = "22222222-2222-2222-2222-222222222222";
const CARA = "33333333-3333-3333-3333-333333333333";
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
const one = async <T>(q: string, p: unknown[] = []) => (await rows<T>(q, p))[0] as T;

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
    .filter((f) => f.endsWith(".sql"))
    .sort();
  for (const f of files.filter((f) => f < "0022")) await db.exec(read(f));
  await db.exec(`
    insert into auth.users (id) values ('${ALICE}'), ('${BOB}'), ('${CARA}');
    insert into profiles (id) values ('${ALICE}'), ('${BOB}'), ('${CARA}') on conflict do nothing;
  `);
  // Alice and Bob already use the app before 0022
  await as(ALICE);
  await db.exec(`
    insert into pantry_locations (id, name, kind) values ('a0000000-0000-0000-0000-000000000001', 'Fridge', 'fridge');
    insert into pantry_items (id, name, quantity, unit, location_id) values ('a1000000-0000-0000-0000-000000000001', 'Milk', 1, 'l', 'a0000000-0000-0000-0000-000000000001');
    insert into recipes (id, title) values ('a2000000-0000-0000-0000-000000000001', 'Alice soup');
    insert into meal_plan (day, slot, title) values ('2026-12-20', 'dinner', 'Alice soup');
    insert into workout_logs (session_name, started_at, finished_at) values ('Upper A', now() - interval '1 hour', now());
  `);
  await as(BOB);
  await db.exec(`
    insert into pantry_locations (id, name, kind) values ('b0000000-0000-0000-0000-000000000001', 'fridge', 'fridge');
    insert into pantry_items (id, name, quantity, unit, location_id) values ('b1000000-0000-0000-0000-000000000001', 'Eggs', 6, 'pieces', 'b0000000-0000-0000-0000-000000000001');
    insert into meal_plan (day, slot, title) values ('2026-12-20', 'dinner', 'Bob pasta'), ('2026-12-21', 'dinner', 'Bob curry');
  `);
  await as(null);
  await db.exec(read("0022_households_friends_progress.sql"));
  await db.exec(read("0022_households_friends_progress.sql"));
}, 120_000);
afterAll(() => db.close());

describe("migration 0022: households", () => {
  it("gives everyone a kitchen of their own first, private as before", async () => {
    await as(ALICE);
    expect(await rows("select name from pantry_items")).toEqual([{ name: "Milk" }]);
    await as(BOB);
    expect(await rows("select name from pantry_items")).toEqual([{ name: "Eggs" }]);
    await as(CARA);
    expect(await rows("select name from pantry_items")).toEqual([]);
  });

  it("lets a partner join with the code and brings their kitchen along", async () => {
    await as(ALICE);
    const info = await one<{ household_info: { invite_code: string; members: unknown[] } }>(
      "select household_info()",
    );
    expect(info.household_info.members).toHaveLength(1);
    await as(BOB);
    await db.query("select join_household($1)", [info.household_info.invite_code.toLowerCase()]);
    // one fridge (merged by name), both items in it
    expect(await rows("select name from pantry_locations")).toEqual([{ name: "Fridge" }]);
    expect(await rows("select name, location_id from pantry_items order by name")).toEqual([
      { name: "Eggs", location_id: "a0000000-0000-0000-0000-000000000001" },
      { name: "Milk", location_id: "a0000000-0000-0000-0000-000000000001" },
    ]);
    // the shared plan wins where both had a dinner; Bob's other day comes along
    expect(await rows("select day::text, title from meal_plan order by day")).toEqual([
      { day: "2026-12-20", title: "Alice soup" },
      { day: "2026-12-21", title: "Bob curry" },
    ]);
    await as(ALICE);
    expect((await rows("select 1 from pantry_items")).length).toBe(2);
    expect(
      (await one<{ household_info: { members: unknown[] } }>("select household_info()"))
        .household_info.members,
    ).toHaveLength(2);
  });

  it("lets both edit and add, while training stays private", async () => {
    await as(BOB);
    await db.exec("update pantry_items set quantity = 0.5 where name = 'Milk'");
    await db.exec("insert into shopping_list (name, quantity, unit) values ('Bread', 1, 'pieces')");
    await as(ALICE);
    expect(await one("select quantity::float from pantry_items where name = 'Milk'")).toEqual({
      quantity: 0.5,
    });
    expect(await rows("select name from shopping_list")).toEqual([{ name: "Bread" }]);
    await as(BOB);
    expect(await rows("select 1 from workout_logs")).toEqual([]);
    await as(CARA);
    expect(await rows("select 1 from pantry_items")).toEqual([]);
    await expect(db.exec("update pantry_items set quantity = 9")).resolves.toBeDefined();
    await as(ALICE);
    expect(await one("select quantity::float from pantry_items where name = 'Milk'")).toEqual({
      quantity: 0.5,
    });
  });

  it("cooks from and undoes into the shared pantry", async () => {
    await as(BOB);
    const id = await one<{ cook_recipe: string }>(
      "select cook_recipe(null, 'Omelette', 1, 300, 20, 0, $1::jsonb)",
      [JSON.stringify([{ id: "b1000000-0000-0000-0000-000000000001", after: 3 }])],
    );
    await as(ALICE);
    expect(await one("select quantity::float from pantry_items where name = 'Eggs'")).toEqual({
      quantity: 3,
    });
    await db.query("select undo_cook($1)", [id.cook_recipe]);
    expect(await one("select quantity::float from pantry_items where name = 'Eggs'")).toEqual({
      quantity: 6,
    });
  });

  it("does not let a stranger write into the kitchen", async () => {
    await as(ALICE);
    const h = (await one<{ household_id: string }>("select household_id from pantry_items limit 1"))
      .household_id;
    await as(CARA);
    await expect(
      db.query(
        "insert into pantry_items (name, quantity, unit, household_id) values ('Sneaky', 1, 'g', $1)",
        [h],
      ),
    ).rejects.toThrow();
  });

  it("leaving starts an empty kitchen and leaves the shared one intact", async () => {
    await as(BOB);
    await db.query("select leave_household()");
    expect(await rows("select 1 from pantry_items")).toEqual([]);
    await as(ALICE);
    expect((await rows("select 1 from pantry_items")).length).toBe(2);
    await expect(db.query("select leave_household()")).rejects.toThrow(/only yours/);
  });
});

describe("migration 0022: nicknames and friends", () => {
  it("keeps nicknames unique and well-formed", async () => {
    await as(ALICE);
    await db.exec("update profiles set nickname = 'alice_k' where id = auth.uid()");
    await as(BOB);
    await expect(
      db.exec("update profiles set nickname = 'ALICE_K' where id = auth.uid()"),
    ).rejects.toThrow();
    await expect(
      db.exec("update profiles set nickname = 'no spaces' where id = auth.uid()"),
    ).rejects.toThrow();
    await db.exec("update profiles set nickname = 'bobby' where id = auth.uid()");
  });

  it("turns a request into a friendship and shows only nickname and progress", async () => {
    await as(ALICE);
    expect(await one("select request_friend('@Bobby') as r")).toEqual({ r: "pending" });
    await expect(db.query("select request_friend('nobody_here')")).rejects.toThrow(/nickname/);
    await as(BOB);
    const cards = (
      await one<{ friend_cards: { id: string; incoming: boolean; status: string }[] }>(
        "select friend_cards()",
      )
    ).friend_cards;
    expect(cards).toHaveLength(1);
    expect(cards[0]).toMatchObject({ incoming: true, status: "pending" });
    await db.query("select accept_friend($1)", [cards[0]!.id]);
    const after = (
      await one<{ friend_cards: { nickname: string; progress: { workouts: number } }[] }>(
        "select friend_cards()",
      )
    ).friend_cards;
    expect(after[0]).toMatchObject({ nickname: "alice_k", progress: { workouts: 1 } });
    expect(Object.keys(after[0]!)).not.toContain("weight_kg");
    // friends still cannot read each other's tables
    expect(await rows("select 1 from workout_logs")).toEqual([]);
  });
});

describe("migration 0022: progress", () => {
  it("adds XP, works out the level and counts the streak", async () => {
    await as(ALICE);
    await db.exec(
      `insert into body_weight_logs (date, weight_kg) values (current_date - 1, 70), (current_date - 2, 70.2)`,
    );
    const p = (await one<{ my_progress: Record<string, number> }>("select my_progress()"))
      .my_progress;
    // 1 workout today (50) + 2 weigh-ins (20) = 70 XP: level 1, next level at 100; streak today + 2 days back = 3
    expect(p).toMatchObject({
      xp: 70,
      level: 1,
      level_start: 0,
      next_level: 100,
      streak: 3,
      workouts: 1,
      weigh_ins: 2,
    });
  });
});
