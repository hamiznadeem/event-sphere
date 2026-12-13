import mongoose from "mongoose";
import { roles } from "../constants/roles.js";

const { ObjectId } = mongoose.Schema.Types;
const schema = new mongoose.Schema(
  {
    ticket: {
      type: ObjectId,
      ref: "SupportTicket",
      required: true,
      immutable: true,
    },
    sender: { type: ObjectId, ref: "User", required: true, immutable: true },
    senderRole: {
      type: String,
      enum: Object.values(roles),
      required: true,
      immutable: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 3000,
      immutable: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
      required: true,
      immutable: true,
    },
  },
  { versionKey: false },
);

schema.index({ ticket: 1, createdAt: 1, _id: 1 });

schema.methods.toView = function (userId) {
  return {
    id: this.id,
    message: this.message,
    senderRole: this.senderRole,
    isMine: this.sender.equals(userId),
    createdAt: this.createdAt,
  };
};

export default mongoose.model("SupportReply", schema);
