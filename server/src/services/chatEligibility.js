import {
  activeApplicationStatuses,
  applicationStatus,
} from "../constants/applicationStatus.js";
import { boothStatus, reservationStatus } from "../constants/boothStatus.js";
import { chatTypes } from "../constants/chatTypes.js";
import { expoStatus } from "../constants/expoStatus.js";
import { roles } from "../constants/roles.js";
import Booth from "../models/Booth.js";
import BoothReservation from "../models/BoothReservation.js";
import EventRegistration from "../models/EventRegistration.js";
import Exhibitor from "../models/Exhibitor.js";
import ExpoApplication from "../models/ExpoApplication.js";
import FloorPlan from "../models/FloorPlan.js";
import { activeRegistration } from "./eventRegistrationWrites.js";

export function isChatExpo(expo) {
  return expo?.status === expoStatus.PUBLISHED && expo.endDate > new Date();
}

export function shareBoothEdge(a, b) {
  const verticalOverlap =
    Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  const horizontalOverlap =
    Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  return (
    ((a.x + a.width === b.x || b.x + b.width === a.x) && verticalOverlap > 0) ||
    ((a.y + a.height === b.y || b.y + b.height === a.y) &&
      horizontalOverlap > 0)
  );
}

export async function allocatedBooths(expo, filter, dbSession = null) {
  const reservations = await BoothReservation.find({
    ...filter,
    expo,
    status: reservationStatus.APPROVED,
  })
    .select("exhibitor booth floorPlan application")
    .session(dbSession);
  if (!reservations.length) return [];
  const booths = await Booth.find({
    _id: { $in: reservations.map((record) => record.booth) },
    expo,
    status: boothStatus.ALLOCATED,
  })
    .select("currentReservation floorPlan position boothNumber")
    .session(dbSession);
  const floors = await FloorPlan.find({
    _id: { $in: reservations.map((record) => record.floorPlan) },
    expo,
    isPublished: true,
  })
    .select("name")
    .session(dbSession);
  const boothById = new Map(booths.map((booth) => [booth.id, booth]));
  const floorById = new Map(floors.map((floor) => [floor.id, floor]));
  return reservations.flatMap((reservation) => {
    const booth = boothById.get(String(reservation.booth));
    const floor = floorById.get(String(reservation.floorPlan));
    if (
      !booth?.currentReservation?.equals(reservation.id) ||
      !floor ||
      !booth.floorPlan.equals(floor.id)
    )
      return [];
    return [{ reservation, booth, floor }];
  });
}

export function neighboringBooths(first, second) {
  return (
    first.floor.id === second.floor.id &&
    shareBoothEdge(first.booth.position, second.booth.position)
  );
}

// Return the application records that a write must coordinate, or null if eligibility ended.
export async function chatEligibility(expo, users, type, dbSession = null) {
  if (
    !isChatExpo(expo) ||
    users.length !== 2 ||
    users.some((user) => !user.isActive)
  )
    return null;
  const exhibitors = users.filter((user) => user.role === roles.EXHIBITOR);
  const attendee = users.find((user) => user.role === roles.ATTENDEE);
  const organizer = users.find(
    (user) => user.role === roles.ADMIN && expo.createdBy.equals(user.id),
  );
  if (
    type === chatTypes.ATTENDEE_EXHIBITOR &&
    (exhibitors.length !== 1 || !attendee)
  )
    return null;
  if (
    type === chatTypes.EXHIBITOR_ORGANIZER &&
    (exhibitors.length !== 1 || !organizer)
  )
    return null;
  if (type === chatTypes.EXHIBITOR_EXHIBITOR && exhibitors.length !== 2)
    return null;

  const profiles = await Exhibitor.find({
    user: { $in: exhibitors.map((user) => user.id) },
  })
    .select("_id")
    .session(dbSession);
  if (profiles.length !== exhibitors.length) return null;
  const statuses =
    type === chatTypes.EXHIBITOR_ORGANIZER
      ? activeApplicationStatuses
      : [applicationStatus.APPROVED];
  const applications = await ExpoApplication.find({
    expo: expo.id,
    exhibitor: { $in: profiles.map((profile) => profile.id) },
    status: { $in: statuses },
  })
    .select("exhibitor status")
    .session(dbSession);
  if (applications.length !== profiles.length) return null;

  if (
    attendee &&
    !(await EventRegistration.exists({
      expo: expo.id,
      attendee: attendee.id,
      ...activeRegistration,
    }).session(dbSession))
  )
    return null;

  if (type === chatTypes.EXHIBITOR_EXHIBITOR) {
    const booths = await allocatedBooths(
      expo.id,
      { exhibitor: { $in: profiles.map((profile) => profile.id) } },
      dbSession,
    );
    if (booths.length !== 2 || !neighboringBooths(booths[0], booths[1]))
      return null;
    if (
      !booths.every(({ reservation }) =>
        applications.some(
          (application) =>
            reservation.application.equals(application.id) &&
            reservation.exhibitor.equals(application.exhibitor),
        ),
      )
    )
      return null;
  }
  return applications;
}
