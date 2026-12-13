import mongoose from "mongoose";
import {
  maxSpeakersPerSession,
  sessionStatus,
  sessionTypes,
} from "../constants/sessionStatus.js";
import { floorSummary } from "../utils/layoutQueries.js";
import { sessionTiming } from "../utils/scheduleDates.js";

const { ObjectId } = mongoose.Schema.Types;
export const sessionTextLimits = {
  title: [2, 120],
  description: [1, 3000],
  venue: [2, 160],
};
export const maxSessionCapacity = 100000;
export function publicSessionFilter(now = new Date()) {
  return { status: sessionStatus.PUBLISHED, endTime: { $gt: now } };
}
export const normalizeVenue = (venue) =>
  venue.trim().replace(/\s+/g, " ").toLowerCase();

const textFields = Object.fromEntries(
  Object.entries(sessionTextLimits).map(([field, [minlength, maxlength]]) => [
    field,
    { type: String, trim: true, required: true, minlength, maxlength },
  ]),
);

const sessionSchema = new mongoose.Schema(
  {
    ...textFields,
    expo: { type: ObjectId, ref: "Expo", required: true, immutable: true },
    sessionType: { type: String, enum: sessionTypes, required: true },
    speakers: {
      type: [{ type: ObjectId, ref: "Speaker" }],
      default: [],
      validate: (ids) =>
        ids.length <= maxSpeakersPerSession &&
        new Set(ids.map(String)).size === ids.length,
    },
    venueKey: { type: String, required: true },
    floorPlan: { type: ObjectId, ref: "FloorPlan", default: null },
    startTime: { type: Date, required: true },
    endTime: { type: Date, required: true },
    capacity: {
      type: Number,
      required: true,
      min: 1,
      max: maxSessionCapacity,
      validate: Number.isInteger,
    },
    registrationRequired: { type: Boolean, default: true },
    status: {
      type: String,
      enum: Object.values(sessionStatus),
      default: sessionStatus.DRAFT,
      required: true,
    },
    publishedAt: Date,
    cancellationReason: {
      type: String,
      trim: true,
      minlength: 2,
      maxlength: 1000,
    },
    cancelledBy: { type: ObjectId, ref: "User" },
    cancelledAt: Date,
    createdBy: { type: ObjectId, ref: "User", required: true, immutable: true },
  },
  { timestamps: true },
);

sessionSchema.index({ expo: 1, status: 1, startTime: 1 });
sessionSchema.index({ status: 1, startTime: 1 });
sessionSchema.index({ expo: 1, venueKey: 1, status: 1, startTime: 1 });
sessionSchema.index({ speakers: 1, status: 1, startTime: 1 });
sessionSchema.index({ floorPlan: 1 }, { sparse: true });

sessionSchema.pre("validate", function () {
  if (typeof this.venue === "string") {
    this.venueKey = normalizeVenue(this.venue);
  }
  if (this.startTime && this.endTime && this.endTime <= this.startTime) {
    this.invalidate("endTime", "End time must be later than start time");
  }
});

sessionSchema.methods.toView = function (admin = false, now = new Date()) {
  const {
    id,
    expo,
    title,
    description,
    sessionType,
    floorPlan,
    venue,
    startTime,
    endTime,
    capacity,
    registrationRequired,
    status,
  } = this;
  const view = {
    id,
    expo: String(expo._id),
    title,
    description,
    sessionType,
    venue,
    floorPlan: floorPlan?.name ? floorSummary(floorPlan) : null,
    startTime,
    endTime,
    capacity,
    registrationRequired,
    status,
    timing: sessionTiming(this, now),
    speakers: this.speakers
      .filter((speaker) => speaker.name && (admin || speaker.isActive))
      .map((speaker) => speaker.toPublic()),
  };
  if (!admin) return view;
  return {
    ...view,
    floorPlanId: floorPlan?._id.toString() ?? null,
    speakerIds: this.speakers.map((speaker) => String(speaker._id)),
    createdBy: String(this.createdBy),
    publishedAt: this.publishedAt ?? null,
    cancellationReason: this.cancellationReason ?? null,
    cancelledBy: this.cancelledBy?.toString() ?? null,
    cancelledAt: this.cancelledAt ?? null,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

export default mongoose.model("Session", sessionSchema);
