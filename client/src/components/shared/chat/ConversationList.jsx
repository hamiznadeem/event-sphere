import { FiInbox, FiArrowRight } from "react-icons/fi";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Avatar from "../../common/Avatar.jsx";
import EmptyState from "../../common/EmptyState.jsx";
import ErrorState from "../../common/ErrorState.jsx";
import Loader from "../../common/Loader.jsx";
import Pagination from "../../common/Pagination.jsx";
import SearchInput from "../../common/SearchInput.jsx";
import Button from "../../common/Button.jsx";
import { formatDate, formatTime } from "../../../utils/dateFormat.js";
import api, { getApiError } from "../../../services/api.js";
import {
  getChatUnreadCount,
  listConversations,
} from "../../../services/chatService.js";

export const participantName = (person) =>
  person?.name || "Unavailable participant";

export function participantImage(person) {
  if (!person?.profileImage?.startsWith("/uploads/")) return undefined;
  return new URL(person.profileImage, api.defaults.baseURL).href;
}

export default function ConversationList({
  basePath,
  selected,
  revision,
  wide = false,
  attendee = false,
}) {
  const [draft, setDraft] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [counts, setCounts] = useState(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const requestKey = `${page}:${search}`;

  useEffect(() => {
    let current = true;
    listConversations({ page, limit: 12, ...(search && { search }) })
      .then((data) => {
        if (current) {
          setResult({ ...data, requestKey });
          setError("");
        }
      })
      .catch((failure) => {
        if (current) setError(getApiError(failure).message);
      });
    return () => {
      current = false;
    };
  }, [page, search, requestKey, revision, retry]);

  useEffect(() => {
    let current = true;
    getChatUnreadCount()
      .then((data) => {
        if (current) setCounts(data);
      })
      .catch(() => {
        if (current) setCounts(null);
      });
    return () => {
      current = false;
    };
  }, [revision, retry]);

  function submitSearch(value) {
    setError("");
    setSearch(value.trim());
    setPage(1);
  }

  return (
    <section
      className={`flex min-w-0 flex-col gap-4 rounded-[28px] bg-surface p-4 sm:p-5 ${wide ? "" : "lg:h-[max(29rem,calc(100dvh-16rem))]"}`}
      aria-label="Conversations"
    >
      <div
        className={
          wide
            ? "grid items-center gap-4 border-b border-line pb-5 md:grid-cols-[1fr_minmax(18rem,45%)]"
            : "contents"
        }
      >
        <div className="flex items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[var(--tile-mint)] text-[var(--tile-text)]">
            <FiInbox size={21} aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-xl font-semibold tracking-tight">
              Conversations
            </h2>
            {counts?.unreadConversations > 0 && (
              <p className="text-sm text-ink-secondary" role="status">
                {counts.unreadConversations} unread{" "}
                {counts.unreadConversations === 1
                  ? "conversation"
                  : "conversations"}
              </p>
            )}
          </div>
        </div>
        <form
          className="flex items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            submitSearch(draft);
          }}
        >
          <div className="min-w-0 flex-1">
            <SearchInput
              id="chat-conversation-search"
              visibleLabel
              placeholder="Name or Expo"
              label="Search conversations"
              maxLength={100}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onClear={() => {
                setDraft("");
                submitSearch("");
              }}
            />
          </div>
          <Button
            type="submit"
            aria-label="Search"
            className="size-11 shrink-0 rounded-full! px-0!"
          >
            <FiArrowRight size={19} aria-hidden="true" />
          </Button>
        </form>
      </div>
      {error ? (
        <ErrorState
          title="Conversations unavailable"
          message={error}
          onRetry={() => setRetry((value) => value + 1)}
        />
      ) : result?.requestKey !== requestKey ? (
        <Loader label="Loading conversations" />
      ) : !result.conversations.length ? (
        <EmptyState
          action={
            attendee &&
            !search && (
              <Link
                className="inline-flex min-h-11 items-center rounded-full bg-action px-5 text-sm font-semibold text-action-text"
                to="/attendee?view=expos"
              >
                Explore Expos
              </Link>
            )
          }
          title={search ? "No matching conversations" : "No conversations yet"}
          description={
            search
              ? "Search by participant name or Expo title."
              : attendee
                ? "Open an exhibitor profile from an Expo to start a conversation."
                : wide
                  ? "Messages from exhibitors will appear here."
                  : "Start an eligible conversation from an Expo, exhibitor or application."
          }
        />
      ) : (
        <ul
          className={
            wide
              ? "divide-y divide-line"
              : "min-h-0 space-y-1 lg:flex-1 lg:overflow-y-auto lg:pr-1"
          }
        >
          {result.conversations.map((conversation) => {
            const name = participantName(conversation.otherParticipant);
            const active = conversation.id === selected;
            const preview = conversation.lastMessage?.content;
            return (
              <li key={conversation.id}>
                <Link
                  to={`${basePath}/${conversation.id}`}
                  aria-current={active ? "page" : undefined}
                  className={`flex min-w-0 items-start gap-3 rounded-[20px] ${wide ? "py-5 sm:px-3 lg:items-center" : "px-2.5 py-3.5"} ${active ? "bg-surface-soft" : "hover:bg-hover"}`}
                >
                  <div className="shrink-0 [&>span]:bg-[var(--tile-blue)]! [&>span]:text-[var(--tile-text)]!">
                    <Avatar
                      name={name}
                      src={participantImage(conversation.otherParticipant)}
                    />
                  </div>
                  <div
                    className={
                      wide
                        ? "grid min-w-0 flex-1 gap-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)_auto] lg:items-center lg:gap-6"
                        : "min-w-0 flex-1 space-y-1"
                    }
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="truncate font-semibold">{name}</p>
                        {conversation.unreadCount > 0 && (
                          <span
                            aria-label={`${conversation.unreadCount} unread messages`}
                            className="shrink-0 rounded-full bg-[var(--tile-lime)] px-2 py-0.5 text-xs font-semibold text-[var(--tile-text)]"
                          >
                            {conversation.unreadCount}
                          </span>
                        )}
                      </div>
                      <p
                        className={
                          wide
                            ? "text-sm text-ink-secondary wrap-anywhere"
                            : "truncate text-xs text-ink-secondary"
                        }
                      >
                        {conversation.expo?.title || "Expo unavailable"}
                      </p>
                    </div>
                    <p
                      className={`text-sm ${wide ? "line-clamp-2 wrap-anywhere" : "truncate"} ${conversation.unreadCount ? "font-semibold" : "text-ink-secondary"}`}
                    >
                      {preview || "No messages yet"}
                    </p>
                    {conversation.lastMessageAt && (
                      <time
                        dateTime={conversation.lastMessageAt}
                        className="block text-xs text-ink-muted"
                      >
                        {formatDate(conversation.lastMessageAt)}
                        {wide && (
                          <span className="ml-2 lg:ml-0 lg:mt-1 lg:block lg:text-right">
                            {formatTime(conversation.lastMessageAt)} UTC
                          </span>
                        )}
                      </time>
                    )}
                  </div>
                  {wide && (
                    <span className="hidden size-10 shrink-0 place-items-center rounded-full bg-surface-soft lg:grid">
                      <FiArrowRight aria-hidden="true" />
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      <Pagination
        page={page}
        totalPages={
          result?.requestKey === requestKey ? result.pagination.totalPages : 0
        }
        onPageChange={setPage}
      />
    </section>
  );
}
