import { roles } from "../constants/roles.js";
import SupportReply from "../models/SupportReply.js";
import SupportTicket from "../models/SupportTicket.js";
import { publishNotices } from "../services/notificationService.js";
import {
  addReply,
  changeTicket,
  openTicket,
  requireTicket,
  supportQueueScope,
} from "../services/supportService.js";
import { listLayoutRecords, literalSearch } from "../utils/layoutQueries.js";

function send(res, message, data, status = 200) {
  return res.status(status).json({ success: true, message, data });
}

export async function createTicket(req, res) {
  const { ticket, notices } = await openTicket(req.user, req.body);
  await publishNotices(req, notices);
  return send(
    res,
    "Support ticket created",
    { ticket: ticket.toView({ details: true }) },
    201,
  );
}

async function list(req, res, admin) {
  const { expoId, status, priority, category, assignedTo, search } = req.query;
  const scope = admin
    ? await supportQueueScope(req.user.id)
    : { createdBy: req.user.id };
  const filter = { $and: [scope] };
  if (expoId) filter.expo = expoId;
  if (status) filter.status = status;
  if (priority) filter.priority = priority;
  if (category) filter.category = category;
  if (assignedTo) filter.assignedTo = assignedTo;
  const match = literalSearch(search);
  if (match) filter.$or = [{ ticketNumber: match }, { subject: match }];
  const { records, pagination } = await listLayoutRecords(
    SupportTicket,
    filter,
    req.query,
    "totalTickets",
    (query) =>
      query.select("-description -resolutionNote").populate("expo", "title"),
  );
  return send(res, "Support tickets retrieved", {
    tickets: records.map((ticket) => ticket.toView({ admin })),
    pagination,
  });
}

export const getMyTickets = (req, res) => list(req, res, false);
export const getAllTickets = (req, res) => list(req, res, true);

async function details(req, res, admin) {
  const { ticket } = await requireTicket(
    req.user,
    req.params.ticketId,
    admin ? "manager" : "owner",
  );
  await ticket.populate("expo", "title");
  return send(res, "Support ticket retrieved", {
    ticket: ticket.toView({ admin, details: true }),
  });
}

export const getMyTicketDetails = (req, res) => details(req, res, false);
export const getTicketDetails = (req, res) => details(req, res, true);

export async function createReply(req, res) {
  const { reply, notices } = await addReply(
    req.user,
    req.params.ticketId,
    req.body.message,
  );
  await publishNotices(req, notices);
  return send(
    res,
    "Support reply created",
    { reply: reply.toView(req.user.id) },
    201,
  );
}

export async function getTicketReplies(req, res) {
  const { ticket } = await requireTicket(req.user, req.params.ticketId);
  const filter = { ticket: ticket.id };
  const match = literalSearch(req.query.search);
  if (match) filter.message = match;
  const direction = req.query.sort === "newest" ? -1 : 1;
  const query = { ...req.query, limit: req.query.limit ?? 20 };
  const { records, pagination } = await listLayoutRecords(
    SupportReply,
    filter,
    query,
    "totalReplies",
    undefined,
    { createdAt: direction, _id: direction },
  );
  return send(res, "Support replies retrieved", {
    replies: records.map((reply) => reply.toView(req.user.id)),
    pagination,
  });
}

export function ticketAction(action) {
  return async (req, res) => {
    const { ticket, notices } = await changeTicket(
      req.user,
      req.params.ticketId,
      action,
      req.body,
    );
    await publishNotices(req, notices);
    return send(res, "Support ticket updated", {
      ticket: ticket.toView({
        admin: req.user.role === roles.ADMIN,
        details: true,
      }),
    });
  };
}
