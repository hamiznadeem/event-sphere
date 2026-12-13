import cron from "node-cron";
import { eventRegistrationStatus } from "../constants/eventRegistrationStatus.js";
import { notificationTypes as types } from "../constants/notificationTypes.js";
import { roles } from "../constants/roles.js";
import { sessionStatus } from "../constants/sessionStatus.js";
import Bookmark from "../models/Bookmark.js";
import EventRegistration from "../models/EventRegistration.js";
import Expo, { publicExpoFilter } from "../models/Expo.js";
import Notification from "../models/Notification.js";
import Session from "../models/Session.js";
import SessionRegistration from "../models/SessionRegistration.js";
import User from "../models/User.js";
import { applicationTransaction } from "../services/applicationWrites.js";
import { saveNotices } from "../services/notificationService.js";

const active = { status: eventRegistrationStatus.REGISTERED };
const options = { batchSize: 100 };

function window(now, duration) {
  return { $gt: now, $lte: new Date(now.getTime() + duration) };
}

function allowedTime(date, now, duration) {
  return date > now && date <= new Date(now.getTime() + duration);
}

async function reminder({ expoId, sessionId, row, type, checkTime, duration }) {
  return applicationTransaction(async (dbSession) => {
    const now = checkTime();
    const expo = await Expo.findOne({
      _id: expoId,
      ...publicExpoFilter(now),
    }).session(dbSession);
    if (!expo) return [];
    const planned = sessionId
      ? await Session.findOne({
          _id: sessionId,
          expo: expo.id,
          status: sessionStatus.PUBLISHED,
        }).session(dbSession)
      : null;
    if (sessionId && !planned) return [];

    const start = planned?.startTime ?? expo.startDate;
    if (!allowedTime(start, now, duration)) return [];
    const key =
      (planned ? "session-reminder:" : "expo-reminder:") +
      (planned?.id ?? expo.id) +
      ":" +
      start.getTime();
    const recipient = row.attendee;
    if (
      await Notification.exists({ recipient, deduplicationKey: key }).session(
        dbSession,
      )
    )
      return [];

    const parent = { expo: expo.id, attendee: recipient, ...active };
    let preference;
    if (type === types.EXPO_REMINDER) {
      if (
        !(await EventRegistration.exists({ ...parent, _id: row._id }).session(
          dbSession,
        ))
      )
        return [];
      preference = "eventReminders";
    } else if (type === types.SESSION_REMINDER) {
      const registration = await SessionRegistration.findOne({
        _id: row._id,
        session: planned.id,
        expo: expo.id,
        attendee: recipient,
        ...active,
      }).session(dbSession);
      if (
        !registration ||
        !(await EventRegistration.exists({
          ...parent,
          _id: registration.eventRegistration,
        }).session(dbSession))
      )
        return [];
      preference = "sessionReminders";
    } else {
      const booking = await SessionRegistration.findOne({
        session: planned.id,
        expo: expo.id,
        attendee: recipient,
        ...active,
      })
        .select("eventRegistration")
        .session(dbSession);
      if (
        booking &&
        (await EventRegistration.exists({
          ...parent,
          _id: booking.eventRegistration,
        }).session(dbSession))
      )
        return [];
      preference = "bookmarkReminders";
    }

    // Cancellation and schedule changes also write the Expo. Preferences write the User.
    await Expo.updateOne(
      { _id: expo.id },
      { $inc: { __v: 1 } },
      { session: dbSession, timestamps: false },
    );
    const setting = "notificationPreferences." + preference;
    const account = await User.updateOne(
      {
        _id: recipient,
        isActive: true,
        role: roles.ATTENDEE,
        [setting]: preference === "bookmarkReminders" ? true : { $ne: false },
      },
      { $inc: { __v: 1 } },
      { session: dbSession, timestamps: false },
    );
    if (!account.matchedCount) return [];
    if (type === types.BOOKMARKED_SESSION_REMINDER) {
      const bookmark = await Bookmark.updateOne(
        {
          _id: row._id,
          attendee: recipient,
          expo: expo.id,
          session: planned.id,
          bookmarkType: "session",
        },
        { $inc: { __v: 1 } },
        { session: dbSession, timestamps: false },
      );
      if (!bookmark.matchedCount) return [];
    }
    if (!allowedTime(start, checkTime(), duration)) return [];
    const displayed = new Intl.DateTimeFormat("en", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: expo.timezone ?? "UTC",
    }).format(start);
    return saveNotices(
      [recipient],
      type,
      {
        expo: expo.id,
        relatedType: planned ? "session" : "expo",
        relatedId: planned?.id ?? expo.id,
        preference,
        key,
        detail: "Starts " + displayed + " (" + (expo.timezone ?? "UTC") + ").",
      },
      dbSession,
    );
  });
}

export async function runReminders(
  config,
  { now, publish, shouldStop = () => false } = {},
) {
  if (!config.enabled) return 0;
  const checkTime = () => now ?? new Date();
  const expoDuration = config.expoHours * 3_600_000;
  const sessionDuration = config.sessionMinutes * 60_000;
  let count = 0;

  async function sendRows(query, details) {
    const cursor = query.select("attendee").lean().cursor(options);
    try {
      for await (const row of cursor) {
        if (shouldStop()) break;
        const notices = await reminder({ ...details, row, checkTime });
        count += notices.length;
        if (notices.length) await publish?.(notices);
      }
    } finally {
      await cursor.close();
    }
  }

  const start = checkTime();
  const expos = Expo.find({
    ...publicExpoFilter(start),
    startDate: window(start, expoDuration),
  })
    .select("_id")
    .lean()
    .cursor(options);
  try {
    for await (const expo of expos) {
      if (shouldStop()) break;
      await sendRows(EventRegistration.find({ expo: expo._id, ...active }), {
        expoId: expo._id,
        type: types.EXPO_REMINDER,
        duration: expoDuration,
      });
    }
  } finally {
    await expos.close();
  }

  const sessions = Session.find({
    status: sessionStatus.PUBLISHED,
    startTime: window(checkTime(), sessionDuration),
  })
    .select("expo")
    .lean()
    .cursor(options);
  try {
    for await (const session of sessions) {
      if (shouldStop()) break;
      const details = {
        expoId: session.expo,
        sessionId: session._id,
        duration: sessionDuration,
      };
      await sendRows(
        SessionRegistration.find({ session: session._id, ...active }),
        {
          ...details,
          type: types.SESSION_REMINDER,
        },
      );
      await sendRows(
        Bookmark.find({ session: session._id, bookmarkType: "session" }),
        {
          ...details,
          type: types.BOOKMARKED_SESSION_REMINDER,
        },
      );
    }
  } finally {
    await sessions.close();
  }
  return count;
}

export function startReminderScheduler(config, publish) {
  if (!config.enabled) return { stop: async () => {} };
  let running;
  let stopped = false;

  function check() {
    if (stopped || running) return running;
    running = runReminders(config, { publish, shouldStop: () => stopped })
      .catch(() => {
        console.error("Could not complete the reminder check.");
      })
      .finally(() => {
        running = null;
      });
    return running;
  }

  const task = cron.schedule(config.expression, check, {
    timezone: "UTC",
    noOverlap: true,
  });
  void check();

  return {
    async stop() {
      stopped = true;
      await task.destroy();
      await running;
    },
  };
}
