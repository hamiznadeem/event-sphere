import mongoose from "mongoose";
import { expoStatus } from "../constants/expoStatus.js";
import { isTimeZone } from "../utils/scheduleDates.js";

export const expoTextLimits = {
  title: [2, 120],
  description: [1, 3000],
  theme: [1, 120],
  venue: [2, 160],
  address: [2, 240],
  city: [2, 100],
  country: [2, 100],
};

export function publicExpoFilter(now = new Date()) {
  return { status: expoStatus.PUBLISHED, endDate: { $gt: now } };
}

export function pastExpoFilter(now = new Date()) {
  return {
    status: { $in: [expoStatus.PUBLISHED, expoStatus.COMPLETED] },
    endDate: { $lte: now },
  };
}

const textFields = Object.fromEntries(
  Object.entries(expoTextLimits).map(([field, [minlength, maxlength]]) => [
    field,
    { type: String, required: true, trim: true, minlength, maxlength },
  ]),
);

const expoSchema = new mongoose.Schema(
  {
    ...textFields,
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    registrationDeadline: Date,
    attendeeCapacity: {
      type: Number,
      default: null,
      min: 1,
      validate: (value) => value === null || Number.isSafeInteger(value),
    },
    attendeeRegistrationOpen: { type: Boolean, default: true, required: true },
    timezone: {
      type: String,
      trim: true,
      default: "UTC",
      required: true,
      validate: isTimeZone,
    },
    bannerImage: String,
    status: {
      type: String,
      required: true,
      enum: Object.values(expoStatus),
      default: expoStatus.DRAFT,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
    },
    publishedAt: Date,
  },
  { timestamps: true, optimisticConcurrency: true },
);

expoSchema.index({ status: 1, startDate: 1, _id: 1 });
expoSchema.index({ createdAt: -1, _id: -1 });
expoSchema.index({ createdBy: 1, createdAt: -1, _id: -1 });
expoSchema.index({ bannerImage: 1 }, { sparse: true });

expoSchema.pre("validate", function () {
  if (this.startDate && this.endDate && this.endDate <= this.startDate) {
    this.invalidate("endDate", "End date must be later than start date");
  }
  if (
    this.startDate &&
    this.registrationDeadline &&
    this.registrationDeadline > this.startDate
  ) {
    this.invalidate(
      "registrationDeadline",
      "Registration deadline must be on or before start date",
    );
  }
});

expoSchema.methods.toPublic = function (now = new Date()) {
  let timing = "ongoing";
  if (this.startDate > now) timing = "upcoming";
  if (this.endDate <= now) timing = "ended";

  return {
    id: this.id,
    title: this.title,
    description: this.description,
    theme: this.theme,
    venue: this.venue,
    address: this.address,
    city: this.city,
    country: this.country,
    startDate: this.startDate,
    endDate: this.endDate,
    registrationDeadline: this.registrationDeadline ?? null,
    timezone: this.timezone ?? "UTC",
    bannerImage: this.bannerImage ?? null,
    timing,
  };
};

expoSchema.methods.toAdmin = function (now) {
  return {
    ...this.toPublic(now),
    status: this.status,
    attendeeCapacity: this.attendeeCapacity,
    attendeeRegistrationOpen: this.attendeeRegistrationOpen,
    createdBy: this.createdBy.toString(),
    publishedAt: this.publishedAt ?? null,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

export default mongoose.model("Expo", expoSchema);
