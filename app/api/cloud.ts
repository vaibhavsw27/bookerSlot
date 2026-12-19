import type { SupabaseClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import type { profile } from "../auth/server";
import { validMeet } from "../model";

type Input = Record<string, unknown>;
const uuid = /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i;
function slot(index: unknown) {
  return typeof index === "number" &&
    Number.isInteger(index) &&
    index >= 0 &&
    index < 300
    ? index + 1
    : null;
}
function failure(error: string, status = 400) {
  return NextResponse.json({ error }, { status });
}
function mutation(d: Input, id: string | null): [string, Input] | undefined {
  const p_meeting = id;
  const p_group = d.number ? Number(d.number) : null;
  const p_slot = slot(d.index);
  const p_current_slot = slot(d.currentIndex);
  if (d.action === "create") {
    const {
      confirmed,
      title,
      venue,
      course,
      minutes,
      count,
      breaks,
      start,
      roster,
      visible,
      group,
      rank,
    } = d;
    const meet = String(d.meet ?? "").trim();
    if (meet && !validMeet(meet)) return;
    return [
      "publish_meeting",
      {
        sheet: {
          confirmed,
          title,
          venue,
          course,
          meet,
          minutes,
          count,
          breaks,
          start,
          roster,
          visible,
          group,
          rank,
        },
      },
    ];
  }
  if (!id) return;
  switch (d.action) {
    case "book":
    case "cancel":
      return [
        "change_booking",
        {
          p_meeting,
          p_action:
            d.action === "cancel" ? "cancel" : p_current_slot ? "move" : "book",
          p_slot,
          p_current_slot,
          p_group,
        },
      ];
    case "rank":
      if (Array.isArray(d.choices))
        return [
          "save_preferences",
          { p_meeting, p_slots: d.choices.map(slot), p_group },
        ];
      return;
    case "announce":
      return ["set_announcement", { p_meeting, p_message: d.notice }];
    case "queue": {
      const actions = new Map([
        ["Live", "started"],
        ["Done", "completed"],
        ["Skipped", "absent"],
        ["Waiting", "reopened"],
      ]);
      const p_action = actions.get(String(d.status));
      if (p_action) return ["manage_queue", { p_meeting, p_slot, p_action }];
      return;
    }
    case "pause":
      return [
        "manage_queue",
        { p_meeting, p_action: d.paused ? "resumed" : "paused" },
      ];
    case "leave":
      return ["leave_meeting", { p_meeting, p_closed: d.closed }];
    case "end":
      return ["end_session", { p_meeting }];
    case "delete":
      return ["delete_meeting", { p_meeting }];
  }
}
export async function cloudRequest(
  client: SupabaseClient,
  identity: NonNullable<ReturnType<typeof profile>>,
  d: Input,
) {
  let id = typeof d.id === "string" && uuid.test(d.id) ? d.id : null;
  let created = "";
  let saved = false;
  try {
    if (d.action !== "state") {
      const op = mutation(d, id);
      if (!op) return failure("Check your meeting details and try again.");
      const { data, error } = await client.rpc(...op);
      if (error) {
        if (error.code === "P0001")
          return failure(
            error.message
              .replace(/Meeting/g, "Session")
              .replace(/meeting/g, "session"),
            409,
          );
        if (error.code === "23505")
          return failure(
            "That booking conflicts with another booking. Refresh your sheet.",
            409,
          );
        if (!error.code) throw error;
        return failure(
          "Unable to save. Check the sheet details and refresh.",
          400,
        );
      }
      saved = true;
      if (d.action === "create") id = created = data;
      if (d.action === "delete" || d.action === "leave") id = null;
    }
    const { data: meetings, error } = await client.rpc("get_schedules", {
      p_meeting: id,
    });
    if (error || !Array.isArray(meetings)) throw error;
    return NextResponse.json(
      { user: identity.email, identity, created, meetings, local: false },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch {
    return failure(
      saved
        ? "Saved. Refresh My sessions to see your changes."
        : "Connection interrupted. Check My sessions before retrying.",
      503,
    );
  }
}
