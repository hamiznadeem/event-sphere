# EventSphere architecture

The integrated application uses one Express process, MongoDB replica-set transactions, a React/Vite frontend, Socket.IO and scheduled reminder jobs. The frontend implements all 59 approved paths, with protected dashboards and scoped live refresh. [Technical handover](FINAL_PROJECT_CONTEXT.md) · [Requirements traceability](FINAL_REQUIREMENTS_TRACEABILITY.md)

## Component relationships

```mermaid
flowchart LR
    Browser[Browser running React] -->|HTTPS REST| API[Express routes and controllers]
    Browser <-->|Socket.IO| Live[Scoped realtime handlers]
    API --> Services[Business services when needed]
    Live --> Services
    API --> Models[Mongoose models]
    Services --> Models
    Models --> DB[(MongoDB)]
    Services --> Storage[Private upload storage]
    Services --> Mail[SMTP password reset]
    Jobs[Reminder and recovery jobs] --> Services
```

### Browser and server

React Router renders public, authentication, and role-specific pages. Pages use reusable components and call Axios service functions. An authentication context loads the current user and holds public account state. Keep other feature data local to its page or layout unless several branches need it. A socket connection uses the current session and joins rooms only when authorized. Revalidate changed data through REST and after reconnect.

Express receives a request, authenticates and checks access, validates the inputs, and delegates to the controller. The controller performs simple Mongoose queries directly and uses a service for shared rules, atomic updates, or external work. Error middleware maps validation, authorization, conflicts, and unexpected failures to one response shape. Owner filtering applies in the read or write query wherever practical. Socket handlers call the same permission and write logic as the REST routes.

MongoDB stores source records and indexed relationships. Use bounded embedded objects for short lists such as booth coordinates and profile metadata. Keep independently queried data such as speakers, sessions, registrations, booths, and messages in their own collections. See the [database schema](DATABASE_SCHEMA.md).

## Current backend folders

```text
server/
  src/
    config/{auth,db,mail,reminders}.js
    constants/{applicationStatus,boothStatus,chatTypes,eventRegistrationStatus,expoStatus,notificationTypes,roles,sessionStatus}.js
    controllers/{analyticsController,applicationController,attendeeController,authController,bookmarkController,boothController,conversationController,dashboardController,eventRegistrationController,exhibitorController,exhibitorCatalogController,exhibitorDirectoryController,exhibitorDocumentController,expoController,expoBannerController,floorPlanController,healthController,messageController,notificationController,publicLayoutController,reservationController,scheduleController,sessionController,sessionRegistrationController,speakerController,userController}.js
    middleware/{authMiddleware,errorMiddleware,notFoundMiddleware,roleMiddleware,uploadMiddleware,validateMiddleware}.js
    models/{AnalyticsEvent,Attendee,Bookmark,Booth,BoothReservation,Conversation,EventRegistration,Exhibitor,Expo,ExpoApplication,FloorPlan,Message,Notification,Session,SessionRegistration,Speaker,User}.js
    routes/{analyticsRoutes,applicationRoutes,attendeeRoutes,authRoutes,bookmarkRoutes,boothRoutes,conversationRoutes,dashboardRoutes,eventRegistrationRoutes,exhibitorRoutes,expoRoutes,floorPlanRoutes,healthRoutes,notificationRoutes,reservationRoutes,sessionRegistrationRoutes,sessionRoutes,speakerRoutes,userRoutes}.js
    services/{analyticsService,analyticsTracking,applicationWrites,chatEligibility,chatLimits,chatService,dashboardService,emailService,eventRegistrationWrites,layoutWrites,notificationService,reservationWrites,scheduleWrites,sessionRegistrationWrites}.js
    sockets/{index,socketAuth,analyticsSocket,chatSocket,notificationSocket}.js
    jobs/reminderJob.js
    utils/{analyticsDates,generateToken,imageFiles,layoutQueries,reportExport,scheduleDates}.js
    validators/{analyticsValidator,applicationValidator,attendeeValidator,authValidator,bookmarkValidator,boothValidator,chatValidator,eventRegistrationValidator,exhibitorValidator,expoValidator,floorPlanValidator,notificationValidator,reservationValidator,sessionRegistrationValidator,sessionValidator,speakerValidator,userValidator}.js
    app.js
    server.js
  scripts/seedAdmin.js
  tests/{analytics,application,attendee,auth,backendAudit,bookmark,booth,conversation,eventRegistration,eventRegistrationConcurrency,exhibitor,expo,expoBanner,floorPlan,health,message,notification,personalSchedule,rateLimit,reminder,reservation,schedule,scheduleConcurrency,seedAdmin,session,sessionRegistration,sessionRegistrationConcurrency,socket,speaker,user}.test.js
  tests/fixtures/{chatFixtures,eventRegistrationFixtures,exhibitorFixtures,expoFixtures,images,layoutFixtures,liveServer,scheduleFixtures,sessionBookingFixtures}.js
  uploads/{expos,floorplans,profiles,speakers}/
  uploads/exhibitors/{documents,logos,products}/  (created at startup and ignored by Git)
  .env
  .env.example
  eslint.config.js
  package.json
  package-lock.json
```

`server.js` loads configuration, prepares upload directories, connects to MongoDB, and initializes model indexes before opening the shared HTTP and Socket.IO server and starting the optional reminder scheduler. Shutdown closes sockets and the listener, stops the scheduler and waits for its active work, and disconnects MongoDB. `app.js` configures middleware and routes and exports the app for Supertest.

Module 12 stores personal notices through `notificationService.js` in the transaction used by the source controller or write service. After commit, the HTTP or chat socket caller passes saved records to `notificationSocket.js`. The socket service uses the authenticated private user room for those records and verifies public Expo and floor visibility before sending refresh hints. `reminderJob.js` scans indexed upcoming windows in batches and rechecks each recipient and occurrence with the same transaction coordination used by registrations and schedule edits. See the Module 12 walkthrough.

Module 13 builds dashboard and report responses from existing models. `analyticsService.js` handles Expo aggregates and `dashboardService.js` handles role summaries. `analyticsTracking.js` coordinates consent and recording through the existing Expo and User writes. AnalyticsEvent stores eligible digital views and expiry dates. Export reuses the JSON report calculations. `analyticsSocket.js` sends refresh hints to the current Expo creator after relevant commits. See the analytics contracts and metric definitions.

For `GET /api/health`, Express runs the middleware, matches the route, and calls the health controller. The controller checks Mongoose's connection state and sends a bounded MongoDB ping before returning HTTP 200. It returns HTTP 503 when the database is unavailable. Requests with no matching route reach the 404 middleware. Parsing and request errors go to the centralized error middleware.

For auth writes, the auth router checks the configured client origin and validates the incoming fields. The controller calls the User model to create or update accounts. Login compares a bcrypt hash and signs an expiring JWT for an HttpOnly cookie. On protected routes, `protect` loads the active account and checks its token version. `authorize` checks that account's current role. A password change increments the version, invalidating older tokens. Logout clears the browser cookie.

Password recovery stores a SHA-256 digest and an expiry, then sends the raw reset link through the email service. MongoDB matches the digest and expiry in the password update and removes the digest in the same write. Email is dispatched in the server process after the generic acknowledgment. An SMTP failure clears the undelivered token if it has not been replaced.

Profile routes reuse the authenticated user for ownership and the role check for admin endpoints. The shared Multer middleware reads one bounded image into memory and checks its signature. The controller writes a UUID-named file using `imageFiles.js`, then updates the MongoDB image URL. The database returns the previous URL as part of that write, so each request cleans up the image it actually replaced. A confirmed failed update removes its new file. When MongoDB loses the connection or cannot confirm the write, the server keeps the files because the new URL may already be stored. A removal clears the database URL before deleting the file. Cleanup is confined to the managed filename pattern and folder. If local storage cannot delete a file, the server logs a generic cleanup error and retains the committed database state.

Express exposes generated profile picture URLs publicly from `uploads/profiles`. Keep the disk files and database references in the same backup plan. File signatures verify the expected format's identifying bytes. The upload flow does not decode pixels or re-encode images. Local storage is suitable for a single development server. Deployment across machines or on ephemeral disks needs an approved storage design.

Admin deactivation changes the account status, increments its token version, and clears reset fields in one update. Reactivation preserves the profile and the new version, so a previously issued JWT remains invalid.

`expoRoutes.js` registers public discovery before the admin middleware. Admin reads cover every expo. Before a write, middleware checks the origin, validates the ID, and compares the expo's `createdBy` with the signed-in admin. `expoController.js` uses a field allowlist, the model's date checks, and direct Mongoose queries. Updates and lifecycle actions save against the version read at the start of the write. If the record changed in the meantime, the server returns 409 so the client can reload.

`expoBannerController.js` reuses the image middleware and filesystem functions with a separate directory and a 5 MB limit. A conditional MongoDB update returns the banner it actually replaced. Public banner requests require a matching expo in public discovery. Admins can also preview retained or draft banners. Express serves only generated filenames referenced by an expo. Local banner storage has the same single-server and backup constraints as profile pictures.

`exhibitorRoutes.js` runs the role and owner checks before loading a profile or parsing an upload. Profiles store bounded document, product, and staff arrays. Separate controllers manage company details, the catalog, private attachments, and the public directory. Logos and product images are shared publicly only while the company has an active exhibitor account and approval in a visible expo. The private document directory is available only through authenticated attachment responses. A download checks profile ownership or the relevant creator's permission on the submitted document ID before resolving its generated filename.

`applicationRoutes.js` separates self-service operations from administrative review. The application collection references Expo and Exhibitor. The unique pair index rejects a second record for the same pair. The service uses a MongoDB transaction for submission and approval. Submission writes the versions of the Expo and company records inside the same transaction as the application. This makes a competing unpublish, date change, or document deletion conflict. Approval and withdrawal also match the pending status. File deletion is performed only after the database commit. A failed or uncertain cleanup may leave an orphaned local file.

The complete Module 06 workflow uses a separate [single-node replica set](../README.md#start-a-local-replica-set). Existing Expo actions can run on standalone MongoDB, where submission and approval return 503. Standalone reads and file management remain available.

### Floor plan and reservation consistency

Module 07 uses the same replica set. A floor plan belongs to an expo. A booth belongs to a floor plan and carries its expo ID for filtering and unique booth numbers. A reservation links the booth, floor, expo, exhibitor, and approved application. Physical booth size uses meters. The logical rectangle gives the future map its position, starting at the top left. Rectangle interiors may not overlap. Edges may touch.

`layoutWrites.js` updates the shared Expo version in each layout transaction. A conflicting write to the same expo, such as cancellation or a concurrent booth move, forces safe coordination through MongoDB. Floor publication and final-booth deletion use that same transaction boundary to keep published layouts nonempty. `reservationWrites.js` matches the expected booth and reservation states before changing them together. Partial unique indexes enforce one active reservation per booth and per exhibitor at an expo. Failure rolls back the database changes. The eligibility check also coordinates with account deactivation by updating the exhibitor's User record in the same transaction.

An exhibitor request holds a booth as reserved while awaiting review. Approval allocates it, and manual allocation starts approved. Rejection or cancellation releases the exact linked booth. When the expo or floor is ineligible, a released booth becomes unavailable. Cancelling an expo hides its public layout immediately and retains existing allocations and records. Pending reservations have no automatic expiry.

The guarded background reader reuses the shared image validation and storage helpers. Confirmed failures remove new files, and ambiguous commits retain them for reconciliation. Keep the local files and MongoDB data backed up together. Future modules will use coordinates for neighbor communication and build notifications, analytics, and React rendering from these records.

### Schedule and speaker consistency

The speaker, session and schedule controllers use the existing Express middleware and explicit response fields. The session records refer to one expo, up to ten reusable speakers and an optional floor plan in that expo. One venue name can appear in separate expos. Within an expo, write the same room name consistently because venue checks compare the normalized name. Adjacent time slots are allowed.

`scheduleWrites.js` uses the existing replica-set transaction helper. Updating the same Expo document coordinates room bookings, Expo lifecycle or date changes, and floor changes. Updating the same Speaker document coordinates cross-expo assignments, publication, deactivation and deletion. A conflicting write forces MongoDB to serialize or retry the transaction, then validation uses current state.

Publish future sessions in a draft or published expo. The public routes require a published expo that has yet to end. Unpublishing or cancelling an expo hides its public views while preserving session states. Cancelled expos release speaker conflicts. An expo can complete after its end because all non-cancelled sessions fit inside that window. Floor unpublishing follows the existing layout rules, and public session views omit unpublished floor metadata.

Session times use UTC instants. Agenda grouping uses the expo's IANA timezone through native `Intl.DateTimeFormat`. Active discovery shows upcoming and ongoing sessions. The agenda can additionally show ended or completed sessions while the expo is visible. Only admin views include cancelled and draft sessions. The public schedule and speaker image reader enforce visibility separately.

### Attendee profiles and Expo registration

`Attendee` records hold optional profile fields linked to the existing User. `EventRegistration` uses the User ID directly for ownership, so an attendee can register without a profile. One active record per attendee and expo is enforced by a partial unique index. Each new booking after cancellation gets a separate record.

`eventRegistrationWrites.js` writes to the Expo in the same replica-set transaction as registration or cancellation. This coordinates seat counts, lifecycle operations and manual registration settings across simultaneous requests. It also writes to the active User for attendee mutations, so deactivation or token revocation and a booking cannot independently commit from stale state. The Expo creator's capacity edit uses the active count before saving. Availability reads are informational.

Expo cancellation hides public views and preserves all attendee registration records. Active records block Expo unpublishing and start or end date updates. Any registration history protects Expo deletion. Session bookings use the ID of the active Expo registration. See the [Module 09 API contract](API_DOCUMENTATION.md#module-09-attendee-and-event-registration).

### Session bookings and bookmarks

SessionRegistration connects an attendee and a session to a specific Expo registration. `sessionRegistrationWrites.js` uses the shared Expo write to coordinate seats, Session lifecycle edits and parent cancellation. It then writes the attendee's User record to coordinate the same attendee's bookings across different expos. The service compares strict UTC overlaps and inserts only after verifying the current seat count. A partial unique index enforces one active booking per attendee and Session.

A cancellation changes status instead of deleting the row. Parent EventRegistration cancellation and Session cancellation use the same model operation to mark affected active children cancelled in the parent transaction. Whole-Expo cancellation retains history and excludes those sessions from active discovery, personal schedules and overlap checks. The ongoing public session detail still reports configured capacity through its existing response.

Bookmark records use their own unique index and contain only explicit resource references. Creation coordinates through the Expo document with publication changes and through the User document with account deactivation. On a transaction retry, it checks current visibility again. Bookmark lists reread current public visibility. The personal schedule reads active bookings and groups public session data with the Module 08 timezone helper. A single Expo uses its timezone, and a combined schedule uses UTC. The [Module 10 API contract](API_DOCUMENTATION.md#module-10-session-registration-and-bookmarks) describes its date window.

### Private real-time communication

One-to-one Conversation records belong to an Expo. The eligible attendees and exhibitors, Expo creators and booth neighbors are derived from existing records. The API filters historical messages by membership and checks current eligibility again for new communication. Expo deletion checks conversation history.

`chatService.js` coordinates through the Expo write and sorted User writes in the existing replica-set transaction. A further write to each relied-on application coordinates rejection or withdrawal. The Message and its Conversation preview commit together. The unique client ID index supports durable retries. Read receipts anchor on a stored message timestamp and ID and only update incoming unread rows.

The Socket.IO adapter uses authenticated private user rooms for message and receipt delivery and scoped conversation rooms for typing and presence. It revalidates the cookie during protected actions and delivery. Typing and presence are transient and scoped to a single process. MongoDB holds durable chat history for reconnects. See the [Socket.IO contract](SOCKET_IO_DOCUMENTATION.md).

## Target folders

Create directories when the phase first uses them. Future file names in the roadmap are planning names.

```text
client/
  public/
  src/
    assets/
    components/{common,layout,expo,exhibitor,booth,schedule,attendee,chat,dashboard}/
    layouts/
    pages/{public,auth,admin,exhibitor,attendee}/
    context/
    hooks/
    services/
    routes/
    utils/
    constants/
    App.jsx
    main.jsx
    index.css
server/
  src/
    config/
    models/
    controllers/
    routes/
    middleware/
    validators/
    services/
    sockets/
    jobs/
    utils/
    constants/
    app.js
    server.js
  uploads/
  scripts/
  tests/
docs/
AGENTS.md
README.md
.gitignore
```

The frontend layout components organize page shells and use smaller reusable headers and navigation under `components/layout`. Add future server directories as feature modules need them.

## Dependencies by first expected use

| Phase | Dependencies and use |
| --- | --- |
| Module 02 | Node.js, Express, Mongoose, Dotenv, CORS, Helmet, Morgan, and Express Rate Limit for the server foundation. Nodemon, ESLint, Prettier, and Supertest for development and testing. |
| Module 03 | jsonwebtoken, bcryptjs, cookie-parser, Express Validator, and Nodemailer for accounts, sessions, validation, and reset email. Use Node crypto for reset tokens and the existing Express Rate Limit for auth routes. |
| Module 04 | Multer for profile image multipart requests. Node crypto, filesystem, and path APIs handle local storage. |
| Module 05 | Existing Express, Mongoose, validation, auth, and Multer code supports expo management. Native JavaScript dates handle timestamps. |
| Module 06 | Reuses the same packages. Mongoose transactions coordinate application dependencies on the replica set. |
| Modules 07–08 | Reuse the existing backend stack. Mongoose transactions coordinate reservation and schedule changes, and native `Intl` formats expo-local agendas. |
| F.1 (Module 17) | React 19, Vite 8, JSX, Tailwind CSS v4 (`@tailwindcss/vite`), React Router DOM 7, Axios (`withCredentials: true`), ESLint 10, Prettier 3, and Vitest 5 initialized under `client/`. (`lucide-react`, `recharts`, and `socket.io-client` remain deferred until their feature modules.) |
| F.3 | React Icons and React Hot Toast for shared UI. Context API comes with React. |
| 6.1 | Multer for controlled multipart uploads. |
| 7.1 | React-rendered SVG for booth maps. |
| 10.2 | Socket.IO for server-side chat delivery. Add Socket.IO Client in the frontend stage. |
| 12 | Node-cron for reminder processing. |
| 12.2 frontend | Recharts for dashboards in the frontend stage. |

Confirm compatible versions and package scripts during setup. Track lockfiles and configuration examples at that time. Prefer a Vite proxy in development and one browser origin for the deployed UI, API, and sockets.

## State and reliability decisions

- Session bookings reference the specific active Expo registration. New Expo bookings do not restore previously cancelled session bookings. The future reminder rules can verify this relationship and check the independent bookmark settings.
- Store booth availability in the booth document. A conditional update assigns a booth to one eligible exhibitor, so parallel requests cannot both claim it. Other writes that depend on changing expo or applicant state must preserve the same rules. See the [write rules](DATABASE_SCHEMA.md#write-rules).
- Use UTC for timestamps and an IANA event timezone for display and form conversion. Use versioned updates for concurrent publishing, configuration, or administrative transitions where the current state matters.
- Keep application documents private and return safe public projections for approved exhibitors. Generate map SVG from validated numeric geometry and React text. Use the booth list as a keyboard-accessible alternative.
- Use short-lived JWTs in secure HTTP-only cookies in production. Recheck the active user and token version for protected operations. Check same-origin unsafe requests and socket handshakes. Hash passwords with bcrypt and store only digests of reset tokens.
- Persist chat messages before emitting an event. Refresh on reconnect and use deterministic reminder keys for retries. For bounded audiences, persist notices with the change that creates them using a MongoDB transaction. Only emit after the write commits. Measure fan-out costs before increasing the supported audience.
- Measure digital engagement and registration totals with indexed queries. Baseline dashboards avoid publishing personally identifiable data. Apply consent checks to nonessential event capture.

## Development and deployment configuration

The server validates the HTTP port, Node environment, MongoDB URI, client origin, and JWT and cookie settings. SMTP is optional for local development. See [backend environment setup](../README.md#backend-environment). Add upload configuration in its phase. Use managed encrypted storage and backups for production data and private uploads. Keep test data and storage isolated.

Start with a single Node process. A later multi-process deployment needs shared MongoDB, shared private uploads, shared Socket.IO delivery and rate limit state, and one scheduled job worker or a shared job claim mechanism. Verify proxy trust, HTTPS, database readiness, restore procedures, logging, and traffic assumptions before deployment. See testing and acceptance.

## Module 14 feedback and support

Express mounts the protected `feedbackRoutes.js` and `supportRoutes.js`. The corresponding controllers handle envelopes and the two services check participation, ownership and transitions. `participantAccess.js` holds the shared account check. The services reuse the existing Expo transaction and notification helpers. Mongoose models `Feedback.js`, `SupportTicket.js` and `SupportReply.js` preserve historical references. `feedbackSupportAnalytics.js` supplies aggregated ratings and ticket metrics to authorized analytics and dashboards.

The existing replica-set transactions coordinate the User (activation), Expo (lifecycle) and ticket (reply and status ordering). Feedback uniqueness and ticket numbering are enforced in MongoDB. Write limits use authenticated account IDs in the existing process rate limiter. The nine notice types reuse the normal recipient inbox and Socket.IO delivery after commit. Test fixtures are in `server/tests/fixtures/feedbackSupportFixtures.js`. See the module details and [schema](DATABASE_SCHEMA.md#feedback).

## Module 15 defense and recovery

Production requires an HTTPS client origin. Redacted Morgan timing, uncached readiness and bounded shutdown support local verification and deployment operations. A fresh startup initializes the declared indexes. Benchmark and recovery commands under `server/scripts` reuse isolated test fixtures and leave business routes out of those tools. Production configuration · Security audit

## Module 16 verification

The complete backend uses the existing 141 runtime JavaScript files, 20 models and 21 routers. The new acceptance test reuses the isolated fixtures and real child server. An optional test preload records route templates and statuses and the API verification script compares mounted routes with the collection. It has no role in application startup. Inventory and structure review


## Module 19 — Public Website Pages (11 December 2026)

Nine approved public pages are implemented with explicitly labelled contract-aligned demonstration data and the frozen Module 18 design foundation: `/`, `/expos`, `/expos/:expoId`, `/expos/:expoId/exhibitors`, `/expos/:expoId/exhibitors/:exhibitorId`, `/expos/:expoId/floor-plan`, `/expos/:expoId/schedule`, `/expos/:expoId/schedule/:sessionId`, `/privacy`. The authoritative 59 route patterns are unchanged; this does not claim that the remaining pages are implemented. PublicLayout now hosts the actual Home Page. The old gallery is isolated to direct tests and excluded from production.

Verification: 45/45 frontend tests; lint, formatting, build, package tree and audit pass (0 vulnerabilities); local Edge evidence covers 126 page/theme/width combinations without page-wide overflow. SHA-256 verification found no changes among 200 protected backend/contract files. No new dependencies, feature API requests, auth writes or Socket.IO. Module 19 is completed and owner-approved within its documented local demonstration scope; Module 20 is authorized for the next detailed development assignment and remains unstarted. All documented external/browser/accessibility limitations remain; no production-readiness or complete WCAG claim.

See Module 19 report, public integration guide, student guide and [image sources](MODULE_19_IMAGE_SOURCES.md).

## Module 19 owner approval — 11 December 2026

Module 19 is completed and owner-approved within its documented local demonstration scope; Module 20 is authorized for the next detailed development assignment and remains unstarted. Existing evidence: **9/9 public pages, 45/45 frontend tests, 126/126 browser combinations**, production preview passed within the tested local environment, and SHA-256 preservation of **200 backend/contract files**. This records prior verification; no tests were rerun for this documentation-only approval. See the approved Module 19 report.

Preserve the approved CONNECTIFY design, light/dark/system themes, PublicLayout and reusable components, student-friendly React architecture, 59-route inventory, Backend API v1.0, three roles, backend security/authorization and public projection boundaries. All mock-data, fixed-clock, pending-authentication, API, real-time, privacy-review, production and accessibility verification limitations remain. **Module 32 must replace demonstration data and fixed-clock behavior with actual backend responses and current availability.** No production readiness or complete WCAG compliance is claimed. Wait for the detailed Module 20 prompt; this approval does not authorize authentication implementation, dependency installation or UI refactoring. Earlier module-stage statuses remain historical.

## Module 20 — Authentication Pages (11 December 2026)

Implemented `/login`, `/register`, `/forgot-password` and `/reset-password` (token query) using AuthLayout and the approved design. Four auth interfaces plus nine public pages give 13 implemented feature pages within the unchanged 59-route inventory. Normal valid submissions display honest integration-pending feedback; no real/fake sessions, accounts, password changes or reset emails. Module 20 is owner-approved within its documented local interface demonstration scope; Module 21 is authorized for the next detailed development assignment and remains unstarted.

Verification: 68/68 tests (45 existing + 23 new), lint/format/build/dependency tree passed; audit 0 vulnerabilities. Edge: 56/56 development layout combinations and 30/30 interactions; local production preview: 16/16 combinations and 30/30 interactions. SHA-256 comparison of 200 backend/contract files found zero changes. No dependencies added. See Module 20 report, authentication integration guide and learning guide.

Real authentication/AuthContext remains Module 32 and Socket.IO remains Module 33. Module 32 must also replace public demo data and its fixed clock with actual backend responses/current availability. Privacy review, SMTP, deployed security/performance, real password-manager/autofill, touch-device, cross-browser and complete accessibility verification remain pending. No production-readiness or complete WCAG claim. Earlier approval-stage status entries are historical; this section records the current implementation stage.

## Module 20 owner approval — 11 December 2026

Module 20 implementation is completed and owner-approved within the documented local interface demonstration scope: **4/4 authentication interfaces, 13/59 total feature pages, 68/68 frontend tests, 56/56 development browser combinations and 16/16 local production preview combinations**. Browser interaction checks passed (30/30 in each environment); backend preservation passed using SHA-256 comparison of 200 files. These are the existing verification results, not new test runs. Module 21 is authorized for the next detailed development assignment and remains unstarted. See the approved Module 20 report.

Preserve the approved CONNECTIFY-inspired foundation, light/dark/system themes, AuthLayout and reusable components, public pages, student-friendly React architecture, authoritative 59-route inventory, frozen backend behavior and authentication/authorization controls. Approved auth routes remain `/login`, `/register`, `/forgot-password` and `/reset-password?token=...`. Public registration is attendee/exhibitor only; organizer means Expo-owning admin. Registration does not authenticate automatically. Preserve the HttpOnly cookie, actual backend password rules and prohibition on persistent credentials, fake sessions or fake tokens.

**Before Module 32, reconcile the historical documentation discrepancies through an explicitly approved contract clarification**, as tracked in the authentication integration guidance. This approval records the verified behavior; it does not silently amend frozen documents or route patterns, or mark that reconciliation complete. Preserve `no-referrer` in the application and configure `Referrer-Policy: no-referrer` on the eventual production host, with deployed verification still pending.

Real authentication, AuthContext, protected routes, SMTP delivery, deployed cookie/referrer behavior, privacy review, accessibility, password-manager/touch-device and cross-browser verification remain pending. Public demonstration data and the fixed clock still require replacement in Module 32. No real-authentication completion, production readiness or complete WCAG compliance is claimed. This assignment is documentation-only: no dependencies, backend changes, UI redesign or dashboard implementation. Wait for the detailed **Module 21 — Admin Dashboard and User Management** prompt. Earlier module-stage status entries are historical.


## Module 21 - Admin Dashboard and User Management (11 December 2026)

**Completed and owner-approved within local synthetic interface demonstration scope.** `/admin` now contains Overview and Users tabs, with user details in a modal. Search, role/status filters, newest/oldest sort, pagination, safe profiles and activation/deactivation confirmations are implemented. Confirmations report integration pending and do not change account data. All administrator targets remain protected. No standalone `/admin/users` route was added: **14/59 feature pages** are implemented (9 public + 4 authentication + 1 admin).

Reused the approved CONNECTIFY foundation, semantic light/dark/system themes, DashboardLayout, thin AdminLayout wrapper, compact rail, labelled drawer, minimal header and shared components. Platform-wide user/company/speaker metrics are distinguished from sample-owner Expo/application/booth/registration metrics. The workspace visibly uses synthetic data, not a signed-in administrator. Future navigation is disabled within this demo.

Verification: **90/90 tests**, lint/format/build/dependency tree passed; audit 0 vulnerabilities. Edge development: **28/28 layout combinations, 12/12 dialog combinations, 33/33 interaction checks**. Built local preview: **8/8 layout combinations, 12/12 dialog combinations, 33/33 interaction checks**. SHA-256 comparison: **200/200 backend/contract files unchanged**. No dependencies installed, backend changes, database access, deployment, commit or push. See Module 21 report, integration guide and learning guide (42 viva answers, 12 exercises).

Real authentication/AuthContext/protected routes, admin API requests, status writes/refetches and current-clock availability remain Module 32; realtime remains Module 33. Before Module 32, complete the explicitly approved historical contract clarification recorded in the authentication integration guide. Preserve HttpOnly-cookie security, three roles, query-token reset URLs, no registration auto-login and deployed no-referrer requirements. Public/auth pages and previous owner approvals remain intact. Privacy, SMTP, deployed security/performance, cross-browser, physical touch and full accessibility checks remain pending. No production-readiness or complete WCAG claim. **Module 22 is authorized for the next detailed development assignment and remains unstarted.** Earlier module-stage entries are historical; this is the current implementation status.

Module 21 data flow: `mocks/admin` -> focused `services/adminCatalog.js` -> AdminDashboardPage/UserManagementSection -> reusable components. URL parameters hold list/details state; local React state holds the pending confirmation target and honest feedback. The catalog is synchronous and does not make HTTP calls. No auth identity is inferred from this route. Replace fixtures with focused Axios services and real server-verified admin access during Module 32.


## Owner approval - 11 December 2026

The owner approved Module 21 - Admin Dashboard and User Management within its documented local synthetic interface demonstration scope. Implementation is completed; owner approval is **Approved**. Module 22 - Admin Expo and Exhibitor Management is authorized for the next detailed development assignment and remains unstarted.

Approved browser state remains `/admin`, `/admin?view=users` and `/admin?view=users&user=<id>`, with account activation/deactivation confirmation dialogs. No standalone user-management route is authorized. Preserve shared DashboardLayout and its thin AdminLayout wrapper, separate platform-wide and administrator-owned Expo metrics, contract-aligned synthetic data, and the decision not to add a charting dependency. Never imply authentication or account-status success in the demonstration.

Preserve the CONNECTIFY foundation: 88px navigation rail, 56px circular controls, monochrome light/dark/system themes, controlled pastel highlights, rounded panels, pill search, typography, responsive tables and accessible navigation/dialog patterns. Continue simple, readable, student-friendly React code. Preserve the implemented interfaces, frozen backend/API behavior, three roles, security controls and authoritative 59-route inventory.

Existing verification: **90/90 frontend tests; 28/28 development and 8/8 local production-preview view combinations; 12/12 dialog combinations and 33/33 interaction checks in each environment; 200/200 backend/contract files unchanged; no additional dependencies.** Total implemented feature routes: **14/59**. Full evidence and limitations remain in the approved Module 21 report.

These are recorded implementation results, not new test runs for this documentation-only approval. All documented limitations remain. Module 32 must replace synthetic administrator data and demonstration access with real API responses, server-confirmed authentication, protected routes and actual account-status operations. Preserve the existing authentication contract clarification gate before Module 32. Module 33 must complete its assigned realtime integration. Existing public fixed-clock/data replacement, privacy, SMTP, deployed cookie/referrer/origin/hosting, performance, cross-browser, physical touch and accessibility limitations remain pending.

No real authenticated administrator functionality, production readiness or complete accessibility compliance is claimed. This approval assignment changes documentation only: no UI redesign, backend/frozen-contract/route-pattern changes, dependency installation or Expo management implementation. Wait for the detailed **Module 22 - Admin Expo and Exhibitor Management** prompt.
