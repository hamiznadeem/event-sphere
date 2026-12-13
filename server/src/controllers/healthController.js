import mongoose from "mongoose";

export async function getHealth(req, res) {
  res.set("Cache-Control", "no-store");
  if (mongoose.connection.readyState === mongoose.STATES.connected) {
    try {
      await mongoose.connection.db.command({ ping: 1 }, { timeoutMS: 1_000 });
      return res.status(200).json({
        success: true,
        message: "EventSphere API is running",
        data: { status: "healthy", database: "connected" },
      });
    } catch {
      // A failed ping can reveal an outage before Mongoose updates its state.
    }
  }

  return res.status(503).json({
    success: false,
    message: "Database unavailable",
  });
}
