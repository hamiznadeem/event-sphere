import { notificationTypes as types } from "../constants/notificationTypes.js";
import { saveNotices } from "./notificationService.js";
import { applicationStatus } from "../constants/applicationStatus.js";
import {
  activeReservationStatuses,
  boothStatus,
  reservationStatus,
} from "../constants/boothStatus.js";
import { roles } from "../constants/roles.js";
import Booth from "../models/Booth.js";
import BoothReservation from "../models/BoothReservation.js";
import Exhibitor from "../models/Exhibitor.js";
import ExpoApplication from "../models/ExpoApplication.js";
import User from "../models/User.js";
import { rejectWrite } from "./applicationWrites.js";
import {
  expoAcceptsReservations,
  findLayoutBooth,
  findLayoutExpo,
  findLayoutFloor,
  layoutWrite,
  requirePublishedFloor,
} from "./layoutWrites.js";

export async function approvedParticipation(
  expo,
  { userId, applicationId },
  session = null,
) {
  const applicationById = applicationId
    ? await ExpoApplication.findById(applicationId).session(session)
    : null;
  if (applicationId && !applicationById)
    rejectWrite(404, "Expo application not found");
  if (applicationById && !applicationById.expo.equals(expo.id)) {
    rejectWrite(409, "Application and booth must belong to the same expo");
  }
  const profile = applicationById
    ? await Exhibitor.findById(applicationById.exhibitor).session(session)
    : await Exhibitor.findOne({ user: userId }).session(session);
  if (!profile) rejectWrite(403, "An exhibitor company profile is required");

  const application =
    applicationById ??
    (await ExpoApplication.findOne({
      expo: expo.id,
      exhibitor: profile.id,
    }).session(session));
  if (!application || application.status !== applicationStatus.APPROVED) {
    rejectWrite(
      userId ? 403 : 409,
      "An approved application for this expo is required",
    );
  }

  const filter = { _id: profile.user, isActive: true, role: roles.EXHIBITOR };
  // The account write conflicts with deactivation while this transaction is in flight.
  const active = session
    ? (
        await User.updateOne(
          filter,
          { $inc: { __v: 1 } },
          { session, timestamps: false },
        )
      ).matchedCount
    : await User.exists(filter);
  if (!active) rejectWrite(409, "The exhibitor account must be active");
  return { profile, application };
}

async function setCurrentBooth(filter, status, currentReservation, session) {
  const result = await Booth.updateOne(
    filter,
    { $set: { status, currentReservation } },
    { session },
  );
  if (!result.matchedCount)
    rejectWrite(409, "The booth availability changed. Reload and try again.");
}

async function reservationChange(
  reservation,
  recipient,
  type,
  sender,
  session,
) {
  const notices = await saveNotices(
    [recipient],
    type,
    {
      expo: reservation.expo,
      sender,
      relatedType: "reservation",
      relatedId: reservation.id,
    },
    session,
  );
  return {
    reservation,
    notices,
    live: {
      event: "booth:updated",
      expoId: reservation.expo,
      floorPlanId: reservation.floorPlan,
      boothId: reservation.booth,
      changeType: "availability",
    },
  };
}

export function startReservation({
  boothId,
  notes,
  userId,
  applicationId,
  adminId,
}) {
  return layoutWrite(async (session) => {
    const booth = await findLayoutBooth(boothId, session);
    const floor = await findLayoutFloor(booth.floorPlan, session);
    if (!booth.expo.equals(floor.expo))
      rejectWrite(409, "Booth and floor plan have different expos");
    const expo = await findLayoutExpo(
      booth.expo,
      { adminId, published: true },
      session,
    );
    requirePublishedFloor(floor);
    if (booth.status !== boothStatus.AVAILABLE || booth.currentReservation) {
      rejectWrite(409, "The booth is not available");
    }
    const { profile, application } = await approvedParticipation(
      expo,
      { userId, applicationId },
      session,
    );
    return createReservation(
      { expo, floor, booth, profile, application, notes, userId, adminId },
      session,
    );
  });
}

// A pending application records a preference. Only approval takes the booth.
export async function availableApplicationBooth(expo, boothId, session) {
  const booth = await Booth.findOne({
    _id: boothId,
    expo: expo.id,
    status: boothStatus.AVAILABLE,
    currentReservation: null,
  }).session(session);
  if (!booth)
    rejectWrite(409, "The selected booth is not available for this Expo.");
  const floor = await findLayoutFloor(booth.floorPlan, session);
  if (!floor.expo.equals(expo.id))
    rejectWrite(409, "The booth must belong to this Expo.");
  requirePublishedFloor(floor);
  return { booth, floor };
}

export async function allocateApplicationBooth(
  expo,
  application,
  profile,
  session,
) {
  const requested = application.requestedBooth;
  const { booth, floor } = await availableApplicationBooth(
    expo,
    requested.booth,
    session,
  );
  if (
    booth.boothNumber !== requested.boothNumber ||
    floor.name !== requested.floorName
  )
    rejectWrite(
      409,
      "The selected booth or floor has changed. Review the application again.",
    );
  return createReservation(
    {
      expo,
      floor,
      booth,
      profile,
      application,
      adminId: application.reviewedBy,
      combined: true,
    },
    session,
  );
}

async function createReservation(
  {
    expo,
    floor,
    booth,
    profile,
    application,
    notes,
    adminId,
    userId,
    combined = false,
  },
  session,
) {
  const approved = Boolean(adminId);
  const [reservation] = await BoothReservation.create(
    [
      {
        expo: expo.id,
        floorPlan: floor.id,
        booth: booth.id,
        exhibitor: profile.id,
        application: application.id,
        notes,
        status: approved
          ? reservationStatus.APPROVED
          : reservationStatus.PENDING,
        allocationType: approved && !combined ? "manual" : "self",
        ...(approved ? { reviewedBy: adminId, reviewedAt: new Date() } : {}),
      },
    ],
    { session },
  );
  await setCurrentBooth(
    {
      _id: booth.id,
      status: boothStatus.AVAILABLE,
      currentReservation: null,
    },
    approved ? boothStatus.ALLOCATED : boothStatus.RESERVED,
    reservation.id,
    session,
  );
  return reservationChange(
    reservation,
    approved ? profile.user : expo.createdBy,
    combined
      ? types.BOOTH_RESERVATION_APPROVED
      : approved
        ? types.BOOTH_ALLOCATED
        : types.BOOTH_RESERVED,
    adminId ?? userId,
    session,
  );
}

export function changeReservation({ id, actor, action, own = false, reason }) {
  const approving = action === "approve";
  const cancelling = action === "cancel";
  return layoutWrite(async (session) => {
    const filter = { _id: id };
    if (own) {
      const profile = await Exhibitor.findOne({ user: actor }).session(session);
      if (!profile) rejectWrite(404, "Reservation not found");
      filter.exhibitor = profile.id;
    }
    const current = await BoothReservation.findOne(filter).session(session);
    if (!current) rejectWrite(404, "Reservation not found");

    const expo = await findLayoutExpo(
      current.expo,
      {
        adminId: own ? undefined : actor,
        published: approving,
        allowClosed: !approving,
      },
      session,
    );
    const allowedStatuses =
      cancelling && !own
        ? activeReservationStatuses
        : [reservationStatus.PENDING];
    if (!allowedStatuses.includes(current.status)) {
      rejectWrite(409, "The reservation cannot make this status transition");
    }
    if (cancelling && expo.startDate <= new Date()) {
      rejectWrite(
        409,
        "Reservations can only be cancelled before the expo starts",
      );
    }

    const floor = await findLayoutFloor(current.floorPlan, session);
    if (!floor.expo.equals(expo.id))
      rejectWrite(409, "The floor plan and reservation have different expos");
    const expected =
      current.status === reservationStatus.PENDING
        ? boothStatus.RESERVED
        : boothStatus.ALLOCATED;
    const boothFilter = {
      _id: current.booth,
      expo: current.expo,
      floorPlan: current.floorPlan,
      currentReservation: current.id,
      status: expected,
    };

    const now = new Date();
    let update;
    if (approving) {
      requirePublishedFloor(floor);
      const { profile } = await approvedParticipation(
        expo,
        { applicationId: current.application },
        session,
      );
      if (!current.exhibitor.equals(profile.id))
        rejectWrite(409, "The application does not match the exhibitor");
      update = {
        status: reservationStatus.APPROVED,
        reviewedBy: actor,
        reviewedAt: now,
      };
      await setCurrentBooth(
        boothFilter,
        boothStatus.ALLOCATED,
        current.id,
        session,
      );
    } else {
      update = cancelling
        ? {
            status: reservationStatus.CANCELLED,
            cancelledBy: actor,
            cancelledAt: now,
            cancellationReason: reason,
          }
        : {
            status: reservationStatus.REJECTED,
            reviewedBy: actor,
            reviewedAt: now,
            rejectionReason: reason,
          };
      const status =
        expoAcceptsReservations(expo, now) && floor.isPublished
          ? boothStatus.AVAILABLE
          : boothStatus.UNAVAILABLE;
      await setCurrentBooth(boothFilter, status, null, session);
    }
    const revised = await BoothReservation.findOneAndUpdate(
      { _id: current.id, status: current.status },
      { $set: update },
      { returnDocument: "after", session },
    );
    if (!revised)
      rejectWrite(409, "The reservation status changed. Reload and try again.");
    const profile = own
      ? null
      : await Exhibitor.findById(revised.exhibitor)
          .select("user")
          .session(session);
    const type = approving
      ? types.BOOTH_RESERVATION_APPROVED
      : cancelling
        ? types.BOOTH_RESERVATION_CANCELLED
        : types.BOOTH_RESERVATION_REJECTED;
    return reservationChange(
      revised,
      own ? expo.createdBy : profile?.user,
      type,
      actor,
      session,
    );
  });
}
