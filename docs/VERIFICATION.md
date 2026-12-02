# Verification record

Verification refreshed: 2 December 2026 (Australia/Sydney); Node.js 26.3.0.

## Completed

- `npm test`: **23 tests passed**, none skipped. These cover overlap across cities, boundary adjacency, finished/started actions, date grouping at midnight/year boundaries, duration formatting, API data validation, booking/cancellation state, concurrent-tap protection, timeout reconciliation, failed recovery, retry, request encoding and upstream API compatibility.
- Re-read the invitation PDF and checked the linked upstream README/API documentation against the implementation. The requested application source, both screens, API integration and run instructions are included.
- Strict TypeScript checking passed for `src/domain/shifts.ts`, `src/api/client.ts` and `src/state/ShiftStore.ts`, with `strict` and `noUncheckedIndexedAccess` enabled, using the workspace TypeScript compiler.
- `npm run typecheck`: full Expo/React Native TypeScript check passed.
- `npm run export:web`: production web export passed (229 modules).
- A generated `package-lock.json` is included for reproducible installation.
- The test suite also passed under `TZ=Pacific/Auckland`, exercising local-calendar grouping where local and UTC dates differ.
- All three pages of the supplied design PDF were rendered and reviewed, including the rule disabling actions on already-started shifts.

## Environment blockers

- Dependencies are now present locally. Full type checking and web bundling have passed. Native-device execution and interactive browser checks remain unverified.
- Offline Expo dependency validation reported dependencies up to date, with an explicit warning that validation is unreliable offline; an online check remains recommended.
- `npm run test:http` was attempted again: 18 tests passed and five could not run because the sandbox rejected listening on `127.0.0.1` (`EPERM`). The default API tests run the same request handlers in process. **Actual socket transport is not verified here**; `npm run test:http` retains that check for an unrestricted environment.

## Before submission

1. Run `npm install`, `npx expo install --check`, `npm test`, `npm run test:http`, `npm run typecheck` and `npm run export:web`.
2. Start the API and app. On first launch confirm the loading state and empty **My shifts** screen.
3. Open **Available shifts**; switch among Helsinki, Tampere and Turku. Check city counts, chronological sections and duration summaries.
4. Book a future Helsinki shift. Check the row spinner and success message, then confirm the booking in **My shifts**.
5. In another city, check that an overlapping shift is disabled. Check that a shift starting exactly when the booked one ends is allowed.
6. Cancel a future booked shift from each screen. Confirm both screens update consistently.
7. Check that ongoing/finished shift actions are disabled. Finished shifts should disappear from **Available shifts**, but booked history should remain in **My shifts**.
8. Stop the API, pull to refresh and check the error/retry state. Restart it and retry. A failed refresh must not manufacture successful bookings.
9. Test with a small phone, landscape layout, large text and VoiceOver/TalkBack. Check labels, focus order and scrolling. Check browser keyboard navigation if using the web target.
10. Verify the GitHub repository contains no `.env`, credentials, `node_modules` or unrelated Career-Ops files. Share only the assignment repository URL.

This checklist records pending runtime verification; it does not represent completed device testing.
