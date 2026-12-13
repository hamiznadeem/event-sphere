import mongoose from "mongoose";

export const attendeeTextLimits = {
  organization: 120,
  jobTitle: 100,
  bio: 500,
};
export const maxInterests = 10;
export const maxInterestLength = 50;

export function validInterests(items) {
  if (!Array.isArray(items) || items.length > maxInterests) return false;
  if (
    !items.every(
      (item) =>
        typeof item === "string" &&
        item.trim().length > 0 &&
        item.trim().length <= maxInterestLength,
    )
  )
    return false;
  return (
    new Set(items.map((item) => item.trim().toLowerCase())).size ===
    items.length
  );
}

const textFields = Object.fromEntries(
  Object.entries(attendeeTextLimits).map(([field, maxlength]) => [
    field,
    { type: String, trim: true, maxlength },
  ]),
);

const attendeeSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      immutable: true,
      unique: true,
    },
    ...textFields,
    interests: {
      type: [{ type: String, trim: true }],
      default: [],
      validate: validInterests,
    },
  },
  { timestamps: true },
);

attendeeSchema.methods.toView = function (user) {
  return {
    id: this.id,
    user: {
      ...user.toPublic(),
      phone: user.phone ?? null,
      profileImage: user.profileImage ?? null,
    },
    organization: this.organization ?? null,
    jobTitle: this.jobTitle ?? null,
    interests: this.interests,
    bio: this.bio ?? null,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

export default mongoose.model("Attendee", attendeeSchema);
