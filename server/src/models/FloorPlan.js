import mongoose from "mongoose";

const { ObjectId } = mongoose.Schema.Types;
const dimension = {
  type: Number,
  required: true,
  min: 1,
  max: 10000,
  validate: Number.isInteger,
};

const floorPlanSchema = new mongoose.Schema(
  {
    expo: { type: ObjectId, ref: "Expo", required: true, immutable: true },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    normalizedName: { type: String, required: true },
    description: { type: String, trim: true, maxlength: 2000 },
    hallName: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 80,
    },
    floorNumber: {
      type: Number,
      default: 0,
      min: -100,
      max: 100,
      validate: Number.isInteger,
    },
    width: dimension,
    height: dimension,
    backgroundImage: { type: String, default: null },
    isPublished: { type: Boolean, default: false },
    createdBy: { type: ObjectId, ref: "User", required: true, immutable: true },
  },
  { timestamps: true },
);

floorPlanSchema.index({ expo: 1, normalizedName: 1 }, { unique: true });
floorPlanSchema.index({ expo: 1, isPublished: 1, floorNumber: 1 });
floorPlanSchema.index({ backgroundImage: 1 }, { sparse: true });

floorPlanSchema.pre("validate", function () {
  if (typeof this.name === "string")
    this.normalizedName = this.name.trim().toLowerCase();
});

floorPlanSchema.methods.toView = function (admin = false) {
  const {
    id,
    expo,
    name,
    hallName,
    floorNumber,
    width,
    height,
    backgroundImage,
  } = this;
  const floorPlan = {
    id,
    expo: String(expo._id),
    name,
    description: this.description ?? null,
    hallName,
    floorNumber,
    width,
    height,
    backgroundImage,
  };
  if (!admin) return floorPlan;
  return {
    ...floorPlan,
    isPublished: this.isPublished,
    createdBy: String(this.createdBy),
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

export default mongoose.model("FloorPlan", floorPlanSchema);
