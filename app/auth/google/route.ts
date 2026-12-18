import { NextRequest } from "next/server";
import {
  authClient,
  origin,
  trustedHost,
  secure,
  destination,
  localMode,
  redirect,
} from "../server";
import { cookies } from "next/headers";

export async function POST(request: NextRequest) {
  if (
    localMode ||
    request.headers.get("origin") !== origin ||
    request.headers.get("host") !== trustedHost
  )
    return new Response("Open BookerSlot at " + origin, { status: 403 });
  try {
    const form = await request.formData();
    const next = destination(String(form.get("meeting") || ""));
    const jar = await cookies();
    jar.set("bs-return", next.slice(1), {
      httpOnly: true,
      secure,
      sameSite: "lax",
      maxAge: 600,
      path: "/",
    });
    const client = await authClient();
    const { data, error } = await client.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: origin + "/auth/callback",
        queryParams: { prompt: "select_account" },
        skipBrowserRedirect: true,
      },
    });
    if (!error && data.url) return redirect(data.url);
  } catch {}
  return redirect(origin + "/?auth=configuration");
}
