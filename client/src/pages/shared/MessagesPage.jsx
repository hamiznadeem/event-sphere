import { useCallback, useEffect, useRef, useState } from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { FiBell, FiMessageSquare, FiArrowUpRight } from "react-icons/fi";
import ChatThread from "../../components/shared/chat/ChatThread.jsx";
import ConversationList from "../../components/shared/chat/ConversationList.jsx";
import StartConversation from "../../components/shared/chat/StartConversation.jsx";
import PageHeader from "../../components/common/PageHeader.jsx";
import PageMeta from "../../components/common/PageMeta.jsx";
import EmptyState from "../../components/common/EmptyState.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { useRealtime } from "../../context/RealtimeContext.jsx";

export default function MessagesPage() {
  const { user, clearSession } = useAuth();
  const { socket, connectionVersion } = useRealtime();
  const { conversationId } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const basePath = `/${user.role}/messages`;
  const start = !conversationId && params.get("start");
  const isAdmin = user.role === "admin";
  const isAttendee = user.role === "attendee";
  const wideInbox = (isAdmin || isAttendee) && !conversationId && !start;
  const expoId = params.get("expoId") || "";
  const exhibitorId = params.get("exhibitorId") || "";
  const timer = useRef(null);
  const [revision, setRevision] = useState(0);
  const refreshInbox = useCallback(() => {
    if (timer.current) return;
    timer.current = setTimeout(() => {
      timer.current = null;
      setRevision((value) => value + 1);
    }, 300);
  }, []);

  useEffect(() => {
    socket?.on("conversation:updated", refreshInbox);
    return () => {
      socket?.off("conversation:updated", refreshInbox);
      clearTimeout(timer.current);
      timer.current = null;
    };
  }, [socket, refreshInbox]);

  function openNew(id) {
    refreshInbox();
    navigate(`${basePath}/${id}`, { replace: true });
  }

  return (
    <div className="space-y-6">
      <PageMeta
        title="Messages"
        description="Messages and conversations about your Expos."
      />
      <PageHeader
        title="Messages"
        description={
          isAdmin
            ? "Exhibitor conversations across your Expos."
            : isAttendee
              ? "Your conversations with Expo exhibitors."
              : "Conversations with your Expo contacts."
        }
        action={
          wideInbox && (
            <Link
              to={`/${user.role}/notifications`}
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-surface px-5 text-sm font-semibold hover:bg-hover"
            >
              <FiBell aria-hidden="true" /> Notifications
            </Link>
          )
        }
      />
      <div
        className={
          wideInbox
            ? "min-w-0"
            : "grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(19rem,1fr)_minmax(0,1.95fr)]"
        }
      >
        <div
          className={
            conversationId || start ? "hidden min-w-0 lg:block" : "min-w-0"
          }
        >
          <ConversationList
            wide={wideInbox}
            attendee={isAttendee}
            basePath={basePath}
            selected={conversationId}
            revision={`${connectionVersion}:${revision}`}
          />
        </div>
        {conversationId ? (
          <ChatThread
            showInboxLink={isAdmin || isAttendee}
            attendee={isAttendee}
            key={conversationId}
            id={conversationId}
            userId={user.id}
            basePath={basePath}
            onActivity={refreshInbox}
            onSessionExpired={clearSession}
          />
        ) : start ? (
          <StartConversation
            key={`${start}:${expoId}:${exhibitorId}`}
            basePath={basePath}
            role={user.role}
            type={start}
            expoId={expoId}
            exhibitorId={exhibitorId}
            onCreated={openNew}
          />
        ) : wideInbox ? null : (
          <div className="hidden min-w-0 lg:grid lg:min-h-[max(29rem,calc(100dvh-16rem))] lg:place-items-center lg:rounded-[28px] lg:bg-surface [&>div]:border-0">
            <EmptyState
              icon={
                <span className="grid size-16 place-items-center rounded-full bg-[var(--tile-blue)] text-[var(--tile-text)]">
                  <FiMessageSquare size={28} />
                </span>
              }
              title="Select a conversation"
              description={
                user.role === "exhibitor"
                  ? "Choose a chat from your inbox or contact an Expo organizer from your applications."
                  : "Open a conversation to see its messages."
              }
              action={
                user.role === "exhibitor" && (
                  <Link
                    to="/exhibitor/applications?view=mine"
                    className="inline-flex min-h-11 items-center gap-2 rounded-full bg-action px-5 text-sm font-semibold text-action-text hover:opacity-90"
                  >
                    View applications <FiArrowUpRight aria-hidden="true" />
                  </Link>
                )
              }
            />
          </div>
        )}
      </div>
    </div>
  );
}
