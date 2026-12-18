// Isolated fixture, loaded only by the Google session integration test process.
const user = {
  id: "00000000-0000-4000-8000-000000000001",
  email: "user@example.org",
  email_confirmed_at: new Date().toISOString(),
  app_metadata: { provider: "google" },
  identities: [
    {
      provider: "google",
      identity_data: {
        email: "user@example.org",
        email_verified: true,
        name: "Fixture",
      },
    },
  ],
};
import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs";
const db = new PGlite();
await db.exec(`create role anon;create role authenticated;create schema auth;grant usage on schema auth to authenticated;
create function auth.uid() returns uuid language sql stable as $$select current_setting('test.uid')::uuid$$;
create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb)`);
const dir = "supabase/migrations/";
for (const name of fs
  .readdirSync(dir)
  .filter((f) => f.endsWith(".sql"))
  .sort())
  await db.exec(fs.readFileSync(dir + name, "utf8"));
await db.exec(`insert into auth.users values('${user.id}','${user.email}',now(),'{}');
set role authenticated;set test.uid='${user.id}'`);
globalThis.fetch = async function (input, init) {
  const { pathname } = new URL(input.url || input);
  if (
    pathname.startsWith("/rest/v1/rpc/") &&
    new Headers(init.headers).get("authorization") === "Bearer test-access"
  ) {
    const name = pathname.split("/").at(-1);
    const args = JSON.parse(init.body);
    const keys = Object.keys(args);
    if (![name, ...keys].every((k) => /^[a-z_]+$/.test(k)))
      throw Error("Bad identifier");
    const params = keys.map((k, i) => k + "=>$" + (i + 1)).join(",");
    try {
      const result = await db.query(
        `select public.${name}(${params}) as value`,
        keys.map((k) => (k === "sheet" ? JSON.stringify(args[k]) : args[k])),
      );
      return Response.json(result.rows[0].value ?? null);
    } catch ({ code, message }) {
      return Response.json({ code, message }, { status: 400 });
    }
  }
  if (pathname === "/auth/v1/token") {
    const data = JSON.parse(init.body);
    if (!data.code_verifier || data.auth_code !== "test-code")
      return Response.json({ error: "invalid code" }, { status: 400 });
    return Response.json({
      user,
      access_token: "test-access",
      refresh_token: "test-refresh",
      token_type: "bearer",
      expires_in: 3600,
    });
  }
  if (
    pathname === "/auth/v1/user" &&
    new Headers(init.headers).get("authorization") === "Bearer test-access"
  )
    return Response.json(user);
  if (pathname === "/auth/v1/logout")
    return new Response(null, { status: 204 });
  throw Error("Unexpected request in simulated OAuth flow");
};
