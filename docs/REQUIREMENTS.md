# Assignment requirements

Source: Kiran Foundation's React Native Developer Intern Round 2 invitation and
https://github.com/TheAnurag/react-native-assignment/tree/master

The invitation asks for completion within three days. Its linked project asks for
a React Native shift-booking application using the supplied mock API and run
instructions. It does not specify a submission destination or an APK requirement.

| Requirement | Implementation |
| --- | --- |
| React Native application | Expo, React Native and TypeScript; entry point `App.tsx` |
| My shifts: all booked shifts grouped by date | Shared booked-shift selector and chronological `SectionList` |
| Cancel bookings | Confirmed cancellation updates the shared store on both screens |
| Available shifts: city filtering and date grouping | Helsinki, Tampere and Turku filters with counts and date sections |
| Book and cancel through the provided API | `GET /shifts`, `POST /shifts/{id}/book`, `POST /shifts/{id}/cancel` |
| Follow design reference | Date/duration summaries, booked and overlap labels, disabled started shifts, green/red actions and loading indicators |
| Robust state management | One shared store, server-confirmed changes, mutation lock and reconciliation after errors |
| Include run instructions | Root `README.md`: API, Expo, iOS/Android/web and device networking |

The three-page design reference and original mock API source are included under
`reference/`. The portable server preserves the supplied fixtures and contract;
the app can also use the original server directly.

Verification: 23 automated tests, full TypeScript checking and production web
export pass. Real-socket and device checks remain pending due to environment restrictions; see `VERIFICATION.md`. The
source package has not been sent to Kiran Foundation or published to GitHub.
