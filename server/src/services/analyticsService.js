import { applicationStatus } from "../constants/applicationStatus.js";
import { boothStatus, reservationStatus } from "../constants/boothStatus.js";
import { chatTypes } from "../constants/chatTypes.js";
import { eventRegistrationStatus } from "../constants/eventRegistrationStatus.js";
import { expoStatus } from "../constants/expoStatus.js";
import { roles } from "../constants/roles.js";
import { sessionStatus } from "../constants/sessionStatus.js";
import AnalyticsEvent from "../models/AnalyticsEvent.js";
import Bookmark from "../models/Bookmark.js";
import Booth from "../models/Booth.js";
import BoothReservation from "../models/BoothReservation.js";
import Conversation from "../models/Conversation.js";
import EventRegistration from "../models/EventRegistration.js";
import Exhibitor from "../models/Exhibitor.js";
import ExpoApplication from "../models/ExpoApplication.js";
import FloorPlan from "../models/FloorPlan.js";
import Session from "../models/Session.js";
import SessionRegistration from "../models/SessionRegistration.js";
import User from "../models/User.js";
import { withinPeriod } from "../utils/analyticsDates.js";
import {
  activeRegistration,
  remainingSlots,
} from "./eventRegistrationWrites.js";

const visibleSessions = {
  $in: [sessionStatus.PUBLISHED, sessionStatus.COMPLETED],
};

export function percentage(part, whole) {
  return whole > 0 ? Math.round((part / whole) * 10_000) / 100 : 0;
}

// Aggregation matches use ObjectIds from already authorized database records.
export async function statusCounts(model, filter, statuses) {
  const rows = await model.aggregate([
    { $match: filter },
    { $group: { _id: "$status", count: { $sum: 1 } } },
  ]);
  const values = new Map(rows.map(({ _id, count }) => [_id, count]));
  return {
    total: rows.reduce((sum, row) => sum + row.count, 0),
    ...Object.fromEntries(
      Object.values(statuses).map((status) => [
        status,
        values.get(status) ?? 0,
      ]),
    ),
  };
}

async function trend(model, filter, field, period, metric) {
  return model.aggregate([
    { $match: { ...filter, [field]: withinPeriod(period) } },
    {
      $group: {
        _id: {
          $dateToString: {
            date: "$" + field,
            format: "%Y-%m-%d",
            timezone: period.timezone,
          },
        },
        [metric]: { $sum: 1 },
      },
    },
    { $sort: { _id: 1 } },
    { $project: { _id: 0, date: "$_id", [metric]: 1 } },
  ]);
}

export async function uniqueCount(model, filter, field) {
  const [row] = await model.aggregate([
    { $match: filter },
    { $group: { _id: "$" + field } },
    { $count: "count" },
  ]);
  return row?.count ?? 0;
}

export async function attendeeAnalytics(expo, period) {
  const filter = { expo: expo._id };
  const [
    records,
    uniqueRegisteredAttendees,
    registrationTrend,
    cancellationTrend,
  ] = await Promise.all([
    statusCounts(EventRegistration, filter, eventRegistrationStatus),
    uniqueCount(
      EventRegistration,
      { ...filter, ...activeRegistration },
      "attendee",
    ),
    trend(EventRegistration, filter, "registeredAt", period, "registrations"),
    trend(
      EventRegistration,
      { ...filter, status: eventRegistrationStatus.CANCELLED },
      "cancelledAt",
      period,
      "cancellations",
    ),
  ]);
  const capacity = expo.attendeeCapacity ?? null;
  return {
    totalRegistrationRecords: records.total,
    activeRegistrations: records.registered,
    cancelledRegistrations: records.cancelled,
    uniqueRegisteredAttendees,
    capacity,
    remainingCapacity: remainingSlots(capacity, records.registered),
    utilizationPercentage:
      capacity === null ? null : percentage(records.registered, capacity),
    cancellationRate: percentage(records.cancelled, records.total),
    registrationTrend,
    cancellationTrend,
  };
}

function countLookup(model, localField, foreignField, pipeline, as) {
  return {
    $lookup: {
      from: model.collection.name,
      localField,
      foreignField,
      pipeline: [...pipeline, { $count: "count" }],
      as,
    },
  };
}

function lookupCount(name) {
  return { $ifNull: [{ $first: "$" + name + ".count" }, 0] };
}

export async function exhibitorAnalytics(expo, period, { now }) {
  const filter = { expo: expo._id };
  const approved = { ...filter, status: applicationStatus.APPROVED };
  const [
    applications,
    industryDistribution,
    eligible,
    holders,
    applicationTrend,
  ] = await Promise.all([
    statusCounts(ExpoApplication, filter, applicationStatus),
    ExpoApplication.aggregate([
      { $match: approved },
      {
        $lookup: {
          from: Exhibitor.collection.name,
          localField: "exhibitor",
          foreignField: "_id",
          pipeline: [{ $project: { industry: 1 } }],
          as: "profile",
        },
      },
      {
        $group: {
          _id: { $ifNull: [{ $first: "$profile.industry" }, "Unknown"] },
          count: { $sum: 1 },
        },
      },
      { $sort: { count: -1, _id: 1 } },
      { $limit: 50 },
      { $project: { _id: 0, industry: "$_id", count: 1 } },
    ]),
    expo.status === expoStatus.PUBLISHED && expo.endDate > now
      ? ExpoApplication.aggregate([
          { $match: approved },
          {
            $lookup: {
              from: Exhibitor.collection.name,
              localField: "exhibitor",
              foreignField: "_id",
              pipeline: [{ $project: { user: 1 } }],
              as: "profile",
            },
          },
          {
            $lookup: {
              from: User.collection.name,
              localField: "profile.user",
              foreignField: "_id",
              pipeline: [
                { $match: { isActive: true, role: roles.EXHIBITOR } },
                { $project: { _id: 1 } },
              ],
              as: "account",
            },
          },
          { $match: { "account.0": { $exists: true } } },
          { $count: "count" },
        ])
      : [],
    currentAllocationCount(
      { expo: expo._id },
      { requireApproved: true, uniqueExhibitors: true },
    ),
    trend(ExpoApplication, filter, "createdAt", period, "applications"),
  ]);
  return {
    applications,
    approvedParticipatingExhibitors: applications.approved,
    currentlyEligibleExhibitors: eligible[0]?.count ?? 0,
    exhibitorsWithAllocatedBooths: holders,
    exhibitorsWithoutAllocatedBooths: Math.max(
      0,
      applications.approved - holders,
    ),
    industryDistribution,
    applicationTrend,
  };
}

export async function currentAllocationCount(
  filter,
  { requireApproved = false, uniqueExhibitors = false } = {},
) {
  const [row] = await BoothReservation.aggregate([
    { $match: { ...filter, status: reservationStatus.APPROVED } },
    {
      $lookup: {
        from: Booth.collection.name,
        localField: "booth",
        foreignField: "_id",
        let: { reservation: "$_id", expo: "$expo", floorPlan: "$floorPlan" },
        pipeline: [
          {
            $match: {
              status: boothStatus.ALLOCATED,
              $expr: {
                $and: [
                  { $eq: ["$currentReservation", "$$reservation"] },
                  { $eq: ["$expo", "$$expo"] },
                  { $eq: ["$floorPlan", "$$floorPlan"] },
                ],
              },
            },
          },
          { $project: { _id: 1 } },
        ],
        as: "allocation",
      },
    },
    { $match: { "allocation.0": { $exists: true } } },
    ...(requireApproved
      ? [
          {
            $lookup: {
              from: ExpoApplication.collection.name,
              localField: "application",
              foreignField: "_id",
              pipeline: [
                { $match: { status: applicationStatus.APPROVED } },
                { $project: { _id: 1 } },
              ],
              as: "accepted",
            },
          },
          { $match: { "accepted.0": { $exists: true } } },
        ]
      : []),
    ...(uniqueExhibitors ? [{ $group: { _id: "$exhibitor" } }] : []),
    { $count: "count" },
  ]);
  return row?.count ?? 0;
}

function boothOccupancy(totalBooths, allocatedBooths, disabledBooths) {
  return {
    totalBooths,
    allocatedBooths,
    disabledBooths,
    eligibleBooths: totalBooths - disabledBooths,
    occupancyPercentage: percentage(
      allocatedBooths,
      totalBooths - disabledBooths,
    ),
  };
}

export async function boothAnalytics(expo) {
  const filter = { expo: expo._id };
  const [counts, reservations, floorCount, publishedFloorPlans, floors, types] =
    await Promise.all([
      statusCounts(Booth, filter, boothStatus),
      statusCounts(BoothReservation, filter, reservationStatus),
      FloorPlan.countDocuments(filter),
      FloorPlan.countDocuments({ ...filter, isPublished: true }),
      FloorPlan.find(filter)
        .select("name floorNumber isPublished")
        .sort({ floorNumber: 1, _id: 1 })
        .limit(50)
        .lean(),
      Booth.aggregate([
        { $match: filter },
        { $group: { _id: "$type", count: { $sum: 1 } } },
        { $sort: { _id: 1 } },
        { $project: { _id: 0, type: "$_id", count: 1 } },
      ]),
    ]);
  const floorBooths = await Booth.aggregate([
    {
      $match: {
        ...filter,
        floorPlan: { $in: floors.map((floor) => floor._id) },
      },
    },
    {
      $group: {
        _id: "$floorPlan",
        total: { $sum: 1 },
        allocated: {
          $sum: { $cond: [{ $eq: ["$status", boothStatus.ALLOCATED] }, 1, 0] },
        },
        available: {
          $sum: { $cond: [{ $eq: ["$status", boothStatus.AVAILABLE] }, 1, 0] },
        },
        disabled: {
          $sum: {
            $cond: [{ $eq: ["$status", boothStatus.UNAVAILABLE] }, 1, 0],
          },
        },
      },
    },
  ]);
  const byFloor = new Map(floorBooths.map((row) => [String(row._id), row]));
  return {
    totalFloorPlans: floorCount,
    publishedFloorPlans,
    ...boothOccupancy(counts.total, counts.allocated, counts.unavailable),
    availableBooths: counts.available,
    reservedBooths: counts.reserved,
    pendingReservations: reservations.pending,
    approvedReservations: reservations.approved,
    boothTypeDistribution: types,
    floorPlans: floors.map((floor) => {
      const counts = byFloor.get(String(floor._id)) ?? {
        total: 0,
        allocated: 0,
        disabled: 0,
        available: 0,
      };
      return {
        floorPlanId: String(floor._id),
        name: floor.name,
        isPublished: floor.isPublished,
        ...boothOccupancy(counts.total, counts.allocated, counts.disabled),
        availableBooths: counts.available,
      };
    }),
  };
}

const sessionSorts = {
  registered: { registrations: -1, startTime: 1, _id: 1 },
  bookmarked: { bookmarks: -1, startTime: 1, _id: 1 },
  utilization: { utilizationPercentage: -1, startTime: 1, _id: 1 },
  start: { startTime: 1, _id: 1 },
};

function rankedSessions(sort, limit) {
  return [
    { $sort: sessionSorts[sort] },
    { $limit: limit },
    {
      $project: {
        _id: 0,
        sessionId: { $toString: "$_id" },
        title: 1,
        status: 1,
        startTime: 1,
        registrations: 1,
        bookmarks: 1,
        capacity: 1,
        utilizationPercentage: 1,
      },
    },
  ];
}

export async function sessionAnalytics(expo, period, { now, limit, sort }) {
  const filter = { expo: expo._id };
  const booked = { ...filter, ...activeRegistration };
  const bookmarked = { ...filter, bookmarkType: "session" };
  const [
    statuses,
    active,
    upcoming,
    bookmarkTotal,
    sessionRegistrationTrend,
    [rankings],
  ] = await Promise.all([
    statusCounts(Session, filter, sessionStatus),
    statusCounts(SessionRegistration, filter, eventRegistrationStatus),
    Session.countDocuments({
      ...filter,
      status: sessionStatus.PUBLISHED,
      startTime: { $gt: now },
    }),
    Bookmark.countDocuments(bookmarked),
    trend(SessionRegistration, filter, "registeredAt", period, "registrations"),
    Session.aggregate([
      { $match: { ...filter, status: visibleSessions } },
      countLookup(
        SessionRegistration,
        "_id",
        "session",
        [{ $match: booked }],
        "bookingCounts",
      ),
      countLookup(
        Bookmark,
        "_id",
        "session",
        [{ $match: bookmarked }],
        "bookmarkCounts",
      ),
      {
        $set: {
          registrations: lookupCount("bookingCounts"),
          bookmarks: lookupCount("bookmarkCounts"),
        },
      },
      {
        $set: {
          utilizationPercentage: {
            $cond: [
              { $gt: ["$capacity", 0] },
              {
                $round: [
                  {
                    $multiply: [
                      { $divide: ["$registrations", "$capacity"] },
                      100,
                    ],
                  },
                  2,
                ],
              },
              0,
            ],
          },
        },
      },
      {
        $facet: {
          popularSessions: rankedSessions(sort, limit),
          mostRegisteredSessions: rankedSessions("registered", limit),
          mostBookmarkedSessions: rankedSessions("bookmarked", limit),
        },
      },
    ]),
  ]);
  return {
    sessions: { ...statuses, upcomingSessions: upcoming },
    activeSessionRegistrations: active.registered,
    totalSessionRegistrationRecords: active.total,
    cancelledSessionRegistrations: active.cancelled,
    totalSessionBookmarks: bookmarkTotal,
    sessionRegistrationTrend,
    ...rankings,
  };
}

export function trafficFilter(scope, period, now) {
  return { ...scope, createdAt: withinPeriod(period), expiresAt: { $gt: now } };
}

export async function boothTrafficAnalytics(expo, period, { now, limit }) {
  const filter = trafficFilter({ expo: expo._id }, period, now);
  const [
    totalDigitalViews,
    uniqueDigitalVisitors,
    interactionTrend,
    popularBooths,
    floorPlans,
  ] = await Promise.all([
    AnalyticsEvent.countDocuments(filter),
    uniqueCount(AnalyticsEvent, filter, "user"),
    trend(AnalyticsEvent, filter, "createdAt", period, "digitalViews"),
    AnalyticsEvent.aggregate([
      { $match: filter },
      // Group by booth and user first so multiple days count as one unique visitor.
      {
        $group: { _id: { booth: "$booth", user: "$user" }, count: { $sum: 1 } },
      },
      {
        $group: {
          _id: "$_id.booth",
          digitalViews: { $sum: "$count" },
          uniqueDigitalVisitors: { $sum: 1 },
        },
      },
      { $sort: { digitalViews: -1, _id: 1 } },
      { $limit: limit },
      {
        $lookup: {
          from: Booth.collection.name,
          localField: "_id",
          foreignField: "_id",
          pipeline: [{ $project: { boothNumber: 1 } }],
          as: "booth",
        },
      },
      {
        $project: {
          _id: 0,
          boothId: { $toString: "$_id" },
          boothNumber: { $ifNull: [{ $first: "$booth.boothNumber" }, null] },
          digitalViews: 1,
          uniqueDigitalVisitors: 1,
        },
      },
    ]),
    AnalyticsEvent.aggregate([
      { $match: filter },
      { $group: { _id: "$floorPlan", digitalViews: { $sum: 1 } } },
      { $sort: { digitalViews: -1, _id: 1 } },
      { $limit: 50 },
      {
        $lookup: {
          from: FloorPlan.collection.name,
          localField: "_id",
          foreignField: "_id",
          pipeline: [{ $project: { name: 1 } }],
          as: "floor",
        },
      },
      {
        $project: {
          _id: 0,
          floorPlanId: { $toString: "$_id" },
          name: { $ifNull: [{ $first: "$floor.name" }, null] },
          digitalViews: 1,
        },
      },
    ]),
  ]);
  return {
    totalDigitalViews,
    uniqueDigitalVisitors,
    popularBooths,
    floorPlans,
    interactionTrend,
    physicalBoothVisits: null,
  };
}

export async function engagementAnalytics(expo, period, { now }) {
  const filter = { expo: expo._id };
  const [result] = await EventRegistration.aggregate([
    { $match: { ...filter, ...activeRegistration } },
    {
      $lookup: {
        from: User.collection.name,
        localField: "attendee",
        foreignField: "_id",
        pipeline: [
          { $match: { isActive: true, role: roles.ATTENDEE } },
          { $project: { _id: 1 } },
        ],
        as: "account",
      },
    },
    { $match: { "account.0": { $exists: true } } },
    countLookup(
      SessionRegistration,
      "_id",
      "eventRegistration",
      [
        {
          $match: {
            ...filter,
            ...activeRegistration,
            registeredAt: withinPeriod(period),
          },
        },
      ],
      "bookingCounts",
    ),
    countLookup(
      Bookmark,
      "attendee",
      "attendee",
      [
        {
          $match: {
            ...filter,
            bookmarkType: "session",
            createdAt: withinPeriod(period),
          },
        },
        {
          $lookup: {
            from: Session.collection.name,
            localField: "session",
            foreignField: "_id",
            pipeline: [
              { $match: { ...filter, status: visibleSessions } },
              { $project: { _id: 1 } },
            ],
            as: "visibleSession",
          },
        },
        { $match: { "visibleSession.0": { $exists: true } } },
      ],
      "bookmarkCounts",
    ),
    countLookup(
      Conversation,
      "attendee",
      "createdBy",
      [
        {
          $match: {
            ...filter,
            conversationType: chatTypes.ATTENDEE_EXHIBITOR,
            createdAt: withinPeriod(period),
          },
        },
      ],
      "conversationCounts",
    ),
    countLookup(
      AnalyticsEvent,
      "attendee",
      "user",
      [{ $match: trafficFilter(filter, period, now) }],
      "viewCounts",
    ),
    {
      $project: {
        bookings: lookupCount("bookingCounts"),
        bookmarks: lookupCount("bookmarkCounts"),
        discussions: lookupCount("conversationCounts"),
        digitalViews: lookupCount("viewCounts"),
      },
    },
    {
      $group: {
        _id: null,
        uniqueRegisteredAttendees: { $sum: 1 },
        attendeesRegisteredForSessions: {
          $sum: { $cond: [{ $gt: ["$bookings", 0] }, 1, 0] },
        },
        totalSessionRegistrations: { $sum: "$bookings" },
        totalSessionBookmarks: { $sum: "$bookmarks" },
        uniqueSessionBookmarkers: {
          $sum: { $cond: [{ $gt: ["$bookmarks", 0] }, 1, 0] },
        },
        attendeesWhoStartedExhibitorConversations: {
          $sum: { $cond: [{ $gt: ["$discussions", 0] }, 1, 0] },
        },
        totalDigitalViews: { $sum: "$digitalViews" },
        engagedAttendees: {
          $sum: {
            $cond: [
              {
                $gt: [
                  {
                    $add: [
                      "$bookings",
                      "$bookmarks",
                      "$discussions",
                      "$digitalViews",
                    ],
                  },
                  0,
                ],
              },
              1,
              0,
            ],
          },
        },
      },
    },
    { $project: { _id: 0 } },
  ]);
  const counts = result ?? {
    uniqueRegisteredAttendees: 0,
    attendeesRegisteredForSessions: 0,
    totalSessionRegistrations: 0,
    totalSessionBookmarks: 0,
    uniqueSessionBookmarkers: 0,
    attendeesWhoStartedExhibitorConversations: 0,
    totalDigitalViews: 0,
    engagedAttendees: 0,
  };
  return {
    ...counts,
    engagementPercentage: percentage(
      counts.engagedAttendees,
      counts.uniqueRegisteredAttendees,
    ),
    physicalAttendance: null,
  };
}

export const analyticsReports = {
  attendees: attendeeAnalytics,
  exhibitors: exhibitorAnalytics,
  booths: boothAnalytics,
  sessions: sessionAnalytics,
  engagement: engagementAnalytics,
  "booth-traffic": boothTrafficAnalytics,
  async overview(expo, period, options) {
    const [
      registrations,
      exhibitors,
      booths,
      sessions,
      engagement,
      boothTraffic,
    ] = await Promise.all([
      attendeeAnalytics(expo, period),
      exhibitorAnalytics(expo, period, options),
      boothAnalytics(expo),
      sessionAnalytics(expo, period, options),
      engagementAnalytics(expo, period, options),
      boothTrafficAnalytics(expo, period, options),
    ]);
    return {
      registrations,
      exhibitors,
      booths,
      sessions,
      engagement,
      boothTraffic: {
        totalDigitalViews: boothTraffic.totalDigitalViews,
        uniqueDigitalVisitors: boothTraffic.uniqueDigitalVisitors,
        physicalBoothVisits: null,
      },
    };
  },
};
