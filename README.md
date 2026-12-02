# Shiftbook — React Native assignment

A shift-booking app for the Kiran Foundation selection assignment. Built with React Native, Expo and TypeScript. The app uses the supplied shift API contract; a portable mock server and the original upstream source are included.

## Run locally

Use **Node.js 22.18 or newer** and npm. Open two terminals in this folder.

**Terminal 1 — start the mock API** (no installation required):

```sh
npm run api
```

**Terminal 2 — install and start the app:**

```sh
npm install
npm start
```

From Expo's terminal menu, press **i** for the iOS simulator, **a** for an Android emulator, or **w** for a browser. Alternatively, use `npm run ios`, `npm run android` or `npm run web`. Native simulators require Xcode / Android Studio respectively. This project targets **Expo SDK 55**: use a matching Expo Go client or a development build. The latest store version of Expo Go may support a different SDK. Web preview does not require a native simulator.

The API uses port **8080**; Expo uses **8081**. The upstream fixtures start with no bookings, so **My shifts** is empty initially. Open **Available shifts**, choose a future shift and book it. Today's shifts may already have finished; later dates always provide future examples when the API starts.

### API address

The default address is `http://localhost:8080` on iOS simulators and web, and `http://10.0.2.2:8080` on Android emulators. To override it, copy `.env.example` to `.env` and set:

```dotenv
EXPO_PUBLIC_API_URL=http://YOUR_COMPUTER_LAN_IP:8080
```

For a **physical phone**, use your computer's LAN IP, connect both devices to the same network, and expose the local mock server to that network:

```sh
HOST=0.0.0.0 npm run api
```

On Windows PowerShell, use `$env:HOST="0.0.0.0"; npm run api`. Restart Expo after changing `.env`. This is a local development server; bookings live in memory and reset on restart. Binding to all interfaces makes the unauthenticated mock API reachable from your local network, so use a trusted network. An Expo tunnel does not tunnel this separate API server.

### Using the original supplied server

The frontend also works directly with the original server, without endpoint changes. Its source is retained in `reference/upstream/`. Stop the portable API first, then run these commands in a separate terminal:

```sh
cd reference/upstream
npm install
npm start
```

The original server uses legacy Hapi/Babel dependencies and binds to `127.0.0.1`. Use a local simulator/browser for that runner. The portable runner avoids those old dependencies while preserving the supplied fixtures and API behavior. See [reference/README.md](reference/README.md) for the exact differences and attribution.

## Features

- **My shifts:** all booked shifts, sorted and grouped by local calendar date, with shift counts and duration summaries.
- **Available shifts:** city filters with counts, chronological date sections, booking and cancellation.
- **Shared state:** a confirmed change appears on both screens immediately, without separate copies of the data.
- **Rules:** overlaps are checked across all cities; adjacent shifts are allowed. All actions on already-started shifts are disabled, following the visual specification.
- **Feedback:** per-row spinner, disabled controls during requests, success/error messages, retry, pull-to-refresh and refresh on app foreground.
- **Resilience:** response validation, request timeout, double-tap protection and server reconciliation after failed or ambiguous mutations.
- **Accessibility:** labelled controls, selected/disabled/busy states, live messages, scalable text and minimum 44-point action targets.

The visual specification is a reference rather than a pixel-for-pixel requirement. This implementation keeps its date sections, blue navigation, green booking and red cancellation actions, adding a compact booking summary and explicit empty/error states. Navigation is at the top instead of the bottom.

## Checks

```sh
npm test             # 23 domain, store, client, API and upstream contract tests
npm run test:http    # same suite using actual localhost HTTP sockets
npm run typecheck    # whole Expo/React Native project, after npm install
npm run export:web   # production web bundle, after npm install
```

`npm test` needs only Node and runs the actual API request handlers in process, without opening a port. `test:http` adds real socket transport. The contract test loads the supplied upstream handlers and compares success/error responses against the portable runner.

See [docs/VERIFICATION.md](docs/VERIFICATION.md) for the checks completed in the build environment and the remaining device checklist. No emulator, device or web-build success is claimed without running it.

## Structure and choices

```text
App.tsx                     Screens, filters, date sections and feedback
src/components/ShiftCard.tsx Accessible row and request indicator
src/domain/shifts.ts         Validation, overlap, grouping and formatting
src/api/client.ts            Typed API, error handling and timeout
src/state/ShiftStore.ts      Shared external store and mutation coordination
scripts/mock-api.mjs         Portable supplied-API runner
reference/upstream/          Unmodified assignment API source
tests/                      Business rules and integration/contract tests
```

React's `useSyncExternalStore` keeps one stable snapshot across screens without adding a state-management library. Mutations are pessimistic: the screen changes only after server confirmation. A synchronous global mutation lock prevents rapid taps or two overlapping bookings from racing. If a mutation fails, the store fetches the server's current state; if reconciliation fails too, further mutations require a successful refresh. POST requests are never automatically retried.

Dates and times use the device's local timezone, consistently for grouping and display. Ongoing shifts remain visible but disabled in **Available shifts**, matching the example in the design; finished shifts are hidden there and remain in booked history. Booking is also disabled at the exact start instant. The supplied API is slightly more permissive at that boundary and allows cancelling past shifts, so the UI applies the stricter visual-spec rules.

The app does not persist a separate local booking database: the API is authoritative. No authentication or production backend is included because neither is part of the assignment. No styled-components dependency is necessary; styles use React Native's built-in `StyleSheet`.

## GitHub submission

Create an empty repository, then upload **the contents of this folder** (include the source, tests, README and reference files; exclude `node_modules`, `.env` and build output). If using Git:

```sh
git init -b main
git add .
git commit -m "Implement React Native shift booking assignment"
git remote add origin https://github.com/YOUR_USERNAME/kiran-shift-booking.git
git push -u origin main
```

Share that repository's URL with Havila after completing the device checklist. A CI workflow is included to run installation, tests, network integration, full type checking and web export when pushed to GitHub.
