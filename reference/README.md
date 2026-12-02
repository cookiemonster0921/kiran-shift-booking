# Assignment reference and attribution

Source: <https://github.com/TheAnurag/react-native-assignment/tree/master>

Retrieved 30 November 2026, commit `b5adbb736d958c94f7dd77374591b5e15df23000`.

`upstream/` retains the original README, package manifest and API JavaScript files without edits. The upstream package declares **Wolt** as author and **MIT** as its licence. The supplied design specification is retained as `design-spec.pdf`. The API and design are supplied assignment material, not original app implementation.

`fixtures.json` preserves all 34 upstream fixture definitions (city, day offset, start and end time), including duplicate time slots. The portable runner generates a new UUID for each shift and sets its dates relative to startup, as the original does.

## Portable runner differences

- Node's built-in HTTP server replaces the old Hapi/Babel toolchain; there are no server dependencies to install.
- Artificial response delay is 300 ms instead of the original 200/500 ms.
- Browser CORS preflight and `Cache-Control: no-store` are explicit.
- The default bind address is still loopback, but `HOST`/`PORT` may override it for device testing.
- Fixture times use local `Date` rather than Luxon, with hours/minutes and relative calendar-day offsets preserved.
- Booking validation and commit execute synchronously before the response delay to prevent overlapping concurrent requests from both succeeding.

Paths, JSON shift fields, UUID identities, in-memory state and rule/error messages follow the provided API. A contract test compares the two implementations against the same fixtures for list, single-shift, booking, duplicate booking, overlap, cancellation, invalid cancellation, started/finished shifts and missing IDs.

The frontend can use either runner through `EXPO_PUBLIC_API_URL`; it has no dependency on the portable runner's internals.
