# mf_organization

Microfrontend for administering the organization of the session, for web and mobile. It exports `organizationManifest`, and all its routes live under `/organization` (`OrganizationPaths`). Demo mode uses `FakeOrganizationRepository`; live mode uses `ApiOrganizationRepository` over the tenant routes of `IdentityRoutes`.

## Routes

- `/organization` (`identity:members:read`): the members with the names of their groups, and links to the invitations and the settings when the session may open them. With `identity:members:manage`, a member's groups are changed and a member is removed after a confirmation.
- `/organization/invitations` (`identity:invitations:manage`): every invitation with its state and expiry. A new one takes an email and groups; a pending one is revoked.
- `/organization/access` (`identity:members:read`): the groups with their member count and roles, and the roles with their permissions. `identity:groups:manage` creates, renames and deletes groups and picks their roles; `identity:roles:manage` creates, changes and deletes roles. System groups and roles keep their name, and the permissions show their codes.
- `/organization/members/customer-access` (`identity:customers:read`): what the customers of the business may do: the permission catalog, the rule sets built from it and the customer groups with their rule sets. `identity:customer-access:manage` changes all three; picking the rule sets of a group grants and revokes the difference. A key in use by a rule set or grant cannot be removed.
- `/organization/service-accounts` (`identity:service-accounts:manage`): each service account with its permissions and API keys. An account is created, changed and deleted (its keys are revoked with it). With `identity:api-keys:manage`, a live or test key is created and an active key rotated, and the new secret is shown once; a key is revoked at once.
- `/organization/settings` (`identity:tenant:manage`): the name, identifier and region of the organization, and its name change.

Changing groups, removing a member, inviting, picking the roles of a group, changing a role, and every service account and key change but a deletion ask for a recent second factor first with `StepUpGate` from `shell_core` and the shell's step-up, as the API does.

## Structure

- `lib/src/data/`: `OrganizationRepository`, `FakeOrganizationRepository`, `ApiOrganizationRepository` (walks every page of the listings) and `OrganizationData`.
- `lib/src/screens/`: one controller and one screen per route, `OrganizationScreens` (the deferred bridge) and `widgets/organization_widgets.dart` with `PickDialog`, which ticks groups, roles or permissions and can ask for a text such as an email or a name, `ItemCard` and `SectionHeader`, and the `confirm`, `askName` and `report` helpers over `FieldsDialog` from `ui`.
- `lib/src/shared/`: paths, access rules, the repository operations `GroupedItems`, which names the groups of a member or invitation, `AccessCatalog`, which names the roles of a group, `CustomerAccessCatalog`, which names the rule sets of a customer group, and `ServiceAccountKeys`, an account with its keys.

## Tests

```sh
flutter gen-l10n && flutter analyze && flutter test
```
