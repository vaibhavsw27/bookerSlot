"use client";
import { useState, useEffect, useRef, Fragment } from "react";
import {
  CalendarCheck2,
  CalendarDays,
  Clock3,
  MapPin,
  UserRound,
  Plus,
  Share2,
  CircleStop,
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
function LoadingScreen({ message }: { message: string }) {
  return (
    <main className="loadingScreen" role="status" aria-live="polite">
      <div className="loadingIcon" aria-hidden="true">
        <CalendarCheck2 />
      </div>
      <strong>BookerSlot</strong>
      <p>{message}</p>
      <div className="loadingTrack" aria-hidden="true">
        <span />
      </div>
    </main>
  );
}
export default function Home() {
  const [leaving, setLeaving] = useState(false);
  const [loadingRoute, setLoadingRoute] = useState("");
  const [period, setPeriod] = useState("All sessions");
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
        setPeriod("All sessions");
        location.hash = "";
      }
      if (result.created) {
        setFilterBy("All");
        setPeriod("All sessions");
      }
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
      const target = location.hash.slice(1);
      go(target);
      warn("");
      window.scrollTo(0, 0);
      setLoadingRoute(target);
      void send("state").finally(() => {
        if (location.hash.slice(1) === target) setLoadingRoute("");
      });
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
    function restore() {
      setLeaving(false);
    }
    window.addEventListener("pageshow", restore);
    return () => {
      window.removeEventListener("hashchange", navigate);
      window.removeEventListener("pageshow", restore);
    };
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
  if (!data) {
    if (error)
      return (
        <main className="loadingScreen">
          {alert}
          <button onClick={() => location.reload()}>Try again</button>
        </main>
      );
    return (
      <LoadingScreen
        message={
          route && route !== "new"
            ? "Opening your session..."
            : "Loading your sessions..."
        }
      />
    );
  }
  if (!data.user && !data.local) {
    const invited = route && route !== "new";
    return (
      <main className="intro">
        <div className="introTop">
          <Brand />
          <span>Created by Vaibhav</span>
        </div>
        <div className="introHero">
          <form
            method="post"
            action="/auth/google"
            onSubmit={(e) => {
              if (leaving) e.preventDefault();
              else setLeaving(true);
            }}
          >
            <input type="hidden" name="meeting" value={route} />
            <h1>
              {invited ? (
                <>
                  You have a <em>session link.</em>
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
              <button className="googleSign" aria-busy={leaving}>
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
                {leaving ? "Opening Google..." : "Continue with Google"}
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
              ? "Sign in to view this session."
              : "Sign in to see your sessions."}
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
  const filtered = data.meetings
    .filter((m) => period === "All sessions" || period === phase(m))
    .filter(
      (m) =>
        filterBy === "All" || (filterBy === "Hosting" ? m.admin : !m.admin),
    );
  const s = data.meetings.find((m) => m.id === route);
  return (
    <>
      <header>
        <div className="wrap navbar">
          <Brand />
          <nav>
            <a href="#" aria-current={!route ? "page" : undefined}>
              My sessions
            </a>
            <a href="#new" aria-current={route === "new" ? "page" : undefined}>
              Schedule a session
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
      <main key={route} className="wrap routeView">
        {alert}
        {route === "new" ? (
          <Create local={data.local} send={send} busy={busy} />
        ) : route ? (
          s ? (
            <Schedule key={s.id + data.user} s={s} send={send} busy={busy} />
          ) : loadingRoute === route ? (
            <p className="sessionPending" role="status">
              Opening your session...
            </p>
          ) : (
            <section className="panel form">
              <h2>Session unavailable</h2>Check the link or ask the host to
              invite your {data.local ? "user ID" : "Google email address"}.
              <a href="#">← My sessions</a>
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
                <h1>My sessions</h1>
              </div>
              <a href="#new" className="primary button">
                <Plus />
                Schedule a session
              </a>
            </div>
            {data.meetings.length > 0 && (
              <div
                className="meetingFilters"
                role="group"
                aria-label="Filter sessions"
              >
                <select
                  aria-label="Session status"
                  value={period}
                  onChange={(e) => setPeriod(e.target.value)}
                >
                  {["All sessions", "Upcoming", "Ongoing", "Past"].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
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
            {filtered
              .filter((m) => !m.ended)
              .map((m) => (
                <Notice key={m.id} s={m} />
              ))}
            {!filtered.length ? (
              <section className="panel blank">
                <CalendarArt />
                <h2>
                  {period !== "All sessions"
                    ? "No " + period.toLowerCase() + " sessions"
                    : filterBy === "All"
                      ? "Your calendar is clear"
                      : filterBy === "Hosting"
                        ? "You are not hosting any sessions"
                        : "No invitations yet"}
                </h2>
                <p>
                  Host office hours or a demo, or open a session link from your
                  instructor.
                </p>
              </section>
            ) : (
              [...filtered]
                .sort(
                  (a, b) =>
                    Number(!!a.ended) - Number(!!b.ended) ||
                    (a.ended ? -1 : 1) *
                      (Date.parse(a.slots[0].time) -
                        Date.parse(b.slots[0].time)),
                )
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
                              {phase(m)}
                              {" / "}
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
                          {m.ended
                            ? "View history"
                            : mine
                              ? "Confirmed · " + range(mine, m.minutes)
                              : m.closed
                                ? "View queue"
                                : m.choices.length
                                  ? "Preferences saved"
                                  : m.admin
                                    ? "Manage session"
                                    : "Choose a time"}
                          <ArrowRight />
                        </span>
                      </a>
                      <RemoveMeeting
                        key={String(m.ended) + String(m.closed)}
                        s={m}
                        send={send}
                        busy={busy}
                      />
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
  const [asking, setAsking] = useState(false);
  const end = s.admin && !s.ended;
  const label = end
    ? "End session"
    : s.admin
      ? "Delete session"
      : s.closed
        ? "Hide session"
        : "Leave session";
  const detail = end
    ? "Booking and queue changes will stop. You and your students can still view your respective records in Past sessions."
    : s.admin
      ? "This permanently deletes the session, bookings and attendance for everyone. This cannot be undone."
      : s.closed
        ? "This hides the session from your dashboard. Your booking and attendance are kept."
        : "This releases your booking and preferences and removes the session from your dashboard.";
  return (
    <>
      <button
        className={end ? "endSession" : "removeMeeting"}
        disabled={busy}
        onClick={() => setAsking(true)}
        aria-label={label + " - " + s.title}
      >
        {end ? <CircleStop /> : s.admin ? <Trash2 /> : <UserMinus />}
        {label}
      </button>
      {asking && (
        <ConfirmBox
          title={label + "?"}
          subject={s.title}
          detail={detail}
          label={label}
          close={() => setAsking(false)}
          accept={async () => {
            if (
              (await send(end ? "end" : s.admin ? "delete" : "leave", {
                id: s.id,
                closed: s.closed,
              })) &&
              !end
            )
              location.hash = "";
          }}
        />
      )}
    </>
  );
}
function phase(s: View) {
  return s.ended ? "Past" : s.closed ? "Ongoing" : "Upcoming";
}
type Confirmation = {
  title: string;
  subject?: string;
  detail: string;
  label: string;
  accept: () => void;
};
function ConfirmBox({
  title,
  subject,
  detail,
  label,
  accept,
  close,
}: Confirmation & { close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      className="confirmBox"
      ref={ref}
      aria-label={title}
      onCancel={close}
    >
      <h2>{title}</h2>
      {subject && <strong>{subject}</strong>}
      <p>{detail}</p>
      <div>
        <button onClick={close}>Go back</button>
        <button
          className={label === "Delete session" ? "destructive" : "primary"}
          onClick={() => {
            close();
            accept();
          }}
        >
          {label}
        </button>
      </div>
    </dialog>
  );
}
function ShareButton({ link }: { link: string }) {
  const [state, setState] = useState("Share");
  useEffect(() => {
    if (state === "Copied") {
      const t = setTimeout(() => setState("Share"), 3000);
      return () => clearTimeout(t);
    }
  }, [state]);
  return (
    <div className="shareSession">
      <button
        aria-live="polite"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(link);
            setState("Copied");
          } catch {
            setState("manual");
          }
        }}
      >
        <Share2 />
        {state === "Copied" ? "Link copied" : "Share"}
      </button>
      {state === "manual" && (
        <input
          aria-label="Copy session link"
          readOnly
          value={link}
          autoFocus
          onFocus={(e) => e.target.select()}
        />
      )}
    </div>
  );
}
function History({ s }: { s: View }) {
  const rows = s.slots.filter((r) => r.owner && (s.admin || r.owner === "You"));
  return (
    <section className="panel history">
      <h2>{s.admin ? "Session history" : "Your session history"}</h2>
      {s.rank ? (
        <p>
          {s.admin
            ? s.submitted + " preference lists submitted"
            : s.choices.length
              ? "Your ranked times in order of preference"
              : "No preferences submitted."}
        </p>
      ) : (
        !rows.length && (
          <p>
            {s.admin
              ? "No slots were booked."
              : "You had no booking for this session."}
          </p>
        )
      )}
      {!s.admin && s.rank && (
        <ol>
          {s.choices.map((i) => (
            <li key={i}>
              {date(s.slots[i].time)} / {range(s.slots[i], s.minutes)}
            </li>
          ))}
        </ol>
      )}
      {rows.map((r) => (
        <div className="historyRow" key={r.time}>
          <strong>{r.owner}</strong>
          <span>
            {date(r.time)} / {range(r, s.minutes)}
          </span>
          <span className={"tag " + (r.status || "")}>
            {r.status ? queueLabel(r.status) : "Attendance not recorded"}
          </span>
        </div>
      ))}
    </section>
  );
}
function Schedule({ s, send, busy }: { s: View; send: Send; busy: boolean }) {
  const [question, ask] = useState<Confirmation | null>(null);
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
    const run = () => act("queue", { index, status }, "Queue updated.");
    if (s.closed) void run();
    else
      ask({
        title: "Begin the queue?",
        subject: full(index),
        detail:
          (status === "Skipped"
            ? "This marks the slot absent and closes"
            : "This starts the slot and closes") +
          " booking changes for everyone.",
        label: status === "Skipped" ? "Mark absent" : "Begin queue",
        accept: run,
      });
  }
  function cancelBooking() {
    ask({
      title: "Cancel your booking?",
      subject: full(mine),
      detail: "This will make the slot available to others.",
      label: "Cancel booking",
      accept: () => act("cancel", {}, "Booking cancelled."),
    });
  }
  return (
    <>
      {question && !s.ended && (
        <ConfirmBox {...question} close={() => ask(null)} />
      )}
      <div className="spread meetingActions">
        <a className="crumb" href="#">
          ← My sessions
        </a>
        <RemoveMeeting
          key={String(s.ended) + String(s.closed)}
          s={s}
          send={send}
          busy={busy}
        />
      </div>
      <div className="spread">
        <h1>
          {s.course && s.course + " · "}
          {s.title}
        </h1>
        <span className="mode">
          <i />
          {s.ended
            ? "Session ended"
            : s.paused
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
        {s.meet && !s.ended && (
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
      {s.ended ? (
        <History s={s} />
      ) : (
        <>
          <Notice s={s} />
          {s.admin && (
            <section className="panel host">
              <div className="spread">
                <ShareButton link={link} />
                <button
                  onClick={() => {
                    write(s.notice);
                    edit(!editing);
                  }}
                >
                  <Megaphone />
                  {editing
                    ? "Close"
                    : s.notice
                      ? "Edit announcement"
                      : "Announce"}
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
                    placeholder="Write an update for everyone in this session"
                    value={draft}
                    onChange={(e) => write(e.target.value)}
                  />
                  <div className="flex">
                    <button
                      className="primary"
                      disabled={busy || !draft.trim()}
                    >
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
              <table aria-label="Session schedule">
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
                                      <button
                                        onClick={() => queue(i, "Skipped")}
                                      >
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
                                          s.slots.some(
                                            (x) => x.status === "Live",
                                          )
                                        }
                                        onClick={() => queue(i, "Live")}
                                      >
                                        Start
                                      </button>
                                      <button
                                        onClick={() => queue(i, "Skipped")}
                                      >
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
                                      setChoices(
                                        choices.filter((x) => x !== i),
                                      );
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
                  <button disabled={busy} onClick={cancelBooking}>
                    Release my existing slot
                  </button>
                )}
              </>
            ) : (
              <div className="bar spread">
                <div aria-live="polite">
                  <strong>
                    {s.rank
                      ? choices.map(full).join(" → ") ||
                        "Rank up to three times"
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
                    <button disabled={busy} onClick={cancelBooking}>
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
      )}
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
