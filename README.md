# Field Visit

An Expo SDK 58 mobile app for agents who visit shops with unreliable connectivity.
This foundation previews **Today's Visits → Log Visit** and native back navigation.
The list is a placeholder. Native startup initializes SQLite before navigation. The screens do not save or send visits yet. The web preview skips SQLite.

## Run locally

Use Node.js 24 or 26 with built-in SQLite and npm. From the repository root run:

```sh
npm ci
npm run ios       # macOS with Xcode and a simulator
# or
npm run android   # Android SDK and emulator or connected device
```

Rebuild an existing native installation after adding native packages. For later
JavaScript changes, run `npm start` and open the installed app. Tap Log Visit,
then use the header back button to return.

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
2. **Offline logging.** Use React Hook Form and the Zod schema. The visit service
   validates input, generates an Expo Crypto UUID, sets both timestamps, and
   commits a pending row with zero retries and null sync metadata. Signal sync
   after commit. Return success even if offline. Keep input on a local write
   error. Outcome is provisionally free text and notes may be empty.
3. **Today’s list.** Thin routes delegate to screens. Hooks read through services
   and reload after committed changes, foregrounding and local midnight. Query
   creation time from local midnight inclusive to the next local midnight
   exclusive, using Unix milliseconds. Calendar arithmetic handles daylight
   saving changes. Show status from SQLite. Keep shared components presentational.
4. **Delivery and tests.** Implement the mock API with configurable latency,
   failures scripted by ID and attempt, and deduplication by immutable visit ID.
   Test replay after a lost acknowledgement. Inject repository, API, clock and
   scheduler into one sync service. Coalesce triggers into one running promise
   and remember requests during a drain so the last insert cannot be missed.
   Claim one due pending row atomically as syncing across **all dates**.
   On success store syncedAt and clear errors. On transient failure persist
   retryCount, lastSyncError and nextRetryAt using capped exponential delays.
   Schedule the earliest due retry. Permanent or exhausted failures stay failed
   locally until manual retry resets their budget and requeues them.
5. **Lifecycle and resilience.** A root provider recovers interrupted syncing
   rows to pending once at startup, then triggers delivery on launch, foreground,
   NetInfo reconnect, save and manual retry. Treat connectivity as a hint.
   Cancel timers and listeners on teardown. No execution is assumed after
   termination. Test concurrent triggers, retry limits, older rows, offline
   relaunch and process death between remote acceptance and local acknowledgement.

Domain types live in `src/types`, validation in `src/schemas`, and pure date
logic in `src/utils`. Imports use `@/` for `src/`. Assets and public files stay
at the root. Interfaces describe upcoming work and have no runtime side effects.
