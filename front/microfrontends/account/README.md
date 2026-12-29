# mf_account

Microfrontend for the user's account, for web and mobile. All routes live under `/account`.

- `/account`: profile summary with the name and email changes, links to the sections and account deletion. A new email is confirmed with the code sent to it, after a step-up; a started deletion signs out.
- `/account/sessions`: active sessions, remote sign-out and sign-out of the others.
- `/account/devices`: trusted devices, with the verifier marked.
- `/account/security`: MFA with the authenticator app (TOTP) set up or removed, password change, passkeys and recovery codes. The app's secret is shown as text to copy; there is no QR code. Sensitive actions ask for a recent second factor with the shell's step-up (`ShellServices.requestStepUp`); the account does not verify codes on its own.
- `/account/agreements`: agreements pending acceptance and history. A pending agreement opens its document and an acceptance downloads its evidence PDF, both through `GET /v1/files/{fileId}/download-link` and `PlatformFileSaver`.

## Structure

- `lib/mf_account.dart`: exports `accountManifest`. It only imports `shell_core`, `go_router`, `material_ui` and the deferred screens library. Routes receive `load` and `scope`; the sections are children of `/account`.
- `lib/src/screens/account_screens.dart`: `AccountScreens`, one static builder per route (`overview`, `sessions`, `devices`, `security`, `agreements`). Each gets the `AccountRepository` from the scope (`scope.repository(AccountData.repository)`), wraps the screen with `DeferredLocalizations` and passes `scope.services.signOut` to the overview and `scope.services.requestStepUp` to the screens with sensitive actions.
- `lib/src/data/`: `AccountData` (the repository binding), `AccountRepository` (abstract), `FakeAccountRepository` (demo mode, with sample data) and `ApiAccountRepository` (live mode). The real one calls `IdentityRoutes` and `AgreementsRoutes` for every section. Registering a passkey asks its name, then makes it with `ShellServices.createPasskey` (the browser's WebAuthn in the web shell) and registers it; where the platform has no passkeys (the mobile shell), `canRegisterPasskey` is false and the security screen hides the button.
- `lib/src/screens/`: screens, gathered in `screens.dart`. Each screen has its own `AppBar`.
- `lib/src/screens/widgets/account_widgets.dart`: components shared by the screens, such as `AccountRowCard`; the dialogs of every edit, code and confirmation are `FieldsDialog` from `ui`. `StepUpGate` from `shell_core` asks the shell for step-up when `AccountAccess.stepUp` is not met.
- `lib/src/shared/constants/`: base route, sizes and `AccountAccess.stepUp` (window of `MfaRules.stepUpMaxAgeMinutes`). Together with `shared/enums`, it is the only thing the manifest loads upfront.
- Dates are shown with `formatDate` and `formatDateTime` from `packages/utils`, in the user's locale and time zone.
- `lib/src/l10n/`: own texts in `app_es.arb` (template) and `app_en.arb`. Shared words (cancel, retry, confirm, close, loading, sign out and errors) come from `AppLocalizations` in the `i18n` package.
  - After changing the ARB files, run `flutter gen-l10n` and commit `lib/src/l10n/generated/`.

## Tests

```sh
flutter gen-l10n && flutter analyze && flutter test
```
