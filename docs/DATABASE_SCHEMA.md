# MongoDB schema plan

The final runtime inventory reconciles 20 model files and 92 actual indexes including default identifiers. It uses an isolated MongoDB replica set to check live indexes alongside the schema declarations. [Final backend verification](FINAL_BACKEND_VERIFICATION.md) · [Model relationships and setup](FINAL_PROJECT_CONTEXT.md)


This is the proposed logical schema. Each collection maps to one Mongoose model. References use ObjectId unless stated otherwise. Each document has a generated `_id` and required UTC `createdAt` and `updatedAt` timestamps set by the server. A dash indicates an absent optional field. Null defaults are explicit. Trim and bound user strings, whitelist update fields, and check that referenced documents exist and belong to the expected expo.

In the index lists, keys use ascending order unless marked `desc`. A unique index is a database constraint. Install and verify these indexes before accepting dependent writes. Size limits, enum names, and match rules are proposed contract values.

## users

**Purpose.** Store user accounts, basic profiles, and authentication state. Module 04 reuses the Module 03 fields in the same collection.

| Field | Type | Required | Default | Validation or relationship |
| --- | --- | --- | --- | --- |
| `name` | String | Yes | — | Trimmed. The API requires two or more characters and at most 100 JavaScript UTF-16 code units, consistent with the schema maximum. |
| `email` | String | Yes | — | Valid normalized lowercase address, up to 254 chars. |
| `password` | String | Yes | — | bcrypt hash with cost 12. Plaintext is accepted at the account creation boundary and hashed before the save. Excluded from normal queries. |
| `role` | Enum string | Yes | — | `admin`, `exhibitor`, `attendee`. Trusted operator provisions admin. |
| `phone` | String | No | — | Trimmed, up to 40 characters. The profile route accepts 7–15 digits with common formatting. Leading zeros are preserved. |
| `profileImage` | String or null | No | — | Relative URL with a generated filename under `/uploads/profiles/`. Removal stores null. The file bytes stay on disk. |
| `isActive` | Boolean | Yes | `true` | Disabled accounts cannot authenticate. Admin status changes are restricted to exhibitor and attendee accounts. |
| `tokenVersion` | Integer | Yes | 0 | Increments atomically on password reset, password change, or account deactivation. A JWT only works while its version matches the active account. |
| `passwordResetToken`, `passwordResetExpires` | String, Date | No | — | Private SHA-256 digest and expiry for a 15-minute reset. Excluded from normal queries. |
| `passwordChangedAt`, `lastLogin` | Dates | No | — | Server times for the most recent password change/reset and successful sign-in. |

**Indexes.** Unique `email`. Partial unique `passwordResetToken` for string digests. The reset write matches the digest and future expiry and clears both fields. A TTL index on a user field would delete the account.

**Later fields.** Decisions on `privacyNotice: {version, acknowledgedAt}` and `preferences` remain open. The plan defaults analytics consent and public exhibitor sharing to off and session reminders to on. A future `exhibitorProfile` object holds company name (2–120), description (up to 2,000), categories and products (up to 20 labels of 1–80 characters), private contact email and phone (up to 40 characters), and optional logo metadata. Require a company name and category before applying to an expo.

## expos

**Purpose.** Store event metadata, the creator, and the lifecycle state. Admins can read all expo records. The creator controls changes.

| Field | Type | Required | Default | Validation or relationship |
| --- | --- | --- | --- | --- |
| `createdBy` | ObjectId | Yes | — | Immutable reference to `User`. The API takes the ID from the creating admin's session. |
| `title`, `description`, `theme` | Strings | Yes | — | Trimmed, with ranges of 2–120, 1–3,000, and 1–120 characters. Titles may repeat. |
| `venue`, `address`, `city`, `country` | Strings | Yes | — | Trimmed, with ranges of 2–160, 2–240, 2–100, and 2–100 characters. |
| `startDate`, `endDate` | Dates | Yes | — | UTC instants. End must be later than start. |
| `timezone` | String | Yes | `UTC` | IANA timezone for agenda dates. Legacy records without the field use UTC. Stored date instants stay the same. |
| `registrationDeadline` | Date or null | No | — | Shared deadline for exhibitor applications and attendee registrations, at or before the start. |
| `attendeeCapacity` | Number or null | No | `null` | Positive safe integer for a finite capacity. Null means unlimited. |
| `attendeeRegistrationOpen` | Boolean | Yes | `true` | Manual registration gate. Publication, dates, deadline and capacity also determine availability. |
| `bannerImage` | String | No | — | Relative path under `/uploads/expos/`. The file bytes stay on disk. |
| `status` | Enum string | Yes | `draft` | `draft`, `published`, `completed`, or `cancelled`. Completed and cancelled records are retained and read-only. |
| `publishedAt` | Date | No | — | Set when published and cleared when returned to draft. |
| `__v` | Integer | Yes | 0 | Internal Mongoose version used to reject conflicting saves. Banner writes advance the same version. |

**Indexes.** `(status, startDate, _id)` supports lifecycle-filtered listing and the default public sort. `(createdAt desc, _id desc)` supports the default admin sort. A sparse `bannerImage` index supports exact path lookups before file serving.

**Relationships.** Expo applications, floor plans, booths, reservations and sessions reference Expo IDs. Linked records protect deletion. Pending and approved applications or reservations protect unpublishing and date changes. Adjustments to the event window must keep all non-cancelled sessions inside it.

## exhibitors

One company profile per exhibitor account. A unique, immutable user ObjectId references User. Authentication and roles stay in the User collection.

| Fields | Meaning |
| --- | --- |
| companyName, companyDescription, industry | Trimmed strings of 2–120, 1–3,000, and 2–100 characters. |
| address, city, country | Private street address of 2–240 characters and city and country of 2–100 characters each. |
| website, businessEmail, businessPhone | Optional HTTP(S) website up to 300 characters, required normalized business email, and required string phone with 7–15 digits. |
| logo | Optional relative URL for a generated company logo. |
| documents | Up to 10. ObjectId, title, type, original and stored name, MIME type, size, and upload time. Stored names are omitted from responses. |
| products | Up to 30. ObjectId, name, description, optional category, product/service type, optional image URL, and timestamps. |
| staff | Up to 20. ObjectId, name, designation, optional private email and phone, and timestamps. |
| createdAt, updatedAt, __v | Mongoose timestamps and an internal version for conditional profile saves. |

The unique user index enforces the one-to-one relationship. The company-name index supports the default sort. Sparse logo and product image indexes support lookups for authorized file reads. MongoDB stores metadata and relative paths. The filesystem holds the bytes.

## expoapplications

New combined submissions store an optional immutable `requestedBooth` with the Booth reference `booth` and the submitted `boothNumber` and `floorName`. On approval the linked BoothReservation is created as approved with allocation type self. The existing unique indexes protect active allocations.

One retained application per expo and exhibitor company. Both fields are ObjectId references. The reviewer is also a User reference.

| Fields | Meaning |
| --- | --- |
| expo, exhibitor | Required Expo and Exhibitor references. |
| purpose, requirements | Purpose requires 2–1,000 characters. Requirements is optional and limited to 1,000 characters. |
| documentIds | One to ten submitted document ObjectIds on the referenced Exhibitor. Captures the attachments at submission. |
| status | pending by default. Terminal decisions are approved, rejected, and withdrawn. |
| reviewedBy, reviewedAt, rejectionReason | Creator reviewer ID, decision time, and rejection reason when applicable. |
| createdAt, updatedAt | Automatic timestamps. createdAt serves as submission time. |

Unique (expo, exhibitor) prevents duplicates and resubmission. Status and date indexes support Expo and exhibitor application queries. Company details are read through the profile reference. History retains the decision and file references. Removing an unprotected file can leave a historical attachment ID without file bytes. Pending and approved references are protected.

Module 06 uses transactions to coordinate application submission and approval with Expo and profile writes. Internal versions change inside the transaction to create a write conflict when competing operations overlap.

## floorplans

A floor belongs to one Expo and records its creating admin.

| Fields | Type and validation |
| --- | --- |
| `expo`, `createdBy` | Required immutable ObjectId references to Expo and User. |
| `name`, `normalizedName`, `hallName` | Name and hall 2–80 characters. The normalized name is derived by trimming and lowercasing the name. |
| `description`, `floorNumber` | Optional description up to 2,000 characters. Floor number is a whole number from −100 to 100, default 0. |
| `width`, `height` | Required whole-number layout dimensions from 1 to 10,000. |
| `backgroundImage`, `isPublished` | Relative generated image URL or null. Published defaults to false. |
| `createdAt`, `updatedAt` | Mongoose timestamps. |

Unique index on `(expo, normalizedName)`. Query indexes on `(expo, isPublished, floorNumber)` and `backgroundImage`.

## booths

A booth belongs to a FloorPlan and repeats the same Expo reference for expo-level filtering and unique booth numbers.

| Fields | Type and validation |
| --- | --- |
| `expo`, `floorPlan` | Required immutable ObjectId references to the same expo layout. |
| `boothNumber`, `name`, `description` | Booth number is required, trimmed and uppercased, up to 40 characters. Name and description are optional, up to 120 and 2,000 characters. |
| `type`, `facilities` | Type is standard, premium, corner, or custom. Facilities default to an empty list with at most 20 items, each 1–80 characters. |
| `size` | Physical width and length from 0.01 to 1,000 meters. Unit defaults to `meter`. |
| `position` | Logical rectangle with whole numbers `x,y,width,height`. Coordinates begin at zero, dimensions are positive, the rectangle stays within the floor, and interiors do not overlap. |
| `status`, `currentReservation` | Status is available, reserved, allocated, or unavailable. Defaults are available and null. The optional ObjectId references the current BoothReservation. |
| `createdAt`, `updatedAt` | Mongoose timestamps. |

Unique index on `(expo, boothNumber)`. Query indexes on `(floorPlan, status)` and `(expo, status, createdAt desc)`. A floor supports 300 booths. Reservation history prevents permanent booth deletion, and a published floor must retain at least one booth.

## boothreservations

A separate record retains each request, review, or allocation without losing past decisions when the booth is released.

| Fields | Type and validation |
| --- | --- |
| `expo`, `floorPlan`, `booth`, `exhibitor`, `application` | Required immutable ObjectId references. The application must match the expo and company when claimed or approved. |
| `status`, `allocationType` | Status defaults to pending and supports approved, rejected, or cancelled. Type is self or manual and defaults to self. |
| `notes`, `rejectionReason`, `cancellationReason` | Optional trimmed strings up to 1,000 characters. A rejection or cancellation route requires a reason of at least 2 characters. |
| `reviewedBy`, `reviewedAt`, `cancelledBy`, `cancelledAt` | Set by the server on review, allocation or cancellation. Actor IDs reference User. |
| `createdAt`, `updatedAt` | Mongoose timestamps. |

Two partial unique indexes apply to pending and approved rows. The `booth` index allows one active reservation per booth. The `(expo, exhibitor)` index allows one active reservation for that company at an expo. The approved application is already unique for the same expo and company. Terminal records remain available for history and do not occupy those active slots. Listing and dependency indexes cover exhibitor, expo and status, floor and status, and booth history.

## speakers

One reusable profile can be referenced by many sessions in different expos. Speakers are managed by admins and have no login account of their own.

| Field | Validation or relationship |
| --- | --- |
| `name`, `designation`, `biography` | Required. Name and designation have 2–120 characters and biography has 2–3,000. |
| `organization`, `expertise` | Optional organization with 2–120 characters. Up to 20 expertise entries, each 1–80 characters. |
| `email`, `phone`, `website`, `linkedin` | Optional contact details. Email and phone are private. Website uses HTTP(S), and LinkedIn must point to a user profile. |
| `profileImage` | Generated relative path under `/uploads/speakers/`, default `null`. |
| `isActive` | Boolean, defaults to true. |
| `createdBy`, `createdAt`, `updatedAt` | Immutable admin reference and automatic timestamps. |

Indexes cover name order and exact image path. The admin can delete only an unreferenced speaker. Deactivation is blocked when a future or ongoing published session in a draft or published expo uses the speaker. Historical session references are preserved.

## sessions

Each session belongs to one expo and can reference a floor plan in that expo. The `speakers` array forms a many-to-many relationship using ObjectIds.

| Field | Validation or relationship |
| --- | --- |
| `expo`, `createdBy` | Required immutable references to Expo and the creating admin. |
| `title`, `description`, `venue` | Required trimmed text. Lengths 2–120, 1–3,000 and 2–160 characters. |
| `sessionType` | Seminar, workshop, keynote, presentation, panel, networking or other, stored in lowercase. |
| `speakers`, `floorPlan` | Up to ten distinct Speaker IDs, initially empty. Optional FloorPlan reference defaults to `null`. |
| `venueKey` | Internal normalized venue name using lowercase and single spaces for comparisons within the expo. |
| `startTime`, `endTime` | Required UTC instants within Expo dates. End is strictly later than start. |
| `capacity`, `registrationRequired` | Required integer 1–100,000. A boolean registration requirement defaults to true. |
| `status` | Draft, published, completed or cancelled, stored in lowercase. Defaults to draft. |
| `publishedAt`, `cancelledAt`, `cancelledBy`, `cancellationReason` | Lifecycle audit fields set by the server. |
| `createdAt`, `updatedAt` | Automatic timestamps. |

Indexes cover `(expo, status, startTime)`, `(expo, venueKey, status, startTime)`, `(speakers, status, startTime)` and `floorPlan`. A transaction writes the Expo version and each involved Speaker version before checking conflicting schedules. Venue conflicts are scoped by expo and speaker conflicts span expos. Published sessions occupy their slots even when their parent expo is still a draft. A cancelled parent releases its speaker slots and retains its session records. Deletion of an expo, floor or speaker is blocked while any session references it.

## attendees

An optional one-to-one profile for a User with the attendee role. The indexed, immutable `user` reference is unique. The User model remains the source of account and contact fields.

| Field | Validation or relationship |
| --- | --- |
| `user` | Required ObjectId referencing User. |
| `organization`, `jobTitle`, `bio` | Optional trimmed text, up to 120, 100 and 500 characters respectively. |
| `interests` | Up to ten distinct trimmed strings of 1–50 characters. Defaults to an empty array. |
| `createdAt`, `updatedAt` | Mongoose timestamps. |

## eventRegistrations

The 13 December extension adds an optional legacy-compatible `visit` subdocument with phone, purpose, optional organization and jobTitle, and server-set termsAcceptedAt. All new API registrations require the visit fields and explicit consent. A successful admission sets `checkedInAt` and `checkedInBy` (creator User reference) in one transaction. Existing records need no migration. Pass numbers derive from Expo and registration IDs and a server signature. No image or PDF is stored.

Each record connects an attendee User with one Expo. One User may have one active registration per expo and multiple historical records.

| Field | Validation or relationship |
| --- | --- |
| `expo`, `attendee` | Required immutable ObjectIds referencing Expo and User. |
| `status` | `registered` (default) or `cancelled`. |
| `registeredAt` | Server timestamp set at creation. |
| `cancelledAt`, `cancelledBy`, `cancellationReason` | Cancellation timestamp, responsible User reference, and a reason up to 500 characters. |
| `createdAt`, `updatedAt` | Mongoose timestamps. |

The partial unique index on `(expo, attendee)` applies only to `registered` records. After cancellation a new eligible registration gets its own ID. Compound indexes on expo or attendee, status, registration date and ID support queries. Capacity comes from counting current `registered` records in the same transaction after a shared Expo write. Account deactivation leaves existing registrations and their capacity slots intact. Expo cancellation leaves records unchanged and the Expo's status conveys the event cancellation. Old Expo documents use the defaults of unlimited capacity and an open manual gate without a migration.

## sessionRegistrations

| Field | Validation or relationship |
| --- | --- |
| `session`, `expo`, `attendee`, `eventRegistration` | Required immutable ObjectIds. Parent EventRegistration belongs to the same User and Expo, and the Session belongs to the Expo. |
| `status` | `registered` (default) or `cancelled`. |
| `registeredAt` | Server timestamp set at creation. |
| `cancelledAt`, `cancelledBy`, `cancellationReason` | Cancellation audit fields. Reasons accept trimmed text up to 500 characters. |
| `createdAt`, `updatedAt` | Mongoose timestamps. |

A partial unique index on `(session, attendee)` applies to registered records. Additional indexes support per-session and per-attendee lists, Expo filtering and parent registration cancellation. A new booking after cancellation uses a new record. Seat counts come from registered rows.

## bookmarks

| Field | Validation or relationship |
| --- | --- |
| `attendee` | Required immutable User reference. |
| `bookmarkType` | Immutable `expo` or `session`. |
| `expo` | Required immutable Expo reference. |
| `session` | Immutable Session reference for a session bookmark. Defaults to null for Expo bookmarks. |
| `createdAt`, `updatedAt` | Mongoose timestamps. |

The unique compound index uses `(attendee, bookmarkType, expo, session)`. The attendee and creation-date index supports owner lists. A new bookmark checks visibility inside a transaction that also coordinates with Expo and Session publication changes. Read projections check current availability. Bookmark references do not prevent deletion or reserve capacity.

## conversations

**Purpose.** Identify a unique pair of participants in one expo context.

| Field | Type | Required | Default | Validation or relationship |
| --- | --- | --- | --- | --- |
| `expo` | ObjectId | Yes | — | Immutable Expo reference. |
| `conversationType` | Enum string | Yes | — | `attendee_exhibitor`, `exhibitor_organizer`, `exhibitor_exhibitor`. |
| `participants`, `createdBy` | ObjectId array and ObjectId | Yes | — | Two distinct User references. Creator is one participant. |
| `participantKey` | String | Yes | Derived | Join the sorted User IDs with a colon. |
| `lastMessage`, `lastMessageAt` | ObjectId and date | No | `null` | Save the Message and advance its preview and activity time together. |

**Indexes.** Unique `(expo, conversationType, participantKey)`. `(participants, updatedAt desc, _id desc)` for inbox lists. The model uses timestamps and the updated time reflects thread creation or the latest message. Expo history protects against deletion.

## messages

**Purpose.** Durable conversation history and deduplication when a send is retried.

| Field | Type | Required | Default | Validation or relationship |
| --- | --- | --- | --- | --- |
| `conversation`, `sender` | ObjectId | Yes | — | Immutable references to Conversation and the sending User. |
| `clientMessageId` | String | Yes | — | Lowercase UUID v4. A retry reuses the same value and same text. |
| `content` | String | Yes | — | Trimmed plain text, 1–2,000 Unicode code points. |
| `readAt` | Date | No | `null` | Set once for incoming messages marked read by the recipient. |
| `createdAt`, `updatedAt` | Date | Yes | Automatic | Creation order is stable within a conversation, with ID as a tie-breaker. |

**Indexes.** Unique `(conversation, sender, clientMessageId)`. `(conversation, createdAt desc, _id desc)` for history and `(conversation, readAt, sender)` for unread messages.

## notifications

**Purpose.** The Module 12 `Notification` model stores personal in-app notices, including optional reminders.

| Field | Type | Required | Default | Validation or relationship |
| --- | --- | --- | --- | --- |
| `recipient` | ObjectId | Yes | — | References the active recipient's `User`. |
| `sender`, `expo` | ObjectId or null | No | `null` | References `User` and `Expo` when applicable. |
| `type` | Enum string | Yes | — | The 31 implemented values in `notificationTypes.js`. |
| `relatedType`, `relatedId` | String, ObjectId | No | — | Identifies an expo, application, reservation, event registration, session, session registration, conversation, feedback or support ticket. |
| `title`, `message` | Strings | Yes | — | Server-generated from allowlisted data. Max 120 and 500 chars. |
| `deduplicationKey` | String | No | Derived by service | Unique for a recipient when present. A reminder includes the resource ID and UTC start time. A tracked edit uses the source version. |
| `isRead`, `readAt` | Boolean, Date or null | Yes, No | `false`, `null` | Marked together when read the first time. |
| `dismissedAt` | Date or null | No | `null` | A dismissed notice stays in storage and out of the inbox. |
| `createdAt`, `updatedAt` | Date | Yes | Automatic | The inbox sorts by creation time with ID as a tie-breaker. |

**Indexes.** Partial unique `(recipient, deduplicationKey)` for string keys. Inbox, unread, type, and Expo indexes start with `(recipient, dismissedAt)`. The typed inbox uses `(recipient, dismissedAt, type, createdAt desc, _id desc)` for stable ordering. A fresh database has 72 declared indexes, plus MongoDB's implicit ID indexes. Startup adds the current typed index and does not drop the previous one on existing databases. Inspect query plans and obtain operator approval before retiring a redundant index. Index evidence Reminder scans use `Session(status, startTime)` and `Bookmark(session, bookmarkType)` alongside the existing Expo and registration indexes.

`User.notificationPreferences` stores four Booleans. Existing accounts with omitted values receive the defaults in the [notifications API contract](API_DOCUMENTATION.md#module-12-notifications-and-live-updates).

## AnalyticsEvent

**Purpose.** Consented digital booth view data for aggregate reports. A digital view does not measure physical visits.

| Field | Type | Required | Default | Validation or relationship |
| --- | --- | --- | --- | --- |
| `user`, `expo`, `booth`, `floorPlan` | ObjectId | Yes | — | Verified public booth and floor relationship with consent and active Expo registration at capture. |
| `exhibitor`, `reservation` | ObjectId or null | No | null | Approved current allocation at capture, when applicable. |
| `eventType` | Enum string | Yes | — | `booth_view`. |
| `bucketDay` | Date | Yes | Derived | UTC start of day from server time. Count at most one view per attendee/booth per day. |
| `createdAt`, `expiresAt` | Date | Yes | Derived | Server capture time and expiry 90 days later. |

**Indexes.** Unique `(user, booth, bucketDay)`. `(expo, createdAt)` and `(exhibitor, createdAt)` support report queries. TTL on `expiresAt` uses a zero offset. Queries exclude expired rows. The unique index prefix supports deleting an attendee's records when consent is withdrawn.

`User.analyticsConsent` is a Boolean defaulting to false. Updating it shares the User coordination record used by tracking and deactivation. Additional indexes support owned Expo activity, Expo and Session registration trends, and created-by conversation aggregates. See analytics metrics and retention.

## Feedback

| Field | Constraint |
| --- | --- |
| `user,expo,feedbackType` | Required immutable references and target type (`expo,session,exhibitor`). |
| `session,exhibitor` | Immutable nullable relationships. Exactly the matching child reference is required for Session or exhibitor ratings. |
| `rating,comment` | Integer from 1 to 5 and optional trimmed text up to 2,000 characters. |
| `status,withdrawnAt` | Active by default. Hidden and withdrawn stay in storage. Withdrawal has a timestamp. |
| `moderationReason,moderatedBy,moderatedAt` | Last creator moderation data. Restore removes the hide reason. |
| `createdAt,updatedAt,__v` | Timestamps and optimistic concurrency. |

**Indexes** Unique `(user,expo,feedbackType,session,exhibitor)`, personal `(user,createdAt,_id)`, Expo aggregate `(expo,feedbackType,status,rating)`, Expo list `(expo,createdAt,_id)`, and exhibitor lookup `(exhibitor,status)`. Personal and Expo lists sort newest first by default.

## SupportTicket

| Field | Constraint |
| --- | --- |
| `ticketNumber` | Immutable server-generated reference with a unique index. |
| `createdBy,expo,category` | Immutable creator, optional Expo and allowed category. A null Expo represents the general queue. |
| `subject,description` | Required validated plain text. |
| `priority,status` | Default medium and open. Status enum includes in-progress, resolved and closed. |
| `assignedTo` | Nullable active admin at assignment time. Expo ownership determines which admins can access the ticket. |
| `resolvedBy,resolvedAt,resolutionNote` | Most recent resolution, retained on reopen. |
| `closedBy,closedAt,lastReplyAt` | Last closure and latest reply metadata, initially null. |
| `createdAt,updatedAt,__v` | Timestamps and optimistic concurrency. |

**Indexes** Unique ticket number, author and creation order, Expo and creation order, Expo plus status and creation time, and assignee plus status.

## SupportReply

| Field | Constraint |
| --- | --- |
| `ticket,sender,senderRole` | Immutable ticket, user and the user's role when sending. |
| `message,createdAt` | Immutable validated plain text and server time. |

**Index** `(ticket,createdAt,_id)` for stable, paginated chronological reads. Reply creation, parent `lastReplyAt` and notification persistence share one transaction. See the feedback and support workflows.

## Write rules

- Use atomic upserts filtered by the unique resource pair for registration and bookmark records. Reapply the intended change after a simultaneous insert conflicts, preserving the independent state. An effective session registration requires a scheduled session, active event registration, and matching cycle. A reminder additionally requires a bookmark and enabled preference.
- Change a booth and its current reservation together in a MongoDB transaction. Update the common Expo version in the same transaction to coordinate geometry, parent lifecycle, and reservation changes. Physical allocation and reservation status match at commit. A competing or repeated active claim returns 409.
- Use expected versions for admin changes. Where multiple documents form an invariant, use a transaction with a conditional write to the shared record touched by competing paths so a concurrent update conflicts. Examples include deleting a draft while creating its first child, resizing a floor while adding a booth, and concurrent geometry edits. Plan a transaction-capable MongoDB environment for those phases.
- Allow hard deletion of eligible empty draft expos, unpublished floors without booths or history, and eligible booths without reservation history. Keep at least one booth on a published floor. Session references block Expo and floor deletion while retained. Cancel or complete expos to retain linked records. Feedback blocks removal of its Expo and Session. SupportTicket blocks removal of its Expo. Account deactivation retains historical references.
- Generate public exhibitor listings from approved applications joined to current active profiles with sharing enabled. Keep application review snapshots and private contact fields out of public projections. Keep a durable file reference before returning download access.
- Apply privacy revocation when filtering data for reports and remove eligible consented events according to the approved policy. Check consent and persist an event in a write sequence coordinated with withdrawal so delayed writes cannot restore withdrawn data. Store no raw message body in analytics.
- Keep counters and reports derived from these records. Export reads use the same expo-owner and date filters as the dashboard. A separate reporting, upload, workshop, speaker, consent-event or appointment collection is unnecessary for the proposed workflows.

## Module 16 integrity verification

The existing live test compares every declared index and relevant unique, partial and TTL options with the fresh database. The connected journey checks Expo, company application, allocation, registration, message and ticket references. Expo cancellation retains historical registration state and makes its activity ineligible for the active schedule. Parent registration cancellation has its own explicit child cancellation policy. Relationship evidence
