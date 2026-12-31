import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

/** Runs the real migration on in-process Postgres with minimal stand-ins for Supabase's roles. */
const db = new PGlite();
const A = "00000000-0000-0000-0000-00000000000a", B = "00000000-0000-0000-0000-00000000000b";
const values = JSON.stringify({ general: 175, redDot: 168, scope2x: 156, scope4x: 140, sniper: 90, freeLook: 100 });
async function as<T = Record<string, unknown>>(role: string, uid: string, sql: string): Promise<T[]> {
  await db.exec(`set test.uid = '${uid}'; set role ${role};`);
  try { return (await db.query<T>(sql)).rows; } finally { await db.exec("reset role;"); }
}
const publish = (title: string, v = values) => `insert into public_configs (title, weapons, drag, fingers, mode, tier, "values") values ('${title}', '{ump}', 'short', 2, 'cs', 'high', '${v}') returning id`;

beforeAll(async () => {
  await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; create table auth.users (id uuid primary key, email text, created_at timestamptz default now(), last_sign_in_at timestamptz);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated, service_role;
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;`);
  for (const f of ["0001_init", "0002_moderation", "0003_dashboard", "0004_returning"]) await db.exec(readFileSync(`supabase/migrations/${f}.sql`, "utf8"));
  await db.exec(`insert into auth.users values ('${A}'), ('${B}');`);
  await as("authenticated", A, `insert into profiles (id, nickname) values ('${A}', 'Ana')`);
  await as("authenticated", B, `insert into profiles (id, nickname) values ('${B}', 'Bia')`);
});

describe("row level security", () => {
  it("owners publish; others cannot delete, edit or impersonate", async () => {
    const [row] = await as<{ id: string }>("authenticated", A, publish("Sensi da Ana"));
    expect(await as("authenticated", B, `delete from public_configs where id = '${row!.id}' returning id`)).toEqual([]);
    expect(await as("authenticated", B, `update public_configs set title = 'hacked' where id = '${row!.id}' returning id`)).toEqual([]);
    await expect(as("authenticated", B, publish("x").replace("(title,", "(owner, title,").replace("('x'", `('${A}', 'xxx'`))).rejects.toThrow(/row-level security/);
    await expect(as("anon", "", publish("anonimo"))).rejects.toThrow();
    await expect(as("authenticated", A, `insert into ratings (config, stars) values ('${row!.id}', 5)`)).rejects.toThrow(/row-level security/);
    await as("authenticated", B, `insert into ratings (config, stars) values ('${row!.id}', 5)`);
    const [r] = await as<{ rating_count: number; score: number; mine: boolean }>("anon", "", "select * from config_ranking");
    expect(r!.rating_count).toBe(1);
    expect(r!.score).toBeCloseTo(35 / 11);
    expect(r).not.toHaveProperty("owner");
  });
  it("rejects malformed values", async () => {
    for (const bad of ['{"general":500}', values.replace("175", "201"), values.replace("175", '"x"')]) await expect(as("authenticated", A, publish("Valor ruim", bad))).rejects.toThrow();
  });
  it("share links open by slug, cannot be listed, and can be revoked", async () => {
    const [l] = await as<{ slug: string }>("authenticated", A, `insert into share_links (payload) values ('{"values":${values}}') returning slug`);
    expect(await as("anon", "", "select * from share_links")).toEqual([]);
    const get = `select get_shared('${l!.slug}') p`;
    expect((await as<{ p: unknown }>("anon", "", get))[0]!.p).toBeTruthy();
    await as("authenticated", A, `delete from share_links where slug = '${l!.slug}'`);
    expect((await as<{ p: unknown }>("anon", "", get))[0]!.p).toBeNull();
  });
  it("limits publications per day", async () => {
    for (let i = 0; i < 4; i++) await as("authenticated", A, publish(`Outra ${i}`));
    await expect(as("authenticated", A, publish("Demais"))).rejects.toThrow(/rate_limit/);
  });
  it("only moderators review; an approved post survives new reports", async () => {
    const { rows: [post] } = await db.query<{ id: string }>("select id from public_configs limit 1");
    const users = Array.from({ length: 6 }, (_, i) => `00000000-0000-0000-0000-0000000001${i}0`);
    await db.exec(`insert into auth.users values ${users.map((u) => `('${u}')`).join(",")};`);
    const report = (u: string) => as("authenticated", u, `insert into reports (config, reason) values ('${post!.id}', 'spam')`);
    const hidden = async () => (await db.query<{ hidden: boolean }>(`select hidden from public_configs where id = '${post!.id}'`)).rows[0]!.hidden;
    for (const u of users.slice(0, 5)) await report(u);
    expect(await hidden()).toBe(true);
    for (const sql of ["select * from moderation_queue()", `select moderate('${post!.id}', 'approve')`]) { await expect(as("authenticated", B, sql)).rejects.toThrow(/forbidden/); await expect(as("anon", "", sql)).rejects.toThrow(/permission denied/); }
    await expect(as("authenticated", B, `insert into moderators values ('${B}')`)).rejects.toThrow(/permission denied/);
    await expect(as("authenticated", B, `insert into public_configs (title, weapons, drag, fingers, mode, tier, "values", reviewed) values ('Truque', '{ump}', 'short', 2, 'cs', 'high', '${values}', true)`)).rejects.toThrow(/row-level security/);
    await db.exec(`insert into moderators values ('${B}')`);
    const [q] = await as<{ total: number; reports: object }>("authenticated", B, "select * from moderation_queue()");
    expect(q).toMatchObject({ total: 5, reports: { spam: 5 } });
    await as("authenticated", B, `select moderate('${post!.id}', 'approve')`);
    await report(users[5]!);
    expect(await hidden()).toBe(false);
  });
  it("the dashboard answers moderators only, with masked e-mails", async () => {
    const sql = "select admin_overview() o";
    await expect(as("authenticated", A, sql)).rejects.toThrow(/forbidden/);
    await expect(as("anon", "", sql)).rejects.toThrow(/permission denied/);
    await db.exec(`update auth.users set email = 'ana.silva@example.com', last_sign_in_at = now() where id = '${A}'; insert into moderators values ('${B}') on conflict do nothing;`);
    const day = "((now() at time zone 'utc') - interval '3 hours')::date";
    for (const s of ["g:1", "g:1", "g:2", `u:${A}`]) await as("service_role", "", `select take_quota(${day}, 'visit', '${s}', 1)`);
    for (const s of ["g:2", `u:${A}`]) await as("service_role", "", `select take_quota(${day} - 1, 'visit', '${s}', 1)`);
    const [r] = await as<{ o: { accounts: number; days: object[]; people: object[] } }>("authenticated", B, sql);
    expect(r!.o.days).toHaveLength(7);
    expect(r!.o.days[0]).toMatchObject({ guests: 2, members: 1, returning: 2, generations: 0 });
    expect(r!.o.days[1]).toMatchObject({ guests: 1, members: 1, returning: 0 });
    expect(r!.o.people[0]).toMatchObject({ nickname: "Ana", email: "an***@example.com", posts: 5, visit_days: 2 });
    expect(JSON.stringify(r!.o)).not.toContain("ana.silva");
  });
  it("counts quotas and spend, for the service role only", async () => {
    const take = "select take_quota('2026-01-01', 'ai', 'g:1', 2) n";
    expect([await as("service_role", "", take), await as("service_role", "", take), await as("service_role", "", take)].map((r) => r[0]!.n)).toEqual([1, 2, null]);
    const spend = "select reserve_ai_spend('2026-01', 3, 5) ok";
    expect([await as("service_role", "", spend), await as("service_role", "", spend)].map((r) => r[0]!.ok)).toEqual([true, false]);
    await expect(as("authenticated", A, take)).rejects.toThrow(/permission denied/);
    await expect(as("anon", "", "select * from daily_usage")).rejects.toThrow(/permission denied/);
  });
  it("deleting the account removes everything it owned", async () => {
    await db.exec(`delete from auth.users where id = '${A}'`);
    expect(await as("anon", "", "select * from config_ranking")).toEqual([]);
  });
});
