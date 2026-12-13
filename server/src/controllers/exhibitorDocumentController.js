import { basename } from "node:path";
import { activeApplicationStatuses } from "../constants/applicationStatus.js";
import { businessDocuments } from "../middleware/uploadMiddleware.js";
import Exhibitor, { exhibitorLimits } from "../models/Exhibitor.js";
import Expo from "../models/Expo.js";
import ExpoApplication from "../models/ExpoApplication.js";
import {
  applicationTransaction,
  rejectWrite,
} from "../services/applicationWrites.js";
import {
  isDocumentFilename,
  removeUploadFile,
  saveUploadFile,
  writeOutcomeUncertain,
} from "../utils/imageFiles.js";
import { saveExhibitor } from "./exhibitorController.js";

export async function uploadDocument(req, res) {
  const { exhibitor, file } = req;
  if (exhibitor.documents.length >= exhibitorLimits.documents)
    rejectWrite(409, "Business document limit reached");
  const storedName = await saveUploadFile(businessDocuments, file);
  const originalName =
    basename(file.originalname.replaceAll("\\", "/"))
      .replace(/[^\p{L}\p{N}._ -]/gu, "_")
      .slice(0, 255) || `document.${file.extension}`;
  const { title, documentType } = req.body;
  exhibitor.documents.push({
    title,
    documentType,
    storedName,
    originalName,
    mimeType: file.mimetype,
    size: file.size,
  });
  try {
    await saveExhibitor(exhibitor);
  } catch (error) {
    if (writeOutcomeUncertain(error))
      console.error(
        "Could not confirm the business document write. The file was retained.",
      );
    else await removeUploadFile(businessDocuments, storedName);
    throw error;
  }
  return res.status(201).json({
    success: true,
    message: "Business document uploaded",
    data: { document: exhibitor.documents.at(-1).toView() },
  });
}

export function getDocuments(req, res) {
  const documents = req.exhibitor.documents.map((document) =>
    document.toView(),
  );
  return res.json({
    success: true,
    message: "Business documents retrieved",
    data: { documents },
  });
}

function sendDocument(document, res, next) {
  if (!document || !isDocumentFilename(document.storedName))
    rejectWrite(404, "Business document not found");
  return res.download(
    document.storedName,
    document.originalName,
    {
      root: businessDocuments.directory,
      headers: {
        "Content-Type": document.mimeType,
        "Cache-Control": "private, no-store",
      },
    },
    (error) => {
      if (!error) return;
      if (error.code === "ENOENT" || error.status === 404)
        error.publicMessage = "Business document not found";
      next(error);
    },
  );
}

export function downloadDocument(req, res, next) {
  return sendDocument(
    req.exhibitor.documents.id(req.params.documentId),
    res,
    next,
  );
}

export async function downloadReviewDocument(req, res, next) {
  const { exhibitorId, documentId } = req.params;
  const expoIds = await ExpoApplication.distinct("expo", {
    exhibitor: exhibitorId,
    documentIds: documentId,
    status: { $in: activeApplicationStatuses },
  });
  if (
    !expoIds.length ||
    !(await Expo.exists({ _id: { $in: expoIds }, createdBy: req.user.id }))
  ) {
    rejectWrite(404, "Business document not found");
  }
  const exhibitor = await Exhibitor.findById(exhibitorId).select("documents");
  return sendDocument(exhibitor?.documents.id(documentId), res, next);
}

export async function removeDocument(req, res) {
  const storedName = await applicationTransaction(
    async (session) => {
      const profile = await Exhibitor.findOne({
        _id: req.exhibitor.id,
        user: req.user.id,
      }).session(session);
      const document = profile?.documents.id(req.params.documentId);
      if (!document) rejectWrite(404, "Business document not found");
      if (
        await ExpoApplication.exists({
          exhibitor: profile.id,
          documentIds: document.id,
          status: { $in: activeApplicationStatuses },
        }).session(session)
      )
        rejectWrite(
          409,
          "This document is used by a pending or approved application",
        );

      profile.documents.pull(document._id);
      await saveExhibitor(profile);
      return document.storedName;
    },
    { standalone: true },
  );

  await removeUploadFile(businessDocuments, storedName);
  return res.json({
    success: true,
    message: "Business document removed",
    data: {},
  });
}
