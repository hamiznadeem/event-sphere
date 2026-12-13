import User from "../models/User.js";
import { rejectWrite } from "./applicationWrites.js";

export async function lockSignedInUser(user, session) {
  // Deactivation and password changes update the same account.
  const result = await User.updateOne(
    {
      _id: user.id,
      isActive: true,
      role: user.role,
      tokenVersion: user.tokenVersion,
    },
    { $inc: { __v: 1 } },
    { session, timestamps: false },
  );
  if (!result.matchedCount) rejectWrite(401, "Authentication required");
}
