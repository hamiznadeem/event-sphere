import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { roles } from "../constants/roles.js";

import { notificationDefaults } from "../constants/notificationTypes.js";

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      maxlength: 254,
      match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    },
    password: { type: String, required: true, select: false },
    role: { type: String, required: true, enum: Object.values(roles) },
    phone: { type: String, trim: true, maxlength: 40 },
    profileImage: { type: String, trim: true, maxlength: 2048 },
    isActive: { type: Boolean, default: true, required: true },
    passwordResetToken: { type: String, select: false },
    passwordResetExpires: { type: Date, select: false },
    passwordChangedAt: { type: Date },
    tokenVersion: { type: Number, default: 0, required: true, min: 0 },
    analyticsConsent: { type: Boolean, default: false },
    notificationPreferences: Object.fromEntries(
      Object.entries(notificationDefaults).map(([field, value]) => [
        field,
        { type: Boolean, default: value },
      ]),
    ),
    lastLogin: { type: Date },
  },
  { timestamps: true },
);

userSchema.index(
  { passwordResetToken: 1 },
  {
    unique: true,
    partialFilterExpression: { passwordResetToken: { $type: "string" } },
  },
);

userSchema.statics.hashPassword = function (password) {
  if (
    typeof password !== "string" ||
    [...password].length < 8 ||
    bcrypt.truncates(password)
  ) {
    throw new Error(
      "Password must contain at least 8 characters and at most 72 UTF-8 bytes.",
    );
  }

  return bcrypt.hash(password, 12);
};

userSchema.pre("save", async function () {
  if (this.isModified("password")) {
    this.password = await this.constructor.hashPassword(this.password);
  }
});

userSchema.methods.toPublic = function () {
  return { id: this.id, name: this.name, email: this.email, role: this.role };
};

userSchema.methods.toProfile = function () {
  return {
    ...this.toPublic(),
    phone: this.phone ?? null,
    profileImage: this.profileImage ?? null,
    isActive: this.isActive,
    lastLogin: this.lastLogin ?? null,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

export default mongoose.model("User", userSchema);
