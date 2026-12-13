# EventSphere developer guide

Use this guide to run the MERN application, follow a request through the code and check changes locally. For the presentation workflow, see the [user manual](FINAL_USER_GUIDE.md).

## 1. Start a local installation

Use Node.js 24, npm and MongoDB Community Server. Expo approvals and reservations use transactions, so use a replica set. Open two PowerShell windows at the repository root. Keep the client and server folders together. The server reads the logo from the client and uses the client's locked PDF and QR packages.

**First installation**

```powershell
Set-Location client
npm ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
Set-Location ../server
npm ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
```

Choose one database workflow before starting the API.

| Workflow | Steps in the server folder |
| --- | --- |
| Existing or new development database | Follow the [replica set instructions](../README.md#start-a-local-replica-set). Configure the server environment below. For a new administrator, run `npm run seed:admin` once. Start with `npm run dev`. |
| Isolated classroom demonstration | Configure the server environment. Make sure `mongod` is available or set `MONGOD_BIN` to the executable path. Run `npm run demo`. The script prepares the local presentation database and starts the API. Keep the generated `server/temp/presentation/logins.csv` private. A previous presentation database can contain accounts and events from an earlier run. |

Both workflows use the same API port. Run only one at a time. In the second window run `cd client` and `npm run dev`. Open [the website](http://localhost:5173/) and [API health](http://localhost:5000/api/health). A working health endpoint confirms the server responds. Load **Explore Expos** to check a database read.

### Environment settings

| File | Values to check |
| --- | --- |
| `server/.env` | Set `PORT=5000`, `CLIENT_URL=http://localhost:5173`, a private random `JWT_SECRET` and the appropriate `MONGODB_URI`. Keep the JWT and cookie lifetimes aligned. |
| `server/.env` | For administrator seeding, set `ADMIN_NAME`, `ADMIN_EMAIL` and `ADMIN_PASSWORD`. Configure SMTP and `EMAIL_FROM` for real mail. Use sample accounts for demonstrations. |
| `client/.env` | Set `VITE_API_URL=http://localhost:5000/api`, `VITE_SOCKET_URL=http://localhost:5000` and `VITE_SITE_URL=http://localhost:5173`. Client variables are visible to users. Keep credentials on the server. |

Restart the affected process after environment changes. Use the same hostname throughout. Switching between localhost and 127.0.0.1 can break cookies and origin checks.

## 2. Find the code to change

| Task | Start here |
| --- | --- |
| Change a page or route | `client/src/routes/AppRoutes.jsx`, then the matching file in `client/src/pages`. Reuse layouts and components. |
| Trace sign-in | `client/src/context/AuthContext.jsx`, `client/src/services/authService.js` and `client/src/services/api.js`. The browser sends the HttpOnly cookie. |
| Trace Expo discovery | Open `client/src/services/attendeeDiscoveryService.js`. Its public request reaches `/api/expos/public` through `server/src/app.js` and `server/src/routes/expoRoutes.js`. Follow the controller import to the query and returned fields. |
| Modify a write operation | Inspect the route, validators, middleware, controller and model. Keep role, ownership and state checks on the server. Verify callers against the [API contract](BACKEND_API_CONTRACT.md). |
| Inspect live updates | Start with `client/src/context/RealtimeContext.jsx` and `server/src/sockets`. See [Socket.IO events](SOCKET_IO_DOCUMENTATION.md). |
| Change passes or branding | Check `server/src/services/emailTemplate.js`, `emailService.js`, `passAttachments.js` and `client/src/components/attendee/registration/downloadPass.js`. Keep the SVG and transparent PNG in `client/public` consistent. |

The three roles are admin, exhibitor and attendee. The organizer is the admin who created the Expo. See [permissions](ROLE_PERMISSIONS.md), [database schema](DATABASE_SCHEMA.md) and [architecture](ARCHITECTURE.md).

## 3. Refresh the public sitemap

Run these commands in `client` with the target API online. The generator reads Vite production-mode environment values and uses localhost defaults. Set `VITE_SITE_URL` to the website origin and `VITE_API_URL` to the corresponding API before generating a hosted copy.

```powershell
npm run sitemap
npm run build
```

Open [sitemap.xml](http://localhost:5173/sitemap.xml) and [robots.txt](http://localhost:5173/robots.txt). The static files are copied into `dist` by Vite. Regenerate after seeding a different database, publishing, archiving or changing the public catalog. If a request fails, check the API and rerun the command before publishing.

The sitemap includes home, Explore Expos, Contact and Privacy. It adds discoverable Expo pages, published floor plans, populated schedules and exhibitor directories, and their public detail pages. Filters, tokens, empty sections and private dashboards stay out. The submitted XML is a snapshot of the local demo.

The academic build keeps `noindex, nofollow` in `client/index.html`. Crawler rules do not control access. Before enabling public indexing, review privacy content, replace the localhost URLs, configure route-specific indexing for public pages and verify the deployed HTML, XML and plain-text responses. Serve the two files before the SPA fallback.

## 4. Verify a change

1. Run `npm run lint` in both folders and `npm run build` in the client. Earlier automated tests and raw logs are archived separately.
2. In separate browser profiles, sign in as the Expo owner and an exhibitor. Submit a booth request, inspect its documents and approve it. Refresh both views and confirm the allocation persists.
3. Register an attendee and open the PDF pass. Use an ongoing demo Expo to verify check-in. Confirm the same pass cannot be used twice.
4. Check that a signed-out visitor cannot open a dashboard and an attendee cannot open admin pages. Confirm that protected API operations enforce the same permissions.
5. Check narrow and wide layouts in both themes. Keep real credentials, database files, logs, private uploads and installed dependencies outside the submission.

## Troubleshooting

| Symptom | First check |
| --- | --- |
| API starts but approvals fail | Check the selected MongoDB URI and whether the replica set has an elected primary. |
| Login expires or a write returns 403 | Check the browser origin, cookies, role and Expo owner. Keep origin validation enabled. |
| No Expo appears | Clear filters, then inspect publication status and event dates in the connected database. |
| No confirmation email | Check SMTP configuration and the recipient inbox. Verify the saved registration before retrying. |
| A public link opens the home page on refresh | Check the hosting rewrite for client routes and exclude static files and API paths from it. |
