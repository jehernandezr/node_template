# Video and audio streaming

A platform that serves on-demand video and audio (films, series, courses, podcasts, music) and live events, to subscribers and to buyers of single titles, on web, mobile and TV.

Gap ids (G1 to G20) refer to [README.md](README.md).

## What is different here

Almost nothing a viewer watches goes through the services. Bytes go from object storage through the CDN to the player; the services decide who may watch what, where and on how many screens, and record what happened. The architecture is a control plane (the template's services) and a media plane (new).

```mermaid
flowchart LR
  subgraph Control["Control plane (template services)"]
    ID["identity"]
    CAT["catalog"]
    ENT["entitlements"]
    PLAY["playback"]
    PAY["payments"]
    BL["billing"]
  end
  subgraph Media["Media plane (G19)"]
    ING["Ingest: upload, RTMP, SRT"]
    TR["Transcode and package: HLS, DASH, CMAF"]
    DRM["DRM key service"]
    S3[("Origin storage")]
    CDN["CDN with signed cookies"]
  end
  P["Player"] -- "play request" --> PLAY
  PLAY -- "may watch?" --> ENT
  PLAY -- "signed cookie, manifest URL, license URL" --> P
  P -- "segments" --> CDN --> S3
  P -- "license" --> DRM
  ING --> TR --> S3
  P -- "heartbeats" --> AN["Analytics stream (G12)"]
```

## Services

| Service               | Owns                                                                                                                   | Built on                            |
| --------------------- | ---------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| `identity`            | Subscribers and profiles (kids, adults), devices, staff of the studio                                                  | Template service, G13               |
| `catalog`             | Titles, seasons, episodes, tracks, artists, artwork, subtitles and audio languages, availability windows per country   | `@platform/search`, G1              |
| `media`               | Assets and renditions: upload, transcode jobs, packaging, thumbnails, captions; asset state from `Uploaded` to `Ready` | G1, G11, G19                        |
| `live`                | Live channels and events: ingest endpoints, schedule, DVR window, conversion to on-demand at the end                   | G19                                 |
| `entitlements`        | Who may watch what: plan, single purchase or rental, region, age rating, concurrent streams                            | Template `billing` and quotas, G2   |
| `playback`            | The play request: checks, the manifest URL, the CDN signed cookie, the DRM license token, the session for concurrency  | G19                                 |
| `progress`            | Where each profile stopped, watched lists, likes                                                                       | Valkey first, batched to PostgreSQL |
| `recommendations`     | Rows of the home screen, similar titles                                                                                | AI module, `pgvector`, G12          |
| `chat`                | Live chat and reactions on events                                                                                      | `@platform/realtime`                |
| `payments`, `billing` | Single purchases and rentals, subscription plans                                                                       | G2, template `billing`              |

## Getting a title ready

1. The studio uploads the master through `files` (G1) with a multipart presigned upload.
2. `MediaEvent.MasterUploaded` starts a transcode job (G11): MediaConvert, or FFmpeg on ECS with GPUs, produces the ladder of renditions (for example 240p to 2160p, audio in several bitrates), packages it as CMAF for HLS and DASH, and encrypts it with keys from the DRM service.
3. Captions, thumbnails and the trick-play sprites are produced in the same job.
4. The asset turns `Ready` and `catalog` publishes the title inside its availability window.

## Playing

- `POST /playback/sessions` with the title and the device. `playback` asks `entitlements`, checks the country of the request against the availability window, and counts the profile's open sessions against the plan's concurrent streams.
- The answer is the manifest URL, a CloudFront signed cookie scoped to that title's path and a short TTL, and a license token for Widevine, FairPlay or PlayReady.
- The player sends a heartbeat every few seconds. Heartbeats go to the analytics stream (G12), not to PostgreSQL; `progress` keeps the last position in Valkey and writes it in batches.
- A session without heartbeats expires and frees its slot.

## Live

- Ingest by RTMP or SRT into MediaLive (or an SRT gateway with FFmpeg), packaged as low-latency HLS and kept as a DVR window.
- A big event uses the waiting room (G18) for the purchase, not for playback; the CDN absorbs the viewers.
- Chat and reactions run on `@platform/realtime` with rate limits per user and moderation by the AI module.
- When the event ends, the recording becomes an on-demand asset through the same `media` pipeline.

## Audio

The same pipeline with an audio ladder (AAC or Opus at several bitrates), HLS for long episodes and progressive download for short tracks, and offline downloads protected by DRM. Royalty reports read play counts from the analytics store (G12, G20 for the collecting societies' formats).

## Money

- Subscriptions are the template's `billing`, charged through the customer payment gateway (G2).
- Single purchases and rentals are payment intents with an entitlement that lasts the rental window.
- Digital services sold in Colombia carry VAT, and foreign providers have their own rules (G15); invoices go through the DIAN provider (G16).

## What the template must add for this system

G1 files with multipart upload, G2 customer payments, G3 idempotency keys, G10 retention for masters, G11 long and GPU jobs, G12 analytics stream and store, G13 customer identity and profiles, G15 tax rules, G16 electronic invoicing, G18 waiting room, G19 media pipeline.
