import { publishNotices } from "../services/notificationService.js";
import BoothReservation from "../models/BoothReservation.js";
import Exhibitor from "../models/Exhibitor.js";
import { rejectWrite } from "../services/applicationWrites.js";
import {
  changeReservation,
  startReservation,
} from "../services/reservationWrites.js";
import {
  basicExpoFields,
  basicFloorFields,
  expoSummary,
  floorSummary,
  listLayoutRecords,
  literalSearch,
} from "../utils/layoutQueries.js";

function populateReservation(query) {
  return query
    .populate("expo", basicExpoFields)
    .populate("floorPlan", basicFloorFields)
    .populate(
      "booth",
      "expo floorPlan boothNumber name description type size position facilities status",
    )
    .populate("exhibitor", "companyName industry city country logo");
}

function reservationDetails(reservation, admin) {
  return {
    ...reservation.toView(admin),
    expoDetails: expoSummary(reservation.expo),
    floorPlanDetails: floorSummary(reservation.floorPlan),
    boothDetails: reservation.booth.toView(),
    ...(admin ? { exhibitorDetails: reservation.exhibitor.toSummary() } : {}),
  };
}

async function ownFilter(req) {
  const profile = await Exhibitor.findOne({ user: req.user.id }).select("_id");
  if (!profile) rejectWrite(404, "Exhibitor profile not found");
  return { exhibitor: profile.id };
}

async function list(req, res, admin) {
  const {
    expoId,
    floorPlanId,
    boothId,
    exhibitorId,
    status,
    allocationType,
    search,
  } = req.query;
  const filter = admin ? {} : await ownFilter(req);
  if (expoId) filter.expo = expoId;
  if (status) filter.status = status;
  if (floorPlanId) filter.floorPlan = floorPlanId;
  if (boothId) filter.booth = boothId;
  if (exhibitorId) filter.exhibitor = exhibitorId;
  if (allocationType) filter.allocationType = allocationType;
  const match = literalSearch(search);
  if (match) filter.notes = match;
  const { records, pagination } = await listLayoutRecords(
    BoothReservation,
    filter,
    req.query,
    "totalReservations",
    populateReservation,
  );
  return res.json({
    success: true,
    message: "Reservations retrieved",
    data: {
      reservations: records.map((item) => reservationDetails(item, admin)),
      pagination,
    },
  });
}

async function detail(req, res, admin) {
  const filter = admin ? {} : await ownFilter(req);
  const reservation = await populateReservation(
    BoothReservation.findOne({ _id: req.params.id, ...filter }),
  );
  if (!reservation) rejectWrite(404, "Reservation not found");
  return res.json({
    success: true,
    message: "Reservation retrieved",
    data: { reservation: reservationDetails(reservation, admin) },
  });
}

export const getReservations = (req, res) => list(req, res, true);
export const getMyReservations = (req, res) => list(req, res, false);
export const getReservation = (req, res) => detail(req, res, true);
export const getMyReservation = (req, res) => detail(req, res, false);

function reservationResponse(res, reservation, message, status, admin) {
  return res.status(status).json({
    success: true,
    message,
    data: { reservation: reservation.toView(admin) },
  });
}

export async function reserveBooth(req, res) {
  const { boothId, notes } = req.body;
  const { reservation, notices, live } = await startReservation({
    boothId,
    notes,
    userId: req.user.id,
  });
  await publishNotices(req, notices, live);
  return reservationResponse(
    res,
    reservation,
    "Booth reservation submitted successfully",
    201,
    false,
  );
}

export async function allocateBooth(req, res) {
  const { boothId, applicationId, notes } = req.body;
  const { reservation, notices, live } = await startReservation({
    boothId,
    applicationId,
    notes,
    adminId: req.user.id,
  });
  await publishNotices(req, notices, live);
  return reservationResponse(
    res,
    reservation,
    "Booth allocated successfully",
    201,
    true,
  );
}

async function transition(req, res, action, message, own = false) {
  const reason =
    action === "reject"
      ? req.body.rejectionReason
      : req.body?.cancellationReason;
  const { reservation, notices, live } = await changeReservation({
    id: req.params.id,
    actor: req.user.id,
    action,
    own,
    reason,
  });
  await publishNotices(req, notices, live);
  return reservationResponse(res, reservation, message, 200, !own);
}

export const approveReservation = (req, res) =>
  transition(req, res, "approve", "Reservation approved");
export const rejectReservation = (req, res) =>
  transition(req, res, "reject", "Reservation rejected");
export const cancelReservation = (req, res) =>
  transition(req, res, "cancel", "Reservation cancelled");
export const cancelMyReservation = (req, res) =>
  transition(req, res, "cancel", "Reservation cancelled", true);
