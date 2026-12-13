import { Types } from "mongoose";
import {
  feedbackStatus,
  ticketCategories,
  ticketPriorities,
  ticketStatus,
} from "../constants/feedbackSupport.js";
import { roles } from "../constants/roles.js";
import Exhibitor from "../models/Exhibitor.js";
import Expo from "../models/Expo.js";
import Feedback from "../models/Feedback.js";
import SupportTicket from "../models/SupportTicket.js";
import { withinPeriod } from "../utils/analyticsDates.js";
import { statusCounts } from "./analyticsService.js";
import { supportQueueScope } from "./supportService.js";

const active = { status: feedbackStatus.ACTIVE };

function summarizeRatings(rows) {
  const ratingDistribution = Object.fromEntries(
    [1, 2, 3, 4, 5].map((value) => [value, 0]),
  );
  let totalRatings = 0;
  let total = 0;
  for (const { rating, count } of rows) {
    ratingDistribution[rating] = count;
    totalRatings += count;
    total += rating * count;
  }
  return {
    totalRatings,
    averageRating: totalRatings
      ? Math.round((total * 100) / totalRatings) / 100
      : null,
    ratingDistribution,
  };
}

export async function ratingSummary(filter) {
  const rows = await Feedback.aggregate([
    { $match: { ...filter, ...active } },
    { $group: { _id: "$rating", count: { $sum: 1 } } },
    { $project: { _id: 0, rating: "$_id", count: 1 } },
  ]);
  return summarizeRatings(rows);
}

async function targetRatings(filter, field, limit = 50) {
  const rows = await Feedback.aggregate([
    { $match: { ...filter, ...active } },
    {
      $group: {
        _id: { target: "$" + field, rating: "$rating" },
        count: { $sum: 1 },
      },
    },
    {
      $group: {
        _id: "$_id.target",
        total: { $sum: "$count" },
        ratings: { $push: { rating: "$_id.rating", count: "$count" } },
      },
    },
    { $sort: { total: -1, _id: 1 } },
    { $limit: limit },
  ]);
  return rows.map((row) => ({
    targetId: String(row._id),
    ...summarizeRatings(row.ratings),
  }));
}

function dateBucket(period) {
  return {
    $dateToString: {
      date: "$createdAt",
      format: "%Y-%m-%d",
      timezone: period.timezone,
    },
  };
}

export async function feedbackAnalytics(expo, period) {
  const filter = { expo: expo._id };
  const [feedback, expoRating, sessions, exhibitors, feedbackTrend] =
    await Promise.all([
      statusCounts(Feedback, filter, feedbackStatus),
      ratingSummary({ ...filter, feedbackType: "expo" }),
      targetRatings({ ...filter, feedbackType: "session" }, "session"),
      targetRatings({ ...filter, feedbackType: "exhibitor" }, "exhibitor"),
      Feedback.aggregate([
        { $match: { ...filter, createdAt: withinPeriod(period) } },
        {
          $group: {
            _id: dateBucket(period),
            count: { $sum: 1 },
            average: {
              $avg: {
                $cond: [
                  { $eq: ["$status", feedbackStatus.ACTIVE] },
                  "$rating",
                  null,
                ],
              },
            },
          },
        },
        { $sort: { _id: 1 } },
        {
          $project: {
            _id: 0,
            date: "$_id",
            count: 1,
            averageRating: { $round: ["$average", 2] },
          },
        },
      ]),
    ]);
  return { feedback, expoRating, sessions, exhibitors, feedbackTrend };
}

export async function addSessionRatings(expo, report) {
  const lists = [
    report.popularSessions,
    report.mostRegisteredSessions,
    report.mostBookmarkedSessions,
  ];
  const ids = [...new Set(lists.flat().map((row) => row.sessionId))];
  if (!ids.length) return;
  const counts = await targetRatings(
    {
      expo: expo._id,
      session: { $in: ids.map((id) => new Types.ObjectId(id)) },
      feedbackType: "session",
    },
    "session",
    ids.length,
  );
  const byId = new Map(
    counts.map(({ targetId, ...rating }) => [targetId, rating]),
  );
  for (const list of lists) {
    for (const row of list)
      row.feedback = byId.get(row.sessionId) ?? summarizeRatings([]);
  }
}

async function distribution(filter, field, values) {
  const rows = await SupportTicket.aggregate([
    { $match: filter },
    { $group: { _id: "$" + field, count: { $sum: 1 } } },
  ]);
  const byValue = new Map(rows.map((row) => [row._id, row.count]));
  return Object.fromEntries(
    values.map((value) => [value, byValue.get(value) ?? 0]),
  );
}

export async function supportAnalytics(filter, period) {
  const [tickets, priorities, categories, ticketTrend, [resolution]] =
    await Promise.all([
      statusCounts(SupportTicket, filter, ticketStatus),
      distribution(filter, "priority", ticketPriorities),
      distribution(filter, "category", ticketCategories),
      SupportTicket.aggregate([
        { $match: { ...filter, createdAt: withinPeriod(period) } },
        { $group: { _id: dateBucket(period), count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
        { $project: { _id: 0, date: "$_id", count: 1 } },
      ]),
      SupportTicket.aggregate([
        {
          $match: {
            ...filter,
            status: { $in: [ticketStatus.RESOLVED, ticketStatus.CLOSED] },
            resolvedAt: { $type: "date" },
            $expr: { $gte: ["$resolvedAt", "$createdAt"] },
          },
        },
        {
          $group: {
            _id: null,
            average: { $avg: { $subtract: ["$resolvedAt", "$createdAt"] } },
          },
        },
        {
          $project: {
            _id: 0,
            averageResolutionMs: { $round: ["$average", 0] },
          },
        },
      ]),
    ]);
  return {
    tickets,
    priorities,
    categories,
    ticketTrend,
    averageResolutionMs: resolution?.averageResolutionMs ?? null,
  };
}

export async function feedbackSupportDashboard(user) {
  const admin = user.role === roles.ADMIN;
  const [ratingFilter, ticketFilter] = admin
    ? await Promise.all([
        Expo.distinct("_id", { createdBy: user._id }).then((ids) => ({
          expo: { $in: ids },
        })),
        supportQueueScope(user._id),
      ])
    : [{ user: user._id }, { createdBy: user._id }];
  const [feedback, support] = await Promise.all([
    statusCounts(Feedback, ratingFilter, feedbackStatus),
    statusCounts(SupportTicket, ticketFilter, ticketStatus),
  ]);
  if (admin) {
    const [expoRating, highPriorityTickets] = await Promise.all([
      ratingSummary({ ...ratingFilter, feedbackType: "expo" }),
      SupportTicket.countDocuments({
        ...ticketFilter,
        priority: { $in: ["high", "urgent"] },
        status: { $in: [ticketStatus.OPEN, ticketStatus.IN_PROGRESS] },
      }),
    ]);
    return {
      feedback: { ...feedback, expoRating },
      support: { ...support, highPriorityTickets },
    };
  }
  if (user.role !== roles.EXHIBITOR) return { feedback, support };
  const profile = await Exhibitor.findOne({ user: user._id }).select("_id");
  const receivedRatings = profile
    ? await ratingSummary({ feedbackType: "exhibitor", exhibitor: profile._id })
    : summarizeRatings([]);
  return { feedback: { ...feedback, receivedRatings }, support };
}
