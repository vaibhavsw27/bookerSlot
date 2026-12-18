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
  Video,
  Trash2,
  UserMinus,
} from "lucide-react";
import { date, range, clock, queueLabel, type View } from "./model";
import Create from "./create";
type Data = {
  local: boolean;
  identity?: { name: string; email: string; picture: string };
  user: string;
  meetings: View[];
  created: string;
};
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
  const [filterBy, setFilterBy] = useState("All");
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
        window.scrollTo(0, 0);
        warn(result.error);
        return false;
      }
      set(result);
      if (write) warn("");
      else warn((old) => (old.startsWith("Connection") ? "" : old));
      if (result.created) location.hash = result.created;
      if (action === "logout") {
        setFilterBy("All");
        location.hash = "";
      }
      if (result.created) setFilterBy("All");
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
    const reason = new URLSearchParams(location.search).get("auth");
    if (reason) {
      history.replaceState(null, "", location.pathname + location.hash);
      warn(
        reason === "configuration"
          ? "Google sign-in is not configured. Check .env.local and restart BookerSlot."
          : "Google sign-in was cancelled or could not be verified. Try again with a verified Google account.",
      );
    }
    window.addEventListener("hashchange", navigate);
    return () => window.removeEventListener("hashchange", navigate);
  }, []);
  const signedIn = !!data?.user;
  useEffect(() => {
    if (data && !signedIn) return;
    let refreshing = false;
    const timer = setInterval(
      async () => {
        if (document.hidden || refreshing) return;
        refreshing = true;
        await send("state");
        refreshing = false;
      },
      data?.local ? 3000 : route && route !== "new" ? 5000 : 30000,
    );
    return () => {
      clearInterval(timer);
    };
  }, [signedIn, data?.local, route]);
  const alert = error && (
    <p className="error" role="alert">
      {error}
    </p>
  );
  if (!data)
    return <main className="wrap">{alert || "Opening BookerSlot…"}</main>;
  if (!data.user && !data.local) {
    const invited = route && route !== "new";
    return (
      <main className="intro">
        <div className="introTop">
          <Brand />
          <span>Created by Vaibhav</span>
        </div>
        <div className="introHero">
          <form method="post" action="/auth/google">
            <input type="hidden" name="meeting" value={route} />
            <h1>
              {invited ? (
                <>
                  You have a <em>meeting link.</em>
                </>
              ) : (
                <>
                  Office hours and demos, <em>one slot at a time.</em>
                </>
              )}
            </h1>
            <p>
              {invited
                ? "Sign in with the Google account your host invited to see the schedule and choose a time."
                : "Share one booking sheet with your class. Students choose a time and follow the queue as it moves."}
            </p>
            {alert}
            {location.protocol === "https:" ||
            location.origin === "http://localhost:3000" ? (
              <button className="googleSign">
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.76h3.57c2.09-1.92 3.27-4.75 3.27-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.76c-.98.66-2.23 1.05-3.71 1.05-2.86 0-5.29-1.93-6.16-4.53H2.15v2.84A11 11 0 0 0 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09a6.6 6.6 0 0 1 0-4.18V7.07H2.15a11 11 0 0 0 0 9.86z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 6.38c1.62 0 3.06.56 4.2 1.64l3.15-3.15A10.6 10.6 0 0 0 12 1a11 11 0 0 0-9.85 6.07l3.69 2.84C6.71 8.31 9.14 6.38 12 6.38z"
                  />
                </svg>
                Continue with Google
              </button>
            ) : (
              <a
                className="button"
                href={"http://localhost:3000/" + location.hash}
              >
                Open localhost to sign in
              </a>
            )}
          </form>
          <div className="illustration" aria-hidden="true">
            <div className="paper">
              <div className="paperHead">
                <CalendarDays />
                Booking sheet
              </div>
              {["09:00", "09:15", "09:30", "09:45"].map((t, i) => (
                <div key={t} className="paperRow">
                  <b>{t}</b>
                  <span />
                  <i>{i === 1 && <CalendarCheck2 />}</i>
                </div>
              ))}
            </div>
            <div className="clockFace">
              <Clock3 />
            </div>
            <div className="pin">
              <Megaphone />
            </div>
          </div>
        </div>
        <section className="benefits" aria-label="How BookerSlot works">
          <div>
            <Table2 />
            <h2>Create a sheet</h2>
            <p>
              Set slot lengths, add breaks and share a room or Google Meet link.
            </p>
          </div>
          <div>
            <CalendarCheck2 />
            <h2>Choose a time</h2>
            <p>Compare open slots and move your booking if plans change.</p>
          </div>
          <div>
            <Megaphone />
            <h2>Follow the queue</h2>
            <p>
              Track your place in the queue and read updates from your host.
            </p>
          </div>
        </section>
      </main>
    );
  }
  if (!data.user)
    return (
      <main className="login">
        <section className="welcome">
          <Brand />
          <CalendarArt />
          <h2>Make time for everyone.</h2>
          <p>Plan a session, pick a slot, and follow the queue.</p>
        </section>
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
          <h1>Local test accounts</h1>
          <p>
            {route && route !== "new"
              ? "Sign in to view this meeting."
              : "Sign in to see your meetings."}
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
  const filtered = data.meetings.filter(
    (m) => filterBy === "All" || (filterBy === "Hosting" ? m.admin : !m.admin),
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
            {data.identity?.picture ? (
              <img
                src={data.identity.picture}
                alt=""
                width="36"
                height="36"
                referrerPolicy="no-referrer"
              />
            ) : (
              <b>{data.user[0].toUpperCase()}</b>
            )}
            <span title={data.user}>{data.identity?.name || data.user}</span>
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
          <Create local={data.local} send={send} busy={busy} />
        ) : route ? (
          s ? (
            <Schedule key={s.id + data.user} s={s} send={send} busy={busy} />
          ) : (
            <section className="panel form">
              <h2>Meeting unavailable</h2>Check the link or ask the host to
              invite your {data.local ? "user ID" : "Google email address"}.
              <a href="#">← My meetings</a>
            </section>
          )
        ) : (
          <>
            <div className="spread">
              <div>
                <p className="hello">
                  Hi,{" "}
                  {data.identity?.name ||
                    data.user[0].toUpperCase() + data.user.slice(1)}
                </p>
                <h1>My meetings</h1>
              </div>
              <a href="#new" className="primary button">
                <Plus />
                Schedule a meeting
              </a>
            </div>
            {data.meetings.length > 0 && (
              <div
                className="meetingFilters"
                role="group"
                aria-label="Filter meetings"
              >
                {["All", "Hosting", "Invited"].map((label) => (
                  <button
                    key={label}
                    aria-pressed={filterBy === label}
                    onClick={() => setFilterBy(label)}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
            {filtered.map((m) => (
              <Notice key={m.id} s={m} />
            ))}
            {!filtered.length ? (
              <section className="panel blank">
                <CalendarArt />
                <h2>
                  {filterBy === "All"
                    ? "Your calendar is clear"
                    : filterBy === "Hosting"
                      ? "You are not hosting any meetings"
                      : "No invitations yet"}
                </h2>
                <p>
                  Host office hours or a demo, or open a meeting link from your
                  instructor.
                </p>
              </section>
            ) : (
              [...filtered]
                .sort((a, b) => a.slots[0].time.localeCompare(b.slots[0].time))
                .map((m) => {
                  const mine = m.slots.find((r) => r.owner === "You");
                  return (
                    <article className="panel entry meetingRow" key={m.id}>
                      <a className="spread" href={"#" + m.id}>
                        <div className="flex event">
                          <div className="dateTile">
                            <strong>
                              {new Date((mine || m.slots[0]).time).getDate()}
                            </strong>
                            {new Date((mine || m.slots[0]).time).toLocaleString(
                              "en-GB",
                              { month: "short" },
                            )}
                          </div>
                          <div>
                            <small>
                              {m.admin ? "Hosting" : "Hosted by " + m.host}{" "}
                              {m.course && " · " + m.course}
                            </small>
                            <h2>{m.title}</h2>
                            <p>
                              {date((mine || m.slots[0]).time)} ·{" "}
                              {clock((mine || m.slots[0]).time)}
                              {m.venue && " · " + m.venue}
                            </p>
                          </div>
                        </div>
                        <span className="flex rowAction">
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
                      <RemoveMeeting s={m} send={send} busy={busy} />
                    </article>
                  );
                })
            )}
          </>
        )}
      </main>
    </>
  );
}
function RemoveMeeting({
  s,
  send,
  busy,
}: {
  s: View;
  send: Send;
  busy: boolean;
}) {
  const label = s.admin
    ? "Delete meeting"
    : s.closed
      ? "Hide meeting"
      : "Leave meeting";
  async function remove() {
    const detail = s.admin
      ? "This permanently deletes the schedule, bookings and invitations for everyone. This cannot be undone."
      : s.closed
        ? "This hides the meeting from your dashboard. Your booking and attendance record stay in the queue."
        : "This removes the meeting from your dashboard and releases " +
          (s.number ? "your group's" : "your") +
          " booking and preferences. You can return using the original link.";
    if (!confirm(label + " - " + s.title + "?\n\n" + detail)) return;
    if (
      await send(s.admin ? "delete" : "leave", { id: s.id, closed: s.closed })
    )
      location.hash = "";
  }
  return (
    <button
      className="removeMeeting"
      disabled={busy}
      onClick={remove}
      aria-label={label + " - " + s.title}
    >
      {s.admin ? <Trash2 /> : <UserMinus />}
      {label}
    </button>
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
    if (
      await send(action, { ...fields, currentIndex: mine, paused: s.paused })
    ) {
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
      <div className="spread meetingActions">
        <a className="crumb" href="#">
          ← My meetings
        </a>
        <RemoveMeeting s={s} send={send} busy={busy} />
      </div>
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
        {s.venue && (
          <span>
            <MapPin />
            {s.venue}
          </span>
        )}
        {s.meet && (
          <a className="meet" href={s.meet} target="_blank" rel="noreferrer">
            <Video />
            Join Google Meet
          </a>
        )}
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
              <button
                disabled={busy || !s.closed}
                onClick={() => act("pause", {}, "")}
              >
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
          {!s.admin && s.group && (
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
                  (s.closed && r.owner
                    ? "Waiting"
                    : own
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
                          {r.owner && (
                            <small className="mobileOwner">{r.owner}</small>
                          )}
                        </td>
                        <td>{r.owner || "—"}</td>
                        <td>
                          <span className={"tag " + status}>
                            <i />
                            {queueLabel(status)}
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
                                    Absent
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
                                    Absent
                                  </button>
                                </>
                              )
                            ) : own ? (
                              "Yours"
                            ) : (
                              "—"
                            )
                          ) : s.closed || s.admin ? (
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
        {s.admin ? (
          <>
            {note && <p role="status">{note}</p>}
            {mine >= 0 && !s.closed && (
              <button
                disabled={busy}
                onClick={() => act("cancel", {}, "Booking cancelled.")}
              >
                Release my existing slot
              </button>
            )}
          </>
        ) : (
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
        )}
      </div>
    </>
  );
}

function CalendarArt() {
  return (
    <svg className="art" viewBox="0 0 260 158" aria-hidden="true">
      <ellipse cx="131" cy="140" rx="93" ry="7" fill="#dbe8fa" />
      <path
        d="M31 43v22m-11-11h22M218 17v16m-8-8h16"
        stroke="#f7ad28"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <circle cx="224" cy="89" r="7" fill="#f28b82" />
      <g transform="rotate(-6 124 82)">
        <rect
          x="54"
          y="27"
          width="139"
          height="105"
          rx="16"
          fill="white"
          stroke="#94baf9"
          strokeWidth="2"
        />
        <path d="M54 54V42q0-15 15-15h109q15 0 15 15v12" fill="#3478e6" />
        <path
          d="M87 18v18m72-18v18"
          stroke="#174ea6"
          strokeWidth="8"
          strokeLinecap="round"
        />
        {Array.from({ length: 12 }, (_, i) => (
          <rect
            key={i}
            x={71 + (i % 4) * 28}
            y={65 + Math.floor(i / 4) * 20}
            width="19"
            height="12"
            rx="4"
            fill={i === 1 ? "#fbbc04" : i === 4 ? "#f28b82" : "#dfeafb"}
          />
        ))}
      </g>
      <circle
        cx="185"
        cy="113"
        r="29"
        fill="#0b916e"
        stroke="#fff"
        strokeWidth="4"
      />
      <path
        d="m173 113 8 8 16-17"
        stroke="white"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
}
