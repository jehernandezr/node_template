# 0034. Live front repositories, SSE and region in the client

- Status: Accepted
- Date: 2026-11-24
- Revision: 2026-11-30 (why the repeats are safe and the SSE idle limit; [2026-11-29 verdict](../audits/2026-11-29-architecture-verdict.md), O-16 and I-16; the idle limit is built by [correction cycle C10](../plan/f12-infra-and-deployment.md#correction-cycles-2026-11-29-verdict))
- Revision: 2026-12-03 (a 401 on the SSE stream refreshes the session once; [2026-12-03 verdict](../audits/2026-12-03-architecture-verdict.md), N-10; built by [correction cycle D6](../plan/f12-infra-and-deployment.md#correction-cycles-2026-12-03-verdict))
- Related: [ADR 0011](0011-real-time-socketio-sse.md), [ADR 0018](0018-microfrontend-contract.md), [ADR 0027](0027-front-screen-patterns-and-tests.md), [ADR 0028](0028-real-time-one-stream-per-user.md), [ADR 0032](0032-tenant-moves-and-regions.md)

## Context

With the tasks, notifications, reports and billing contracts published, their microfrontends stop being demo only. Connecting them raised decisions the design did not settle: how the screen types coexist with the generated ones, how the front reads the SSE stream that is not in the contract, what the client does when the tenant lives in another region, how a report is downloaded without new dependencies and how all of this is tested without a backend. The backend end-to-end flow that walks through these services together has its own [ADR 0035](0035-end-to-end-platform-flow.md).

## Decision

- **One binding with two adapters.** Each microfrontend declares `RepositoryBinding(demo:, live:)`. The live adapter (`ApiTasksRepository`, `ApiNotificationsRepository`, `ApiBillingRepository`, `ApiReportsRepository`) uses `ApiClient` with the generated routes, so every request is validated against the contract before it leaves. The manifests stop declaring `modes: {demo}`. The fake stays for demo mode and tests.
- **Types.** Enums the contract already defines are re-exported from the microfrontend's `shared/enums` (`TaskStatus`, `NotificationType`, `NotificationChannel`, `Currency`, `UsageMetric`, `InvoiceStatus` and the rest of billing's); the microfrontend's own rules go in extensions (`NotificationTypeRules.isMandatory`). Screen types that add something (a `ClockTime`, a computed total, an invoice summary) stay, and a mapper per service builds them from the generated ones. Reports uses the generated types directly because the screen adds nothing to them.
- **Errors with meaning on the screen.** The adapter translates into its own exception only the code the screen handles differently: `TASKS.TASK.NOT_FOUND` to `TaskNotFoundException`, `REPORTS.RUN.NOT_FOUND` to `ReportRunNotFoundException` and `BILLING.INVOICE.NOT_FOUND` to `null` in `invoice(id)`. The rest arrives as `ApiErrorException` and is shown with `ErrorPresenter`. `ChangePlanController.isPlanRefused` flags `BILLING.QUOTA.EXCEEDED` and `BILLING.PLAN.USAGE_EXCEEDS_LIMIT` so that the sheet shows that code's text instead of the generic one.
- **SSE.** `SseNotificationsStream` reads `GET /v1/notifications/stream` (outside the contract, like `/health`) with `package:http`, and the current token and base of `ApiClient`. It reads the frames with `ServerSentEventReader`, validates each one against its generated schema and discards those that do not comply. When cut off it emits `StreamDisconnected` and reconnects with `Last-Event-ID` and a wait that doubles up to one minute (or the one `retry` sends); it remembers the ids of the last 256 frames and discards those the server resends, so a reconnection neither loses nor repeats notices. A `session-closed` frame ends the reconnections. `ApiNotificationsRepository` builds `live()` and `watchUnreadCount()` on that stream: the count starts from the API, follows the `unread-count` frames and reads the API again on every reconnection attempt and on every mark as read; a count that cannot be read is skipped without an error, because the lifecycle that listens to it has no one to show it to. The limit is 45 s and counts twice: the wait for the response headers is limited to 45 s, and once they arrive a fresh 45 s timer starts and restarts on every line, the heartbeat comments included. When it runs out, the connection counts as a disconnect. So headers that arrive just before the limit, followed by silence, reconnect almost 90 s after the request. The server heartbeat is 20 s. A 401 on connect refreshes the session once and reconnects. A second 401, or a 403, ends the stream and reports the session as closed.
- **Region.** On a 421 with `PLATFORM.SHARDING.WRONG_REGION`, `ApiClient` repeats the request once against `details.apiBaseUrl` and keeps that base for the following ones, the SSE included. It only follows an absolute `https` URL, or `http` when the current base is already `http` (local): the token never travels to a scheme weaker than the original one. A second 421 reaches the caller. The front's `ProblemDetails` carries `details`. The repeat after a 421 and after a refreshed 401 is safe for any method, because both answers come from the guard before a handler runs.
- **Report download.** `ReportFileSaver` is a port with two adapters chosen by conditional import: in the browser it downloads the file with its name (`package:web`, which already came in through `package:http`), and outside it copies the content to the clipboard, because the mobile app has no folder of its own without adding dependencies. The screen says which of the two happened.
- **Polling.** `RunPolling` reads a run, or the list, again while any is queued or running, with a `Timer` that is cancelled in `dispose`; subsequent reads keep the data on screen.
- **Tests without a backend.** `ScriptedTransport` from `test_utils` responds in order or by route and records each request; `ScriptedApi.liveScope` builds a live scope on top of it. The apps' shared scenarios add a live one: after sign-in, tasks reads its API with the session token and follows the tenant to its region. `ShellHost.whenDisposed` lets tests wait for the app to finish releasing each identity's resources, like the SSE connection, before checking pending timers.

## Consequences

### Positive

- Screens do not change between demo and live; only the adapter the binding delivers changes.
- An enum change in the contract breaks the compilation of the microfrontend that uses it.
- A notice is neither lost nor repeated on reconnecting, and a tenant moved to another region keeps working without signing in again.

### Costs

- Each live adapter maintains a mapper with the screen types that add something.
- In the mobile app, downloading a report is a copy to the clipboard until a dependency for saving files is accepted.
- While the stream is down, the unread count is read on every reconnection attempt, with the same increasing wait.

## Alternatives considered

- Replacing every screen type with the generated ones: it lost the preferences' `ClockTime` and an invoice's total computed from its lines.
- Adding the stream to the contract: it is not a request with a response and the generator has no way to describe it.
- Following any `apiBaseUrl`: a compromised server could send the token to another scheme.
