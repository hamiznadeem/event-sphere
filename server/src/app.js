import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import { rateLimit } from "express-rate-limit";
import cookieParser from "cookie-parser";
import adminSetupRoutes from "./routes/adminSetupRoutes.js";
import { allowExhibitorImage } from "./controllers/exhibitorDirectoryController.js";
import { allowExpoBanner } from "./controllers/expoBannerController.js";
import { allowFloorImage } from "./controllers/floorPlanController.js";
import { allowSpeakerImage } from "./controllers/speakerController.js";
import applicationRoutes from "./routes/applicationRoutes.js";
import analyticsRoutes from "./routes/analyticsRoutes.js";
import attendeeRoutes from "./routes/attendeeRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import bookmarkRoutes from "./routes/bookmarkRoutes.js";
import boothRoutes from "./routes/boothRoutes.js";
import conversationRoutes from "./routes/conversationRoutes.js";
import dashboardRoutes from "./routes/dashboardRoutes.js";
import eventRegistrationRoutes from "./routes/eventRegistrationRoutes.js";
import feedbackRoutes from "./routes/feedbackRoutes.js";
import exhibitorRoutes from "./routes/exhibitorRoutes.js";
import expoRoutes from "./routes/expoRoutes.js";
import floorPlanRoutes from "./routes/floorPlanRoutes.js";
import healthRoutes from "./routes/healthRoutes.js";
import notificationRoutes from "./routes/notificationRoutes.js";
import reservationRoutes from "./routes/reservationRoutes.js";
import sessionRoutes from "./routes/sessionRoutes.js";
import sessionRegistrationRoutes from "./routes/sessionRegistrationRoutes.js";
import speakerRoutes from "./routes/speakerRoutes.js";
import supportRoutes from "./routes/supportRoutes.js";
import userRoutes from "./routes/userRoutes.js";
import { notFoundMiddleware } from "./middleware/notFoundMiddleware.js";
import { errorMiddleware } from "./middleware/errorMiddleware.js";
import {
  companyLogos,
  expoBanners,
  floorPlanImages,
  productImages,
  profileImages,
  speakerImages,
} from "./middleware/uploadMiddleware.js";
import { isImageFilename } from "./utils/imageFiles.js";

const app = express();

app.use(helmet());

if (["development", "production"].includes(process.env.NODE_ENV)) {
  app.use(morgan(":method :status :response-time ms"));
}

const clientUrl = process.env.CLIENT_URL;
app.use(
  cors({
    origin: (origin, done) =>
      done(null, Boolean(origin && origin === clientUrl)),
    credentials: true,
  }),
);

app.use(
  "/api",
  rateLimit({
    windowMs: 60_000,
    limit: 120,
    standardHeaders: "draft-8",
    legacyHeaders: false,
    message: { success: false, message: "Too many requests. Try again later." },
  }),
);

app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());

app.use("/api", healthRoutes);
app.use("/api/setup/admin", adminSetupRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/expos", expoRoutes);
app.use("/api/exhibitors", exhibitorRoutes);
app.use("/api/applications", applicationRoutes);
app.use(
  [
    "/api/floorplans",
    "/api/booths",
    "/api/reservations",
    "/api/speakers",
    "/api/sessions",
    "/api/attendees",
    "/api/event-registrations",
    "/api/session-registrations",
    "/api/bookmarks",
    "/api/conversations",
    "/api/notifications",
    "/api/analytics",
    "/api/dashboard",
    "/api/feedback",
    "/api/support",
  ],
  (req, res, next) => {
    res.set("Cache-Control", "no-store");
    return next();
  },
);
app.use("/api/floorplans", floorPlanRoutes);
app.use("/api/booths", boothRoutes);
app.use("/api/reservations", reservationRoutes);
app.use("/api/speakers", speakerRoutes);
app.use("/api/sessions", sessionRoutes);
app.use("/api/attendees", attendeeRoutes);
app.use("/api/event-registrations", eventRegistrationRoutes);
app.use("/api/session-registrations", sessionRegistrationRoutes);
app.use("/api/bookmarks", bookmarkRoutes);
app.use("/api/conversations", conversationRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/analytics", analyticsRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/feedback", feedbackRoutes);
app.use("/api/support", supportRoutes);

const serveProfileImage = express.static(profileImages.directory, {
  index: false,
  redirect: false,
  setHeaders(res) {
    res.setHeader("Cross-Origin-Resource-Policy", "same-site");
  },
});
app.use(profileImages.url, (req, res, next) => {
  if (!isImageFilename(req.path.slice(1))) return next();
  return serveProfileImage(req, res, next);
});

app.use(
  expoBanners.url,
  allowExpoBanner,
  express.static(expoBanners.directory, {
    index: false,
    redirect: false,
    cacheControl: false,
    setHeaders(res) {
      res.setHeader("Cross-Origin-Resource-Policy", "same-site");
    },
  }),
);

app.use(
  floorPlanImages.url,
  allowFloorImage,
  express.static(floorPlanImages.directory, {
    index: false,
    redirect: false,
    cacheControl: false,
    setHeaders(res) {
      res.setHeader("Cross-Origin-Resource-Policy", "same-site");
    },
  }),
);

app.use(
  speakerImages.url,
  allowSpeakerImage,
  express.static(speakerImages.directory, {
    index: false,
    redirect: false,
    cacheControl: false,
    setHeaders(res) {
      res.setHeader("Cross-Origin-Resource-Policy", "same-site");
    },
  }),
);

for (const [storage, field] of [
  [companyLogos, "logo"],
  [productImages, "products.image"],
]) {
  app.use(
    storage.url,
    allowExhibitorImage(storage, field),
    express.static(storage.directory, {
      index: false,
      redirect: false,
      cacheControl: false,
      setHeaders(res) {
        res.setHeader("Cross-Origin-Resource-Policy", "same-site");
      },
    }),
  );
}

app.use(notFoundMiddleware);
app.use(errorMiddleware);

export default app;
