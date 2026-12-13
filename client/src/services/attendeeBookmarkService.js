import api from "./api.js";

export async function listMyBookmarks(params = {}) {
  const response = await api.get("/bookmarks/my", { params });
  return response.data.data;
}

export async function getBookmarkStatus(target) {
  const response = await api.get("/bookmarks/status", { params: target });
  return response.data.data;
}

export async function createBookmark(target) {
  const response = await api.post("/bookmarks", target);
  return response.data.data.bookmark;
}

export async function removeBookmark(bookmarkId) {
  const response = await api.delete(`/bookmarks/${bookmarkId}`);
  return response.data.data;
}
