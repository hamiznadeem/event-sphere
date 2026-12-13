import mongoose from "mongoose";
import {
  activeReservationStatuses,
  allocationTypes,
  reservationStatus,
} from "../constants/boothStatus.js";

const { ObjectId } = mongoose.Schema.Types;
const reference = (ref) => ({
  type: ObjectId,
  ref,
  required: true,
  immutable: true,
});
const reason = { type: String, trim: true, minlength: 2, maxlength: 1000 };

const reservationSchema = new mongoose.Schema(
  {
    expo: reference("Expo"),
    floorPlan: reference("FloorPlan"),
    booth: reference("Booth"),
    exhibitor: reference("Exhibitor"),
    application: reference("ExpoApplication"),
    status: {
      type: String,
      required: true,
      enum: Object.values(reservationStatus),
      default: reservationStatus.PENDING,
    },
    notes: { type: String, trim: true, maxlength: 1000 },
    allocationType: {
      type: String,
      required: true,
      enum: allocationTypes,
      default: "self",
    },
    reviewedBy: { type: ObjectId, ref: "User" },
    reviewedAt: Date,
    rejectionReason: reason,
    cancellationReason: reason,
    cancelledBy: { type: ObjectId, ref: "User" },
    cancelledAt: Date,
  },
  { timestamps: true },
);

const activeOnly = {
  unique: true,
  partialFilterExpression: { status: { $in: activeReservationStatuses } },
};
reservationSchema.index({ booth: 1 }, activeOnly);
reservationSchema.index({ expo: 1, exhibitor: 1 }, activeOnly);
reservationSchema.index({ exhibitor: 1, createdAt: -1 });
reservationSchema.index({ expo: 1, status: 1, createdAt: -1 });
reservationSchema.index({ floorPlan: 1, status: 1 });
reservationSchema.index({ booth: 1, createdAt: -1 });

reservationSchema.methods.toView = function (admin = false) {
  const {
    id,
    expo,
    floorPlan,
    booth,
    exhibitor,
    application,
    status,
    allocationType,
  } = this;
  const reservation = {
    id,
    expo: String(expo._id),
    floorPlan: String(floorPlan._id),
    booth: String(booth._id),
    exhibitor: String(exhibitor._id),
    application: String(application._id),
    status,
    allocationType,
    notes: this.notes ?? null,
    reviewedAt: this.reviewedAt ?? null,
    rejectionReason: this.rejectionReason ?? null,
    cancellationReason: this.cancellationReason ?? null,
    cancelledAt: this.cancelledAt ?? null,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
  if (!admin) return reservation;
  return {
    ...reservation,
    reviewedBy: this.reviewedBy?.toString() ?? null,
    cancelledBy: this.cancelledBy?.toString() ?? null,
  };
};

export default mongoose.model("BoothReservation", reservationSchema);
