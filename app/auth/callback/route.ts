import { NextRequest } from "next/server";
import { cookies } from "next/headers";
import {
  authClient,
  origin,
  trustedHost,
  destination,
  localMode,
  redirect,
  profile,
  clearSession,
} from "../server";

export async function GET(request: NextRequest) {
  if (localMode || request.headers.get("host") !== trustedHost)
    return new Response("Invalid callback host", { status: 403 });
  const jar = await cookies();
  const next = destination(jar.get("bs-return")?.value || "");
  jar.delete("bs-return");
  const code = request.nextUrl.searchParams.get("code");
  if (code && !request.nextUrl.searchParams.has("error")) {
    try {
      const client = await authClient();
      const { data, error } = await client.auth.exchangeCodeForSession(code);
      if (!error && profile(data.user)) return redirect(origin + "/" + next);
      if (data.session) await clearSession();
    } catch {}
  }
  return redirect(origin + "/?auth=failed" + next);
}
