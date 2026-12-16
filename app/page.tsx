"use client";
import { useState, useEffect, useRef, Fragment } from "react";
import {
  CalendarCheck2,
  CalendarDays,
  Clock3,
  MapPin,
  UserRound,
  Plus,
  Copy,
  ArrowRight,
  Megaphone,
  Table2,
  LogOut,
  Trash2,
} from "lucide-react";
import { date, range, clock, build, type View } from "./model";
type Data = { user: string; meetings: View[]; created: string };
type Send = (
  action: string,
  fields?: Record<string, unknown>,
) => Promise<boolean>;
function Brand() {
  return (
    <a className="brand" href="#">
      <span>
        <CalendarCheck2 />
      </span>
      BookerSlot
    </a>
  );
}
function Notice({ s }: { s: View }) {
  return s.notice ? (
    <aside>
      <Megaphone />
      <div>
        <strong>{s.title} · Announcement</strong>
        <div>{s.notice}</div>
      </div>
    </aside>
  ) : null;
}
export default function Home() {
  const [data, set] = useState<Data>(),
    [route, go] = useState(""),
    [error, warn] = useState(""),
    [busy, wait] = useState(false);
  const request = useRef(0),
    saving = useRef(false);
  async function send(action: string, fields: Record<string, unknown> = {}) {
    const write = action !== "state";
    if (saving.current) return false;
    if (write) {
      saving.current = true;
      wait(true);
      warn("");
    }
    const version = ++request.current;
    try {
      const id = location.hash.slice(1);
      const r = await fetch("/api", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, id, ...fields }),
        signal: AbortSignal.timeout(15000),
      });
      const result = await r.json();
      if (version !== request.current) return false;
      if (!r.ok) {
        warn(result.error);
        return false;
      }
      set(result);
      if (write) warn("");
      else warn((old) => (old.startsWith("Connection") ? "" : old));
      if (result.created) location.hash = result.created;
      if (action === "logout") location.hash = "";
      return !!result.user;
    } catch {
      warn("Connection interrupted. Check your schedule before retrying.");
      return false;
    } finally {
      if (write) {
        saving.current = false;
        wait(false);
      }
    }
  }
  useEffect(() => {
    function navigate() {
      go(location.hash.slice(1));
      warn("");
      window.scrollTo(0, 0);
      void send("state");
    }
    navigate();
    window.addEventListener("hashchange", navigate);
    const timer = setInterval(() => {
      if (!document.hidden) void send("state");
    }, 3000);
    return () => {
      clearInterval(timer);
      window.removeEventListener("hashchange", navigate);
    };
  }, []);
  const alert = error && (
    <p className="error" role="alert">
      {error}
    </p>
  );
  if (!data)
    return <main className="wrap">{alert || "Opening BookerSlot…"}</main>;
  if (!data.user)
    return (
      <main className="login">
        <Brand />
        <form
          className="panel form"
          onSubmit={(e) => {
            e.preventDefault();
            void send(
              "login",
              Object.fromEntries(new FormData(e.currentTarget)),
            );
          }}
        >
          <h1>Sign in</h1>
          <p>
            {route && route !== "new"
              ? "Sign in to view this meeting."
              : "Access your meetings and schedule new ones."}
          </p>
          <label>
            User ID
            <input autoComplete="username" required name="user" />
          </label>
          <label>
            Password
            <input
              required
              type="password"
              name="password"
              autoComplete="current-password"
            />
          </label>
          {alert}
          <button className="primary" disabled={busy}>
            Sign in <ArrowRight />
          </button>
        </form>
      </main>
    );
  const s = data.meetings.find((m) => m.id === route);
  return (
    <>
      <header>
        <div className="wrap navbar">
          <Brand />
          <nav>
            <a href="#" aria-current={!route ? "page" : undefined}>
              My meetings
            </a>
            <a href="#new" aria-current={route === "new" ? "page" : undefined}>
              Schedule a meeting
            </a>
          </nav>
          <div className="profile">
            {data.user}
            <button
              onClick={() => send("logout")}
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut />
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        {alert}
        {route === "new" ? (
          <Create send={send} busy={busy} />
        ) : route ? (
          s ? (
            <Schedule key={s.id + data.user} s={s} send={send} busy={busy} />
          ) : (
            <section className="panel form">
              <h2>Meeting unavailable</h2>Check the link or ask the host to
              invite your user ID.<a href="#">← My meetings</a>
            </section>
          )
        ) : (
          <>
            <div className="spread">
              <h1>My meetings</h1>
              <a href="#new" className="primary button">
                <Plus />
                Schedule a meeting
              </a>
            </div>
            {data.meetings.map((m) => (
              <Notice key={m.id} s={m} />
            ))}
            {!data.meetings.length ? (
              <section className="panel blank">
                <CalendarDays />
                <h2>No meetings yet</h2>
                <p>
                  Schedule a meeting or open an invitation link to get started.
                </p>
              </section>
            ) : (
              [...data.meetings]
                .sort((a, b) => a.slots[0].time.localeCompare(b.slots[0].time))
                .map((m) => {
                  const mine = m.slots.find((r) => r.owner === "You");
                  return (
                    <a
                      className="panel entry spread"
                      key={m.id}
                      href={"#" + m.id}
                    >
                      <div>
                        <small>
                          {m.admin ? "Hosting" : "Hosted by " + m.host}{" "}
                          {m.course && " · " + m.course}
                        </small>
                        <h2>{m.title}</h2>
                        <p>
                          {date((mine || m.slots[0]).time)} · {m.venue}
                        </p>
                      </div>
                      <span className="flex">
                        {mine
                          ? "Confirmed · " + range(mine, m.minutes)
                          : m.closed
                            ? "View queue"
                            : m.choices.length
                              ? "Preferences saved"
                              : m.admin
                                ? "Manage meeting"
                                : "Choose a time"}
                        <ArrowRight />
                      </span>
                    </a>
                  );
                })
            )}
          </>
        )}
      </main>
    </>
  );
}
function Create({ send, busy }: { send: Send; busy: boolean }) {
  const [gaps, reset] = useState<number[]>([]),
    [summary, preview] = useState("");
  const next = useRef(0);
  function details(form: HTMLFormElement) {
    const f = new FormData(form),
      start = String(f.get("start")),
      minutes = Number(f.get("minutes")),
      count = Number(f.get("count"));
    const breaks = gaps.map((k) => ({
      after: Number(f.get("after" + k)),
      length: Number(f.get("length" + k)),
    }));
    return {
      ...Object.fromEntries(f),
      start: start ? new Date(start).toISOString() : "",
      minutes,
      count,
      breaks,
    };
  }
  return (
    <form
      className="panel form"
      onChange={(e) => {
        try {
          const d = details(e.currentTarget);
          const rows = build(d.start, d.minutes, d.count, d.breaks);
          const end = new Date(
            Date.parse(rows.at(-1)!.time) + d.minutes * 60000,
          ).toISOString();
          preview(d.count + " slots · Ends " + date(end) + " at " + clock(end));
        } catch {
          preview("");
        }
      }}
      onSubmit={(e) => {
        e.preventDefault();
        void send("create", details(e.currentTarget));
      }}
    >
      <a href="#">← My meetings</a>
      <h1>Schedule a meeting</h1>
      <label>
        Meeting title
        <input name="title" required maxLength={100} />
      </label>
      <div className="fields">
        <label>
          Course code (optional)
          <input name="course" />
        </label>
        <label>
          Room or meeting link
          <input name="venue" required />
        </label>
        <label>
          First slot · local time
          <input required type="datetime-local" name="start" />
        </label>
        <div className="flex">
          <label>
            Minutes per slot
            <input
              name="minutes"
              required
              type="number"
              min="1"
              max="180"
              defaultValue="15"
            />
          </label>
          <label>
            Number of slots
            <input
              name="count"
              required
              type="number"
              min="1"
              max="300"
              defaultValue="12"
            />
          </label>
        </div>
      </div>
      {gaps.map((k) => (
        <div key={k} className="flex">
          <label>
            After slot number
            <input name={"after" + k} type="number" min="1" required />
          </label>
          <label>
            Break in minutes
            <input
              name={"length" + k}
              type="number"
              min="1"
              max="1440"
              defaultValue="15"
              required
            />
          </label>
          <button
            type="button"
            aria-label="Remove break"
            onClick={() => {
              reset(gaps.filter((n) => n !== k));
              preview("");
            }}
          >
            <Trash2 />
          </button>
        </div>
      ))}
      <div className="spread">
        <button
          type="button"
          onClick={() => {
            reset([...gaps, next.current++]);
            preview("");
          }}
        >
          <Plus />
          Add break
        </button>
        <small>{summary}</small>
      </div>
      <label>
        Invite user IDs (optional)
        <textarea
          name="roster"
          rows={2}
          placeholder="Separate IDs with commas or new lines"
        />
      </label>
      <small>
        Leave blank to let anyone signed in with the meeting link join. Listed
        users see this meeting on their dashboard.
      </small>
      <label>
        <input type="checkbox" name="visible" /> Show participant IDs to
        attendees
      </label>
      <label>
        <input type="checkbox" name="group" /> One booking per group
      </label>
      <label>
        <input type="checkbox" name="rank" /> Collect ranked preferences only
        (allocation pending)
      </label>
      <button disabled={busy} className="primary">
        Create meeting and get link <ArrowRight />
      </button>
    </form>
  );
}
function Schedule({ s, send, busy }: { s: View; send: Send; busy: boolean }) {
  const [selected, select] = useState<number | null>(null),
    [open, filter] = useState(false),
    [choices, setChoices] = useState(s.choices),
    [note, say] = useState(""),
    [number, group] = useState(s.number || "");
  const [editing, edit] = useState(false),
    [draft, write] = useState("");
  const mine = s.slots.findIndex((r) => r.owner === "You"),
    count = s.slots.filter((r) => !r.owner).length;
  const time = (i: number) => range(s.slots[i], s.minutes);
  const full = (i: number) => date(s.slots[i].time) + " · " + time(i);
  const multi = date(s.slots[0].time) !== date(s.slots.at(-1)!.time);
  const link = location.origin + location.pathname + "#" + s.id;
  useEffect(() => {
    if (selected !== null && (s.closed || s.slots[selected]?.owner)) {
      select(null);
      say(
        s.closed
          ? "Booking closed."
          : "That time was taken. Choose another slot.",
      );
    }
  }, [s, selected]);
  async function act(
    action: string,
    fields: Record<string, unknown>,
    text: string,
  ) {
    say("");
    if (await send(action, fields)) {
      select(null);
      say(text);
      return true;
    }
    return false;
  }
  function queue(index: number, status: string) {
    if (
      !s.closed &&
      !confirm("Begin the queue and close booking changes for everyone?")
    )
      return;
    void act("queue", { index, status }, "Queue updated.");
  }
  return (
    <>
      <a className="crumb" href="#">
        ← My meetings
      </a>
      <div className="spread">
        <h1>
          {s.course && s.course + " · "}
          {s.title}
        </h1>
        <span className="mode">
          <i />
          {s.paused
            ? "Queue paused"
            : s.closed
              ? "Booking closed"
              : s.rank
                ? "Preferences open"
                : count
                  ? "Bookings open"
                  : "Fully booked"}
        </span>
      </div>
      <div className="meta">
        <span>
          <CalendarDays />
          {date(s.slots[0].time)}
        </span>
        <span>
          <Clock3 />
          {s.minutes} min per slot
        </span>
        <span>
          <MapPin />
          {s.venue}
        </span>
        <span>
          <UserRound />
          {s.host} {s.admin && "(you)"}
        </span>
      </div>
      <Notice s={s} />
      {s.admin && (
        <section className="panel host">
          <div className="spread">
            <div className="flex share">
              <input
                readOnly
                value={link}
                aria-label="Meeting link"
                onFocus={(e) => e.target.select()}
              />
              <button
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(link);
                    say("Link copied.");
                  } catch {
                    say("Select and copy the meeting link above.");
                  }
                }}
              >
                <Copy />
                Copy link
              </button>
            </div>
            <button
              onClick={() => {
                write(s.notice);
                edit(!editing);
              }}
            >
              <Megaphone />
              {editing ? "Close" : s.notice ? "Edit announcement" : "Announce"}
            </button>
            {!s.rank && (
              <button disabled={busy} onClick={() => act("pause", {}, "")}>
                {s.paused ? "Resume queue" : "Pause queue"}
              </button>
            )}
          </div>
          {editing && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (
                  await act(
                    "announce",
                    { notice: draft },
                    "Announcement pinned.",
                  )
                )
                  edit(false);
              }}
            >
              <textarea
                aria-label="Announcement"
                required
                maxLength={500}
                placeholder="Write an update for everyone in this meeting"
                value={draft}
                onChange={(e) => write(e.target.value)}
              />
              <div className="flex">
                <button className="primary" disabled={busy || !draft.trim()}>
                  Pin announcement
                </button>
                {s.notice && (
                  <button
                    type="button"
                    onClick={async () => {
                      if (
                        await act(
                          "announce",
                          { notice: "" },
                          "Announcement removed.",
                        )
                      )
                        edit(false);
                    }}
                  >
                    Remove announcement
                  </button>
                )}
              </div>
            </form>
          )}
        </section>
      )}
      <div className="panel sheet">
        <div className="toolbar spread">
          <div className="flex">
            <Table2 className="green" />
            <h2>{s.closed ? "Queue" : "Schedule"}</h2>
            <small>
              {s.rank
                ? s.submitted + " submitted"
                : count + " of " + s.slots.length + " available"}
            </small>
          </div>
          {s.group && (
            <label>
              Group{" "}
              <input
                aria-label="Group number"
                style={{ width: 95, display: "inline" }}
                type="number"
                min="1"
                disabled={!!s.number}
                value={s.number || number}
                onChange={(e) => group(e.target.value)}
              />
            </label>
          )}
          {!s.closed && !s.rank && (
            <button onClick={() => filter(!open)}>
              {open ? "Show all" : "Available only"}
            </button>
          )}
        </div>
        <div className="scroll">
          <table aria-label="Meeting schedule">
            <thead>
              <tr className="letters">
                <th />
                <th>A</th>
                <th>B</th>
                <th>C</th>
                <th>D</th>
              </tr>
              <tr>
                <th>#</th>
                <th>Time</th>
                <th>{s.group ? "Group" : "Participant"}</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {s.slots.map((r, i) => {
                const own = mine === i,
                  chosen = s.rank ? choices.includes(i) : selected === i;
                const status =
                  r.status ||
                  (own
                    ? "Confirmed"
                    : r.owner
                      ? s.closed
                        ? "Waiting"
                        : "Booked"
                      : s.closed
                        ? "Closed"
                        : chosen
                          ? "Selected"
                          : "Available");
                return (
                  <Fragment key={i}>
                    {(!open || !r.owner || s.closed) && (
                      <tr className={chosen ? "chosen" : own ? "mine" : ""}>
                        <th scope="row">{i + 1}</th>
                        <td>
                          {multi && (
                            <small>
                              {date(r.time)}
                              <br />
                            </small>
                          )}
                          {time(i)}
                        </td>
                        <td>{r.owner || "—"}</td>
                        <td>
                          <span className={"tag " + status}>
                            <i />
                            {status}
                          </span>
                        </td>
                        <td>
                          {r.owner ? (
                            s.admin ? (
                              r.status === "Live" ? (
                                <>
                                  <button onClick={() => queue(i, "Done")}>
                                    Done
                                  </button>
                                  <button onClick={() => queue(i, "Skipped")}>
                                    Skip
                                  </button>
                                </>
                              ) : r.status ? (
                                <button onClick={() => queue(i, "Waiting")}>
                                  Reopen
                                </button>
                              ) : (
                                <>
                                  <button
                                    disabled={
                                      s.paused ||
                                      s.slots.some((x) => x.status === "Live")
                                    }
                                    onClick={() => queue(i, "Live")}
                                  >
                                    Start
                                  </button>
                                  <button onClick={() => queue(i, "Skipped")}>
                                    Skip
                                  </button>
                                </>
                              )
                            ) : own ? (
                              "Yours"
                            ) : (
                              "—"
                            )
                          ) : s.closed ? (
                            "—"
                          ) : (
                            <button
                              disabled={busy}
                              aria-pressed={chosen}
                              aria-label={"Select " + full(i)}
                              onClick={() => {
                                say("");
                                if (!s.rank) select(chosen ? null : i);
                                else if (chosen)
                                  setChoices(choices.filter((x) => x !== i));
                                else if (choices.length < 3)
                                  setChoices([...choices, i]);
                                else say("Remove a choice first.");
                              }}
                            >
                              {chosen
                                ? s.rank
                                  ? "#" + (choices.indexOf(i) + 1)
                                  : "Selected"
                                : s.rank
                                  ? "Rank"
                                  : "Select"}
                            </button>
                          )}
                        </td>
                      </tr>
                    )}
                    {!!r.gap && !open && (
                      <tr className="gap">
                        <th>–</th>
                        <td colSpan={4}>
                          Break · {clock(r.time, s.minutes)} –{" "}
                          {clock(r.time, s.minutes + r.gap)} · {r.gap} min
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
          {open && !count && <p className="empty">No available slots.</p>}
        </div>
        <div className="bar spread">
          <div aria-live="polite">
            <strong>
              {s.rank
                ? choices.map(full).join(" → ") || "Rank up to three times"
                : selected !== null
                  ? "Selected · " + full(selected)
                  : mine >= 0
                    ? "Confirmed · " + full(mine)
                    : s.closed
                      ? "Booking closed"
                      : "Choose a time slot"}
            </strong>
            <small>
              {note ||
                (s.closed
                  ? "Changes are closed."
                  : s.rank
                    ? "Select times in order of preference."
                    : mine >= 0
                      ? "Choose another time to move your booking."
                      : "Select a time and confirm to reserve it.")}
            </small>
          </div>
          {!s.closed &&
            (s.rank ? (
              <button
                className="primary"
                disabled={!choices.length || busy}
                onClick={() =>
                  act("rank", { choices, number }, "Preferences saved.")
                }
              >
                Save preferences
              </button>
            ) : mine >= 0 && selected === null ? (
              <button
                disabled={busy}
                onClick={() =>
                  confirm("Release your slot?") &&
                  act("cancel", {}, "Booking cancelled.")
                }
              >
                Cancel booking
              </button>
            ) : (
              <button
                className="primary"
                disabled={selected === null || busy}
                onClick={async () => {
                  if (
                    await act(
                      "book",
                      { index: selected, number },
                      "Booking confirmed.",
                    )
                  )
                    filter(false);
                }}
              >
                {mine >= 0 ? "Confirm move" : "Confirm booking"}
              </button>
            ))}
        </div>
      </div>
    </>
  );
}
