# EventSphere API contracts

### Combined exhibitor application and booth selection

An exhibitor can include an optional `boothId` in `POST /api/applications`. The server checks the booth belongs to the same Expo, is available and sits on a published floor. The server returns `requestedBooth` with `id`, `boothNumber` and `floorName` on combined applications. No booth is held during review.

The Expo creator uses the existing approval endpoint. The application decision, approved reservation, booth allocation and notices commit together. If the booth is no longer available or the recorded booth number or floor name changed, the API returns 409 and leaves the application pending. Rejection and withdrawal create no reservation. Applications without a booth retain the separate reservation workflow. Use current reservations to check subsequent changes to allocations.

### Expo check-in filters

Admins can filter `GET /api/expos/:expoId/registrations` with `checkedIn=true` for arrivals or `checkedIn=false` for registered attendees awaiting check-in. Both exclude cancellations and apply before counting and pagination. Omit the parameter for the existing list. Combining it with `status=cancelled` returns 400. The dashboard scanner uses the existing owner-visible pass and check-in endpoints.

### Transactional emails

Successful exhibitor submissions and organizer approval or rejection trigger a best-effort email to the active exhibitor account after the database commit. Responses confirm saved application state, not delivery. Rejections include organizer feedback. Combined approvals confirm the allocated booth. Application-only approvals allow a later booth request. Expo registration emails link to the signed-in attendee's pass. Password reset links remain single-use and expire after 15 minutes. Set `CLIENT_URL` to the actual frontend origin reachable by recipients and configure SMTP before testing real delivery.

These contracts describe the implemented backend through Module 16. Current REST paths use `/api`. Modules 15–16 verify and harden the existing feature contracts. Endpoint and test inventory

## Shared contracts

- **Access.** Public (any visitor), User (signed-in account), Admin, Expo creator (admin who created the expo), Exhibitor, and Attendee. Role-specific self-service uses the authenticated user ID. The [permission matrix](ROLE_PERMISSIONS.md) applies to every response and write.
- **Success.** JSON responses include `success: true`, a `message`, and `data`. Each feature names its data array and pagination total in its own contract. File responses are streamed. A 204 response, such as a successful CORS preflight, has no body.
- **Errors.** JSON errors use `{"success":false,"message":"Check the submitted fields.","errors":[{"field":"email","message":"Enter a valid email."}]}`. The `errors` array is optional for validation feedback. Use 400 for invalid input, 401 for a missing/expired session, 403 for a role or action outside permissions, 404 for missing or private out-of-scope resources, 409 for state conflicts, 413 for an oversized request, 415 for invalid content type, 429 for a rate limit, 500 for unexpected errors, and 503 for database unavailability. Error responses use safe messages.
- **Input.** A dash in Body means no request body. Request bodies are JSON unless marked multipart. ObjectIds are 24-digit hexadecimal strings. Dates use ISO 8601 with an offset, normalized to UTC. For partial edits, accept at least one allowed change. Apply the [schema limits](DATABASE_SCHEMA.md) for lengths, types, dates, enums, and references. Reject unexpected edit fields and unsafe filter operators.
- **Lists.** Paged lists use positive `page` and `limit` values. Defaults and maximums are listed by feature. Chat history uses page-based pagination with a timestamp and Message ID tie-breaker. Public collections check publication. Creator-only actions check ownership when the request supplies a resource ID.
- **Sessions.** The server sets the HTTP-only session cookie. Browser state-changing requests and socket handshakes must pass the trusted-origin check. The server checks JWT expiry, account state and token version. Clients handle expired sessions through the login route.
- **Concurrency.** The backend uses internal document versions and conditional writes. Clients send only the documented editable fields. A detected concurrent conflict can return 409. Idempotent operations can return their existing result when the desired state is already current.
- **Projections.** Module 03's `data.user` includes ID, name, email, and role. The Expo and Exhibitor sections describe their public and administrative views. Floor, booth and Session views use their documented display fields and authorized details. Responses exclude password hashes, reset digests, internal storage keys, and hidden profile data.

## Modules 01 and 02 Planning and initialization

Module 01 has documentation deliverables. Module 02 implements the backend foundation.

| Method | Path | Purpose | Access | Body | Success | Validation and conditions |
| --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/health` | Check API health and MongoDB availability | Public | — | 200 with healthy status and connected database | Requires connected Mongoose state and a successful bounded ping. Returns 503 when MongoDB is unavailable after startup. Sets `Cache-Control: no-store`. |

HTTP 200 body

```json
{
  "success": true,
  "message": "EventSphere API is running",
  "data": {
    "status": "healthy",
    "database": "connected"
  }
}
```

HTTP 503 body

```json
{
  "success": false,
  "message": "Database unavailable"
}
```

Malformed JSON returns HTTP 400 with `Invalid JSON request`. Unknown routes return HTTP 404 with `Route not found`. Unhandled application failures return HTTP 500 with `Something went wrong`. The foundation applies a 120-requests-per-minute limit per client IP under `/api` and responds with HTTP 429 and a JSON error when exceeded.

## Module 03 Authentication and authorization

| Method | Path | Purpose | Access | Body | Success | Validation and conditions |
| --- | --- | --- | --- | --- | --- | --- |
| POST | `/api/auth/register` | Register an attendee or exhibitor | Public | `name,email,password,role` | 201 with `data.user` | 20 requests per IP per 15 minutes. Normalize email. Reject protected fields, admin role and unsupported roles with 400. Return 409 on duplicates. |
| POST | `/api/auth/login` | Start a session | Public | `email,password` | 200 with `data.user` and cookie | 20 requests per IP per 15 minutes. Wrong password, unknown email and inactive account share 401. |
| GET | `/api/auth/me` | Read own basic account | User | — | 200 with `data.user` | Return 401 unless the JWT and active account version match. |
| POST | `/api/auth/logout` | Clear the browser session cookie | User | — | 200 with `data: {}` and cookie clearing header | Require a valid cookie. A copied JWT remains usable until expiry or account invalidation. |
| POST | `/api/auth/forgot-password` | Request a reset email | Public | `email` | 202 with generic message and `data: {}` | 5 requests per IP per 15 minutes. Known, unknown, and inactive accounts receive the same response. |
| POST | `/api/auth/reset-password` | Consume a reset link | Public | `token,password` | 200 with `data: {}` | 15 requests per IP per 15 minutes. Match a 64-character lowercase hex token's digest and expiry. Invalid, expired, and consumed tokens return 400. |
| PATCH | `/api/auth/change-password` | Change own password | User | `currentPassword,newPassword` | 200 with `data: {}` and cookie clearing header | Current password must match. Identical or incorrect changes return 400. |

Send JSON and an `Origin` matching `CLIENT_URL` on auth writes, including in Postman. Missing or untrusted origins return 403. Names are trimmed, must contain at least two characters, and must fit the database's 100 UTF-16 code-unit limit. Passwords require at least eight characters and at most 72 UTF-8 bytes. The auth router adds `Cache-Control: no-store`. Registration and reset issue no session cookie. Login issues the cookie and sets `lastLogin`.

Example registration request and login response

```json
{"name":"Ahmed Khan","email":"ahmed@example.com","password":"Example@123","role":"attendee"}
```

```json
{"success":true,"message":"Login successful","data":{"user":{"id":"507f1f77bcf86cd799439011","name":"Ahmed Khan","email":"ahmed@example.com","role":"attendee"}}}
```

Login accepts `{"email":"ahmed@example.com","password":"Example@123"}`. Forgot accepts `{"email":"ahmed@example.com"}`. Reset accepts `{"token":"<token from email>","password":"NewExample@123"}`. Change accepts `{"currentPassword":"Example@123","newPassword":"NewExample@123"}`.

The JWT contains the user ID and password version with issued and expiry times. Login sets a cookie with `HttpOnly`, `SameSite=Lax`, path `/`, and `Secure` in production. Its lifetime follows `JWT_EXPIRES_IN`. Password reset and change increment the version and clear any reset digest. The operator seeds administrators through `npm run seed:admin`.

## Module 04 User profile management backend

All routes below require an active session. Writes also require `Origin` exactly matching `CLIENT_URL`. An unauthenticated request receives 401. A signed-in user with an unauthorized role or origin receives 403.

| Method | Path | Access | Body | Success |
| --- | --- | --- | --- | --- |
| GET | `/api/users/profile` | Active user, own account | — | 200 with `data.user` |
| PATCH | `/api/users/profile` | Active user, own account | `name`, `phone`, or both | 200 with updated `data.user` |
| PATCH | `/api/users/profile/image` | Active user, own account | One multipart file in `profileImage` | 200 with `data.profileImage` and updated `data.user` |
| DELETE | `/api/users/profile/image` | Active user, own account | — | 200 with `data.profileImage: null`, including when no picture is set |
| GET | `/api/users` | Admin | — | 200 with `data.users` and `data.pagination` |
| GET | `/api/users/:id` | Admin | — | 200 with `data.user` |
| PATCH | `/api/users/:id/status` | Admin, attendee or exhibitor target | `{"isActive":false}` or `{"isActive":true}` | 200 with updated `data.user` |

For example, `PATCH /api/users/profile` accepts `{"name":"Ahmed Ali Khan","phone":"03001234567"}`. A profile uses `id,name,email,phone,profileImage,role,isActive,lastLogin,createdAt,updatedAt`. Optional values appear as `null`. Names follow the registration rules above. Phones are trimmed strings with 7–15 digits and may contain an initial plus and formatting spaces, parentheses, or hyphens. Empty edits, invalid values, and protected fields return 400. Use `GET /api/auth/me` for the basic account response.

Upload JPEG, PNG, or WebP up to 2 MB (2,097,152 bytes). The server checks the extension, MIME type, and file signature. Expect 400 for missing, multiple, unsupported, or invalid files, 413 above the size limit, and 415 for a request that is outside multipart form data. Successful uploads return a relative URL such as `/uploads/profiles/93e2a42d-52c7-4933-a18c-f578c752ab24.png`. Public `GET /uploads/profiles/:filename` returns the image bytes with an image media type for an existing generated filename, or 404. If an upload returns 500 during a database connection failure, refresh `GET /api/users/profile` after recovery to see which image URL MongoDB saved.

`GET /api/users` accepts `page` (default 1), `limit` (default 10, maximum 100), `search` (up to 100 characters), `role` (`admin`, `exhibitor`, `attendee`), `isActive` (`true`, `false`), and `sort` (`newest` by default or `oldest`). Search matches a literal case-insensitive substring of name or email. The filtered count uses the same filters as the results. Example pagination for 48 matching users is `{"currentPage":1,"totalPages":5,"totalUsers":48,"limit":10}`.

An invalid user ID returns 400. A valid ID without an account returns 404. The participant status endpoint accepts a JSON boolean and returns 403 for an admin target. Deactivation preserves user data and invalidates the user's existing JWTs and reset token. Reactivation requires a fresh login.

### Admin management

All three writes require an active admin session and trusted Origin. The server returns a safe profile in `data.user`. Public signup still excludes admins.

| Method and path | Body | Result |
| --- | --- | --- |
| POST `/api/users/admins` | Name, email, password and optional phone using the lowercase field names | 201, or 409 for duplicate email |
| PATCH `/api/users/admins/:id` | `name` and/or `phone` (empty string clears phone) | 200 for another admin. Email, password and role are protected |
| PATCH `/api/users/admins/:id/status` | Boolean `isActive` | 200, or 409 for unchanged status. Requires a MongoDB replica set |

Use Account settings for your own profile. Self status changes are forbidden. A transaction checks and writes the distinct active caller alongside the target to prevent concurrent deactivations leaving no active admins. Deactivation revokes sessions and reset links. The reset action reuses `POST /api/auth/forgot-password`. A 202 response acknowledges the request without confirming delivery.

## Module 05 Expo management

| Method | Path | Access | Body | Success and conditions |
| --- | --- | --- | --- | --- |
| POST | `/api/expos` | Admin | Expo fields below | 201 with `data.expo`. Saves a draft and derives `createdBy` from the session. |
| GET | `/api/expos` | Admin | — | 200 with `data.expos` and `data.pagination`. Includes all admins’ expos and every lifecycle state. |
| GET | `/api/expos/:id` | Admin | — | 200 with `data.expo`, including creator ID, status, and timestamps. |
| PATCH | `/api/expos/:id` | Expo creator | One or more editable fields | 200 with `data.expo`. Completed and cancelled records are read-only. An already started published expo keeps its start time. Pending or approved applications also block date changes. |
| DELETE | `/api/expos/:id` | Expo creator | — | 200 with `data: {}`. Requires a draft with no application history. Removes its managed banner after confirmed deletion. |
| PATCH | `/api/expos/:id/banner` | Expo creator | Multipart file in `bannerImage` | 200 with `data.bannerImage`. Draft or published expo. |
| DELETE | `/api/expos/:id/banner` | Expo creator | — | 200 with `data.bannerImage: null`. Draft or published expo. |
| PATCH | `/api/expos/:id/publish` | Expo creator | — | 200 with `data.expo`. Draft only, before the expo starts and the optional deadline expires. Sets `publishedAt`. |
| PATCH | `/api/expos/:id/unpublish` | Expo creator | — | 200 with `data.expo`. Published before the start, with no pending or approved applications. Returns it to draft and clears `publishedAt`. |
| PATCH | `/api/expos/:id/cancel` | Expo creator | — | 200 with `data.expo`. Published only. Retains the record as cancelled. |
| PATCH | `/api/expos/:id/complete` | Expo creator | — | 200 with `data.expo`. Published only, once `endDate` has been reached. Retains the record as completed. |
| GET | `/api/expos/public` | Public | — | 200 with `data.expos` and `data.pagination`. Includes published upcoming and ongoing expos. |
| GET | `/api/expos/public/:id` | Public | — | 200 with `data.expo` for an eligible expo. Missing or ineligible expos return 404. |
| GET | `/uploads/expos/:filename` | Public for eligible expos, admin for other expos | — | 200 and image bytes for a referenced generated filename. |

### Expo fields and dates

Create requires `title`, `description`, `theme`, `venue`, `address`, `city`, `country`, `startDate`, and `endDate`. `registrationDeadline`, `timezone`, `attendeeCapacity`, and `attendeeRegistrationOpen` are optional. The same fields can be edited. Send `registrationDeadline: null` to clear the deadline. The timezone uses an IANA identifier and defaults to UTC. The server owns `_id`, `createdBy`, `status`, `publishedAt`, `bannerImage`, and timestamps. Unknown fields and empty edits return 400. See the [field limits](DATABASE_SCHEMA.md#expos).

Use an ISO 8601 date-time with `Z` or an explicit UTC offset, such as `2027-06-15T09:00:00+05:00`. MongoDB stores the instant in UTC. `endDate` must be later than `startDate`. `registrationDeadline` must be at or before `startDate`. Creation and publication require a future start. Publication also requires an unexpired deadline when one is set. A future frontend can format these instants in the appropriate local timezone.

An expo is `upcoming` before its start, `ongoing` from its start until just before its end, and `ended` at or after its end. The API calculates `timing` from the dates. Reaching the end hides the expo from public discovery. Completing the expo is a separate admin action. The public projection includes the event ID, content, venue and address, city and country, dates, optional banner URL, and timing.

Example create body and partial update

```json
{"title":"Karachi Technology Expo","description":"Local technology demonstrations","theme":"Technology","venue":"Expo Centre","address":"University Road","city":"Karachi","country":"Pakistan","startDate":"2027-06-15T09:00:00+05:00","endDate":"2027-06-17T18:00:00+05:00"}
```

```json
{"title":"Karachi Innovation Expo","registrationDeadline":null}
```

### Listing and filters

Both lists accept `page` (default 1), `limit` (default 10, maximum 100), `search`, `city`, `fromDate`, `toDate`, and `sort`. Search matches a case-insensitive literal substring of title, theme, venue, or city. City matches the full value, ignoring case. Each text filter accepts up to 100 characters. The date bounds are inclusive and apply to `startDate`. Sort supports `newest`, `oldest`, `startDateAsc`, and `startDateDesc`, with ID as a stable tie-breaker. The admin list defaults to `newest`, and the public list defaults to `startDateAsc`. Only the admin list accepts lifecycle `status`. Only the public list accepts `timing=upcoming` or `timing=ongoing`.

`GET /api/expos/public?city=Karachi&timing=upcoming&page=1&limit=10` returns the matching page. `data.pagination` contains `currentPage`, `totalPages`, `totalExpos`, and `limit`.

### Banner uploads and errors

Send a single JPEG (`.jpg` or `.jpeg`), PNG, or WebP file in `bannerImage`, up to 5,242,880 bytes. Use multipart form data and let the client generate its boundary. The server checks extension, MIME type, and identifying bytes. A successful upload returns `{ "success": true, "message": "Expo banner updated successfully", "data": { "bannerImage": "/uploads/expos/<generated-id>.png" } }`. The banner URL requires admin credentials while the expo is outside public discovery. A database error can leave an uncertain write result. Fetch the admin detail after recovery to see the saved URL.

Admin routes return 401 for a missing or unusable session. Non-admin access, cross-admin writes, and untrusted write origins return 403. A malformed ID or invalid input returns 400, and a missing expo returns 404. Ineligible lifecycle actions and conflicting writes return 409. A banner over 5 MB returns 413. A banner request outside multipart form data returns 415. Send the exact `CLIENT_URL` in `Origin` for every write.

## Module 06 Exhibitor management

Writes use the exact CLIENT_URL as their Origin. Exhibitor routes derive the profile from the session. Any admin can read safe application and company records. Only the relevant expo creator can approve, reject, or download an attached private document during a pending or approved application.

| Method | Path | Access | Body and result |
| --- | --- | --- | --- |
| POST | /api/exhibitors/profile | Exhibitor | Company fields below. 201 with data.exhibitor. |
| GET | /api/exhibitors/profile | Exhibitor | Own company details, products, staff, and safe document metadata. |
| PATCH | /api/exhibitors/profile | Exhibitor | One or more company fields. Returns the updated profile. |
| PATCH | /api/exhibitors/profile/logo | Exhibitor | Multipart logo file. Returns data.logo. |
| DELETE | /api/exhibitors/profile/logo | Exhibitor | Clears the logo. Returns data.logo as null. |
| POST | /api/exhibitors/profile/documents | Exhibitor | Multipart title, documentType, and document. 201 with safe data.document. |
| GET | /api/exhibitors/profile/documents | Exhibitor | Safe metadata in data.documents. |
| GET | /api/exhibitors/profile/documents/:documentId/download | Exhibitor | Own document as an attachment. |
| DELETE | /api/exhibitors/profile/documents/:documentId | Exhibitor | Deletes an unprotected document. |
| POST | /api/exhibitors/profile/products | Exhibitor | name, description, type, and optional category. 201 with data.product. |
| GET | /api/exhibitors/profile/products | Exhibitor | Products and services in data.products. |
| PATCH | /api/exhibitors/profile/products/:productId | Exhibitor | One or more product fields. |
| DELETE | /api/exhibitors/profile/products/:productId | Exhibitor | Removes the record and its image. |
| PATCH | /api/exhibitors/profile/products/:productId/image | Exhibitor | Multipart image file. Returns data.image. |
| DELETE | /api/exhibitors/profile/products/:productId/image | Exhibitor | Returns null in data.image. |
| POST | /api/exhibitors/profile/staff | Exhibitor | name, designation, and optional email and phone. 201 with data.staffMember. |
| GET | /api/exhibitors/profile/staff | Exhibitor | Own staff in data.staff. |
| PATCH | /api/exhibitors/profile/staff/:staffId | Exhibitor | One or more staff fields. |
| DELETE | /api/exhibitors/profile/staff/:staffId | Exhibitor | Removes the staff record. |
| POST | /api/applications | Exhibitor | expoId, purpose, optional requirements and optional boothId. 201 with data.application. |
| GET | /api/applications/my | Exhibitor | Own applications with safe Expo summaries. |
| GET | /api/applications/my/:id | Exhibitor | Own application detail. |
| PATCH | /api/applications/my/:id/withdraw | Exhibitor | Changes own pending application to withdrawn. |
| GET | /api/applications | Admin | Paginated review list with company and Expo summaries. |
| GET | /api/applications/:id | Admin | Review details, safe current company information, and submitted document metadata. |
| PATCH | /api/applications/:id/approve | Expo creator | Approves a pending application for an active exhibitor before the published expo starts. |
| PATCH | /api/applications/:id/reject | Expo creator | Requires rejectionReason. Rejects a pending application. |
| GET | /api/exhibitors | Admin | Paginated safe company summaries. |
| GET | /api/exhibitors/:exhibitorId | Admin | Company detail, staff names and designations, products, and safe document metadata. |
| GET | /api/exhibitors/:exhibitorId/documents/:documentId/download | Expo creator | Attachment if the document is linked to a pending or approved application to an owned expo. |
| GET | /api/expos/public/:expoId/exhibitors | Public | Searchable directory of approved, active exhibitors. |
| GET | /api/expos/public/:expoId/exhibitors/:exhibitorId | Public | Public company and products for an eligible exhibitor in this expo. |
| GET | /uploads/exhibitors/logos/:filename | Conditional | Owners and admins can preview. A guest needs an active exhibitor approved for a currently visible expo. |
| GET | /uploads/exhibitors/products/:filename | Conditional | Uses the same eligibility as logos. |

### Inputs and limits

A company profile requires companyName, companyDescription, industry, businessEmail, businessPhone, address, city, and country. Website is optional and must use HTTP or HTTPS. Business and staff emails are normalized. Phone fields are strings. Optional website, product category, staff contacts, and application requirements accept null. Field limits are in the [schema](DATABASE_SCHEMA.md#exhibitors).

Logos accept JPEG, PNG, and WebP up to 2 MiB. Product images use the same formats up to 3 MiB. Documents accept PDF, JPEG, and PNG up to 5 MiB. Document categories are business-registration, company-profile, business-certificate, and other. Each profile can have 10 documents, 30 products or services, and 20 staff members. Staff duplicates are checked by email or matching name and designation. File signature checks do not establish that a file is malware-free.

Example company body

    {"companyName":"TechNova Solutions","companyDescription":"Business software demos","industry":"Technology","website":"https://example.com","businessEmail":"info@example.com","businessPhone":"03001234567","address":"Main Business Road","city":"Karachi","country":"Pakistan"}

Example application body and success envelope

    {"expoId":"507f1f77bcf86cd799439011","purpose":"Demonstrate our retail software","requirements":"Electricity connection"}

    {"success":true,"message":"Expo application submitted successfully","data":{"application":{"id":"507f1f77bcf86cd799439012","expo":"507f1f77bcf86cd799439011","exhibitor":"507f1f77bcf86cd799439013","status":"pending"}}}

### Applications, visibility, and errors

An exhibitor needs at least one supporting document of any accepted category. Submission links the document IDs present at that time. The published expo must have a future start and an unexpired registration deadline when one is configured. One record per expo and exhibitor is retained. Pending can become approved, rejected, or withdrawn. Those results are terminal. Approval can occur after the submission deadline if the expo has yet to start. Pending and approved applications protect their attached files from removal. A later upload does not change the submitted attachment list.

Both application lists accept page, limit, expoId, and status. The admin list also accepts exhibitorId, search, and sort with newest or oldest. Search matches a literal partial company name, Expo title, or purpose. The admin company list accepts search, industry, city, page, limit, and sort with name, newest, or oldest. Public directory filters are search, industry, page, and limit. Directory search covers company name and description and product name and category. Lists default to page 1 and 10 items, with a maximum of 100 per page.

Public output excludes business contacts, street address, staff, documents, and review information. The directory requires an approved application for the exact visible expo. Cancellation retains application records. Pending or approved applications block unpublishing and changes to the start, end, or deadline. Any application history blocks permanent deletion.

Expect 400 for invalid fields or IDs, 401 for a missing session, 403 for a forbidden role, origin, or review action, and 404 for unavailable records or attachments. Duplicates, protected references, closed submission windows, and invalid transitions return 409. Oversized uploads return 413, and non-multipart uploads return 415. Standalone MongoDB returns 503 for submission and approval. Use the replica set for the complete workflow.

## Module 07 Floor plan and booth management

These paths are absolute. All authenticated writes require the approved origin. Any admin can read management records. Only the expo creator can change its plans, booths, and allocations. Exhibitor actions use the signed-in account's company profile and approved application for the selected expo.

| Method | Path | Access | Input and outcome |
| --- | --- | --- | --- |
| POST | `/api/floorplans` | Admin | `expoId,name,hallName,width,height` and optional `description,floorNumber`. Returns 201 with a draft floor plan. |
| GET | `/api/floorplans` | Admin | Filters by `expoId,isPublished,search` and returns paginated plans with basic expo data. |
| GET | `/api/floorplans/:id` | Admin | Returns the plan, expo, complete booth layout, and status counts. |
| PATCH | `/api/floorplans/:id` | Expo creator | Partially updates `name,description,hallName,floorNumber,width,height`. Existing booths must fit. |
| DELETE | `/api/floorplans/:id` | Expo creator | Removes an unpublished plan with no booths or reservation history and returns 200. |
| PATCH | `/api/floorplans/:id/image` | Expo creator | Upload one multipart `backgroundImage`, up to 5 MiB. Returns the updated plan and URL. |
| DELETE | `/api/floorplans/:id/image` | Expo creator | Clears the background and returns the updated plan. |
| PATCH | `/api/floorplans/:id/publish` | Expo creator | Publishes a plan with a nonempty valid booth layout. |
| PATCH | `/api/floorplans/:id/unpublish` | Expo creator | Unpublishes before the expo starts when there are no active reservations. |
| POST | `/api/booths` | Expo creator | `floorPlanId,boothNumber,type,size,position` with optional `name,description,facilities`. Returns 201. |
| GET | `/api/booths` | Admin | Filter by `expoId,floorPlanId,status,type,search`. Returns paginated booths. |
| GET | `/api/booths/:id` | Admin | Returns booth, floor, expo, current reservation, and allocated company details if present. |
| PATCH | `/api/booths/:id` | Expo creator | Edits booth details. A held booth accepts only name and description edits. |
| DELETE | `/api/booths/:id` | Expo creator | Removes a booth before the expo starts if it has no reservation history. Returns 409 for the final booth on a published floor. Unpublish the floor before removing its final booth. |
| PATCH | `/api/booths/:id/enable` | Expo creator | Changes an eligible `unavailable` booth to `available`. |
| PATCH | `/api/booths/:id/disable` | Expo creator | Changes an `available` booth to `unavailable`. |
| GET | `/api/booths/available/:expoId` | Approved exhibitor | Lists available booths on published floors, with `floorPlanId,type,search` filters and pagination. |
| POST | `/api/reservations` | Approved exhibitor | `boothId` and optional `notes`. Returns 201 with a pending reservation. |
| GET | `/api/reservations/my` | Exhibitor | Own paginated history, optionally filtered by `expoId,status,search`. |
| GET | `/api/reservations/my/:id` | Exhibitor | Own reservation detail. Out-of-scope IDs return 404. |
| PATCH | `/api/reservations/my/:id/cancel` | Exhibitor | `cancellationReason`. Releases own pending reservation before start. |
| GET | `/api/reservations` | Admin | Filters include `expoId,floorPlanId,boothId,exhibitorId,status,allocationType`. |
| GET | `/api/reservations/:id` | Admin | Returns reservation and selected linked details. |
| PATCH | `/api/reservations/:id/approve` | Expo creator | Approves a pending eligible reservation and allocates its booth. |
| PATCH | `/api/reservations/:id/reject` | Expo creator | `rejectionReason`. Rejects a pending reservation and releases its booth if the link matches. |
| PATCH | `/api/reservations/:id/cancel` | Expo creator | `cancellationReason`. Cancels a pending or approved reservation before start. |
| POST | `/api/reservations/allocate` | Expo creator | `boothId,applicationId` and optional `notes`. Returns 201 with an approved manual allocation. |
| GET | `/api/expos/public/:expoId/floorplans` | Public | Returns published plans and booth status counts. |
| GET | `/api/expos/public/:expoId/floorplans/:floorPlanId` | Public | Returns one published floor with complete booth layout and status counts. |
| GET | `/api/expos/public/:expoId/booths` | Public | Returns paginated public booths from published plans. Supports `floorPlanId,type,search` filters. |
| GET | `/api/expos/public/:expoId/booths/:boothId` | Public | Returns one public booth from a published floor in that expo. |
| GET | `/uploads/floorplans/:filename` | Public when visible, otherwise expo creator | Returns the referenced background image or 404 if it is outside the caller's readable scope. |

List queries use `page=1`, `limit=10` (maximum 100), and `sort=newest` or `oldest`. Search is literal and case-insensitive, limited to 100 characters. Reservation search matches notes. Complete floor detail returns every booth, up to 300 per floor. Published plans in draft, completed, cancelled, or ended expos are hidden from public discovery. A pending reservation exposes no company identity. An allocated booth includes a safe company summary only while the exhibitor is active and the exact linked application is approved.

Example create booth request

```json
{
  "floorPlanId": "507f1f77bcf86cd799439011",
  "boothNumber": "A-01",
  "type": "standard",
  "size": { "width": 3, "length": 3, "unit": "meter" },
  "position": { "x": 100, "y": 150, "width": 120, "height": 100 },
  "facilities": ["Electricity", "Table"]
}
```

Example reservation response, with IDs shortened for readability

```json
{
  "success": true,
  "message": "Booth reservation submitted successfully",
  "data": {
    "reservation": {
      "id": "RESERVATION_ID",
      "booth": "BOOTH_ID",
      "expo": "EXPO_ID",
      "status": "pending",
      "allocationType": "self"
    }
  }
}
```

Expect 400 for invalid input or geometry outside the floor, 401 for missing authentication, 403 for a forbidden role, origin or owner, and 404 for missing or invisible resources. Duplicates, overlap, blocked dependencies, and invalid state transitions return 409. Uploads can return 413 for size or 415 for a non-multipart request. Transactional writes require the existing replica set and return 503 on standalone MongoDB. Pending reservations remain until reviewed or cancelled.

## Module 08 Schedule and speaker management

Admin routes require the current session cookie. Admin mutations also require the configured client origin. All admins can manage reusable speaker profiles and read the admin schedule. The expo creator controls session writes for that expo. Public routes require a published expo whose end date is still in the future.

| Method | Full path | Input and behavior |
| --- | --- | --- |
| POST | `/api/speakers` | 201. Provide `name`, `designation`, `biography`, and optional `organization`, `expertise`, `email`, `phone`, `website`, `linkedin`. |
| GET | `/api/speakers` | List speakers with private contacts for admins. Supports `search`, `expertise`, `isActive`, `page`, `limit`, `sort`. |
| GET | `/api/speakers/:id` | Admin speaker details. |
| PATCH | `/api/speakers/:id` | Partial update using the create fields. Send at least one field. Use JSON `null` to clear optional text and `[]` to clear expertise. |
| DELETE | `/api/speakers/:id` | Remove only if no session references the speaker. |
| PATCH | `/api/speakers/:id/status` | Send `{"isActive":false}` or `true`. Upcoming or ongoing published sessions in draft or published expos block deactivation. |
| PATCH | `/api/speakers/:id/image` | Replace the image. Multipart file field `profileImage`, one JPEG, PNG or WebP, up to 2 MiB. |
| DELETE | `/api/speakers/:id/image` | Clear the image. |
| GET / HEAD | `/uploads/speakers/:filename` | Serve the referenced image to an admin or when an active speaker appears in the public agenda for a visible expo. Returns 404 when the image is outside the caller's readable scope. |
| POST | `/api/sessions` | 201, creates a draft. Send `expoId`, `title`, `description`, `sessionType`, `venue`, `startTime`, `endTime`, `capacity`. Optional `speakerIds`, `floorPlanId`, `registrationRequired`. |
| GET | `/api/sessions` | All states. Supports `expoId`, `speakerId`, `floorPlanId`, `sessionType`, `status`, `search`, `fromDate`, `toDate`, `page`, `limit`, `sort`. The inclusive date range compares session start times. |
| GET | `/api/sessions/:id` | Admin detail with expo summary, assigned speakers, optional floor, and lifecycle audit fields. |
| PATCH | `/api/sessions/:id` | Partial update to session creation fields except `expoId` and `speakerIds`. Use `floorPlanId: null` to clear the link. During a published session only title and description can change. |
| DELETE | `/api/sessions/:id` | Permanently remove a draft session. |
| PATCH | `/api/sessions/:id/speakers` | Replace the complete `speakerIds` array. Up to ten distinct active speaker IDs. |
| PATCH | `/api/sessions/:id/publish` | Publish a future draft in an eligible expo. Assign a speaker first except for networking sessions. |
| PATCH | `/api/sessions/:id/unpublish` | Return a future published session to draft and clear `publishedAt`. |
| PATCH | `/api/sessions/:id/cancel` | Cancel a published session. Send `cancellationReason` with 2–1,000 characters. Retains history and releases the time slot. |
| PATCH | `/api/sessions/:id/complete` | Complete an ended published session in a non-cancelled expo. |
| GET | `/api/expos/:expoId/schedule` | Admin agenda including all states. Supports `date`, `sessionType`, `speakerId`, `status`. |
| GET | `/api/expos/public/:expoId/schedule` | Public agenda including published and completed sessions. Supports `date`, `sessionType`, `speakerId`, `timing` (upcoming, ongoing, ended). |
| GET | `/api/expos/public/:expoId/speakers` | Active speakers assigned to upcoming or ongoing published sessions in this expo. Supports `search`, `expertise`, `page`, `limit`, `sort`. |
| GET | `/api/expos/public/:expoId/speakers/:speakerId` | The eligible speaker and their active sessions in this expo. |
| GET | `/api/expos/public/:expoId/sessions` | Upcoming or ongoing published sessions. Supports `date`, `sessionType`, `speakerId`, `timing` (upcoming, ongoing), `search`, `page`, `limit`, `sort`. |
| GET | `/api/expos/public/:expoId/sessions/:sessionId` | One eligible session in this expo. |

For example, submit this payload to `POST /api/sessions` using a valid fixture expo and speaker ID with dates inside the expo window.

```json
{
  "expoId": "64a7c27b2db685461df31001",
  "title": "Introduction to MERN",
  "description": "Build a small Express API with MongoDB.",
  "sessionType": "workshop",
  "speakerIds": ["64a7c27b2db685461df31002"],
  "venue": "Hall A, Room 1",
  "startTime": "2027-06-15T10:00:00+05:00",
  "endTime": "2027-06-15T11:30:00+05:00",
  "capacity": 100,
  "registrationRequired": true
}
```

An empty agenda for a visible expo returns HTTP 200.

```json
{
  "success": true,
  "message": "Expo schedule retrieved",
  "data": {
    "expoId": "64a7c27b2db685461df31001",
    "timezone": "Asia/Karachi",
    "schedule": []
  }
}
```

Other success responses are HTTP 200 unless marked 201 above. A single session or speaker appears at `data.session` or `data.speaker`. Lists use `data.sessions` or `data.speakers` plus `data.pagination` with `currentPage`, `totalPages`, `limit` and the filtered total (`totalSessions` or `totalSpeakers`). Deletes return an empty `data` object. The default page is 1 and the default limit is 10, up to 100. Speaker sorts are `newest`, `oldest`, `nameAsc`, `nameDesc` (admin default newest, public default name ascending). Session sorts are `newest`, `oldest`, `startTimeAsc`, `startTimeDesc` (default start ascending). Search matches plain text. Expertise matches one tag without regard to case.

Session types are `seminar`, `workshop`, `keynote`, `presentation`, `panel`, `networking`, and `other`. Capacity is a positive integer up to 100,000 and describes the configured maximum. Registration and remaining seats are tracked in a later module. `registrationRequired` defaults to true. Speaker email and phone appear only in the admin speaker API. Public views omit speaker audit fields and unpublished floor details. The session's venue text remains available.

Dates use ISO 8601 timestamps with `Z` or an explicit UTC offset. Pass an IANA `timezone` on Expo create or update, such as `Asia/Karachi`. Existing records default to UTC. The agenda contains `{ date, sessions }` groups in ascending local start date and start time order. A `date=YYYY-MM-DD` filter includes sessions overlapping that local day, including overnight sessions. Each session remains grouped under its local start date. The agenda returns every matching session, with a creation cap of 300 sessions per expo.

Expect 400 for invalid input or filters, 401 for missing auth on admin routes, 403 for a disallowed role, origin or owner, 404 for missing or inaccessible records, and 409 for conflicting schedules, dependencies or lifecycle state. Image uploads can return 413 for size or 415 for a non-multipart request. Transactional writes require the existing replica set and return 503 on standalone MongoDB.

## Module 09 Attendee and event registration

Protected requests use the session cookie. State-changing requests also require the configured client origin. The attendee's identity comes from that cookie. Any admin can read administrative registrations and summary counts. The expo creator alone can adjust Expo settings or cancel an attendee's registration.

| Method | Full path | Access | Behavior |
| --- | --- | --- | --- |
| POST | `/api/attendees/profile` | Attendee | 201 with `data.profile`. Creates one optional attendee profile for the caller. |
| GET | `/api/attendees/profile` | Attendee | Own profile and safe User fields. 404 if absent. |
| PATCH | `/api/attendees/profile` | Attendee | Partial update with at least one attendee field. |
| POST | `/api/expos/:expoId/register` | Attendee | 201 with `data.registration` and `data.emailStatus`. Requires the visit fields below. |
| POST | `/api/expos/:expoId/check-in` | Expo creator admin | 200 with `data.registration` and its check-in timestamp. |
| GET | `/api/expos/:expoId/my-registration` | Attendee | `data.isRegistered` and the active `data.registration` or `null`. Expo must be public or have the caller's registration history. |
| GET | `/api/event-registrations/my` | Attendee | Own records, including cancelled ones and records for closed expos. |
| GET | `/api/event-registrations/my/:registrationId` | Attendee | Own record plus basic Expo details. |
| PATCH | `/api/event-registrations/my/:registrationId/cancel` | Attendee | Cancel the caller's active registration. Optional `reason`. |
| GET | `/api/expos/:expoId/registrations` | Admin | Expo registration list with safe attendee details. |
| GET | `/api/event-registrations/:registrationId` | Admin | One registration with safe attendee and Expo details. |
| PATCH | `/api/event-registrations/:registrationId/cancel` | Expo creator | Cancel an active registration. Requires `reason`. |
| GET | `/api/expos/public/:expoId/registration-availability` | Public | Availability for a published expo that has yet to end. |
| GET | `/api/expos/:expoId/registration-summary` | Admin | Historical total, active count, cancelled count, configured capacity and remaining slots. |

An attendee profile accepts optional `organization` (120 characters), `jobTitle` (100), `bio` (500), and `interests` (up to ten distinct entries of 1–50 characters, compared case-insensitively). Text is trimmed. Use `null` to clear optional text and `[]` to clear the interests. Keep using the account endpoints for name, phone, profile image and password.

For example, the expo creator can send this JSON to the existing `PATCH /api/expos/:id` route.

```json
{
  "attendeeCapacity": 50,
  "attendeeRegistrationOpen": true
}
```

Capacity accepts a positive safe integer or `null` for unlimited. The manual gate defaults to true on existing and new expos. The shared `registrationDeadline`, when set, applies to attendee registrations and exhibitor applications. New attendee registrations close at the earlier of that deadline and the Expo start. Only published expos accept registrations. The public availability response can look like this.

```json
{
  "success": true,
  "message": "Registration availability retrieved",
  "data": {
    "registrationOpen": true,
    "capacity": 50,
    "remainingSlots": 12,
    "registrationDeadline": null
  }
}
```

`registrationOpen` is false when the gate, deadline, start time, or a full expo prevents new registrations. A finite `remainingSlots` reports unused capacity even when registration is closed. Unlimited capacity returns `null` for capacity and remaining slots. The write checks the current rules again in a transaction. Public availability contains no attendee identities.

Cancel an active registration before a published expo starts. Send `{"reason":"Travel plans changed."}` for an optional attendee reason or a required creator reason of 2–500 characters. Cancellation preserves the original record and releases its slot. Registering again creates a new ID. If the Expo itself is cancelled, the registration record can still say `registered`. Read its Expo status to distinguish a preserved booking from event availability. Active records of deactivated accounts still occupy capacity. Attendees can see their own cancellation reason. Organizer notes and canceller IDs are visible through admin operations.

List responses return `data.registrations` and `data.pagination`, with filtered `totalRegistrations`. Use `page` (default 1), `limit` (default 10, max 100), `status` (`registered` or `cancelled`), and `sort` (`newest` default or `oldest`). Ties use the registration ID. The attendee list supports `timing` (`upcoming`, `ongoing`, `ended`) and literal `search` on expo title, city, or venue. The admin list searches attendee name, email, or optional organization. Admin attendee details contain only account ID, name, email, and organization.

Success returns HTTP 200 except for the two create endpoints. Expect 400 for invalid IDs, options, or protected fields, 401 for missing or inactive login, 403 for a forbidden role, origin or creator-only action, 404 for missing or inaccessible records, and 409 for duplicates, eligibility, capacity or lifecycle conflicts. Transactional registration and cancellation require a replica set and return 503 on standalone MongoDB.

Cancelling an Expo registration now also cancels its active session bookings in the same transaction. The new session booking endpoint requires the ID of an eligible Expo registration internally and derives it from the caller's account.

## Module 10 Session registration and bookmarks

Attendee and admin routes use the session cookie. Mutations also require the configured client Origin. HTTP 201 is used for new bookings and bookmarks. Other successful requests return 200.

| Method | Path | Access | Behavior |
| --- | --- | --- | --- |
| POST | `/api/sessions/:sessionId/register` | Attendee | Empty body. Book a future published session with an active Expo booking. |
| GET | `/api/sessions/:sessionId/my-registration` | Attendee | `isRegistered` and the active record or null. Requires public visibility or caller-owned history. |
| GET | `/api/session-registrations/my` | Attendee | Paginated own registration history. |
| GET | `/api/session-registrations/my/:registrationId` | Attendee | Own record and safe Session, Expo and speaker information. |
| PATCH | `/api/session-registrations/my/:registrationId/cancel` | Attendee | Cancel before the session starts. Optional `reason`. |
| GET | `/api/sessions/:sessionId/registrations` | Admin | Paginated registrations for one session. |
| GET | `/api/session-registrations/:registrationId` | Admin | Booking details and selected attendee information. |
| PATCH | `/api/session-registrations/:registrationId/cancel` | Expo creator | Cancel before the session starts. Required `reason`. |
| GET | `/api/sessions/:sessionId/registration-summary` | Admin | `capacity`, `totalRegistrations`, `activeRegistrations`, `cancelledRegistrations`, `remainingSeats`. Total counts records, including past bookings. |
| GET | `/api/expos/public/:expoId/sessions/:sessionId/registration-availability` | Public | Scoped to a visible Expo and its published, unended Session. |
| POST | `/api/bookmarks` | Attendee | Save a public Expo or Session. |
| GET | `/api/bookmarks/my` | Attendee | Paginated own saved items. |
| GET | `/api/bookmarks/status` | Attendee | `isBookmarked` and `bookmarkId` or null for the given target. |
| DELETE | `/api/bookmarks/:bookmarkId` | Attendee | Delete own bookmark, including unavailable targets. |
| GET | `/api/attendees/my-schedule` | Attendee | Active registered activities grouped by date. |

Bookings include `id`, `session`, `expo`, `attendee`, `eventRegistration`, `status`, `registeredAt` and `cancelledAt`. Reads include safe Session and Expo details. Admin reads include attendee name and email. Admin operations can see the recorded canceller and reason. Attendees can read their own cancellation reasons and public speaker fields.

A Session must be published, future, inside a public Expo, and require registration. The attendee needs their own active Expo registration. A full session, duplicate active booking, or overlapping active booking in any visible Expo returns 409. Adjacent sessions can share a boundary. Completion and cancellation are lifecycle states. Upcoming, ongoing and ended are derived from stored times.

Cancellation matches an active booking. Reasons, when supplied, are trimmed strings of 2–500 characters. A new eligible booking after cancellation gets a separate ID. Cancelling the Session or its attendee's Expo registration cancels related active session bookings atomically. Cancelling the whole Expo hides public and personal activities while preserving recorded statuses. Historical records show the Expo's status. Account deactivation preserves existing bookings and their seats.

For example, public availability for a four-seat session with one confirmed booking returns this data.

```json
{
  "success": true,
  "message": "Session availability retrieved",
  "data": {
    "registrationRequired": true,
    "registrationOpen": true,
    "capacity": 4,
    "registeredCount": 1,
    "remainingSeats": 3
  }
}
```

For an open-access session, `registrationRequired` and `registrationOpen` are false and the reserved-seat counts are null. Capacity still reports the configured physical limit. A session can remain publicly visible while ongoing, and its registration stays closed. Counts are informational. The write transaction makes the booking decision.

Bookmark creation takes `bookmarkType` and `expoId`, plus `sessionId` only when bookmarking a Session. The status endpoint uses the same fields as query parameters. For example, use `{"bookmarkType":"expo","expoId":"64a7c27b2db685461df31001"}` for an Expo. Creation rechecks the active account inside the replica-set transaction. Saving or removing a bookmark does not change any registrations. Unavailable entries return `id`, type, target IDs, creation time and `available:false`, with resource details omitted.

Lists use page 1, limit 10 and a maximum limit of 100, with filtered counts and stable ID tie-breakers. The attendee booking list accepts `expoId`, `status`, `timing` (upcoming, ongoing, ended), `search` (title or venue) and `sort` (newest, oldest, startTimeAsc, startTimeDesc). Admin booking lists accept `status`, `search` (attendee name or email) and newest or oldest sort. Bookmark lists take `expoId`, `bookmarkType`, newest or oldest sort, and search on currently visible resource titles. The status filter accepts `registered` and `cancelled`.

Personal schedules return `data.timezone` and `data.schedule` with `{ date, sessions }` groups. Pass `expoId` to use that Expo's timezone. Views across expos use UTC. With no `date`, the schedule shows registered activities overlapping the next 90 days. An explicit local `date=YYYY-MM-DD` selects activities overlapping that day. A midnight crossing stays under its local start date. The optional timing filter accepts upcoming or ongoing. Use history for ended activities. Bookmarks appear through the bookmark list.

Expo creators can increase Session capacity or reduce it to at least the active count. Active bookings block unpublication, changes to times, venue or floor, and switching to open access. Registration history blocks draft deletion. Expect 400 for invalid input, 401 for absent or invalid sessions, 403 for role, Origin or creator violations, 404 for missing or inaccessible records, 409 for business conflicts, and 503 for transactional writes on standalone MongoDB.

## Module 11 Real-Time Chat and Communication

All routes require the active account cookie. Writes require the configured `Origin`. Relationship eligibility applies to starts, sends and read receipts. Original active participants keep historical reads after the Expo closes or their relationship ends.

| Method | Full path | Access and result |
| --- | --- | --- |
| POST | `/api/conversations` | Eligible initiator. 201 new or 200 existing `data.conversation`. |
| GET | `/api/conversations/my` | Own conversations and pagination. Supports `expoId`, `conversationType`, `search`, `page`, `limit`, `sort`. |
| GET | `/api/conversations/unread-count` | Own `unreadCount` and `unreadConversations` derived from stored incoming messages. |
| GET | `/api/conversations/:conversationId` | Participant-only detail, including current `canSendMessages`. |
| GET | `/api/conversations/:conversationId/messages` | Participant-only history. Supports `page`, `limit`, `sort` and `search` over literal text. |
| POST | `/api/conversations/:conversationId/messages` | Eligible participant. 201 new or 200 exact retry with `data.message`. |
| PATCH | `/api/conversations/:conversationId/read` | Eligible participant. Supply `lastReadMessageId` from the same conversation. |
| GET | `/api/expos/:expoId/my-neighbors` | Approved exhibitor holding an allocated booth. Lists current eligible neighbors and an existing conversation ID where available. |

Create a conversation with `expoId` and `conversationType`. Use `exhibitorId` to reference the existing Exhibitor profile where needed. The server determines the two participants.

| Type | Who can start and reply |
| --- | --- |
| `attendee_exhibitor` | An attendee with an active Expo registration can start using an approved, active exhibitor's profile ID. That exhibitor can reply. |
| `exhibitor_organizer` | A pending or approved exhibitor can start with the Expo creator by omitting `exhibitorId`. The Expo creator can start by providing that exhibitor's profile ID. |
| `exhibitor_exhibitor` | Either approved, active exhibitor can start using the neighbor's profile ID. Their allocated booths must share an edge of positive length on the same published floor. |

New communication requires a published, unended Expo. Rejected and withdrawn applicants retain read-only history. Other administrators have no private access. Conversation responses include safe participant labels, last-message preview and timestamp, unread count and current `canSendMessages`. Conversation lists sort by recent activity with the creation time used before the first message. Search matches the Expo title or other participant's name. The default page is 1 and limit is 10, up to 100. Sort supports `newest` and `oldest`.

Send a message with the following fields. Keep the same UUID when retrying the same trimmed text.

```json
{
  "content": "What time is your demo?",
  "clientMessageId": "8d7a25b2-b2e6-4a3b-9c2e-8ba22979f051"
}
```

Content is trimmed plain text with 1–2,000 Unicode code points. Messages return the authenticated sender ID, content, client ID, creation time and `readAt`. The history includes the sender's safe name and uses newest-first order by timestamp and ID, 30 per page by default and up to 100. Duplicate retries do not broadcast again. Reusing an ID for different content returns 409. The read update marks only incoming unread messages through the supplied anchor. Repeated receipts preserve original timestamps and return `readAt: null` if the write changed no messages.

Expect 400 for invalid input, 401 for absent or invalid authentication, 403 for Origin or eligibility denial, 404 for inaccessible resources or a message outside the requested thread, 409 for a conflicting retry, 429 for rate limits, and 503 for chat transactions on standalone MongoDB. [Socket.IO events and testing guide](SOCKET_IO_DOCUMENTATION.md)

## Module 12 Notifications and live updates

| Method | Path | Purpose | Access | Body | Success | Validation and conditions |
| --- | --- | --- | --- | --- | --- | --- |
| GET | `/api/notifications/my` | List own inbox | User | — | 200 `{notifications,pagination}` | `page`, `limit` (20 by default, max 100), `type`, `isRead=true\|false`, `expoId`, `sort=newest\|oldest`, and optional literal text `search`. |
| GET | `/api/notifications/unread-count` | Count own unread notices | User | — | 200 `{unreadCount}` | Excludes dismissed notices. |
| GET | `/api/notifications/preferences` | Read own preferences | User | — | 200 `{preferences}` | Includes defaults for existing accounts. |
| PATCH | `/api/notifications/preferences` | Update own preferences | User | At least one accepted Boolean field | 200 `{preferences}` | Omitted fields keep their current values. |
| GET | `/api/notifications/:notificationId` | View own notice | User | — | 200 `{notification}` | Another recipient's, missing and dismissed IDs return 404. |
| PATCH | `/api/notifications/:notificationId/read` | Mark one own notice read | User | — | 200 `{notification,unreadCount}` | Repeating the request keeps the original `readAt`. |
| PATCH | `/api/notifications/read-all` | Mark all own unread notices read | User | — | 200 `{updatedCount,unreadCount,readAt}` | A repeat with no new notices returns `updatedCount: 0`. |
| DELETE | `/api/notifications/:notificationId` | Dismiss own notice | User | — | 200 `{notificationId,unreadCount}` | Keeps the internal record and key and removes it from the inbox and count. |

The inbox uses the standard response envelope, `Cache-Control: no-store`, and the existing trusted-origin check for writes. A notification includes `id`, `type`, `title`, `message`, `sender`, `expo`, `relatedType`, `relatedId`, `isRead`, `readAt`, and `createdAt`. IDs use the project's string ID convention. The read time and absent references are `null`. The list returns `currentPage`, `totalPages`, `totalNotifications`, and `limit` in `pagination`. Open a referenced record through its own route, which applies current resource permissions.

The four preferences default to `eventReminders: true`, `sessionReminders: true`, `bookmarkReminders: false`, and `chatNotifications: true`. The first three control attendee reminders. Bookmark opt-in also includes cancellation alerts for bookmark-only attendees. Chat notices are optional and message delivery follows the conversation rules. Essential notices are always generated for active eligible recipients.

The [Socket.IO contract](SOCKET_IO_DOCUMENTATION.md#module-12-notifications-and-public-expo-updates) defines subscriptions, event names, and payloads. Notification operations describes preferences, scheduler settings and recovery.

## Module 13 Analytics and reporting

| Method | Full path | Access and result |
| --- | --- | --- |
| GET | `/api/dashboard/admin` | Admin. Platform account, profile and speaker totals with owner-scoped Expo business activity. |
| GET | `/api/dashboard/exhibitor` | Exhibitor. Personal company, applications, reservations, allocation and unread counts. |
| GET | `/api/dashboard/attendee` | Attendee. Personal bookings, bookmarks, unread counts, next Expo and next Session. |
| GET | `/api/analytics/expos/:expoId/overview` | Creator. Combined Expo analytics and period. |
| GET | `/api/analytics/expos/:expoId/attendees` | Creator. Registration statuses, capacity and registration/cancellation trends. |
| GET | `/api/analytics/expos/:expoId/exhibitors` | Creator. Applications, industry distribution, current eligibility and allocations. |
| GET | `/api/analytics/expos/:expoId/booths` | Creator. Booth state, reservations and floor occupancy. |
| GET | `/api/analytics/expos/:expoId/sessions` | Creator. Session states, booking trends, popularity, bookmarks and capacity use. |
| GET | `/api/analytics/expos/:expoId/engagement` | Creator. Distinct eligible attendees and selected-period interaction measures. |
| GET | `/api/analytics/expos/:expoId/booth-traffic` | Creator. Digital views, distinct visitors, trends and rankings. |
| GET | `/api/analytics/expos/:expoId/export` | Creator. CSV attachment. Required `reportType` is one of the seven JSON report types above. |
| GET | `/api/analytics/exhibitor/expos/:expoId` | Exhibitor with own application. Own application, allocation, digital attribution and conversation count. |
| GET | `/api/analytics/consent` | Attendee. Own `allowed` setting and `retentionDays`. |
| PATCH | `/api/analytics/consent` | Attendee. Body is `{allowed: Boolean}`. False removes own captured views. |
| POST | `/api/analytics/events` | Registered consenting attendee. Body is `{eventType:"booth_view",expoId,boothId}`. 201 recorded or 200 duplicate. |

Period-aware routes accept paired calendar dates `fromDate` and `toDate` and optional `groupBy=day`. Both date labels are included. UTC timestamp comparison uses an exclusive end at the following local midnight. The default covers 30 calendar dates including today. The maximum is 366 dates. Both creator and exhibitor Expo reports use the Expo timezone. Period-aware role dashboards use UTC. Current inventory and statuses are independent of the date range.

`sessions` and `overview` accept `sort=registered|bookmarked|utilization|start`. Rankings in those reports and `booth-traffic` accept `limit=1..50` and default to 10. Export applies the same options to the corresponding reports. JSON uses the standard envelope and CSV uses `text/csv` with an attachment name. The analytics documentation defines all metrics, privacy, retention and live frontend signals.

## Module 14 Feedback and support

All routes require a valid session. Writes require the configured client Origin. Feedback records, support details and replies are private and returned with `Cache-Control: no-store`. IDs are MongoDB ObjectIds. Listed fields are the accepted body or query fields. The standard envelope applies.

| Method and path | Access | Body or query | Success `data` |
| --- | --- | --- | --- |
| POST `/api/feedback` | Eligible attendee or exhibitor | `feedbackType,expoId,rating,comment?,sessionId?,exhibitorId?` | 201 `feedback` |
| GET `/api/feedback/my` | Attendee or exhibitor | List options and feedback filters | 200 `feedback,pagination` |
| GET `/api/feedback/my/:feedbackId` | Author | — | 200 `feedback` |
| PATCH `/api/feedback/my/:feedbackId` | Author | `rating?,comment?` with at least one field | 200 `feedback` |
| PATCH `/api/feedback/my/:feedbackId/withdraw` | Author | — | 200 `feedback` |
| GET `/api/feedback/eligibility` | Attendee or exhibitor | `feedbackType,expoId,sessionId?,exhibitorId?` | 200 eligibility |
| GET `/api/feedback/summary` | Creator, eligible participant or approved exhibitor for their own profile | Same target query | 200 `totalRatings,averageRating,ratingDistribution` |
| GET `/api/feedback` | Admin, owned Expos only | List options, feedback filters and paired dates | 200 `feedback,pagination` |
| GET `/api/feedback/:feedbackId` | Expo creator | — | 200 `feedback` |
| PATCH `/api/feedback/:feedbackId/hide` | Expo creator | `reason` | 200 `feedback` |
| PATCH `/api/feedback/:feedbackId/restore` | Expo creator | — | 200 `feedback` |
| POST `/api/support/tickets` | Attendee or exhibitor | `category,subject,description,expoId?` | 201 `ticket` |
| GET `/api/support/tickets/my` | Ticket creator | List options and ticket filters | 200 `tickets,pagination` |
| GET `/api/support/tickets/my/:ticketId` | Ticket creator | — | 200 `ticket` |
| GET `/api/support/tickets` | Admin, general and owned Expos | List options, ticket filters and `assignedTo?` | 200 `tickets,pagination` |
| GET `/api/support/tickets/:ticketId` | Responsible admin | — | 200 `ticket` |
| GET `/api/support/tickets/:ticketId/replies` | Ticket creator or responsible admin | List options | 200 `replies,pagination` |
| POST `/api/support/tickets/:ticketId/replies` | Ticket creator or responsible admin | `message` | 201 `reply` |
| PATCH `/api/support/tickets/:ticketId/priority` | Responsible admin | `priority` | 200 `ticket` |
| PATCH `/api/support/tickets/:ticketId/assign` | Responsible admin | `adminId` | 200 `ticket` |
| PATCH `/api/support/tickets/:ticketId/status` | Responsible admin | `status` in `in_progress,resolved`, `resolutionNote` required to resolve | 200 `ticket` |
| PATCH `/api/support/tickets/:ticketId/reopen` | Ticket creator or responsible admin | — | 200 `ticket` |
| PATCH `/api/support/tickets/:ticketId/close` | Ticket creator or responsible admin | — | 200 `ticket` |
| GET `/api/analytics/expos/:expoId/feedback` | Expo creator | Period options | 200 feedback snapshot, summaries and trend |
| GET `/api/analytics/support` | Admin, general and owned Expos | Period options, `expoId?` | 200 ticket snapshot and trend |

Lists accept `page,limit,sort,search`. Feedback filters are `expoId,feedbackType,status,rating`. Ticket filters are `expoId,category,status,priority`. Reply history defaults to oldest first. The required target ID depends on `feedbackType`. Use `sessionId` only for Session feedback or `exhibitorId` only for exhibitor feedback. Dates use paired `fromDate,toDate` in ISO calendar format. The two analytics routes also accept `groupBy=day`. For statuses, rate limits, and example bodies see feedback and support.

## Module 15 operational verification

Module 15 keeps the business route inventory and authorization contracts. Startup requires an HTTPS frontend origin in production. Morgan logs method, status and duration without route paths, request content or cookies. See the audit report and production checklist.


## Expo entry passes

Owner-requested extension after the original local acceptance, 13 December 2026. Both writes require the authenticated cookie and matching Origin. The Expo registration body requires a phone string (7–15 digits, optional leading +), purpose (`networking`, `learning`, `business`, `research` or `other`) and Boolean `acceptTerms` set to true. Optional strings are `organization` (120 characters) and `jobTitle` (100). Identity comes from the signed-in account. Do not send name, email, country or city. The existing registration deadline, capacity and uniqueness rules still apply.

After the transaction, the server attempts a confirmation email with venue, times, number, inline QR image, PDF pass and signed-in pass link. The image and PDF contain the same signed registration number and require no login. Keep them private. The gate checks current validity and one-time use online. `emailStatus` is `sent` for SMTP acceptance, `unavailable` without configuration or `failed` on failure. Email failure does not reverse the registration. If a request times out, check My registrations before retrying.

Keep the installed client dependencies alongside the server for pass generation. The PNG conversion uses the SVG run format of the locked qrcode.react version. Run the registration mail test before upgrading it. PDF fields unsupported by the built-in font refer to the confirmation email, which retains the original text.

The attendee's own detail and the creator's registration detail include `attendeeName`, `registrationNumber`, `visit` and `checkedInAt`. Other admins retain the limited registration view. The QR encodes the signed number only. Keep this number and its PDF private. Existing registrations can also display a pass. The server derives the signing key from JWT_SECRET with a separate context. Rotating that secret invalidates printed codes. Reopen the pass after signing in again.

Submit only `registrationNumber` to the check-in endpoint after reviewing the attendee. Format is ES followed by the 24-hex registration ID and 16-hex signature, separated by hyphens. The server rejects malformed or mismatched codes (400), missing authentication (401), invalid Origin or insufficient permissions (403), nonexistent Expo (404), and non-running, used, inactive or cancelled entries (409). Concurrent admissions for the same pass cannot both succeed.
