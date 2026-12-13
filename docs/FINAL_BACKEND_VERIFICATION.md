# Batch F backend verification

> The December 2026 verification results describe the earlier local acceptance run. The source submission contains later changes. Test suites and raw logs were archived separately.

This check uses a disposable loopback MongoDB replica set, the existing Node.js test runner, and source inventory checks. The frozen backend implementation, manifests and lockfile are preserved.

## Installation and quality

| Check | Evidence |
| --- | --- |
| Clean install | `npm ci --ignore-scripts` installed 266 packages in a temporary directory with only the server manifest and lockfile. `npm ls --depth=0` passed. The temporary installation was removed. Clean install log (archived) |
| ESLint | `npm run lint` exited 0. Lint log (archived) |
| Formatting | Prettier check for server source, tests, scripts and configuration exited 0. Formatting log (archived) |
| Dependency audit | `npm audit --json` exited 0 and reported zero vulnerabilities. Audit output (archived) |
| Configuration | The example contains all 21 application settings referenced by the server runtime and administrator seeder. Five separate upload overrides apply to isolated tests. Source inventory (archived) |

## Security and operational limits

The existing test suite is the primary behavioral evidence for account roles and ownership, cookie and token lifecycle, rate limits, validated inputs, protected uploads, Socket.IO authorization, analytics consent, and concurrent writes. App logging records method, status and duration. Module tests cover no body, URL token or cookie disclosure in that log, and the reset controller records a generic message on delivery failure.

The local host did not have `mongodump` or `mongorestore` on PATH or in the MongoDB Server installation. Live backup and restore remains pending on a host with MongoDB Database Tools. Use the [backup and restore guide](BACKUP_RESTORE_GUIDE.md). External SMTP delivery, hosted TLS and proxy configuration, and production monitoring and capacity also require verification. Socket rooms and reminders are scoped to a single server instance.

## Final regression and runtime inventory

On Windows 10.0.26300 with eight logical CPUs, Node 24.19.0 and MongoDB 8.3.11, the isolated replica-set regression passed 315/315 cases in 32 suites in 370.11 seconds. No cases were skipped, cancelled or marked TODO. The suite exercised the backend lifecycle, ownership, concurrent booking, reminders and error paths. Test output (archived) · Command exits (archived)

The API inventory counted 199 method/path pairs and six image readers. Regression observed 194 success paths. Five supplemental HTTP cases verified the published booth list, own and administrative feedback detail, administrative ticket detail and own ticket list. The initial booth assertion read the fixture wrapper as the booth. After destructuring the fixture, all five passed. Combined positive dispatch coverage is 199/199. This measures successful access to each route, with separate regression tests for validation and authorization. Contract counts (archived) · Supplemental checks (archived)

The live instance reported 20 models with 92 indexes, 31 notification types and four preferences. The event inventory contains 24 names from socket modules plus three controller events for notification read, read-all and deletion. The seed created the administrator and a repeat preserved it. Health and admin login returned HTTP 200. The login cookie was HttpOnly. Invalid startup exited 1 as expected. Normal startup and shutdown succeeded. Live inventory (archived) · All 27 event names (archived)

## Concurrent HTTP measurements

The local dataset included 1,000 messages and 6,002 notifications. Indexed message and inbox queries avoided an in-memory sort. The run included 25 socket clients. All 86 mixed HTTP requests succeeded with zero rate-limit responses. The request counts represent concurrent operations on a local host. Raw measurements (archived)

| Concurrent requests | Mean ms | Median ms | p95 ms | Maximum ms |
| ---: | ---: | ---: | ---: | ---: |
| 1 | 20.87 | 20.87 | Insufficient sample | 20.87 |
| 10 | 294.61 | 342.38 | Insufficient sample | 402.73 |
| 25 | 412.30 | 470.15 | 539.08 | 539.53 |
| 50 | 500.55 | 517.41 | 741.61 | 745.05 |

Process resident memory rose from approximately 149 MB to 185 MB and was stable across the last two samples. This short run provides limited evidence about sustained memory use.
