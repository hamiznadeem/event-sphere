import Attendee from "../models/Attendee.js";
import { rejectWrite } from "../services/applicationWrites.js";
import { attendeeFields } from "../validators/attendeeValidator.js";

function profileFields(body = {}) {
  if (Array.isArray(body)) rejectWrite(400, "Provide a profile object");
  return Object.fromEntries(
    attendeeFields
      .filter((name) => Object.hasOwn(body, name))
      .map((name) => [name, body[name]]),
  );
}

function respond(req, res, profile, message, status = 200) {
  if (!profile) rejectWrite(404, "Attendee profile not found");
  return res.status(status).json({
    success: true,
    message,
    data: { profile: profile.toView(req.user) },
  });
}

export async function createAttendeeProfile(req, res) {
  const fields = profileFields(req.body);
  let profile;
  try {
    profile = await Attendee.create({ ...fields, user: req.user.id });
  } catch (error) {
    if (error.code === 11000)
      rejectWrite(409, "An attendee profile already exists");
    throw error;
  }
  return respond(req, res, profile, "Attendee profile created", 201);
}

export async function getAttendeeProfile(req, res) {
  const profile = await Attendee.findOne({ user: req.user.id });
  return respond(req, res, profile, "Attendee profile retrieved");
}

export async function updateAttendeeProfile(req, res) {
  const fields = profileFields(req.body);
  if (!Object.keys(fields).length)
    rejectWrite(400, "Provide an attendee profile field to update");
  const profile = await Attendee.findOneAndUpdate(
    { user: req.user.id },
    { $set: fields },
    { returnDocument: "after", runValidators: true },
  );
  return respond(req, res, profile, "Attendee profile updated");
}
