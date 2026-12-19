import { useState, Fragment } from "react";
import {
  ArrowRight,
  ArrowLeft,
  CalendarDays,
  Video,
  Users,
  Coffee,
  Trash2,
  Check,
  Clock3,
  Send,
  MapPin,
  Settings2,
} from "lucide-react";
import { date, clock, range, build, validMeet } from "./model";

type Draft = {
  title: string;
  course: string;
  venue: string;
  meet: string;
  roster: string;
  start: string;
  minutes: number;
  count: number;
  visible: boolean;
  group: boolean;
  rank: boolean;
};
type Props = {
  local: boolean;
  send: (action: string, fields: Record<string, unknown>) => Promise<boolean>;
  busy: boolean;
};
export default function Create({ send, busy, local }: Props) {
  const [draft, setDraft] = useState<Draft>(),
    [gaps, setGaps] = useState<Record<number, number>>({}),
    [error, setError] = useState("");
  function review(form: HTMLFormElement) {
    const f = new FormData(form);
    const read = (key: string) => String(f.get(key) || "").trim();
    const title = read("title"),
      venue = read("venue"),
      meet = read("meet"),
      count = +read("count");
    if (!title) return setError("Give this session a title.");
    if (!venue && !meet) return setError("Add a room or a Google Meet link.");
    if (meet && !validMeet(meet))
      return setError(
        "Use a Google Meet link beginning with https://meet.google.com/",
      );
    const roster = [
      ...new Set(
        read("roster")
          .toLowerCase()
          .split(/[,\s]+/)
          .filter(Boolean),
      ),
    ].join("\n");
    setGaps(
      Object.fromEntries(Object.entries(gaps).filter(([k]) => +k < count)),
    );
    setDraft({
      title,
      venue,
      meet,
      roster,
      count,
      course: read("course"),
      start: new Date(read("day") + "T" + read("time")).toISOString(),
      minutes: +read("minutes"),
      visible: f.has("visible"),
      group: f.has("group"),
      rank: f.has("rank"),
    });
    setError("");
    window.scrollTo(0, 0);
  }
  const breaks = Object.entries(gaps).map(([key, length]) => ({
    after: +key,
    length,
  }));
  const rows = draft
    ? build(draft.start, draft.minutes, draft.count, breaks)
    : [];
  const last = rows.at(-1);
  const end =
    last && draft
      ? new Date(Date.parse(last.time) + draft.minutes * 60000).toISOString()
      : "";
  const total = breaks.reduce((sum, b) => sum + b.length, 0);
  function change(after: number, length: number) {
    const next = { ...gaps };
    if (!length) delete next[after];
    else next[after] = length;
    setGaps(next);
  }
  return (
    <div className="composer">
      <div className="spread heading">
        <h1>{draft ? "Review your schedule" : "Schedule a session"}</h1>
        <div className="steps">
          <span className="current">
            <b>{draft ? <Check /> : 1}</b>Details
          </span>
          <ArrowRight />
          <span className={draft ? "current" : ""}>
            <b>2</b>Review & publish
          </span>
        </div>
      </div>
      <form
        hidden={!!draft}
        className="panel form editor"
        onSubmit={(e) => {
          e.preventDefault();
          review(e.currentTarget);
        }}
      >
        <section>
          <h2>
            <CalendarDays />
            Session details
          </h2>
          <div className="fields titleFields">
            <label>
              Session title
              <input
                autoFocus
                required
                name="title"
                maxLength={100}
                placeholder="e.g. Circuit design presentations"
              />
            </label>
            <label>
              Course code <small>(optional)</small>
              <input name="course" maxLength={100} placeholder="ECE301" />
            </label>
          </div>
          <div className="fields">
            <label>
              Room or location
              <input
                name="venue"
                maxLength={250}
                placeholder="Building and room number"
              />
            </label>
            <label>
              <Video /> Google Meet link
              <input
                type="url"
                name="meet"
                maxLength={500}
                placeholder="https://meet.google.com/abc-defg-hij"
              />
            </label>
          </div>
          <small>
            Include a room, a Meet link, or both. Everyone in the session can
            see them.
          </small>
        </section>
        <section>
          <h2>
            <Clock3 />
            Date and time
          </h2>
          <div className="timing">
            <label>
              Date
              <input required name="day" type="date" />
            </label>
            <label>
              Start time
              <input required name="time" type="time" defaultValue="10:00" />
            </label>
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
          <small>
            Times use your device’s time zone. You can add breaks on the next
            screen.
          </small>
        </section>
        <section>
          <h2>
            <Users />
            Who can book?
          </h2>
          <label>
            {local ? "Invite user IDs" : "Invite by Google account email"}{" "}
            <small>· One per line</small>
            <textarea
              name="roster"
              maxLength={10000}
              rows={3}
              placeholder={
                local
                  ? "student1\nstudent2"
                  : "alex@example.edu\nsam@example.edu"
              }
            />
          </label>
          <small>Leave blank to let anyone signed in with the link join.</small>
          <details>
            <summary>
              <Settings2 />
              Booking options
            </summary>
            <label>
              <input type="checkbox" name="visible" /> Show participant{" "}
              {local ? "IDs" : "email addresses"} to attendees
            </label>
            <label>
              <input type="checkbox" name="group" /> One booking per group
            </label>
            <label>
              <input type="checkbox" name="rank" /> Collect ranked preferences
              only (allocation pending)
            </label>
          </details>
        </section>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <footer className="spread">
          <a href="#">Cancel</a>
          <button className="primary">
            Review schedule <ArrowRight />
          </button>
        </footer>
      </form>
      {draft && last && (
        <div className="review">
          <section className="panel sheet">
            <div className="toolbar spread">
              <h2>
                <CalendarDays />
                {date(draft.start)}
              </h2>
              <small>
                {draft.count} slots · {draft.minutes} min each
              </small>
            </div>
            <div className="scroll">
              <table aria-label="Schedule preview">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Start</th>
                    <th>End</th>
                    <th>After slot</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, i) => {
                    const n = i + 1,
                      gap = gaps[n];
                    return (
                      <Fragment key={n}>
                        <tr>
                          <th scope="row">{n}</th>
                          <td>
                            {date(row.time) !== date(draft.start) && (
                              <small>
                                {date(row.time)}
                                <br />
                              </small>
                            )}
                            {clock(row.time)}
                          </td>
                          <td>{clock(row.time, draft.minutes)}</td>
                          <td>
                            {n === rows.length ? (
                              "Finish"
                            ) : gap ? (
                              <button
                                aria-label={"Remove break after slot " + n}
                                onClick={() => change(n, 0)}
                              >
                                <Trash2 />
                                Remove
                              </button>
                            ) : (
                              <button
                                aria-label={"Add break after slot " + n}
                                onClick={() => change(n, 15)}
                              >
                                <Coffee />
                                Add break
                              </button>
                            )}
                          </td>
                        </tr>
                        {gap > 0 && (
                          <tr className="gap">
                            <th>
                              <Coffee />
                            </th>
                            <td colSpan={3}>
                              <div className="spread">
                                <strong>
                                  Break · {clock(row.time, draft.minutes)} –{" "}
                                  {clock(row.time, draft.minutes + gap)}
                                </strong>
                                <label>
                                  <input
                                    type="number"
                                    min="1"
                                    max="1440"
                                    aria-label={"Break minutes after slot " + n}
                                    defaultValue={gap}
                                    onChange={(e) => {
                                      const el = e.currentTarget;
                                      if (el.value && el.validity.valid)
                                        change(n, +el.value);
                                    }}
                                    onBlur={(e) => {
                                      const el = e.currentTarget;
                                      if (el.value && el.validity.valid)
                                        change(n, +el.value);
                                      else el.value = String(gap);
                                    }}
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter")
                                        e.currentTarget.blur();
                                    }}
                                  />{" "}
                                  min
                                </label>
                              </div>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
          <section className="panel summary">
            <span className="draft">Private draft</span>
            <h2>
              {draft.course && draft.course + " · "}
              {draft.title}
            </h2>
            <p>
              <Clock3 />
              {clock(draft.start)} – {clock(end)}{" "}
              {date(end) !== date(draft.start) && date(end)}
            </p>
            <p>
              <Coffee />
              {total ? total + " min of breaks" : "No breaks yet"}
            </p>
            {draft.venue && (
              <p>
                <MapPin />
                {draft.venue}
              </p>
            )}
            {draft.meet && (
              <a
                className="meet"
                href={draft.meet}
                target="_blank"
                rel="noreferrer"
              >
                <Video />
                Check Meet link
              </a>
            )}
            <p>
              <Users />
              {draft.roster
                ? draft.roster.split("\n").join(", ")
                : "Anyone signed in with the link"}
            </p>
            <small>
              {draft.group ? "Groups" : "Individuals"} ·{" "}
              {draft.rank ? "Ranked preferences" : "First come, first served"} ·{" "}
              {draft.visible
                ? local
                  ? "Visible IDs"
                  : "Visible emails"
                : local
                  ? "Private IDs"
                  : "Private emails"}
            </small>
            <hr />
            <p>
              Publishing opens {draft.rank ? "preferences" : "booking"} and
              creates a shareable link. Invitations appear in My sessions. No
              email is sent.
            </p>
            <button
              className="primary"
              disabled={busy}
              onClick={() =>
                send("create", { ...draft, breaks, confirmed: true })
              }
            >
              <Send />
              {busy ? "Publishing…" : "Confirm & publish"}
            </button>
            <button
              disabled={busy}
              onClick={() => {
                setDraft(undefined);
                window.scrollTo(0, 0);
              }}
            >
              <ArrowLeft />
              Edit details
            </button>
          </section>
        </div>
      )}
    </div>
  );
}
