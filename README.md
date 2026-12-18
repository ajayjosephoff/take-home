<div align="center">

# Field Visit

**Log shop visits offline. Sync when the connection returns.**

React Native · Expo SDK 58 · TypeScript · SQLite

[Quick start](#quick-start) · [Offline demo](#offline-demo) · [Architecture](#architecture) · [Testing](#testing)

</div>

---

Field Visit is an iOS and Android app for field agents who work in areas with unreliable coverage. A visit appears in the day’s list as soon as it’s saved to SQLite. Agents can move on to the next shop while the app handles retries.

| Screen | What you can do |
| --- | --- |
| [Today’s Visits](src/screens/todays-visits.tsx) | Review visits newest first, check sync status, and retry failed visits. |
| [Log Visit](src/screens/log-visit.tsx) | Enter a shop name and outcome, add a note, and optionally photograph the shop front. Preview, retake, or remove the photo before saving. |

> [!NOTE]
> **Synced** means the in-memory mock API acknowledged the visit details. No backend or API keys are required. Photos stay on the device.

## Quick start

Use Node.js 24 or 26 and npm. The repository tests use Node’s built-in SQLite module.

```bash
git clone https://github.com/ajayjosephoff/take-home.git
cd take-home
npm ci
```

Choose a native target. The web preview doesn’t support visit storage.

| Target | Requirements | Command |
| --- | --- | --- |
| iOS Simulator | macOS, Xcode, CocoaPods | `npm run ios` |
| Physical iPhone | macOS, Xcode, CocoaPods, device signing | `npm run ios -- --device` |
| Android | Android SDK, JDK, emulator or connected device | `npm run android` |

Use a physical phone to test camera capture. After the first native build, run `npm start` for JavaScript changes. Rebuild when native dependencies or permissions change.

## Offline demo

1. Open the app, enable airplane mode, and make sure Wi-Fi is off.
2. Tap **+ Log Visit**. Enter **Corner Market** as the shop and **Order placed** as the outcome.
3. Optionally tap **Take photo**, then tap **Save visit**. The new card appears at the top with a **Pending** badge.
4. Restore connectivity with the app open. The badge changes to **Syncing** and then **Synced** without another tap.

> [!TIP]
> To check persistence, use a release build that can start without Metro. Close and reopen the app while still offline on the same day. The visit and any saved photo should still be visible.

## Architecture

SQLite is the source of truth. Each visit row also holds its delivery state, so one database write saves the visit and queues it for sync.

```mermaid
flowchart LR
    UI[Visit screens] --> Hooks[React hooks]
    Hooks --> Service[Visit service]
    Service --> Repo[Visit repository]
    Repo <--> DB[(SQLite)]
    Provider[Sync provider] --> Worker[Sync worker]
    Worker <--> Repo
    Worker --> API[Mock API]
```

| Responsibility | Implementation |
| --- | --- |
| Navigation and forms | [Expo Router](src/app) delegates to screens. React Hook Form and [Zod](src/schemas/visit.ts) validate input. |
| Local save | The [visit service](src/services/visit-service.ts) generates a UUID and commits a pending visit before sync begins. A failed save keeps the form entries. |
| Storage | [Versioned migrations](src/database/initialize.ts) run before screens mount. The [repository](src/database/repositories/visit-repository.ts) owns SQL and atomic work claims. |
| Photos | [Photo storage](src/services/photo-storage.ts) copies the image from camera cache into app documents. SQLite stores the filename. |
| Lifecycle | The [sync provider](src/providers/sync-provider.tsx) listens to NetInfo and AppState. It requests sync at launch, after saves, on reconnect, and on return to the foreground. |

### Sync and recovery

The [sync worker](src/services/sync/sync-service.ts) processes one visit at a time. Concurrent triggers share the current run and request another pass. The worker uses the original visit ID for every attempt so the [mock API](src/services/api/visit-api.ts) can recognize replays.

| Status | What happens next |
| --- | --- |
| **Pending** | The worker claims the visit when online and its retry time is due. |
| **Syncing** | Success marks the visit synced. An interrupted attempt returns to pending on the next launch. |
| **Synced** | The visit stays in SQLite and leaves the retry queue. |
| **Failed** | The row is retained. Tap **Retry sync** on the card to reset its retry budget. |

Transient failures retry after **2, 4, 8, 16, and 30 seconds**. Permanent failures skip automatic retries. The list uses [local calendar days](src/utils/local-day.ts), while the worker considers pending visits from **all dates**.

## Testing

```bash
npm run typecheck
npm run lint
npm test -- --runInBand
```

- [Repository tests](src/database/repositories/visit-repository.test.js) use temporary SQLite files to check persistence, migrations, photo references, and interrupted work.
- [Sync tests](src/services/sync/sync-service.test.js) exercise overlapping triggers, delayed retries, manual recovery, and lost acknowledgements.
- [Calendar tests](src/utils/local-day.test.ts) check local midnight across a year boundary.

<details>
<summary><strong>Reproduce a sync failure in the app</strong></summary>

In the [sync provider](src/providers/sync-provider.tsx), replace the default `api: createMockApi(),` entry with the following configuration.

```ts
api: createMockApi({
  latencyMs: 300,
  failureFor: (_, attempt) => attempt <= 2 ? 'transient' : null,
}),
```

Save a new visit while online. Its first two attempts fail, then the third succeeds. To test **Retry sync**, use `attempt === 1 ? 'permanent' : null` instead. Restore the default configuration after testing.

</details>

## Limitations

- The mock keeps accepted IDs in memory. A production backend would need durable idempotency across server restarts.
- New sync attempts pause in the background. Delivery resumes when the app is active again.
- Older pending visits sync automatically. Older failed visits have no manual retry control because the list only shows today.
- Photo copying and SQLite insertion are separate operations. A failed insert triggers cleanup, but termination between the two can leave an unused file.

## License

[MIT](LICENSE)
