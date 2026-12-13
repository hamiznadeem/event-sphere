import mongoose from "mongoose";

export function rejectWrite(status, publicMessage) {
  throw Object.assign(new Error(publicMessage), { status, publicMessage });
}

export async function applicationTransaction(
  work,
  { standalone = false } = {},
) {
  try {
    return await mongoose.connection.transaction(work);
  } catch (error) {
    if (
      error.code !== 20 ||
      !error.message.includes("Transaction numbers are only allowed")
    )
      throw error;

    // Existing Expo operations can run here. Application insertion is disabled on standalone MongoDB.
    if (standalone) return work(null);
    return rejectWrite(503, "This operation requires a MongoDB replica set");
  }
}
