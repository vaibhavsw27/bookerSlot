import test from "node:test";
import assert from "node:assert/strict";
import { build, reserve } from "../app/model.ts";
const meeting = () => ({
  slots: build("2027-01-01T10:00Z", 15, 12, [
    { after: 4, length: 30 },
    { after: 10, length: 5 },
  ]),
});
test("breaks shift later times without consuming slots", () => {
  const { slots } = meeting();
  assert.equal(slots.length, 12);
  assert.equal(slots[4].time.slice(11, 16), "11:30");
  assert.equal(slots[10].time.slice(11, 16), "13:05");
});
test("break must be between slots", () =>
  assert.throws(() => build("2027-01-01", 15, 10, [{ after: 10, length: 5 }])));
test("move only releases the old time after checking availability", () => {
  const m = meeting();
  reserve(m, "host", 3);
  reserve(m, "student", 1);
  assert.throws(() => reserve(m, "host", 1));
  assert.equal(m.slots[3].owner, "host");
  reserve(m, "host", 10);
  assert.equal(m.slots[3].owner, undefined);
  assert.equal(m.slots[3].gap, 30);
  assert.equal(m.slots[10].owner, "host");
});
test("cancel leaves breaks in place", () => {
  const m = meeting();
  reserve(m, "a", 3);
  reserve(m, "a", null);
  assert.equal(m.slots[3].owner, undefined);
  assert.equal(m.slots[3].gap, 30);
});
test("closed meetings lock bookings", () =>
  assert.throws(() => reserve({ ...meeting(), closed: true }, "a", 2)));
test("ranked meetings collect choices only", () =>
  assert.throws(() => reserve({ ...meeting(), rank: true }, "a", 2)));
