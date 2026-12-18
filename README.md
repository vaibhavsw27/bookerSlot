# BookerSlot

Created by Vaibhav.

## Google sign-in on localhost

Use Node.js 24 or newer. Run npm ci, then launch Start.bat or npm run dev. Use http://localhost:3000 consistently. The Google client in Supabase must have the hosted Supabase callback URL in its Google redirect list. Allow http://localhost:3000/auth/callback in Supabase Auth. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.local and restart. Keep the Google secret in Supabase only.

Continue with Google checks the Google identity and confirmed email on the server. Sign out and sign in again to switch accounts. Enter invitees' Google emails one per line. Guests see invitations in My meetings after signing in. Open links work for any signed-in user. No email messages are sent.

Supabase handles authentication. Meeting records still live on this computer in the ignored bookerslot-google.db. This version requires localhost. Hosted storage and production redirect configuration are separate work before deployment.

## Isolated testing

Start-test.bat runs the development-only fixture accounts on http://127.0.0.1:3001, with bookerslot.db. Use fictional data and local IDs from users.txt. Password sign-in is disabled in production and the default Google flow.

Sign in and schedule a meeting. Pick a date and start time separately. Add a room or Google Meet link, then enter one invitee ID per line. Review the sheet and use Add break beside any non-final slot. Edit the break duration to shift all later times. A draft is held in memory until Confirm & publish. Closing the page discards it. Publishing makes the meeting available in the app without sending email. Leave the invitation list empty to allow any signed-in account with the link. Only the creator can run the queue and pin, replace or remove the meeting announcement. All users, including the creator, can book. Starting or skipping closes changes for everyone. Ranked sessions collect preferences only.

Open a private browser window to sign in as another user. Visible pages refresh every three seconds. Guests on other devices cannot use localhost links.

## Verify

Run npm test and npm run check, then npm run build. Run npm run test:integration for local fixture bookings. Run node tests/google.mjs against the built server. Add --live to check the Supabase redirect up to the Google account chooser. No Google credentials are entered by the tests.
