import { Buffer } from "node:buffer";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import multer from "multer";

export const profileImages = {
  url: "/uploads/profiles",
  directory:
    (process.env.NODE_ENV === "test" && process.env.PROFILE_TEST_UPLOAD_DIR) ||
    fileURLToPath(new URL("../../uploads/profiles/", import.meta.url)),
  field: "profileImage",
  label: "Profile image",
  maxMb: 2,
};

export const expoBanners = {
  url: "/uploads/expos",
  directory:
    (process.env.NODE_ENV === "test" && process.env.EXPO_TEST_UPLOAD_DIR) ||
    fileURLToPath(new URL("../../uploads/expos/", import.meta.url)),
  field: "bannerImage",
  label: "Expo banner",
  maxMb: 5,
};

export const floorPlanImages = {
  url: "/uploads/floorplans",
  directory:
    (process.env.NODE_ENV === "test" &&
      process.env.FLOOR_PLAN_TEST_UPLOAD_DIR) ||
    fileURLToPath(new URL("../../uploads/floorplans/", import.meta.url)),
  field: "backgroundImage",
  label: "Floor plan background",
  maxMb: 5,
};

export const speakerImages = {
  url: "/uploads/speakers",
  directory:
    (process.env.NODE_ENV === "test" && process.env.SPEAKER_TEST_UPLOAD_DIR) ||
    fileURLToPath(new URL("../../uploads/speakers/", import.meta.url)),
  field: "profileImage",
  label: "Speaker image",
  maxMb: 2,
};

const exhibitorUploads =
  (process.env.NODE_ENV === "test" && process.env.EXHIBITOR_TEST_UPLOAD_DIR) ||
  fileURLToPath(new URL("../../uploads/exhibitors/", import.meta.url));

export const companyLogos = {
  url: "/uploads/exhibitors/logos",
  directory: join(exhibitorUploads, "logos"),
  field: "logo",
  label: "Company logo",
  maxMb: 2,
};
export const productImages = {
  url: "/uploads/exhibitors/products",
  directory: join(exhibitorUploads, "products"),
  field: "image",
  label: "Product image",
  maxMb: 3,
};
export const businessDocuments = {
  directory: join(exhibitorUploads, "documents"),
  field: "document",
  label: "Business document",
  maxMb: 5,
  formats: "PDF, JPEG, or PNG",
};

const imageTypes = new Map([
  [".jpg", "image/jpeg"],
  [".jpeg", "image/jpeg"],
  [".png", "image/png"],
  [".webp", "image/webp"],
]);
const pngHeader = Buffer.from("89504e470d0a1a0a", "hex");
const pngEnd = Buffer.from("0000000049454e44ae426082", "hex");
const documentTypes = new Map(
  [...imageTypes].filter(([extension]) => extension !== ".webp"),
);
documentTypes.set(".pdf", "application/pdf");

function imageExtension({ buffer, mimetype }) {
  if (
    mimetype === "image/jpeg" &&
    buffer.length >= 16 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff &&
    buffer.at(-2) === 0xff &&
    buffer.at(-1) === 0xd9
  ) {
    return "jpg";
  }

  if (
    mimetype === "image/png" &&
    buffer.length >= 45 &&
    buffer.subarray(0, 8).equals(pngHeader) &&
    buffer.readUInt32BE(8) === 13 &&
    buffer.toString("latin1", 12, 16) === "IHDR" &&
    buffer.subarray(-12).equals(pngEnd)
  ) {
    return "png";
  }

  if (
    mimetype === "image/webp" &&
    buffer.length >= 20 &&
    buffer.toString("latin1", 0, 4) === "RIFF" &&
    buffer.readUInt32LE(4) + 8 === buffer.length &&
    buffer.toString("latin1", 8, 12) === "WEBP" &&
    ["VP8 ", "VP8L", "VP8X"].includes(buffer.toString("latin1", 12, 16))
  ) {
    return "webp";
  }

  return null;
}

function documentExtension(file) {
  if (file.mimetype !== "application/pdf") return imageExtension(file);
  const { buffer } = file;
  if (
    /^%PDF-[12]\.\d/.test(buffer.toString("latin1", 0, 8)) &&
    /%%EOF[\t\r\n ]*$/.test(buffer.subarray(-1024).toString("latin1"))
  )
    return "pdf";
  return null;
}

function singleUpload(
  settings,
  types = imageTypes,
  checkExtension = imageExtension,
  fields = 0,
) {
  const { field, label, maxMb } = settings;
  const maxSize = maxMb * 1024 * 1024;
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: maxSize + 1,
      files: 1,
      fields,
      fieldSize: 1024,
      headerPairs: 20,
    },
    fileFilter(req, file, done) {
      const extension = extname(file.originalname).toLowerCase();
      if (types.get(extension) === file.mimetype) return done(null, true);
      return done(new multer.MulterError("LIMIT_UNEXPECTED_FILE", field));
    },
  }).single(field);

  return (req, res, next) => {
    if (!req.is("multipart/form-data")) {
      return res.status(415).json({
        success: false,
        message: `Use multipart/form-data to upload the ${label.toLowerCase()}`,
      });
    }

    return upload(req, res, (error) => {
      if (!error && req.file?.size > maxSize) {
        error = new multer.MulterError("LIMIT_FILE_SIZE", field);
      }
      if (error) {
        if (error instanceof multer.MulterError) error.imageUpload = settings;
        else error.status = 400;
        return next(error);
      }
      if (!req.file) {
        return res.status(400).json({
          success: false,
          message: `Provide a ${field} file`,
        });
      }
      const extension = checkExtension(req.file);
      if (!extension) {
        return res.status(400).json({
          success: false,
          message: settings.formats
            ? "File content does not match the document format"
            : "File content does not match the image format",
        });
      }
      req.file.extension = extension;
      return next();
    });
  };
}

export const uploadProfileImage = singleUpload(profileImages);
export const uploadBannerImage = singleUpload(expoBanners);
export const uploadFloorPlanImage = singleUpload(floorPlanImages);
export const uploadSpeakerProfileImage = singleUpload(speakerImages);
export const uploadCompanyLogo = singleUpload(companyLogos);
export const uploadProductImage = singleUpload(productImages);
export const uploadBusinessDocument = singleUpload(
  businessDocuments,
  documentTypes,
  documentExtension,
  2,
);
