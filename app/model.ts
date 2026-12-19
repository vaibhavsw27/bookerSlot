export type Slot = {
  time: string;
  owner?: string;
  status?: "Live" | "Done" | "Skipped";
  gap?: number;
};
export type Meeting = {
  id: string;
  title: string;
  course: string;
  venue: string;
  meet?: string;
  host: string;
  minutes: number;
  slots: Slot[];
  visible: boolean;
  group: boolean;
  rank: boolean;
  ended?: boolean;
  closed: boolean;
  paused: boolean;
  notice: string;
};
export type View = Meeting & {
  admin: boolean;
  choices: number[];
  number?: string;
  submitted: number;
};
export function check(
  ok: unknown,
  message = "Invalid session details.",
): asserts ok {
  if (!ok) throw new Error(message);
}
export function build(
  start: string,
  minutes: number,
  count: number,
  breaks: { after: number; length: number }[],
) {
  let t = Date.parse(start);
  check(
    Number.isFinite(t) &&
      Number.isInteger(minutes) &&
      minutes >= 1 &&
      minutes <= 180 &&
      Number.isInteger(count) &&
      count >= 1 &&
      count <= 300,
  );
  const gaps = new Map<number, number>();
  for (const { after, length } of breaks) {
    check(
      Number.isInteger(after) &&
        after >= 1 &&
        after < count &&
        Number.isInteger(length) &&
        length > 0 &&
        length <= 1440 &&
        !gaps.has(after),
      "Each break must follow a different slot before the last one.",
    );
    gaps.set(after, length);
  }
  return Array.from({ length: count }, (_, i) => {
    const gap = gaps.get(i + 1) || 0;
    const time = new Date(t).toISOString();
    t += (minutes + gap) * 60000;
    return { time, gap };
  });
}
export function reserve(s: Meeting, user: string, index: number | null) {
  check(!s.closed && !s.rank, "Booking changes are closed.");
  if (index !== null)
    check(
      Number.isInteger(index) && s.slots[index] && !s.slots[index].owner,
      "Slot unavailable. Your previous booking is unchanged.",
    );
  for (const row of s.slots) if (row.owner === user) delete row.owner;
  if (index !== null) s.slots[index].owner = user;
}
export const date = (t: string) =>
  new Date(t).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
export const clock = (t: string, offset = 0) =>
  new Date(Date.parse(t) + offset * 60000).toTimeString().slice(0, 5);
export const range = (r: Slot, m: number) =>
  clock(r.time) + " – " + clock(r.time, m);

export function validMeet(input: string) {
  try {
    const url = new URL(input);
    return (
      url.origin === "https://meet.google.com" &&
      !url.username &&
      !url.password &&
      url.pathname.length > 1
    );
  } catch {
    return false;
  }
}
export function queueLabel(status: string) {
  switch (status) {
    case "Waiting":
      return "In queue";
    case "Live":
      return "In progress";
    case "Skipped":
      return "Absent";
    default:
      return status;
  }
}
