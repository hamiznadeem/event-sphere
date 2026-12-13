import { publishNotices } from "../services/notificationService.js";
import { activeReservationStatuses } from "../constants/boothStatus.js";
import { roles } from "../constants/roles.js";
import { getSessionUser } from "../middleware/authMiddleware.js";
import { floorPlanImages } from "../middleware/uploadMiddleware.js";
import Booth from "../models/Booth.js";
import BoothReservation from "../models/BoothReservation.js";
import Expo, { publicExpoFilter } from "../models/Expo.js";
import FloorPlan from "../models/FloorPlan.js";
import Session from "../models/Session.js";
import { rejectWrite } from "../services/applicationWrites.js";
import {
  findLayoutExpo,
  findLayoutFloor,
  insideFloor,
  layoutWrite,
  rectanglesOverlap,
} from "../services/layoutWrites.js";
import {
  cleanUpFailedImageWrite,
  isImageFilename,
  removeImage,
  saveImage,
} from "../utils/imageFiles.js";
import {
  basicExpoFields,
  expoSummary,
  listLayoutRecords,
  literalSearch,
} from "../utils/layoutQueries.js";
import { floorPlanFields } from "../validators/floorPlanValidator.js";

function editedFields(body = {}) {
  return Object.fromEntries(
    floorPlanFields
      .filter((field) => Object.hasOwn(body, field))
      .map((field) => [field, body[field]]),
  );
}

function floorResponse(res, floorPlan, message, status = 200) {
  return res.status(status).json({
    success: true,
    message,
    data: { floorPlan: floorPlan.toView(true) },
  });
}

function refreshFloor(req, floor, changeType, floorInvalidation = false) {
  return publishNotices(req, [], {
    event: "booth:updated",
    expoId: floor.expo,
    floorPlanId: floor.id,
    changeType,
    floorInvalidation,
  });
}

export function boothAvailability(booths) {
  const summary = {
    totalBooths: booths.length,
    available: 0,
    reserved: 0,
    allocated: 0,
    unavailable: 0,
  };
  for (const booth of booths) summary[booth.status] += 1;
  return summary;
}

export async function createFloorPlan(req, res) {
  const floorPlan = await layoutWrite(async (session) => {
    const expo = await findLayoutExpo(
      req.body.expoId,
      { adminId: req.user.id },
      session,
    );
    const [created] = await FloorPlan.create(
      [{ ...editedFields(req.body), expo: expo.id, createdBy: req.user.id }],
      { session },
    );
    return created;
  });
  await req.app.locals.analytics?.changed([floorPlan.expo]);
  return floorResponse(res, floorPlan, "Floor plan created", 201);
}

export async function getFloorPlans(req, res) {
  const { expoId, isPublished, search } = req.query;
  const filter = {};
  if (expoId) filter.expo = expoId;
  if (isPublished !== undefined) filter.isPublished = isPublished === "true";
  const match = literalSearch(search);
  if (match) filter.$or = [{ name: match }, { hallName: match }];
  const { records, pagination } = await listLayoutRecords(
    FloorPlan,
    filter,
    req.query,
    "totalFloorPlans",
    (query) => query.populate("expo", basicExpoFields),
  );
  return res.json({
    success: true,
    message: "Floor plans retrieved",
    data: {
      floorPlans: records.map((floor) => ({
        ...floor.toView(true),
        expoDetails: expoSummary(floor.expo),
      })),
      pagination,
    },
  });
}

export async function getFloorPlan(req, res) {
  const floorPlan = await FloorPlan.findById(req.params.id).populate(
    "expo",
    basicExpoFields,
  );
  if (!floorPlan) rejectWrite(404, "Floor plan not found");
  const booths = await Booth.find({ floorPlan: floorPlan.id }).sort({
    boothNumber: 1,
  });
  return res.json({
    success: true,
    message: "Floor plan retrieved",
    data: {
      floorPlan: floorPlan.toView(true),
      expo: expoSummary(floorPlan.expo),
      booths: booths.map((booth) => booth.toView(true)),
      availability: boothAvailability(booths),
    },
  });
}

async function editableFloor(req, session = null) {
  const floor = await findLayoutFloor(req.params.id, session);
  await findLayoutExpo(floor.expo, { adminId: req.user.id }, session);
  return floor;
}

export async function updateFloorPlan(req, res) {
  const fields = editedFields(req.body);
  if (!Object.keys(fields).length)
    rejectWrite(400, "Provide a floor plan field to update");
  const floor = await layoutWrite(async (session) => {
    const current = await editableFloor(req, session);
    current.set(fields);
    if (current.isModified("width") || current.isModified("height")) {
      const booths = await Booth.find({ floorPlan: current.id })
        .select("position")
        .session(session);
      if (booths.some((booth) => !insideFloor(booth.position, current))) {
        rejectWrite(409, "Existing booths must fit within the new dimensions");
      }
    }
    return current.save({ session });
  });
  await refreshFloor(req, floor, "floor-updated");
  return floorResponse(res, floor, "Floor plan updated");
}

export async function deleteFloorPlan(req, res) {
  const { image, expoId } = await layoutWrite(async (session) => {
    const floor = await editableFloor(req, session);
    const filter = { floorPlan: floor.id };
    if (await Session.exists(filter).session(session)) {
      rejectWrite(409, "A session references this floor plan");
    }
    if (
      floor.isPublished ||
      (await Booth.exists(filter).session(session)) ||
      (await BoothReservation.exists(filter).session(session))
    ) {
      rejectWrite(
        409,
        "Only unpublished floor plans without booths or reservation history can be deleted",
      );
    }
    await FloorPlan.deleteOne({ _id: floor.id }, { session });
    return { image: floor.backgroundImage, expoId: floor.expo };
  });
  await removeImage(floorPlanImages, image);
  await req.app.locals.analytics?.changed([expoId]);
  return res.json({ success: true, message: "Floor plan deleted", data: {} });
}

export async function publishFloorPlan(req, res) {
  const floor = await layoutWrite(async (session) => {
    const current = await editableFloor(req, session);
    if (current.isPublished)
      rejectWrite(409, "Floor plan is already published");
    const booths = await Booth.find({ floorPlan: current.id })
      .select("position")
      .session(session);
    if (!booths.length)
      rejectWrite(409, "Add at least one booth before publishing");
    for (const [index, booth] of booths.entries()) {
      if (
        !insideFloor(booth.position, current) ||
        booths
          .slice(index + 1)
          .some((other) => rectanglesOverlap(booth.position, other.position))
      ) {
        rejectWrite(409, "Fix booth boundaries and overlaps before publishing");
      }
    }
    current.isPublished = true;
    return current.save({ session });
  });
  await refreshFloor(req, floor, "floor-published");
  return floorResponse(res, floor, "Floor plan published");
}

export async function unpublishFloorPlan(req, res) {
  const floor = await layoutWrite(async (session) => {
    const current = await editableFloor(req, session);
    if (!current.isPublished) rejectWrite(409, "Floor plan is not published");
    if (
      await BoothReservation.exists({
        floorPlan: current.id,
        status: { $in: activeReservationStatuses },
      }).session(session)
    )
      rejectWrite(409, "Active booth reservations prevent unpublishing");
    current.isPublished = false;
    return current.save({ session });
  });
  await refreshFloor(req, floor, "floor-unpublished", true);
  return floorResponse(res, floor, "Floor plan unpublished");
}

export async function checkFloorImageEditable(req, res, next) {
  await editableFloor(req);
  return next();
}

async function changeFloorImage(req, image) {
  return layoutWrite(async (session) => {
    const floor = await editableFloor(req, session);
    const previous = floor.backgroundImage;
    floor.backgroundImage = image;
    await floor.save({ session });
    return { floor, previous };
  });
}

export async function uploadFloorImage(req, res) {
  const image = await saveImage(floorPlanImages, req.file);
  let result;
  try {
    result = await changeFloorImage(req, image);
  } catch (error) {
    await cleanUpFailedImageWrite(floorPlanImages, image, error);
    throw error;
  }
  await removeImage(floorPlanImages, result.previous);
  await refreshFloor(req, result.floor, "floor-updated");
  return floorResponse(res, result.floor, "Floor plan image updated");
}

export async function removeFloorImage(req, res) {
  const result = await changeFloorImage(req, null);
  await removeImage(floorPlanImages, result.previous);
  await refreshFloor(req, result.floor, "floor-updated");
  return floorResponse(res, result.floor, "Floor plan image removed");
}

export async function allowFloorImage(req, res, next) {
  const filename = req.path.slice(1);
  if (!isImageFilename(filename) || !["GET", "HEAD"].includes(req.method)) {
    rejectWrite(404, "Floor plan image not found");
  }
  const floor = await FloorPlan.findOne({
    backgroundImage: floorPlanImages.url + "/" + filename,
  });
  if (!floor) rejectWrite(404, "Floor plan image not found");
  if (
    floor.isPublished &&
    (await Expo.exists({ _id: floor.expo, ...publicExpoFilter() }))
  ) {
    res.set("Cache-Control", "no-store");
    return next();
  }
  const user = await getSessionUser(req);
  const owner =
    user?.role === roles.ADMIN &&
    (await Expo.exists({ _id: floor.expo, createdBy: user.id }));
  if (!owner) rejectWrite(404, "Floor plan image not found");
  res.set("Cache-Control", "no-store");
  return next();
}
