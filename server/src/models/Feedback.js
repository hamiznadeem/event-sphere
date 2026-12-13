import mongoose from "mongoose";
import { feedbackStatus, feedbackTypes } from "../constants/feedbackSupport.js";

const { ObjectId } = mongoose.Schema.Types;
const schema = new mongoose.Schema(
  {
    user: { type: ObjectId, ref: "User", required: true, immutable: true },
    expo: { type: ObjectId, ref: "Expo", required: true, immutable: true },
    feedbackType: {
      type: String,
      enum: feedbackTypes,
      required: true,
      immutable: true,
    },
    session: { type: ObjectId, ref: "Session", default: null, immutable: true },
    exhibitor: {
      type: ObjectId,
      ref: "Exhibitor",
      default: null,
      immutable: true,
    },
    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5,
      validate: Number.isInteger,
    },
    comment: { type: String, default: "", trim: true, maxlength: 2000 },
    status: {
      type: String,
      enum: Object.values(feedbackStatus),
      default: feedbackStatus.ACTIVE,
      required: true,
    },
    moderationReason: {
      type: String,
      default: null,
      trim: true,
      maxlength: 500,
    },
    moderatedBy: { type: ObjectId, ref: "User", default: null },
    moderatedAt: { type: Date, default: null },
    withdrawnAt: { type: Date, default: null },
  },
  { timestamps: true, optimisticConcurrency: true },
);

schema.pre("validate", function () {
  if ((this.feedbackType === "session") !== Boolean(this.session))
    this.invalidate(
      "session",
      "A Session reference is required only for Session feedback",
    );
  if ((this.feedbackType === "exhibitor") !== Boolean(this.exhibitor))
    this.invalidate(
      "exhibitor",
      "An exhibitor reference is required only for exhibitor feedback",
    );
});

schema.index(
  { user: 1, expo: 1, feedbackType: 1, session: 1, exhibitor: 1 },
  { unique: true },
);
schema.index({ user: 1, createdAt: -1, _id: -1 });
schema.index({ expo: 1, feedbackType: 1, status: 1, rating: 1 });
schema.index({ expo: 1, createdAt: -1, _id: -1 });
schema.index({ exhibitor: 1, status: 1 });

schema.methods.toView = function (admin = false) {
  return {
    id: this.id,
    feedbackType: this.feedbackType,
    expoId: String(this.expo?._id),
    expoTitle: this.expo?.title ?? null,
    sessionId: this.session ? String(this.session._id) : null,
    sessionTitle: this.session?.title ?? null,
    exhibitorId: this.exhibitor ? String(this.exhibitor._id) : null,
    exhibitorName: this.exhibitor?.companyName ?? null,
    rating: this.rating,
    comment: this.comment,
    status: this.status,
    moderationReason: this.moderationReason,
    moderatedAt: this.moderatedAt,
    withdrawnAt: this.withdrawnAt,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
    ...(admin ? { moderatedBy: this.moderatedBy?.toString() ?? null } : {}),
  };
};

export default mongoose.model("Feedback", schema);
