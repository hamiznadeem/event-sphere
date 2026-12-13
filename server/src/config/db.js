import mongoose from "mongoose";

export async function connectDatabase(uri) {
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 5_000 });
  } catch {
    throw new Error(
      "Could not connect to MongoDB. Check that it is running and configured.",
    );
  }

  console.log("MongoDB connected.");
}

export async function disconnectDatabase() {
  await mongoose.disconnect();
}
