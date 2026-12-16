# bookerSlot · Phase 1

Next.js App Router, React and strict TypeScript. Use Node.js 24 or newer. From this directory run npm ci, then npm run dev. Visit http://localhost:3000. On Windows you can also double-click Start.bat to start the server and open your browser. Start.cmd launches the same script.

Run npm test for booking rules, npm run check for types, npm run build for production and npm start to serve the build.

## Try it
Select an available time and confirm. Select a different time to move. Open My bookings to view sessions, including a ranked example. From TA dashboard open a session and start a booked row to close changes. New session creates a local demo. Copy link works only in the same browser profile and origin.

## Boundaries
This is a UI preview with a simulated student and TA. Use fictional data. The browser stores sessions under bookerSlot.preview.v1 in localStorage. Clear that key to reset examples. Sessions use browser local time. No server authorization, roster persistence, email delivery, multi-user concurrency, ranked allocation or cross-device sync is implemented. Replace the local store with authenticated APIs and server-side rules before a pilot.

The Python prototype is separate. This folder is the repository root for the Next.js project.
