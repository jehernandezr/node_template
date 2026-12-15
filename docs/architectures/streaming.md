# Video and audio streaming

A platform that serves on-demand video and audio (films, series, courses, podcasts, music) and live events to subscribers and to buyers of single titles, on web, mobile and TV.

Gap ids (G1 to G25) refer to [README.md](README.md).

## What is different here

Almost nothing a viewer watches goes through the services. Media bytes go from object storage through the CDN to the player; the services decide who may watch what, where and on how many screens, and record what happened. The architecture splits into a control plane, built from the template, and a media plane, which is new.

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
    TR["Transcode and package: CMAF for HLS and DASH"]
    DRM["DRM license service"]
    S3[("Origin storage")]
    CDN["CDN with signed cookies"]
  end
  P["Player"] -- "play request" --> PLAY
  PLAY -- "may watch?" --> ENT
  PLAY -- "manifest URL, signed cookie, license token" --> P
  P -- "segments" --> CDN --> S3
  P -- "license request" --> DRM
  ING --> TR --> S3
  P -- "heartbeats" --> AN["Analytics stream (G12)"]
```

## Services

| Service               | Owns                                                                                                                     | Built on                                          |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------- |
| `identity`            | Subscribers and their profiles (adults, kids), devices; the studio's staff                                               | Template service, G13                             |
| `catalog`             | Titles, seasons, episodes, tracks, artists, artwork, subtitles and audio languages, availability windows per country     | `@platform/search`, G1                            |
| `media`               | Assets and renditions: upload, transcode jobs, packaging, thumbnails, captions; an asset goes from `Uploaded` to `Ready` | G1, G11, G19                                      |
| `live`                | Live channels and events: ingest endpoints, schedule, DVR window, the recording turned into an on-demand asset           | G19                                               |
| `entitlements`        | Who may watch what: plan, purchase or rental, country, age rating, concurrent streams                                    | Template `billing` features and quotas, G2        |
| `playback`            | The play request: checks, manifest URL, CDN signed cookie, DRM license token, sessions for the concurrency limit         | G19, G25                                          |
| `progress`            | Where each profile stopped, watch history, likes                                                                         | Valkey, written to PostgreSQL in batches          |
| `recommendations`     | Home rows and similar titles                                                                                             | `pgvector` search with real embeddings (G24), G12 |
| `chat`                | Live chat and reactions during events                                                                                    | G22, `@platform/rate-limit`                       |
| `payments`, `billing` | Purchases and rentals; subscription plans                                                                                | G2, template `billing`                            |

## Getting a title ready

1. The studio uploads the master through `files` (G1) with a multipart presigned upload; masters are kept under a retention policy (G10) so the title can be transcoded again.
2. `MediaEvent.MasterUploaded` starts a transcode job (G11): AWS Elemental MediaConvert, or FFmpeg on ECS with GPUs, produces the bitrate ladder (for example 360p to 2160p video and several audio bitrates), packages one set of CMAF segments that both the HLS and the DASH manifests reference, and encrypts it with CBCS keys obtained from the DRM provider over SPEKE v2, so the same segments play with FairPlay, Widevine and PlayReady.
3. Captions, thumbnails and the trick-play images come out of the same job.
4. The asset becomes `Ready` and `catalog` publishes the title when its availability window opens.

## Playing

- `POST /v1/playback/sessions` with the title and the device. `playback` asks `entitlements`, checks the country of the request against the availability window, and counts the profile's open sessions against the plan's concurrent streams.
- The answer holds the manifest URL, a CloudFront signed cookie scoped to the title's path with a short life, and a license token for Widevine, FairPlay or PlayReady (G25).
- The player sends a heartbeat every few seconds. Heartbeats go to the analytics stream (G12), not to PostgreSQL; `progress` keeps the last position in Valkey and writes it in batches.
- A session without heartbeats expires and frees its slot.

## Live

- Ingest into AWS Elemental MediaLive over RTMP push or SRT (MediaLive is the SRT caller, so the venue's encoder listens), or FFmpeg on ECS. MediaPackage v2 packages low-latency HLS, about 5 to 10 seconds behind live against 12 to 30 for regular HLS, with a DVR window.
- A large event puts the purchase behind the waiting room (G18); the CDN absorbs the viewers.
- Chat and reactions use broadcast channels (G22) with rate limits per user and moderation by the AI module (G24).
- When the event ends, the recording becomes an on-demand asset through the same `media` pipeline.

## Audio

The same pipeline with an audio ladder (AAC at several bitrates), HLS for long episodes and progressive download for short clips, and offline downloads protected by DRM. Royalty reports to the collecting societies read play counts from the analytics store (G12).

## Money

- Subscriptions are the template's `billing`, charged through the customer payment gateway (G2).
- Purchases and rentals are payment intents created with an `Idempotency-Key` (G3), confirmed by the gateway's signed notification (G21), with an entitlement that lasts the rental window.
- New episodes and the start of a live event are announced by push (G23) to the profiles that follow the title.
- Digital services used in Colombia carry VAT. A Colombian provider invoices through the DIAN provider (G16); a foreign provider registers in the RUT and files the VAT itself, or opts into the withholding that card issuers and payment methods apply (G15).

## What the template must add for this system

G1, G2, G3, G10 (masters), G11, G12, G13, G15, G16, G18, G19, G21, G22, G23, G24, G25.
