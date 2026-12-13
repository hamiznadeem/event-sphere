import { notificationDefaults } from "../constants/notificationTypes.js";
import Notification from "../models/Notification.js";
import User from "../models/User.js";
import { rejectWrite } from "../services/applicationWrites.js";
import {
  effectivePreferences,
  notificationCount,
} from "../services/notificationService.js";
import { listLayoutRecords, literalSearch } from "../utils/layoutQueries.js";

const owned = (req) => ({ recipient: req.user.id, dismissedAt: null });
const target = (req) => ({ ...owned(req), _id: req.params.notificationId });

function send(res, message, data) {
  return res.json({ success: true, message, data });
}

export async function listNotifications(req, res) {
  const { type, isRead, expoId, search, limit = "20" } = req.query;
  const filter = owned(req);
  if (type) filter.type = type;
  if (isRead !== undefined) filter.isRead = isRead === "true";
  if (expoId) filter.expo = expoId;
  const match = literalSearch(search);
  if (match) filter.$or = [{ title: match }, { message: match }];
  const { records, pagination } = await listLayoutRecords(
    Notification,
    filter,
    { ...req.query, limit },
    "totalNotifications",
  );
  return send(res, "Notifications retrieved", {
    notifications: records.map((notice) => notice.toView()),
    pagination,
  });
}

export async function getNotification(req, res) {
  const notice = await Notification.findOne(target(req));
  if (!notice) rejectWrite(404, "Notification not found");
  return send(res, "Notification retrieved", { notification: notice.toView() });
}

export async function getNotificationCount(req, res) {
  return send(res, "Unread notification count retrieved", {
    unreadCount: await notificationCount(req.user.id),
  });
}

export function getPreferences(req, res) {
  return send(res, "Preferences retrieved", {
    preferences: effectivePreferences(req.user.notificationPreferences),
  });
}

export async function updatePreferences(req, res) {
  const fields = Object.keys(notificationDefaults).filter((key) =>
    Object.hasOwn(req.body ?? {}, key),
  );
  if (!fields.length) rejectWrite(400, "Provide at least one preference");
  const changes = Object.fromEntries(
    fields.map((key) => ["notificationPreferences." + key, req.body[key]]),
  );
  const user = await User.findOneAndUpdate(
    { _id: req.user.id, isActive: true, tokenVersion: req.user.tokenVersion },
    { $set: changes },
    { returnDocument: "after", runValidators: true },
  );
  if (!user) rejectWrite(401, "Authentication required");
  return send(res, "Preferences updated", {
    preferences: effectivePreferences(user.notificationPreferences),
  });
}

export async function markNotificationRead(req, res) {
  const updated = await Notification.findOneAndUpdate(
    { ...target(req), isRead: false },
    { $set: { isRead: true, readAt: new Date() } },
    { returnDocument: "after" },
  );
  const notice = updated ?? (await Notification.findOne(target(req)));
  if (!notice) rejectWrite(404, "Notification not found");
  const data = {
    notification: notice.toView(),
    unreadCount: await notificationCount(req.user.id),
  };
  if (updated)
    await req.app.locals.notifications?.sync(
      req.user.id,
      "notification:read",
      data,
    );
  return send(res, "Notification read", data);
}

export async function markAllNotificationsRead(req, res) {
  const readAt = new Date();
  const { modifiedCount } = await Notification.updateMany(
    { ...owned(req), isRead: false },
    { $set: { isRead: true, readAt } },
  );
  const data = {
    updatedCount: modifiedCount,
    unreadCount: await notificationCount(req.user.id),
    readAt,
  };
  if (modifiedCount)
    await req.app.locals.notifications?.sync(
      req.user.id,
      "notification:read-all",
      data,
    );
  return send(res, "Notifications read", data);
}

export async function dismissNotification(req, res) {
  const { matchedCount } = await Notification.updateOne(target(req), {
    $set: { dismissedAt: new Date() },
  });
  if (!matchedCount) rejectWrite(404, "Notification not found");
  const data = {
    notificationId: req.params.notificationId.toLowerCase(),
    unreadCount: await notificationCount(req.user.id),
  };
  await req.app.locals.notifications?.sync(
    req.user.id,
    "notification:deleted",
    data,
  );
  return send(res, "Notification dismissed", data);
}
