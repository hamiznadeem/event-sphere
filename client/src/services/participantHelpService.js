import api from "./api.js";
import { supportApi } from "./adminModerationService.js";
import {
  listMyEventRegistrations,
  listMySessionRegistrations,
} from "./attendeeRegistrationService.js";
import { listDiscoverableExpos } from "./attendeeDiscoveryService.js";
import { participationApi } from "./exhibitorParticipationService.js";

const data = (response) => response.data.data;
const feedbackPath = (id) => "/feedback/my/" + id;
const ownedTicketPath = "/support/tickets/my";

export const ownFeedbackApi = {
  list: (params) => api.get("/feedback/my", { params }).then(data),
  detail: (id) => api.get(feedbackPath(id)).then((r) => data(r).feedback),
  eligibility: (params) =>
    api.get("/feedback/eligibility", { params }).then(data),
  summary: (params) => api.get("/feedback/summary", { params }).then(data),
  create: (body) => api.post("/feedback", body).then((r) => data(r).feedback),
  edit: (id, body) =>
    api.patch(feedbackPath(id), body).then((r) => data(r).feedback),
  withdraw: (id) =>
    api.patch(feedbackPath(id) + "/withdraw", {}).then((r) => data(r).feedback),
};

export const ownSupportApi = {
  list: (params) => api.get(ownedTicketPath, { params }).then(data),
  detail: (id) =>
    api.get(ownedTicketPath + "/" + id).then((r) => data(r).ticket),
  create: (body) =>
    api.post("/support/tickets", body).then((r) => data(r).ticket),
  replies: supportApi.replies,
  reply: supportApi.reply,
  reopen: supportApi.reopen,
  close: supportApi.close,
};

export async function expoChoices({ role, page, purpose, publicOnly }) {
  const query = { page, limit: 20 };
  if (role === "exhibitor") {
    const result = await participationApi.listApplications({
      ...query,
      ...(purpose === "feedback" && { status: "approved" }),
    });
    return {
      records: result.applications.map((row) => ({
        id: row.expo,
        title: row.expoDetails?.title ?? "Expo from my applications",
        exhibitorId: row.exhibitor,
        endDate: row.expoDetails?.endDate,
      })),
      pagination: result.pagination,
    };
  }
  if (publicOnly) {
    const result = await listDiscoverableExpos(query);
    return { records: result.expos, pagination: result.pagination };
  }
  const result = await listMyEventRegistrations({
    ...query,
    ...(purpose === "feedback" && { status: "registered" }),
  });
  return {
    records: result.registrations.map((row) => ({
      id: row.expo,
      title: row.expoDetails?.title ?? "Expo from my registrations",
      endDate: row.expoDetails?.endDate,
    })),
    pagination: result.pagination,
  };
}

export async function sessionChoices(expoId, page) {
  const result = await listMySessionRegistrations({
    expoId,
    page,
    limit: 20,
    status: "registered",
    timing: "ended",
  });
  return {
    records: result.registrations.map((row) => ({
      id: row.session,
      title: row.sessionDetails?.title ?? "Session from my registrations",
    })),
    pagination: result.pagination,
  };
}
