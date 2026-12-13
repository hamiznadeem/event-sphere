# EventSphere Management final acceptance report

> The December 2026 verification results describe the earlier local acceptance run. The source submission contains later changes. Test suites and raw logs were archived separately.

12 December 2026 · Batch F · Owner-approved

## 1. Executive summary

**PASS WITH DOCUMENTED LIMITATIONS — Local Academic Application**. The owner approved Batch F on 12 December 2026. The application development roadmap and final local verification are complete. All 59 approved routes rendered with real services. The backend and frontend suites passed after verification. The remaining academic deliverables are the separately formatted report and an actual demonstration recording.

### Owner-approved verification baseline

| Area | Recorded result |
| --- | --- |
| Application | 59/59 approved browser patterns, 57 feature routes and two utility routes, three authenticated roles |
| Database | 20 application models and 92 indexes |
| API and realtime | 199 REST method/path pairs, six public image readers, 27 Socket.IO application events, 31 notification types and four notification preferences |
| Automated suites | 315/315 backend and 220/220 frontend tests passed |
| Connected and responsive verification | 87/87 connected checks and 718/718 responsive layout observations passed |
| Evidence and preservation | 34 application screenshots and 196/196 backend baseline files unchanged |
| Quality | Lint, formatting and production build passed. Dependency audits reported zero known vulnerabilities at verification time. |

## 2. Original requirements traceability

The [requirements matrix](FINAL_REQUIREMENTS_TRACEABILITY.md) covers FR-01 through FR-12 and NFR-01 through NFR-09. Products and staff belong to companies. Eligible conversations provide the approved communication channel. Booth analytics measure consented online interactions. Physical traffic and separate per-booth staff assignments fall outside the frozen implementation.

## 3. Final implementation inventory

There are 57 feature patterns and two utility patterns. Eight public discovery views use live data and the privacy page is static. Three account roles share authentication and account settings. The Expo creator is an administrator. The backend exposes 199 REST method/path pairs, six image readers and 27 Socket.IO application events. MongoDB contains 20 application models and 92 indexes. The notification system has 31 types and four preferences. [Technical context](FINAL_PROJECT_CONTEXT.md) · [Routes](FRONTEND_PAGE_INVENTORY.md) · [API mapping](FRONTEND_PAGE_API_MAPPING.md)

## 4. Backend verification

The isolated replica-set suite passed **315/315** in 32 suites. Five additional positive reads completed coverage of all 199 REST pairs. Lint, formatting and audit passed. Startup, repeat seeding, health, indexes, invalid configuration rejection and graceful shutdown were verified. SHA-256 comparisons matched 196/196 server baseline files. [Backend verification](FINAL_BACKEND_VERIFICATION.md)

## 5. Frontend verification

**220/220 tests in 34 files** passed. ESLint, Prettier and Vite build exited zero. Edge rendered all 59 direct routes, and Chrome repeated 16. The 11 additional browser checks passed, including refresh, history, malformed identifier recovery, anonymous redirect, four wrong-role denials and keyboard/reflow checks. Public discovery uses runtime availability. The bundle review found no historical catalog or fixed-clock markers. Test log (archived) · Build output (archived) · Browser results (archived)

## 6. Complete integration verification

The local journey used Express, a disposable MongoDB replica set, Socket.IO and a production Vite preview. Authenticated HTTP calls created an Expo, company, logo, private document, products, staff, published plan, booth, speakers and sessions, and approved the application and booth request. Browser steps covered public discovery, actual login, attendee booking and bookmarks, the personal schedule, analytics consent and withdrawal, and retry after a simulated network failure. HTTP checks verified registration visibility, capacity, duplicate requests, schedule overlap, participant isolation and dependent session release after Expo cancellation by the attendee. The shared journey exercised eligible feedback submission and administrative review, private conversations and live support replies. Backend regression covers moderation actions and ownership. These runs combine browser gestures with authenticated HTTP operations and prepared eligible records.

The connected journey (archived) passed 87/87 recorded checks including isolated database cleanup. The harness printed 86 before cleanup. Browser sessions verified the exhibitor company and allocation and the administrator’s owned analytics. Earlier attempts encountered a preview startup lock, a stale search term and a server quota. Separate preview outputs, matching fixture search and a wait for the real quota window resolved these test issues.

## 7. Realtime verification

The shared workflow (archived) passed 58/58 checks. Other runs passed 29/29 chat checks (archived), 17/17 live-data checks (archived), 6/6 session-expiry checks (archived) and 53/53 public realtime checks (archived). Each count includes its own setup and cleanup.

Coverage included room denial and release, acknowledgements, duplicate suppression, typing, presence, read state, missed history after reconnect, notification badges, session and booth updates, scoped analytics invalidation, account deactivation, expiry and logout. The server limited messages to 16 KiB and rejected the twenty-first Expo subscription. Anonymous discovery worked without authenticated sockets. The single-instance design limits conclusions about distributed delivery.

## 8. Security and privacy review

Both npm audits reported zero known vulnerabilities at execution. Review and regression covered bcrypt, reset expiry and single use, JWT lifetime and token version, cookie handling, account invalidation, CORS and Origin checks, throttling, field allowlists, query validation, scoped access, uploads, private downloads, CSV escaping, plain-text rendering and limited logging. The built assets contained zero matches for configured credential values checked or JWT patterns. Client source storage references were confined to theme selection. No raw HTML injection API was found in the client source. The local scan has a finite set of patterns and inputs. Review results (archived)

The static privacy page describes signed-in records, public company projections, preferences, cookies and consent. Withdrawal deleted the attendee’s view and updated the report. The draft needs owner review for non-analytics retention, contact details, provider arrangements and applicable law. [Draft privacy wording](FINAL_PRIVACY_REVIEW.md)

## 9. Performance results

On the local Windows host, nine cleared-cache Edge loads across home, catalog and Expo detail showed first contentful paint at 112–264 ms and expected content at 192–469 ms. The main JS chunk was 476.96 kB, 143.34 kB gzip. Route chunks, image loading priorities, paginated queries and scoped refreshes limit initial work. The connected checks cover repeated operations and missed events. Continuous request duplication and sustained listener or memory growth need longer profiling.

All 86 measured HTTP requests across groups of 1, 10, 25 and 50 succeeded. With 50 concurrent requests, mean latency was 500.55 ms, p95 was 741.61 ms and maximum was 745.05 ms. Local observations were within the 1–2 second target. The short run included 25 socket clients. It cannot predict production capacity or uptime. [Measurements](FINAL_BACKEND_VERIFICATION.md#concurrent-http-measurements)

## 10. Responsive verification

**718/718 layout observations passed.** Headless Windows Edge 159 tested 26 views at 320, 360, 390, 640, 768, 1024, 1280, 1440 and 1920 CSS pixels in light, dark and system modes. Chrome 158 repeated 16 checks at 390 px. Both use Chromium. The first matrix found 12 overflow cases in the floor editor and analytics. Explicit shrinking grid tracks, a constrained map container and wrapping report values fixed them. Internal map scrolling remains available. Visual review sampled mobile home, a long mobile chat and desktop analytics.

## 11. Accessibility findings

Shared input borders now measure 3.52:1 in light mode and 3.73:1 in dark against the form surface. Shared fields preserve existing descriptions alongside hints and validation errors. Standalone authorization errors now have a level-one heading. Expo cards and analytics respect heading depth. All 26 sampled landmark and accessibility-tree scans found one main region, named controls and image alternatives where images appeared. The drawer opened with Space, focused Close, dismissed with Escape and restored focus. Schedule tabs accepted focus and reflowed at a simulated 200% equivalent. Shared tests cover dialogs, labels and status feedback.

Further manual review should cover screen-reader speech and live announcement timing, ratings, touch target spacing, all keyboard sequences, high contrast, reduced motion and actual browser zoom. These samples support a partial review against [WCAG 2.2](https://www.w3.org/TR/WCAG22/).

## 12. Installation verification

Node 24.19.0, npm 11.4.2 and MongoDB 8.3.11 were used locally. Clean dependency checks installed 288 client packages and 266 server packages, with lifecycle scripts disabled for the isolated server install. Startup and build ran from the working project. The application needs a writable upload location and a replica set for transactions. Home and deep links served in preview. [Quick start](../README.md#local-quick-start-on-windows) · Client installation log (archived)

## 13. Documentation readiness

The [developer handover](FINAL_PROJECT_CONTEXT.md), [user guide and viva notes](FINAL_USER_GUIDE.md), [traceability matrix](FINAL_REQUIREMENTS_TRACEABILITY.md) and [recording script](FINAL_DEMONSTRATION_SCRIPT.md) are ready for the academic author. The source package includes both lockfiles and environment examples. Local secrets, installed dependencies, generated builds, uploaded documents and database files stay outside it.

## 14. Screenshot inventory

The [screenshot index](FINAL_SCREENSHOT_INDEX.md) links 34 real captures made with isolated records. It includes public, authentication, administrator, exhibitor, attendee, account, messaging, notification, feedback, support and reporting screens.

## 15. Remaining external limitations

SMTP delivery, hosted HTTPS and cookie policy, referrer headers, database and backup encryption, failover, monitoring and sustained load need hosting verification. Database Tools were unavailable for a live backup and restore. Physical devices, Safari, Firefox and full assistive technology coverage remain open. Privacy wording requires owner review. [Backup guide](BACKUP_RESTORE_GUIDE.md)

## 16. Final acceptance decision

**PASS WITH DOCUMENTED LIMITATIONS — Local Academic Application**. The owner accepted the local application within the documented scope. All contract limitations and partial verification findings remain in force. Complete the separate formatted document and record the working video before submitting the academic package. Production deployment, complete WCAG compliance, SMTP delivery, legal privacy compliance, hosted scalability, physical-device testing and production uptime remain unverified.
