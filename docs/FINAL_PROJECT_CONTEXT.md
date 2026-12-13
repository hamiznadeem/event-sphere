# EventSphere Management technical handover

> The December 2026 verification results describe the earlier local acceptance run. The source submission contains later changes. Test suites and raw logs were archived separately.

**PASS WITH DOCUMENTED LIMITATIONS — Local Academic Application**

The owner approved Batch F on 12 December 2026. The application development roadmap and final local verification are complete. The formatted academic report and recorded application demonstration remain separate submission deliverables. The [approved verification baseline](FINAL_PROJECT_ACCEPTANCE_REPORT.md#owner-approved-verification-baseline) records local results and the report details outstanding external checks.

## Project and academic context

EventSphere Management is an Aptech MERN Stack eProject for organizing expos and trade shows. Expo teams need a single place for publishing event information, reviewing exhibitors, allocating booths and presenting schedules. Exhibitors need an application and communication workflow. Visitors need enough public information to plan a visit and an account to manage participation.

The project connects those workflows with server-enforced access, public discovery, eligible registrations, realtime updates and operational reports. The original brief and the final traceability matrix describe the full requirements and identify where the frozen contract limits their interpretation. Aptech brief · [Requirements analysis](PROJECT_REQUIREMENTS.md) · [Final traceability](FINAL_REQUIREMENTS_TRACEABILITY.md)

| Academic field | Value |
| --- | --- |
| Student name | [Student name] |
| Student ID | [Student ID] |
| Campus or batch | [Campus or batch] |
| Faculty or evaluator | [Faculty or evaluator] |
| Submission date | [Submission date] |

The application covers public catalog discovery, Expo operations, exhibitor participation, attendee registration, shared communication, feedback, support and analytics. Payments, native apps, distributed realtime infrastructure and a hosted deployment fall outside this delivery. The formatted academic report is being prepared separately.

## Technology and architecture

| Layer | Locked versions and role |
| --- | --- |
| Browser and routing | React and React DOM 19.3.1 render reusable JSX. React Router DOM 7.18.7 owns location, query and access states. |
| Styling and tooling | Tailwind CSS 4.3.5 applies semantic theme tokens. React Icons 5.7.0 supplies icons. Vite 8.4.1 builds independently loaded route modules. |
| API and realtime | Axios 1.22.0 sends credentialed REST requests. Socket.IO server and client 4.8.4 deliver authenticated and public resource events. |
| Server and persistence | Node.js 24 LTS runs Express 5.3.0. Mongoose 9.13.1 models MongoDB records and uses replica-set transactions for coordinated writes. |
| Auth and request controls | bcryptjs 3.0.3, jsonwebtoken 9.0.3, cookie-parser 1.4.7, express-validator 7.3.2, cors 2.8.6, helmet 8.3.0 and express-rate-limit 8.7.5. |
| Supporting services | Multer 2.5.0 handles uploads, Nodemailer 10.6.1 sends email, node-cron 4.6.0 schedules reminders, Morgan 1.12.1 logs request metadata, and dotenv 18.0.10 loads local server configuration. |
| Verification | Vitest 5.1.2 and React Testing Library 16.3.3 exercise client behavior. The Node test runner and Supertest 7.3.2 exercise the actual server. Browser evidence uses built Vite output against isolated MongoDB and Express. |

Browser → React Router and shared layouts → feature service and Axios → Express routes and middleware → controller or shared business service → MongoDB. The Express host also attaches Socket.IO. A resource update tells open browser views to refresh the appropriate REST projection. For sensitive writes the server decides role, ownership, eligibility and allowed fields. CSS theme variables, responsive layouts and keyboard interactions stay in the frontend. [Architecture](ARCHITECTURE.md) · Design guidelines

| Path | Contents |
| --- | --- |
| `client/src` | Pages, route guards, layouts, reusable components, context, service calls and realtime subscriptions |
| `shared` | Company contact validation shared between client and server |
| `server/src` | Express routes, controllers, middleware, Mongoose models, services, realtime handlers and scheduler |
| `server/scripts` | Administrator and presentation data setup |
| `docs` | Requirements, API references, user guidance and final review documents |
| `artifacts/final-verification` | Final application screenshots |

## Roles and workflows

| User | Typical workflow |
| --- | --- |
| Public visitor | Explore Expos, then inspect an Expo’s exhibitors, floor plan, schedule, session details and privacy information. |
| Administrator | Review platform users and catalog entries. As Expo creator, configure and publish an Expo and its floor plan, build the schedule, review applications and reservations, inspect registrations and analytics, moderate feedback and respond to support. |
| Exhibitor | Register and sign in separately, complete company profile and products and staff, upload permitted files, apply to an Expo, request an eligible booth, and use messages and support. |
| Attendee | Register and sign in separately, discover Expos, register for an Expo and eligible sessions, manage personal schedule and bookmarks, message eligible exhibitors, choose analytics consent and use feedback or support. |

All signed-in roles can manage their own account, notifications and relevant conversations. Organizer identifies the Expo-owning administrator. Public registration offers Exhibitor and Attendee. [User guide](FINAL_USER_GUIDE.md) · [Role permissions](ROLE_PERMISSIONS.md)

## Data and interface inventories

| Models | Relationships |
| --- | --- |
| User, Attendee, Exhibitor | `User` holds credentials and role. The participant profiles reference the user. The Exhibitor embeds company products, staff and document metadata. |
| Expo, ExpoApplication, FloorPlan, Booth, BoothReservation | An Expo references its creator. Applications join an Expo and exhibitor. It owns its floor plans, plans contain booths, and reservations reference an Expo, exhibitor and booth. |
| Speaker, Session, EventRegistration, SessionRegistration, Bookmark | Sessions reference an Expo and reusable speakers. Registrations join an attendee to an Expo or a session. A bookmark targets an Expo or a session. |
| Conversation, Message, Notification | Expo-scoped conversations reference eligible participants. Messages reference their conversation and sender. Notifications reference their account and carry a typed resource link. |
| AnalyticsEvent, Feedback, SupportTicket, SupportReply | Eligible digital views reference a booth and Expo with an expiry. Feedback references an Expo and eligible author. Tickets reference the requester and replies reference their ticket and author. |

The approved inventory contains 20 Mongoose models, 199 REST method/path pairs, six image mounts, 27 application Socket.IO events, 31 notification types, four notification preferences and 92 indexes including default identifiers. The frontend implements 59 approved patterns, including 57 feature routes and two utility patterns. These detailed references provide the exact endpoints, payloads, event names and route mappings. [Database schema](DATABASE_SCHEMA.md) · [API v1.0](BACKEND_API_CONTRACT.md) · [Backend inventory and verification](FINAL_BACKEND_VERIFICATION.md) · [Browser routes](FRONTEND_PAGE_INVENTORY.md) · [Page-to-API mapping](FRONTEND_PAGE_API_MAPPING.md)

## Security and privacy

The server hashes passwords with bcrypt, uses expiring JWTs through an HttpOnly cookie, and checks the current token version and account state. Protected writes check Origin, passwords and reset credentials stay out of browser storage, and role and ownership checks apply to REST, downloads and socket rooms. Validation, throttling, scoped queries and upload checks run server-side. The app renders user text as text, and the backend protects spreadsheet exports from formula interpretation. Analytics collection is opt-in for registered attendees and counts eligible intentional digital booth views. Consent withdrawal deletes the attendee’s collected view records. The 90-day retention window applies to these analytics records. [Security and privacy findings](FINAL_PROJECT_ACCEPTANCE_REPORT.md#8-security-and-privacy-review) · [Privacy owner review](FINAL_PRIVACY_REVIEW.md)

## Install, verify and demonstrate

Use Node.js 24, locked npm dependencies, and a MongoDB replica set. Copy the sample environment files, set the API origin, application origin and locally generated credentials, initialize the replica set, seed a disposable administrator and start the two applications. SMTP is optional for local use and needs a configured provider to verify delivery. The quick start includes the exact commands and linked operational guides. [Setup and configuration](../README.md) · [Client setup](../README.md#local-quick-start-on-windows) · [Backup and restore](BACKUP_RESTORE_GUIDE.md)

Testing results, timings, environment details, screenshots and residual limitations are consolidated in the acceptance report. The requirements matrix links to relevant evidence for each original requirement. The demo script describes a connected walkthrough with synthetic records. [Final acceptance report](FINAL_PROJECT_ACCEPTANCE_REPORT.md) · [Final traceability](FINAL_REQUIREMENTS_TRACEABILITY.md) · [Demo recording script](FINAL_DEMONSTRATION_SCRIPT.md)

## Local verification summary

The final run passed 220 client tests, 315 server tests, five supplemental reads and 87 connected checks including cleanup. Shared workflow, chat, live-data, expiry and public realtime checks passed 58, 29, 17, 6 and 53 respectively. All 59 Edge patterns and 16 Chrome repeats passed. The 718 layout checks covered nine Edge widths plus Chrome mobile smoke tests. Both dependency audits reported zero vulnerabilities. Nine cleared-cache Edge loads reached expected content in 192–469 ms. The local mixed HTTP workload had 86 successes and zero errors, with p95 of 741.61 ms at 50 simultaneous requests. See the acceptance report for limits and the full evidence links.

## Known limits and possible future work

The evidence describes a local isolated installation. It does not establish hosted uptime or concurrency, distributed realtime behavior, deployed security settings, external SMTP delivery, backup recovery on a provisioned host, or complete accessibility. Review the draft privacy wording before publication. The system counts digital booth views and does not measure physical traffic. A recorder and the separate academic-document author can use the evidence referenced here for the required submission materials.

Future work can verify hosted recovery and monitoring, extend device and assistive-technology testing, and evaluate any requested changes to the frozen public projection, reporting or communication contracts with the owner.
