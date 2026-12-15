# Reference architectures

These documents test the template against products it does not ship with. Each one designs a real system on top of the platform, says which built pieces it reuses as they are, and names what the template is missing so that no service has to invent its own infrastructure.

| Document                       | System                                                                                   |
| ------------------------------ | ---------------------------------------------------------------------------------------- |
| [cinema.md](cinema.md)         | A cinema chain: cities, venues, auditoriums, showtimes, seat booking, cart, concessions  |
| [banking.md](banking.md)       | A bank core: account hierarchy, double-entry ledger, Bre-B, ACH and PSE, reconciliation  |
| [accounting.md](accounting.md) | Accounting for companies (IFRS for Colombia, DIAN) and for natural persons               |
| [streaming.md](streaming.md)   | Video and audio streaming: live and on demand, transcoding, DRM, CDN, playback analytics |

## What the template has today

Built, and reused by every system below as it is:

- **Identity**: users, passwords, MFA (TOTP), passkeys, sessions, devices, API keys, invitations, groups, permissions as enums and the generated access matrix. Access tokens are ES256 JWTs with key rotation.
- **Multitenancy and data**: RLS by tenant, sharding (tenant → region → shard group → logical shard → instance), `KeyedDatabaseSet` for data routed by a key that is not a tenant, replicas, the tenant move between shards and regions, `@Audited` tables with an `audit_log` trigger, and `UserErasureCycle` for erasing a user.
- **Contracts**: routes, internal RPCs, events, queues and errors in zod, validated on both sides and generated for the Dart front.
- **Messaging**: SNS and SQS with outbox, idempotent consumers (`ProcessedMessageStore`), retries and dead letters; internal RPCs over HTTP or a direct Lambda invocation, idempotent on the callee.
- **Sagas**: `backend/apps/sagas` with compensation, forward-only steps, deadlines, suspension and manual intervention from the backoffice.
- **Shared libraries**: scheduled jobs (`ScheduledJob`, interval or UTC cron, `JobLock` for exclusive runs), rate limiting, cache, quotas and metering, feature flags from configuration, Bloom filters, resilience (timeouts, retries, circuit breakers, bulkheads), text and hybrid search on PostgreSQL (`tsvector`, `pgvector`).
- **Real time**: SSE and Socket.IO, one stream per user with presence.
- **Services**: `identity`, `billing` (plans, subscriptions, usage, invoices and dunning for the SaaS tenant), `notifications` (email through SES, in-app inbox, preferences), `reports`, `sagas`, `backoffice-api`, and `tasks` as the sample business service.
- **Front**: Flutter web and mobile shells with deferred microfrontends.
- **Infrastructure**: Terraform per stack on AWS (VPC, RDS, ElastiCache, ECS Fargate, Lambda, API Gateway, CloudFront, SES, VPC Lattice), one-off ECS tasks per service at deploy, the AWS emulator deploy in CI, OpenTelemetry to OpenObserve, and the runbooks.

`ARCHITECTURE.md` also describes pieces marked **planned, not built**: the files service, the AI module, push from our own server, webhooks, flags in the database, load shedding, the agreements service and moving a whole shard. The gaps below count them as missing.

## What the template is missing

The gaps repeat across systems. They are listed once here; each system document refers to them by their id.

| Id  | Capability                            | What to add                                                                                                                                                                                                                                                                 | Cinema | Bank | Accounting | Streaming |
| --- | ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :----: | :--: | :--------: | :-------: |
| G1  | Files service                         | Build the planned `files` service and its `FileStorage` port: upload intents, presigned and multipart uploads, malware scan, retention. Statements, receipts, supports, posters and media all need it                                                                       |   ✓    |  ✓   |     ✓      |     ✓     |
| G2  | Customer payments                     | A `PaymentGateway` port for end-customer payments (cards, PSE, wallets such as Nequi and Daviplata, Bre-B) with real adapters, payment intents, captures, refunds and the gateway's notifications. Today `billing` charges only the SaaS tenant, with a fake or no provider |   ✓    |      |            |     ✓     |
| G3  | Idempotency keys on public routes     | `@Endpoint` reads `Idempotency-Key` on routes that declare it, stores the first response in `IdempotencyStore` and replays it. Internal RPCs and consumers already deduplicate; public HTTP routes do not                                                                   |   ✓    |  ✓   |     ✓      |     ✓     |
| G4  | Decimal arithmetic                    | A `Decimal` value object on `bigint` with an explicit scale and rounding mode. `Money` holds integer minor units in a `number`, which is right for amounts but not for rates, interest, exchange rates, unit prices with more decimals or tax bases                         |   ✓    |  ✓   |     ✓      |           |
| G5  | Double-entry ledger                   | `@platform/ledger`: append-only journal, entries balanced per currency, accounts with a normal side, balances per account and day, reversals instead of updates, period close. Banking and accounting are built on it                                                       |        |  ✓   |     ✓      |           |
| G6  | Holds with expiry                     | `@platform/holds`: reserve a scarce unit (a seat, stock, funds) for a TTL in Valkey, confirm it in PostgreSQL under a unique constraint, and release it on expiry                                                                                                           |   ✓    |      |            |           |
| G7  | Partner integrations                  | An integration kit: mTLS clients, message signing (JWS, PGP), SFTP exchange (AWS Transfer Family), fixed-width and delimited file codecs, exchange windows as jobs, and a sandbox double per partner in the emulator                                                        |   ✓    |  ✓   |     ✓      |           |
| G8  | Reconciliation                        | Match internal records against external statements by rules (exact, tolerance, many-to-one) and keep the unmatched as exceptions with an owner, worked from the backoffice                                                                                                  |   ✓    |  ✓   |     ✓      |           |
| G9  | Approvals (maker-checker)             | An action that needs one or more approvers by amount or permission before it runs, with limits per role, built on sagas and the access matrix                                                                                                                               |        |  ✓   |     ✓      |           |
| G10 | Immutable records and legal retention | S3 Object Lock buckets, an archive job that moves closed periods there, and retention by record type (ten years for accounting books and supports in Colombia)                                                                                                              |        |  ✓   |     ✓      |     ✓     |
| G11 | Long and heavy jobs                   | Jobs started by the application that last minutes or hours or need a GPU (ECS run tasks or AWS Batch), with progress, cancellation and restart. Today jobs run inside the always-on worker, and one-off ECS tasks only run at deploy                                        |        |  ✓   |     ✓      |     ✓     |
| G12 | High-volume event analytics           | A stream (Kinesis or Kafka) and an analytical store (ClickHouse, or S3 with Athena) behind ports. `reports` projections serve business reports, not millions of player heartbeats                                                                                           |   ✓    |      |            |     ✓     |
| G13 | Customers as an audience              | Customers of the tenant's business, separate from its staff: sign-up, social login, phone OTP, guest checkout and linking a guest to an account later. Today every user is staff of a tenant                                                                                |   ✓    |  ✓   |     ✓      |     ✓     |
| G14 | Places and time zones                 | Countries, cities and venues with coordinates and a time zone per place, PostGIS for "near me", times stored in UTC and shown in the place's zone                                                                                                                           |   ✓    |      |            |           |
| G15 | Pricing, promotions and taxes         | Price lists, discounts, coupons and bundles, and tax rules per item category and jurisdiction (VAT, consumption tax, withholdings, municipal ICA), versioned by date                                                                                                        |   ✓    |      |     ✓      |     ✓     |
| G16 | Electronic invoicing                  | A port to a DIAN technology provider: electronic invoice, equivalent documents (POS, cinema tickets), credit and debit notes, support document and electronic payroll, with CUFE or CUDE and the DIAN status                                                                |   ✓    |      |     ✓      |     ✓     |
| G17 | Compliance screening                  | Ports for sanction and PEP list screening, identity verification (KYC) and transaction monitoring rules (SARLAFT)                                                                                                                                                           |        |  ✓   |            |           |
| G18 | Waiting room                          | A virtual queue in front of a flash sale: tokens issued in order and admitted at the rate the backend can take                                                                                                                                                              |   ✓    |      |            |     ✓     |
| G19 | Media pipeline                        | Ingest (RTMP, SRT), transcoding, HLS and DASH packaging over CMAF, DRM key exchange, CloudFront signed cookies                                                                                                                                                              |        |      |            |     ✓     |
| G20 | Regulatory reports                    | Generators of the formats regulators ask for, versioned per year: DIAN exogenous information, Superfinanciera and UIAF reports, tax return drafts                                                                                                                           |        |  ✓   |     ✓      |           |
| G21 | Webhooks                              | Build the planned `SignatureVerifier` and signature-authenticated routes for incoming webhooks (payment gateways, DIAN provider), and the outgoing webhooks module                                                                                                          |   ✓    |      |     ✓      |     ✓     |
| G22 | Broadcast channels in real time       | Publish to a topic that many viewers follow (a showtime's seat map, a live chat). Today `RealtimePublisher` appends to one user's stream                                                                                                                                    |   ✓    |      |            |     ✓     |
| G23 | Push                                  | Build the planned APNs, FCM and Web Push senders. Today deployed environments use the `none` push sender                                                                                                                                                                    |   ✓    |  ✓   |     ✓      |     ✓     |
| G24 | AI module and embeddings              | Build the planned `@platform/ai` and a real `EmbeddingProvider`. Hybrid search exists, but only a test embedding provider does                                                                                                                                              |        |      |     ✓      |     ✓     |
| G25 | Signing and encryption keys           | A `Signer` and `KeyManagement` port on KMS for tokens other than access tokens (ticket QR codes, playback tokens), field-level encryption and keys per tenant                                                                                                               |   ✓    |  ✓   |            |     ✓     |

## What the generator needs

A product starts from `pnpm nx run generators:service -- --name=<n>`, so the template itself needs:

1. **Archetypes per service.** An `--archetype` option (`crud`, `ledger`, `integration`, `media-worker`) that brings the modules, ports, jobs, sample tests and `service-base` tfvars of that kind of service, so a ledger service starts with its journal tables and a partner integration with its sandbox double.
2. **Optional capabilities per product.** One file at the root that turns on `files`, `ledger`, `holds`, `payments`, `media` or `analytics`. The generators, the Nest modules, the Terraform stacks and the CI jobs read it, and nothing that is off is built or deployed.
3. **Removing the sample service.** `tasks` and its `tasks` microfrontend show how a service is written; a product should drop them with one generator that also removes their contracts, Terraform and docs.
4. **Infrastructure for the new pieces.** Terraform and emulator support for S3 Object Lock, AWS Transfer Family, Kinesis, AWS Batch or ECS run tasks started by a service, MediaConvert and MediaLive, CloudFront signed cookies, site-to-site VPN or PrivateLink to partners, and KMS keys per tenant.
5. **A reference product per archetype in CI.** A small app per archetype that the generator creates and CI builds, tests and deploys to the emulator, so a platform change that breaks an archetype fails its pull request.

## Other systems of the same kind

| System                                 | Close to         | Gaps it needs most                |
| -------------------------------------- | ---------------- | --------------------------------- |
| Event ticketing, concerts, sports      | Cinema           | G6, G18, G2, G13, G22             |
| Appointments (clinics, salons, hotels) | Cinema           | G6, G14, G2, G13                  |
| E-commerce and marketplaces            | Cinema           | G2, G6 (stock), G15, G16, G8      |
| Wallets and lending                    | Bank             | G5, G4, G7, G17, G9               |
| Insurance (policies and claims)        | Bank, accounting | G5, G9, G10, G20, G1              |
| Payroll                                | Accounting       | G4, G16 (electronic payroll), G20 |
| Clinical records (FHIR)                | Files, approvals | G1, G10, G7, G25                  |
| Online courses                         | Streaming        | G19, G1, G2, G12                  |
| IoT telemetry and fleet tracking       | Streaming        | G12, G14, G11                     |
