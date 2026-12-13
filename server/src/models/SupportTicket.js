import mongoose from "mongoose";
import {
  ticketCategories,
  ticketPriorities,
  ticketStatus,
} from "../constants/feedbackSupport.js";

const { ObjectId } = mongoose.Schema.Types;
const schema = new mongoose.Schema(
  {
    ticketNumber: {
      type: String,
      required: true,
      unique: true,
      immutable: true,
      match: /^ES-TKT-[A-F0-9]{12}$/,
    },
    createdBy: { type: ObjectId, ref: "User", required: true, immutable: true },
    expo: { type: ObjectId, ref: "Expo", default: null, immutable: true },
    category: {
      type: String,
      enum: ticketCategories,
      required: true,
      immutable: true,
    },
    subject: {
      type: String,
      required: true,
      trim: true,
      minlength: 5,
      maxlength: 150,
      immutable: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      minlength: 10,
      maxlength: 3000,
      immutable: true,
    },
    priority: {
      type: String,
      enum: ticketPriorities,
      default: "medium",
      required: true,
    },
    status: {
      type: String,
      enum: Object.values(ticketStatus),
      default: ticketStatus.OPEN,
      required: true,
    },
    assignedTo: { type: ObjectId, ref: "User", default: null },
    resolvedAt: { type: Date, default: null },
    resolvedBy: { type: ObjectId, ref: "User", default: null },
    resolutionNote: {
      type: String,
      default: null,
      trim: true,
      maxlength: 3000,
    },
    closedAt: { type: Date, default: null },
    closedBy: { type: ObjectId, ref: "User", default: null },
    lastReplyAt: { type: Date, default: null },
  },
  { timestamps: true, optimisticConcurrency: true },
);

schema.index({ createdBy: 1, createdAt: -1, _id: -1 });
schema.index({ expo: 1, createdAt: -1, _id: -1 });
schema.index({ expo: 1, status: 1, createdAt: -1 });
schema.index({ assignedTo: 1, status: 1 });

schema.methods.toView = function ({ details = false, admin = false } = {}) {
  return {
    id: this.id,
    ticketNumber: this.ticketNumber,
    subject: this.subject,
    category: this.category,
    priority: this.priority,
    status: this.status,
    expoId: this.expo ? String(this.expo._id) : null,
    expoTitle: this.expo?.title ?? null,
    lastReplyAt: this.lastReplyAt,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
    ...(details
      ? {
          description: this.description,
          resolvedAt: this.resolvedAt,
          resolutionNote: this.resolutionNote,
          closedAt: this.closedAt,
        }
      : {}),
    ...(admin
      ? {
          assignedTo: this.assignedTo?.toString() ?? null,
          resolvedBy: this.resolvedBy?.toString() ?? null,
          closedBy: this.closedBy?.toString() ?? null,
        }
      : {}),
  };
};

export default mongoose.model("SupportTicket", schema);
