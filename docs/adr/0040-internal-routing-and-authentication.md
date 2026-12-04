# 0040. Internal routing and authentication per runtime

- Status: Accepted
- Date: 2026-11-26
- Revision: 2026-11-30 (the identity header is dropped on every entry path but the Lattice one, the HMAC signature carries a format version, and per-operation authorization gets a condition; [2026-11-29 verdict](../audits/2026-11-29-architecture-verdict.md), B-01 and I-13, and the F12-20 review; built by [correction cycle C1](../plan/f12-infra-and-deployment.md#correction-cycles-2026-11-29-verdict))
- Revision: 2026-12-03 (internal certificates outside the Lattice path; [2026-12-03 verdict](../audits/2026-12-03-architecture-verdict.md), N-08; built by [correction cycle D1](../plan/f12-infra-and-deployment.md#correction-cycles-2026-12-03-verdict))
- Related: [ADR 0020](0020-terraform-stacks-and-runtime-per-service.md), [ADR 0021](0021-valkey-adapter.md), [ADR 0039](0039-runtime-matrix-per-service.md)

## Context

Services call each other through `POST /internal/operations/:operationId` and require `INTERNAL_API_BASE_URLS`, which no stack produces. Three designs competed: Service Connect, Cloud Map and the internal ALB. Service Connect and Cloud Map do not reach Lambda, and the internal ALB cannot verify SigV4. Authentication is HMAC with one shared secret, which gives no caller identity, and `INTERNAL_API_SIGNER=sigv4` has a client but no verifier on the server.

## Decision

- **Routing: Amazon VPC Lattice.** The `platform` stack creates one service network per environment, associates the VPC and creates one Lattice service per entry of the service catalog (`services` in its tfvars, one per service folder), with an HTTPS listener whose default action answers 404. Each `service` stack adds a listener rule for `/internal/operations/*` that forwards to its target group: type `IP` for a Fargate API (attached through `vpc_lattice_configurations` of `aws_ecs_service`, on the Lattice target port `api.lattice_port`, 3001 by default, apart from the container port the internal ALB reaches) or type `LAMBDA` for a Lambda API. The API target security group admits the Lattice target port only from the `com.amazonaws.<region>.vpc-lattice` managed prefix list.
- **Callers.** The API, the worker and the Lambda consumers call the same way: every component is in the VPC, and egress stays 443 only.
- **Base URLs.** `platform` outputs `internal_service_urls` (service name to `https://<lattice dns>`). The `service-base` stack builds `INTERNAL_API_BASE_URLS` with the entries of its callees only, so the one-off tasks get it too ([ADR 0043](0043-deploy-migrations-and-rollback.md)).
- **Callees come from code.** The contract export adds `callees` per service to `topology.json`, from the list each service passes to `SignedInternalHttp`. The drift check already covers `topology.json`.
- **Authentication in AWS: SigV4 with IAM.** Lattice auth type is `AWS_IAM`. The auth policy of each Lattice service allows `vpc-lattice-svcs:Invoke` only to the task and function roles of the services that list it as a callee, matched with `aws:PrincipalArn` against the role name pattern `<prefix>-<caller>-*`, so a callee can be applied before its caller's `service-base` on a first deploy. Lattice also requires an identity-based allow, so `service-base` gives every task and function role of a service, one-off and migrate included, an inline policy that allows `vpc-lattice-svcs:Invoke` on `<lattice service arn>/*` of each of its callees and nothing else. Callers sign with `INTERNAL_API_SIGNER=sigv4` and `INTERNAL_API_SIGV4_SERVICE=vpc-lattice-svcs` (a new `SigV4Service.VpcLattice`), with `x-amz-content-sha256: UNSIGNED-PAYLOAD`, because Lattice does not support payload signing. `traceparent` is sent unsigned, by SigV4 and by HMAC: the HTTP instrumentation of the caller replaces it with its own span after the call is signed, so a signed `traceparent` fails every call once telemetry is on (found by the simulated deploy of [ADR 0049](0049-aws-emulator-stack-and-simulated-deploy.md)).
- **Server side.** `INTERNAL_API_AUTH=iam` selects a new `LatticeIdentityAuthenticator` in `@platform/internal-api`: it reads the caller role from the `x-amzn-lattice-identity` header, maps the role name `<prefix>-<service>-*` to the caller service, rejects unknown roles with 401, and puts the caller service in the call context for audit and traces. The header is trusted only on the Lattice entry, which admits traffic from Lattice alone. `service-base` sets `INTERNAL_API_ROLE_PREFIX` (the environment `name_prefix`) and `INTERNAL_API_CALLERS` (the services whose callees name this one). A Lambda target receives the caller in the event's `requestContext.identity`; `LambdaBootstrap` turns it into the same header, drops any copy the request carried and forwards the call to the Lattice target listener of the service on loopback. A Fargate API listens for Lattice on its own port, which the `service-fargate` module maps and passes as `LATTICE_PORT`. That listener records the identity of each request in `LatticeEntries` before the application sees it. Every entry path other than the Lattice one (the API Gateway and Function URL mapper, and the HTTP middleware of `HttpApplicationSetup`) deletes `x-amzn-lattice-identity` before the request reaches a controller, and `InternalApiController` takes the caller identity only from `LatticeEntries`, so a request that did not enter through the Lattice translator or the Lattice target port carries none and gets 401.
- **Locally and outside AWS: HMAC.** `INTERNAL_API_AUTH=hmac` keeps the shared secret. The verifier accepts `INTERNAL_API_SHARED_SECRET` and an optional `INTERNAL_API_SHARED_SECRET_PREVIOUS`, so a rotation overlaps. With `iam`, the shared secret is not required. The signed text starts with a format version, which the signer also sends in `x-internal-signature-version`; a verifier that receives another version, or none, answers 401 and logs both versions. A change of the signed text takes a new version, so callers and callees from builds that sign differently fail with a clear log instead of a bare 401.
- **Never public.** The HTTP API only gets the `route_prefixes` of each service; a validation in the `service` stack rejects `/`, any prefix under `/internal` and any route or real-time pattern whose wildcard could reach it, real-time rules need a path pattern (a host alone would match `/internal`), and the internal ALB rules only match public prefixes.
- **Cross region.** F12 is single region ([ADR 0042](0042-region-and-catalog-model.md)). Calls to another region go, when a second region exists, to that region's HTTP API with an `AWS_IAM` route and `SigV4Service.ExecuteApi`; that is decided with the second region.
- **One SigV4 implementation.** `SigV4Signer` on `@smithy/signature-v4` signs every request; the hand-written signing of `ElastiCacheIamAuthTokenProvider` moves onto its `presign`.
- **Per-operation authorization** (which caller may call which operation) is not in F12. Lattice enforces service to service; the operation allowlist is a backlog item. It is built before a service that another team owns joins the service network.

## Consequences

### Positive

- One path for every runtime pair, and caller identity from IAM instead of a shared secret.
- No private DNS zone, no internal certificates on the Lattice path and no extra ingress rules besides the Lattice prefix list. The two ALB hops inside the VPC take a certificate in `staging` and `prod` ([ADR 0045](0045-edge-domains-and-real-time.md)).

### Costs

- Lattice charges per service-hour and per request, about 20 USD a month per service at low traffic.
- `LambdaBootstrap` must accept the Lattice event format (version 2.0) for internal calls, besides the API Gateway one.
- LocalStack does not emulate Lattice: the path is proven only in the `dev` deploy.

## Alternatives considered

- Service Connect with a `<svc>.internal` alias (general review): no Lambda, and still no caller identity.
- Internal ALB with host-header rules: needs a private certificate or plain HTTP, and cannot verify SigV4.
- Per-caller HMAC secrets: identity is "whoever holds the key", and every callee holds every caller's key.
