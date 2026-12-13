import {
  activeReservationStatuses,
  boothStatus,
  maxBoothsPerFloor,
} from "../constants/boothStatus.js";
import Booth from "../models/Booth.js";
import BoothReservation from "../models/BoothReservation.js";
import FloorPlan from "../models/FloorPlan.js";
import { rejectWrite } from "../services/applicationWrites.js";
import {
  boothCanBeChanged,
  findLayoutBooth,
  findLayoutExpo,
  findLayoutFloor,
  insideFloor,
  layoutWrite,
  rectanglesOverlap,
} from "../services/layoutWrites.js";
import { approvedParticipation } from "../services/reservationWrites.js";
import { publishNotices } from "../services/notificationService.js";
import {
  basicExpoFields,
  basicFloorFields,
  expoSummary,
  floorSummary,
  listLayoutRecords,
  literalSearch,
} from "../utils/layoutQueries.js";
import { boothFields } from "../validators/boothValidator.js";

const structure = ["boothNumber", "type", "size", "position", "facilities"];

function editedFields(body = {}) {
  return Object.fromEntries(
    boothFields
      .filter((field) => Object.hasOwn(body, field))
      .map((field) => [field, body[field]]),
  );
}

function boothResponse(res, booth, message, status = 200) {
  return res
    .status(status)
    .json({ success: true, message, data: { booth: booth.toView(true) } });
}

function refreshBooth(req, booth, changeType) {
  return publishNotices(req, [], {
    event: "booth:updated",
    expoId: booth.expo,
    floorPlanId: booth.floorPlan,
    boothId: booth.id,
    changeType,
  });
}

function checkPosition(position, floor, otherBooths) {
  if (!insideFloor(position, floor))
    rejectWrite(400, "Booth position must fit inside the floor plan");
  if (
    otherBooths.some((booth) => rectanglesOverlap(position, booth.position))
  ) {
    rejectWrite(409, "Booth position overlaps another booth");
  }
}

async function editableBooth(req, session) {
  const booth = await findLayoutBooth(req.params.id, session);
  const floor = await findLayoutFloor(booth.floorPlan, session);
  if (!booth.expo.equals(floor.expo))
    rejectWrite(409, "Booth and floor plan have different expos");
  await findLayoutExpo(booth.expo, { adminId: req.user.id }, session);
  return { booth, floor };
}

export async function createBooth(req, res) {
  const booth = await layoutWrite(async (session) => {
    const floor = await findLayoutFloor(req.body.floorPlanId, session);
    const expo = await findLayoutExpo(
      floor.expo,
      { adminId: req.user.id },
      session,
    );
    const existing = await Booth.find({ floorPlan: floor.id })
      .select("position")
      .session(session);
    if (existing.length >= maxBoothsPerFloor)
      rejectWrite(409, "Floor plan already has the maximum number of booths");
    checkPosition(req.body.position, floor, existing);
    const [created] = await Booth.create(
      [{ ...editedFields(req.body), expo: expo.id, floorPlan: floor.id }],
      { session },
    );
    return created;
  });
  await refreshBooth(req, booth, "created");
  return boothResponse(res, booth, "Booth created", 201);
}

export function boothSearchFilter(query, filter = {}) {
  if (query.type) filter.type = query.type;
  const search = literalSearch(query.search);
  if (search) filter.$or = [{ boothNumber: search }, { name: search }];
  return filter;
}

export async function getBooths(req, res) {
  const { expoId, floorPlanId, status } = req.query;
  const filter = boothSearchFilter(req.query);
  if (expoId) filter.expo = expoId;
  if (floorPlanId) filter.floorPlan = floorPlanId;
  if (status) filter.status = status;
  const { records, pagination } = await listLayoutRecords(
    Booth,
    filter,
    req.query,
    "totalBooths",
    (query) =>
      query
        .populate("floorPlan", basicFloorFields)
        .populate("expo", basicExpoFields)
        .populate("currentReservation", "status allocationType exhibitor"),
  );
  return res.json({
    success: true,
    message: "Booths retrieved",
    data: {
      booths: records.map((booth) => ({
        ...booth.toView(true),
        floorPlanDetails: floorSummary(booth.floorPlan),
        expoDetails: expoSummary(booth.expo),
        reservation: booth.currentReservation
          ? {
              id: booth.currentReservation.id,
              status: booth.currentReservation.status,
              allocationType: booth.currentReservation.allocationType,
            }
          : null,
      })),
      pagination,
    },
  });
}

export async function getBooth(req, res) {
  const booth = await Booth.findById(req.params.id)
    .populate("floorPlan", basicFloorFields)
    .populate("expo", basicExpoFields)
    .populate({
      path: "currentReservation",
      populate: {
        path: "exhibitor",
        select: "companyName industry city country logo",
      },
    });
  if (!booth) rejectWrite(404, "Booth not found");
  return res.json({
    success: true,
    message: "Booth retrieved",
    data: {
      booth: booth.toView(true),
      floorPlan: floorSummary(booth.floorPlan),
      expo: expoSummary(booth.expo),
      reservation: booth.currentReservation?.toView(true) ?? null,
      allocatedExhibitor:
        booth.status === boothStatus.ALLOCATED
          ? (booth.currentReservation?.exhibitor?.toSummary() ?? null)
          : null,
    },
  });
}

export async function updateBooth(req, res) {
  const fields = editedFields(req.body);
  if (!Object.keys(fields).length)
    rejectWrite(400, "Provide a booth field to update");
  const result = await layoutWrite(async (session) => {
    const { booth, floor } = await editableBooth(req, session);
    if (
      !boothCanBeChanged(booth) &&
      structure.some((field) => Object.hasOwn(fields, field))
    ) {
      rejectWrite(409, "Only name and description can change on held booths");
    }
    if (fields.position) {
      const others = await Booth.find({
        floorPlan: floor.id,
        _id: { $ne: booth.id },
      })
        .select("position")
        .session(session);
      checkPosition(fields.position, floor, others);
    }
    booth.set(fields);
    return booth.save({ session });
  });
  await refreshBooth(req, result, "updated");
  return boothResponse(res, result, "Booth updated");
}

export async function deleteBooth(req, res) {
  const deleted = await layoutWrite(async (session) => {
    const { booth, floor } = await editableBooth(req, session);
    if (
      !boothCanBeChanged(booth) ||
      (await BoothReservation.exists({ booth: booth.id }).session(session))
    ) {
      rejectWrite(
        409,
        "Booths with reservations or reservation history cannot be deleted",
      );
    }
    if (
      floor.isPublished &&
      !(await Booth.exists({
        floorPlan: floor.id,
        _id: { $ne: booth.id },
      }).session(session))
    ) {
      rejectWrite(
        409,
        "Unpublish the floor plan before deleting its last booth",
      );
    }
    await Booth.deleteOne({ _id: booth.id }, { session });
    return booth;
  });
  await refreshBooth(req, deleted, "deleted");
  return res.json({ success: true, message: "Booth deleted", data: {} });
}

async function toggleAvailability(req, res, enable) {
  const expected = enable ? boothStatus.UNAVAILABLE : boothStatus.AVAILABLE;
  const next = enable ? boothStatus.AVAILABLE : boothStatus.UNAVAILABLE;
  const updated = await layoutWrite(async (session) => {
    const { booth } = await editableBooth(req, session);
    if (
      enable &&
      (await BoothReservation.exists({
        booth: booth.id,
        status: { $in: activeReservationStatuses },
      }).session(session))
    ) {
      rejectWrite(409, "The booth has an active reservation");
    }
    const result = await Booth.findOneAndUpdate(
      { _id: booth.id, status: expected, currentReservation: null },
      { $set: { status: next } },
      { returnDocument: "after", session },
    );
    if (!result)
      rejectWrite(409, "The booth must be " + expected + " for this operation");
    return result;
  });
  await refreshBooth(req, updated, "availability");
  return boothResponse(
    res,
    updated,
    enable ? "Booth enabled" : "Booth disabled",
  );
}

export const enableBooth = (req, res) => toggleAvailability(req, res, true);
export const disableBooth = (req, res) => toggleAvailability(req, res, false);

export async function getAvailableBooths(req, res) {
  const expo = await findLayoutExpo(req.params.expoId, { published: true });
  await approvedParticipation(expo, { userId: req.user.id });
  const floors = await FloorPlan.distinct("_id", {
    expo: expo.id,
    isPublished: true,
    ...(req.query.floorPlanId ? { _id: req.query.floorPlanId } : {}),
  });
  const filter = boothSearchFilter(req.query, {
    expo: expo.id,
    floorPlan: { $in: floors },
    status: boothStatus.AVAILABLE,
    currentReservation: null,
  });
  const { records, pagination } = await listLayoutRecords(
    Booth,
    filter,
    req.query,
    "totalBooths",
    (query) => query.populate("floorPlan", basicFloorFields),
  );
  return res.json({
    success: true,
    message: "Available booths retrieved",
    data: {
      booths: records.map((booth) => ({
        ...booth.toView(),
        floorPlanDetails: floorSummary(booth.floorPlan),
      })),
      pagination,
    },
  });
}
