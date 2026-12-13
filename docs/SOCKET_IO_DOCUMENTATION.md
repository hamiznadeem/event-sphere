# Socket.IO chat

## React client integration — 12 December 2026

`RealtimeProvider` opens one credentialed socket per authenticated account, using `VITE_SOCKET_URL` or the API origin. It keeps the notification badge in step with server counts, and restores it after reconnection. Chat rejoins the current eligible room and refreshes recent history over REST. The active resource hook subscribes by Expo ID, batches relevant event invalidations and removes listeners and subscriptions when the context changes. Analytics uses its separate creator-only room. The unchanged backend owns authorization, persistence and reminder jobs. See the Batch D report for local evidence and limits.

Module 11 uses `socket.io` 4.8.4 at runtime and `socket.io-client` 4.8.4 in backend tests. Run `npm install` from `server` to install the versions in the lockfile. Express and Socket.IO share the Node HTTP server created in `server/src/server.js`. MongoDB and both chat model indexes initialize before that server listens. Shutdown closes socket connections and HTTP through Socket.IO before disconnecting MongoDB. [Socket.IO server initialization](https://socket.io/docs/v4/server-initialization)

## Connect and authorize

1. Sign in through `POST /api/auth/login`. The browser stores the existing HttpOnly cookie.
2. Connect to `/socket.io/` on the same API host. Socket.IO CORS allows the configured client origin with credentials, and the handshake checks the exact `CLIENT_URL` origin independently of CORS. Requests lacking an Origin are denied.
3. `socketAuth.js` parses the cookie and uses the same JWT verification and active-account/token-version query as Express. Socket state keeps the user ID and token expiration. The server joins the authorized private `user:<id>` room automatically. The client cannot supply a user ID or room name to join it.
4. Every recognized action rechecks the JWT and account. Reception also rechecks the socket's current session and conversation eligibility. The expiry timer disconnects the socket when the JWT expires. Deactivation and password changes or resets disconnect affected local sockets after MongoDB accepts the account change. Logout disconnects local sockets using the submitted token and clears the browser cookie. Under the existing stateless JWT policy, a separately retained token can still authenticate until it expires or its token version changes.
5. Open a conversation using `conversation:join` for typing and presence. The server verifies membership and current eligibility. Opening a room does not change participation or mark any messages read.

For the future frontend, first send a credentialed login request. Then use Socket.IO's credential support with the same API hostname.

```javascript
import { io } from "socket.io-client";

const socket = io(apiUrl, { withCredentials: true });
```

[Socket.IO client options](https://socket.io/docs/v4/client-options/)

The configured origins and cookie policy must match the deployment. A same-origin polling handshake can omit the Origin header in some browser configurations. The strict handshake requires an Origin. Verify the chosen browser deployment topology, using the configured client origin and a WebSocket connection if needed.

## Conversation eligibility

- An attendee with an active Expo registration can start an inquiry with an approved and active exhibitor in that Expo. The exhibitor can reply in the resulting conversation.
- A pending or approved exhibitor can message the Expo creator. The creator can also initiate that conversation. Rejected or withdrawn applications leave existing history read-only.
- Approved, active exhibitors with allocated booths can chat if their current reservations are on the same published floor and their rectangles share an edge of positive length. A gap or corner contact leaves them ineligible.
- New communication requires a published, unended Expo. The REST history remains available to original active participants when the relationship ends.
- `Conversation` stores the Expo and the two User IDs. `Message` stores a Conversation and sender reference. Send and read writes coordinate with the Expo, the participating User documents, and the applications they rely on.

## Events and acknowledgments

Call the events with a JSON payload and acknowledgment callback. A successful acknowledgment uses `{ success: true, message, data }`. Failures use `{ success: false, status, message }`. The server ignores events without an acknowledgment callback. An invalid or expired socket can disconnect before an acknowledgment arrives. Socket.IO's payload cap is 16 KiB. Each connection can join 20 conversation rooms, in addition to its separate Expo subscription allowance.

| Client event | Payload | Success data |
| --- | --- | --- |
| `conversation:join` | `{ conversationId }` | `{ conversationId, otherParticipantId, online }` |
| `conversation:leave` | `{ conversationId }` | `{ conversationId }` |
| `message:send` | `{ conversationId, content, clientMessageId }` | `{ message }` using the same validation and fields as REST |
| `message:read` | `{ conversationId, lastReadMessageId }` | `{ conversationId, readerId, lastReadMessageId, readAt, unreadCount }` |
| `typing:start` | `{ conversationId }` | `{ conversationId }` |
| `typing:stop` | `{ conversationId }` | `{ conversationId }` |

| Server event | Payload and scope |
| --- | --- |
| `message:new` | Saved public-safe Message view. The two members' active sockets can receive it through their private user rooms, even with the conversation closed. |
| `conversation:updated` | `{ conversationId, reason, lastMessageAt? }`. The reason is `message` or `read`. Refetch authoritative unread counts. |
| `message:read` | Same fields as the receipt acknowledgement. Emitted only when new incoming messages are marked read. |
| `typing:started`, `typing:stopped` | `{ conversationId, userId }` to the eligible other participant's joined sockets. |
| `presence:updated` | `{ conversationId, userId, online }` to the eligible other participant's joined sockets. |

The server uses one shared send limit of 30 requests per user per minute across HTTP and sockets. It limits conversation creation to 10 per minute, read operations to 30 per minute, room joins or leaves to 40 per minute and typing to 12 per 10 seconds. Each socket may join up to 20 chat rooms. Typing is temporary, stops on leave or disconnect, and expires after five seconds. Presence turns online after the first connection and offline after the last. Presence and rate limits apply to one server process.

## Persistence, privacy, and reconnects

Store the trimmed text and conversation preview before sending a live event. Use the same UUID v4 and text after a timeout. A successful retry returns the original message and emits no second event. Reusing a UUID with different text returns 409. Use the message ID to deduplicate client state. On reconnect, fetch the conversation list, unread counts and message history through HTTP, then rejoin the open conversation. Apply preview events in timestamp order or refresh the conversation. Delivery over a socket can be interrupted or reordered, and MongoDB history remains authoritative.

A receipt sets the read time only on incoming unread messages through the selected message. Delivery itself leaves the message unread. Read-only historical threads can still have unread records. Rejected requests and failed transactions produce no message events. Socket actions and private delivery recheck authorization. An eligibility change can occur between a successful check and a packet already being sent, so later operations always revalidate.

When implementing React later, register each socket listener once, remove listeners on component unmount, and disconnect the client on logout. Show conversation previews and unread counts from REST. Use the event IDs to update the open list and display typing or presence only for the open authorized conversation. If a typing stop cannot arrive, expire the display locally. Render message content as text, keep `dangerouslySetInnerHTML` out of the message component, and never persist the cookie in browser storage. Production traffic requires HTTPS and secure WebSocket connections. Stored messages are protected by application access controls and deployment security.

## Test on Windows

Start the [disposable replica set](../README.md#start-a-local-replica-set) and launch the backend with a test database. Follow the [HTTP/Postman walkthrough](../README.md#try-chat-in-postman) to create a conversation. Then use the existing Node test client from the `server` directory. Supply the login cookie from a disposable account privately in the current shell, together with the API URL and configured Origin. Use different authenticated accounts for the sender and listener.

```javascript
import { io } from "socket.io-client";

const socket = io(process.env.CHAT_TEST_API, {
  transports: ["websocket"],
  extraHeaders: {
    Cookie: process.env.CHAT_TEST_COOKIE,
    Origin: process.env.CHAT_TEST_ORIGIN
  }
});

socket.on("connect", async () => {
  const result = await socket.timeout(4000).emitWithAck("conversation:join", {
    conversationId: process.env.CHAT_TEST_CONVERSATION
  });
  console.log(result);
});
socket.on("message:new", (message) => console.log(message.id));
socket.on("connect_error", (error) => console.log(error.message));
```

Run `npm test -- --test-concurrency=2 tests/socket.test.js` with `AUTH_TEST_MONGODB_URI` set to a disposable loopback replica set to verify authenticated handshakes, room isolation, sending and receipts, expiration, typing, presence and shutdown. The [API contract](API_DOCUMENTATION.md#module-11-real-time-chat-and-communication) lists the eight REST routes.

## Module 12 Notifications and public Expo updates

Connect with the existing cookie and `Origin`. Each active device joins its authenticated `user:<userId>` room automatically. The server rechecks the current token and account before sending personal records. There is no client event for joining a user's private room.

| Client event | Payload | Acknowledgement |
| --- | --- | --- |
| `expo:subscribe` | `{expoId}` | Success `{success:true,message,data:{expoId}}` for a published, unended Expo. |
| `expo:unsubscribe` | `{expoId}` | Success with the same shape. It leaves only this socket's room. |

Use a 24-character hexadecimal ID and an acknowledgment callback. Extra fields return 400. Hidden or ended Expos return 404 on subscribe. The room budget is 20 Expo rooms per connection. Per-user subscription limits are applied before database authentication and visibility lookups. Errors use `{success:false,status,message}`. All three roles can subscribe to published data after sign-in.

| Server event | Payload | Audience |
| --- | --- | --- |
| `notification:new` | `{notification}` with the REST notification projection | Recipient's authenticated devices |
| `notification:read` | `{notification,unreadCount}` | Recipient's devices after reading one |
| `notification:read-all` | `{updatedCount,unreadCount,readAt}` | Recipient's devices when unread rows change |
| `notification:deleted` | `{notificationId,unreadCount}` | Recipient's devices after dismissal |
| `notification:unread-count` | `{unreadCount}` | Recipient's devices after personal inbox changes |
| `expo:updated`, `expo:cancelled` | `{expoId,changeType,updatedAt}` | Subscribed devices. `unpublished`, `cancelled` and `completed` invalidate the room and evict subscribers. |
| `schedule:updated`, `session:updated`, `session:cancelled` | `{expoId,sessionId,changeType,updatedAt}` | Subscribed devices on a public Expo. A Session returning to draft produces an `unpublished` refresh hint. |
| `booth:updated` | `{expoId,floorPlanId,changeType,updatedAt}` and `boothId`/current `status` for applicable public booth changes | Subscribed devices. `floor-unpublished` carries only the floor identifier so clients can drop its public data. |

Expo and booth messages carry only public identifiers, change flags and applicable public status. Fetch `/api/expos/public/:expoId` or the related public schedule and layout endpoints for current detail. Rejoin rooms and reload REST data after a reconnect. Use MongoDB-backed inbox data and unread count to reconcile any event missed, repeated, or received out of order. Message receipt and notification read state are independent.

To verify the contract locally, connect a second device with the same disposable user's login cookie. Listen for `notification:new`, then register the attendee for an Expo and confirm the record in `GET /api/notifications/my`. Read the notice over HTTP and watch both devices receive `notification:read`. Subscribe to a published Expo, change a public booth or publish a Session as the organizer, and verify the matching refresh event. An unrelated Expo subscription receives neither event.

## Module 13 Creator analytics refresh

Use the same authenticated cookie and exact Origin. The available actions are `analytics:subscribe` and `analytics:unsubscribe` with `{expoId}` and an acknowledgment callback. The server gives access to the Expo creator and applies a per-user action rate limit and a 20-room cap. The normal success and error acknowledgment envelopes apply.

`analytics:updated` carries only `{expoId,updatedAt}` after a relevant committed change. Read the protected analytics APIs for totals. Owner and active-session checks also run before delivery. A future React page can resubscribe and reload over HTTP when reconnecting. See the analytics service contract.

## Module 14 private delivery

Feedback and ticket notifications use the existing authenticated `notification:new` event and the recipient's private room. This feature adds no Socket.IO event or public ticket room. The source transaction commits before the event is published. The payload supplies a generic message and related record, and the client may fetch details only through a currently authorized REST endpoint. Public Expo room subscribers receive no rating or ticket text. Delivery and analytics

## Module 15 local socket verification

Twenty-five clients connected and joined an eligible Expo room while short mixed HTTP batches ran. The regression verified session/Origin validation, membership, private events, room budgets and disconnection. Production capacity and shared state across servers remain deployment checks. Realtime workload

## Module 16 connected verification

The new journey uses real authenticated sockets to send a persisted message and observe a Session description update while activity is booked. Unrelated admin notices are filtered by Expo scope in the test so legitimate notices from their own unrelated Expo remain allowed. Existing Socket.IO tests cover presence, typing, receipts and invalidation. Integration evidence
