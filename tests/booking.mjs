import test from "node:test";
import assert from "node:assert/strict";
import { reserve, examples, range } from "../app/model.ts";
const [session, ranked] = examples();
const booked = reserve(session, 1);
test("15 minute intervals", () =>
  assert.equal(range(session.slots[1], 15), "10:15 – 10:30"));
test("book and move exactly once", () => {
  const moved = reserve(booked, 4);
  assert.equal(moved.slots.filter((x) => x.owner === "You").length, 1);
  assert.equal(moved.slots[1].owner, undefined);
  assert.equal(moved.slots[4].owner, "You");
});
test("occupied time preserves original", () =>
  assert.equal(reserve(booked, 0), booked));
test("cancel releases time", () =>
  assert.equal(reserve(booked, null).slots[1].owner, undefined));
test("queue lock", () => {
  const closed = { ...booked, closed: true };
  assert.equal(reserve(closed, null), closed);
  assert.equal(reserve(closed, 4), closed);
});
test("ranked demo blocks direct booking", () =>
  assert.equal(reserve(ranked, 0), ranked));
