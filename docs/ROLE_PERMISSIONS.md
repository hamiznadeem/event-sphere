# Roles and permissions

The implemented account roles are `admin`, `exhibitor` and `attendee`. A public visitor accesses public projections without a session. An organizer is the administrator who owns the Expo. Express and Socket.IO enforce access independently of frontend route guards. [Technical handover](FINAL_PROJECT_CONTEXT.md) · [Final acceptance evidence](FINAL_PROJECT_ACCEPTANCE_REPORT.md)


This matrix is a proposed interpretation of the [source requirements](PROJECT_REQUIREMENTS.md#functional-requirements-from-aptech). Admin means an organizer account. An expo owner is the admin who created the expo. Each signed-in user has one role. Public routes and guest activities do not confer an account role.

## Access matrix

A dash means the role has no additional access to that operation. Public rows also apply to signed-in users.

| Resource and operation | Guest | Admin / Organizer | Exhibitor | Attendee |
| --- | --- | --- | --- | --- |
| Browse upcoming and ongoing published expos and their banners | Public | Public | Public | Public |
| Browse published schedules, approved exhibitor directory and public floor plans | Eligible public views | Eligible public views | Eligible public views | Eligible public views |
| Sign up | Attendee or exhibitor | Admin account provisioned by trusted operator | Own account available after signup and separate login | Own account available after signup and separate login |
| Login and request/reset password | Any account | Own credentials | Own credentials | Own credentials |
| Read own profile, update name and phone, or manage own picture | — | Self | Self | Self |
| Open a generated profile photo URL | Public by URL | Public by URL | Public by URL | Public by URL |
| List accounts, view account details | — | Admin, safe account fields | — | — |
| Activate or deactivate accounts | — | Admin, exhibitor and attendee accounts only | — | — |
| Change password or sign out | — | Self | Self | Self |
| Manage own privacy choices | — | Planned | Planned | Planned |
| Read administrative expo lists, details, and banners in any state | — | All expos | — | — |
| Create an expo | — | Becomes the creator | — | — |
| Edit, manage banners, change lifecycle state, or delete an eligible expo | — | Expo creator only | — | — |
| Read retained expo-related records in later modules | — | Scope of the related feature | Own applications and eligible booth history | Own registrations, saved items, and notification history |
| Browse company profile, logo, products, and services in an Expo directory | Eligible public projection | Eligible public projection | Eligible public projection | Eligible public projection |
| Manage company details, logo, products, staff, and business documents | — | Read safe company records | Own profile only | — |
| Submit and track an Expo application or withdraw it while pending | — | Read safe application records | Own application to an open published expo | — |
| Download an attached private document | — | Expo creator for a pending or approved application containing that document | Own documents | — |
| Upload or remove business documents | — | — | Own files. Pending or approved references block removal. | — |
| Approve or reject applicant | — | Owned expo | View own decision | — |
| Create, edit, publish, or remove floor plans and manage booths | — | Expo creator before start, subject to dependencies | — | — |
| Read floor plans and booths | Published projection | Management detail for all expos | Public view and eligible availability | Published projection |
| Read reservation history | — | Safe management detail for all expos | Own reservations | — |
| Request a booth | — | May directly allocate for an eligible approved application in an owned expo | Approved exhibitor, one active request per expo | — |
| Review requests and cancel allocations | — | Expo creator. Approved allocations can only be cancelled by the creator before the start | Cancel own pending request before start | — |
| Edit booth-specific showcase | — | Planned | Planned | — |
| Read staff information held for operations | — | Owned expo | Own held booth | — |
| List and manage speaker profiles, private contacts, images and active status | — | All admins, subject to session dependencies | — | — |
| Read administrative sessions and schedules | — | All admins, all session statuses | — | — |
| Create, edit, publish, cancel, complete or delete eligible sessions and assign speakers | — | Expo creator only, subject to lifecycle and timing rules | — | — |
| Browse the public session and speaker directories | Eligible public fields | Eligible public fields | Eligible public fields | Eligible public fields |
| Open a generated speaker image URL | Active speaker in a visible agenda | Public access and private admin preview | Active speaker in a visible agenda | Active speaker in a visible agenda |
| Manage optional attendee profile | — | — | — | Own profile |
| View expo registration availability | Public | Public | Public | Public |
| View event registration history | — | Read records and summaries for all expos | — | Own records, including cancelled expos |
| Register or cancel event participation | — | Cancel active registrations for an owned published expo before it starts, with a reason | — | Register or cancel own booking before a published expo starts, subject to eligibility |
| Change attendee capacity or registration gate | — | Expo creator, subject to capacity and lifecycle rules | — | — |
| View public session seat availability | Public | Public | Public | Public |
| Register for or cancel a session | — | Expo creator may cancel with a reason before the session starts | — | Own booking before start. Creation requires an active Expo booking. |
| Read session registration history | — | All admins, with safe attendee fields | — | Own records |
| Save or remove Expo and Session bookmarks | — | — | — | Own saved items. Targets must be public when added. |
| View a personal schedule | — | — | — | Own current registered activities |
| Initiate attendee–exhibitor inquiry | — | — | Reply as participant | Active registered attendee to an approved, visible exhibitor at that expo |
| Initiate exhibitor–organizer inquiry | — | Expo creator can start or reply to pending and approved exhibitors | Pending or approved applicant can start or reply to the Expo creator | — |
| Initiate exhibitor–exhibitor chat | — | — | Approved exhibitors holding adjacent booths in that expo | — |
| Read chat history | — | Own conversations | Own conversations | Own conversations |
| Send messages, mark incoming messages read or join a chat room | — | Eligible participant | Eligible participant | Eligible participant |
| Receive private chat delivery, typing or presence | — | Eligible participant | Eligible participant | Eligible participant |
| List, read, count or dismiss personal notifications | — | Self | Self | Self |
| View or update notification preferences | — | Self | Self | Self |
| Receive live notification and unread-count events | — | Own valid sessions | Own valid sessions | Own valid sessions |
| Subscribe or unsubscribe from live public Expo updates | — | Published and unended Expo | Published and unended Expo | Published and unended Expo |
| Record a digital booth view for analytics | — | — | — | Self with active expo registration and analytics consent |
| View role dashboard | — | Platform aggregates and own Expo business counts | Own totals | Own totals |
| View Expo analytics, export CSV or subscribe to analytics hints | — | Expo creator | — | — |
| Read own exhibitor Expo contributions and attributed digital views | — | — | Own participating Expo | — |
| Manage analytics consent | — | — | — | Self |
| Submit and manage ratings | — | Moderate owned Expo feedback | Approved Expo, own feedback | Eligible Expo, Session or exhibitor, own feedback |
| Read active rating summaries | — | Owned Expo | Eligible Expo and own approved exhibitor target | Eligible targets |
| Submit, read and reply to support tickets | — | Shared general or owned Expo queue | Own general or eligible Expo tickets | Own general or eligible Expo tickets |
| Assign, prioritize or resolve a support ticket | — | Shared general or owned Expo queue | — | — |
| Reopen or close a resolved ticket | — | Accessible ticket | Own ticket | Own ticket |

## Frontend access

Public layouts show published information and sign-in links. Role paths are `/admin`, `/exhibitor`, and `/attendee`. Load the current user before rendering protected pages. Redirect signed-out users to login with a validated internal return path and show an access-denied screen for a signed-in user with the wrong role. Build menus and role-specific actions from the current role and eligible resource state. The frontend route plan lists paths, layouts, and navigation.

## Server enforcement

- Module 03 covers `/api/auth`, Module 04 covers `/api/users`, and Module 05 covers `/api/expos`. Module 06 adds `/api/exhibitors`, `/api/applications`, and the nested public exhibitor directory.
- Read the user ID from a verified JWT and look up the role, active state, and token version. Ignore role, owner ID, sender ID, and self-route user ID in client input.
- Run `protect` before `authorize(...allowedRoles)`. The former verifies the cookie and attaches the current account. The latter checks its current database role. Resource ownership checks belong with the relevant feature. Auth writes require the trusted browser origin.
- Allow administrative Expo reads for any admin. Compare `createdBy` with the signed-in admin ID before each Expo change. Private banner reads require an admin session. Future nested writes and reports must check both their relationship to the expo and their feature's access rules.
- Resolve self-service records by authenticated user. For exhibitor reservations and booth edits, check approval or the current holder in the relevant mutation. For attendee actions, check event registration and the current cycle where required.
- Include active exhibitors with an approved application to the exact publicly visible expo. Public data excludes private files, contacts, staff, review information, and User data.
- Module 07 applies that eligibility to allocated booth summaries. Pending reservations expose occupancy without company identity. Inactive exhibitors retain allocations while their company details are hidden.
- A floor or speaker image outside the caller's readable scope returns 404, including when a private preview request has no valid session.
- Conversation membership permits history for retained threads. Validate current expo state and conversation eligibility before each send. For an attendee thread, eligibility includes active registration, exhibitor approval and active accounts. Public listing sharing controls discoverability and thread creation. For exhibitor neighbors, eligibility includes an active adjacent allocation. Admins have access to chat when they are participants.
- Join private user rooms by authenticated identity and private conversation rooms only after checking membership. Published expo rooms carry public invalidation hints only. Owner analytics use a separate admin-only room. Recheck or revoke room eligibility on account, expo, or session changes.
- Use `401` for a missing or invalid session, `403` for a role or action the caller cannot use, `404` for a private resource outside the caller's readable scope, and `409` for an action that conflicts with current data. See the [API error contract](API_DOCUMENTATION.md#shared-contracts).

## Module 15 access verification

The local defensive review exercised self access, scoped Expo creators, support and private document reads, recipient-only socket events, and guest access. Ticket numbers, guessed record IDs and live room identifiers confer no permission. Verified controls

## Module 16 role acceptance

The connected demonstration uses a creator and unrelated admin, two exhibitors and two attendees. It checks private document reads, creator analytics, participant message history and support queue scope. Existing suites supply invalid and stale sessions, role checks, historical reads and activation races. Connected role workflows
