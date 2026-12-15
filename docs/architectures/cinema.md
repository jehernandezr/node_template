# Cinema chain

A chain runs cinemas in several cities. Each city has venues (multiplexes), each venue has auditoriums with a seat map, and each auditorium plays showtimes. Customers browse movies, pick a showtime and seats, add concessions to the cart, pay and receive tickets with a QR code they show at the door and at the concession stand.

Gap ids (G1 to G20) refer to [README.md](README.md).

## Domain

```mermaid
erDiagram
  CITY ||--o{ VENUE : has
  VENUE ||--o{ AUDITORIUM : has
  AUDITORIUM ||--|| SEAT_MAP : uses
  SEAT_MAP ||--o{ SEAT : places
  MOVIE ||--o{ SHOWTIME : plays
  AUDITORIUM ||--o{ SHOWTIME : hosts
  SHOWTIME ||--o{ SEAT_HOLD : "short-lived"
  SHOWTIME ||--o{ TICKET : sells
  ORDER ||--o{ TICKET : contains
  ORDER ||--o{ CONCESSION_LINE : contains
  VENUE ||--o{ CONCESSION_STOCK : keeps
  PRODUCT ||--o{ CONCESSION_STOCK : stocked
  ORDER ||--o| PAYMENT : "paid by"
```

| Concept        | Rules                                                                                                                                                          |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| City and venue | A venue has an address, coordinates and a time zone (G14). Opening hours and the box office belong to the venue                                                |
| Auditorium     | Format (2D, 3D, IMAX, 4DX, VIP), capacity and a versioned seat map. A showtime keeps the map version it was sold on                                            |
| Seat           | Row, number, kind (standard, preferential, wheelchair, companion, couple) and state per showtime: free, held, sold, blocked                                    |
| Movie          | Title, duration, age rating of the Colombian classification, languages, subtitles, genres, poster and trailer (G1)                                             |
| Showtime       | Movie, auditorium, start in UTC shown in the venue's zone, language and format, price list. No two showtimes overlap in one auditorium, cleaning time included |
| Order          | Tickets and concession lines, price breakdown, taxes, discounts and status (`Draft`, `PendingPayment`, `Paid`, `Fulfilled`, `Refunded`, `Expired`)             |
| Concessions    | Products and combos with stock per venue. A line is picked up at the stand by scanning the order's QR                                                          |

## Services

| Service         | Owns                                                                                                                      | Built from                                     |
| --------------- | ------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| `identity`      | Staff of the chain (box office, managers, backoffice) and customers as a separate audience (G13)                          | Template service                               |
| `catalog`       | Cities, venues, auditoriums, seat maps, movies, showtimes. Read heavy, cached in Valkey and searchable with hybrid search | `crud` archetype, `@platform/search`           |
| `booking`       | Seat holds, orders, tickets, check-in at the door                                                                         | New, on `@platform/holds` (G6)                 |
| `concessions`   | Products, combos, price lists, stock per venue, pickup                                                                    | New, on `@platform/holds` for stock            |
| `payments`      | Payment intents, gateway webhooks, refunds, reconciliation with the gateway's settlement file (G8)                        | New, on `PaymentGateway` (G2)                  |
| `pricing`       | Price lists per format, day and seat kind, promotions, coupons, memberships and taxes (G15)                               | New                                            |
| `notifications` | Tickets by email and push, reminders before the showtime                                                                  | Template service                               |
| `reports`       | Occupancy, sales per movie, venue and showtime, concession margins                                                        | Template service, plus G12 for seat-map events |
| `billing`       | The SaaS plan of the chain if the product is sold to several chains                                                       | Template service                               |

The tenant is the chain. A chain with hundreds of venues is a large tenant, so `booking` and `concessions` route by venue with `KeyedDatabaseSet` instead of by tenant: one venue's sales never cross shards, and a premiere at one venue does not load the others.

## Booking a seat

Seat contention is the hard part: thousands of people want the same rows at a premiere.

1. The seat map comes from `catalog` (cached) and the live state from `booking`. Changes reach open screens through SSE on the showtime's channel.
2. `POST /bookings/holds` with the showtime and the seats. `@platform/holds` writes one Valkey key per seat with `SET NX` and a TTL (eight minutes), all or none with a Lua script. A taken seat answers `BOOKING.SEAT.TAKEN` with the seats that are taken.
3. The hold creates the `Draft` order. Concessions reserve stock the same way.
4. Checkout is a saga in `booking`:

```mermaid
sequenceDiagram
  participant C as Customer
  participant B as booking
  participant P as pricing
  participant S as concessions
  participant Y as payments
  participant G as Gateway
  C->>B: POST /orders/{id}/checkout (Idempotency-Key, G3)
  B->>P: quote the order (prices, discounts, taxes)
  B->>S: confirm stock reservation
  B->>Y: create payment intent
  Y->>G: card, PSE, Nequi or Bre-B
  G-->>Y: webhook (signed)
  Y-->>B: PaymentsEvent.PaymentCaptured
  B->>B: seats from held to sold (INSERT under UNIQUE showtime, seat)
  B-->>C: tickets with QR, BookingEvent.OrderPaid
```

- The `UNIQUE (showtime_id, seat_id)` constraint in PostgreSQL is the truth; Valkey only keeps the hold fair and fast.
- A failed or expired payment compensates: release the seats, release the stock, void the intent.
- A payment captured after the hold expired and the seat was resold is refunded automatically and the customer is told.
- The QR carries a signed token (`Signer`) with the order and the ticket; the door scanner works offline with the public key and syncs check-ins later.

## Premieres

- A waiting room (G18) admits customers at the rate `booking` holds, and the rest wait with their position over SSE.
- Rate limits per customer and per IP, and a quota of seats per order.
- Holds expire by TTL in Valkey and an expiry job releases the order, so a crash never keeps seats blocked.
- Read traffic (posters, showtimes) is served by CloudFront from `catalog` with short cache times.

## Money and taxes

- Prices and taxes go through `Decimal` (G4) and are stored as integer minor units with currency.
- Tickets and food carry different tax treatment; `pricing` applies the rule per item category and the order keeps the breakdown.
- Every sale needs an electronic invoice or a POS electronic document before the DIAN (G16), issued after the payment is captured.
- `payments` reconciles the gateway's daily settlement file against captured payments and refunds (G8, G7).

## Front

- Web and mobile shells with microfrontends: `movies` (catalog and showtimes), `booking` (seat map and checkout), `concessions`, `account` (orders and tickets in the wallet), and `backoffice` for the chain.
- The seat map is a widget that draws the map version of the showtime and listens to the SSE channel.
- A box office and a door-scanner app for staff, both offline tolerant.

## What the template must add for this system

G1 files, G2 customer payments, G3 idempotency keys, G4 decimal, G6 holds, G8 reconciliation, G12 analytics for seat-map events, G13 customer identity, G14 places and time zones, G15 pricing and taxes, G16 electronic invoicing, G18 waiting room.
