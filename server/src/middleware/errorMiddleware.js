import multer from "multer";
import { profileImages } from "./uploadMiddleware.js";

export function errorMiddleware(error, req, res, next) {
  if (res.headersSent) {
    return next(new Error("Response interrupted"));
  }

  if (error instanceof multer.MulterError) {
    const {
      label,
      maxMb,
      field,
      formats = "JPEG, PNG, or WebP",
    } = error.imageUpload ?? profileImages;
    if (error.code === "LIMIT_FILE_SIZE") {
      return res.status(413).json({
        success: false,
        message: `${label} must be ${maxMb} MB or smaller`,
      });
    }

    return res.status(400).json({
      success: false,
      message: `Upload one ${formats} file using the ${field} field`,
    });
  }

  if (error.type === "entity.parse.failed") {
    return res.status(400).json({
      success: false,
      message: "Invalid JSON request",
    });
  }

  if (error.type === "entity.too.large") {
    return res.status(413).json({
      success: false,
      message: "Request body is too large",
    });
  }

  const errorStatus = error.status ?? error.statusCode;
  const status =
    Number.isInteger(errorStatus) && errorStatus >= 400 && errorStatus <= 599
      ? errorStatus
      : 500;

  return res.status(status).json({
    success: false,
    message:
      error.publicMessage ??
      (status >= 500 ? "Something went wrong" : "Invalid request"),
  });
}
