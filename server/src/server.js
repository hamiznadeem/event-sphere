import { once } from "node:events";
import { mkdir } from "node:fs/promises";
import { createServer } from "node:http";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { connectDatabase, disconnectDatabase } from "./config/db.js";
import { reminderConfig } from "./config/reminders.js";
import { startReminderScheduler } from "./jobs/reminderJob.js";
import Attendee from "./models/Attendee.js";
import AnalyticsEvent from "./models/AnalyticsEvent.js";
import Bookmark from "./models/Bookmark.js";
import Booth from "./models/Booth.js";
import BoothReservation from "./models/BoothReservation.js";
import Conversation from "./models/Conversation.js";
import EventRegistration from "./models/EventRegistration.js";
import Exhibitor from "./models/Exhibitor.js";
import Expo from "./models/Expo.js";
import ExpoApplication from "./models/ExpoApplication.js";
import Feedback from "./models/Feedback.js";
import FloorPlan from "./models/FloorPlan.js";
import Message from "./models/Message.js";
import Notification from "./models/Notification.js";
import Session from "./models/Session.js";
import SessionRegistration from "./models/SessionRegistration.js";
import Speaker from "./models/Speaker.js";
import SupportReply from "./models/SupportReply.js";
import SupportTicket from "./models/SupportTicket.js";
import User from "./models/User.js";

function loadEnvironment() {
  const envPath = fileURLToPath(new URL("../.env", import.meta.url));
  const { error } = dotenv.config({ path: envPath, quiet: true });
  if (error && error.code !== "ENOENT") {
    throw new Error("Could not read server/.env.");
  }

  const { PORT, NODE_ENV, MONGODB_URI, CLIENT_URL } = process.env;
  const port = Number(PORT);

  if (
    !/^\d+$/.test(PORT ?? "") ||
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65535
  ) {
    throw new Error("PORT must be an integer from 1 to 65535.");
  }

  if (!["development", "test", "production"].includes(NODE_ENV)) {
    throw new Error("NODE_ENV must be development, test, or production.");
  }

  if (!/^mongodb(?:\+srv)?:\/\/\S+$/i.test(MONGODB_URI ?? "")) {
    throw new Error("MONGODB_URI must be a MongoDB connection string.");
  }

  const client = URL.canParse(CLIENT_URL ?? "") ? new URL(CLIENT_URL) : null;
  if (
    !client ||
    !["http:", "https:"].includes(client.protocol) ||
    client.origin !== CLIENT_URL
  ) {
    throw new Error(
      "CLIENT_URL must be an HTTP or HTTPS origin without a trailing slash or path.",
    );
  }

  if (NODE_ENV === "production" && client.protocol !== "https:") {
    throw new Error("CLIENT_URL must use HTTPS in production.");
  }

  if (
    NODE_ENV === "test" &&
    !/^mongodb:\/\/(?:127\.0\.0\.1|localhost):\d{1,5}\/eventsphere_(?:[a-z\d-]+_)*(?:test|audit)(?:_[a-z\d-]+)*(?:\?replicaSet=[\w-]+)?$/.test(
      MONGODB_URI,
    )
  ) {
    throw new Error("Test mode requires a named disposable loopback database.");
  }

  return port;
}

function registerShutdown(io, reminders) {
  let shuttingDown = false;

  function shutdown() {
    if (shuttingDown) {
      return;
    }
    shuttingDown = true;

    const timeout = setTimeout(() => {
      console.error("Graceful shutdown timed out.");
      process.exit(1);
    }, 10_000);
    timeout.unref();

    const remindersStopped = reminders.stop();
    io.close(async (error) => {
      try {
        await remindersStopped;
        await disconnectDatabase();
        if (error) {
          throw error;
        }
        console.log("EventSphere API stopped.");
      } catch {
        console.error("Could not finish graceful shutdown.");
        process.exitCode = 1;
      } finally {
        clearTimeout(timeout);
      }
    });
  }

  process.once("SIGINT", shutdown);
  process.once("SIGTERM", shutdown);
}

async function startServer() {
  const port = loadEnvironment();
  const config = reminderConfig();
  const { default: app } = await import("./app.js");
  const { attachSocketServer } = await import("./sockets/index.js");
  const {
    businessDocuments,
    companyLogos,
    expoBanners,
    floorPlanImages,
    productImages,
    profileImages,
    speakerImages,
  } = await import("./middleware/uploadMiddleware.js");
  try {
    await Promise.all([
      mkdir(profileImages.directory, { recursive: true }),
      mkdir(expoBanners.directory, { recursive: true }),
      mkdir(floorPlanImages.directory, { recursive: true }),
      mkdir(businessDocuments.directory, { recursive: true }),
      mkdir(companyLogos.directory, { recursive: true }),
      mkdir(productImages.directory, { recursive: true }),
      mkdir(speakerImages.directory, { recursive: true }),
    ]);
  } catch {
    throw new Error("Could not prepare the upload directories.");
  }
  await connectDatabase(process.env.MONGODB_URI);
  try {
    await Promise.all([
      User.init(),
      Expo.init(),
      Exhibitor.init(),
      ExpoApplication.init(),
      FloorPlan.init(),
      Booth.init(),
      BoothReservation.init(),
      Session.init(),
      Speaker.init(),
      Attendee.init(),
      EventRegistration.init(),
      SessionRegistration.init(),
      Bookmark.init(),
      Conversation.init(),
      Message.init(),
      Notification.init(),
      AnalyticsEvent.init(),
      Feedback.init(),
      SupportTicket.init(),
      SupportReply.init(),
    ]);
  } catch {
    throw new Error("Could not prepare the database indexes.");
  }

  const server = createServer(app);
  const io = attachSocketServer(server, app);
  try {
    server.listen(port);
    await once(server, "listening");
  } catch {
    await io.close();
    throw new Error(
      "Could not start the HTTP server. Check that PORT is available.",
    );
  }

  const reminders = startReminderScheduler(
    config,
    app.locals.notifications.publish,
  );
  registerShutdown(io, reminders);
  console.log(`EventSphere API listening on port ${port}.`);
}

try {
  await startServer();
} catch (error) {
  console.error(error.message);
  try {
    await disconnectDatabase();
  } catch {
    console.error("Could not close the MongoDB connection.");
  }
  process.exitCode = 1;
}
