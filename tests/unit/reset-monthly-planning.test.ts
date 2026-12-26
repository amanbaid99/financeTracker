import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
const sql = readFileSync(
  new URL(
    "../../supabase/migrations/20261124162721_reset_monthly_planning.sql",
    import.meta.url,
  ),
  "utf8",
);
const a = "00000000-0000-4000-8000-000000000001",
  b = "00000000-0000-4000-8000-000000000002";
async function setup() {
  const db = new PGlite();
  await db.exec(
    `create role authenticated;create role anon;create schema auth;create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('test.uid',true),'')::uuid$$;grant usage on schema auth to authenticated;create table profiles(user_id uuid primary key,plan_monthly bigint,plan_sip_minimums jsonb);create table budget_ratio_plans(user_id uuid primary key,plan jsonb);create table allocation_plans(id uuid default gen_random_uuid(),user_id uuid,engine_version text,input_revision text,inputs jsonb,result jsonb);create function public.hybrid_source_revision() returns text language sql as $$select 'revision'::text$$;`,
  );
  for (const t of ["profiles", "budget_ratio_plans", "allocation_plans"]) {
    await db.exec(
      `alter table ${t} enable row level security;create policy owner on ${t} to authenticated using(user_id=(select auth.uid())) with check(user_id=(select auth.uid()));grant select,insert,update,delete on ${t} to authenticated;`,
    );
  }
  await db.exec(
    `insert into profiles values('${a}',71000,'{"old":1000}'),('${b}',99000,'{}');insert into budget_ratio_plans values('${a}','{}'),('${b}','{}');insert into allocation_plans(user_id,inputs,result) values('${a}','{}','{"totalMonthlyAllocated":71000}'),('${b}','{}','{"totalMonthlyAllocated":99000}');`,
  );
  await db.exec(sql);
  await db.exec(`set role authenticated;set test.uid='${a}';`);
  return db;
}
it("budget reset clears monthly planning atomically, retains history and cannot touch another owner", async () => {
  const db = await setup();
  try {
    await db.exec("select reset_monthly_planning(true)");
    expect((await db.query("select plan_monthly from profiles")).rows).toEqual([
      { plan_monthly: null },
    ]);
    expect(
      (await db.query("select * from budget_ratio_plans")).rows,
    ).toHaveLength(0);
    const history = await db.query<{ inputs: { sipReset?: boolean } }>(
      "select inputs from allocation_plans",
    );
    expect(history.rows).toHaveLength(2);
    expect(history.rows.some((r) => r.inputs.sipReset)).toBe(true);
    await db.exec(`reset role;set test.uid='${b}';set role authenticated;`);
    expect((await db.query("select plan_monthly from profiles")).rows).toEqual([
      { plan_monthly: 99000 },
    ]);
    expect(
      (await db.query("select * from budget_ratio_plans")).rows,
    ).toHaveLength(1);
    expect(
      (await db.query("select * from allocation_plans")).rows,
    ).toHaveLength(1);
  } finally {
    await db.close();
  }
});
it("SIP-only reset retains Budget and rolls all changes back if writing the reset marker fails", async () => {
  const db = await setup();
  try {
    await db.exec("select reset_monthly_planning(false)");
    expect(
      (await db.query("select * from budget_ratio_plans")).rows,
    ).toHaveLength(1);
    await db.exec(
      `reset role;update profiles set plan_monthly=71000 where user_id='${a}';create function fail_marker() returns trigger language plpgsql as $$begin raise exception 'offline';end;$$;create trigger fail before insert on allocation_plans for each row execute function fail_marker();set role authenticated;`,
    );
    await expect(
      db.exec("select reset_monthly_planning(true)"),
    ).rejects.toThrow("offline");
    expect((await db.query("select plan_monthly from profiles")).rows).toEqual([
      { plan_monthly: 71000 },
    ]);
    expect(
      (await db.query("select * from budget_ratio_plans")).rows,
    ).toHaveLength(1);
    await db.exec("reset role;set role anon");
    await expect(
      db.exec("select reset_monthly_planning(true)"),
    ).rejects.toThrow(/permission denied/);
  } finally {
    await db.close();
  }
});
