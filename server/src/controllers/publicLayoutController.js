import { applicationStatus } from "../constants/applicationStatus.js";
import { boothStatus, reservationStatus } from "../constants/boothStatus.js";
import { roles } from "../constants/roles.js";
import Booth from "../models/Booth.js";
import BoothReservation from "../models/BoothReservation.js";
import Expo, { publicExpoFilter } from "../models/Expo.js";
import FloorPlan from "../models/FloorPlan.js";
import User from "../models/User.js";
import { rejectWrite } from "../services/applicationWrites.js";
import { listLayoutRecords } from "../utils/layoutQueries.js";
import { boothSearchFilter } from "./boothController.js";
import { boothAvailability } from "./floorPlanController.js";

async function visibleExpo(id) {
  const expo = await Expo.findOne({ _id: id, ...publicExpoFilter() });
  if (!expo) rejectWrite(404, "Expo not found");
  return expo;
}

async function visibleFloor(expo, id) {
  const floor = await FloorPlan.findOne({
    _id: id,
    expo: expo.id,
    isPublished: true,
  });
  if (!floor) rejectWrite(404, "Floor plan not found");
  return floor;
}

async function publicBooths(booths, expo) {
  const allocated = booths.filter(
    (booth) =>
      booth.status === boothStatus.ALLOCATED && booth.currentReservation,
  );
  const reservations = allocated.length
    ? await BoothReservation.find({
        _id: { $in: allocated.map((booth) => booth.currentReservation) },
        expo: expo.id,
        status: reservationStatus.APPROVED,
      })
        .populate("exhibitor", "user companyName industry city country logo")
        .populate("application", "expo status exhibitor")
    : [];
  const approved = reservations.filter(
    ({ application, exhibitor }) =>
      exhibitor &&
      application?.status === applicationStatus.APPROVED &&
      application.expo.equals(expo.id) &&
      application.exhibitor.equals(exhibitor.id),
  );
  const userIds = approved.length
    ? await User.distinct("_id", {
        _id: { $in: approved.map(({ exhibitor }) => exhibitor.user) },
        isActive: true,
        role: roles.EXHIBITOR,
      })
    : [];
  const active = new Set(userIds.map(String));
  const publicAllocations = new Map(
    approved
      .filter(({ exhibitor }) => active.has(String(exhibitor.user)))
      .map((reservation) => [reservation.id, reservation]),
  );

  return booths.map((booth) => {
    const reservation = publicAllocations.get(String(booth.currentReservation));
    const eligible =
      booth.status === boothStatus.ALLOCATED &&
      reservation?.booth.equals(booth.id) &&
      reservation.floorPlan.equals(booth.floorPlan);
    return {
      ...booth.toView(),
      exhibitor: eligible ? reservation.exhibitor.toSummary() : null,
    };
  });
}

export async function getPublicFloorPlans(req, res) {
  const expo = await visibleExpo(req.params.expoId);
  const floors = await FloorPlan.find({
    expo: expo.id,
    isPublished: true,
  }).sort({ floorNumber: 1, _id: 1 });
  const booths = await Booth.find({
    expo: expo.id,
    floorPlan: { $in: floors.map((floor) => floor.id) },
  }).select("floorPlan status");
  const byFloor = new Map(floors.map((floor) => [floor.id, []]));
  for (const booth of booths) byFloor.get(String(booth.floorPlan)).push(booth);
  return res.json({
    success: true,
    message: "Floor plans retrieved",
    data: {
      floorPlans: floors.map((floor) => ({
        ...floor.toView(),
        availability: boothAvailability(byFloor.get(floor.id)),
      })),
    },
  });
}

export async function getPublicFloorPlan(req, res) {
  const expo = await visibleExpo(req.params.expoId);
  const floor = await visibleFloor(expo, req.params.floorPlanId);
  const booths = await Booth.find({ expo: expo.id, floorPlan: floor.id }).sort({
    boothNumber: 1,
  });
  return res.json({
    success: true,
    message: "Floor plan retrieved",
    data: {
      floorPlan: floor.toView(),
      booths: await publicBooths(booths, expo),
      availability: boothAvailability(booths),
    },
  });
}

export async function getPublicBooths(req, res) {
  const expo = await visibleExpo(req.params.expoId);
  const floors = req.query.floorPlanId
    ? [(await visibleFloor(expo, req.query.floorPlanId)).id]
    : await FloorPlan.distinct("_id", { expo: expo.id, isPublished: true });
  const filter = boothSearchFilter(req.query, {
    expo: expo.id,
    floorPlan: { $in: floors },
  });
  const { records, pagination } = await listLayoutRecords(
    Booth,
    filter,
    req.query,
    "totalBooths",
  );
  return res.json({
    success: true,
    message: "Booths retrieved",
    data: { booths: await publicBooths(records, expo), pagination },
  });
}

export async function getPublicBooth(req, res) {
  const expo = await visibleExpo(req.params.expoId);
  const booth = await Booth.findOne({ _id: req.params.boothId, expo: expo.id });
  if (!booth) rejectWrite(404, "Booth not found");
  await visibleFloor(expo, booth.floorPlan);
  const [view] = await publicBooths([booth], expo);
  return res.json({
    success: true,
    message: "Booth retrieved",
    data: { booth: view },
  });
}
