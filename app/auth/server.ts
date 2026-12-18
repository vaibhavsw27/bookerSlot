import { createServerClient } from "@supabase/ssr";
import type { User } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export const localMode =
  process.env.NODE_ENV === "development" &&
  process.env.BOOKERSLOT_LOCAL === "1";
// Pin callback destinations to deployment configuration, never request headers.
const domain = process.env.VERCEL_PROJECT_PRODUCTION_URL;
export const origin = domain ? "https://" + domain : "http://localhost:3000";
export const trustedHost = new URL(origin).host;
export const secure = origin.startsWith("https://");
export const destination = (id: string | null) =>
  id && /^(new|[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12})$/i.test(id)
    ? "#" + id
    : "";

export async function authClient() {
  const jar = await cookies();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw Error("Missing Supabase configuration");
  return createServerClient(url, key, {
    cookieOptions: {
      name: "bs-google",
      httpOnly: true,
      sameSite: "lax",
      secure,
      path: "/",
    },
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (items) => {
        for (const { name, value, options } of items)
          jar.set(name, value, {
            ...options,
            httpOnly: true,
            sameSite: "lax",
            path: "/",
          });
      },
    },
  });
}
export function profile(user: User | null) {
  const email = user?.email?.trim().toLowerCase();
  if (!user || !email || !user.email_confirmed_at) return null;
  const google = user.identities?.find(
    (i) =>
      i.provider === "google" &&
      i.identity_data?.email_verified === true &&
      i.identity_data?.email?.toLowerCase() === email,
  );
  if (!google || user.app_metadata.provider !== "google") return null;
  const meta = google.identity_data;
  const picture =
    typeof meta?.picture === "string" &&
    /^https:\/\/[\w.-]+\.googleusercontent\.com\//.test(meta.picture)
      ? meta.picture
      : "";
  return {
    email,
    name:
      typeof meta?.full_name === "string"
        ? meta.full_name
        : typeof meta?.name === "string"
          ? meta.name
          : email.split("@")[0],
    picture,
  };
}
export function redirect(target: string) {
  const res = NextResponse.redirect(target, 303);
  res.headers.set("Cache-Control", "private, no-store");
  res.headers.set("Referrer-Policy", "no-referrer");
  return res;
}
export async function clearSession() {
  const jar = await cookies();
  for (const { name } of jar.getAll())
    if (/^bs-google(?:\.\d+|-code-verifier(?:\.\d+)?)?$/.test(name))
      jar.delete(name);
}
