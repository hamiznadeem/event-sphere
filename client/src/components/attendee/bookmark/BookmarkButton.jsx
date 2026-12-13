import { useEffect, useState } from "react";
import { FiBookmark } from "react-icons/fi";
import Button from "../../common/Button.jsx";
import { getApiError } from "../../../services/api.js";
import {
  createBookmark,
  getBookmarkStatus,
  removeBookmark,
} from "../../../services/attendeeBookmarkService.js";

// The backend only accepts Expo and Session bookmark targets.
export default function BookmarkButton(props) {
  const { bookmarkType, expoId, sessionId } = props;
  if (!expoId || !["expo", "session"].includes(bookmarkType)) return null;
  if (bookmarkType === "session" && !sessionId) return null;
  return (
    <BookmarkControl
      key={`${bookmarkType}:${expoId}:${sessionId}`}
      {...props}
    />
  );
}

function BookmarkControl({
  bookmarkType,
  expoId,
  sessionId,
  className = "",
  onChanged,
}) {
  const [status, setStatus] = useState(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let active = true;
    const target = {
      bookmarkType,
      expoId,
      ...(bookmarkType === "session" ? { sessionId } : {}),
    };
    getBookmarkStatus(target)
      .then((value) => {
        if (active) {
          setStatus(value);
          setError("");
        }
      })
      .catch((failure) => {
        if (active) setError(getApiError(failure).message);
      });
    return () => {
      active = false;
    };
  }, [bookmarkType, expoId, sessionId]);

  const target = {
    bookmarkType,
    expoId,
    ...(bookmarkType === "session" ? { sessionId } : {}),
  };
  const label = `${status?.isBookmarked ? "Remove" : "Save"} ${bookmarkType}`;

  async function handleClick() {
    if (!status || pending) return;
    setPending(true);
    setError("");
    try {
      if (status?.isBookmarked) {
        await removeBookmark(status.bookmarkId);
        setStatus({ isBookmarked: false, bookmarkId: null });
      } else {
        const created = await createBookmark(target);
        setStatus({ isBookmarked: true, bookmarkId: created.id });
      }
      onChanged?.();
    } catch (failure) {
      setError(getApiError(failure).message);
      // A duplicate or stale state must be reconciled from the server.
      try {
        setStatus(await getBookmarkStatus(target));
      } catch {
        // Keep the actionable error from the write request.
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <div className={className}>
      <Button
        variant="outline"
        size="sm"
        leadingIcon={<FiBookmark aria-hidden="true" />}
        loading={pending}
        disabled={!status || pending}
        aria-pressed={Boolean(status?.isBookmarked)}
        onClick={handleClick}
      >
        {label}
      </Button>
      {error && (
        <p role="alert" className="mt-1 text-xs text-error">
          {error}
        </p>
      )}
    </div>
  );
}
