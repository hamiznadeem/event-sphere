import mongoose from "mongoose";
import { chatTypes } from "../constants/chatTypes.js";

const { ObjectId } = mongoose.Schema.Types;
const reference = (ref) => ({
  type: ObjectId,
  ref,
  required: true,
  immutable: true,
});

const conversationSchema = new mongoose.Schema(
  {
    expo: reference("Expo"),
    participants: {
      type: [{ type: ObjectId, ref: "User" }],
      required: true,
      immutable: true,
      validate: (ids) =>
        ids.length === 2 &&
        ids.every(Boolean) &&
        String(ids[0]) !== String(ids[1]),
    },
    conversationType: {
      type: String,
      enum: Object.values(chatTypes),
      required: true,
      immutable: true,
    },
    createdBy: reference("User"),
    participantKey: { type: String, required: true, immutable: true },
    lastMessage: { type: ObjectId, ref: "Message", default: null },
    lastMessageAt: { type: Date, default: null },
  },
  { timestamps: true },
);

conversationSchema.pre("validate", function () {
  if (this.isNew)
    this.participantKey = this.participants.map(String).sort().join(":");
  if (!this.participants.some((id) => id?.equals(this.createdBy)))
    this.invalidate("createdBy", "The creator must be a participant");
});

conversationSchema.index(
  { expo: 1, conversationType: 1, participantKey: 1 },
  { unique: true },
);
conversationSchema.index({ participants: 1, updatedAt: -1, _id: -1 });
conversationSchema.index({
  expo: 1,
  conversationType: 1,
  createdBy: 1,
  createdAt: 1,
});

export default mongoose.model("Conversation", conversationSchema);
