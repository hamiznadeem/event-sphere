# EventSphere Management## First administrator on RenderFor a database without an administrator, set `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` and a separate random `ADMIN_SETUP_KEY` of at least 32 characters in the backend environment. Use the Render secret generator. Keep these out of Git and frontend variables.Deploy, open `https://<service>.onrender.com/api/setup/admin` on the backend and enter only the setup key. The form checks the origin against `RENDER_EXTERNAL_URL` or, for same-origin hosting, `CLIENT_URL`. Never put the key in the URL. After success, remove the four setup variables, redeploy and sign in through the frontend. A missing key or existing admin disables setup. Use the dashboard for additional admins. This does not seed demonstration data.[Developer guide](docs/DEVELOPER_GUIDE.md) · [User manual](docs/FINAL_USER_GUIDE.md) · [Sitemap](client/public/sitemap.xml) · [Crawler rules](client/public/robots.txt)

**PASS WITH DOCUMENTED LIMITATIONS — Local Academic Application**

The owner approved Batch F on 12 December 2026. The application development roadmap and final local verification are complete. The formatted academic report and recorded application demonstration remain separate submission deliverables. The [approved verification baseline](docs/FINAL_PROJECT_ACCEPTANCE_REPORT.md#owner-approved-verification-baseline) records local results and the report details outstanding external checks.

EventSphere is an Aptech MERN eProject for expos and trade shows. Visitors browse published Expos. Administrators manage their Expos, exhibitors apply and request booths, and attendees manage registrations, bookmarks and schedules. Shared account, communication and support features use the existing Backend API v1.0.

The application implements all **59 approved route patterns**, including 57 feature routes and two utility patterns. The final acceptance report distinguishes local results from external verification. [Acceptance report](docs/FINAL_PROJECT_ACCEPTANCE_REPORT.md) · [User guide](docs/FINAL_USER_GUIDE.md) · [Technical handover](docs/FINAL_PROJECT_CONTEXT.md)

## Local quick start on Windows

Use **Node.js 24 LTS**, npm and MongoDB Community Server running as a **replica set**. Work against a separate local database for the demo.

1. Install dependencies from the lockfiles. Create your own environment files.

   ```powershell
   Set-Location .\server
   npm ci
   if (-not (Test-Path .env)) { Copy-Item .env.example .env }
   Set-Location ..\client
   npm ci
   if (-not (Test-Path .env)) { Copy-Item .env.example .env }
   ```

2. Follow [Start a local replica set](#start-a-local-replica-set) below. Set the matching `MONGODB_URI` in `server/.env`. For the example below, the URI is `mongodb://localhost:27223/eventsphere?replicaSet=eventsphereM6`.
3. Set a unique random `JWT_SECRET` in `server/.env` and set `ADMIN_NAME`, `ADMIN_EMAIL` and `ADMIN_PASSWORD` for the disposable administrator. Leave `JWT_EXPIRES_IN` and `COOKIE_EXPIRES_IN_DAYS` consistent. For an ordinary local run, use `CLIENT_URL=http://localhost:5173` and port 5000. The client example already points Axios to `http://localhost:5000/api` and Socket.IO to `http://localhost:5000`.
4. In a terminal at the project root, seed the administrator and start the API.

   ```powershell
   Set-Location .\server
   npm run seed:admin
   npm start
   ```

5. In a second terminal at the project root, start the browser app. Open `http://localhost:5173`. Confirm the API responds at `http://localhost:5000/api/health`.

   ```powershell
   Set-Location .\client
   npm run dev
   ```

To test production assets locally, stop the frontend dev process, run `npm run build`, then `npm run preview -- --port 5173 --strictPort` in `client`. Use the same hostname configured in `CLIENT_URL`. The preview serves local assets and uses the running API. For eventual hosting, configure secure transport, an explicitly allowed browser origin, credentialed cookies, history fallback and the `Referrer-Policy: no-referrer` response header.

The server needs writable local upload directories. Configure the `SMTP_*` fields and `EMAIL_FROM` only when a mail provider is available. The [backup and restore guide](docs/BACKUP_RESTORE_GUIDE.md) covers preserving uploads together with the database. Store local dotenv files, credentials, database files and uploaded material outside the submission archive.

## Local quality checks

Run `npm run lint` in both packages and `npm run build` in the client. The automated suites and development artifacts were archived separately. Earlier reports describe the original verification run. [Detailed backend verification](docs/FINAL_BACKEND_VERIFICATION.md) · Client setup · [Frozen API contract](docs/BACKEND_API_CONTRACT.md)

### Start a local replica set

Modules 06 and 07 use MongoDB transactions for application decisions and layout and reservation writes. Reuse the replica set if you already prepared it. Otherwise run a separate local replica set on a spare port and data directory. Keep your existing MongoDB service and its data directory in place. In a separate PowerShell window, run the following. Adjust the executable path to your installation.

```powershell
$replicaData = Join-Path $env:LOCALAPPDATA 'EventSphere\module06-replica'
New-Item -ItemType Directory -Path $replicaData -Force | Out-Null
& 'C:\Program Files\MongoDB\Server\8.3\bin\mongod.exe' --dbpath $replicaData --bind_ip 127.0.0.1 --port 27223 --replSet eventsphereM6
```

In another PowerShell window inside `server/`, initialize the new replica set with the MongoDB driver already bundled by Mongoose. Wait for it to become primary before starting the API.

```powershell
@'
import mongoose from "mongoose";
import { setTimeout as delay } from "node:timers/promises";
const client = new mongoose.mongo.MongoClient("mongodb://127.0.0.1:27223/?directConnection=true");
await client.connect();
try {
  const admin = client.db("admin");
  if (!(await admin.command({ hello: 1 })).setName) {
    await admin.command({ replSetInitiate: {
      _id: "eventsphereM6", members: [{ _id: 0, host: "localhost:27223" }],
    } });
  }
  for (let attempt = 0; attempt < 60; attempt += 1) {
    if ((await admin.command({ hello: 1 })).isWritablePrimary) break;
    await delay(500);
  }
  if (!(await admin.command({ hello: 1 })).isWritablePrimary) throw new Error("Replica is still starting");
} finally {
  await client.close();
}
'@ | node --input-type=module

$env:MONGODB_URI = 'mongodb://127.0.0.1:27223/eventsphere?replicaSet=eventsphereM6'
```

Use this shell URI when seeding a disposable admin and starting the server. The earlier backend routes still work on standalone MongoDB. Submission and approval require the replica set.

## Backend commands

Run these from `server/`.

| Command | Purpose |
| --- | --- |
| `npm start` | Start the API with Node.js. |
| `npm run dev` | Start the API and restart it on source changes using Nodemon. |
| `npm run lint` | Check the JavaScript with ESLint. |
| `npm run format` | Apply Prettier to backend JavaScript and package metadata. |
| `npm run seed:admin` | Provision an administrator manually using the configured database and admin variables. |

The [architecture](docs/ARCHITECTURE.md#current-backend-folders) shows the current folder layout.

## Frontend commands

Run these from `client/` after `npm ci` (copy `client/.env.example` to `client/.env` if needed).

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Vite dev server at `http://localhost:5173` (`strictPort: true`). |
| `npm run build` | Bundle static production files into `client/dist/`. |
| `npm run preview` | Serve the production build locally (`http://localhost:4173`) for checks. |
| `npm run lint` | Check client JavaScript and JSX with ESLint. |
| `npm run format:check` | Check Prettier formatting across `client/`. |

See the [developer guide](docs/DEVELOPER_GUIDE.md) for setup and troubleshooting.

## Common problems

| Problem | Likely cause | Quick fix |
| --- | --- | --- |
| Backend exits immediately (`code 1`) on startup | Missing or invalid `.env` value (`JWT_SECRET` under 32 chars, invalid `PORT`, bad `MONGODB_URI`, or invalid `REMINDER_CRON`). | Copy `server/.env.example` to `server/.env`, generate a 32+ character `JWT_SECRET`, and check the exact error printed to `stderr`. |
| `MongoServerError: Transaction numbers are only allowed on a replica set member` | Connected to a standalone MongoDB instance instead of a replica set. | Start `mongod` with `--replSet` and run `rs.initiate()`, or use a MongoDB Atlas connection string. |
| `EADDRINUSE` or port permission error (`EACCES`) on Windows | Port `5000` (or test port) is already used by another app or reserved by Windows Hyper-V/WSL2. | Change `PORT` in `server/.env` (e.g. `5001` or `5050`) and update `CLIENT_URL` / frontend proxy if needed. |
| API keeps returning `401 Unauthorized` in the browser | Client requests are missing credentials, password/status rotated `tokenVersion`, or `NODE_ENV=production` is set over plain HTTP (`secure: true` cookie). | Send `withCredentials: true` in Axios, set `NODE_ENV=development` for local HTTP, and sign in again after password changes. |
| State-changing requests (`POST`, `PATCH`, `DELETE`) return `403 Forbidden` | Browser `Origin` header does not match `CLIENT_URL` (for example mixing `localhost` and `127.0.0.1`). | Make `CLIENT_URL` in `server/.env` match your exact frontend origin (`http://localhost:5173`). |
| File uploads fail with `400`, `413`, or `415` | Wrong `FormData` field name, file larger than `2`–`5 MB`, or renamed/invalid file failing magic-byte check. | Use the exact field name (`profileImage`, `bannerImage`, `logo`, `image`, `backgroundImage`, `document`) and a real JPEG/PNG/WEBP/PDF file within size limits. |
| Forgot-password or email dispatch returns `503` or fails silently | `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, or `EMAIL_FROM` are missing, blocked, or invalid. | Configure valid SMTP credentials in `server/.env` or inspect console logs during local development. |
| Socket.IO connects then drops, rejects handshake, or ignores typing | Missing cookie credentials (`withCredentials: true`), disallowed `Origin`, or typing bursts exceeding `12 events / 10s`. | Pass `{ withCredentials: true }`, verify `CLIENT_URL`, and debounce `typing:start` events in the client. |
| `REMINDERS_ENABLED=true` throws on startup | Invalid `REMINDER_CRON` syntax or non-numeric `EXPO_REMINDER_HOURS` / `SESSION_REMINDER_MINUTES`. | Set `REMINDER_CRON=*/15 * * * *` and positive integer reminder windows, or set `REMINDERS_ENABLED=false`. |
| `mongodump` / `mongorestore` command not found | MongoDB Database Tools package is not installed separately from MongoDB Server. | Install MongoDB Database Tools (`mongodump`, `mongorestore`) and add its `bin` folder to `PATH` or set `MONGODB_TOOLS_BIN`. |

## Submission documents

- [Final Project Context](docs/FINAL_PROJECT_CONTEXT.md)
- [Final Project Acceptance Report](docs/FINAL_PROJECT_ACCEPTANCE_REPORT.md)
- [Final Requirements Traceability](docs/FINAL_REQUIREMENTS_TRACEABILITY.md)
- [Final Screenshot Index](docs/FINAL_SCREENSHOT_INDEX.md)
- [Final User Guide](docs/FINAL_USER_GUIDE.md)
- [Final Demonstration Script](docs/FINAL_DEMONSTRATION_SCRIPT.md)
- [Final Backend Verification](docs/FINAL_BACKEND_VERIFICATION.md)
- [Final Privacy Review](docs/FINAL_PRIVACY_REVIEW.md)
- [Project Requirements](docs/PROJECT_REQUIREMENTS.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Database Schema](docs/DATABASE_SCHEMA.md)
- [Backend Api Contract](docs/BACKEND_API_CONTRACT.md)
- [Frontend Page Inventory](docs/FRONTEND_PAGE_INVENTORY.md)
- [Role Permissions](docs/ROLE_PERMISSIONS.md)
- [Socket Io Documentation](docs/SOCKET_IO_DOCUMENTATION.md)
- [Module 19 Image Sources](docs/MODULE_19_IMAGE_SOURCES.md)
- [Api Documentation](docs/API_DOCUMENTATION.md)
- [Frontend Page Api Mapping](docs/FRONTEND_PAGE_API_MAPPING.md)
- [Backup Restore Guide](docs/BACKUP_RESTORE_GUIDE.md)
