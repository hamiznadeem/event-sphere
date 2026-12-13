import { useExpoTiming } from "../../../hooks/useExpoTiming.js";
import Select from "../../common/Select.jsx";
import { Link } from "react-router-dom";
import { useBoothView } from "../../../hooks/useBoothView.js";
import {
  useExpoLive,
  expoEvents,
  scheduleEvents,
  boothEvents,
} from "../../../hooks/useExpoLive.js";
import { useEffect, useState } from "react";
import { FiArrowLeft, FiMapPin } from "react-icons/fi";
import FloorPlanViewer from "../../booth/FloorPlanViewer.jsx";
import ExhibitorCard from "../../exhibitor/ExhibitorCard.jsx";
import ProductCard from "../../exhibitor/ProductCard.jsx";
import Avatar from "../../common/Avatar.jsx";
import Pagination from "../../common/Pagination.jsx";
import EmptyState from "../../common/EmptyState.jsx";
import ErrorState from "../../common/ErrorState.jsx";
import Loader from "../../common/Loader.jsx";
import Tabs from "../../common/Tabs.jsx";
import ExpoImage from "../../expo/ExpoImage.jsx";
import { expoImageUrl } from "../../../services/adminExpoService.js";
import { getApiError } from "../../../services/api.js";
import {
  getDiscoverableExpo,
  getExpoExhibitor,
  getExpoSchedule,
  getExpoSession,
  getPublishedFloorPlan,
  listExpoExhibitors,
  listPublishedFloorPlans,
} from "../../../services/attendeeDiscoveryService.js";
import {
  formatDate,
  formatTime,
  sessionRange,
} from "../../../utils/dateFormat.js";
import BookmarkButton from "../bookmark/BookmarkButton.jsx";
import {
  ExpoRegistrationAction,
  SessionRegistrationAction,
} from "../registration/index.js";

const liveScheduleEvents = [...expoEvents, ...scheduleEvents];
const liveFloorEvents = [...expoEvents, ...boothEvents];

const sections = [
  { value: "overview", label: "Overview", panelId: "expo-section" },
  { value: "exhibitors", label: "Exhibitors", panelId: "expo-section" },
  { value: "floor", label: "Floor plan", panelId: "expo-section" },
  { value: "schedule", label: "Schedule", panelId: "expo-section" },
];

function Exhibitors({ expoId, selectedId, onExhibitor }) {
  const [data, setData] = useState(null);
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [industry, setIndustry] = useState("");
  const [industryFilter, setIndustryFilter] = useState("");
  const [selected, setSelected] = useState(null);
  const [profileError, setProfileError] = useState(null);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    let active = true;
    listExpoExhibitors(expoId, {
      page,
      limit: 9,
      ...(query && { search: query }),
      ...(industryFilter && { industry: industryFilter }),
    })
      .then((result) => {
        if (active) {
          setData(result);
          setError("");
        }
      })
      .catch((failure) => {
        if (active) setError(getApiError(failure).message);
      });
    return () => {
      active = false;
    };
  }, [expoId, page, query, industryFilter]);

  useEffect(() => {
    if (!selectedId) return undefined;
    let active = true;
    getExpoExhibitor(expoId, selectedId)
      .then((result) => {
        if (active) {
          setSelected(result);
          setProfileError(null);
        }
      })
      .catch((failure) => {
        if (active)
          setProfileError({
            id: selectedId,
            message: getApiError(failure).message,
          });
      });
    return () => {
      active = false;
    };
  }, [expoId, selectedId]);

  return (
    <div className="space-y-5">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (
            page === 1 &&
            query === search.trim() &&
            industryFilter === industry.trim()
          )
            return;
          setData(null);
          setError("");
          setPage(1);
          setQuery(search.trim());
          setIndustryFilter(industry.trim());
        }}
        className="flex flex-wrap gap-2"
      >
        <label className="sr-only" htmlFor="exhibitor-search">
          Search exhibitors
        </label>
        <input
          id="exhibitor-search"
          value={search}
          maxLength={100}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search exhibitors"
          className="min-h-11 flex-1 rounded-full border border-line bg-surface-soft px-5 text-ink"
        />
        <label className="sr-only" htmlFor="exhibitor-industry">
          Industry
        </label>
        <input
          id="exhibitor-industry"
          value={industry}
          maxLength={100}
          onChange={(event) => setIndustry(event.target.value)}
          placeholder="Industry"
          className="min-h-11 min-w-0 flex-1 rounded-full border border-line bg-surface-soft px-5 text-ink"
        />
        <button
          type="submit"
          className="rounded-full bg-action px-5 text-sm font-semibold text-action-text"
        >
          Search
        </button>
      </form>
      {error ? (
        <ErrorState title="Exhibitors unavailable" message={error} />
      ) : !data ? (
        <Loader label="Loading exhibitors" />
      ) : !data.exhibitors.length ? (
        <EmptyState
          title="No exhibitors found"
          description="Try another search or check back later."
        />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {data.exhibitors.map((exhibitor) => (
              <ExhibitorCard
                key={exhibitor.id}
                exhibitor={{ ...exhibitor, logo: expoImageUrl(exhibitor.logo) }}
                onOpen={onExhibitor}
              />
            ))}
          </div>
          <Pagination
            page={page}
            totalPages={data.pagination?.totalPages || 0}
            onPageChange={(next) => {
              setData(null);
              setPage(next);
            }}
          />
        </>
      )}
      {selectedId && (
        <div className="rounded-[28px] border border-line bg-surface-soft p-5">
          <button
            type="button"
            onClick={() => onExhibitor("")}
            className="text-sm font-semibold text-accent"
          >
            Close profile
          </button>
          {profileError?.id === selectedId ? (
            <ErrorState
              title="Exhibitor unavailable"
              message={profileError.message}
            />
          ) : selected?.id !== selectedId ? (
            <Loader label="Loading exhibitor profile" />
          ) : (
            <div className="mt-3 space-y-2">
              <Avatar
                name={selected.companyName}
                src={expoImageUrl(selected.logo)}
              />
              <h3 className="text-xl font-semibold">{selected.companyName}</h3>
              <p className="text-sm text-ink-secondary">
                {selected.industry} · {selected.city}, {selected.country}
              </p>
              <p className="whitespace-pre-wrap text-ink-secondary">
                {selected.companyDescription}
              </p>
              {selected.products?.length > 0 && (
                <div>
                  <h4 className="font-semibold">Products and services</h4>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    {selected.products.map((product) => (
                      <ProductCard
                        key={product.id}
                        product={{
                          ...product,
                          image: expoImageUrl(product.image),
                        }}
                      />
                    ))}
                  </div>
                </div>
              )}
              <div className="flex flex-wrap gap-4 text-sm font-semibold">
                <Link
                  className="action-link"
                  to={`/attendee/messages?start=attendee_exhibitor&expoId=${expoId}&exhibitorId=${selected.id}`}
                >
                  Contact exhibitor
                </Link>
                <Link
                  className="action-link"
                  to={`/attendee/feedback?expoId=${expoId}&feedbackType=exhibitor&exhibitorId=${selected.id}`}
                >
                  Leave feedback
                </Link>
              </div>
              {selected.website && (
                <a
                  href={selected.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block text-sm font-semibold text-accent"
                >
                  Visit website
                </a>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function FloorPlans({ expoId, onExhibitor, revision }) {
  const { record } = useBoothView(expoId);
  const [floors, setFloors] = useState(null);
  const [floorId, setFloorId] = useState("");
  const [floor, setFloor] = useState(null);
  const [selectedId, setSelectedId] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    listPublishedFloorPlans(expoId)
      .then((result) => {
        if (active) {
          setFloors(result);
          setFloorId((current) =>
            result.some((item) => item.id === current)
              ? current
              : result[0]?.id || "",
          );
        }
      })
      .catch((failure) => {
        if (active) setError(getApiError(failure).message);
      });
    return () => {
      active = false;
    };
  }, [expoId, revision]);
  useEffect(() => {
    if (!floorId) return undefined;
    let active = true;
    getPublishedFloorPlan(expoId, floorId)
      .then((result) => {
        if (active) setFloor(result);
      })
      .catch((failure) => {
        if (active) setError(getApiError(failure).message);
      });
    return () => {
      active = false;
    };
  }, [expoId, floorId, revision]);
  if (error)
    return <ErrorState title="Floor plan unavailable" message={error} />;
  if (!floors) return <Loader label="Loading floor plans" />;
  if (!floors.length)
    return (
      <EmptyState
        title="No published floor plans"
        description="The organizer has not published a floor plan yet."
      />
    );
  return (
    <div className="min-w-0 space-y-4">
      <label htmlFor="floor-choice" className="text-sm font-semibold">
        Hall or floor
      </label>
      <Select
        id="floor-choice"
        value={floorId}
        onChange={(event) => {
          setFloor(null);
          setFloorId(event.target.value);
          setSelectedId("");
        }}
        className="mt-2"
      >
        {floors.map((item) => (
          <option value={item.id} key={item.id}>
            {item.name} · {item.hallName}
          </option>
        ))}
      </Select>
      {floor ? (
        <FloorPlanViewer
          floor={{
            ...floor.floorPlan,
            backgroundImage: expoImageUrl(floor.floorPlan.backgroundImage),
          }}
          booths={floor.booths}
          selected={selectedId}
          onSelect={(id) => {
            if (!floor.booths.some((booth) => booth.id === id)) return;
            setSelectedId(id);
            record(id);
          }}
          onExhibitor={onExhibitor}
        />
      ) : (
        <Loader label="Loading floor map" />
      )}
    </div>
  );
}

function Schedule({
  expoId,
  sessionId,
  onSession,
  timezone,
  onChanged,
  revision,
}) {
  const [schedule, setSchedule] = useState(null);
  const [session, setSession] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    getExpoSchedule(expoId)
      .then((result) => {
        if (active) setSchedule(result);
      })
      .catch((failure) => {
        if (active) setError(getApiError(failure).message);
      });
    return () => {
      active = false;
    };
  }, [expoId, revision]);
  useEffect(() => {
    if (!sessionId) return undefined;
    let active = true;
    getExpoSession(expoId, sessionId)
      .then((result) => {
        if (active) setSession(result);
      })
      .catch((failure) => {
        if (active) setError(getApiError(failure).message);
      });
    return () => {
      active = false;
    };
  }, [expoId, sessionId, revision]);
  if (error) return <ErrorState title="Schedule unavailable" message={error} />;
  if (!schedule) return <Loader label="Loading Expo schedule" />;
  return (
    <div className="space-y-5">
      {sessionId && (
        <div className="rounded-[28px] bg-surface-soft p-5">
          {!session || session.id !== sessionId ? (
            <Loader label="Loading session details" />
          ) : (
            <div className="space-y-3">
              <button
                type="button"
                onClick={() => onSession("")}
                className="text-sm font-semibold text-accent"
              >
                Back to all sessions
              </button>
              <h3 className="text-2xl font-semibold">{session.title}</h3>
              <p className="text-sm text-ink-secondary">
                {formatDate(session.startTime, timezone)} ·{" "}
                {sessionRange(session, timezone)} · {session.venue}
              </p>
              <p className="whitespace-pre-wrap text-ink-secondary">
                {session.description}
              </p>
              {session.speakers?.length > 0 && (
                <p className="text-sm">
                  Speakers:{" "}
                  {session.speakers.map((speaker) => speaker.name).join(", ")}
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                <Link
                  className="action-link"
                  to={`/attendee/feedback?expoId=${expoId}&feedbackType=session&sessionId=${session.id}`}
                >
                  Leave feedback
                </Link>
                <SessionRegistrationAction
                  expoId={expoId}
                  sessionId={session.id}
                  onChanged={onChanged}
                />
                <BookmarkButton
                  bookmarkType="session"
                  expoId={expoId}
                  sessionId={session.id}
                  onChanged={onChanged}
                />
              </div>
            </div>
          )}
        </div>
      )}
      {!schedule.schedule?.length ? (
        <EmptyState
          title="No published sessions"
          description="The schedule will appear when the organizer publishes sessions."
        />
      ) : (
        schedule.schedule.map((day) => (
          <section key={day.date}>
            <h3 className="mb-3 text-lg font-semibold">
              {formatDate(`${day.date}T12:00:00Z`, "UTC")}
            </h3>
            <div className="space-y-2">
              {day.sessions.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSession(item.id)}
                  className="flex w-full flex-wrap items-center justify-between gap-2 rounded-2xl border border-line bg-surface-soft p-4 text-left hover:bg-hover"
                >
                  <span className="font-semibold">{item.title}</span>
                  <span className="text-sm text-ink-secondary">
                    {formatTime(item.startTime, timezone)} · {item.venue}
                  </span>
                </button>
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}

export default function DiscoveryExpoDetails({
  expoId,
  sessionId,
  exhibitorId,
  section,
  onBack,
  onSection,
  onSession,
  onExhibitor,
  onChanged,
}) {
  const [expo, setExpo] = useState(null);
  const timing = useExpoTiming(expo);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const events =
    section === "floor"
      ? liveFloorEvents
      : section === "schedule"
        ? liveScheduleEvents
        : expoEvents;
  useExpoLive(expoId, () => setRevision((value) => value + 1), { events });
  useEffect(() => {
    let active = true;
    getDiscoverableExpo(expoId)
      .then((result) => {
        if (active) {
          setExpo(result);
          setError("");
        }
      })
      .catch((failure) => {
        if (active) setError(getApiError(failure).message);
      });
    return () => {
      active = false;
    };
  }, [expoId, revision]);
  if (error)
    return (
      <ErrorState
        title="Expo unavailable"
        message={error}
        action={
          <button type="button" onClick={onBack}>
            Back to discovery
          </button>
        }
      />
    );
  if (!expo) return <Loader label="Loading Expo details" />;
  return (
    <div className="space-y-6">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 rounded-full bg-surface px-4 py-2 text-sm font-semibold hover:bg-hover"
      >
        <FiArrowLeft aria-hidden="true" /> All Expos
      </button>
      <section className="overflow-hidden rounded-[32px] bg-surface p-3 sm:p-5">
        <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr] lg:items-center">
          <ExpoImage
            src={expoImageUrl(expo.bannerImage)}
            alt={expo.title}
            priority
          />
          <div className="p-3 sm:p-5">
            <p className="text-sm font-semibold uppercase tracking-wider text-accent">
              {timing === "closed" ? "upcoming" : timing} Expo
            </p>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
              {expo.title}
            </h1>
            <p className="mt-3 text-ink-secondary">
              {formatDate(expo.startDate, expo.timezone)} –{" "}
              {formatDate(expo.endDate, expo.timezone)}
            </p>
            <p className="mt-2 flex items-center gap-2 text-ink-secondary">
              <FiMapPin aria-hidden="true" />
              {expo.venue}, {expo.city}, {expo.country}
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <ExpoRegistrationAction
                timing={timing}
                expoId={expoId}
                expoTitle={expo.title}
                onChanged={onChanged}
              />
              <BookmarkButton
                bookmarkType="expo"
                expoId={expoId}
                onChanged={onChanged}
              />
            </div>
          </div>
        </div>
      </section>
      <div className="min-w-0 rounded-[28px] bg-surface p-5 sm:p-7">
        <Tabs
          items={sections}
          value={section}
          onChange={onSection}
          label="Expo details"
        />
        <div id="expo-section" role="tabpanel" className="min-w-0 pt-6">
          {section === "overview" && (
            <div className="space-y-3">
              <h2 className="text-xl font-semibold">About this Expo</h2>
              <Link
                className="action-link"
                to={`/attendee/feedback?expoId=${expoId}&feedbackType=expo`}
              >
                Leave Expo feedback
              </Link>
              <p className="whitespace-pre-wrap text-ink-secondary">
                {expo.description}
              </p>
              {expo.theme && (
                <p className="text-sm text-ink-secondary">
                  Theme: {expo.theme}
                </p>
              )}
              {expo.address && (
                <p className="text-sm text-ink-secondary">
                  Address: {expo.address}
                </p>
              )}
            </div>
          )}
          {section === "exhibitors" && (
            <Exhibitors
              expoId={expoId}
              selectedId={exhibitorId}
              onExhibitor={onExhibitor}
            />
          )}
          {section === "floor" && (
            <FloorPlans
              expoId={expoId}
              onExhibitor={onExhibitor}
              revision={revision}
            />
          )}
          {section === "schedule" && (
            <Schedule
              expoId={expoId}
              sessionId={sessionId}
              onSession={onSession}
              timezone={expo.timezone}
              revision={revision}
              onChanged={onChanged}
            />
          )}
        </div>
      </div>
    </div>
  );
}
