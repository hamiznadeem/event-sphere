import mongoose from "mongoose";

const { ObjectId } = mongoose.Schema.Types;
const reference = (ref) => ({
  type: ObjectId,
  ref,
  required: true,
  immutable: true,
});
export const analyticsEventType = "booth_view";
export const viewRetentionDays = 90;

const schema = new mongoose.Schema(
  {
    user: reference("User"),
    expo: reference("Expo"),
    booth: reference("Booth"),
    floorPlan: reference("FloorPlan"),
    exhibitor: {
      type: ObjectId,
      ref: "Exhibitor",
      default: null,
      immutable: true,
    },
    reservation: {
      type: ObjectId,
      ref: "BoothReservation",
      default: null,
      immutable: true,
    },
    eventType: {
      type: String,
      enum: [analyticsEventType],
      required: true,
      immutable: true,
    },
    bucketDay: { type: Date, required: true, immutable: true },
    createdAt: { type: Date, required: true, immutable: true },
    expiresAt: { type: Date, required: true, immutable: true },
  },
  { versionKey: false },
);

schema.index({ user: 1, booth: 1, bucketDay: 1 }, { unique: true });
schema.index({ expo: 1, createdAt: 1 });
schema.index({ exhibitor: 1, createdAt: 1 });
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.model("AnalyticsEvent", schema);
