// @vitest-environment node
// Runs migrations 0018 (avatars) and 0019 (birthday, waste log) in an in-memory Postgres (PGlite): they run twice,
// add the profile columns, accept only "used"/"wasted", and keep people apart.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const ALICE = "11111111-1111-1111-1111-111111111111";
const BOB = "22222222-2222-2222-2222-222222222222";
const read = (f: string) => readFileSync(join(process.cwd(), "migrations", f), "utf8");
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
    create table public.profiles (id uuid primary key);
    insert into auth.users values ('${ALICE}'), ('${BOB}');
  `);
  for (const f of ["0018_avatars.sql", "0019_pet_and_waste.sql"]) {
    await db.exec(read(f));
    await db.exec(read(f));
  }
});
afterAll(() => db.close());

describe("migrations 0018 and 0019", () => {
  it("adds the profile columns", async () => {
    await db.exec("RESET ROLE");
    await db.query(
      "insert into profiles (id, avatar_widgets, avatar_voxel, birthday) values ($1, 'w-fox', 'v-mike', '1999-06-10')",
      [ALICE],
    );
    expect((await db.query("select avatar_widgets, avatar_voxel from profiles")).rows).toEqual([
      { avatar_widgets: "w-fox", avatar_voxel: "v-mike" },
    ]);
  });
  it("keeps the waste log private and checked", async () => {
    await as(ALICE);
    await db.query("insert into pantry_log (name, kind) values ('Milk', 'wasted')");
    await expect(
      db.query("insert into pantry_log (name, kind) values ('Milk', 'eaten')"),
    ).rejects.toThrow();
    await as(BOB);
    expect((await db.query("select * from pantry_log")).rows).toEqual([]);
    await as(ALICE);
    expect((await db.query("select name, kind from pantry_log")).rows).toEqual([
      { name: "Milk", kind: "wasted" },
    ]);
  });
});
