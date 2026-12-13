import { viewRetentionDays } from "../models/AnalyticsEvent.js";
import Expo from "../models/Expo.js";
import { analyticsReports } from "../services/analyticsService.js";
import {
  recordBoothView,
  setAnalyticsConsent,
} from "../services/analyticsTracking.js";
import { rejectWrite } from "../services/applicationWrites.js";
import {
  exhibitorExpoAnalytics,
  expoSummary,
} from "../services/dashboardService.js";
import { addSessionRatings } from "../services/feedbackSupportAnalytics.js";
import { reportWindow } from "../utils/analyticsDates.js";
import { exportMetrics } from "../utils/reportExport.js";

function send(res, message, data, status = 200) {
  return res.status(status).json({ success: true, message, data });
}

async function readReport(req, reportType) {
  const expo = await Expo.findOne({
    _id: req.params.expoId,
    createdBy: req.user.id,
  }).select("title status startDate endDate timezone attendeeCapacity");
  if (!expo) rejectWrite(404, "Expo analytics not found");
  const now = new Date();
  const period = reportWindow(req.query, expo.timezone ?? "UTC", now);
  const sort = req.query.sort ?? "registered";
  const limit = Number(req.query.limit ?? 10);
  const metrics = await analyticsReports[reportType](expo, period, {
    now,
    sort,
    limit,
  });
  if (reportType === "sessions") await addSessionRatings(expo, metrics);
  if (reportType === "overview")
    await addSessionRatings(expo, metrics.sessions);
  return { expo: expoSummary(expo), period, generatedAt: now, ...metrics };
}

export function getExpoAnalytics(reportType) {
  return async (req, res) =>
    send(res, "Expo analytics retrieved", await readReport(req, reportType));
}

export async function getOwnExpoAnalytics(req, res) {
  const expo = await Expo.findById(req.params.expoId).select(
    "title status startDate endDate timezone",
  );
  if (!expo) rejectWrite(404, "Expo participation not found");
  const now = new Date();
  const period = reportWindow(req.query, expo.timezone ?? "UTC", now);
  const metrics = await exhibitorExpoAnalytics(req.user, expo, period, now);
  return send(res, "Your Expo analytics retrieved", {
    expo: expoSummary(expo),
    period,
    ...metrics,
  });
}

export async function exportExpoReport(req, res) {
  const { reportType } = req.query;
  if (req.query.sort && !["overview", "sessions"].includes(reportType))
    rejectWrite(400, "Sort applies to Session rankings");
  if (
    req.query.limit &&
    !["overview", "sessions", "booth-traffic"].includes(reportType)
  )
    rejectWrite(400, "Limit applies to Session and booth rankings");
  const report = await readReport(req, reportType);
  res.attachment("eventsphere-" + reportType + "-" + report.expo.id + ".csv");
  return res.type("text/csv").send(exportMetrics(report));
}

export function getAnalyticsConsent(req, res) {
  return send(res, "Analytics consent retrieved", {
    allowed: req.user.analyticsConsent === true,
    retentionDays: viewRetentionDays,
  });
}

export async function updateAnalyticsConsent(req, res) {
  const { allowed } = req.body;
  const exposures = await setAnalyticsConsent(req.user, allowed);
  if (exposures.length) await req.app.locals.analytics?.changed(exposures);
  return send(res, "Analytics consent saved", {
    allowed,
    retentionDays: viewRetentionDays,
  });
}

export async function trackAnalyticsEvent(req, res) {
  const created = await recordBoothView(req.user, req.body);
  if (created)
    await req.app.locals.analytics?.changed([req.body.expoId.toLowerCase()]);
  return send(
    res,
    created
      ? "Digital booth view recorded"
      : "Digital booth view already recorded",
    { recorded: created },
    created ? 201 : 200,
  );
}
