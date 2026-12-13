# EventSphere Backend API Contract (`EventSphere Backend API v1.0`)

**Homepage archive extension, 13 December 2026.** `GET /api/expos/public/past?page=1` returns six cards per page, newest end date first, for published or completed Expos with an end date at or before the server time. Only a positive integer page query is accepted. The response has `data.expos` (id, title, theme, city, country, startDate, endDate, timezone, bannerImage and timing set to ended) and standard Expo pagination. Archive cards may display their Expo banner. Only managed banner filenames are returned, with null for missing or invalid paths. Draft and cancelled banners remain private. The regular public list, detail and registration access rules remain unchanged.

**Owner-requested combined booth selection, 13 December 2026.** [Combined exhibitor applications](API_DOCUMENTATION.md#combined-exhibitor-application-and-booth-selection) extend the existing submission and review endpoints with an optional booth selection and one organizer decision. Application-only and legacy reservation workflows remain supported.

**Owner-authorized admin management extension, 13 December 2026.** Three protected writes under `/api/users/admins` support admin creation, profile editing and status changes. Existing public registration and participant status rules still apply. See [admin management](API_DOCUMENTATION.md#admin-management). Earlier endpoint counts are historical.

**Owner-authorized extension after local acceptance, 13 December 2026.** The original v1.0 evidence remains historical. New Expo bookings now require the visit form. The owner admin can check in an attendee during the Expo. This supersedes the empty Expo request and earlier endpoint counts. Session registration is unchanged. See [registration fields and check-in](API_DOCUMENTATION.md#expo-entry-passes).

**Final verification reference (12 December 2026).** See [backend verification](FINAL_BACKEND_VERIFICATION.md) for the observed REST, upload mounts, Socket.IO events, model and index inventories, and [final acceptance](FINAL_PROJECT_ACCEPTANCE_REPORT.md) for joined browser and API evidence. This checkpoint records the existing implementation under v1.0.


**Contract version:** `EventSphere Backend API v1.0`  
**Contract status:** `APPROVED AND FROZEN`  
**Approval date:** 7 December 2026  
**Owner-approved authentication wording corrections:** 11 December 2026; the nine clarifications in the authentication register correct documentation to existing behavior only. Backend implementation and unrelated endpoint/ownership contracts remain frozen.  
**Source of truth:** Mounted Express routers in [server/src/app.js](../server/src/app.js), Socket.IO handlers in [server/src/sockets/](../server/src/sockets/index.js), and [API documentation](API_DOCUMENTATION.md).

> [!IMPORTANT]
> **EventSphere Backend API v1.0** is **approved and frozen** as the backend interface baseline for local frontend development. No breaking endpoint, HTTP method, status code, response structure, validation rule, or Socket.IO event change may be introduced without explicit project owner approval and coordinated documentation/client updates.

---

## 1. Base URL and Routing Conventions

- **Local backend base URL (default):** `http://localhost:5000` (configured via `PORT` in `server/.env`).
- **REST API prefix:** `/api` (all **199** mounted endpoint method/path pairs live under `/api/*`, including `GET /api/health`).
- **Public image static prefix:** `/uploads/*` (6 mounted image subdirectories; private exhibitor business documents are never exposed under `/uploads`).
- **Socket.IO server:** Attached to the same HTTP server origin as the Express app (`ws://localhost:5000` / `wss://<host>` in production).
- **Primary specification reference:** For detailed sample JSON payloads and query schemas, pair this contract with [API documentation](API_DOCUMENTATION.md) and [Socket.IO documentation](SOCKET_IO_DOCUMENTATION.md).

---

## 2. Authentication, Session, and Security Rules

### 2.1 Authentication Mechanisms

- **Cookie-only authentication:** `HttpOnly` JWT cookie named `COOKIE_NAME` (default `eventsphere_token`), configured in [server/src/config/auth.js](../server/src/config/auth.js) and [server/src/utils/generateToken.js](../server/src/utils/generateToken.js):
  - `httpOnly: true`
  - `sameSite: "lax"`
  - `secure: true` when `NODE_ENV === "production"` (otherwise `false` for local HTTP development)
  - JWT expiry and cookie `maxAge` both follow `JWT_EXPIRES_IN`. Optional `COOKIE_EXPIRES_IN_DAYS` must match that lifetime or startup fails.
- **No Bearer fallback:** authentication middleware reads only the configured cookie; `Authorization: Bearer <jwt>` is not an alternative authentication mechanism.
- **Session revocation and invalidation:**
  - `tokenVersion` is embedded in the JWT and verified against the `User` record on protected REST requests and Socket.IO connections.
  - `tokenVersion` increments on `PATCH /api/auth/change-password`, `POST /api/auth/reset-password`, and user deactivation (`isActive: false`).
  - `POST /api/auth/logout` clears the `eventsphere_token` cookie (`Set-Cookie`) and disconnects matching live sockets for that user; a previously copied cookie token may remain usable when sent as a cookie until natural expiry or a `tokenVersion` rotation. Logout alone is not global token revocation.

### 2.2 Origin Validation and CORS

- `CORS` uses the origin configured in `CLIENT_URL` (`http://localhost:5173` by default for Vite) with `credentials: true`.
- Writes guarded by `requireClientOrigin`, including every authentication write, require an `Origin` exactly matching `CLIENT_URL`. Missing or mismatched Origin headers are rejected with `403 Forbidden`; the browser supplies Origin.
- Socket.IO handshakes validate the `Origin` header against `CLIENT_URL`.

### 2.3 Roles and Registration Rules

Supported application roles ([docs/ROLE_PERMISSIONS.md](ROLE_PERMISSIONS.md)):

| Role | Self-registration allowed? | Notes |
| --- | --- | --- |
| `admin` | No | Provisioned manually with `npm run seed:admin` ([seedAdmin.js](../server/scripts/seedAdmin.js)). |
| `exhibitor` | Yes | Manages exhibitor profile/documents/products/staff, applies to expos, reserves booths, views own booth traffic/analytics. |
| `attendee` | Yes | Browses public expos/schedules/floor plans, registers for expos and sessions, bookmarks expos/sessions, participates in chat/feedback. |

Only `admin`, `exhibitor` and `attendee` are account roles. Organizer means an Expo-owning administrator, not a fourth role or public registration option. Legacy organizer labels in the feature catalog denote that business responsibility; they do not authorize an organizer token/role or bypass the actual resource ownership middleware. This clarification does not rewrite unrelated endpoint ownership rules.

Registration accepts only `{name,email,password,role}`; public role is attendee or exhibitor. `confirmPassword` is frontend-only, and phone is not accepted in this payload. Registration returns `201` with `data.user` and requires a separate login; it sets no authentication cookie. Login sets the HttpOnly cookie and returns `data.user`. Neither returns a JSON JWT. The authentication user projection is `id,name,email,role`.

Registration, Login and reset password validation use a minimum of 8 Unicode characters and maximum of 72 UTF-8 bytes, without trimming passwords. Reset links use `/reset-password?token=...`; the token is 64 lowercase hexadecimal characters and the reset body is `{token,password}`. This query does not change the approved `/reset-password` route pattern.

### 2.4 Rate Limiting

- **Global `/api` limiter:** `120` requests per `60_000` ms (`1` minute) per IP in [server/src/app.js](../server/src/app.js).
- **Auth endpoint limits** ([server/src/routes/authRoutes.js](../server/src/routes/authRoutes.js), `15 * 60 * 1000` ms window):
  - `POST /api/auth/register`: `20` requests / 15 min
  - `POST /api/auth/login`: `20` requests / 15 min
  - `POST /api/auth/forgot-password`: `5` requests / 15 min
  - `POST /api/auth/reset-password`: `15` requests / 15 min
- **Participant interaction & Socket.IO limits** ([participantLimits.js](../server/src/middleware/participantLimits.js), [chatLimits.js](../server/src/services/chatLimits.js)):
  - HTTP rate limits on attendee registration, messaging, feedback, and support writes.
  - Socket.IO event budgets per `userId`: `read` (`30 / 60s`), `subscription` (`30 / 60s`), `analytics` (`30 / 60s`), `typing` (`12 / 10s`), plus conversation/message budgets.

---

## 3. Standard Envelopes, Pagination, Filtering, and Status Codes

### 3.1 JSON Envelopes

- **Success response:**
  ```json
  {
    "success": true,
    "message": "Human-readable status message",
    "data": {}
  }
  ```
- **Error response:**
  ```json
  {
    "success": false,
    "message": "Human-readable error reason",
    "errors": [
      {
        "field": "email",
        "message": "Please provide a valid email address"
      }
    ]
  }
  ```
  (`errors` is included for `400` request validation failures.)

### 3.2 HTTP Status Codes

| Status | Meaning |
| --- | --- |
| `200` | Request succeeded (`GET`, `PATCH`, `DELETE`, `POST /login`, `POST /logout`, etc.). |
| `201` | Resource created (`POST` register/create endpoints). |
| `400` | Validation error, invalid ObjectId parameter, malformed state transition input, or missing required file/field. |
| `401` | Missing, expired or invalid cookie authentication, stale `tokenVersion`, or inactive/deleted session account. Login uses the same invalid-credentials response for unknown, incorrect and inactive accounts. |
| `403` | Authenticated user lacks required role/ownership, missing/disallowed `Origin`, or consent/eligibility gate failed. |
| `404` | Route or target document does not exist (or hidden outside caller scope). |
| `409` | Duplicate registration/profile/bookmark/feedback or conflicting booth reservation / capacity full (`conflict`). |
| `413` | Uploaded file exceeds the route's byte size limit (`maxMb`). |
| `415` | Uploaded file rejected because declared MIME type or magic-byte file signature is unsupported. |
| `429` | Rate limit exceeded. |
| `500` | Unexpected internal server error (stack traces withheld outside development). |
| `503` | Database unavailable on `GET /api/health` or mail delivery unavailable when email dispatch is required. |

### 3.3 Pagination, Search, and Filtering Contract

List endpoints follow a consistent query and metadata pattern:
- Query params: `page` (1-based integer), `limit` (bounded integer), `search` (case-insensitive substring match on domain-specific searchable fields), `sort` (documented sort keys such as `newest`, `oldest`, `highest`, `lowest`, `title`, `date`, depending on endpoint), and domain filters (e.g., `status`, `expoId`, `category`, `priority`, `floorPlanId`, `from`, `to`).
- List `data` objects expose the collection key (e.g., `expos`, `items`, `registrations`, `messages`, `notifications`, `tickets`) alongside `pagination` (`page`, `limit`, `total`, `totalPages`).

---

## 4. Complete REST Endpoint Catalog (`199` Endpoints + `6` Static Mounts)

Every mounted `METHOD /api/...` route observed on [server/src/app.js](../server/src/app.js):

### 4.1 System & Authentication (`/api/health`, `/api/auth`)

| Method | Path | Access | Notes |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Returns server + MongoDB status (`200` healthy / `503` disconnected). |
| `POST` | `/api/auth/register` | Public | Creates `exhibitor` or `attendee` from name/email/password/role; returns 201 with data.user, no JWT/cookie; separate login required. |
| `POST` | `/api/auth/login` | Public | Verifies credentials and Boolean isActive; sets HttpOnly JWT cookie and returns data.user, never a JSON JWT. |
| `GET` | `/api/auth/me` | Authenticated | Returns current signed-in user summary. |
| `POST` | `/api/auth/logout` | Authenticated | Clears cookie and disconnects active sockets for the user. |
| `POST` | `/api/auth/forgot-password` | Public | Generates reset token and dispatches email (rate limited 5/15m). |
| `POST` | `/api/auth/reset-password` | Public | Validates reset token, updates password, rotates `tokenVersion`. |
| `PATCH` | `/api/auth/change-password` | Authenticated | Verifies current password, updates password, rotates `tokenVersion`. |

### 4.2 Users & Profiles (`/api/users`)

| Method | Path | Access | Notes |
| --- | --- | --- | --- |
| `GET` | `/api/users/profile` | Authenticated | Reads current user profile. |
| `PATCH` | `/api/users/profile` | Authenticated | Updates allowlisted profile fields. |
| `PATCH` | `/api/users/profile/image` | Authenticated | Uploads `profileImage` (max 2 MB image). |
| `DELETE` | `/api/users/profile/image` | Authenticated | Deletes current profile image. |
| `GET` | `/api/users` | `admin` | Lists users with pagination/role/status/search filters. |
| `GET` | `/api/users/:id` | `admin` | Inspects single user record. |
| `PATCH` | `/api/users/:id/status` | `admin` | Activates or deactivates user (`status`); deactivation rotates `tokenVersion` and disconnects sockets. |

### 4.3 Public Discovery & Participant Expo Actions (`/api/expos`)

| Method | Path | Access | Notes |
| --- | --- | --- | --- |
| `GET` | `/api/expos/public` | Public | Lists published expos with pagination/search/status filters. |
| `GET` | `/api/expos/public/:id` | Public | Published expo detail (`404` if draft or missing). |
| `GET` | `/api/expos/public/:expoId/floorplans` | Public | Published floor plans for a published expo. |
| `GET` | `/api/expos/public/:expoId/floorplans/:floorPlanId` | Public | Single published floor plan detail. |
| `GET` | `/api/expos/public/:expoId/booths` | Public | Enabled booths on published floor plans. |
| `GET` | `/api/expos/public/:expoId/booths/:boothId` | Public | Single public booth detail. |
| `GET` | `/api/expos/public/:expoId/exhibitors` | Public | Approved exhibitors for a published expo. |
| `GET` | `/api/expos/public/:expoId/exhibitors/:exhibitorId` | Public | Single approved exhibitor profile/products/booths. |
| `GET` | `/api/expos/public/:expoId/schedule` | Public | Published schedule grouped by date in expo timezone. |
| `GET` | `/api/expos/public/:expoId/speakers` | Public | Active speakers associated with published sessions. |
| `GET` | `/api/expos/public/:expoId/speakers/:speakerId` | Public | Single speaker detail. |
| `GET` | `/api/expos/public/:expoId/sessions` | Public | Published sessions (`sort`, track, search filters). |
| `GET` | `/api/expos/public/:expoId/sessions/:sessionId` | Public | Single published session detail. |
| `GET` | `/api/expos/public/:expoId/registration-availability` | Public | Expo registration availability & remaining spots. |
| `GET` | `/api/expos/public/:expoId/sessions/:sessionId/registration-availability` | Public | Session capacity & remaining spots. |
| `POST` | `/api/expos/:expoId/register` | `attendee` | Requires phone, purpose and accepted terms. Returns the registration, pass number and email status. |
| `POST` | `/api/expos/:expoId/check-in` | `admin` | Expo creator only. Validates the signed registrationNumber and admits a registered attendee once during a published Expo. |
| `GET` | `/api/expos/:expoId/my-registration` | `attendee` | Checks attendee registration for expo. |
| `GET` | `/api/expos/:expoId/my-neighbors` | `exhibitor` | Lists nearby assigned exhibitors on the same floor plan. |

### 4.4 Organizer & Admin Expo Management (`/api/expos`)

| Method | Path | Access | Notes |
| --- | --- | --- | --- |
| `POST` | `/api/expos` | `organizer`, `admin` | Creates expo in `draft` state. |
| `GET` | `/api/expos` | `organizer`, `admin` | Organizers see own expos; admins see all. |
| `GET` | `/api/expos/:id` | Owner / `admin` | Full expo detail including draft fields. |
| `PATCH` | `/api/expos/:id` | Owner / `admin` | Updates expo fields (validated dates/timezone/capacity). |
| `DELETE` | `/api/expos/:id` | Owner / `admin` | Deletes draft/eligible expo safely. |
| `PATCH` | `/api/expos/:id/banner` | Owner / `admin` | Uploads `bannerImage` (max 5 MB image). |
| `DELETE` | `/api/expos/:id/banner` | Owner / `admin` | Removes expo banner. |
| `PATCH` | `/api/expos/:id/publish` | Owner / `admin` | Transitions expo to `published`; emits `expo:updated` and notifies. |
| `PATCH` | `/api/expos/:id/unpublish` | Owner / `admin` | Returns expo to `draft`. |
| `PATCH` | `/api/expos/:id/cancel` | Owner / `admin` | Cancels expo; emits `expo:cancelled` and notifies registered participants. |
| `PATCH` | `/api/expos/:id/complete` | Owner / `admin` | Marks expo `completed`. |
| `GET` | `/api/expos/:id/registrations` | Owner / `admin` | Lists attendee registrations for expo. |
| `GET` | `/api/expos/:id/registration-summary` | Owner / `admin` | Returns counts by status & capacity summary. |
| `GET` | `/api/expos/:id/schedule` | Owner / `admin` | Organizer schedule view including drafts. |

### 4.5 Exhibitor Profiles, Documents, Products, and Staff (`/api/exhibitors`)

| Method | Path | Access | Notes |
| --- | --- | --- | --- |
| `POST` | `/api/exhibitors/profile` | `exhibitor` | Creates exhibitor company profile. |
| `GET` | `/api/exhibitors/profile` | `exhibitor` | Reads own exhibitor profile. |
| `PATCH` | `/api/exhibitors/profile` | `exhibitor` | Updates exhibitor profile. |
| `PATCH` | `/api/exhibitors/profile/logo` | `exhibitor` | Uploads `logo` (max 2 MB image). |
| `DELETE` | `/api/exhibitors/profile/logo` | `exhibitor` | Deletes company logo. |
| `POST` | `/api/exhibitors/profile/documents` | `exhibitor` | Uploads private `document` (max 5 MB PDF/JPEG/PNG). |
| `GET` | `/api/exhibitors/profile/documents` | `exhibitor` | Lists own documents. |
| `GET` | `/api/exhibitors/profile/documents/:documentId/download` | `exhibitor` | Downloads own private document safely. |
| `DELETE` | `/api/exhibitors/profile/documents/:documentId` | `exhibitor` | Deletes own document record & file. |
| `POST` | `/api/exhibitors/profile/products` | `exhibitor` | Adds product item. |
| `GET` | `/api/exhibitors/profile/products` | `exhibitor` | Lists own products. |
| `PATCH` | `/api/exhibitors/profile/products/:productId` | `exhibitor` | Updates product details. |
| `DELETE` | `/api/exhibitors/profile/products/:productId` | `exhibitor` | Deletes product & cleans image. |
| `PATCH` | `/api/exhibitors/profile/products/:productId/image` | `exhibitor` | Uploads product `image` (max 3 MB image). |
| `DELETE` | `/api/exhibitors/profile/products/:productId/image` | `exhibitor` | Deletes product image. |
| `POST` | `/api/exhibitors/profile/staff` | `exhibitor` | Adds booth staff member. |
| `GET` | `/api/exhibitors/profile/staff` | `exhibitor` | Lists booth staff. |
| `PATCH` | `/api/exhibitors/profile/staff/:staffId` | `exhibitor` | Updates booth staff member. |
| `DELETE` | `/api/exhibitors/profile/staff/:staffId` | `exhibitor` | Deletes booth staff member. |
| `GET` | `/api/exhibitors` | `organizer`, `admin` | Lists exhibitors (plus authorized review contexts). |
| `GET` | `/api/exhibitors/:id` | `organizer`, `admin` | Inspects exhibitor profile detail. |
| `GET` | `/api/exhibitors/:exhibitorId/documents/:documentId/download` | `admin` / scoped `organizer` | Downloads exhibitor verification document for review. |

### 4.6 Exhibitor Applications (`/api/applications`)

| Method | Path | Access | Notes |
| --- | --- | --- | --- |
| `POST` | `/api/applications` | `exhibitor` | Applies to published expo (prevents active duplicates; notifies organizer). |
| `GET` | `/api/applications/my` | `exhibitor` | Lists own applications. |
| `GET` | `/api/applications/my/:id` | `exhibitor` | Reads own application. |
| `PATCH` | `/api/applications/my/:id/withdraw` | `exhibitor` | Withdraws pending application. |
| `GET` | `/api/applications` | `organizer`, `admin` | Lists applications (scoped to own expos for organizers). |
| `GET` | `/api/applications/:id` | Owner / `organizer` / `admin` | Reads application detail. |
| `PATCH` | `/api/applications/:id/approve` | Expo Owner / `admin` | Approves application (`approved`); notifies exhibitor. |
| `PATCH` | `/api/applications/:id/reject` | Expo Owner / `admin` | Rejects application (`rejected`) with note; notifies exhibitor. |

### 4.7 Floor Plans, Booths, and Reservations (`/api/floorplans`, `/api/booths`, `/api/reservations`)

| Method | Path | Access | Notes |
| --- | --- | --- | --- |
| `POST` | `/api/floorplans` | `organizer`, `admin` | Creates floor plan for an expo. |
| `GET` | `/api/floorplans` | `organizer`, `admin` | Lists floor plans for managed expos. |
| `GET` | `/api/floorplans/:id` | Expo Owner / `admin` | Reads floor plan & booths. |
| `PATCH` | `/api/floorplans/:id` | Expo Owner / `admin` | Updates dimensions/metadata. |
| `DELETE` | `/api/floorplans/:id` | Expo Owner / `admin` | Deletes floor plan (guarded if active bookings exist). |
| `PATCH` | `/api/floorplans/:id/image` | Expo Owner / `admin` | Uploads `backgroundImage` (max 5 MB image). |
| `DELETE` | `/api/floorplans/:id/image` | Expo Owner / `admin` | Removes background image. |
| `PATCH` | `/api/floorplans/:id/publish` | Expo Owner / `admin` | Publishes floor plan. |
| `PATCH` | `/api/floorplans/:id/unpublish` | Expo Owner / `admin` | Unpublishes floor plan. |
| `GET` | `/api/booths/available/:expoId` | Authenticated | Lists available enabled booths on published floor plans. |
| `POST` | `/api/booths` | `organizer`, `admin` | Creates booth with SVG coordinates (`x`, `y`, `width`, `height`). |
| `GET` | `/api/booths` | `organizer`, `admin` | Lists booths. |
| `GET` | `/api/booths/:id` | Expo Owner / `admin` | Single booth detail. |
| `PATCH` | `/api/booths/:id` | Expo Owner / `admin` | Updates booth metadata/position/size. |
| `DELETE` | `/api/booths/:id` | Expo Owner / `admin` | Deletes booth (guarded against active reservations). |
| `PATCH` | `/api/booths/:id/enable` | Expo Owner / `admin` | Enables booth; emits `booth:updated`. |
| `PATCH` | `/api/booths/:id/disable` | Expo Owner / `admin` | Disables booth; emits `booth:updated`. |
| `POST` | `/api/reservations` | `exhibitor` (approved) | Reserves available booth transactionally (`409` on conflict); emits `booth:updated`. |
| `GET` | `/api/reservations/my` | `exhibitor` | Lists own reservations. |
| `GET` | `/api/reservations/my/:id` | `exhibitor` | Reads own reservation. |
| `PATCH` | `/api/reservations/my/:id/cancel` | `exhibitor` | Cancels own pending/approved reservation cleanly inside transaction. |
| `POST` | `/api/reservations/allocate` | Expo Owner / `admin` | Direct organizer booth allocation inside MongoDB transaction. |
| `GET` | `/api/reservations` | `organizer`, `admin` | Lists reservations for managed expos. |
| `GET` | `/api/reservations/:id` | Expo Owner / `admin` | Single reservation detail. |
| `PATCH` | `/api/reservations/:id/approve` | Expo Owner / `admin` | Approves pending reservation; updates booth assignment & emits `booth:updated`. |
| `PATCH` | `/api/reservations/:id/reject` | Expo Owner / `admin` | Rejects reservation & frees booth lock. |
| `PATCH` | `/api/reservations/:id/cancel` | Expo Owner / `admin` | Organizer/Admin cancels reservation & emits `booth:updated`. |

### 4.8 Speakers & Sessions (`/api/speakers`, `/api/sessions`)

| Method | Path | Access | Notes |
| --- | --- | --- | --- |
| `POST` | `/api/speakers` | `organizer`, `admin` | Creates speaker profile. |
| `GET` | `/api/speakers` | `organizer`, `admin` | Lists speakers. |
| `GET` | `/api/speakers/:id` | Expo Owner / `admin` | Reads speaker profile. |
| `PATCH` | `/api/speakers/:id` | Expo Owner / `admin` | Updates speaker details. |
| `DELETE` | `/api/speakers/:id` | Expo Owner / `admin` | Deletes unlinked speaker. |
| `PATCH` | `/api/speakers/:id/status` | Expo Owner / `admin` | Sets `active` / `inactive`. |
| `PATCH` | `/api/speakers/:id/image` | Expo Owner / `admin` | Uploads `profileImage` (max 2 MB image). |
| `DELETE` | `/api/speakers/:id/image` | Expo Owner / `admin` | Deletes speaker image. |
| `POST` | `/api/sessions/:sessionId/register` | `attendee` | Registers expo-registered attendee for published session (capacity/conflict protected). |
| `GET` | `/api/sessions/:sessionId/my-registration` | `attendee` | Checks attendee registration for session. |
| `POST` | `/api/sessions` | `organizer`, `admin` | Creates session (`draft`). |
| `GET` | `/api/sessions` | `organizer`, `admin` | Lists sessions with expo/status/track/sort filters. |
| `GET` | `/api/sessions/:sessionId/registrations` | Expo Owner / `admin` | Lists session registrations. |
| `GET` | `/api/sessions/:sessionId/registration-summary` | Expo Owner / `admin` | Counts & remaining capacity summary. |
| `GET` | `/api/sessions/:id` | Expo Owner / `admin` | Single session detail. |
| `PATCH` | `/api/sessions/:id` | Expo Owner / `admin` | Updates session metadata/times; emits `session:updated` & `schedule:updated` when published. |
| `DELETE` | `/api/sessions/:id` | Expo Owner / `admin` | Deletes eligible session. |
| `PATCH` | `/api/sessions/:id/speakers` | Expo Owner / `admin` | Assigns active speaker list (`speakerIds`). |
| `PATCH` | `/api/sessions/:id/publish` | Expo Owner / `admin` | Publishes session; emits `schedule:updated`. |
| `PATCH` | `/api/sessions/:id/unpublish` | Expo Owner / `admin` | Unpublishes session; emits `schedule:updated`. |
| `PATCH` | `/api/sessions/:id/cancel` | Expo Owner / `admin` | Cancels session; emits `session:cancelled`, `schedule:updated` & notifies attendees. |
| `PATCH` | `/api/sessions/:id/complete` | Expo Owner / `admin` | Marks session `completed`. |

### 4.9 Attendees, Registrations, and Bookmarks (`/api/attendees`, `/api/event-registrations`, `/api/session-registrations`, `/api/bookmarks`)

| Method | Path | Access | Notes |
| --- | --- | --- | --- |
| `POST` | `/api/attendees/profile` | `attendee` | Creates attendee profile. |
| `GET` | `/api/attendees/profile` | `attendee` | Reads own attendee profile. |
| `GET` | `/api/attendees/my-schedule` | `attendee` | Returns personalized registered + bookmarked sessions grouped by date. |
| `PATCH` | `/api/attendees/profile` | `attendee` | Updates attendee preferences/interests. |
| `GET` | `/api/event-registrations/my` | `attendee` | Lists own event registrations. |
| `GET` | `/api/event-registrations/my/:registrationId` | `attendee` | Reads own event registration. |
| `PATCH` | `/api/event-registrations/my/:registrationId/cancel` | `attendee` | Cancels event registration & linked active session registrations transactionally. |
| `GET` | `/api/event-registrations/:registrationId` | Expo Owner / `admin` | Organizer/Admin inspect registration. |
| `PATCH` | `/api/event-registrations/:registrationId/cancel` | Expo Owner / `admin` | Organizer/Admin cancels attendee registration transactionally. |
| `GET` | `/api/session-registrations/my` | `attendee` | Lists own session registrations. |
| `GET` | `/api/session-registrations/my/:registrationId` | `attendee` | Reads own session registration. |
| `PATCH` | `/api/session-registrations/my/:registrationId/cancel` | `attendee` | Cancels own session registration. |
| `GET` | `/api/session-registrations/:registrationId` | Expo Owner / `admin` | Organizer/Admin inspect session registration. |
| `PATCH` | `/api/session-registrations/:registrationId/cancel` | Expo Owner / `admin` | Organizer/Admin cancels session registration. |
| `POST` | `/api/bookmarks` | `attendee` | Creates bookmark (`bookmarkType`: `"expo"` or `"session"` only; `409` duplicate). |
| `GET` | `/api/bookmarks/my` | `attendee` | Lists own bookmarks. |
| `GET` | `/api/bookmarks/status` | `attendee` | Checks bookmark state for `bookmarkType` + target ID. |
| `DELETE` | `/api/bookmarks/:bookmarkId` | `attendee` | Removes own bookmark. |

### 4.10 Real-Time Chat & Notifications (`/api/conversations`, `/api/notifications`)

| Method | Path | Access | Notes |
| --- | --- | --- | --- |
| `POST` | `/api/conversations` | Authenticated participant/organizer/admin | Finds or creates valid scoped conversation (self-chat and invalid cross-role pairs rejected). |
| `GET` | `/api/conversations/my` | Authenticated | Lists conversations sorted by latest activity with unread count. |
| `GET` | `/api/conversations/unread-count` | Authenticated | Total unread chat messages across conversations. |
| `GET` | `/api/conversations/:conversationId` | Participant | Single conversation detail. |
| `GET` | `/api/conversations/:conversationId/messages` | Participant | Paginated message history. |
| `POST` | `/api/conversations/:conversationId/messages` | Participant | Sends message; emits `message:new` & `conversation:updated`, creates `NEW_MESSAGE` notification when preference enabled. |
| `PATCH` | `/api/conversations/:conversationId/read` | Participant | Marks conversation read; emits `message:read`. |
| `GET` | `/api/notifications/my` | Authenticated | Paginated notifications (`unreadOnly`, `type` filters). |
| `GET` | `/api/notifications/unread-count` | Authenticated | Current unread notification badge count. |
| `GET` | `/api/notifications/preferences` | Authenticated | Reads 4 notification booleans. |
| `PATCH` | `/api/notifications/preferences` | Authenticated | Updates notification preferences. |
| `PATCH` | `/api/notifications/read-all` | Authenticated | Marks all unread notifications read; emits `notification:read-all` & `notification:unread-count`. |
| `GET` | `/api/notifications/:notificationId` | Owner | Single notification detail. |
| `PATCH` | `/api/notifications/:notificationId/read` | Owner | Marks single notification read; emits `notification:read` & `notification:unread-count`. |
| `DELETE` | `/api/notifications/:notificationId` | Owner | Deletes own notification; emits `notification:deleted` & `notification:unread-count`. |

### 4.11 Analytics & Dashboards (`/api/analytics`, `/api/dashboard`)

| Method | Path | Access | Notes |
| --- | --- | --- | --- |
| `GET` | `/api/analytics/consent` | Authenticated | Reads `analyticsConsent` boolean. |
| `PATCH` | `/api/analytics/consent` | Authenticated | Updates `analyticsConsent` (`analytics` events require true). |
| `POST` | `/api/analytics/events` | Authenticated | Tracks engagement/view event (`expo_view`, `session_view`, `exhibitor_view`, `booth_view`, `schedule_view`, `floorplan_view`, etc.) gated by consent & published state. |
| `GET` | `/api/analytics/exhibitor/expos/:expoId` | `exhibitor` | Exhibitor analytics for own assigned booths/views in expo. |
| `GET` | `/api/analytics/expos/:expoId/overview` | Expo Owner / `admin` | Combined expo KPIs. |
| `GET` | `/api/analytics/expos/:expoId/attendees` | Expo Owner / `admin` | Attendee registration & timeline metrics. |
| `GET` | `/api/analytics/expos/:expoId/exhibitors` | Expo Owner / `admin` | Exhibitor & application funnel breakdown. |
| `GET` | `/api/analytics/expos/:expoId/booths` | Expo Owner / `admin` | Booth counts & occupancy metrics. |
| `GET` | `/api/analytics/expos/:expoId/sessions` | Expo Owner / `admin` | Session attendance & fill rate rankings. |
| `GET` | `/api/analytics/expos/:expoId/engagement` | Expo Owner / `admin` | Tracked `AnalyticsEvent` views/engagement timeseries. |
| `GET` | `/api/analytics/expos/:expoId/booth-traffic` | Expo Owner / `admin` | Tracked booth traffic by booth/floor plan. |
| `GET` | `/api/analytics/expos/:expoId/export` | Expo Owner / `admin` | Exports report (`format=json` or `csv`, CSV formula-injection neutralized). |
| `GET` | `/api/analytics/expos/:expoId/feedback` | Expo Owner / `admin` | Feedback analytics & rating distribution for expo. |
| `GET` | `/api/analytics/support` | `admin` | Platform-wide support ticket & resolution metrics. |
| `GET` | `/api/dashboard/admin` | `admin` | Platform summary (`users`, `expos`, `applications`, `supportTickets`, `feedback`, recent records). |
| `GET` | `/api/dashboard/exhibitor` | `exhibitor` | Exhibitor applications, reservations, unread chat/notifications, upcoming expos. |
| `GET` | `/api/dashboard/attendee` | `attendee` | Attendee registered expos, upcoming sessions, bookmarks, unread counts. |

> [!NOTE]
> The mounted dashboard router provides 3 role-specific routes (`/admin`, `/exhibitor`, `/attendee`). Organizer overviews use `GET /api/expos` combined with `GET /api/analytics/expos/:expoId/overview`.

### 4.12 Feedback & Support (`/api/feedback`, `/api/support`)

| Method | Path | Access | Notes |
| --- | --- | --- | --- |
| `GET` | `/api/feedback/eligibility` | `attendee` | Checks whether signed-in attendee can rate a target (`expo`, `session`, `exhibitor`). |
| `GET` | `/api/feedback/summary` | Public / Authenticated | Aggregated average rating, count, distribution, active comments (`targetType`, `targetId`). |
| `POST` | `/api/feedback` | `attendee` | Submits 1–5 rating (`targetType`: `expo`/`session`/`exhibitor`), `409` on duplicate active rating. |
| `GET` | `/api/feedback/my` | `attendee` | Lists own feedback submissions. |
| `GET` | `/api/feedback/my/:feedbackId` | `attendee` | Single own feedback record. |
| `PATCH` | `/api/feedback/my/:feedbackId` | `attendee` | Edits rating/comment of active feedback. |
| `PATCH` | `/api/feedback/my/:feedbackId/withdraw` | `attendee` | Withdraws own feedback (`withdrawn`). |
| `GET` | `/api/feedback` | `organizer`, `admin` | Moderated listing across managed expos or platform. |
| `GET` | `/api/feedback/:feedbackId` | `organizer`, `admin` | Inspects feedback item. |
| `PATCH` | `/api/feedback/:feedbackId/hide` | `organizer`, `admin` | Hides abusive/off-topic feedback (`hidden`); notifies submitter. |
| `PATCH` | `/api/feedback/:feedbackId/restore` | `organizer`, `admin` | Restores hidden feedback (`active`); notifies submitter. |
| `POST` | `/api/support/tickets` | Authenticated | Creates support ticket (`category`, `priority`, `subject`, `description`). |
| `GET` | `/api/support/tickets/my` | Authenticated | Lists own support tickets. |
| `GET` | `/api/support/tickets/my/:ticketId` | Authenticated | Reads own ticket with non-internal replies. |
| `GET` | `/api/support/tickets` | `admin` | Lists all platform support tickets (`status`, `priority`, `category`, `assignedTo`, `search`). |
| `GET` | `/api/support/tickets/:ticketId` | `admin` | Full ticket detail for admin (including internal notes). |
| `GET` | `/api/support/tickets/:ticketId/replies` | Owner / `admin` | Lists ticket replies (internal notes hidden from non-admins). |
| `POST` | `/api/support/tickets/:ticketId/replies` | Owner / `admin` | Adds reply (`isInternal` allowed for `admin` only); rejects replies on `closed` tickets. |
| `PATCH` | `/api/support/tickets/:ticketId/priority` | `admin` | Updates ticket priority (`low`, `medium`, `high`, `urgent`). |
| `PATCH` | `/api/support/tickets/:ticketId/assign` | `admin` | Assigns ticket to active admin (`SUPPORT_TICKET_ASSIGNED`). |
| `PATCH` | `/api/support/tickets/:ticketId/status` | `admin` | Updates status (`open`, `in_progress`, `resolved`, `closed`) atomically. |
| `PATCH` | `/api/support/tickets/:ticketId/reopen` | Owner / `admin` | Reopens `resolved` or `closed` ticket (`SUPPORT_TICKET_REOPENED`). |
| `PATCH` | `/api/support/tickets/:ticketId/close` | Owner / `admin` | Closes ticket (`SUPPORT_TICKET_CLOSED`). |

### 4.13 Public Static Upload Mounts (`6` Mounts)

- `/uploads/profiles`
- `/uploads/expos`
- `/uploads/exhibitors/logos`
- `/uploads/exhibitors/products`
- `/uploads/floorplans`
- `/uploads/speakers`

---

## 5. File Upload & Document Access Rules

Configured in [server/src/middleware/uploadMiddleware.js](../server/src/middleware/uploadMiddleware.js):

| Feature | Endpoint | Form field | Allowed formats | Max size | Public URL? |
| --- | --- | --- | --- | --- | --- |
| User profile photo | `PATCH /api/users/profile/image` | `profileImage` | Image (magic-byte checked) | 2 MB | Yes (`/uploads/profiles/...`) |
| Expo banner | `PATCH /api/expos/:id/banner` | `bannerImage` | Image (magic-byte checked) | 5 MB | Yes (`/uploads/expos/...`) |
| Company logo | `PATCH /api/exhibitors/profile/logo` | `logo` | Image (magic-byte checked) | 2 MB | Yes (`/uploads/exhibitors/logos/...`) |
| Product image | `PATCH /api/exhibitors/profile/products/:productId/image` | `image` | Image (magic-byte checked) | 3 MB | Yes (`/uploads/exhibitors/products/...`) |
| Floor plan image | `PATCH /api/floorplans/:id/image` | `backgroundImage` | Image (magic-byte checked) | 5 MB | Yes (`/uploads/floorplans/...`) |
| Speaker photo | `PATCH /api/speakers/:id/image` | `profileImage` | Image (magic-byte checked) | 2 MB | Yes (`/uploads/speakers/...`) |
| Business document | `POST /api/exhibitors/profile/documents` | `document` | PDF, JPEG, or PNG | 5 MB | **No (private download route only)** |

Frontend forms must always send `multipart/form-data` with the exact `FormData` field name listed above. Never render `uploads/exhibitors/documents` paths directly via `<img src>` or static links; always stream via the authenticated download endpoints (`GET /api/exhibitors/profile/documents/:documentId/download` or `GET /api/exhibitors/:exhibitorId/documents/:documentId/download`).

---

## 6. Date, Timezone, and Lifecycle Rules

### 6.1 Dates and Timezones

- All timestamps are persisted in MongoDB in **UTC** and exchanged as **ISO-8601** strings (`YYYY-MM-DDTHH:mm:ss.sssZ`).
- Expos carry an IANA `timezone` field (e.g., `"UTC"`, `"Asia/Karachi"`, `"America/New_York"`). Public schedule grouping (`/schedule`) and analytics day buckets compute local dates using that expo's timezone (`server/src/utils/scheduleDates.js`, `server/src/utils/analyticsDates.js`).
- Frontend UIs should format dates in the expo's `timezone` for expo/session schedules and in user local time for timestamps like `createdAt`.

### 6.2 Core Status & Enum Contracts

- **Expo status:** `draft` | `published` | `cancelled` | `completed`
- **Exhibitor application status:** `pending` | `approved` | `rejected` | `withdrawn`
- **Booth reservation status:** `pending` | `approved` | `rejected` | `cancelled`
- **Session status:** `draft` | `published` | `cancelled` | `completed`
- **Speaker status:** `active` | `inactive`
- **Feedback `targetType`:** `"expo"` | `"session"` | `"exhibitor"`
- **Feedback status:** `"active"` | `"hidden"` | `"withdrawn"`
- **Support ticket categories (9):** `"general"`, `"account"`, `"expo"`, `"registration"`, `"session"`, `"booth"`, `"exhibitor"`, `"technical"`, `"other"`
- **Support ticket priorities (4):** `"low"`, `"medium"`, `"high"`, `"urgent"`
- **Support ticket status (4):** `"open"`, `"in_progress"`, `"resolved"`, `"closed"`
- **Bookmark `bookmarkType`:** `"expo"` | `"session"` (exhibitor bookmarking is outside approved scope)

---

## 7. Socket.IO Contract (`27` Events)

Full payload schemas live in [SOCKET_IO_DOCUMENTATION.md](SOCKET_IO_DOCUMENTATION.md).

### 7.1 Client -> Server Events

- `conversation:join`, `conversation:leave`
- `message:send`, `message:read`
- `typing:start`, `typing:stop`
- `expo:subscribe`, `expo:unsubscribe`
- `analytics:subscribe`, `analytics:unsubscribe`
- `notification:read`, `notification:read-all`

### 7.2 Server -> Client Events

- **Chat & presence:** `message:new`, `message:read`, `conversation:updated`, `typing:started`, `typing:stopped`, `presence:updated`
- **Notifications:** `notification:new`, `notification:read`, `notification:read-all`, `notification:deleted`, `notification:unread-count`
- **Live event updates:** `expo:updated`, `expo:cancelled`, `booth:updated`, `schedule:updated`, `session:updated`, `session:cancelled`
- **Live analytics:** `analytics:updated`

*(Unique event count across both directions = **27**, because `message:read`, `notification:read`, and `notification:read-all` are emitted client -> server and broadcast server -> client.)*

---

## 8. Notification Types (`31`) and Default Preferences (`4`)

Defined in [server/src/constants/notificationTypes.js](../server/src/constants/notificationTypes.js):

- **Default preferences:**
  - `eventReminders`: `true`
  - `sessionReminders`: `true`
  - `bookmarkReminders`: `false`
  - `chatNotifications`: `true`
- **Notification types (31):**
  - Expo & applications: `EXPO_PUBLISHED`, `EXPO_UPDATED`, `EXPO_CANCELLED`, `EXPO_REMINDER`, `APPLICATION_SUBMITTED`, `APPLICATION_APPROVED`, `APPLICATION_REJECTED`, `APPLICATION_WITHDRAWN`
  - Booths & reservations: `BOOTH_RESERVED`, `BOOTH_RESERVATION_APPROVED`, `BOOTH_RESERVATION_REJECTED`, `BOOTH_RESERVATION_CANCELLED`, `BOOTH_ALLOCATED`
  - Registrations & sessions: `EVENT_REGISTRATION_CONFIRMED`, `EVENT_REGISTRATION_CANCELLED`, `SESSION_REGISTRATION_CONFIRMED`, `SESSION_REGISTRATION_CANCELLED`, `SESSION_UPDATED`, `SESSION_CANCELLED`, `SESSION_REMINDER`, `BOOKMARKED_SESSION_REMINDER`
  - Chat: `NEW_MESSAGE`
  - Feedback & support: `FEEDBACK_SUBMITTED`, `FEEDBACK_HIDDEN`, `FEEDBACK_RESTORED`, `SUPPORT_TICKET_CREATED`, `SUPPORT_TICKET_ASSIGNED`, `SUPPORT_REPLY_RECEIVED`, `SUPPORT_TICKET_RESOLVED`, `SUPPORT_TICKET_REOPENED`, `SUPPORT_TICKET_CLOSED`

---

## 9. Known Limitations & Freeze Policy

1. **External prerequisites documented in BACKEND_KNOWN_LIMITATIONS.md:**
   - Real SMTP provider email delivery is unverified externally until credentials are configured in `.env`.
   - Browser cookie + `Origin` behavior across a live React/Vite app and production HTTPS reverse proxy awaits frontend integration and deployment phases.
   - Single-process rate limiters and Socket.IO adapter suit single-instance student evaluation; horizontal multi-node scaling requires Redis adapters later.
   - `mongodump`/`mongorestore` require MongoDB Database Tools installed on the host.
2. **Breaking vs Non-Breaking Freeze Policy:**
   - **Frozen (requires approval + contract revision):** Removing/renaming routes, changing HTTP methods or URL params, altering `success`/`message`/`data`/`errors` envelope keys, removing response properties consumed by UIs, tightening request validation on existing fields, or renaming Socket.IO events/payload keys.
   - **Non-breaking (compatible minor additions):** Adding new optional response properties, adding new optional query parameters, or adjusting human-readable `message` copy without changing HTTP status codes.

## Company contact input clarification — 13 December 2026

For POST and PATCH /api/exhibitors/profile, an optional website may be a domain with an optional path, query or fragment. The server prefixes HTTPS for bare domains and accepts explicit HTTP or HTTPS without embedded credentials. The normalized limit is 300 characters. PATCH with null clears the website.

Submitted local businessPhone values receive the selected country's calling code for supported countries. Phone-only updates use the saved country. Explicit international numbers retain their prefix. A country-only API update does not rewrite a stored phone. Existing 7–15 digit and 40-character limits apply before and after normalization. This checks formatting, not number ownership or reachability.
