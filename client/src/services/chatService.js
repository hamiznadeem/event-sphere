import api, { getApiError } from "./api.js";

const route = "/conversations";
const payload = (response) => response.data.data;

export const listConversations = (params) =>
  api.get(`${route}/my`, { params }).then(payload);
export const getConversation = (id) => api.get(`${route}/${id}`).then(payload);
export const getChatUnreadCount = () =>
  api.get(`${route}/unread-count`).then(payload);
export const createConversation = (body) => api.post(route, body).then(payload);
export const listMessages = (id, params) =>
  api.get(`${route}/${id}/messages`, { params }).then(payload);
export const sendMessage = (id, body) =>
  api.post(`${route}/${id}/messages`, body).then(payload);
export const readMessages = (id, lastReadMessageId) =>
  api.patch(`${route}/${id}/read`, { lastReadMessageId }).then(payload);
export const getChatNeighbors = (expoId) =>
  api.get(`/expos/${expoId}/my-neighbors`).then(payload);

export async function chatSocketRequest(socket, event, body) {
  let result;
  try {
    result = await socket.timeout(4500).emitWithAck(event, body);
  } catch {
    throw new Error("The live connection did not confirm this action.");
  }
  if (result?.success) return result.data;
  const error = new Error(
    result?.message || "The chat action could not be completed.",
  );
  error.chatStatus = result?.status;
  throw error;
}

export const chatError = (error) =>
  error.chatStatus ? error.message : getApiError(error).message;

export async function persistChatMessage(socket, conversationId, body) {
  if (socket?.connected) {
    try {
      return await chatSocketRequest(socket, "message:send", {
        conversationId,
        ...body,
      });
    } catch (failure) {
      // A lost acknowledgement is ambiguous. The same UUID makes the REST
      // retry return the original message if the socket already saved it.
      if (failure.chatStatus) throw failure;
    }
  }
  return sendMessage(conversationId, body);
}

export async function confirmMessagesRead(
  socket,
  conversationId,
  lastReadMessageId,
) {
  if (socket?.connected) {
    try {
      return await chatSocketRequest(socket, "message:read", {
        conversationId,
        lastReadMessageId,
      });
    } catch (failure) {
      if (failure.chatStatus) throw failure;
    }
  }
  return readMessages(conversationId, lastReadMessageId);
}
