import mongoose from "mongoose";
import { notificationTypes } from "../constants/notificationTypes.js";

const { ObjectId } = mongoose.Schema.Types;

const schema = new mongoose.Schema(
  {
    recipient: { type: ObjectId, ref: "User", required: true, immutable: true },
    sender: { type: ObjectId, ref: "User", default: null, immutable: true },
    expo: { type: ObjectId, ref: "Expo", default: null, immutable: true },
    type: {
      type: String,
      required: true,
      enum: Object.values(notificationTypes),
      immutable: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    message: { type: String, required: true, trim: true, maxlength: 500 },
    relatedType: {
      type: String,
      enum: [
        "expo",
        "application",
        "reservation",
        "eventRegistration",
        "session",
        "sessionRegistration",
        "conversation",
        "feedback",
        "supportTicket",
      ],
    },
    relatedId: ObjectId,
    isRead: { type: Boolean, default: false, required: true },
    readAt: { type: Date, default: null },
    dismissedAt: { type: Date, default: null },
    deduplicationKey: { type: String, maxlength: 200, immutable: true },
  },
  { timestamps: true },
);

schema.index(
  { recipient: 1, deduplicationKey: 1 },
  {
    unique: true,
    partialFilterExpression: { deduplicationKey: { $type: "string" } },
  },
);
schema.index({ recipient: 1, dismissedAt: 1, createdAt: -1, _id: -1 });
schema.index({ recipient: 1, dismissedAt: 1, isRead: 1 });
schema.index({ recipient: 1, dismissedAt: 1, type: 1, createdAt: -1, _id: -1 });
schema.index({ recipient: 1, dismissedAt: 1, expo: 1, createdAt: -1 });

schema.methods.toView = function () {
  return {
    id: this.id,
    type: this.type,
    title: this.title,
    message: this.message,
    sender: this.sender?.toString() ?? null,
    expo: this.expo?.toString() ?? null,
    relatedType: this.relatedType ?? null,
    relatedId: this.relatedId?.toString() ?? null,
    isRead: this.isRead,
    readAt: this.readAt,
    createdAt: this.createdAt,
  };
};

export default mongoose.model("Notification", schema);
