# mf_webhooks

Microfrontend Webhooks. It exports `webhooksManifest`, and all its routes live under `/webhooks` (`WebhooksPaths`). It serves demo and live shells: in demo the data comes from `FakeWebhooksRepository`, in live from the webhooks API through `ApiWebhooksRepository`.

Access is `WebhooksAccess.manage`, the rule of the API: the `webhooks:manage` permission, the `webhooks` plan feature and a second factor within the step-up window.

## Routes

- `/webhooks`: the endpoints of the tenant with their status and events, and a dialog that registers one and shows its signing secret once.
- `/webhooks/:id`: one endpoint, a child of the list so it has a back button. It rotates the secret after a confirmation and shows the new one once, enables a disabled endpoint, removes the endpoint, and lists its latest deliveries, where a failed one is sent again.

Each screen is a `StatelessWidget` that gets its controller with `ControllerBuilder`. The screens are gathered in `lib/src/screens/webhooks_screens.dart` (`WebhooksScreens.list` and `WebhooksScreens.detail`), which the manifest calls from the deferred library. Each one takes its repository from the `MicrofrontendScope` of the current identity, through `WebhooksData`. The list reloads when the repository's `changes()` emits.

## Tests

```sh
flutter analyze
flutter test
```
