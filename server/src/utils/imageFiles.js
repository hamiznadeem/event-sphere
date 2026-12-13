import { randomUUID } from "node:crypto";
import { unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import mongoose from "mongoose";

export function isImageFilename(name) {
  return /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.(jpg|png|webp)$/.test(
    name,
  );
}

export function isDocumentFilename(name) {
  return /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}\.(jpg|png|pdf)$/.test(
    name,
  );
}

export async function removeImage(storage, imageUrl) {
  const prefix = storage.url + "/";
  if (typeof imageUrl !== "string" || !imageUrl.startsWith(prefix)) return;
  const filename = imageUrl.slice(prefix.length);
  if (!isImageFilename(filename)) return;

  return removeUploadFile(storage, filename);
}

export async function removeUploadFile(storage, filename) {
  if (!(storage.url ? isImageFilename(filename) : isDocumentFilename(filename)))
    return;
  try {
    await unlink(join(storage.directory, filename));
  } catch (error) {
    if (error.code !== "ENOENT") {
      console.error(`Could not remove a local ${storage.label.toLowerCase()}.`);
    }
  }
}

export async function saveUploadFile(storage, file) {
  const filename = randomUUID() + "." + file.extension;
  try {
    await writeFile(join(storage.directory, filename), file.buffer, {
      flag: "wx",
    });
  } catch (error) {
    if (error.code !== "EEXIST") await removeUploadFile(storage, filename);
    throw error;
  }
  return filename;
}

export async function saveImage(storage, file) {
  return storage.url + "/" + (await saveUploadFile(storage, file));
}

export function writeOutcomeUncertain(error) {
  const {
    MongoNetworkError,
    MongoOperationTimeoutError,
    MongoServerSelectionError,
    MongoWriteConcernError,
  } = mongoose.mongo;
  // MongoDB may have saved the URL before losing the acknowledgment.
  return (
    error instanceof MongoNetworkError ||
    error instanceof MongoOperationTimeoutError ||
    error instanceof MongoServerSelectionError ||
    error instanceof MongoWriteConcernError ||
    error.hasErrorLabel?.("UnknownTransactionCommitResult")
  );
}

export async function cleanUpFailedImageWrite(storage, imageUrl, error) {
  if (writeOutcomeUncertain(error)) {
    console.error(
      `Could not confirm the ${storage.label.toLowerCase()} update. Files were retained.`,
    );
    return;
  }
  await removeImage(storage, imageUrl);
}
