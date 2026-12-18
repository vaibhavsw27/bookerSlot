// Isolated fixture, loaded only by the Google session integration test process.
const user = {
  id: "fake",
  email: "user@example.org",
  email_confirmed_at: new Date().toISOString(),
  app_metadata: { provider: "google" },
  identities: [
    {
      provider: "google",
      identity_data: {
        email: "user@example.org",
        email_verified: true,
        name: "Fixture",
      },
    },
  ],
};
globalThis.fetch = async function (input, init) {
  const { pathname } = new URL(input.url || input);
  if (pathname === "/auth/v1/token") {
    const data = JSON.parse(init.body);
    if (!data.code_verifier || data.auth_code !== "test-code")
      return Response.json({ error: "invalid code" }, { status: 400 });
    return Response.json({
      user,
      access_token: "test-access",
      refresh_token: "test-refresh",
      token_type: "bearer",
      expires_in: 3600,
    });
  }
  if (
    pathname === "/auth/v1/user" &&
    new Headers(init.headers).get("authorization") === "Bearer test-access"
  )
    return Response.json(user);
  if (pathname === "/auth/v1/logout")
    return new Response(null, { status: 204 });
  throw Error("Unexpected request in simulated OAuth flow");
};
