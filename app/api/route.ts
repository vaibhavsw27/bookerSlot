import {
  authClient,
  profile,
  localMode,
  clearSession,
  origin,
  trustedHost,
} from "../auth/server";
import { NextRequest, NextResponse } from "next/server";
import { cloudRequest } from "./cloud";
export const runtime = "nodejs";
export async function POST(req: NextRequest) {
  const host = req.headers.get("host");
  const validHost = localMode
    ? /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host || "")
    : host === trustedHost;
  const expectedOrigin = localMode ? "http://" + host : origin;
  if (
    !validHost ||
    req.headers.get("origin") !== expectedOrigin ||
    req.headers.get("content-type") !== "application/json"
  )
    return NextResponse.json(
      { error: "Invalid request origin or content type." },
      { status: 403 },
    );
  const d = await req.json();

  const action = d.action;

  if (!localMode) {
    const guest = () =>
      NextResponse.json(
        { user: "", meetings: [], created: "", local: false },
        { headers: { "Cache-Control": "private, no-store" } },
      );
    if (action === "login")
      return NextResponse.json(
        { error: "Use Google to sign in." },
        { status: 403 },
      );
    if (action === "logout") {
      try {
        const client = await authClient();
        await client.auth.signOut({ scope: "local" });
      } catch {}
      await clearSession();
      return guest();
    }
    if (!req.cookies.getAll().some((c) => /^bs-google(?:\.\d+)?$/.test(c.name)))
      return guest();
    try {
      const client = await authClient();
      const { data, error } = await client.auth.getUser();
      if (
        error &&
        (!error.status || error.status >= 500 || error.status === 429)
      )
        throw error;
      const identity = profile(data.user);
      if (!identity) {
        await clearSession();
        return guest();
      }
      return cloudRequest(client, identity, d);
    } catch {
      return NextResponse.json(
        {
          error:
            "Could not verify your Google session. Check your connection and retry.",
        },
        { status: 503 },
      );
    }
  }
  const { localRequest } = await import("./local");
  return localRequest(req, d);
}
