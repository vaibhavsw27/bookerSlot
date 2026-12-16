"use client";
import { useEffect, useState } from "react";
import {
  CalendarDays,
  Clock3,
  MapPin,
  UserRound,
  Table2,
  CalendarCheck2,
  GraduationCap,
  Plus,
  ArrowRight,
  Copy,
  Check,
  ChevronDown,
  SlidersHorizontal,
  Bookmark,
  CheckCircle2,
  ArrowUpRight,
} from "lucide-react";
import {
  date,
  examples,
  range,
  reserve,
  slots,
  type Session,
  type Slot,
} from "./model";

const storage = "bookerSlot.preview.v1";
function read(): Session[] {
  const data = localStorage.getItem(storage);
  return data ? JSON.parse(data) : examples();
}
type Save = (s: Session) => void;
export default function Home() {
  const [all, setAll] = useState<Session[]>([]),
    [route, setRoute] = useState(""),
    [warning, warn] = useState("");
  useEffect(() => {
    function sync() {
      try {
        setAll(read());
      } catch {
        setAll(examples());
        warn("Browser storage unavailable. Changes will be temporary.");
      }
    }
    function navigate() {
      setRoute(location.hash.slice(1));
      window.scrollTo(0, 0);
    }
    navigate();
    sync();
    window.addEventListener("hashchange", navigate);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("hashchange", navigate);
      window.removeEventListener("storage", sync);
    };
  }, []);
  function save(s: Session) {
    const next = all.some((x) => x.id === s.id)
      ? all.map((x) => (x.id === s.id ? s : x))
      : [s, ...all];
    setAll(next);
    try {
      localStorage.setItem(storage, JSON.stringify(next));
    } catch {
      warn("Storage unavailable. Changes will be temporary.");
    }
  }
  const [view, id] = route.split("/"),
    admin = view === "ta" || view === "new",
    s = all.find((x) => x.id === (id || "circuits"));
  const nav = [
    ["schedule", "Schedule", Table2],
    ["bookings", "My bookings", CalendarCheck2],
    ["ta", "TA dashboard", GraduationCap],
  ] as const;
  return (
    <>
      <header>
        <div className="wrap navbar">
          <a className="brand" href="#schedule">
            <span>
              <CalendarCheck2 size={21} />
            </span>
            bookerSlot
          </a>
          <nav>
            {nav.map(([key, label, Icon]) => (
              <a
                key={key}
                aria-current={
                  (admin ? "ta" : view || "schedule") === key
                    ? "page"
                    : undefined
                }
                href={"#" + key + (key === "schedule" && id ? "/" + id : "")}
              >
                <Icon />
                {label}
              </a>
            ))}
          </nav>
          <a href="#profile" className="profile">
            <span>Local demo</span>
            <b>V</b>
          </a>
        </div>
      </header>
      <main className="wrap">
        {warning && <p role="alert">{warning}</p>}
        {!all.length ? (
          <p>Loading schedule…</p>
        ) : view === "profile" ? (
          <section className="panel form">
            <h1>Preview account</h1>
            <p>Aditi Sen · Student and TA preview</p>
            <p>
              All changes stay in this browser. Use fictional details only.
              Google sign-in and roster checks are not connected.
            </p>
            <a href="#schedule">Return to schedule →</a>
          </section>
        ) : view === "new" ? (
          <Create save={save} />
        ) : view === "bookings" || (view === "ta" && !id) ? (
          <Directory all={all} admin={admin} />
        ) : s ? (
          <Sheet key={route} s={s} save={save} admin={admin} all={all} />
        ) : (
          <p>
            This demo isn't in this browser.{" "}
            <a href="#schedule">Open sample schedule</a>
          </p>
        )}
      </main>
    </>
  );
}
function Directory({ all, admin }: { all: Session[]; admin: boolean }) {
  return (
    <>
      <div className="spread">
        <h1>{admin ? "TA dashboard" : "My bookings"}</h1>
        {admin && (
          <a className="primary button" href="#new">
            <Plus />
            New session
          </a>
        )}
      </div>
      <p>
        {admin
          ? "Manage sessions and run the demo queue."
          : "Review your times and preferences across demo sessions."}
      </p>
      {all.map((s) => {
        const mine = s.slots.find((r) => r.owner === "You");
        return (
          <a
            className="panel entry spread"
            key={s.id}
            href={"#" + (admin ? "ta" : "schedule") + "/" + s.id}
          >
            <div>
              <strong>
                {s.course} · {s.title}
              </strong>
              <p>
                {date(s.slots[0].time)} · {s.venue}
              </p>
            </div>
            <span className="flex">
              {admin
                ? s.rank
                  ? "Collecting preferences"
                  : s.slots.filter((r) => r.owner).length +
                    " / " +
                    s.slots.length +
                    " booked"
                : mine
                  ? range(mine, s.minutes)
                  : s.choices?.length
                    ? "Preferences saved"
                    : "Choose a time"}
              <ArrowRight />
            </span>
          </a>
        );
      })}
    </>
  );
}
function Create({ save }: { save: Save }) {
  return (
    <form
      className="panel form"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget),
          get = (k: string) => String(data.get(k) || "").trim();
        const id = crypto.randomUUID(),
          minutes = +get("minutes");
        save({
          id,
          course: get("course"),
          title: get("title"),
          venue: get("venue"),
          ta: get("ta"),
          minutes,
          slots: slots(get("start"), minutes, +get("count")),
          visible: data.has("visible"),
          rank: data.has("rank"),
          group: data.has("group") ? "pending" : undefined,
        });
        location.hash = "ta/" + id;
      }}
    >
      <a href="#ta">← TA dashboard</a>
      <h1>New demo session</h1>
      <p>
        Local preview · Only this browser can open created schedules. Use
        fictional details.
      </p>
      <div className="fields">
        {[
          ["course", "Course code", "ECE301"],
          ["title", "Demo title", "Circuits lab"],
          ["venue", "Location", "Room C102"],
          ["ta", "Teaching assistant", "TA name"],
        ].map(([name, label, hint]) => (
          <label key={name}>
            {label}
            <input required pattern=".*\S.*" name={name} placeholder={hint} />
          </label>
        ))}
        <label>
          First slot
          <input required type="datetime-local" name="start" />
        </label>
        <div className="flex">
          <label>
            Minutes
            <input
              required
              type="number"
              min="1"
              max="180"
              name="minutes"
              defaultValue="15"
            />
          </label>
          <label>
            Slots
            <input
              required
              type="number"
              min="1"
              max="300"
              name="count"
              defaultValue="12"
            />
          </label>
        </div>
      </div>
      <label>
        Student roster · preview only
        <textarea placeholder="One fictional email per line" rows={3} />
      </label>
      <small>
        Roster entries are discarded. Access checks arrive in phase 2.
      </small>
      <label>
        <input type="checkbox" name="visible" /> Show names to classmates
      </label>
      <label>
        <input type="checkbox" name="group" /> Book as groups
      </label>
      <label>
        <input type="checkbox" name="rank" /> Collect up to three ranked
        preferences
      </label>
      <button className="primary">
        Create session <ArrowRight />
      </button>
    </form>
  );
}
function Sheet({
  s,
  save,
  admin,
  all,
}: {
  s: Session;
  save: Save;
  admin: boolean;
  all: Session[];
}) {
  const [selected, pick] = useState<number | null>(null),
    [filter, setFilter] = useState("All slots"),
    [message, say] = useState(""),
    [choices, rank] = useState(s.choices || []);
  const mine = s.slots.findIndex((r) => r.owner === "You"),
    open = s.slots.filter((r) => !r.owner).length;
  const long = date(s.slots[0].time) !== date(s.slots.at(-1)!.time);
  const time = (i: number) =>
    (long ? date(s.slots[i].time) + " · " : "") + range(s.slots[i], s.minutes);
  const live = s.slots.findIndex((r) => r.status === "Live");
  const conflict = selected !== null && !!s.slots[selected]?.owner;
  useEffect(() => {
    if (conflict) {
      pick(null);
      say("That slot was just booked. Choose another time.");
    }
  }, [conflict]);
  const selectedTime =
    selected !== null && !conflict && !s.closed ? selected : null;
  function change(i: number, status: Slot["status"]) {
    if (!s.closed && !confirm("Start the queue and close booking changes?"))
      return;
    save({
      ...s,
      closed: true,
      slots: s.slots.map((r, j) => (j === i ? { ...r, status } : r)),
    });
  }
  function choose(i: number) {
    say("");
    if (!s.rank) {
      pick(selected === i ? null : i);
      return;
    }
    if (choices.includes(i)) rank(choices.filter((x) => x !== i));
    else if (choices.length < 3) rank([...choices, i]);
    else say("Remove a choice before adding another.");
  }
  function book(i: number | null) {
    const next = reserve(s, i);
    if (next === s)
      return say("That time is unavailable. Choose another slot.");
    save(next);
    pick(null);
    say(
      i === null
        ? "Booking cancelled."
        : mine < 0
          ? "Booking confirmed."
          : "Booking moved.",
    );
    setFilter("All slots");
  }
  if (!admin && s.group === "pending")
    return (
      <form
        className="panel form"
        onSubmit={(e) => {
          e.preventDefault();
          save({
            ...s,
            group: String(+new FormData(e.currentTarget).get("number")!),
          });
        }}
      >
        <h1>Join a group demo</h1>
        <label>
          Group number
          <input required name="number" type="number" min="1" max="999999" />
        </label>
        <button className="primary">See schedule</button>
      </form>
    );
  return (
    <>
      <div className="crumb">
        <a href={admin ? "#ta" : "#bookings"}>
          {admin ? "TA dashboard" : "My bookings"}
        </a>{" "}
        /{" "}
        <label className="switch">
          <select
            aria-label="Change demo"
            value={s.id}
            onChange={(e) =>
              (location.hash = (admin ? "ta/" : "schedule/") + e.target.value)
            }
          >
            {all.map((x) => (
              <option key={x.id} value={x.id}>
                {x.course}
              </option>
            ))}
          </select>
          <ChevronDown />
        </label>
      </div>
      <div className="spread">
        <h1>{s.title}</h1>
        {admin ? (
          <a className="button" href={"#schedule/" + s.id}>
            Student view <ArrowUpRight />
          </a>
        ) : (
          <span className="mode">
            <i />
            {s.paused
              ? "Queue paused"
              : s.closed
                ? "Demo queue"
                : s.rank
                  ? "Preferences open"
                  : open
                    ? "Bookings open"
                    : "Fully booked"}
          </span>
        )}
      </div>
      <div className="meta">
        <span>
          <CalendarDays />
          {date(s.slots[0].time)}
        </span>
        <span>
          <Clock3 />
          {s.minutes} min per demo
        </span>
        <span>
          <MapPin />
          {s.venue}
        </span>
        <span>
          <UserRound />
          {s.ta}
        </span>
      </div>
      <div className="panel sheet">
        <div className="spread toolbar">
          <div className="flex">
            <Table2 className="green" />
            <h2>{s.closed ? "Demo queue" : "Demo slots"}</h2>
            <small>
              {s.closed
                ? s.slots.length - open + " booked"
                : open + " of " + s.slots.length + " available"}
            </small>
          </div>
          {admin ? (
            <div className="flex">
              <button
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(
                      location.href.split("#")[0] + "#schedule/" + s.id,
                    );
                    say("Link copied. Preview works in this browser only.");
                  } catch {
                    say("Open Student view and copy its URL.");
                  }
                }}
              >
                <Copy />
                Copy link
              </button>
              {!s.rank && (
                <button onClick={() => save({ ...s, paused: !s.paused })}>
                  {s.paused ? "Resume" : "Pause queue"}
                </button>
              )}
            </div>
          ) : (
            !s.rank &&
            !s.closed && (
              <label className="switch control">
                <SlidersHorizontal />
                <select
                  aria-label="Filter slots"
                  value={filter}
                  onChange={(e) => setFilter(e.target.value)}
                >
                  {["All slots", "Available", "Booked", "My slot"].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
                <ChevronDown />
              </label>
            )
          )}
        </div>
        <div className="scroll">
          <table aria-label="Demo slots">
            <thead>
              <tr className="letters">
                <th></th>
                <th>A</th>
                <th>B</th>
                <th>C</th>
                <th>D</th>
              </tr>
              <tr>
                <th>1</th>
                <th>Time slot</th>
                <th>{s.group ? "Group" : "Student"}</th>
                <th>Status</th>
                <th>{admin ? "Queue" : "Booking"}</th>
              </tr>
            </thead>
            <tbody>
              {s.slots.map((row, i) => {
                const own = i === mine,
                  chosen = s.rank ? choices.includes(i) : selectedTime === i;
                if (
                  !admin &&
                  !s.closed &&
                  !s.rank &&
                  ((filter === "Available" && row.owner) ||
                    (filter === "Booked" && !row.owner) ||
                    (filter === "My slot" && !own))
                )
                  return null;
                const status =
                  row.status ||
                  (own
                    ? "Confirmed"
                    : row.owner
                      ? s.closed
                        ? "Waiting"
                        : "Booked"
                      : s.closed
                        ? "Closed"
                        : chosen
                          ? "Selected"
                          : "Available");
                const name = own
                  ? s.group
                    ? "Group " + s.group + " (you)"
                    : "You"
                  : row.owner
                    ? s.visible || admin
                      ? row.owner
                      : "Private"
                    : "—";
                return (
                  <tr key={i} className={chosen ? "chosen" : own ? "mine" : ""}>
                    <th scope="row">{i + 2}</th>
                    <td>{time(i)}</td>
                    <td>{name}</td>
                    <td>
                      <span className={"tag " + status}>
                        <i />
                        {status}
                      </span>
                    </td>
                    <td>
                      {admin ? (
                        row.owner ? (
                          row.status === "Live" ? (
                            <>
                              <button onClick={() => change(i, "Done")}>
                                Done
                              </button>{" "}
                              <button onClick={() => change(i, "Skipped")}>
                                Skip
                              </button>
                            </>
                          ) : row.status ? (
                            <button onClick={() => change(i, undefined)}>
                              Reopen
                            </button>
                          ) : (
                            <>
                              <button
                                disabled={s.paused || live !== -1}
                                onClick={() => change(i, "Live")}
                              >
                                Start
                              </button>{" "}
                              <button onClick={() => change(i, "Skipped")}>
                                Skip
                              </button>
                            </>
                          )
                        ) : (
                          "—"
                        )
                      ) : own ? (
                        <strong>✓ Yours</strong>
                      ) : row.owner || s.closed ? (
                        "—"
                      ) : (
                        <button
                          aria-pressed={chosen}
                          aria-label={
                            (chosen ? "Remove " : "Select ") + time(i)
                          }
                          onClick={() => choose(i)}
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
                );
              })}
            </tbody>
          </table>
          {!admin &&
            !s.closed &&
            ((filter === "My slot" && mine < 0) ||
              (filter === "Booked" && open === s.slots.length) ||
              (filter === "Available" && !open)) && (
              <p className="empty">
                No matching slots.{" "}
                <button onClick={() => setFilter("All slots")}>Show all</button>
              </p>
            )}
        </div>
        <div className="bar spread">
          <div className="flex">
            <span className="symbol">
              {mine >= 0 ? <CheckCircle2 /> : <Bookmark />}
            </span>
            <div aria-live="polite">
              <strong>
                {admin
                  ? s.rank
                    ? "Collecting preferences"
                    : "Manage the queue"
                  : s.rank
                    ? choices.length
                      ? choices.map(time).join(" → ")
                      : "Rank up to three times"
                    : selectedTime !== null
                      ? "Selected · " + time(selectedTime)
                      : mine >= 0
                        ? "Confirmed · " + time(mine)
                        : s.closed
                          ? "Booking closed"
                          : open
                            ? "Choose a time slot"
                            : "All slots are booked"}
              </strong>
              <small>
                {conflict
                  ? "This slot was just booked. Choose another time."
                  : message ||
                    (admin
                      ? s.rank
                        ? "Allocation is planned for the backend phase."
                        : "Starting or skipping closes booking changes."
                      : s.rank
                        ? "Choose in order. Select again to remove."
                        : s.closed
                          ? live >= 0
                            ? "In progress · " + time(live)
                            : "Check the queue above."
                          : selectedTime !== null
                            ? mine >= 0
                              ? "Your original time stays booked until you confirm."
                              : "This time is not reserved yet."
                            : mine >= 0
                              ? "Choose another time to move your booking."
                              : "Select an available time, then confirm.")}
              </small>
            </div>
          </div>
          {!admin &&
            !s.closed &&
            (s.rank ? (
              <button
                className="primary"
                disabled={!choices.length}
                onClick={() => {
                  save({ ...s, choices });
                  say("Preferences saved.");
                }}
              >
                Save preferences
              </button>
            ) : selectedTime === null && mine >= 0 ? (
              <button
                onClick={() => confirm("Release your time?") && book(null)}
              >
                Cancel booking
              </button>
            ) : (
              <button
                className="primary"
                disabled={selectedTime === null}
                onClick={() => book(selectedTime)}
              >
                <Check />
                {mine >= 0 ? "Confirm move" : "Confirm booking"}
              </button>
            ))}
        </div>
      </div>
    </>
  );
}
