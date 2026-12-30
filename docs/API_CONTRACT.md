# Yatra Expertz Mobile — Backend API Summary

The mobile app shares the existing Next.js backend (`Yatraexpertz` repo).
Authoritative contract: `../Yatraexpertz/MOBILE_API_CONTRACT.md` (Phase 2C).
Live API calls are intentionally not wired yet (Phase 3+).

## Modules (all verified in Phase 2C)

| Module | Base path | Auth |
|---|---|---|
| Auth & sessions | `/api/user/login`, `/api/auth/*`, `/api/user/refresh`, `/api/user/logout`, `/api/user/sessions` | Bearer access token + rotating refresh token |
| Booking review | `/api/booking-review` (POST/GET/PATCH) | Bearer + `X-Booking-Review-Token` header (native) |
| Accommodation bookings | `/api/bookings`, `/api/bookings?id=` | Bearer / review token |
| Accommodation payment | `/api/payments/cashfree`, `/api/payments/cashfree/verify` | Bearer + review token |
| Cab bookings | `/api/cab-route`, `/api/cab-bookings`, `/api/user/cab-bookings` | Bearer or `X-Cab-Booking-Token` guest token |
| Cab payment | `/api/payments/cashfree/cab`, `/api/payments/cashfree/cab/verify` | Bearer / guest token |
| My Trips | `/api/user/bookings?status=`, `/api/traveller/payments` | Bearer |
| Enquiries | `/api/traveller/enquiries`, `/api/inquiries`, `/api/package-inquiries`, `/api/service-bookings` | Bearer for history; public submit |
| Documents | `/api/bookings/<id>/documents/<docId>`, `/api/user/cab-bookings/<id>/voucher|invoice` | Bearer / signed guest token |
| Content | `/api/hotels`, `/api/homestays`, `/api/cabs`, `/api/packages`, `/api/deals`, `/api/destinations` | public |
| Explore catalog | `/api/hotel-destinations` (+`/states`, `/states/all`), `/api/locations?search=`, `/api/hero-banners`, `/api/destination-experiences`, `/api/hotels/cities-states` | public |

## Conventions

- `Authorization: Bearer <accessToken>` (15 min TTL); refresh via
  `POST /api/user/refresh` `{ refreshToken }` → new pair (rotation + replay
  detection; `409 REFRESH_IN_PROGRESS` means retry).
- `X-Client-Platform: ANDROID|IOS` on booking/payment calls (analytics only).
- Accommodation order IDs: `YE_<bookingId>[_A<n>]`; cab: `CAB_<bookingId>[_A<n>]`.
- Payment responses return `{ orderId, paymentSessionId, amount, currency }`;
  amount is always server-calculated.
- Booking confirmation is server-side via Cashfree webhook
  (`/api/webhooks/cashfree`, `/api/webhooks/cashfree/cab`) — the app must
  poll verify/booking-status endpoints; never trust client callbacks.
- Deep-link scheme reserved: `yatraexpertz://` (navigation hints only —
  no secrets or trust assertions in links).

## Explicitly NOT allowed

- No direct MongoDB connection from React Native.
- No secrets in `EXPO_PUBLIC_*` variables.
- Flights/buses remain enquiry-based (no instant ticketing UI).

## Phase 7B.7 — Real authentication (implemented, isolated test backend)

Live auth is wired through `src/services/authApi.ts` + `AuthContext` against
the hardened isolated backend, reached via the restricted HTTPS gateway
(`https://192.168.29.75:3443`, dev MacBook LAN). Verified end-to-end by
`scripts/test-mobile-contract.mjs` in the backend-test workspace (19/19).

| Endpoint | Method | Payload | Notes |
|---|---|---|---|
| `/api/user/login` | POST | `{ email, password, role:'user', devicePlatform, deviceName }` | Returns `{ user, accessToken, refreshToken, expiresIn }`. 15 req/15 min rate limit. |
| `/api/auth/send-otp` | POST | `{ email, purpose: 'signup'\|'login'\|'reset_password' }` | Unknown emails on login/reset return neutral `200`. 60 s resend cooldown. |
| `/api/auth/verify-otp` | POST | `{ email, otp, purpose }` | Returns `{ verificationGrant, grantExpiresIn:600 }` — possession credential, memory-only on device. |
| `/api/auth/signup` | POST | `{ email, password, name?, role:'user', devicePlatform, deviceName, verificationGrant }` | Grant is REQUIRED — a verified flag alone is rejected. Single-use, 10 min TTL. |
| `/api/auth/reset-password` | POST | `{ email, password, accountType:'user', verificationGrant }` | Grant required; revokes all traveller sessions server-side. |
| `/api/user/refresh` | POST | `{ refreshToken, devicePlatform, deviceName }` | Atomic rotation; `409 REFRESH_IN_PROGRESS` = bounded retry; replay → `TOKEN_REPLAY_DETECTED` → session dead. |
| `/api/user/logout` | POST | Bearer + `{ refreshToken }` | Current-session revocation; access token dies immediately (sid-bound). |
| `/api/user/profile` | GET | Bearer | `{ user, profile }` — the ONLY trusted identity source on session restore. |
| `/api/user/sessions` | GET | Bearer | Session list. |

Client mapping (`src/services/authApi.ts`): HTTP → `AuthError` codes
(`invalid_credentials`, `rate_limited`, `session_expired`,
`account_disabled`, `invalid_input`, `network_error`, `server_error`).

Environment gate (`src/config/environment.ts`): catalog and auth are
independent sources — `EXPO_PUBLIC_DATA_SOURCE` (fixtures|api) and
`EXPO_PUBLIC_AUTH_DATA_SOURCE` (mock|api). Auth api requires
`EXPO_PUBLIC_APP_ENV` non-production + allowlisted/localhost HTTPS origin.
Approved remote origin: `https://192.168.29.75:3443` (isolated test gateway).
Production origins rejected. Mock auth (`EXPO_PUBLIC_AUTH_MOCK=1` or
`AUTH_DATA_SOURCE=mock`) works only in `__DEV__` builds and can never
activate while api auth is selected (fail closed).

Verification grants live only in `src/services/authDraft.ts` (in-memory):
never persisted, never in URLs/logs, cleared on use/cancel/resend/expiry.

## Phase 8 — Accommodation catalog + booking review (implemented, isolated test backend)

Live accommodation is wired through `src/services/accommodationApi.ts` +
`src/services/bookingApi.ts` against the same restricted HTTPS gateway.
Independent gate: `EXPO_PUBLIC_ACCOMMODATION_DATA_SOURCE=api` (Home/Explore
catalog remains on `EXPO_PUBLIC_DATA_SOURCE`). When unset/fixtures, the app
uses clearly-bannered development fixtures (`isFixture: true`) — never
presented as live inventory. Verified by
`yatra-expertz-backend-test/scripts/test-phase8-accommodation.mjs` (30/30).

| Endpoint | Method | Query / Payload | Notes |
|---|---|---|---|
| `/api/hotels` | GET | `?id=`, `?city=`, `?state=`, `?limit=` (≤200), `?handpicked=true` | Merges built-in `hotels` + approved owner `ownerproperties` (hotel types). `admin` param NOT exposed. |
| `/api/hotels/cities-states` | GET | `?state=` | Unique city/state catalog. |
| `/api/hotels/:id/availability` | GET | `:id` = 24-hex ObjectId; `?roomId=` | `{ success, nightlyPrice, totalInventory, bookedDates[], occupancyByDate, rooms[] }`. Check-in inclusive / check-out exclusive. |
| `/api/homestays` | GET | `?id=`, `?limit=`, `?handpicked=true` | Built-in + approved owner homestays. |
| `/api/homestays/:id/availability` | GET | same as hotels | Same contract. |
| `/api/locations` | GET | `?search=` (≤100 chars), `?id=` | Unified location suggestions for the search field. `source=photon` NOT exposed. |
| `/api/hotel-destinations` | GET | `?id=|slug=|state=|city=|country=` | Read-only destination catalog (Explore parity). |
| `/api/hotel-destinations/states`, `/states/all` | GET | — | State name lists. |
| `/api/booking-review` | POST | `{ propertyType:'hotel'\|'homestay', propertyId, roomId, checkIn, checkOut, rooms, guests, roomItems?[{roomId,roomCount}], guestDetails?, paymentOption? }` | NON-MUTATING quote (30-min TTL). Native clients get `reviewToken` in body via `X-Client-Platform`. Whole-property stays use `roomId:"__property__"`. |
| `/api/booking-review` | GET | `X-Booking-Review-Token` header | Revalidates quote; guestDetails redacted without traveller session. |
| `/api/booking-review` | PATCH | token + `{ guestDetails?, paymentOption?, acceptUpdatedPrice? }` | Requires Bearer traveller session (401 otherwise). |

Client mapping (`src/services/accommodationApi.ts`, `bookingApi.ts`):
normalization of both built-in and owner-property document shapes;
`luxury` kind = `isLuxury` filter merged across both catalogs (no separate
luxury endpoint exists); `BookingDraftContext` holds the in-memory draft
(never persisted, quote invalidated on any selection change, private fields
cleared on account change/logout). Payment execution, `POST /api/bookings`
and Cashfree routes are deliberately NOT called in Phase 8 — the review
screen shows a server quote with an explicitly disabled payment CTA.

## Phase 9 — Transportation (implemented, isolated test backend)

Live transportation is wired through `src/services/transportApi.ts`
against the same restricted HTTPS gateway. Independent gate:
`EXPO_PUBLIC_TRANSPORT_DATA_SOURCE=api`. Capability boundaries are
registry-driven (`src/constants/transportCapabilities.ts`):

- **flights / buses** → enquiry only (`POST /api/service-bookings`,
  `serviceType: 'flight'|'bus'`). Pending record, no inventory/fare/ticket.
  `clientRequestId` idempotency; `consent:true` required; Bearer token
  links the enquiry to the traveller account when signed in.
- **cabs** → booking *request* (`GET /api/cabs`, `POST /api/cab-route`,
  `POST /api/cab-bookings`, `GET /api/cab-bookings?id=` +
  `X-Cab-Booking-Token`). Creates a pending, unpaid request — never a
  confirmed booking; `cabAccessToken` is memory-only
  (`TransportDraftContext`). No payment routes are called.
- **trains** → information only (`GET /api/railways/capabilities`,
  `/stations`, `/search`, `/trains/:num/schedule`, `/trains/search`).
  Live status honestly returns 503 `RAILWAY_API_NOT_CONFIGURED`.
  `serviceType:'train'` is rejected by `/api/service-bookings` — train
  enquiries are NOT submittable; the module shows timetable info plus a
  travel-desk CTA instead.

Traveller enquiry history: `GET /api/traveller/enquiries?category=service`
(Bearer required) feeds the Trips tab list. Verified by
`yatra-expertz-backend-test/scripts/test-phase9-transport.mjs` (43/43).

## Phase 10 — Holiday packages, events & offers (implemented, isolated test backend)

Three independent catalog modules wired through `src/services/travelHttp.ts`
+ `packagesApi.ts` / `eventsApi.ts` / `offersApi.ts` against the same
restricted HTTPS gateway. Per-module gates:
`EXPO_PUBLIC_PACKAGES_DATA_SOURCE`, `EXPO_PUBLIC_EVENTS_DATA_SOURCE`,
`EXPO_PUBLIC_OFFERS_DATA_SOURCE` (each `api` requires the approved origin;
otherwise the module shows an explicit unavailable state — never fake
content). Verified by
`yatra-expertz-backend-test/scripts/test-phase10-packages-events-offers.mjs` (59/59).

| Endpoint | Method | Query / Payload | Notes |
|---|---|---|---|
| `/api/packages` | GET | — | Full active package catalog (array). `price:null` = price-on-request. |
| `/api/packages/:id` | GET | 24-hex ObjectId | Single package detail (itinerary, inclusions, refund tiers, customFields). |
| `/api/events` | GET | `?id=`, `?limit=` (≤50) | Active events only; lifecycle derived client-side from dates. |
| `/api/destination-experiences` | GET | `?location=` or `?stateId=&cityId=`, `?category=` | Published state/city experiences; unresolvable locations return empty `resolved`. |
| `/api/locations` | GET | `?search=` | Location autocomplete for the experiences picker. |
| `/api/deals` | GET | `?category=hotel\|homestay`, `?location=`, `?propertyId=` | Active approved property deals; server computes pricing. Property-scoped only — no package/event deals. |
| `/api/package-inquiries` | POST | `{ packageId, packageTitle, fullName, phone, email, startDate, adults, children, accommodationType, budget, modeOfTravel, carType, additionalDetails, clientRequestId, consent:true }` | PENDING enquiry record — NOT a booking. `clientRequestId` idempotency (safe retries); Bearer links `userId` when signed in. |

Deliberately NOT called: `POST /api/package-bookings` (creates a real
booking), all `package-inquiries` read routes (unauthenticated PII,
not gateway-exposed), admin/owner deal routes, payment routes, and any
coupon-validation endpoint (none exists upstream). Events/experiences are
information-only — no registration or ticketing UI. Offers route to the
verified property detail (`/hotels/:id`, `/homestays/:id`); there is no
coupon flow. `PackageDraftContext` holds the selected package + partial
enquiry draft in memory only (cleared on account change/logout).

## Phase 11 — My Trips (implemented, isolated test backend)

Read-only authenticated traveller history inside the existing Trips tab —
no new tab, no payments/cancellations/refunds initiated. Wired through
`src/services/tripsApi.ts`, `transactionsApi.ts`, `tripDocumentsApi.ts`
against the same restricted HTTPS gateway. Gate:
`EXPO_PUBLIC_TRIPS_DATA_SOURCE=api` (requires the approved origin +
authenticated traveller session; otherwise the tab shows an explicit
unavailable state). Verified by
`yatra-expertz-backend-test/scripts/test-phase11-trips.mjs` (78/78).

| Endpoint | Method | Query / Notes |
|---|---|---|
| `/api/user/bookings` | GET | `?status=upcoming\|completed\|cancelled&page=&pageSize=` (≤100) — accommodation + package bookings, owner-scoped, image-enriched, `{bookings,total,pagination}`. |
| `/api/bookings` | GET | `?id=<ObjectId>` — booking detail (owner or booking-review session); `?status=` list filter. |
| `/api/user/cab-bookings` | GET | `?page=&pageSize=` (≤100) — `{bookings,pagination}`; AUTHENTICATED ownership only (`userId` set at booking time). Guest bookings without `userId` are never listed — a matching contact email/phone is not ownership. PATCH cancel deliberately NOT called. |
| `/api/user/cab-bookings/:id` | GET | Cab booking detail — `userId` ownership only (same rule as list). |
| `/api/user/cab-bookings/:id/voucher` | GET | Voucher PDF (owned bookings). |
| `/api/user/cab-bookings/:id/invoice` | GET | Invoice PDF — upstream 409 unless `paymentStatus==='paid'`. |
| `/api/traveller/enquiries` | GET | `?category=all\|property\|package\|service&page=&pageSize=` — unified enquiry list. |
| `/api/traveller/enquiries/:category/:id` | GET | NEW — authenticated, ownership-verified enquiry detail; server-side field allowlist (no internal keys). |
| `/api/traveller/payments` | GET | `?status=&search=&page=&limit=` — normalized payment history (bookings + cashfree_payments). |
| `/api/user/transactions` | GET | Raw transactions ledger rows for the traveller. |
| `/api/bookings/:id/documents` | GET | NEW — booking document metadata list (no GridFS handles/checksums). |
| `/api/bookings/:id/documents/:documentId` | GET | Secure PDF stream; Bearer auth only (guest `?token=` rejected at gateway). |

Mobile model: `src/types/trips.ts` unified `TripRecord` (`source:sourceId`
composite keys — booking/cabBooking/enquiry never collide; raw backend
statuses preserved; unrecognized statuses display as "Status unavailable",
never as confirmed). Normalization in `src/utils/tripNormalization.ts`,
status mapping in `src/utils/tripStatus.ts`, key codec in
`src/utils/tripKey.ts`. Detail route: `/trip/[key]`.

Deliberately NOT called: `PATCH /api/user/cab-bookings` (cancellation),
`POST /api/package-bookings`, all payment/refund/coupon routes,
`GET /api/package-inquiries/[id]` + `/user/[email]` (unauthenticated PII —
stay blocked), `GET /api/service-bookings` (admin-only), admin/owner
routes. PDFs download via authenticated `fetch` (content-type + size +
%PDF magic validated) into the private cache dir under PII-free
`tripdoc-*` filenames, are deleted after sharing, and orphan-swept on
Trips mount and logout. Guest cab bookings created without a session
remain reachable only through the guest-scoped `X-Cab-Booking-Token`
path on `/api/cab-bookings` — they are intentionally absent from My Trips.
