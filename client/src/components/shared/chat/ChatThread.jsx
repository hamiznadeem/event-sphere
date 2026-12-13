import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { FiArrowLeft, FiSend, FiCalendar } from "react-icons/fi";
import { useRealtime } from "../../../context/RealtimeContext.jsx";
import { allExpoEvents, useExpoLive } from "../../../hooks/useExpoLive.js";
import {
  chatError,
  chatSocketRequest,
  confirmMessagesRead,
  getConversation,
  listMessages,
  persistChatMessage,
} from "../../../services/chatService.js";
import { formatDate, formatTime } from "../../../utils/dateFormat.js";
import Avatar from "../../common/Avatar.jsx";
import Button from "../../common/Button.jsx";
import EmptyState from "../../common/EmptyState.jsx";
import ErrorState from "../../common/ErrorState.jsx";
import Loader from "../../common/Loader.jsx";
import Textarea from "../../common/Textarea.jsx";
import { participantImage, participantName } from "./ConversationList.jsx";
import { applyReceipt, mergeMessages } from "./messageState.js";

const pageSize = 30;
const maxCharacters = 2000;
const notify = (socket, event, conversationId) => {
  if (socket?.connected)
    void chatSocketRequest(socket, event, { conversationId }).catch(() => {});
};

export default function ChatThread({
  id,
  basePath,
  showInboxLink = false,
  attendee = false,
  userId,
  onActivity,
  onSessionExpired,
}) {
  const { socket, connected, connectionVersion } = useRealtime();
  const [conversation, setConversation] = useState(null);
  const [messages, setMessages] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [initialError, setInitialError] = useState("");
  const [messageError, setMessageError] = useState("");
  const [retry, setRetry] = useState(0);
  const [olderLoading, setOlderLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [draft, setDraft] = useState("");
  const [presence, setPresence] = useState(null);
  const [typing, setTyping] = useState(null);
  const [visible, setVisible] = useState(
    () => document.visibilityState !== "hidden",
  );
  const active = useRef(false);
  const joined = useRef(false);
  const draftAttempt = useRef(null);
  const lastRead = useRef(null);
  const readPending = useRef(false);
  const receipt = useRef(null);
  const updateGeneration = useRef(0);
  const historyBuffer = useRef(null);
  const typingSince = useRef(0);
  const stopTimer = useRef(null);
  const history = useRef(null);
  const initialScroll = useRef(true);
  const canSend = conversation?.canSendMessages === true;
  const [blocked, setBlocked] = useState(false);
  const writable = canSend && !blocked;
  const verifySession = useEffectEvent(onSessionExpired);
  useExpoLive(conversation?.expo?.id, () => setRetry((value) => value + 1), {
    events: allExpoEvents,
  });

  useEffect(() => {
    active.current = true;
    const onVisibility = () =>
      setVisible(document.visibilityState !== "hidden");
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      active.current = false;
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  useEffect(() => {
    if (!/^[0-9a-f]{24}$/i.test(id)) return;
    let current = true;
    updateGeneration.current++;
    const buffer = [];
    historyBuffer.current = buffer;
    Promise.all([
      getConversation(id),
      listMessages(id, { page: 1, limit: pageSize }),
    ])
      .then(([detail, result]) => {
        if (!current) return;
        setConversation(detail.conversation);
        setBlocked(false);
        setInitialError("");
        // Replace the recent page after reconnect and merge events that
        // arrived during the fetch. This needs no client/server clock match.
        const merged = mergeMessages(result.messages, buffer);
        setMessages(
          receipt.current ? applyReceipt(merged, receipt.current) : merged,
        );
        setPagination(result.pagination);
      })
      .catch((failure) => {
        if (current) setInitialError(chatError(failure));
      })
      .finally(() => {
        if (historyBuffer.current === buffer) historyBuffer.current = null;
      });
    return () => {
      current = false;
      if (historyBuffer.current === buffer) historyBuffer.current = null;
    };
  }, [id, connectionVersion, retry]);

  useEffect(() => {
    if (!socket) return;
    const messageArrived = (message) => {
      if (message.conversation !== id) return;
      historyBuffer.current?.push(message);
      setMessages((previous) => mergeMessages(previous, [message]));
    };
    const readArrived = (data) => {
      if (data.conversationId !== id) return;
      receipt.current = data;
      setMessages((previous) => applyReceipt(previous, data));
    };
    const updateTyping = (data, started) => {
      if (data.conversationId === id && data.userId !== userId)
        setTyping({ connectionVersion, started });
    };
    const typingStarted = (data) => updateTyping(data, true);
    const typingStopped = (data) => updateTyping(data, false);
    const updatePresence = (data) => {
      if (data.conversationId === id && data.userId !== userId)
        setPresence({ connectionVersion, online: data.online });
    };
    socket.on("message:new", messageArrived);
    socket.on("message:read", readArrived);
    socket.on("typing:started", typingStarted);
    socket.on("typing:stopped", typingStopped);
    socket.on("presence:updated", updatePresence);
    return () => {
      socket.off("message:new", messageArrived);
      socket.off("message:read", readArrived);
      socket.off("typing:started", typingStarted);
      socket.off("typing:stopped", typingStopped);
      socket.off("presence:updated", updatePresence);
    };
  }, [socket, id, userId, connectionVersion]);

  useEffect(() => {
    if (!socket || !connected || !writable) return;
    let current = true;
    let attempted = false;
    // Defer until after StrictMode can replay setup and cleanup.
    const timer = setTimeout(() => {
      attempted = true;
      chatSocketRequest(socket, "conversation:join", { conversationId: id })
        .then((data) => {
          if (!current) {
            notify(socket, "conversation:leave", id);
            return;
          }
          joined.current = true;
          setPresence({ connectionVersion, online: data.online });
        })
        .catch((failure) => {
          if (!current) return;
          if (failure.chatStatus === 403) setBlocked(true);
          if (failure.chatStatus === 401) verifySession();
        });
    }, 0);
    return () => {
      current = false;
      clearTimeout(timer);
      clearTimeout(stopTimer.current);
      typingSince.current = 0;
      if (joined.current && attempted) notify(socket, "conversation:leave", id);
      joined.current = false;
    };
  }, [socket, connected, connectionVersion, writable, id]);

  const latestUnread = messages.findLast(
    (item) => item.sender !== userId && !item.readAt,
  )?.id;
  useEffect(() => {
    if (
      !visible ||
      !writable ||
      !latestUnread ||
      readPending.current ||
      lastRead.current === latestUnread
    )
      return;
    const timer = setTimeout(async () => {
      lastRead.current = latestUnread;
      readPending.current = true;
      try {
        const data = await confirmMessagesRead(socket, id, latestUnread);
        if (active.current) {
          receipt.current = data;
          setMessages((previous) => applyReceipt(previous, data));
          onActivity();
        }
      } catch (failure) {
        if (!active.current) return;
        if (failure.chatStatus === 401) verifySession();
        if ((failure.chatStatus ?? failure.response?.status) === 403)
          setBlocked(true);
      } finally {
        readPending.current = false;
      }
    }, 2100);
    return () => clearTimeout(timer);
  }, [
    visible,
    writable,
    latestUnread,
    socket,
    id,
    onActivity,
    connectionVersion,
  ]);

  const latestMessage = messages.at(-1)?.id;
  useEffect(() => {
    const region = history.current;
    if (!region || !latestMessage) return;
    if (
      initialScroll.current ||
      region.scrollHeight - region.scrollTop - region.clientHeight < 150
    ) {
      region.scrollTop = region.scrollHeight;
      initialScroll.current = false;
    }
  }, [latestMessage]);

  function stopTyping() {
    clearTimeout(stopTimer.current);
    if (typingSince.current) notify(socket, "typing:stop", id);
    typingSince.current = 0;
  }

  function changeDraft(event) {
    setDraft(event.target.value);
    if (!event.target.value.trim()) stopTyping();
    else if (joined.current && socket?.connected) {
      const now = Date.now();
      if (now - typingSince.current > 3500) {
        typingSince.current = now;
        notify(socket, "typing:start", id);
      }
      clearTimeout(stopTimer.current);
      stopTimer.current = setTimeout(stopTyping, 2100);
    }
  }

  async function send(event) {
    event.preventDefault();
    const content = draft.trim();
    if (!writable || sending || !content || [...content].length > maxCharacters)
      return;
    const clientMessageId =
      draftAttempt.current?.content === content
        ? draftAttempt.current.clientMessageId
        : crypto.randomUUID();
    const body = { content, clientMessageId };
    draftAttempt.current = body;
    setSending(true);
    setMessageError("");
    stopTyping();
    try {
      const result = await persistChatMessage(socket, id, body);
      if (active.current) {
        setDraft("");
        draftAttempt.current = null;
        historyBuffer.current?.push(result.message);
        setMessages((previous) => mergeMessages(previous, [result.message]));
        onActivity();
      }
    } catch (failure) {
      if (!active.current) return;
      if (failure.chatStatus === 401) onSessionExpired();
      if ((failure.chatStatus ?? failure.response?.status) === 403)
        setBlocked(true);
      setMessageError(chatError(failure));
    } finally {
      if (active.current) setSending(false);
    }
  }

  async function loadOlder() {
    if (!pagination || olderLoading) return;
    const generation = updateGeneration.current;
    setOlderLoading(true);
    setMessageError("");
    try {
      const result = await listMessages(id, {
        page: pagination.currentPage + 1,
        limit: pageSize,
      });
      if (active.current && generation === updateGeneration.current) {
        const region = history.current;
        const previousHeight = region?.scrollHeight;
        setMessages((previous) => {
          const joinedMessages = mergeMessages(previous, result.messages);
          return receipt.current
            ? applyReceipt(joinedMessages, receipt.current)
            : joinedMessages;
        });
        setPagination(result.pagination);
        if (region)
          requestAnimationFrame(() => {
            region.scrollTop += region.scrollHeight - previousHeight;
          });
      }
    } catch (failure) {
      if (active.current && generation === updateGeneration.current)
        setMessageError(chatError(failure));
    } finally {
      if (active.current) setOlderLoading(false);
    }
  }

  const invalid = !/^[0-9a-f]{24}$/i.test(id);
  const name = participantName(conversation?.otherParticipant);
  const length = [...draft.trim()].length;
  const online =
    presence?.connectionVersion === connectionVersion ? presence.online : null;
  const partnerTyping =
    typing?.connectionVersion === connectionVersion && typing.started;

  return (
    <section
      className="flex min-h-96 min-w-0 flex-col rounded-[28px] bg-surface p-4 sm:p-6 lg:min-h-[max(29rem,calc(100dvh-16rem))]"
      aria-label="Message thread"
    >
      <Link
        to={basePath}
        className={`mb-4 inline-flex self-start min-h-10 items-center gap-2 rounded-full bg-surface-soft px-3 text-sm font-semibold hover:bg-hover ${showInboxLink ? "" : "lg:hidden"}`}
      >
        <FiArrowLeft aria-hidden="true" /> Conversations
      </Link>
      {invalid || initialError ? (
        <ErrorState
          title="Conversation unavailable"
          message={invalid ? "The conversation link is invalid." : initialError}
          onRetry={invalid ? undefined : () => setRetry((value) => value + 1)}
        />
      ) : !conversation ? (
        <Loader label="Loading conversation" />
      ) : (
        <>
          <header
            className={`flex items-center gap-3 border-b border-line pb-4 ${attendee ? "flex-wrap [&>div:nth-child(2)]:basis-28" : ""}`}
          >
            <div className="shrink-0 [&>span]:bg-[var(--tile-blue)]! [&>span]:text-[var(--tile-text)]!">
              <Avatar
                name={name}
                src={participantImage(conversation.otherParticipant)}
              />
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="break-words text-xl font-semibold">{name}</h2>
              <p
                className={
                  attendee
                    ? "mt-1 inline-flex max-w-full items-center gap-1.5 rounded-2xl bg-[var(--tile-mint)] px-3 py-1 text-xs font-medium wrap-anywhere text-[var(--tile-text)]"
                    : "break-words text-sm text-ink-secondary"
                }
              >
                {attendee && (
                  <FiCalendar className="shrink-0" aria-hidden="true" />
                )}
                {conversation.expo?.title || "Expo unavailable"}
              </p>
            </div>
            {connected && online !== null && writable && (
              <span
                role="status"
                className={`rounded-full px-2.5 py-1 text-xs font-semibold ${online ? "bg-success-soft text-success" : "bg-surface-soft text-ink-secondary"}`}
              >
                {online ? "Online" : "Offline"}
              </span>
            )}
          </header>
          {!connected && (
            <p className="mt-3 text-sm text-ink-secondary">
              Live updates are unavailable. Messages can still be sent while the
              service is reachable.
            </p>
          )}
          <div
            ref={history}
            className="my-4 min-h-52 flex-auto basis-[31dvh] space-y-4 overflow-y-auto pr-2 lg:basis-[max(13rem,calc(100dvh-35rem))]"
            tabIndex={0}
            aria-label="Message history"
          >
            {pagination && pagination.currentPage < pagination.totalPages && (
              <div className="text-center">
                <Button
                  size="sm"
                  variant="outline"
                  loading={olderLoading}
                  onClick={loadOlder}
                >
                  Load older messages
                </Button>
              </div>
            )}
            {!messages.length ? (
              <EmptyState
                title="No messages yet"
                description={writable ? "Write a message to begin." : undefined}
              />
            ) : (
              <ol role="log" aria-label="Messages" className="space-y-3">
                {messages.map((message) => {
                  const own = message.sender === userId;
                  return (
                    <li
                      key={message.id}
                      className={`flex flex-col ${own ? "items-end" : "items-start"}`}
                    >
                      <span className="sr-only">{own ? "You" : name}</span>
                      <p
                        className={`max-w-[88%] sm:max-w-[78%] whitespace-pre-wrap wrap-anywhere rounded-[20px] px-4 py-3 text-sm leading-relaxed ${own ? "bg-accent-soft rounded-br-md" : "bg-surface-soft rounded-bl-md"}`}
                      >
                        {message.content}
                      </p>
                      <p className="mt-1 text-xs text-ink-muted">
                        <time dateTime={message.createdAt}>
                          {formatDate(message.createdAt)}{" "}
                          {formatTime(message.createdAt)} UTC
                        </time>
                        {own && message.readAt && <span> · Read</span>}
                      </p>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
          {connected && partnerTyping && writable && (
            <p role="status" className="mb-3 text-sm text-ink-secondary">
              {name} is typing…
            </p>
          )}
          {messageError && (
            <div className="mb-3">
              <ErrorState
                title="Chat action was not completed"
                message={messageError}
              />
            </div>
          )}
          {writable ? (
            <form
              onSubmit={send}
              className="space-y-2 rounded-[24px] border border-line bg-surface-soft p-3 focus-within:border-control-line"
            >
              <label htmlFor="chat-draft" className="sr-only">
                Message
              </label>
              <Textarea
                id="chat-draft"
                rows={2}
                value={draft}
                disabled={sending}
                onChange={changeDraft}
                onBlur={stopTyping}
                placeholder="Write a message"
                aria-describedby="chat-draft-count"
                aria-invalid={length > maxCharacters || undefined}
                className="resize-y rounded-2xl! border-transparent! bg-transparent! px-2! text-sm"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  id="chat-draft-count"
                  className={`text-xs ${length > maxCharacters ? "text-error" : "text-ink-muted"}`}
                >
                  {length}/{maxCharacters}
                </span>
                <Button
                  type="submit"
                  aria-label="Send message"
                  className="rounded-full! max-sm:px-3!"
                  loading={sending}
                  disabled={!length || length > maxCharacters}
                  trailingIcon={<FiSend aria-hidden="true" />}
                >
                  Send<span className="max-sm:sr-only"> message</span>
                </Button>
              </div>
            </form>
          ) : (
            <p className="rounded-2xl bg-surface-soft p-4 text-sm text-ink-secondary">
              This conversation is read-only. Its message history is still
              available.
            </p>
          )}
        </>
      )}
    </section>
  );
}
