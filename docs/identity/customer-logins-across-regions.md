# Joined customer logins across regions

Status: designed, not built. It is built together with the second deployed region, because nothing here can be tested end to end while every environment deploys one region (F12).

## Today

A customer may join their accounts at several businesses under one login (G13c), but only within one region:

- `customer_login_accounts` in identity's catalog of the region says which accounts share a login.
- Each account keeps its own copy of the password hash in the shard of its business, so a sign-in reads one shard.
- A password change writes every copy, the session's own account last.
- A business of another region is not in the region's tenant directory, so a link to it answers like an unknown business.

## What changes

### The index

- `customer_login_accounts` gains `region`: the region of the business of each account.
- Every region that holds an account of a login keeps the whole membership of that login, every region's rows included. The rows are routing data (ids, region, time of the link), with no personal data, like `identity_lookup`.
- The region where the link starts writes its own catalog first, then each other region of the login through `identity.customer-logins.replicate.v1` with the full membership and a version that grows on each change. A region applies a membership only if its version is newer, so retries and out-of-order deliveries converge.
- Each region still takes its advisory lock on the login, and the cap of `IdentityLimits.maxCustomerLoginAccounts` is checked in the region that starts the change, on the membership it holds. Two links started at once in two regions can pass the cap by one; the later replication answers `LimitReached` and the starting region takes its account out again.

### Calls between regions

Identity of one region calls identity of another through new internal RPCs, never through another region's database:

| RPC                                        | Served by                         | Does                                                                                                                                                                |
| ------------------------------------------ | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `identity.customer-logins.prove.v1`        | the region of the joining account | Checks the business slug, the email and the password under that business's sign-in lockout and answers the account, or `IDENTITY.AUTH.INVALID_CREDENTIALS` as today |
| `identity.customer-logins.set-password.v1` | the region of each account        | Writes the hash on the account and closes its sessions (`password_changed`); idempotent by account and hash                                                         |
| `identity.customer-logins.replicate.v1`    | every region of the login         | Stores the membership of a login if its version is newer                                                                                                            |

- The password never travels between regions, only its hash and only to accounts of the same login. The proof call carries the password once, to the region that holds the account it proves, as a sign-in there would.
- The platform needs one change: an internal RPC addressed to a peer region. `REGIONS` gains `internalApiBaseUrl` for each region, and the internal client takes the region as an option of the call, signs as today and sends it to that URL. A call without the option keeps going to the service of its own region.
- In AWS, VPC Lattice is regional. The calls between regions go through a private endpoint of each region's identity reached over the peering between the regions' VPCs, signed with SigV4 and checked against the caller role of the other region's identity. The network stack of the second region adds the peering and the endpoint.

### Flows

- **Link.** The session's region asks the target region to prove the account. If the business is in its own region it proves it locally, as today. Then it joins the account in its catalog, replicates the membership, and sets the session's hash on the joined account through `set-password` in its region.
- **Password change.** The session's region checks the current password, then calls `set-password` for every account of the login in other regions, then writes the accounts of its own region, the session's own account last. A failure in another region leaves the old password working where the customer is, and a retry of the same request finishes it, as today.
- **Unlink.** The region of the session removes the account from the membership and replicates it. The account keeps its current hash.
- **Switch.** A switch to a business of another region answers `PLATFORM.SHARDING.WRONG_REGION` with that region's `apiBaseUrl`; the client repeats the switch there with the same session token. The other region accepts a customer token issued by a region of the same login only on `POST /v1/customer/switch`, verified with that region's issuer from `REGIONS`, and opens its own session with the `amr` and `auth_time` of the token.
- **Tenant move between regions.** A business that moves takes its accounts along; the move updates `region` on the rows of its accounts and replicates each login they belong to.

### Tests

- A unit test of each use case with an in-memory peer-region double: proof, partial failure of `set-password`, replication order and the cap race.
- An integration test with two identity apps in one process, each with its own catalog and shards and its own `SERVICE_REGION`, calling each other over HTTP with HMAC signing.

## Why it waits

Each region would need the second region's URL, issuer and network path, and the platform change to address a peer region would ship untested by any deployed environment. The design above stays the plan; the decision in `docs/decisions.md` records when it is built.
