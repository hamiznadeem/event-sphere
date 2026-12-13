import mongoose from "mongoose";
import { boothStatus } from "../constants/boothStatus.js";
import { expoStatus } from "../constants/expoStatus.js";
import Expo from "../models/Expo.js";
import Booth from "../models/Booth.js";
import FloorPlan from "../models/FloorPlan.js";
import { applicationTransaction, rejectWrite } from "./applicationWrites.js";

export async function layoutWrite(work) {
  try {
    return await applicationTransaction(work);
  } catch (error) {
    if (error.code === 11000) {
      const key = error.keyPattern ?? {};
      if (key.normalizedName)
        rejectWrite(409, "Floor plan name is already used in this expo");
      if (key.boothNumber)
        rejectWrite(409, "Booth number is already used in this expo");
      if (key.booth)
        rejectWrite(409, "The booth already has an active reservation");
      if (key.exhibitor)
        rejectWrite(
          409,
          "The exhibitor already has an active reservation for this expo",
        );
      rejectWrite(409, "The record already exists");
    }
    if (error instanceof mongoose.Error.VersionError) {
      rejectWrite(409, "The record changed. Reload it and try again.");
    }
    throw error;
  }
}

export function expoAcceptsReservations(expo, now = new Date()) {
  return expo.status === expoStatus.PUBLISHED && expo.startDate > now;
}

export async function findLayoutExpo(
  expoId,
  { adminId, published = false, allowClosed = false } = {},
  session = null,
) {
  const expo = await Expo.findById(expoId).session(session);
  if (!expo) rejectWrite(404, "Expo not found");
  if (adminId && !expo.createdBy.equals(adminId)) {
    rejectWrite(403, "Only the expo creator can make changes");
  }
  const eligible = published
    ? expoAcceptsReservations(expo)
    : [expoStatus.DRAFT, expoStatus.PUBLISHED].includes(expo.status) &&
      expo.startDate > new Date();
  if (!allowClosed && !eligible) {
    rejectWrite(
      409,
      published
        ? "A published expo with a future start date is required"
        : "The expo must be a draft or published and have a future start date",
    );
  }
  if (session) {
    // Serialize changes within this expo and conflict with existing lifecycle writes.
    await Expo.updateOne(
      { _id: expo.id },
      { $inc: { __v: 1 } },
      { session, timestamps: false },
    );
  }
  return expo;
}

export async function findLayoutFloor(id, session = null) {
  const floorPlan = await FloorPlan.findById(id).session(session);
  if (!floorPlan) rejectWrite(404, "Floor plan not found");
  return floorPlan;
}

export async function findLayoutBooth(id, session = null) {
  const booth = await Booth.findById(id).session(session);
  if (!booth) rejectWrite(404, "Booth not found");
  return booth;
}

export function requirePublishedFloor(floor) {
  if (!floor.isPublished)
    rejectWrite(409, "A published floor plan is required");
}

export function boothCanBeChanged(booth) {
  return (
    [boothStatus.AVAILABLE, boothStatus.UNAVAILABLE].includes(booth.status) &&
    !booth.currentReservation
  );
}

export function insideFloor(position, floorPlan) {
  return (
    position.x >= 0 &&
    position.y >= 0 &&
    position.width > 0 &&
    position.height > 0 &&
    position.x + position.width <= floorPlan.width &&
    position.y + position.height <= floorPlan.height
  );
}

export function rectanglesOverlap(first, second) {
  return (
    first.x < second.x + second.width &&
    first.x + first.width > second.x &&
    first.y < second.y + second.height &&
    first.y + first.height > second.y
  );
}
