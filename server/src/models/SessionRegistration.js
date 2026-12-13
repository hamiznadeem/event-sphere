import mongoose from "mongoose";
import { eventRegistrationStatus as registrationStatus } from "../constants/eventRegistrationStatus.js";
import { expoSummary } from "../utils/layoutQueries.js";
import { sessionTiming } from "../utils/scheduleDates.js";
import { maxRegistrationReasonLength } from "./EventRegistration.js";

const { ObjectId } = mongoose.Schema.Types;

const sessionRegistrationSchema = new mongoose.Schema(
  {
    session: {
      type: ObjectId,
      ref: "Session",
      required: true,
      immutable: true,
    },
    expo: { type: ObjectId, ref: "Expo", required: true, immutable: true },
    attendee: { type: ObjectId, ref: "User", required: true, immutable: true },
    eventRegistration: {
      type: ObjectId,
      ref: "EventRegistration",
      required: true,
      immutable: true,
    },
    status: {
      type: String,
      enum: Object.values(registrationStatus),
      default: registrationStatus.REGISTERED,
      required: true,
    },
    registeredAt: {
      type: Date,
      default: Date.now,
      required: true,
      immutable: true,
    },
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

sessionRegistrationSchema.index(
  { session: 1, attendee: 1 },
  {
    unique: true,
    partialFilterExpression: { status: registrationStatus.REGISTERED },
  },
);
sessionRegistrationSchema.index({
  session: 1,
  status: 1,
  registeredAt: -1,
  _id: -1,
});
sessionRegistrationSchema.index({
  attendee: 1,
  status: 1,
  registeredAt: -1,
  _id: -1,
});
sessionRegistrationSchema.index({ eventRegistration: 1, status: 1 });
sessionRegistrationSchema.index({ expo: 1, status: 1 });
sessionRegistrationSchema.index({ expo: 1, registeredAt: 1 });

sessionRegistrationSchema.statics.cancelActive = function (
  filter,
  userId,
  now,
  reason,
  dbSession,
) {
  return this.updateMany(
    { ...filter, status: registrationStatus.REGISTERED },
    {
      $set: {
        status: registrationStatus.CANCELLED,
        cancelledBy: userId,
        cancelledAt: now,
        cancellationReason: reason,
      },
    },
    { session: dbSession, runValidators: true },
  );
};

sessionRegistrationSchema.methods.toView = function ({
  admin = false,
  now = new Date(),
} = {}) {
  const { session, expo, attendee } = this;
  const view = {
    id: this.id,
    session: session?._id.toString() ?? null,
    expo: expo?._id.toString() ?? null,
    attendee: attendee?._id.toString() ?? null,
    eventRegistration: String(this.eventRegistration),
    status: this.status,
    registeredAt: this.registeredAt,
    cancelledAt: this.cancelledAt ?? null,
  };
  if (session?.title) {
    view.sessionDetails = {
      id: session.id,
      title: session.title,
      sessionType: session.sessionType,
      venue: session.venue,
      startTime: session.startTime,
      endTime: session.endTime,
      status: session.status,
      registrationRequired: session.registrationRequired,
      timing: sessionTiming(session, now),
      speakers: session.speakers
        .filter((speaker) => speaker.isActive)
        .map((speaker) => speaker.toPublic()),
    };
  }
  if (expo?.title)
    view.expoDetails = { ...expoSummary(expo), timezone: expo.timezone };
  if (admin) {
    view.attendeeDetails = attendee?.name
      ? { id: attendee.id, name: attendee.name, email: attendee.email }
      : null;
    view.cancelledBy = this.cancelledBy?.toString() ?? null;
  }
  if (admin || this.cancelledBy?.equals(attendee?._id))
    view.cancellationReason = this.cancellationReason ?? null;
  return view;
};

export default mongoose.model("SessionRegistration", sessionRegistrationSchema);
