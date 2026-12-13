import {
  availableApplicationBooth,
  allocateApplicationBooth,
} from "../services/reservationWrites.js";
import { layoutWrite } from "../services/layoutWrites.js";
import { sendApplicationEmail } from "../services/emailService.js";
import { applicationStatus } from "../constants/applicationStatus.js";
import { expoStatus } from "../constants/expoStatus.js";
import { notificationTypes as types } from "../constants/notificationTypes.js";
import { roles } from "../constants/roles.js";
import Exhibitor from "../models/Exhibitor.js";
import Expo from "../models/Expo.js";
import ExpoApplication from "../models/ExpoApplication.js";
import User from "../models/User.js";
import {
  applicationTransaction,
  rejectWrite,
} from "../services/applicationWrites.js";
import {
  publishNotices,
  saveNotices,
} from "../services/notificationService.js";

const expoFields = "title theme city startDate endDate status";
const companyFields = "companyName industry city country logo";
const pending = { status: applicationStatus.PENDING };

function findOwnApplication(req) {
  return { _id: req.params.id, exhibitor: req.exhibitor.id };
}

function applicationNotFound() {
  rejectWrite(404, "Application not found");
}

function requirePending(application) {
  if (application.status !== applicationStatus.PENDING)
    rejectWrite(409, "Only pending applications can change status");
}

function applicationNotice(type, application, recipient, actor, session) {
  return saveNotices(
    [recipient],
    type,
    {
      expo: application.expo,
      sender: actor,
      relatedType: "application",
      relatedId: application.id,
    },
    session,
  );
}

function requireOpenExpo(expo, now) {
  if (
    expo.status !== expoStatus.PUBLISHED ||
    expo.startDate <= now ||
    expo.endDate <= now
  ) {
    rejectWrite(409, "The expo must be published and have a future start date");
  }
}

async function requireActiveExhibitor(profile, session) {
  const active = await User.findOneAndUpdate(
    { _id: profile.user, role: roles.EXHIBITOR, isActive: true },
    { $inc: { __v: 1 } },
    { session, timestamps: false, projection: "name email" },
  );
  if (!active) rejectWrite(409, "The exhibitor account must be active");
  return active;
}

// Run once after commit, never inside a transaction that MongoDB may retry.
function emailApplicant(user, expo, company, application) {
  void sendApplicationEmail(user, expo, company, application).catch(() => {
    console.error("Could not send an EventSphere application email.");
  });
}

export async function submitApplication(req, res) {
  const { expoId, purpose, requirements, boothId } = req.body;
  let result;
  try {
    result = await applicationTransaction(async (session) => {
      const now = new Date();
      const expo = await Expo.findById(expoId).session(session);
      if (!expo) rejectWrite(404, "Expo not found");
      requireOpenExpo(expo, now);
      if (expo.registrationDeadline && expo.registrationDeadline <= now)
        rejectWrite(409, "The expo registration deadline has passed");
      const profile = await Exhibitor.findOne({ user: req.user.id }).session(
        session,
      );
      if (!profile)
        rejectWrite(404, "Create a company profile before applying");
      if (!profile.documents.length)
        rejectWrite(
          409,
          "Upload at least one supporting business document before applying",
        );

      // Touch the records that Expo edits and private document removals also write.
      await Expo.updateOne(
        { _id: expo.id },
        { $inc: { __v: 1 } },
        { session, timestamps: false },
      );
      await Exhibitor.updateOne(
        { _id: profile.id },
        { $inc: { __v: 1 } },
        { session, timestamps: false },
      );
      await requireActiveExhibitor(profile, session);
      let requestedBooth;
      if (boothId) {
        const { booth, floor } = await availableApplicationBooth(
          expo,
          boothId,
          session,
        );
        requestedBooth = {
          booth: booth.id,
          boothNumber: booth.boothNumber,
          floorName: floor.name,
        };
      }
      const [created] = await ExpoApplication.create(
        [
          {
            expo: expo.id,
            exhibitor: profile.id,
            requestedBooth,
            purpose,
            requirements,
            documentIds: profile.documents.map((document) => document._id),
          },
        ],
        { session },
      );
      const notices = await applicationNotice(
        types.APPLICATION_SUBMITTED,
        created,
        expo.createdBy,
        req.user.id,
        session,
      );
      return {
        application: created,
        notices,
        expo,
        company: profile.companyName,
      };
    });
  } catch (error) {
    if (error.code === 11000)
      rejectWrite(
        409,
        "An application already exists for this exhibitor and expo",
      );
    throw error;
  }
  const { application, notices } = result;
  emailApplicant(req.user, result.expo, result.company, application);
  await publishNotices(req, notices, null, application.expo);
  return res.status(201).json({
    success: true,
    message: "Expo application submitted successfully",
    data: { application: application.toView() },
  });
}

function expoSummary(expo) {
  if (!expo) return null;
  const { id, title, theme, city, startDate, endDate, status } = expo;
  return { id, title, theme, city, startDate, endDate, status };
}

function populatedApplication(application, admin = false) {
  const view = {
    ...application.toView(),
    expoDetails: expoSummary(application.expo),
  };
  if (!admin) return view;
  return {
    ...view,
    exhibitorDetails: application.exhibitor?.toSummary() ?? null,
    reviewedBy: application.reviewedBy?.toString() ?? null,
  };
}

async function listApplications(
  filter,
  { page = "1", limit = "10", sort = "newest" },
  admin = false,
) {
  const currentPage = Number(page);
  const pageSize = Number(limit);
  const direction = sort === "oldest" ? 1 : -1;
  const list = ExpoApplication.find(filter)
    .sort({ createdAt: direction, _id: direction })
    .skip((currentPage - 1) * pageSize)
    .limit(pageSize)
    .populate("expo", expoFields);
  if (admin) list.populate("exhibitor", companyFields);
  const [applications, totalApplications] = await Promise.all([
    list,
    ExpoApplication.countDocuments(filter),
  ]);
  return {
    applications: applications.map((application) =>
      populatedApplication(application, admin),
    ),
    pagination: {
      currentPage,
      totalApplications,
      totalPages: Math.ceil(totalApplications / pageSize),
      limit: pageSize,
    },
  };
}

export async function getMyApplications(req, res) {
  const { expoId, status } = req.query;
  const filter = { exhibitor: req.exhibitor.id };
  if (expoId) filter.expo = expoId;
  if (status) filter.status = status;
  const data = await listApplications(filter, req.query);
  return res.json({ success: true, message: "Applications retrieved", data });
}

export async function getMyApplication(req, res) {
  const application = await ExpoApplication.findOne(
    findOwnApplication(req),
  ).populate("expo", expoFields);
  if (!application) applicationNotFound();
  return res.json({
    success: true,
    message: "Application retrieved",
    data: { application: populatedApplication(application) },
  });
}

export async function withdrawApplication(req, res) {
  const filter = findOwnApplication(req);
  const { application, notices } = await applicationTransaction(
    async (session) => {
      const current = await ExpoApplication.findOne(filter).session(session);
      if (!current) applicationNotFound();
      if (current.status !== applicationStatus.PENDING)
        rejectWrite(409, "Only pending applications can be withdrawn");
      const expo = await Expo.findById(current.expo).session(session);
      if (expo) await lockApplicationExpo(expo, session);
      const application = await ExpoApplication.findOneAndUpdate(
        { ...filter, ...pending },
        { $set: { status: applicationStatus.WITHDRAWN } },
        { returnDocument: "after", session },
      );
      if (!application)
        rejectWrite(409, "Only pending applications can be withdrawn");
      const notices = await applicationNotice(
        types.APPLICATION_WITHDRAWN,
        application,
        expo?.createdBy,
        req.user.id,
        session,
      );
      return { application, notices };
    },
  );
  await publishNotices(req, notices, null, application.expo);
  return res.json({
    success: true,
    message: "Application withdrawn",
    data: { application: application.toView() },
  });
}

export async function getApplications(req, res) {
  const { expoId, exhibitorId, status, search = "" } = req.query;
  const filter = {};
  if (expoId) filter.expo = expoId;
  if (exhibitorId) filter.exhibitor = exhibitorId;
  if (status) filter.status = status;
  if (search.trim()) {
    const regex = new RegExp(RegExp.escape(search.trim()), "i");
    const [expos, exhibitors] = await Promise.all([
      Expo.distinct("_id", { title: regex }),
      Exhibitor.distinct("_id", { companyName: regex }),
    ]);
    filter.$or = [
      { expo: { $in: expos } },
      { exhibitor: { $in: exhibitors } },
      { purpose: regex },
    ];
  }
  const data = await listApplications(filter, req.query, true);
  return res.json({ success: true, message: "Applications retrieved", data });
}

export async function getApplicationById(req, res) {
  const application = await ExpoApplication.findById(req.params.id)
    .populate("expo", expoFields)
    .populate("exhibitor");
  if (!application) applicationNotFound();
  const view = populatedApplication(application, true);
  if (application.exhibitor) {
    const profile = application.exhibitor.toAdmin();
    const submitted = new Set(application.documentIds.map(String));
    view.exhibitorDetails = {
      ...profile,
      documents: profile.documents.filter((document) =>
        submitted.has(document.id),
      ),
    };
  }
  return res.json({
    success: true,
    message: "Application retrieved",
    data: { application: view },
  });
}

async function requireReviewAccess(application, adminId, session = null) {
  const expo = await Expo.findById(application.expo).session(session);
  if (!expo) rejectWrite(404, "Expo not found");
  if (!expo.createdBy.equals(adminId))
    rejectWrite(403, "Only the expo creator can review this application");
  requirePending(application);
  return expo;
}

async function recordReview(
  applicationId,
  reviewer,
  status,
  rejectionReason,
  session = null,
) {
  const change = { status, reviewedBy: reviewer, reviewedAt: new Date() };
  if (rejectionReason) change.rejectionReason = rejectionReason;
  const application = await ExpoApplication.findOneAndUpdate(
    { _id: applicationId, ...pending },
    { $set: change },
    { returnDocument: "after", session },
  );
  if (!application)
    rejectWrite(409, "Only pending applications can change status");
  return application;
}

function lockApplicationExpo(expo, session) {
  return Expo.updateOne(
    { _id: expo.id },
    { $inc: { __v: 1 } },
    { session, timestamps: false },
  );
}

async function reviewApplication(req, res, status, message) {
  const approving = status === applicationStatus.APPROVED;
  const {
    application,
    notices,
    recipient,
    live,
    expo: reviewedExpo,
    company,
  } = await layoutWrite(async (session) => {
    const current = await ExpoApplication.findById(req.params.id).session(
      session,
    );
    if (!current) applicationNotFound();
    const expo = await requireReviewAccess(current, req.user.id, session);
    if (approving) requireOpenExpo(expo, new Date());
    const profile = await Exhibitor.findById(current.exhibitor).session(
      session,
    );
    if (approving && !profile) rejectWrite(404, "Exhibitor profile not found");
    await lockApplicationExpo(expo, session);
    const recipient = approving
      ? await requireActiveExhibitor(profile, session)
      : profile &&
        (await User.findOne(
          { _id: profile.user, role: roles.EXHIBITOR, isActive: true },
          "name email",
        ).session(session));
    const application = await recordReview(
      current.id,
      req.user.id,
      status,
      approving ? null : req.body.rejectionReason,
      session,
    );
    const allocation =
      approving && application.requestedBooth
        ? await allocateApplicationBooth(expo, application, profile, session)
        : null;
    const notices = await applicationNotice(
      approving ? types.APPLICATION_APPROVED : types.APPLICATION_REJECTED,
      application,
      profile?.user,
      req.user.id,
      session,
    );
    return {
      application,
      notices: [...notices, ...(allocation?.notices || [])],
      live: allocation?.live,
      recipient,
      expo,
      company: profile?.companyName,
    };
  });
  emailApplicant(recipient, reviewedExpo, company, application);
  await publishNotices(req, notices, live, application.expo);
  return res.json({
    success: true,
    message,
    data: {
      application: {
        ...application.toView(),
        reviewedBy: application.reviewedBy.toString(),
      },
    },
  });
}

export function approveApplication(req, res) {
  return reviewApplication(
    req,
    res,
    applicationStatus.APPROVED,
    "Application approved",
  );
}

export function rejectApplication(req, res) {
  return reviewApplication(
    req,
    res,
    applicationStatus.REJECTED,
    "Application rejected",
  );
}
