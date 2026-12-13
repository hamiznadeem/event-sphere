import mongoose from "mongoose";
import { eventRegistrationStatus } from "../constants/eventRegistrationStatus.js";
import { expoSummary } from "../utils/layoutQueries.js";

const { ObjectId } = mongoose.Schema.Types;
export const maxRegistrationReasonLength = 500;

export const visitPurposes = [
  "networking",
  "learning",
  "business",
  "research",
  "other",
];
export const visitPhonePattern = /^\+?[0-9]{7,15}$/;

const visitSchema = new mongoose.Schema(
  {
    phone: { type: String, required: true, match: visitPhonePattern },
    organization: { type: String, trim: true, maxlength: 120 },
    jobTitle: { type: String, trim: true, maxlength: 100 },
    purpose: { type: String, enum: visitPurposes, required: true },
    termsAcceptedAt: { type: Date, required: true },
  },
  { _id: false },
);

const eventRegistrationSchema = new mongoose.Schema(
  {
    expo: { type: ObjectId, ref: "Expo", required: true, immutable: true },
    attendee: { type: ObjectId, ref: "User", required: true, immutable: true },
    status: {
      type: String,
      enum: Object.values(eventRegistrationStatus),
      default: eventRegistrationStatus.REGISTERED,
      required: true,
    },
    registeredAt: {
      type: Date,
      default: Date.now,
      required: true,
      immutable: true,
    },
    // Older registrations predate the visit form.
    visit: visitSchema,
    checkedInAt: Date,
    checkedInBy: { type: ObjectId, ref: "User" },
    cancelledAt: Date,
    cancelledBy: { type: ObjectId, ref: "User" },
    cancellationReason: {
      type: String,
      trim: true,
      minlength: 2,
      maxlength: maxRegistrationReasonLength,
    },
  },
  { timestamps: true },
);

eventRegistrationSchema.index(
  { expo: 1, attendee: 1 },
  {
    unique: true,
    partialFilterExpression: { status: eventRegistrationStatus.REGISTERED },
  },
);
eventRegistrationSchema.index({
  expo: 1,
  status: 1,
  registeredAt: -1,
  _id: -1,
});
eventRegistrationSchema.index({
  attendee: 1,
  status: 1,
  registeredAt: -1,
  _id: -1,
});
eventRegistrationSchema.index({ expo: 1, registeredAt: 1 });

eventRegistrationSchema.methods.toView = function ({
  expoRecord = this.expo,
  admin = false,
  organization = null,
  now = new Date(),
} = {}) {
  const { id, attendee, status, registeredAt, cancelledAt } = this;
  const expo = expoRecord;
  const expoDetails = expo?.title
    ? {
        ...expoSummary(expo),
        timing:
          expo.endDate <= now
            ? "ended"
            : expo.startDate <= now
              ? "ongoing"
              : "upcoming",
        timezone: expo.timezone ?? "UTC",
      }
    : null;
  const view = {
    id,
    expo: expo?._id.toString() ?? null,
    attendee: attendee?._id.toString() ?? null,
    status,
    registeredAt,
    cancelledAt: cancelledAt ?? null,
    expoDetails,
    checkedInAt: this.checkedInAt ?? null,
  };
  if (admin)
    return {
      ...view,
      attendeeDetails: attendee?.name
        ? {
            id: attendee.id,
            name: attendee.name,
            email: attendee.email,
            organization,
          }
        : null,
      cancelledBy: this.cancelledBy?.toString() ?? null,
      cancellationReason: this.cancellationReason ?? null,
    };
  if (this.cancelledBy && this.cancelledBy.equals(attendee?._id)) {
    view.cancellationReason = this.cancellationReason ?? null;
  }
  return view;
};

export default mongoose.model("EventRegistration", eventRegistrationSchema);
