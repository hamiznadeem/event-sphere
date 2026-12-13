import mongoose from "mongoose";
import { applicationStatus } from "../constants/applicationStatus.js";

const { ObjectId } = mongoose.Schema.Types;
const applicationSchema = new mongoose.Schema(
  {
    expo: { type: ObjectId, ref: "Expo", required: true, immutable: true },
    exhibitor: {
      type: ObjectId,
      ref: "Exhibitor",
      required: true,
      immutable: true,
    },
    purpose: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 1000,
    },
    requirements: { type: String, trim: true, maxlength: 1000 },
    requestedBooth: {
      type: new mongoose.Schema(
        {
          booth: { type: ObjectId, ref: "Booth", required: true },
          boothNumber: { type: String, required: true },
          floorName: { type: String, required: true },
        },
        { _id: false },
      ),
      immutable: true,
    },
    documentIds: {
      type: [ObjectId],
      default: [],
      validate: (ids) => ids.length >= 1 && ids.length <= 10,
    },
    status: {
      type: String,
      enum: Object.values(applicationStatus),
      default: applicationStatus.PENDING,
      required: true,
    },
    reviewedBy: { type: ObjectId, ref: "User" },
    reviewedAt: Date,
    rejectionReason: { type: String, trim: true, maxlength: 1000 },
  },
  { timestamps: true },
);

applicationSchema.index({ expo: 1, exhibitor: 1 }, { unique: true });
applicationSchema.index({ expo: 1, status: 1, createdAt: -1 });
applicationSchema.index({ exhibitor: 1, status: 1, createdAt: -1 });

applicationSchema.methods.toView = function () {
  const {
    id,
    expo,
    exhibitor,
    purpose,
    requirements,
    status,
    reviewedAt,
    rejectionReason,
    createdAt,
    updatedAt,
  } = this;
  return {
    id,
    expo: expo?._id.toString(),
    exhibitor: exhibitor?._id.toString(),
    purpose,
    requirements: requirements ?? null,
    ...(this.requestedBooth && {
      requestedBooth: {
        id: String(this.requestedBooth.booth),
        boothNumber: this.requestedBooth.boothNumber,
        floorName: this.requestedBooth.floorName,
      },
    }),
    status,
    reviewedAt: reviewedAt ?? null,
    rejectionReason: rejectionReason ?? null,
    createdAt,
    updatedAt,
  };
};

export default mongoose.model("ExpoApplication", applicationSchema);
