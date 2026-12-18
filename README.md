# Field Visit

An Expo SDK 58 mobile app for agents who visit shops with unreliable connectivity.
On iOS and Android, log a shop visit offline and see it in Today's Visits.
Pending visits sync to an in-memory mock server when connectivity returns. The browser
preview directs users to mobile because storage is native-only.

## Run locally

Use Node.js 24 or 26 with built-in SQLite and npm. From the repository root run:

```sh
npm ci
npm run ios       # macOS with Xcode and a simulator
# or
npm run android   # Android SDK and emulator or connected device
```

Rebuild an existing native installation after adding native packages. For later
JavaScript changes, run `npm start` and open the installed app. To check offline logging, open
Log Visit in airplane mode, enter a shop and outcome, then save. Confirm the new pending row
appears first and persists after relaunch. Reconnect and check that its status changes to Synced. Use a release build to test cold
startup without a Metro connection.

```sh
npm run typecheck
npm run lint
npm test -- --runInBand
```

Jest covers local midnight across New Year and runs repository SQL against temporary files through Node SQLite. These tests do not exercise the native bridge. Keep future tests
beside their subjects. The sync service should run with fake dependencies and
a controlled clock, without rendering React.

## Architecture and implementation order

1. **Local storage (implemented).** The native provider opens SQLite with WAL and FULL synchronization. Versioned migrations run in a transaction before screens mount. The repository uses bound parameters, a visit ID primary key and indexes for creation time and due work. Each row doubles as its own sync queue entry for this create-only
   workflow. This avoids maintaining a second queue in lockstep.
2. **Offline logging (implemented).** The form uses React Hook Form and the Zod schema. The visit service
   validates input, generates an Expo Crypto UUID, sets both timestamps, and
   commits a pending row with zero retries and null sync metadata. The form retains input
   on write failure. The provider requests sync after commit without blocking navigation. Outcome is provisionally free text and notes may be empty.
3. **Today’s list (implemented).** Thin routes delegate to screens. Hooks read through services
   and reload on screen focus, foregrounding and local midnight. Query
   creation time from local midnight inclusive to the next local midnight
   exclusive, using Unix milliseconds. Calendar arithmetic handles daylight
   saving changes. Show status from SQLite. Keep shared components presentational.
4. **Delivery.** One worker claims due visits from all dates. A request arriving
   during delivery joins the running promise and asks for another pass. Transient
   errors retry after 2, 4, 8, 16 and 30 seconds. Permanent failures and exhausted
   retries remain in SQLite. Tap Retry sync on a failed card to reset the budget.
   The list only shows today’s cards, so older failed rows have no manual UI yet.
5. **Lifecycle.** The root provider recovers interrupted work at launch and
   requests delivery after saves, on foreground, on network changes and on manual
   retry. Backgrounding pauses new claims. No execution is assumed after termination.

## Simulating delivery failures

The mock accepts all submissions after 700 ms by default. In SyncProvider, use
`createMockApi({ latencyMs: 300, failureFor: (_, n) => n <= 2 ? 'transient' : null })`
to simulate two retries per ID. Return `'permanent'` on attempt one to test manual retry.
Accepted UUIDs and simulated attempt counts live only in the mock instance.
A production endpoint would need durable idempotency across server restarts.
Synced here means the local stub acknowledged the visit. No data leaves the device.

Domain types live in `src/types`, validation in `src/schemas`, and pure date
logic in `src/utils`. Imports use `@/` for `src/`. Assets and public files stay
at the root. Interfaces describe upcoming work and have no runtime side effects.

## Optional shop photo

Rebuild the native app after installing the camera module. Use a physical phone
for capture. Tap **Take photo** on Log Visit and grant camera access. You can
retake or remove the preview before saving. Cancelling a retake preserves the
previous photo. Denying permission still allows a text-only visit.

The app copies the selected image from cache to its documents directory before
saving the row. Migration 2 adds a nullable filename to SQLite. Photos remain
on the device. The sync badge covers visit details only. A failed insert triggers
file cleanup, but termination between copying and inserting may leave an unused file.

### Device checks before submission

- Save a photo offline, relaunch on the same day, and check the preview in the list.
- Deny camera access, then save a visit without an image.
- Reconnect and confirm the badge changes to Synced while the image remains visible.
- Check both screens with the keyboard open and on a phone with a display cutout.
