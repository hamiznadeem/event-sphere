import FormField from "../../common/FormField.jsx";
import { FiBookmark, FiGrid } from "react-icons/fi";
import SearchInput from "../../common/SearchInput.jsx";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Button from "../../common/Button.jsx";
import ConfirmDialog from "../../common/ConfirmDialog.jsx";
import EmptyState from "../../common/EmptyState.jsx";
import ErrorState from "../../common/ErrorState.jsx";
import Loader from "../../common/Loader.jsx";
import Pagination from "../../common/Pagination.jsx";
import Select from "../../common/Select.jsx";
import SessionRegistrationAction from "../registration/SessionRegistrationAction.jsx";
import { getApiError } from "../../../services/api.js";
import {
  listMyBookmarks,
  removeBookmark,
} from "../../../services/attendeeBookmarkService.js";
import { formatDate, sessionRange } from "../../../utils/dateFormat.js";

export default function BookmarksPanel({ expos }) {
  const [expoId, setExpoId] = useState("");
  const [bookmarkType, setBookmarkType] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [retry, setRetry] = useState(0);
  const [selected, setSelected] = useState(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let active = true;
    listMyBookmarks({
      page,
      limit: 10,
      sort: "newest",
      ...(expoId ? { expoId } : {}),
      ...(bookmarkType ? { bookmarkType } : {}),
      ...(search.trim() ? { search: search.trim() } : {}),
    })
      .then((value) => {
        if (active) {
          setResult(value);
          setError("");
        }
      })
      .catch((failure) => {
        if (active) setError(getApiError(failure).message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [page, expoId, bookmarkType, search, retry]);

  function changeFilter(setter, value) {
    setPage(1);
    setLoading(true);
    setter(value);
  }

  async function handleRemove() {
    if (!selected) return;
    setPending(true);
    setError("");
    try {
      await removeBookmark(selected.id);
      setNotice("Bookmark removed.");
      setSelected(null);
      setLoading(true);
      setRetry((value) => value + 1);
    } catch (failure) {
      setError(getApiError(failure).message);
      setSelected(null);
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="space-y-5" aria-label="Saved Expos and sessions">
      <div className="min-w-0 rounded-[28px] bg-surface p-4 sm:p-6 wrap-anywhere">
        <div className="account-form grid gap-4 md:grid-cols-3">
          <FormField label="Expo" id="agenda-expo" labelIcon={FiGrid}>
            <Select
              className="rounded-full!"
              value={expoId}
              onChange={(event) => changeFilter(setExpoId, event.target.value)}
              options={[{ value: "", label: "All Expos" }, ...expos]}
            />
          </FormField>
          <FormField
            label="Saved type"
            id="agenda-saved-type"
            labelIcon={FiBookmark}
          >
            <Select
              className="rounded-full!"
              value={bookmarkType}
              onChange={(event) =>
                changeFilter(setBookmarkType, event.target.value)
              }
              options={[
                { value: "", label: "Expos and sessions" },
                { value: "expo", label: "Expos" },
                { value: "session", label: "Sessions" },
              ]}
            />
          </FormField>
          <SearchInput
            id="saved-search"
            label="Search visible titles"
            visibleLabel
            placeholder="Search saved items"
            value={search}
            onChange={(event) => changeFilter(setSearch, event.target.value)}
            onClear={() => changeFilter(setSearch, "")}
          />
        </div>
        <p className="mt-4 text-sm text-ink-secondary">
          Saving a session does not register you for it. Hidden or removed
          resources remain private and can still be unsaved.
        </p>
      </div>
      {notice && (
        <p
          role="status"
          className="rounded-2xl bg-success-soft px-4 py-3 text-sm text-success"
        >
          {notice}
        </p>
      )}
      {loading ? (
        <Loader label="Loading bookmarks" />
      ) : error ? (
        <ErrorState
          message={error}
          onRetry={() => {
            setLoading(true);
            setRetry((value) => value + 1);
          }}
        />
      ) : result?.bookmarks?.length ? (
        <>
          <div className="grid gap-3 lg:grid-cols-2">
            {result.bookmarks.map((bookmark) => {
              const isSession = bookmark.bookmarkType === "session";
              const session = bookmark.available ? bookmark.session : null;
              const expo = bookmark.available ? bookmark.expo : null;
              const link = `/attendee?expoId=${encodeURIComponent(bookmark.expoId)}${isSession ? `&sessionId=${encodeURIComponent(bookmark.sessionId)}` : ""}`;
              return (
                <article
                  key={bookmark.id}
                  className="min-w-0 rounded-[28px] bg-surface p-4 sm:p-6 wrap-anywhere"
                >
                  <p
                    className={`inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm font-semibold text-[var(--tile-text)] ${isSession ? "bg-[var(--tile-lavender)]" : "bg-[var(--tile-blue)]"}`}
                  >
                    <FiBookmark aria-hidden="true" />
                    Saved {bookmark.bookmarkType}
                  </p>
                  <h3 className="mt-4 text-xl tracking-tight font-semibold text-ink">
                    {bookmark.available
                      ? session?.title || expo?.title
                      : "No longer available"}
                  </h3>
                  {bookmark.available ? (
                    <>
                      {isSession && (
                        <p className="mt-1 text-sm text-ink-secondary">
                          {expo?.title}
                        </p>
                      )}
                      {session?.startTime ? (
                        <p className="mt-2 text-sm text-ink-secondary">
                          {formatDate(session.startTime)} ·{" "}
                          {sessionRange(session, "UTC")} UTC
                        </p>
                      ) : null}
                      {!isSession && expo?.startDate ? (
                        <p className="mt-2 text-sm text-ink-secondary">
                          Starts {formatDate(expo.startDate)}
                        </p>
                      ) : null}
                    </>
                  ) : (
                    <p className="mt-2 text-sm text-ink-secondary">
                      This saved item is hidden or removed. Its details are
                      unavailable.
                    </p>
                  )}
                  <div className="mt-5 flex flex-wrap items-center gap-3">
                    {bookmark.available && (
                      <Link
                        className="inline-flex min-h-10 items-center rounded-full bg-action px-4 text-sm font-semibold text-action-text hover:opacity-90"
                        to={link}
                      >
                        View {bookmark.bookmarkType}
                      </Link>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      className="rounded-full! min-h-10!"
                      onClick={() => setSelected(bookmark)}
                    >
                      Remove bookmark
                    </Button>
                  </div>
                  {bookmark.available && isSession && (
                    <div className="mt-4">
                      <SessionRegistrationAction
                        expoId={bookmark.expoId}
                        sessionId={bookmark.sessionId}
                      />
                    </div>
                  )}
                </article>
              );
            })}
          </div>
          <Pagination
            page={result.pagination?.currentPage || page}
            totalPages={result.pagination?.totalPages || 0}
            onPageChange={(value) => {
              setPage(value);
              setLoading(true);
            }}
          />
        </>
      ) : (
        <EmptyState
          title="No saved items found"
          description="Save a published Expo or session while browsing, or adjust your filters."
        />
      )}
      <ConfirmDialog
        open={Boolean(selected)}
        title="Remove bookmark?"
        description="This item will be removed from your saved list. This does not affect any Expo or session registration."
        confirmLabel="Remove bookmark"
        destructive
        pending={pending}
        onCancel={() => setSelected(null)}
        onConfirm={handleRemove}
      />
    </section>
  );
}
