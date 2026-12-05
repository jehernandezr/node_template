# 0045. Edge, domains and real time

- Status: Accepted
- Updated: 2026-11-29 (the listener rule takes the current and previous X-Origin-Verify values)
- Date: 2026-11-26
- Revision: 2026-12-03 (`edge` reads `global`, and the hops inside the VPC; [2026-12-03 verdict](../audits/2026-12-03-architecture-verdict.md), N-02 and N-08; built by [correction cycle D1](../plan/f12-infra-and-deployment.md#correction-cycles-2026-12-03-verdict))
- Related: [ADR 0011](0011-real-time-socketio-sse.md), [ADR 0028](0028-real-time-one-stream-per-user.md), [ADR 0034](0034-live-front-repositories-sse-region.md)

## Context

The real-time ALB is public, outside CloudFront and WAF, with `TRUST_PROXY_HOPS=2`, so the client IP can be spoofed. The tfvars have no real-time certificate. `REALTIME_AUTH=cookie` reads a cookie no service issues. The web is published with year-long `immutable` caching on files whose names carry no hash. ARCHITECTURE says SSE uses the session cookie and is served by `realtime`, while the front sends a bearer token to `notifications`.

## Decision

- **Domains.** `common.tfvars` sets `domain`. Web at `app.<env>.<domain>` and API at `api.<env>.<domain>`; prod drops `<env>`. A later region uses `<code>.api.<domain>`. One ACM certificate in `us-east-1` for CloudFront (`global` stack, [ADR 0042](0042-region-and-catalog-model.md)). The real-time ALB is reached at the origin hostname `realtime-<code>.<env>.<domain>` (prod drops `<env>`); the `platform` stack owns its regional ACM certificate, validated by DNS, and its alias record, because it owns the ALB listener. The `edge` stack reads the CloudFront certificate and the hosted zone from the `global` remote state and builds its aliases from `domain` in `common.tfvars`. No value is copied by hand. Outside `local`, the `edge` plan fails when CloudFront is off.
- **Hops inside the VPC.** API Gateway reaches the internal API ALB, and the services reach the OpenObserve ALB, over plain HTTP in `dev`. In `staging` and `prod` both ALBs take a regional certificate that `platform` issues and validates by DNS, as it does for the real-time ALB, and the plan fails without it.
- **Real time behind CloudFront.** The API distribution routes `/v1/notifications/stream` and `/socket.io/*` to the real-time ALB, everything else to the HTTP API. The ALB admits only the CloudFront origin-facing managed prefix list and requires `X-Origin-Verify` in its listener rule. The origin read timeout is 60 s and the SSE heartbeat is 20 s. CloudFront standard access logs go to the environment log bucket. The services take the client IP from `CloudFront-Viewer-Address`, and `TRUST_PROXY_HOPS` is removed.
- **Who serves real time.** In deployed environments, the `realtime` component of `notifications` (`REALTIME_HOST=service`). The `realtime` entry of `notifications` is the alternative that runs it as its own process ([ADR 0051](0051-service-and-module-layout.md)).
- **Authentication.** Bearer token in both transports (`REALTIME_AUTH=bearer`): the front reads SSE with `package:http` and sends `Authorization`. The cookie authenticator is removed. The real-time process uses `HttpApplicationSetup`, so it has CORS and the security headers.
- **Web hosting.** S3 behind the web distribution. `index.html`, `flutter_bootstrap.js`, `main.dart.js` and the deferred `.part.js` files are `no-cache`; only paths that carry a version or a hash are `immutable`. Source maps are not published. Old files are not deleted on publish: `publish-web.sh` tags each object the new release no longer has `web-release=stale`, and a lifecycle rule removes it 30 days later. The API base URL is set per environment with `--dart-define=API_BASE_URL`, from the `api_base_url` of the main region in the environment's `common.tfvars`.
- **Mobile in F12** is build and sign only. Signing secrets live in a `mobile-release` GitHub environment limited to `main` and release tags; without them the workflow fails instead of signing with the debug key. Store publishing waits for the store accounts.

## Consequences

### Positive

- One WAF and one origin secret cover the API and real time, and the client IP comes from CloudFront.
- A browser always loads the current entry points and code; a file a running release still needs stays in the bucket for 30 days after a publish drops it.

### Costs

- Flutter names its deferred `.part.js` files without a hash, so they are `no-cache` under stable names: a browser still running the previous release that loads a deferred library after a publish gets the new part, which does not match the code it runs, until the page reloads. Serving each release under its own versioned path would remove this; it is in the F12 backlog.

- CloudFront caps origin reads, so real time depends on the heartbeat staying below the timeout.
- Two certificates per environment, one of them in `us-east-1`.
- The real-time listener rule needs the X-Origin-Verify value, so the `service` state of a service with real time holds it, as the `edge` state does ([ADR 0041](0041-secrets-and-database-credentials.md)). The rule accepts the current and the previous value, so a rotation does not cut real time off before `edge` sends the new one.

## Alternatives considered

- Keeping the public ALB with its own WAF: two edges to configure and the IP problem stays.
- Cookie authentication for SSE: needs a cookie issued for the API domain, and the front already sends the token.
