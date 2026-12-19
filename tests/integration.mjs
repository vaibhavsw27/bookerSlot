import { spawn } from "node:child_process";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { unlinkSync, existsSync } from "node:fs";
import assert from "node:assert/strict";
const db = join(tmpdir(), randomUUID() + ".db");
const server = spawn(
  process.execPath,
  [
    "node_modules/next/dist/bin/next",
    "dev",
    "--webpack",
    "-H",
    "127.0.0.1",
    "-p",
    "3199",
  ],
  {
    env: {
      ...process.env,
      BOOKERSLOT_DB: db,
      BOOKERSLOT_LOCAL: "1",
      BOOKERSLOT_INTEGRATION: "1",
    },
    stdio: ["ignore", "pipe", "inherit"],
  },
);
const origin = "http://127.0.0.1:3199";
function client() {
  let cookie = "";
  return async (action, fields = {}) => {
    const r = await fetch(origin + "/api", {
      method: "POST",
      headers: { origin, "content-type": "application/json", cookie },
      body: JSON.stringify({ action, ...fields }),
    });
    cookie = r.headers.get("set-cookie")?.split(";")[0] ?? cookie;
    return r.json();
  };
}
try {
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error("Startup timeout")), 45000);
    timer.unref();
    server.stdout.on("data", (d) => {
      if (/ready/i.test(String(d))) resolve();
    });
    server.on("exit", () => reject(Error("Server stopped")));
  });
  const host = client(),
    student = client(),
    other = client();
  assert.ok((await host("login", { user: "vaibhav", password: "1010" })).error);
  assert.deepEqual(
    (await host("login", { user: "student10", password: "1010" })).meetings,
    [],
  );
  await student("login", { user: "student1", password: "1001" });
  await other("login", { user: "student2", password: "1002" });
  for (let n = 1; n <= 10; n++) {
    const user = "student" + n;
    assert.equal(
      (await client()("login", { user, password: String(1000 + n) })).user,
      user,
    );
  }
  assert.ok(
    (await client()("login", { user: "student11", password: "1011" })).error,
  );
  assert.ok(
    (await client()("login", { user: "student1", password: "wrong" })).error,
  );
  const form = {
    confirmed: true,
    meet: "https://meet.google.com/abc-defg-hij",
    title: "Test",
    course: "",
    venue: "Lab",
    minutes: 15,
    count: 12,
    start: "2027-01-01T10:00Z",
    breaks: [{ after: 3, length: 30 }],
    roster: "student1\nstudent3",
  };
  assert.ok((await host("create", { ...form, confirmed: false })).error);
  assert.ok(
    (
      await host("create", {
        ...form,
        meet: "https://meet.google.com.invalid/abc",
      })
    ).error,
  );
  assert.equal((await student("state")).meetings.length, 0);
  const { created: id } = await host("create", form);
  assert.ok(id);
  const shared = (await student("state")).meetings[0];
  assert.equal(shared.meet, form.meet);
  assert.equal(shared.slots[3].time, "2027-01-01T11:15:00.000Z");
  assert.equal((await other("state", { id })).meetings.length, 0);
  assert.ok((await other("book", { id, index: 3 })).error);
  const third = client();
  await third("login", { user: "student3", password: "1003" });
  assert.match((await host("book", { id, index: 10 })).error, /Hosts cannot/);
  assert.equal(
    (await third("book", { id, index: 10 })).meetings[0].slots[10].owner,
    "You",
  );
  assert.ok((await student("book", { id, index: 10 })).error);
  assert.equal(
    (await student("book", { id, index: 11 })).meetings[0].slots[10].owner,
    "Private",
  );
  assert.ok((await student("announce", { id, notice: "No" })).error);
  await host("announce", { id, notice: "Keep the app open" });
  assert.equal(
    (await student("state")).meetings[0].notice,
    "Keep the app open",
  );
  await host("queue", { id, index: 10, status: "Live" });
  assert.ok((await student("cancel", { id })).error);
  assert.ok((await student("end", { id })).error);
  assert.ok((await host("end", { id })).error);
  await host("queue", { id, index: 10, status: "Done" });
  await host("queue", { id, index: 11, status: "Skipped" });
  const past = (await host("end", { id })).meetings[0];
  assert.equal(past.ended, true);
  assert.equal(past.slots[10].status, "Done");
  const mine = (await student("state")).meetings[0];
  assert.equal(mine.slots[11].status, "Skipped");
  assert.equal(mine.slots[10].status, undefined);
  assert.equal(mine.slots[10].owner, undefined);
  assert.ok((await host("announce", { id, notice: "closed" })).error);
  const open = await host("create", { ...form, roster: "" });
  assert.equal((await other("state", { id: open.created })).meetings.length, 1);
  assert.equal((await other("state")).meetings.length, 1);
  assert.ok((await student("delete", { id })).error);
  assert.ok((await host("leave", { id, closed: true })).error);
  assert.ok((await student("leave", { id, closed: false })).error);
  assert.equal(
    (await student("leave", { id, closed: true })).meetings.length,
    0,
  );
  assert.equal(
    (await host("state")).meetings.find((m) => m.id === id).slots[11].owner,
    "student1",
  );
  await other("book", { id: open.created, index: 4 });
  assert.equal(
    (await other("leave", { id: open.created, closed: false })).meetings.length,
    0,
  );
  assert.equal((await other("state")).meetings.length, 0);
  assert.equal(
    (await host("state")).meetings.find((m) => m.id === open.created).slots[4]
      .owner,
    undefined,
  );
  await other("book", { id: open.created, index: 4 });
  assert.equal((await other("state")).meetings.length, 1);
  assert.equal((await host("delete", { id: open.created })).meetings.length, 1);
  assert.equal((await other("state", { id: open.created })).meetings.length, 0);
  assert.equal((await host("delete", { id })).meetings.length, 0);
  const ranked = await host("create", { ...form, rank: true, roster: "" });
  assert.match(
    (await host("rank", { id: ranked.created, choices: [1] })).error,
    /Hosts cannot/,
  );
  await host("delete", { id: ranked.created });
  await student("logout");
  assert.equal((await student("state")).meetings.length, 0);
  console.log("Integration checks passed");
} finally {
  if (server.exitCode === null) {
    const done = once(server, "exit");
    server.kill();
    await done;
  }
  if (existsSync(db)) unlinkSync(db);
}
