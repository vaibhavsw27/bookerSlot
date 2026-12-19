import { spawn } from "node:child_process";
import { once } from "node:events";
import { request } from "node:http";
import assert from "node:assert/strict";
let cookie = "bookerslot_students_v2=untrusted";
const port = 3198;
const domain = process.argv.includes("--production")
  ? "bookerslot-test.vercel.app"
  : "";
const origin = domain ? "https://" + domain : "http://localhost:3000";
const server = spawn(
  process.execPath,
  [
    "--import",
    "./tests/mock-auth.mjs",
    "node_modules/next/dist/bin/next",
    "start",
    "-H",
    "127.0.0.1",
    "-p",
    String(port),
  ],
  {
    env: {
      ...process.env,
      BOOKERSLOT_LOCAL: "0",
      VERCEL_PROJECT_PRODUCTION_URL: domain,
    },
    stdio: ["ignore", "pipe", "inherit"],
  },
);

function call(path, payload, form = false, source = origin) {
  return new Promise((resolve, reject) => {
    const req = request(
      {
        host: "127.0.0.1",
        port,
        path,
        method: payload ? "POST" : "GET",
        headers: {
          Host: new URL(origin).host,
          Origin: source,
          "Content-Type": form
            ? "application/x-www-form-urlencoded"
            : "application/json",
          Cookie: cookie,
        },
      },
      (res) => {
        let data = "";
        res.on("data", (chunk) => (data += chunk));
        res.on("end", () =>
          resolve({ status: res.statusCode, headers: res.headers, data }),
        );
      },
    );
    req.on("error", reject);
    req.end(payload);
  });
}
try {
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error("Startup timeout")), 30000);
    timer.unref();
    server.stdout.on("data", (d) => {
      if (/ready/i.test(String(d))) resolve();
    });
    server.on("exit", () => reject(Error("Server stopped")));
  });
  assert.equal(
    (await call("/api", "{}", false, "https://other.example")).status,
    403,
  );
  assert.equal(
    (await call("/auth/google", "meeting=new", true, "https://other.example"))
      .status,
    403,
  );
  const guest = await call(
    "/api",
    JSON.stringify({ action: "state", email: "fake@example.org" }),
  );
  assert.equal(guest.status, 200);
  assert.equal(JSON.parse(guest.data).user, "");
  assert.equal(JSON.parse(guest.data).local, false);
  assert.equal(
    (
      await call(
        "/api",
        JSON.stringify({ action: "login", user: "student1", password: "1001" }),
      )
    ).status,
    403,
  );
  const result = await call("/auth/google", "meeting=new", true);
  assert.equal(result.status, 303);
  const url = new URL(result.headers.location);
  assert.equal(url.pathname, "/auth/v1/authorize");
  assert.equal(url.searchParams.get("provider"), "google");
  assert.equal(url.searchParams.get("redirect_to"), origin + "/auth/callback");
  assert.ok(url.searchParams.has("code_challenge"));
  const cookies = result.headers["set-cookie"] || [];
  assert.ok(
    cookies.some(
      (c) => c.startsWith("bs-google-code-verifier=") && c.includes("HttpOnly"),
    ),
  );
  assert.ok(cookies.some((c) => c.startsWith("bs-return=new")));
  if (domain) assert.ok(cookies.every((c) => c.includes("Secure")));
  const denied = await call("/auth/callback?error=access_denied");
  assert.equal(denied.headers.location, origin + "/?auth=failed");
  console.log(
    "Anonymous access, password rejection, PKCE, return destination and cancellation passed.",
  );
  cookie = cookies.map((v) => v.split(";")[0]).join("; ");
  const success = await call("/auth/callback?code=test-code");
  assert.equal(success.headers.location, origin + "/#new");
  cookie = success.headers["set-cookie"].map((v) => v.split(";")[0]).join("; ");
  const hostCookie = cookie;
  cookie = cookies.map((v) => v.split(";")[0]).join("; ");
  const second = await call("/auth/callback?code=student-code");
  const studentCookie = second.headers["set-cookie"]
    .map((v) => v.split(";")[0])
    .join("; ");
  cookie = hostCookie;
  const session = JSON.parse(
    (
      await call(
        "/api",
        JSON.stringify({ action: "state", email: "other@example.org" }),
      )
    ).data,
  );
  assert.equal(session.user, "user@example.org");
  assert.equal(session.identity.name, "Fixture");
  const create = async (roster, options = {}) =>
    JSON.parse(
      (
        await call(
          "/api",
          JSON.stringify({
            action: "create",
            confirmed: true,
            title: "Test",
            venue: "Room",
            course: "",
            minutes: 10,
            count: 3,
            breaks: [],
            start: "2027-02-01T10:00Z",
            roster,
            ...options,
          }),
        )
      ).data,
    );
  assert.ok((await create("student1")).error);
  const published = await create("invitee@example.edu");
  let id = published.created;
  assert.ok(id, published.error);
  const perform = async (action, fields = {}) => {
    const result = JSON.parse(
      (await call("/api", JSON.stringify({ action, id, ...fields }))).data,
    );
    assert.equal(result.error, undefined);
    return result.meetings.find((m) => m.id === id);
  };
  await assert.rejects(perform("book", { index: 0 }), /Hosts cannot/);
  cookie = studentCookie;
  assert.equal((await perform("book", { index: 0 })).slots[0].owner, "You");
  assert.equal(
    (await perform("book", { index: 1, currentIndex: 0 })).slots[1].owner,
    "You",
  );
  assert.ok(!(await perform("cancel", { currentIndex: 1 })).slots[1].owner);
  cookie = hostCookie;
  assert.equal(
    (await perform("announce", { notice: "Ready" })).notice,
    "Ready",
  );
  cookie = studentCookie;
  await assert.rejects(perform("end"), /host access/);
  await perform("book", { index: 0 });
  cookie = hostCookie;
  assert.equal(
    (await perform("queue", { index: 0, status: "Live" })).closed,
    true,
  );
  assert.equal((await perform("pause", { paused: false })).paused, true);
  await perform("pause", { paused: true });
  await assert.rejects(perform("end"), /current slot/);
  await perform("queue", { index: 0, status: "Done" });
  const past = await perform("end");
  assert.equal(past.ended, true);
  assert.equal(past.slots[0].owner, "invitee@example.edu");
  await assert.rejects(perform("announce", { notice: "closed" }));
  cookie = studentCookie;
  const record = await perform("state");
  assert.equal(record.ended, true);
  assert.equal(record.slots[0].owner, "You");
  assert.equal(record.slots[0].status, "Done");
  await assert.rejects(perform("book", { index: 2, currentIndex: 0 }));
  cookie = hostCookie;
  assert.equal(await perform("delete"), undefined);
  console.log(
    "PostgreSQL publishing, bookings, announcements, queue and deletion passed.",
  );
  const ranked = await create("", {
    group: true,
    rank: true,
    breaks: [{ after: 1, length: 15 }],
    meet: "https://meet.google.com/abc-defg-hij",
  });
  id = ranked.created;
  assert.ok(id, ranked.error);
  await assert.rejects(
    perform("rank", { choices: [2, 0], number: "8" }),
    /Hosts cannot/,
  );
  cookie = studentCookie;
  const sheet = await perform("rank", { choices: [2, 0], number: "8" });
  assert.deepEqual(sheet.choices, [2, 0]);
  assert.equal(sheet.number, "8");
  assert.equal(sheet.slots[0].gap, 15);
  assert.equal(sheet.meet, "https://meet.google.com/abc-defg-hij");
  cookie = hostCookie;
  assert.equal((await perform("end")).ended, true);
  cookie = studentCookie;
  assert.deepEqual((await perform("state")).choices, [2, 0]);
  cookie = hostCookie;
  await perform("delete");
  const logout = await call("/api", JSON.stringify({ action: "logout" }));
  assert.ok(
    logout.headers["set-cookie"].some((v) => v.startsWith("bs-google=;")),
  );
  console.log(
    "Simulated OAuth callback, session identity, email invitation validation and logout passed.",
  );
  if (process.argv.includes("--live")) {
    const r = await fetch(url, { redirect: "manual" });
    assert.ok(r.status >= 300 && r.status < 400);
    const google = new URL(r.headers.get("location"));
    assert.equal(google.hostname, "accounts.google.com");
    console.log("Supabase redirected to Google's account selection endpoint.");
  }
} finally {
  if (server.exitCode === null) {
    const done = once(server, "exit");
    server.kill();
    await done;
  }
}
