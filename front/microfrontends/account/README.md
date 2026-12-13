# mf_account

Microfrontend for the user's account, for web and mobile. All routes live under `/account`.

- `/account`: profile summary and links to the sections.
- `/account/sessions`: active sessions, remote sign-out and sign-out of the others.
- `/account/devices`: trusted devices, with the verifier marked.
- `/account/security`: MFA, passkeys and recovery codes. Sensitive actions ask for a recent second factor with the shell's step-up (`ShellServices.requestStepUp`); the account does not verify codes on its own.
- `/account/agreements`: agreements pending acceptance and history.

## Structure

- `lib/mf_account.dart`: exports `accountManifest`. It only imports `shell_core`, `go_router`, `material_ui` and the deferred screens library. Routes receive `load` and `scope`; the sections are children of `/account`.
- `lib/src/screens/account_screens.dart`: `AccountScreens`, one static builder per route (`overview`, `sessions`, `devices`, `security`, `agreements`). Each gets the `AccountRepository` from the scope (`scope.repository(AccountData.repository)`), wraps the screen with `DeferredLocalizations` and, in the overview, passes `scope.services.signOut`.
- `lib/src/data/`: `AccountData` (the repository binding), `AccountRepository` (abstract, with its `capabilities`), `FakeAccountRepository` (demo mode, with sample data) and `ApiAccountRepository` (live mode). The real one only serves what has an `identity` contract, sessions and devices; profile, device trust, security and agreements throw `UnsupportedError`, and the screens do not offer them or show them as unavailable.
- `lib/src/screens/`: screens, gathered in `screens.dart`. Each screen has its own `AppBar`.
- `lib/src/screens/widgets/account_widgets.dart`: components shared by the screens. `lib/src/screens/step_up_gate.dart` (`StepUpGate`) asks the shell for step-up when `AccountAccess.stepUp` is not met.
- `lib/src/shared/constants/`: base route, sizes and `AccountAccess.stepUp` (window of `MfaRules.stepUpMaxAgeMinutes`). Together with `shared/enums`, it is the only thing the manifest loads upfront.
- Dates are shown with `formatDate` and `formatDateTime` from `packages/utils`, in the user's locale and time zone.
- `lib/src/l10n/`: own texts in `app_es.arb` (template) and `app_en.arb`. Shared words (cancel, retry, confirm, close, loading, sign out and errors) come from `AppLocalizations` in the `i18n` package.
  - After changing the ARB files, run `flutter gen-l10n` and commit `lib/src/l10n/generated/`.

## Tests

```sh
flutter gen-l10n && flutter analyze && flutter test
```
