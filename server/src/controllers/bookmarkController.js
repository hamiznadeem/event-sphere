import Bookmark from "../models/Bookmark.js";
import Expo, { publicExpoFilter } from "../models/Expo.js";
import Session, { publicSessionFilter } from "../models/Session.js";
import {
  applicationTransaction,
  rejectWrite,
} from "../services/applicationWrites.js";
import { lockAttendee } from "../services/eventRegistrationWrites.js";
import { listLayoutRecords, literalSearch } from "../utils/layoutQueries.js";

function bookmarkFilter(attendee, { bookmarkType, expoId, sessionId }) {
  return { attendee, bookmarkType, expo: expoId, session: sessionId ?? null };
}

function bookmarkView(record, expo, session) {
  const available = Boolean(
    expo && (record.bookmarkType === "expo" || session),
  );
  const view = {
    id: record.id,
    bookmarkType: record.bookmarkType,
    expoId: String(record.expo?._id ?? record.expo),
    sessionId: record.session ? String(record.session._id) : null,
    createdAt: record.createdAt,
    available,
  };
  if (!available) return view;
  view.expo = {
    id: expo.id,
    title: expo.title,
    venue: expo.venue,
    startDate: expo.startDate,
    endDate: expo.endDate,
    bannerImage: expo.bannerImage ?? null,
  };
  if (session) {
    view.session = {
      id: session.id,
      title: session.title,
      sessionType: session.sessionType,
      venue: session.venue,
      startTime: session.startTime,
      endTime: session.endTime,
      speakers: session.speakers
        .filter((speaker) => speaker.isActive)
        .map((speaker) => speaker.toPublic()),
    };
  }
  return view;
}

export async function createBookmark(req, res) {
  const filter = bookmarkFilter(req.user.id, req.body);
  let bookmark;
  try {
    bookmark = await applicationTransaction(async (dbSession) => {
      const now = new Date();
      const expo = await Expo.findOne({
        _id: filter.expo,
        ...publicExpoFilter(now),
      }).session(dbSession);
      if (!expo) rejectWrite(404, "Expo not found");
      // Expo and Session publication changes write the same Expo record.
      await Expo.updateOne(
        { _id: expo.id },
        { $inc: { __v: 1 } },
        { session: dbSession, timestamps: false },
      );
      let session;
      if (filter.session) {
        session = await Session.findOne({
          _id: filter.session,
          expo: expo.id,
          ...publicSessionFilter(now),
        })
          .session(dbSession)
          .populate(
            "speakers",
            "name designation organization biography expertise profileImage website linkedin isActive",
          );
        if (!session) rejectWrite(404, "Session not found in this expo");
      }
      await lockAttendee(req.user, dbSession);
      const [created] = await Bookmark.create([filter], { session: dbSession });
      return bookmarkView(created, expo, session);
    });
  } catch (error) {
    if (error.code === 11000)
      rejectWrite(409, "This resource is already bookmarked");
    throw error;
  }
  await req.app.locals.analytics?.changed([bookmark.expoId]);
  return res.status(201).json({
    success: true,
    message: "Bookmark created",
    data: { bookmark },
  });
}

export async function getMyBookmarks(req, res) {
  const now = new Date();
  const { expoId, bookmarkType, search } = req.query;
  const filter = { attendee: req.user.id };
  if (expoId) filter.expo = expoId;
  if (bookmarkType) filter.bookmarkType = bookmarkType;
  const match = literalSearch(search);
  if (match) {
    const expos = await Expo.distinct("_id", publicExpoFilter(now));
    const [namedExpos, sessions] = await Promise.all([
      Expo.distinct("_id", { _id: { $in: expos }, title: match }),
      Session.distinct("_id", {
        expo: { $in: expos },
        ...publicSessionFilter(now),
        title: match,
      }),
    ]);
    filter.$or = [
      { bookmarkType: "expo", expo: { $in: namedExpos } },
      { session: { $in: sessions } },
    ];
  }

  const { records, pagination } = await listLayoutRecords(
    Bookmark,
    filter,
    req.query,
    "totalBookmarks",
  );
  // Batch the page's resources, keeping the original IDs even if a resource is hidden or deleted.
  const [expos, sessions] = await Promise.all([
    Expo.find({
      _id: { $in: records.map((record) => record.expo) },
      ...publicExpoFilter(now),
    }).select("title venue startDate endDate bannerImage"),
    Session.find({
      _id: { $in: records.map((record) => record.session).filter(Boolean) },
      ...publicSessionFilter(now),
    })
      .select("expo title sessionType venue startTime endTime speakers")
      .populate(
        "speakers",
        "name designation organization biography expertise profileImage website linkedin isActive",
      ),
  ]);
  const expoById = new Map(expos.map((expo) => [expo.id, expo]));
  const sessionById = new Map(sessions.map((session) => [session.id, session]));
  return res.json({
    success: true,
    message: "Bookmarks retrieved",
    data: {
      bookmarks: records.map((record) => {
        const expo = expoById.get(String(record.expo));
        const session = sessionById.get(String(record.session));
        return bookmarkView(
          record,
          expo,
          session?.expo.equals(record.expo) ? session : null,
        );
      }),
      pagination,
    },
  });
}

export async function getBookmarkStatus(req, res) {
  const bookmark = await Bookmark.exists(
    bookmarkFilter(req.user.id, req.query),
  );
  return res.json({
    success: true,
    message: "Bookmark status retrieved",
    data: {
      isBookmarked: Boolean(bookmark),
      bookmarkId: bookmark?._id.toString() ?? null,
    },
  });
}

export async function deleteBookmark(req, res) {
  const deleted = await Bookmark.findOneAndDelete({
    _id: req.params.bookmarkId,
    attendee: req.user.id,
  });
  if (!deleted) rejectWrite(404, "Bookmark not found");
  await req.app.locals.analytics?.changed([deleted.expo]);
  return res.json({ success: true, message: "Bookmark removed", data: {} });
}
