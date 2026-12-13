import mongoose from "mongoose";
import { boothStatus, boothTypes } from "../constants/boothStatus.js";

const { ObjectId } = mongoose.Schema.Types;
const size = new mongoose.Schema(
  {
    width: { type: Number, required: true, min: 0.01, max: 1000 },
    length: { type: Number, required: true, min: 0.01, max: 1000 },
    unit: { type: String, enum: ["meter"], default: "meter" },
  },
  { _id: false },
);
const coordinate = (min) => ({
  type: Number,
  required: true,
  min,
  max: 10000,
  validate: Number.isInteger,
});
const position = new mongoose.Schema(
  {
    x: coordinate(0),
    y: coordinate(0),
    width: coordinate(1),
    height: coordinate(1),
  },
  { _id: false },
);

const boothSchema = new mongoose.Schema(
  {
    expo: { type: ObjectId, ref: "Expo", required: true, immutable: true },
    floorPlan: {
      type: ObjectId,
      ref: "FloorPlan",
      required: true,
      immutable: true,
    },
    boothNumber: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      maxlength: 40,
      match: /^[A-Z0-9][A-Z0-9 _-]*$/,
    },
    name: { type: String, trim: true, maxlength: 120 },
    description: { type: String, trim: true, maxlength: 2000 },
    type: { type: String, required: true, enum: boothTypes },
    size: { type: size, required: true },
    position: { type: position, required: true },
    facilities: {
      type: [{ type: String, trim: true, minlength: 1, maxlength: 80 }],
      default: [],
      validate: (values) => values.length <= 20,
    },
    status: {
      type: String,
      required: true,
      enum: Object.values(boothStatus),
      default: boothStatus.AVAILABLE,
    },
    currentReservation: {
      type: ObjectId,
      ref: "BoothReservation",
      default: null,
    },
  },
  { timestamps: true },
);

boothSchema.index({ expo: 1, boothNumber: 1 }, { unique: true });
boothSchema.index({ floorPlan: 1, status: 1 });
boothSchema.index({ expo: 1, status: 1, createdAt: -1 });

boothSchema.methods.toView = function (admin = false) {
  const {
    id,
    expo,
    floorPlan,
    boothNumber,
    type,
    size,
    position,
    facilities,
    status,
  } = this;
  const booth = {
    id,
    expo: String(expo._id),
    floorPlan: String(floorPlan._id),
    boothNumber,
    name: this.name ?? null,
    description: this.description ?? null,
    type,
    size,
    position,
    facilities,
    status,
  };
  if (!admin) return booth;
  return {
    ...booth,
    currentReservation: this.currentReservation?._id.toString() ?? null,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

export default mongoose.model("Booth", boothSchema);
