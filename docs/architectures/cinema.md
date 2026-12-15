# Cinema chain

A chain runs cinemas in several cities. Each city has venues (multiplexes), each venue has auditoriums with a seat map, and each auditorium plays showtimes. Customers browse movies, pick a showtime and seats, add concessions to the cart, pay, and receive tickets with a QR code that they show at the door and at the concession stand.

Gap ids (G1 to G25) refer to [README.md](README.md).

## Domain

```mermaid
erDiagram
  CITY ||--o{ VENUE : has
  VENUE ||--o{ AUDITORIUM : has
  AUDITORIUM ||--o{ SEAT_MAP_VERSION : uses
  SEAT_MAP_VERSION ||--o{ SEAT : places
  MOVIE ||--o{ SHOWTIME : plays
  AUDITORIUM ||--o{ SHOWTIME : hosts
  SHOWTIME ||--o{ TICKET : sells
  ORDER ||--o{ TICKET : contains
  ORDER ||--o{ CONCESSION_LINE : contains
  VENUE ||--o{ STOCK : keeps
  PRODUCT ||--o{ STOCK : "stocked as"
  ORDER ||--o{ PAYMENT : "paid by"
```

| Concept     | Rules                                                                                                                                                                                                   |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| City, venue | A venue has an address, coordinates and a time zone (G14), opening hours and its box office                                                                                                             |
| Auditorium  | Format (2D, 3D, IMAX, VIP), capacity and a seat map with versions. A showtime keeps the version it was sold on, so a later layout change never moves a sold seat                                        |
| Seat        | Row, number and kind (standard, preferential, wheelchair space, companion, couple). Per showtime it is free, held, sold or blocked by the venue                                                         |
| Movie       | Title, duration, age rating from the Ministry of Culture's film classification committee (all audiences, 7, 12, 15, 18; 15 and 18 restrict entry), language, subtitles, genres, poster and trailer (G1) |
| Showtime    | Movie, auditorium, start stored in UTC and shown in the venue's zone, language and format. Two showtimes in one auditorium never overlap, cleaning time included                                        |
| Order       | Tickets and concession lines with the price, discount and tax breakdown, and its status: `Draft`, `PendingPayment`, `Paid`, `Fulfilled`, `Expired`, `Refunded`                                          |
| Concessions | Products and combos with stock per venue. A line is picked up at the stand by scanning the order's QR                                                                                                   |

## Services

| Service         | Owns                                                                                                                         | Built from                                                  |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| `identity`      | The chain's staff (box office, managers, backoffice) and the customers as a separate audience (G13)                          | Template service                                            |
| `catalog`       | Cities, venues, auditoriums, seat maps, movies and showtimes. Read heavy: cached in Valkey, searched with `@platform/search` | New service                                                 |
| `booking`       | Seat holds, orders, tickets and check-in at the door                                                                         | New, on `@platform/holds` (G6)                              |
| `concessions`   | Products, combos, stock per venue and pickup                                                                                 | New, on `@platform/holds` for stock                         |
| `pricing`       | Price lists by format, day and seat kind, promotions, coupons, memberships and taxes (G15)                                   | New                                                         |
| `payments`      | Payment intents, the gateway's notifications, refunds, and reconciliation with the gateway's settlement report (G8)          | New, on `PaymentGateway` (G2) and incoming webhooks (G21)   |
| `notifications` | Tickets by email, reminders before the showtime by email and push (G23)                                                      | Template service                                            |
| `reports`       | Occupancy and sales per movie, venue and showtime, concession margins                                                        | Template service, fed by `booking` and `concessions` events |
| `billing`       | The chain's SaaS subscription, if the product is sold to several chains                                                      | Template service                                            |

The tenant is the chain. A chain with many venues is a large tenant, so `booking` and `concessions` route their rows by venue with `KeyedDatabaseSet` instead of by tenant: the hash ring places each venue on a shard, one venue's orders never cross shards, and a premiere at one venue does not load the others.

## Booking a seat

Seat contention is the hard part: at a premiere thousands of customers want the same rows at the same minute.

1. The seat map comes from `catalog` (cached) and the state of each seat from `booking`. Changes reach every open seat map through a broadcast channel per showtime (G22).
2. `POST /v1/bookings/holds` with the showtime and the seats. `@platform/holds` writes one Valkey key per seat with `SET NX` and a TTL (for example eight minutes), all or none in one script. A seat that is taken answers `BOOKING.SEAT.TAKEN` with the seats that are no longer free.
3. The hold creates the `Draft` order; adding concessions reserves their stock the same way.
4. Checkout is a saga owned by `booking`:

```mermaid
sequenceDiagram
  participant C as Customer
  participant B as booking
  participant P as pricing
  participant S as concessions
  participant Y as payments
  participant G as Gateway
  C->>B: POST /v1/orders/{id}/checkout with Idempotency-Key (G3)
  B->>P: quote the order (prices, discounts, taxes)
  B->>S: confirm the stock reservation
  B->>Y: create a payment intent
  Y->>G: card, PSE, wallet or Bre-B
  G-->>Y: signed notification (G21)
  Y-->>B: PaymentsEvent.PaymentCaptured
  B->>B: insert the tickets under UNIQUE (showtime_id, seat_id)
  B-->>C: tickets with QR codes, BookingEvent.OrderPaid
```

- The `UNIQUE (showtime_id, seat_id)` constraint in PostgreSQL is the truth; Valkey only keeps the hold fair and fast. Losing Valkey loses holds, never sales.
- A failed or expired payment compensates: release the seats and the stock, cancel the intent.
- PSE and Bre-B confirm asynchronously, so a payment can arrive after the hold expired. If the seat was sold again meanwhile, `payments` refunds the payment and the customer is told; otherwise the seat is sold.
- The QR holds a signed token with the order and the ticket (G25). The door scanner checks the signature offline with the public key and syncs check-ins when it is back online.
- A showtime rated 15 or 18 restricts entry by age: the order warns at checkout and the door staff check the customer's document.

## Premieres

- A waiting room (G18) admits customers to the seat map at the rate `booking` can take; the rest see their position.
- `@platform/http` already rate-limits by IP before sign-in and by user after it; `booking` adds a maximum of seats per order and per customer for the showtime.
- A hold expires by its TTL; a job releases expired `Draft` orders, so a crash never keeps seats blocked.
- Posters and showtimes are read through CloudFront with short cache times.
- The funnel (seat map opened, seats held, checkout started, paid) goes to the analytics stream (G12) to size premieres and tune hold times.

## Money, taxes and documents

- Prices are integer minor units with currency (`Money`); percentages and tax bases need `Decimal` (G4).
- Tickets and food do not carry the same taxes. Cinema tickets are excluded from VAT today, and a bill in Congress would tax tickets above four UVT; food and drinks from the concession stand carry the national consumption tax (INC) instead of VAT (DIAN Concept 10492 of 2026). The rules change by date, so `pricing` versions them per item category (G15) and the order keeps the breakdown.
- Each sale needs its electronic document before the DIAN: the electronic equivalent document for cinema tickets (Resolution 165 of 2023; it shows the auditorium, the seats, the venue's address and the showtime) and the POS equivalent document or electronic invoice for concessions, issued after the payment is captured (G16).
- The exhibitor pays the film development contribution of Law 814 of 2003, 8.5% of net box office revenue, reduced when it screens qualifying Colombian short films; `reports` produces the base per period and the short films shown.
- `payments` reconciles the gateway's settlement report against captured payments and refunds (G7, G8).
- Customer data follows Law 1581 of 2012 (habeas data): consent at sign-up and erasure through `UserErasureCycle`.

## Front

- Web and mobile shells with microfrontends: `movies` (catalog and showtimes), `booking` (seat map and checkout), `concessions`, `account` (orders and tickets) and `backoffice` for the chain.
- The seat map is a widget that draws the showtime's map version and follows its broadcast channel.
- Staff apps for the box office and the door scanner, both working offline for short outages.

## What the template must add for this system

G1, G2, G3, G4, G6, G7, G8, G12 (seat-map and funnel events), G13, G14, G15, G16, G18, G21, G22, G23, G25.
