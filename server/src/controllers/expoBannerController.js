import { expoStatus } from "../constants/expoStatus.js";
import { roles } from "../constants/roles.js";
import { getSessionUser } from "../middleware/authMiddleware.js";
import { notFoundMiddleware } from "../middleware/notFoundMiddleware.js";
import { expoBanners } from "../middleware/uploadMiddleware.js";
import Expo, { publicExpoFilter, pastExpoFilter } from "../models/Expo.js";
import {
  cleanUpFailedImageWrite,
  isImageFilename,
  removeImage,
  saveImage,
} from "../utils/imageFiles.js";
import { expoConflict } from "./expoController.js";

const bannerEditStatuses = [expoStatus.DRAFT, expoStatus.PUBLISHED];

export function checkBannerEditable(req, res, next) {
  if (!bannerEditStatuses.includes(req.expo.status)) {
    return expoConflict(res, "Completed and cancelled expos cannot be edited");
  }
  return next();
}

function updateBanner(req, changes) {
  return Expo.findOneAndUpdate(
    {
      _id: req.expo.id,
      createdBy: req.user.id,
      status: { $in: bannerEditStatuses },
    },
    { ...changes, $inc: { __v: 1 } },
    { returnDocument: "before" },
  );
}

export async function uploadExpoBanner(req, res) {
  const bannerImage = await saveImage(expoBanners, req.file);
  let previous;
  try {
    // Use the image replaced by this write, even if several uploads succeed.
    previous = await updateBanner(req, { $set: { bannerImage } });
  } catch (error) {
    await cleanUpFailedImageWrite(expoBanners, bannerImage, error);
    throw error;
  }
  if (!previous) {
    await removeImage(expoBanners, bannerImage);
    return expoConflict(res, "Expo changed. Reload it and try again.");
  }
  await removeImage(expoBanners, previous.bannerImage);
  return res.json({
    success: true,
    message: "Expo banner updated successfully",
    data: { bannerImage },
  });
}

export async function removeExpoBanner(req, res) {
  const previous = await updateBanner(req, { $unset: { bannerImage: "" } });
  if (!previous)
    return expoConflict(res, "Expo changed. Reload it and try again.");

  await removeImage(expoBanners, previous.bannerImage);
  return res.json({
    success: true,
    message: "Expo banner removed successfully",
    data: { bannerImage: null },
  });
}

export async function allowExpoBanner(req, res, next) {
  const filename = req.path.slice(1);
  if (!["GET", "HEAD"].includes(req.method) || !isImageFilename(filename)) {
    return notFoundMiddleware(req, res);
  }

  const filter = { bannerImage: expoBanners.url + "/" + filename };
  const now = new Date();
  if (
    !(await Expo.exists({
      ...filter,
      $or: [publicExpoFilter(now), pastExpoFilter(now)],
    }))
  ) {
    const user = await getSessionUser(req);
    if (user?.role !== roles.ADMIN || !(await Expo.exists(filter))) {
      return notFoundMiddleware(req, res);
    }
  }

  res.set("Cache-Control", "private, no-store");
  return next();
}
