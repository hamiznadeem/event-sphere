import { applicationStatus } from "../constants/applicationStatus.js";
import {
  activeReservationStatuses,
  boothStatus,
} from "../constants/boothStatus.js";
import { eventRegistrationStatus } from "../constants/eventRegistrationStatus.js";
import { expoStatus } from "../constants/expoStatus.js";
import { sessionStatus } from "../constants/sessionStatus.js";
import AnalyticsEvent from "../models/AnalyticsEvent.js";
import Bookmark from "../models/Bookmark.js";
import Booth from "../models/Booth.js";
import BoothReservation from "../models/BoothReservation.js";
import Conversation from "../models/Conversation.js";
import EventRegistration from "../models/EventRegistration.js";
import Exhibitor from "../models/Exhibitor.js";
import Expo, { publicExpoFilter } from "../models/Expo.js";
import ExpoApplication from "../models/ExpoApplication.js";
import Session from "../models/Session.js";
import SessionRegistration from "../models/SessionRegistration.js";
import Speaker from "../models/Speaker.js";
import User from "../models/User.js";
import { withinPeriod } from "../utils/analyticsDates.js";
import {
  currentAllocationCount,
  statusCounts,
  trafficFilter,
} from "./analyticsService.js";
import { rejectWrite } from "./applicationWrites.js";
import { unreadChatCounts } from "./chatService.js";
import { activeRegistration } from "./eventRegistrationWrites.js";
import { ratingSummary } from "./feedbackSupportAnalytics.js";
import { notificationCount } from "./notificationService.js";

export function expoSummary(expo) {
  return {
    id: String(expo._id),
    title: expo.title,
    status: expo.status,
    startDate: expo.startDate,
    endDate: expo.endDate,
    timezone: expo.timezone ?? "UTC",
  };
}

async function dashboardUnread(user) {
  const [chat, unreadNotifications] = await Promise.all([
    unreadChatCounts(user._id),
    notificationCount(user.id),
  ]);
  return { unreadMessages: chat.unreadCount, unreadNotifications };
}

async function recentActivity(owner, scope, period) {
  const window = withinPeriod(period);
  const sources = [
    [Expo, { createdBy: owner }, "createdAt", "expo_created"],
    [ExpoApplication, scope, "createdAt", "application_submitted"],
    [BoothReservation, scope, "createdAt", "booth_reservation_created"],
    [EventRegistration, scope, "registeredAt", "attendee_registered"],
  ];
  const result = await Promise.all(
    sources.map(async ([model, filter, field, type]) => {
      const found = await model
        .find({ ...filter, [field]: window })
        .select("_id expo " + field)
        .sort({ [field]: -1, _id: -1 })
        .limit(10)
        .lean();
      return found.map((row) => ({
        type,
        resourceId: String(row._id),
        expoId: String(row.expo ?? row._id),
        occurredAt: row[field],
      }));
    }),
  );
  return result
    .flat()
    .sort(
      (a, b) =>
        b.occurredAt - a.occurredAt || b.resourceId.localeCompare(a.resourceId),
    )
    .slice(0, 10);
}

export async function adminDashboard(user, period, now) {
  const own = { createdBy: user._id };
  const ids = await Expo.distinct("_id", own);
  const scope = { expo: { $in: ids } };
  const published = { ...own, status: expoStatus.PUBLISHED };
  const [
    userGroups,
    newUsers,
    expos,
    upcoming,
    ongoing,
    totalProfiles,
    applications,
    booths,
    registrations,
    sessionRegistrations,
    sessions,
    upcomingSessions,
    totalSpeakers,
    activity,
  ] = await Promise.all([
    User.aggregate([
      {
        $group: {
          _id: { role: "$role", active: "$isActive" },
          count: { $sum: 1 },
        },
      },
    ]),
    User.countDocuments({ createdAt: withinPeriod(period) }),
    statusCounts(Expo, own, expoStatus),
    Expo.countDocuments({
      ...published,
      startDate: { $gt: now },
      endDate: { $gt: now },
    }),
    Expo.countDocuments({
      ...published,
      startDate: { $lte: now },
      endDate: { $gt: now },
    }),
    Exhibitor.countDocuments(),
    statusCounts(ExpoApplication, scope, applicationStatus),
    statusCounts(Booth, scope, boothStatus),
    statusCounts(EventRegistration, scope, eventRegistrationStatus),
    statusCounts(SessionRegistration, scope, eventRegistrationStatus),
    statusCounts(Session, scope, sessionStatus),
    Session.countDocuments({
      expo: {
        $in: await Expo.distinct("_id", { ...own, ...publicExpoFilter(now) }),
      },
      status: sessionStatus.PUBLISHED,
      startTime: { $gt: now },
    }),
    Speaker.countDocuments(),
    recentActivity(user._id, scope, period),
  ]);
  const users = {
    total: 0,
    admin: 0,
    attendee: 0,
    exhibitor: 0,
    active: 0,
    inactive: 0,
    newUsers,
  };
  for (const row of userGroups) {
    users.total += row.count;
    users[row._id.role] += row.count;
    users[row._id.active ? "active" : "inactive"] += row.count;
  }
  return {
    users: {
      total: users.total,
      administrators: users.admin,
      attendees: users.attendee,
      exhibitors: users.exhibitor,
      active: users.active,
      inactive: users.inactive,
      newUsers,
    },
    expos: { ...expos, upcoming, ongoing },
    exhibitorProfiles: totalProfiles,
    applications,
    booths,
    registrations: { event: registrations, session: sessionRegistrations },
    sessions: { ...sessions, upcoming: upcomingSessions, totalSpeakers },
    recentActivity: activity,
  };
}

async function ownUpcoming(model, initialFilter, stages, sort) {
  const [result] = await model.aggregate([
    { $match: initialFilter },
    ...stages,
    {
      $facet: {
        count: [{ $count: "value" }],
        next: [{ $sort: sort }, { $limit: 1 }],
      },
    },
  ]);
  return { count: result?.count[0]?.value ?? 0, next: result?.next[0] ?? null };
}

export async function attendeeDashboard(user, now) {
  const owned = { attendee: user._id };
  const active = { ...owned, ...activeRegistration };
  const [
    event,
    sessions,
    totalBookmarks,
    upcomingExpos,
    upcomingSessions,
    unread,
  ] = await Promise.all([
    statusCounts(EventRegistration, owned, eventRegistrationStatus),
    statusCounts(SessionRegistration, owned, eventRegistrationStatus),
    Bookmark.countDocuments(owned),
    ownUpcoming(
      EventRegistration,
      active,
      [
        {
          $lookup: {
            from: Expo.collection.name,
            localField: "expo",
            foreignField: "_id",
            pipeline: [
              { $match: { ...publicExpoFilter(now), startDate: { $gt: now } } },
              {
                $project: {
                  title: 1,
                  status: 1,
                  startDate: 1,
                  endDate: 1,
                  timezone: 1,
                },
              },
            ],
            as: "data",
          },
        },
        { $unwind: "$data" },
        { $replaceWith: "$data" },
      ],
      { startDate: 1, _id: 1 },
    ),
    ownUpcoming(
      SessionRegistration,
      active,
      [
        {
          $lookup: {
            from: EventRegistration.collection.name,
            localField: "eventRegistration",
            foreignField: "_id",
            pipeline: [{ $match: active }, { $project: { _id: 1 } }],
            as: "parent",
          },
        },
        { $match: { "parent.0": { $exists: true } } },
        {
          $lookup: {
            from: Expo.collection.name,
            localField: "expo",
            foreignField: "_id",
            pipeline: [
              { $match: publicExpoFilter(now) },
              { $project: { _id: 1 } },
            ],
            as: "publicExpo",
          },
        },
        { $match: { "publicExpo.0": { $exists: true } } },
        {
          $lookup: {
            from: Session.collection.name,
            localField: "session",
            foreignField: "_id",
            pipeline: [
              {
                $match: {
                  status: sessionStatus.PUBLISHED,
                  startTime: { $gt: now },
                },
              },
              {
                $project: {
                  expo: 1,
                  title: 1,
                  startTime: 1,
                  endTime: 1,
                  venue: 1,
                },
              },
            ],
            as: "data",
          },
        },
        { $unwind: "$data" },
        { $replaceWith: "$data" },
        {
          $project: {
            _id: 0,
            id: { $toString: "$_id" },
            expoId: { $toString: "$expo" },
            title: 1,
            startTime: 1,
            endTime: 1,
            venue: 1,
          },
        },
      ],
      { startTime: 1, id: 1 },
    ),
    dashboardUnread(user),
  ]);
  return {
    expoRegistrations: event,
    sessionRegistrations: sessions,
    totalBookmarks,
    upcomingRegisteredExpos: upcomingExpos.count,
    upcomingRegisteredSessions: upcomingSessions.count,
    nextExpo: upcomingExpos.next ? expoSummary(upcomingExpos.next) : null,
    nextSession: upcomingSessions.next,
    ...unread,
  };
}

const profileFields = [
  "companyName",
  "companyDescription",
  "industry",
  "businessEmail",
  "businessPhone",
  "address",
  "city",
  "country",
];

async function profileCounts(userId) {
  const [profile] = await Exhibitor.aggregate([
    { $match: { user: userId } },
    {
      $project: {
        productsAndServices: { $size: { $ifNull: ["$products", []] } },
        staffMembers: { $size: { $ifNull: ["$staff", []] } },
        profileComplete: {
          $and: profileFields.map((field) => ({
            $ne: [{ $ifNull: ["$" + field, ""] }, ""],
          })),
        },
      },
    },
  ]);
  return profile;
}

export async function exhibitorDashboard(user, period, now) {
  const profile = await profileCounts(user._id);
  const unread = await dashboardUnread(user);
  const base = {
    hasProfile: Boolean(profile),
    profileComplete: profile?.profileComplete ?? false,
    productsAndServices: profile?.productsAndServices ?? 0,
    staffMembers: profile?.staffMembers ?? 0,
    applications: Object.fromEntries(
      ["total", ...Object.values(applicationStatus)].map((status) => [
        status,
        0,
      ]),
    ),
    activeBoothReservations: 0,
    allocatedBooths: 0,
    upcomingParticipatingExpos: 0,
    attributedDigitalViews: 0,
    ...unread,
  };
  if (!profile) return base;
  const own = { exhibitor: profile._id };
  const [
    applications,
    activeBoothReservations,
    allocatedBooths,
    upcoming,
    attributedDigitalViews,
  ] = await Promise.all([
    statusCounts(ExpoApplication, own, applicationStatus),
    BoothReservation.countDocuments({
      ...own,
      status: { $in: activeReservationStatuses },
    }),
    currentAllocationCount(own),
    ownUpcoming(
      ExpoApplication,
      { ...own, status: applicationStatus.APPROVED },
      [
        {
          $lookup: {
            from: Expo.collection.name,
            localField: "expo",
            foreignField: "_id",
            pipeline: [
              { $match: { ...publicExpoFilter(now), startDate: { $gt: now } } },
              { $project: { startDate: 1 } },
            ],
            as: "data",
          },
        },
        { $unwind: "$data" },
        { $replaceWith: "$data" },
      ],
      { startDate: 1, _id: 1 },
    ),
    AnalyticsEvent.countDocuments(trafficFilter(own, period, now)),
  ]);
  return {
    ...base,
    applications,
    activeBoothReservations,
    allocatedBooths,
    upcomingParticipatingExpos: upcoming.count,
    attributedDigitalViews,
  };
}

export async function exhibitorExpoAnalytics(user, expo, period, now) {
  const profile = await Exhibitor.findOne({ user: user.id }).select("_id");
  if (!profile) rejectWrite(404, "Expo participation not found");
  const own = { expo: expo._id, exhibitor: profile._id };
  const application = await ExpoApplication.findOne(own).select("status");
  if (!application) rejectWrite(404, "Expo participation not found");

  const [
    reservation,
    allocated,
    attributedDigitalViews,
    conversations,
    receivedFeedback,
  ] = await Promise.all([
    BoothReservation.findOne(own)
      .select("status")
      .sort({ createdAt: -1, _id: -1 })
      .lean(),
    currentAllocationCount(own),
    AnalyticsEvent.countDocuments(trafficFilter(own, period, now)),
    Conversation.countDocuments({
      expo: expo._id,
      participants: user._id,
      createdAt: withinPeriod(period),
    }),
    ratingSummary({ ...own, feedbackType: "exhibitor" }),
  ]);
  return {
    applicationStatus: application.status,
    latestReservationStatus: reservation?.status ?? null,
    hasAllocatedBooth: allocated > 0,
    attributedDigitalViews,
    conversationsDuringPeriod: conversations,
    receivedFeedback,
  };
}
