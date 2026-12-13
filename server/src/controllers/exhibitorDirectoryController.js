import { applicationStatus } from "../constants/applicationStatus.js";
import { roles } from "../constants/roles.js";
import { getSessionUser } from "../middleware/authMiddleware.js";
import { notFoundMiddleware } from "../middleware/notFoundMiddleware.js";
import Exhibitor from "../models/Exhibitor.js";
import Expo, { publicExpoFilter } from "../models/Expo.js";
import ExpoApplication from "../models/ExpoApplication.js";
import User from "../models/User.js";
import { rejectWrite } from "../services/applicationWrites.js";
import { isImageFilename } from "../utils/imageFiles.js";
import { companyFilters, listExhibitors } from "./exhibitorController.js";

const activeExhibitor = { role: roles.EXHIBITOR, isActive: true };
const approved = { status: applicationStatus.APPROVED };

async function requirePublicExpo(expoId) {
  if (!(await Expo.exists({ _id: expoId, ...publicExpoFilter() })))
    rejectWrite(404, "Expo not found");
}

export async function getPublicExhibitors(req, res) {
  const { expoId } = req.params;
  await requirePublicExpo(expoId);
  const ids = await ExpoApplication.distinct("exhibitor", {
    expo: expoId,
    ...approved,
  });
  const filter = companyFilters(req.query, true);
  const candidates = await Exhibitor.find({
    ...filter,
    _id: { $in: ids },
  }).select("user");
  const activeUsers = await User.distinct("_id", {
    ...activeExhibitor,
    _id: { $in: candidates.map((profile) => profile.user) },
  });
  const data = await listExhibitors(
    { ...filter, _id: { $in: ids }, user: { $in: activeUsers } },
    req.query,
    true,
  );
  return res.json({
    success: true,
    message: "Public exhibitors retrieved",
    data,
  });
}

export async function getPublicExhibitor(req, res) {
  const { expoId, exhibitorId } = req.params;
  await requirePublicExpo(expoId);
  const application = await ExpoApplication.exists({
    expo: expoId,
    exhibitor: exhibitorId,
    ...approved,
  });
  const profile = application && (await Exhibitor.findById(exhibitorId));
  if (
    !profile ||
    !(await User.exists({ _id: profile.user, ...activeExhibitor }))
  ) {
    rejectWrite(404, "Exhibitor not found for this expo");
  }
  return res.json({
    success: true,
    message: "Public exhibitor retrieved",
    data: { exhibitor: profile.toPublic() },
  });
}

export function allowExhibitorImage(storage, field) {
  return async (req, res, next) => {
    const filename = req.path.slice(1);
    if (!["GET", "HEAD"].includes(req.method) || !isImageFilename(filename))
      return notFoundMiddleware(req, res);

    const profile = await Exhibitor.findOne({
      [field]: `${storage.url}/${filename}`,
    }).select("user");
    if (!profile) return notFoundMiddleware(req, res);

    const user = await getSessionUser(req);
    const canPreview =
      user?.role === roles.ADMIN ||
      (user?.role === roles.EXHIBITOR && profile.user.equals(user.id));
    if (!canPreview) {
      const expos = await ExpoApplication.distinct("expo", {
        exhibitor: profile.id,
        ...approved,
      });
      if (
        !expos.length ||
        !(await Expo.exists({ _id: { $in: expos }, ...publicExpoFilter() })) ||
        !(await User.exists({ _id: profile.user, ...activeExhibitor }))
      )
        return notFoundMiddleware(req, res);
    }
    res.set("Cache-Control", "private, no-store");
    return next();
  };
}
