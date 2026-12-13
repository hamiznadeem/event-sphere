import mongoose from "mongoose";
import Exhibitor, { companyFields } from "../models/Exhibitor.js";
import { companyLogos } from "../middleware/uploadMiddleware.js";
import { rejectWrite } from "../services/applicationWrites.js";
import {
  cleanUpFailedImageWrite,
  removeImage,
  saveImage,
} from "../utils/imageFiles.js";
import {
  exhibitorSorts,
  pickFields,
} from "../validators/exhibitorValidator.js";

export const exhibitorNotFound = {
  success: false,
  message: "Exhibitor profile not found",
};

export async function loadOwnExhibitor(req, res, next) {
  const exhibitor = await Exhibitor.findOne({ user: req.user.id });
  if (!exhibitor) return res.status(404).json(exhibitorNotFound);
  req.exhibitor = exhibitor;
  return next();
}

export async function saveExhibitor(exhibitor) {
  try {
    return await exhibitor.save();
  } catch (error) {
    if (error instanceof mongoose.Error.VersionError) {
      rejectWrite(409, "Company profile changed. Reload it and try again.");
    }
    throw error;
  }
}

export async function createExhibitorProfile(req, res) {
  const fields = pickFields(req.body, companyFields);
  try {
    const exhibitor = await Exhibitor.create({ ...fields, user: req.user.id });
    return res.status(201).json({
      success: true,
      message: "Company profile created",
      data: { exhibitor: exhibitor.toProfile() },
    });
  } catch (error) {
    if (error.code === 11000)
      rejectWrite(409, "A company profile already exists for this account");
    throw error;
  }
}

export function getExhibitorProfile(req, res) {
  return res.json({
    success: true,
    message: "Company profile retrieved",
    data: { exhibitor: req.exhibitor.toProfile() },
  });
}

export async function updateExhibitorProfile(req, res) {
  const fields = pickFields(req.body, companyFields);
  if (!Object.keys(fields).length)
    rejectWrite(400, "Provide a company field to update");
  req.exhibitor.set(fields);
  await saveExhibitor(req.exhibitor);
  return res.json({
    success: true,
    message: "Company profile updated",
    data: { exhibitor: req.exhibitor.toProfile() },
  });
}

function updateLogo(req, changes) {
  return Exhibitor.findOneAndUpdate(
    { _id: req.exhibitor.id, user: req.user.id },
    { ...changes, $inc: { __v: 1 } },
    { returnDocument: "before" },
  );
}

export async function setCompanyLogo(req, res) {
  const logo = await saveImage(companyLogos, req.file);
  let previous;
  try {
    previous = await updateLogo(req, { $set: { logo } });
  } catch (error) {
    await cleanUpFailedImageWrite(companyLogos, logo, error);
    throw error;
  }
  if (!previous) {
    await removeImage(companyLogos, logo);
    return res.status(404).json(exhibitorNotFound);
  }
  await removeImage(companyLogos, previous.logo);
  return res.json({
    success: true,
    message: "Company logo updated",
    data: { logo },
  });
}

export async function removeCompanyLogo(req, res) {
  const previous = await updateLogo(req, { $unset: { logo: "" } });
  if (!previous) return res.status(404).json(exhibitorNotFound);
  await removeImage(companyLogos, previous.logo);
  return res.json({
    success: true,
    message: "Company logo removed",
    data: { logo: null },
  });
}

export function companyFilters(
  { search = "", industry = "", city = "" },
  publicSearch = false,
) {
  const filter = {};
  if (search.trim()) {
    const regex = new RegExp(RegExp.escape(search.trim()), "i");
    if (publicSearch) {
      const fields = [
        "companyName",
        "companyDescription",
        "products.name",
        "products.category",
      ];
      filter.$or = fields.map((field) => ({ [field]: regex }));
    } else {
      filter.companyName = regex;
    }
  }
  if (industry.trim())
    filter.industry = new RegExp(`^${RegExp.escape(industry.trim())}$`, "i");
  if (city.trim())
    filter.city = new RegExp(`^${RegExp.escape(city.trim())}$`, "i");
  return filter;
}

export async function listExhibitors(
  filter,
  { page = "1", limit = "10", sort = "name" },
  isPublic = false,
) {
  const currentPage = Number(page);
  const pageSize = Number(limit);
  const [exhibitors, totalExhibitors] = await Promise.all([
    Exhibitor.find(filter)
      .sort(exhibitorSorts[sort])
      .skip((currentPage - 1) * pageSize)
      .limit(pageSize),
    Exhibitor.countDocuments(filter),
  ]);
  return {
    exhibitors: exhibitors.map((profile) =>
      isPublic ? profile.toPublic() : profile.toSummary(),
    ),
    pagination: {
      currentPage,
      totalExhibitors,
      totalPages: Math.ceil(totalExhibitors / pageSize),
      limit: pageSize,
    },
  };
}

export async function getExhibitors(req, res) {
  const data = await listExhibitors(companyFilters(req.query), req.query);
  return res.json({ success: true, message: "Exhibitors retrieved", data });
}

export async function getExhibitorById(req, res) {
  const exhibitor = await Exhibitor.findById(req.params.exhibitorId);
  if (!exhibitor) return res.status(404).json(exhibitorNotFound);
  return res.json({
    success: true,
    message: "Exhibitor retrieved",
    data: { exhibitor: exhibitor.toAdmin() },
  });
}
