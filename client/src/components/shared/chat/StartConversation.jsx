import { FiArrowLeft, FiMessageCircle } from "react-icons/fi";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import Button from "../../common/Button.jsx";
import EmptyState from "../../common/EmptyState.jsx";
import ErrorState from "../../common/ErrorState.jsx";
import Loader from "../../common/Loader.jsx";
import {
  createConversation,
  getChatNeighbors,
} from "../../../services/chatService.js";
import { getApiError } from "../../../services/api.js";

const allowedTypes = {
  attendee: ["attendee_exhibitor"],
  exhibitor: ["exhibitor_organizer", "exhibitor_exhibitor"],
  admin: ["exhibitor_organizer"],
};
const id = /^[0-9a-f]{24}$/i;

export default function StartConversation({
  basePath,
  role,
  type,
  expoId,
  exhibitorId,
  onCreated,
}) {
  const [neighbors, setNeighbors] = useState(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [retry, setRetry] = useState(0);
  const mounted = useRef(false);
  const valid = allowedTypes[role]?.includes(type) && id.test(expoId);
  const listNeighbors = valid && type === "exhibitor_exhibitor" && !exhibitorId;
  const organizer =
    valid && role === "exhibitor" && type === "exhibitor_organizer";
  const validTarget = organizer ? !exhibitorId : id.test(exhibitorId);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    if (!listNeighbors) return;
    let current = true;
    getChatNeighbors(expoId)
      .then((result) => {
        if (current) {
          setNeighbors(result.neighbors);
          setError("");
        }
      })
      .catch((failure) => {
        if (current) setError(getApiError(failure).message);
      });
    return () => {
      current = false;
    };
  }, [expoId, listNeighbors, retry]);

  async function start(target) {
    if (pending) return;
    setPending(true);
    setError("");
    try {
      const { conversation } = await createConversation({
        conversationType: type,
        expoId,
        ...(target && { exhibitorId: target }),
      });
      if (mounted.current) onCreated(conversation.id);
    } catch (failure) {
      if (mounted.current) setError(getApiError(failure).message);
    } finally {
      if (mounted.current) setPending(false);
    }
  }

  return (
    <section className="min-w-0 space-y-5 rounded-[28px] bg-surface p-5 sm:p-6 [&_button]:rounded-full">
      <h2 className="flex items-center gap-3 text-xl font-semibold tracking-tight">
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[var(--tile-blue)] text-[var(--tile-text)]">
          <FiMessageCircle aria-hidden="true" />
        </span>
        {listNeighbors ? "Neighboring exhibitors" : "Start a conversation"}
      </h2>
      <Link
        to={basePath}
        className="inline-flex min-h-10 items-center gap-2 rounded-full bg-surface-soft px-4 text-sm font-semibold hover:bg-hover"
      >
        <FiArrowLeft aria-hidden="true" /> Back to messages
      </Link>
      {!valid || (!listNeighbors && !validTarget) ? (
        <ErrorState
          title="Conversation unavailable"
          message="Open a conversation from an eligible Expo, exhibitor or application."
        />
      ) : listNeighbors ? (
        <>
          {error && (
            <ErrorState
              title="Neighboring exhibitors unavailable"
              message={error}
              onRetry={
                neighbors ? undefined : () => setRetry((value) => value + 1)
              }
            />
          )}
          {!neighbors && !error ? (
            <Loader label="Loading neighboring exhibitors" />
          ) : neighbors?.length === 0 ? (
            <EmptyState
              title="No neighboring exhibitors"
              description="Eligible neighbors share an edge with your booth on the same published floor plan."
            />
          ) : (
            neighbors && (
              <ul className="space-y-3">
                {neighbors.map((neighbor) => (
                  <li
                    key={neighbor.exhibitorId}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-surface-soft p-4"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold break-words">
                        {neighbor.companyName}
                      </p>
                      <p className="text-sm text-ink-secondary">
                        {neighbor.floorPlanName} · {neighbor.boothNumber}
                      </p>
                    </div>
                    {neighbor.conversationId ? (
                      <Link
                        to={`${basePath}/${neighbor.conversationId}`}
                        className="action-link"
                      >
                        Open conversation
                      </Link>
                    ) : (
                      <Button
                        disabled={pending}
                        onClick={() => start(neighbor.exhibitorId)}
                      >
                        Start conversation
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            )
          )}
        </>
      ) : (
        <>
          <p className="text-ink-secondary">
            Open a conversation with{" "}
            {organizer ? "this Expo’s organizer" : "this exhibitor"}.
          </p>
          {error && (
            <ErrorState title="Conversation unavailable" message={error} />
          )}
          <Button loading={pending} onClick={() => start(exhibitorId)}>
            Start conversation
          </Button>
        </>
      )}
    </section>
  );
}
