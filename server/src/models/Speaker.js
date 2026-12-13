import mongoose from "mongoose";
import { isBusinessPhone, isWebsite } from "./Exhibitor.js";

export const speakerTextLimits = {
  name: [2, 120],
  designation: [2, 120],
  organization: [2, 120],
  biography: [2, 3000],
};
export const speakerContactFields = ["email", "phone", "website", "linkedin"];
export const maxExpertise = 20;

export function isLinkedinProfile(value) {
  if (!isWebsite(value)) return false;
  const url = new URL(value);
  return (
    (url.hostname === "linkedin.com" ||
      url.hostname.endsWith(".linkedin.com")) &&
    /^\/(?:in|pub)\/[^/]+/.test(url.pathname)
  );
}

const textFields = Object.fromEntries(
  Object.entries(speakerTextLimits).map(([field, [minlength, maxlength]]) => [
    field,
    {
      type: String,
      trim: true,
      minlength,
      maxlength,
      required: field !== "organization",
    },
  ]),
);

const speakerSchema = new mongoose.Schema(
  {
    ...textFields,
    expertise: {
      type: [{ type: String, trim: true, minlength: 1, maxlength: 80 }],
      default: [],
      validate: (items) =>
        items.length <= maxExpertise &&
        items.every((item) => typeof item === "string" && item.length > 0),
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: 254,
      match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    },
    phone: {
      type: String,
      trim: true,
      maxlength: 40,
      validate: (value) => value === null || isBusinessPhone(value),
    },
    website: {
      type: String,
      trim: true,
      maxlength: 300,
      validate: (value) => value === null || isWebsite(value),
    },
    linkedin: {
      type: String,
      trim: true,
      maxlength: 300,
      validate: (value) => value === null || isLinkedinProfile(value),
    },
    profileImage: { type: String, default: null },
    isActive: { type: Boolean, required: true, default: true },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      immutable: true,
      required: true,
    },
  },
  { timestamps: true },
);

speakerSchema.index({ name: 1, _id: 1 });
speakerSchema.index({ profileImage: 1 }, { sparse: true });

speakerSchema.methods.toPublic = function () {
  const { id, name, designation, biography, expertise, profileImage } = this;
  return {
    id,
    name,
    designation,
    biography,
    expertise,
    profileImage,
    organization: this.organization ?? null,
    website: this.website ?? null,
    linkedin: this.linkedin ?? null,
  };
};

speakerSchema.methods.toAdmin = function () {
  return {
    ...this.toPublic(),
    email: this.email ?? null,
    phone: this.phone ?? null,
    isActive: this.isActive,
    createdBy: String(this.createdBy),
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

export default mongoose.model("Speaker", speakerSchema);
