# mf_backoffice

Platform backoffice microfrontend. Web only and only for platform roles (`PlatformRole`) with a recent second factor. It follows the microfrontend contract of.

## Routes

There is one manifest per shell mode, with the same id and menu; a shell registers only the one of its mode. `backofficeManifest` (demo) declares every screen below, nested under `/backoffice`. `backofficeLiveManifest` (live) declares the same routes over the backoffice API, with the company page (`CompanyScreen`, the console without plan, users or audit) at `/backoffice/tenants/:id` in place of the demo tenant detail. Each screen owns its single top bar (`AppPage`); section navigation goes inside the page.

| Route | Screen | Extra access |
| --- | --- | --- |
| `/backoffice` | Summary: tenants, sagas that need intervention, messages in DLQ | |
| `/backoffice/tenants` | List with search, region and status filters | |
| `/backoffice/tenants/:id` | Detail: plan, shard group, users, the company console (company, placement, sagas, billing and their actions) and audit | |
| `/backoffice/sagas` | List with status filter; those that need intervention are highlighted | operations readers |
| `/backoffice/sagas/:id` | Timeline of steps, manual actions and audit | (inherits) |
| `/backoffice/dlq` | Dead-letter queues | operations readers |
| `/backoffice/dlq/:queue` | Messages of a specific queue, with redrive | (inherits) |

## Access

The rules live in `lib/src/shared/constants/backoffice_access.dart`:

- **Manifest:** `AccessRule.all([platformRoles(all), mfa(backofficeMfaMaxAge)])`, with the contract's step-up window (`MfaRules.stepUpMaxAgeMinutes`). A platform role without a recent second factor goes to the shell's step-up page; a user without a platform role goes to `forbidden`.
- **Operations read** (sagas and DLQ): `superAdmin`, `support` and `readOnly`, with `ScreenRoute(access:)`. `finance` only sees the billing part: the summary with the tenants card and the tenants with their plan.
- **Actions** (manual saga actions and DLQ redrive): only `superAdmin` and `support`, with `AccessGate`. For the other roles the buttons do not appear.

The interface only hides; the API checks every request again.

## Deferred loading

`lib/mf_backoffice.dart` is the manifest and loads with the shell. It imports `shell_core`, the constants in `src/shared/constants` and, as a deferred import, `src/screens/screens.dart`. Nothing in `src/{data,screens,l10n}` may be reachable from the manifest without `deferred as`: clients would download it and the backoffice ARB texts would appear in `main.dart.js` (checked by `front/tools/check_deferred_chunks.dart`). `front/tools/check_microfrontend_boundaries.dart`, which runs in `analyze`, walks the manifest's import graph and enforces this rule.

`src/screens/screens.dart` exposes one entry point per screen (`overviewPage(scope)`, `dlqPage(scope, queue: ...)`, ...), without `BuildContext`. Each one gets the repository from the `MicrofrontendScope` of the current identity and wraps the screen in `BackofficeLocalized`, which adds `BackofficeLocalizations.delegate`. Dialogs open with `showBackofficeDialog`, because they live in the root navigator, outside the page.

## Structure

```
lib/src/
  shared/
    enums/      TenantStatus, TenantRegion, SagaStatus, ... (not yet in package:contracts)
    constants/  routes (BackofficePaths) and access rules
    types/      read models (Tenant, Saga, AuditEntry, ...)
    utils/      formatTimestamp
  data/         repository interfaces (ScopedResource), their Api* adapters and FakeBackofficeRepository
  screens/      screens and common widgets (BackofficePage, AsyncBody, AuditTimeline)
  l10n/         ARB, generated code and enum labels
```

## Data

Each repository is an interface that implements `ScopedResource`: the scope creates it with `scope.get(...)` and releases it when the identity changes. `FakeBackofficeRepository` implements the demo ones, keeps the data in memory, one instance per identity, and throws `ApiErrorException` with codes from `PlatformErrorCode`. `BackofficeRepository` holds the demo tenant detail (plan, users and audit), which `package:contracts` does not publish, so it is demo only. `OverviewRepository` holds the counts of the overview: `ApiOverviewRepository` in live, over `GET /v1/overview`. `DeadLettersRepository` holds the dead-letter queues and their redrive, which asks for a reason: `ApiDeadLettersRepository` in live, over `/v1/dead-letter-queues`, and `FakeBackofficeRepository` in demo. `SagasRepository` holds the sagas of the region and the manual actions: `ApiSagasRepository` in live, over `GET /v1/sagas`, `GET /v1/sagas/{sagaId}` and the company intervene route, and `FakeBackofficeRepository` in demo. `CompanyConsoleRepository` covers what the backoffice API publishes (company list, console, status change, move and saga intervention): `ApiCompanyConsoleRepository` in live and `FakeCompanyConsoleRepository` in demo.

Loading, error and data states are shown with `AsyncValueView`; action errors, with `showActionError` from `package:ui`.

## Localization

- `l10n.yaml` generates `BackofficeLocalizations` from `lib/src/l10n/app_es.arb` (template) and `app_en.arb`, into `lib/src/l10n/generated/`. The generated code is committed.
- Shared words (cancel, confirm, retry, platform errors) come from `AppLocalizations` in the `i18n` package.
- Enum labels live in `lib/src/l10n/backoffice_labels.dart`.

## Tests

```sh
flutter gen-l10n && flutter analyze && flutter test
```

The tests mount the real routes with `backofficeManifest.buildRoutes(...)` (or with `buildShellRouter` for the manifest's access) and cover the manifest, the deferred boundary, scope isolation, l10n in es and en, states and access per role.
