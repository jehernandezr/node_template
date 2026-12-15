# Reference architectures

These documents test the template against products it does not ship with. Each one designs a real system on top of the platform, says which platform pieces it reuses as they are, and names what the template is missing to build it without inventing infrastructure inside a service.

| Document                       | System                                                                                   |
| ------------------------------ | ---------------------------------------------------------------------------------------- |
| [cinema.md](cinema.md)         | A cinema chain: cities, venues, auditoriums, showtimes, seat booking, cart, concessions  |
| [banking.md](banking.md)       | A bank core: account hierarchy, double-entry ledger, Bre-B, ACH and PSE, reconciliation  |
| [accounting.md](accounting.md) | Accounting for companies (IFRS for Colombia, DIAN) and for natural persons               |
| [streaming.md](streaming.md)   | Video and audio streaming: live and on demand, transcoding, DRM, CDN, playback analytics |

## What the template already covers

Every system below reuses these pieces unchanged:

- Identity with MFA, passkeys, sessions, API keys, groups and permissions as enums, and the access matrix.
- Multitenancy with RLS, sharding by tenant (tenant → region → shard group → logical shard → instance), `KeyedDatabaseSet` for data routed by a key that is not a tenant, and the tenant move.
- Typed contracts for routes, internal RPCs, events, queues and errors, validated on both sides.
- The message bus with outbox, idempotent consumers, retries and dead letters.
- Sagas with compensation, deadlines and manual intervention.
- Real time (Socket.IO and SSE), notifications (email, push, in-app), scheduled jobs with a distributed lock.
- Plans, entitlements, quotas and metering for the SaaS tenant that runs the product.
- Hybrid search with `pgvector` and `tsvector`, the AI module, feature flags, resilience (retries, breakers, bulkheads, load shedding) and Bloom filters.
- Auditing (`@Audited` trigger into `audit_log`), traceability by `traceId` and OpenTelemetry.
- AWS infrastructure in Terraform per stack, the emulator deploy in CI and the runbooks.

## What the template is missing

The gaps repeat across systems. They are listed once here, ordered by how many systems need them; each system document refers to them by their id.

| Id  | Capability                            | What to add                                                                                                                                                                                                                 | Cinema | Bank | Accounting | Streaming |
| --- | ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----: | :--: | :--------: | :-------: |
| G1  | Files service                         | Build the planned `files` service and the `FileStorage` port (upload intents, presigned URLs, scan, retention). Statements, receipts, supports, posters and media all need it                                               |   ✓    |  ✓   |     ✓      |     ✓     |
| G2  | Customer payments                     | A `PaymentGateway` port for end-customer payments (card, PSE, Nequi, Daviplata, Bre-B) with real adapters, payment intents, webhooks and refunds. Today `billing` only charges the SaaS tenant and has no real provider     |   ✓    |  ✓   |            |     ✓     |
| G3  | Idempotency keys on public endpoints  | `@Endpoint({ idempotent: true })` reads `Idempotency-Key`, stores the first response in `IdempotencyStore` and replays it. Internal RPCs and consumers already have it; HTTP does not                                       |   ✓    |  ✓   |     ✓      |     ✓     |
| G4  | Decimal arithmetic                    | A `Decimal` value object on `bigint` with an explicit scale and rounding mode, and `Money` on top of it. Rates, interest, FX, unit prices and taxes do not fit integer minor units in a `number`                            |   ✓    |  ✓   |     ✓      |           |
| G5  | Double-entry ledger                   | `@platform/ledger`: append-only journal, balanced entries, accounts with a normal side, balances per period, reversal instead of update, hash chain. Banking and accounting are built on it; `billing` could post to it too |        |  ✓   |     ✓      |           |
| G6  | Holds with expiry                     | `@platform/holds`: reserve a scarce unit (seat, stock, funds) for a TTL in Valkey, confirm it into PostgreSQL under a unique constraint, and release it on expiry with an event                                             |   ✓    |  ✓   |            |           |
| G7  | Partner integrations                  | An integration kit: mTLS clients, JWS/PGP message signing, SFTP exchange (AWS Transfer Family), fixed-width and delimited file codecs, exchange windows as jobs, and a sandbox double per partner in the emulator           |        |  ✓   |     ✓      |     ✓     |
| G8  | Reconciliation engine                 | Match internal records against external statements by rules (exact, tolerance, many-to-one), keep the unmatched as exceptions with a work queue in the backoffice                                                           |   ✓    |  ✓   |     ✓      |           |
| G9  | Approvals (maker-checker)             | A request that needs one or more approvers by amount or permission before a use case runs, with limits per role, built on sagas and the access matrix                                                                       |        |  ✓   |     ✓      |           |
| G10 | Immutable records and legal retention | S3 Object Lock buckets, an archive job that moves closed periods to them, and retention by record type (ten years for accounting books in Colombia)                                                                         |        |  ✓   |     ✓      |     ✓     |
| G11 | Long-running and heavy workers        | A worker runtime for jobs that last minutes or hours or need a GPU (ECS tasks or AWS Batch), with progress, cancellation and resumption. Today jobs run inside the always-on worker                                         |        |  ✓   |     ✓      |     ✓     |
| G12 | High-volume event analytics           | A stream (Kinesis or Kafka) and an analytical store (ClickHouse, or S3 with Athena) behind a port. `reports` projections are fine for business reports but not for millions of player or seat-map events                    |   ✓    |      |            |     ✓     |
| G13 | Guest and anonymous customers         | A customer identity separate from the tenant's staff: guest checkout, social login, phone OTP, and later linking a guest to an account                                                                                      |   ✓    |      |            |     ✓     |
| G14 | Places and time zones                 | Countries, cities and venues with coordinates and a time zone per place; PostGIS for "near me"; times stored in UTC and shown in the place's zone                                                                           |   ✓    |      |            |           |
| G15 | Pricing, promotions and taxes         | A rules engine for price lists, discounts, coupons and bundles, and tax rules per item category and jurisdiction (IVA, impuesto al consumo, withholdings)                                                                   |   ✓    |      |     ✓      |     ✓     |
| G16 | Electronic invoicing provider         | A port to a DIAN technology provider: electronic invoice, credit and debit notes, support document and electronic payroll, with CUFE/CUDE and the status callbacks                                                          |   ✓    |      |     ✓      |     ✓     |
| G17 | Compliance screening                  | Ports for sanction and PEP list screening, KYC identity verification and transaction monitoring rules (SARLAFT)                                                                                                             |        |  ✓   |            |           |
| G18 | Waiting room                          | A virtual queue in front of a flash sale (premieres, big releases): tokens issued in order and admitted at a rate the backend holds                                                                                         |   ✓    |      |            |     ✓     |
| G19 | Media pipeline                        | Ingest (RTMP, SRT, WebRTC), transcoding, HLS/DASH/CMAF packaging, DRM keys, CDN signed cookies and URLs                                                                                                                     |        |      |            |     ✓     |
| G20 | Regulatory reports                    | Generators of the formats regulators ask for, versioned per year: DIAN exogenous information, the Superfinanciera formats, tax returns. A template per report and a checked sample per version                              |        |  ✓   |     ✓      |           |

## What the generator needs

Building any of these products starts with `nx g`, so the template itself needs:

1. **Archetypes per service.** `nx g service <name> --archetype crud|ledger|catalog|integration|media-worker`. Each archetype brings its modules, ports, jobs, sample tests and Terraform `service-base` values, so a ledger service starts with its journal tables and a partner integration starts with its sandbox double.
2. **Optional capabilities per product.** One file at the root (for example `platform.capabilities.json`) that turns on `files`, `ledger`, `holds`, `payments`, `media` or `analytics`. The generator, the Nest modules, the Terraform stacks and the CI jobs read it, and nothing that is off is built or deployed.
3. **Removing the demo services.** `tasks` and `reports` show how a service is written; a product should be able to drop them with one generator that also removes their contracts, front microfrontend, Terraform and docs.
4. **Infrastructure modules for the new pieces.** Terraform and emulator support for S3 Object Lock, AWS Transfer Family (SFTP), Kinesis, AWS Batch or ECS run tasks, MediaConvert and MediaLive (or FFmpeg on ECS), CloudFront signed cookies, PrivateLink or site-to-site VPN for partners, and KMS keys per tenant.
5. **One reference product per archetype in CI.** A small app per archetype that the generator creates and CI builds, tests and deploys to the emulator, so a change to the platform that breaks an archetype fails a pull request.

## Other systems of the same kind

The same gaps show up in other common products:

| System                                 | Close to         | Gaps it needs most           |
| -------------------------------------- | ---------------- | ---------------------------- |
| Event ticketing, concerts, sports      | Cinema           | G6, G18, G2, G13             |
| Appointments (clinics, salons, hotels) | Cinema           | G6, G14, G2                  |
| E-commerce and marketplaces            | Cinema           | G2, G6 (stock), G15, G16, G8 |
| Wallets and lending                    | Bank             | G5, G4, G7, G17, G9          |
| Insurance (policies and claims)        | Bank, accounting | G5, G9, G10, G20, G1         |
| Payroll                                | Accounting       | G4, G16, G20, G9             |
| Clinical records (FHIR)                | Files, approvals | G1, G10, G7                  |
| Online courses (LMS)                   | Streaming        | G19, G1, G2, G12             |
| IoT telemetry and fleet tracking       | Streaming        | G12, G14, G11                |
