import { roles } from "../constants/roles.js";
import { sessionStatus } from "../constants/sessionStatus.js";
import { getSessionUser } from "../middleware/authMiddleware.js";
import { speakerImages } from "../middleware/uploadMiddleware.js";
import Expo, { publicExpoFilter } from "../models/Expo.js";
import Session from "../models/Session.js";
import Speaker from "../models/Speaker.js";
import {
  applicationTransaction,
  rejectWrite,
} from "../services/applicationWrites.js";
import {
  hasPublishedSpeakerSession,
  lockSpeaker,
} from "../services/scheduleWrites.js";
import {
  cleanUpFailedImageWrite,
  isImageFilename,
  removeImage,
  saveImage,
} from "../utils/imageFiles.js";
import { listLayoutRecords, literalSearch } from "../utils/layoutQueries.js";
import { speakerFields, speakerSorts } from "../validators/speakerValidator.js";

function fields(body = {}) {
  return Object.fromEntries(
    speakerFields
      .filter((key) => Object.hasOwn(body, key))
      .map((key) => [key, body[key]]),
  );
}

function respond(res, speaker, message, status = 200) {
  if (!speaker) rejectWrite(404, "Speaker not found");
  return res
    .status(status)
    .json({ success: true, message, data: { speaker: speaker.toAdmin() } });
}

export function speakerSearch(filter, { search, expertise }) {
  const match = literalSearch(search);
  if (match)
    filter.$or = [
      { name: match },
      { designation: match },
      { organization: match },
      { expertise: match },
    ];
  if (expertise)
    filter.expertise = new RegExp(
      "^" + RegExp.escape(expertise.trim()) + "$",
      "i",
    );
  return filter;
}

export async function createSpeaker(req, res) {
  const speaker = await Speaker.create({
    ...fields(req.body),
    createdBy: req.user.id,
  });
  return respond(res, speaker, "Speaker created", 201);
}

export async function getSpeakers(req, res) {
  const { isActive, sort } = req.query;
  const filter = speakerSearch({}, req.query);
  if (isActive !== undefined) filter.isActive = isActive === "true";
  const { records, pagination } = await listLayoutRecords(
    Speaker,
    filter,
    req.query,
    "totalSpeakers",
    undefined,
    speakerSorts[sort ?? "newest"],
  );
  return res.json({
    success: true,
    message: "Speakers retrieved",
    data: { speakers: records.map((speaker) => speaker.toAdmin()), pagination },
  });
}

export async function getSpeaker(req, res) {
  return respond(
    res,
    await Speaker.findById(req.params.id),
    "Speaker retrieved",
  );
}

export async function updateSpeaker(req, res) {
  const changes = fields(req.body);
  if (!Object.keys(changes).length)
    rejectWrite(400, "Provide a speaker field to update");
  const speaker = await Speaker.findByIdAndUpdate(
    req.params.id,
    { $set: changes },
    {
      returnDocument: "after",
      runValidators: true,
    },
  );
  return respond(res, speaker, "Speaker updated");
}

export async function updateSpeakerStatus(req, res) {
  const speaker = await applicationTransaction(async (dbSession) => {
    const current = await lockSpeaker(req.params.id, dbSession);
    if (
      !req.body.isActive &&
      (await hasPublishedSpeakerSession(
        [current.id],
        { endTime: { $gt: new Date() } },
        dbSession,
      ))
    )
      rejectWrite(
        409,
        "An upcoming or ongoing published session still needs this speaker",
      );
    current.isActive = req.body.isActive;
    return current.save({ session: dbSession });
  });
  return respond(res, speaker, "Speaker status updated");
}

export async function deleteSpeaker(req, res) {
  const image = await applicationTransaction(async (dbSession) => {
    const speaker = await lockSpeaker(req.params.id, dbSession);
    if (await Session.exists({ speakers: speaker.id }).session(dbSession))
      rejectWrite(409, "A session references this speaker");
    await speaker.deleteOne({ session: dbSession });
    return speaker.profileImage;
  });
  await removeImage(speakerImages, image);
  return res.json({ success: true, message: "Speaker deleted", data: {} });
}

export async function checkSpeakerExists(req, res, next) {
  if (!(await Speaker.exists({ _id: req.params.id })))
    rejectWrite(404, "Speaker not found");
  return next();
}

async function changeImage(id, image) {
  const speaker = await Speaker.findByIdAndUpdate(
    id,
    { $set: { profileImage: image } },
    { returnDocument: "before" },
  );
  if (!speaker) rejectWrite(404, "Speaker not found");
  const previous = speaker.profileImage;
  speaker.profileImage = image;
  return { speaker, previous };
}

export async function uploadSpeakerImage(req, res) {
  const image = await saveImage(speakerImages, req.file);
  let result;
  try {
    result = await changeImage(req.params.id, image);
  } catch (error) {
    await cleanUpFailedImageWrite(speakerImages, image, error);
    throw error;
  }
  await removeImage(speakerImages, result.previous);
  return respond(res, result.speaker, "Speaker image updated");
}

export async function removeSpeakerImage(req, res) {
  const { speaker, previous } = await changeImage(req.params.id, null);
  await removeImage(speakerImages, previous);
  return respond(res, speaker, "Speaker image removed");
}

export async function allowSpeakerImage(req, res, next) {
  const filename = req.path.slice(1);
  if (!isImageFilename(filename) || !["GET", "HEAD"].includes(req.method))
    rejectWrite(404, "Speaker image not found");
  const speaker = await Speaker.findOne({
    profileImage: speakerImages.url + "/" + filename,
  }).select("isActive");
  if (!speaker) rejectWrite(404, "Speaker image not found");
  res.set("Cache-Control", "no-store");
  if (speaker.isActive) {
    const expos = await Session.distinct("expo", {
      speakers: speaker.id,
      status: { $in: [sessionStatus.PUBLISHED, sessionStatus.COMPLETED] },
    });
    if (
      expos.length &&
      (await Expo.exists({ _id: { $in: expos }, ...publicExpoFilter() }))
    )
      return next();
  }
  const user = await getSessionUser(req);
  if (user?.role !== roles.ADMIN) rejectWrite(404, "Speaker image not found");
  return next();
}
