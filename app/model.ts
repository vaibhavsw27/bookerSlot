export type Slot = {
  time: string;
  owner?: string;
  status?: "Live" | "Done" | "Skipped";
};
export type Session = {
  id: string;
  course: string;
  title: string;
  venue: string;
  ta: string;
  minutes: number;
  slots: Slot[];
  paused?: boolean;
  closed?: boolean;
  visible: boolean;
  group?: string;
  rank?: boolean;
  choices?: number[];
};
export function slots(start: string, minutes: number, count: number): Slot[] {
  const d = new Date(start);
  return Array.from({ length: count }, (_, i) => ({
    time: new Date(+d + 60000 * minutes * i).toISOString(),
  }));
}
export function examples(): Session[] {
  const rows = slots("2027-01-18T10:00", 15, 16);
  const names = [
    "Aarav Singh",
    "Riya Shah",
    "Dev Rao",
    "Isha Kapoor",
    "Kabir Jain",
    "Ananya Roy",
  ];
  [0, 2, 3, 6, 8, 11].forEach((n, i) => (rows[n].owner = names[i]));
  return [
    {
      id: "circuits",
      course: "ECE301",
      title: "Analog Circuits · Lab 3",
      venue: "Electronics Lab, C102",
      ta: "Rahul Sharma",
      minutes: 15,
      slots: rows,
      visible: true,
    },
    {
      id: "signals",
      course: "ECE202",
      title: "Signals and Systems · Assignment 2",
      venue: "Room B204",
      ta: "Meera Das",
      minutes: 20,
      slots: slots("2027-01-20T14:00", 20, 8),
      visible: false,
      rank: true,
    },
  ];
}
export const date = (t: string) =>
  new Date(t).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
const clock = (d: Date) => d.toTimeString().slice(0, 5);
export function range(row: Slot, m: number) {
  const d = new Date(row.time);
  return clock(d) + " – " + clock(new Date(+d + m * 60000));
}
export function reserve(s: Session, index: number | null): Session {
  if (
    s.closed ||
    s.rank ||
    (index !== null && (!s.slots[index] || s.slots[index].owner))
  )
    return s;
  return {
    ...s,
    slots: s.slots.map((row, i) =>
      i === index
        ? { ...row, owner: "You" }
        : row.owner === "You"
          ? { time: row.time }
          : row,
    ),
  };
}
