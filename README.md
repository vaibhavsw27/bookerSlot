# BookerSlot

Created by Vaibhav.

## Run locally
Use Node.js 24 or newer. On Windows double-click Start.bat. Alternatively run npm ci and npm run dev, then visit http://localhost:3000. Use the same hostname in both windows.

## Local accounts
Use fictional details only. These shared credentials are for testing on one computer and provide no real identity verification.

Use student1 through student10 with passwords 1001 through 1010 respectively. The former host account is now student10.

Sign in and schedule a meeting. Pick a date and start time separately. Add a room or Google Meet link, then enter one invitee ID per line. Review the sheet and use Add break beside any non-final slot. Edit the break duration to shift all later times. A draft is held in memory until Confirm & publish. Closing the page discards it. Publishing makes the meeting available in the app without sending email. Leave the invitation list empty to allow any signed-in account with the link. Only the creator can run the queue and pin, replace or remove the meeting announcement. All users, including the creator, can book. Starting or skipping closes changes for everyone. Ranked sessions collect preferences only.

Open a private browser window to sign in as another user. Visible pages refresh every three seconds. Guests on other devices cannot use localhost links.

## Storage
The Next.js route uses Node SQLite. The ignored bookerslot.db contains meeting records (including roster, joined users, times, breaks, reservations, groups, preferences, announcement and queue state) and 24-hour session tokens. Local credentials are fixed in app/api/route.ts. Old browser samples and prototype/local.db are unused.

Keep this local until authentication, hosted storage and production authorization are implemented.

## Verify
Run npm test, npm run check and npm run build. After building, run npm run test:integration for a temporary SQLite database and a loopback server on port 3199.
