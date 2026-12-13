import mongoose from "mongoose";
import { maxMessageLength, messageIdPattern } from "../constants/chatTypes.js";

const { ObjectId } = mongoose.Schema.Types;

const messageSchema = new mongoose.Schema(
  {
    conversation: {
      type: ObjectId,
      ref: "Conversation",
      required: true,
      immutable: true,
    },
    sender: { type: ObjectId, ref: "User", required: true, immutable: true },
    content: {
      type: String,
      trim: true,
      required: true,
      immutable: true,
      validate: (value) => [...value].length <= maxMessageLength,
    },
    clientMessageId: {
      type: String,
      match: messageIdPattern,
      lowercase: true,
      required: true,
      immutable: true,
    },
    readAt: { type: Date, default: null },
  },
  { timestamps: true },
);

messageSchema.index(
  { conversation: 1, sender: 1, clientMessageId: 1 },
  { unique: true },
);
messageSchema.index({ conversation: 1, createdAt: -1, _id: -1 });
messageSchema.index({ conversation: 1, readAt: 1, sender: 1 });

messageSchema.methods.toView = function () {
  return {
    id: this.id,
    conversation: String(this.conversation),
    sender: String(this.sender?._id ?? this.sender),
    senderDetails: this.sender?.name
      ? { id: this.sender.id, name: this.sender.name }
      : null,
    content: this.content,
    clientMessageId: this.clientMessageId,
    readAt: this.readAt,
    createdAt: this.createdAt,
  };
};

export default mongoose.model("Message", messageSchema);
