import { authClient, profile, localMode, clearSession } from "../auth/server";
import { validMeet } from "../model";
import { NextRequest, NextResponse } from "next/server";
import { DatabaseSync } from "node:sqlite";
import { randomUUID } from "node:crypto";
import { build, check, reserve, type Meeting, type View } from "../model";
export const runtime = "nodejs";
type RecordData = Meeting & {
  joined?: string[];
  hidden?: string[];
  roster: string[];
  groups: Record<string, string>;
  prefs: Record<string, number[]>;
};
const accounts = new Map<string, string>(
  Array.from(
    { length: 10 },
    (_, i) => ["student" + (i + 1), String(1001 + i)] as const,
  ),
);
const cookie = "bookerslot_students_v2";

// Keep the former local account's meetings accessible under its new ID.
function normalizeAccount(s: RecordData) {
  const rename = (id: string) => (id === "vaibhav" ? "student10" : id);
  s.host = rename(s.host);
  s.roster = s.roster.map(rename);
  s.joined = s.joined?.map(rename);
  s.hidden = s.hidden?.map(rename);
  for (const slot of s.slots) if (slot.owner) slot.owner = rename(slot.owner);
  for (const entries of [s.groups, s.prefs]) {
    if (Object.hasOwn(entries, "vaibhav")) {
      entries.student10 = entries.vaibhav;
      delete entries.vaibhav;
    }
  }
  return s;
}
function present(s: RecordData, user: string): View {
  const { roster, groups, prefs, joined, hidden, ...rest } = s;
  const admin = s.host === user;
  return {
    ...rest,
    admin,
    choices: prefs[user] || [],
    number: groups[user],
    submitted: Object.keys(prefs).length,
    slots: s.slots.map((r) => ({
      ...r,
      owner: !r.owner
        ? undefined
        : r.owner === user
          ? "You"
          : admin || s.visible
            ? groups[r.owner]
              ? "Group " + groups[r.owner]
              : r.owner
            : "Private",
    })),
  };
}
function clean(v: unknown, max = 100) {
  check(typeof v === "string" && v.trim().length <= max);
  return v.trim();
}
function update(s: RecordData, user: string, d: Record<string, unknown>) {
  const i = Number(d.index),
    admin = user === s.host;
  if (["book", "cancel", "rank"].includes(String(d.action))) {
    check(!s.closed, "Booking changes are closed.");
    if (s.group && !s.groups[user] && d.action !== "cancel") {
      const n = Number(d.number);
      check(
        Number.isInteger(n) && n > 0 && n <= 999999,
        "Enter a valid group number.",
      );
      check(
        !Object.values(s.groups).includes(String(n)),
        "This group already has a representative.",
      );
      s.groups[user] = String(n);
    }
    if (d.action === "rank") {
      const p = d.choices;
      check(
        s.rank &&
          Array.isArray(p) &&
          p.length > 0 &&
          p.length <= 3 &&
          new Set(p).size === p.length &&
          p.every((x) => Number.isInteger(x) && s.slots[x]),
        "Choose up to three times.",
      );
      s.prefs[user] = p;
    } else reserve(s, user, d.action === "cancel" ? null : i);
    return;
  }
  check(admin, "Host access required.");
  if (d.action === "announce") s.notice = clean(d.notice, 500);
  else if (d.action === "pause") s.paused = !s.paused;
  else if (d.action === "queue") {
    const row = s.slots[i],
      status = d.status;
    check(row?.owner && Number.isInteger(i) && !s.rank);
    check(
      status === "Live" ||
        status === "Done" ||
        status === "Skipped" ||
        status === "Waiting",
    );
    if (status === "Live")
      check(
        !s.paused && !s.slots.some((r) => r.status === "Live"),
        "Resume the queue or finish the current meeting first.",
      );
    s.closed = true;
    row.status = status === "Waiting" ? undefined : status;
  } else throw Error("Unknown action.");
}
export async function POST(req: NextRequest) {
  const host = req.headers.get("host");
  if (
    !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host || "") ||
    req.headers.get("origin") !== "http://" + host ||
    req.headers.get("content-type") !== "application/json"
  )
    return NextResponse.json({ error: "Local access only." }, { status: 403 });
  const d = await req.json();

  const action = d.action;
  let identity: ReturnType<typeof profile> = null;
  if (!localMode) {
    const guest = () =>
      NextResponse.json(
        { user: "", meetings: [], created: "", local: false },
        { headers: { "Cache-Control": "private, no-store" } },
      );
    if (action === "login")
      return NextResponse.json(
        { error: "Use Google to sign in." },
        { status: 403 },
      );
    if (action === "logout") {
      try {
        const client = await authClient();
        await client.auth.signOut({ scope: "local" });
      } catch {}
      await clearSession();
      return guest();
    }
    if (!req.cookies.getAll().some((c) => /^bs-google(?:\.\d+)?$/.test(c.name)))
      return guest();
    try {
      const client = await authClient();
      const { data, error } = await client.auth.getUser();
      if (
        error &&
        (!error.status || error.status >= 500 || error.status === 429)
      )
        throw error;
      identity = profile(data.user);
      if (!identity) {
        await clearSession();
        return guest();
      }
    } catch {
      return NextResponse.json(
        {
          error:
            "Could not verify your Google session. Check your connection and retry.",
        },
        { status: 503 },
      );
    }
  }
  const db = new DatabaseSync(
    localMode
      ? process.env.BOOKERSLOT_DB || "bookerslot.db"
      : process.env.BOOKERSLOT_GOOGLE_DB || "bookerslot-google.db",
  );

  try {
    db.exec(
      "PRAGMA busy_timeout=4000; CREATE TABLE IF NOT EXISTS meetings(id TEXT PRIMARY KEY, data TEXT NOT NULL); CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, user TEXT, expires INTEGER); BEGIN IMMEDIATE",
    );
    let token = "";
    let user = identity?.email || "";
    if (localMode) {
      token = req.cookies.get(cookie)?.value || "";
      user =
        (db
          .prepare("SELECT user FROM sessions WHERE token=? AND expires>?")
          .get(token, Date.now())?.user as string) || "";
      if (!accounts.has(user)) user = "";

      if (action === "login" || action === "logout") {
        db.prepare("DELETE FROM sessions WHERE token=? OR expires<=?").run(
          token,
          Date.now(),
        );
        user = "";
        token = "";
        if (action === "login") {
          user = clean(d.user).toLowerCase();
          check(
            accounts.has(user) && accounts.get(user) === d.password,
            "Incorrect user ID or password.",
          );
          token = randomUUID();
          db.prepare("INSERT INTO sessions VALUES(?,?,?)").run(
            token,
            user,
            Date.now() + 86400000,
          );
        }
      }
    }
    const meetings: View[] = [];
    let created = "";
    if (user) {
      if (action === "create") {
        check(
          d.confirmed === true,
          "Review and confirm the schedule before publishing.",
        );
        const meet = clean(d.meet ?? "", 500);
        check(!meet || validMeet(meet), "Enter a valid Google Meet link.");
        const roster = clean(d.roster, 10000)
          .toLowerCase()
          .split(/[\s,]+/)
          .filter(Boolean);
        check(
          roster.every((u) =>
            localMode ? accounts.has(u) : /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(u),
          ),
          localMode
            ? "Use existing local user IDs in the invite list."
            : "Enter valid Google account email addresses.",
        );
        const s: RecordData = {
          id: randomUUID(),
          title: clean(d.title),
          course: clean(d.course),
          venue: clean(d.venue, 250),
          meet,
          host: user,
          minutes: d.minutes,
          slots: build(d.start, d.minutes, d.count, d.breaks),
          visible: !!d.visible,
          rank: !!d.rank,
          group: !!d.group,
          closed: false,
          paused: false,
          notice: "",
          groups: {},
          prefs: {},
          roster,
        };
        check(
          s.title && (s.venue || meet),
          "Enter a title and a room or Meet link.",
        );
        created = s.id;
        db.prepare("INSERT INTO meetings VALUES(?,?)").run(
          s.id,
          JSON.stringify(s),
        );
      }
      let found = false;
      for (const row of db
        .prepare("SELECT data FROM meetings ORDER BY rowid DESC")
        .all()) {
        const s = normalizeAccount(JSON.parse(String(row.data)));
        if (
          s.host !== user &&
          !s.roster.includes(user) &&
          !s.joined?.includes(user) &&
          (s.roster.length || s.id !== d.id)
        )
          continue;
        if (s.id === d.id) {
          found = true;
          if (action === "delete") {
            check(s.host === user, "Only the host can delete a meeting.");
            db.prepare("DELETE FROM meetings WHERE id=?").run(s.id);
            continue;
          }
          if (action === "leave") {
            check(s.host !== user, "Hosts cannot leave their own meeting.");
            check(
              s.closed === d.closed,
              "The queue changed. Review the meeting and try again.",
            );
            if (!s.closed) {
              for (const slot of s.slots)
                if (slot.owner === user) delete slot.owner;
              delete s.prefs[user];
              delete s.groups[user];
            }
            s.hidden = [...new Set([...(s.hidden || []), user])];
            db.prepare("UPDATE meetings SET data=? WHERE id=?").run(
              JSON.stringify(s),
              s.id,
            );
            continue;
          }
          if (
            !s.roster.length &&
            user !== s.host &&
            !s.joined?.includes(user)
          ) {
            s.joined = [...(s.joined || []), user];
            db.prepare("UPDATE meetings SET data=? WHERE id=?").run(
              JSON.stringify(s),
              s.id,
            );
          }
          if (!["state", "login", "create"].includes(action)) {
            update(s, user, d);
            if (action === "book" || action === "rank")
              s.hidden = s.hidden?.filter((u) => u !== user);
            db.prepare("UPDATE meetings SET data=? WHERE id=?").run(
              JSON.stringify(s),
              s.id,
            );
          }
        }
        if (!s.hidden?.includes(user) || s.id === d.id)
          meetings.push(present(s, user));
      }
      if (!["state", "login", "create"].includes(action))
        check(found, "Meeting unavailable.");
    }
    db.exec("COMMIT");
    const response = NextResponse.json(
      { user, meetings, created, local: localMode, identity },
      { headers: { "Cache-Control": "private, no-store" } },
    );
    if (action === "login" || action === "logout")
      response.cookies.set(cookie, token, {
        httpOnly: true,
        sameSite: "strict",
        path: "/",
        maxAge: user ? 86400 : 0,
      });
    return response;
  } catch (e) {
    db.exec("ROLLBACK");
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Unable to save." },
      { status: 400 },
    );
  } finally {
    db.close();
  }
}
