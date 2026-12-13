import { rejectWrite } from "./applicationWrites.js";

const windows = new Map();
const budgets = {
  create: [10, 60_000],
  send: [30, 60_000],
  read: [30, 60_000],
  room: [40, 60_000],
  subscription: [30, 60_000],
  analytics: [30, 60_000],
  typing: [12, 10_000],
};
let nextCleanup = 0;

export function limitChat(userId, action) {
  const now = Date.now();
  if (now >= nextCleanup) {
    for (const [key, window] of windows) {
      if (window.until <= now) windows.delete(key);
    }
    nextCleanup = now + 10_000;
  }
  const key = action + ":" + userId;
  const [limit, duration] = budgets[action];
  let entry = windows.get(key);
  if (!entry || entry.until <= now) {
    if (!entry && windows.size >= 10_000)
      rejectWrite(429, "Too many chat requests. Try again later.");
    entry = { count: 0, until: now + duration };
    windows.set(key, entry);
  }
  entry.count++;
  if (entry.count > limit)
    rejectWrite(429, "Too many chat requests. Try again later.");
}
