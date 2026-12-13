import mongoose from "mongoose";

const { ObjectId } = mongoose.Schema.Types;
export const bookmarkTypes = ["expo", "session"];

const bookmarkSchema = new mongoose.Schema(
  {
    attendee: { type: ObjectId, ref: "User", required: true, immutable: true },
    bookmarkType: {
      type: String,
      enum: bookmarkTypes,
      required: true,
      immutable: true,
    },
    expo: { type: ObjectId, ref: "Expo", required: true, immutable: true },
    session: { type: ObjectId, ref: "Session", default: null, immutable: true },
  },
  { timestamps: true },
);

bookmarkSchema.pre("validate", function () {
  if ((this.bookmarkType === "session") !== Boolean(this.session))
    this.invalidate(
      "session",
      "A session reference is only allowed and required for session bookmarks",
    );
});

bookmarkSchema.index(
  { attendee: 1, bookmarkType: 1, expo: 1, session: 1 },
  { unique: true },
);
bookmarkSchema.index({ attendee: 1, createdAt: -1, _id: -1 });
bookmarkSchema.index({ session: 1, bookmarkType: 1 });

export default mongoose.model("Bookmark", bookmarkSchema);
