import DashboardShortcuts from "../../components/dashboard/DashboardShortcuts.jsx";
import Select from "../../components/common/Select.jsx";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { FiBookmark, FiCalendar, FiCompass, FiClock } from "react-icons/fi";
import DashboardStatCard from "../../components/dashboard/DashboardStatCard.jsx";
import EmptyState from "../../components/common/EmptyState.jsx";
import ErrorState from "../../components/common/ErrorState.jsx";
import Loader from "../../components/common/Loader.jsx";
import PageHeader from "../../components/common/PageHeader.jsx";
import PageMeta from "../../components/common/PageMeta.jsx";
import Pagination from "../../components/common/Pagination.jsx";
import ExpoCard from "../../components/expo/ExpoCard.jsx";
import DiscoveryExpoDetails from "../../components/attendee/discovery/DiscoveryExpoDetails.jsx";
import { getApiError } from "../../services/api.js";
import ThemeTiles from "../../components/expo/ThemeTiles.jsx";
import { FiSearch, FiSliders, FiChevronDown, FiMapPin } from "react-icons/fi";
import {
  getAttendeeDashboard,
  listDiscoverableExpos,
} from "../../services/attendeeDiscoveryService.js";
import { formatDate, formatTime } from "../../utils/dateFormat.js";

const safePage = (value) => Math.max(1, Number.parseInt(value, 10) || 1);
function isoDate(value, end = false) {
  const date = new Date(`${value}T${end ? "23:59:59.999" : "00:00:00.000"}Z`);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

export default function AttendeeDashboardPage() {
  const [params, setParams] = useSearchParams();
  const expoId = params.get("expoId") || "";
  const sessionId = params.get("sessionId") || "";
  const exhibitorId = params.get("exhibitorId") || "";
  const requestedSection = params.get("section");
  let section = "overview";
  if (["exhibitors", "floor", "schedule"].includes(requestedSection))
    section = requestedSection;
  if (sessionId) section = "schedule";
  else if (exhibitorId) section = "exhibitors";
  const discoveryOnly = params.get("view") === "expos";
  const page = safePage(params.get("page"));
  const search = params.get("search") || "";
  const city = params.get("city") || "";
  const timing = params.get("timing") || "";
  const fromDate = params.get("fromDate") || "";
  const toDate = params.get("toDate") || "";
  const sort = params.get("sort") || "startDateAsc";
  const activeFilters = [city, timing, fromDate, toDate].filter(Boolean).length;
  const [dashboard, setDashboard] = useState(null);
  const [dashboardLoading, setDashboardLoading] = useState(true);
  const [dashboardError, setDashboardError] = useState("");
  const [expos, setExpos] = useState(null);
  const [loadedQuery, setLoadedQuery] = useState("");
  const [listError, setListError] = useState("");
  const [dashboardRefresh, setDashboardRefresh] = useState(0);
  const [listRefresh, setListRefresh] = useState(0);
  const queryKey = JSON.stringify([
    page,
    sort,
    search,
    city,
    timing,
    fromDate,
    toDate,
    listRefresh,
  ]);
  const listLoading = queryKey !== loadedQuery;

  function updateParams(fields) {
    const next = new URLSearchParams(params);
    Object.entries(fields).forEach(([key, value]) =>
      value ? next.set(key, String(value)) : next.delete(key),
    );
    if (next.toString() === params.toString()) {
      setListError("");
      return;
    }
    setParams(next);
  }

  useEffect(() => {
    let active = true;
    getAttendeeDashboard()
      .then((result) => {
        if (active) {
          setDashboard(result);
          setDashboardError("");
        }
      })
      .catch((failure) => {
        if (active) setDashboardError(getApiError(failure).message);
      })
      .finally(() => {
        if (active) setDashboardLoading(false);
      });
    return () => {
      active = false;
    };
  }, [dashboardRefresh]);

  useEffect(() => {
    if (expoId) return undefined;
    let active = true;
    listDiscoverableExpos({
      page,
      limit: 9,
      sort,
      ...(search && { search }),
      ...(city && { city }),
      ...(timing && { timing }),
      ...(fromDate && { fromDate: isoDate(fromDate) }),
      ...(toDate && { toDate: isoDate(toDate, true) }),
    })
      .then((result) => {
        if (active) {
          setExpos(result);
          setListError("");
        }
      })
      .catch((failure) => {
        if (active) setListError(getApiError(failure).message);
      })
      .finally(() => {
        if (active) setLoadedQuery(queryKey);
      });
    return () => {
      active = false;
    };
  }, [expoId, page, sort, search, city, timing, fromDate, toDate, queryKey]);

  function submitFilters(event) {
    event.preventDefault();
    const draft = Object.fromEntries(new FormData(event.currentTarget));
    if (draft.fromDate && draft.toDate && draft.fromDate > draft.toDate) {
      setListError("End date must be on or after start date.");
      return;
    }
    updateParams({
      search: draft.search.trim(),
      city: draft.city.trim(),
      fromDate: draft.fromDate,
      toDate: draft.toDate,
      page: "",
    });
  }

  const onChanged = () => {
    setDashboardLoading(true);
    setDashboardRefresh((value) => value + 1);
  };
  const openExpo = (id) =>
    updateParams({
      expoId: id,
      sessionId: "",
      exhibitorId: "",
      section: "overview",
    });
  const backToExpos = () =>
    updateParams({ expoId: "", sessionId: "", exhibitorId: "", section: "" });

  return (
    <div className="min-w-0 space-y-7">
      <PageMeta
        title="Attendee Workspace"
        description="Explore Expos and manage your event participation."
      />
      {expoId ? (
        <DiscoveryExpoDetails
          key={expoId}
          expoId={expoId}
          sessionId={sessionId}
          exhibitorId={exhibitorId}
          section={section}
          onBack={backToExpos}
          onSection={(value) =>
            updateParams({ section: value, sessionId: "", exhibitorId: "" })
          }
          onSession={(id) =>
            updateParams({
              section: "schedule",
              sessionId: id,
              exhibitorId: "",
            })
          }
          onExhibitor={(id) =>
            updateParams({
              section: "exhibitors",
              exhibitorId: id,
              sessionId: "",
            })
          }
          onChanged={onChanged}
        />
      ) : (
        <>
          {!discoveryOnly && (
            <>
              <PageHeader
                title="Your event space"
                description="Your registrations, saved Expos and next sessions in one place."
              />
              {!dashboardLoading && !dashboardError && dashboard && (
                <section
                  className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
                  aria-label="Your participation"
                >
                  <DashboardStatCard
                    label="Registered Expos"
                    value={dashboard.expoRegistrations?.registered}
                    icon={FiCompass}
                    variant="lime"
                    description="Current registrations"
                  />
                  <DashboardStatCard
                    label="Upcoming Expos"
                    value={dashboard.upcomingRegisteredExpos}
                    icon={FiCalendar}
                    variant="mint"
                    description="Your future events"
                  />
                  <DashboardStatCard
                    label="Registered sessions"
                    value={dashboard.sessionRegistrations?.registered}
                    icon={FiClock}
                    variant="blue"
                    description="Across your Expos"
                  />
                  <DashboardStatCard
                    label="Bookmarks"
                    value={dashboard.totalBookmarks}
                    icon={FiBookmark}
                    description="Saved Expos and sessions"
                  />
                </section>
              )}
              <DashboardShortcuts role="attendee" />
              {dashboardLoading ? (
                <Loader label="Loading attendee dashboard" />
              ) : dashboardError ? (
                <ErrorState
                  title="Dashboard unavailable"
                  message={dashboardError}
                  onRetry={onChanged}
                />
              ) : (
                dashboard && (
                  <>
                    <div className="grid gap-4 lg:grid-cols-2">
                      <section className="rounded-[28px] bg-surface p-6">
                        <h2 className="text-xl font-semibold">
                          Your next Expo
                        </h2>
                        {dashboard.nextExpo ? (
                          <>
                            <p className="mt-4 text-lg font-semibold">
                              {dashboard.nextExpo.title}
                            </p>
                            <p className="mt-1 text-sm text-ink-secondary">
                              {formatDate(
                                dashboard.nextExpo.startDate,
                                dashboard.nextExpo.timezone,
                              )}{" "}
                              · {dashboard.nextExpo.city}
                            </p>
                            <button
                              type="button"
                              onClick={() => openExpo(dashboard.nextExpo.id)}
                              className="mt-4 text-sm font-semibold text-accent"
                            >
                              View Expo
                            </button>
                          </>
                        ) : (
                          <p className="mt-4 text-sm text-ink-secondary">
                            No upcoming registered Expo yet. Explore below to
                            find one.
                          </p>
                        )}
                      </section>
                      <section className="rounded-[28px] bg-surface p-6">
                        <h2 className="text-xl font-semibold">
                          Your next session
                        </h2>
                        {dashboard.nextSession ? (
                          <>
                            <p className="mt-4 text-lg font-semibold">
                              {dashboard.nextSession.title}
                            </p>
                            <p className="mt-1 text-sm text-ink-secondary">
                              {formatDate(dashboard.nextSession.startTime)} ·{" "}
                              {formatTime(dashboard.nextSession.startTime)} UTC
                              · {dashboard.nextSession.venue}
                            </p>
                            <Link
                              to={`/attendee?expoId=${dashboard.nextSession.expoId}&sessionId=${dashboard.nextSession.id}`}
                              className="mt-4 inline-block text-sm font-semibold text-accent"
                            >
                              View session
                            </Link>
                          </>
                        ) : (
                          <p className="mt-4 text-sm text-ink-secondary">
                            No upcoming session registration yet.
                          </p>
                        )}
                      </section>
                    </div>
                  </>
                )
              )}
            </>
          )}
          <section
            id="discover-expos"
            className="discovery expo-catalog min-w-0 space-y-3 scroll-mt-6"
            aria-label="Explore Expos"
          >
            <div className="discovery-title flex flex-wrap items-center justify-between gap-2">
              <h1 className="font-semibold tracking-tight">Explore Expos</h1>
              <label className="flex items-center gap-2 text-sm text-ink-secondary">
                Sort by
                <Select
                  compact
                  aria-label="Sort Expos"
                  value={sort}
                  onChange={(event) =>
                    updateParams({ sort: event.target.value, page: "" })
                  }
                >
                  <option value="startDateAsc">Earliest first</option>
                  <option value="startDateDesc">Latest first</option>
                  <option value="newest">Recently added</option>
                  <option value="oldest">Oldest added</option>
                </Select>
              </label>
            </div>
            {discoveryOnly && (
              <ThemeTiles
                expos={expos?.expos || []}
                searchPath="/attendee?view=expos&search="
              />
            )}
            <form
              key={JSON.stringify([search, city, fromDate, toDate, timing])}
              onSubmit={submitFilters}
              aria-label="Filter Expos"
              className="grid min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto]"
            >
              <label className="flex min-h-12 min-w-0 items-center gap-3 rounded-full bg-surface px-5 focus-within:ring-2 focus-within:ring-accent">
                <FiSearch size={20} aria-hidden="true" />
                <input
                  className="min-w-0 flex-1 border-l border-line pl-3 text-sm outline-none!"
                  aria-label="Search Expos"
                  type="search"
                  name="search"
                  placeholder="Search Expos"
                  defaultValue={search}
                />
              </label>
              <details className="group col-span-full row-start-2 min-w-0">
                <summary className="flex min-h-11 w-fit cursor-pointer list-none items-center gap-2 rounded-full bg-surface px-4 text-sm font-semibold hover:bg-hover group-open:bg-action group-open:text-action-text group-open:hover:bg-action [&::-webkit-details-marker]:hidden">
                  <FiSliders aria-hidden="true" />
                  Filters {activeFilters > 0 && "(" + activeFilters + ")"}
                  <FiChevronDown
                    className="group-open:rotate-180"
                    aria-hidden="true"
                  />
                </summary>
                <div className="account-form mt-3 grid gap-4 rounded-[26px] bg-surface p-5 sm:grid-cols-2 lg:grid-cols-4">
                  <label className="min-w-0 space-y-2 text-sm font-semibold">
                    <span className="flex items-center gap-2">
                      <FiMapPin />
                      City
                    </span>
                    <input
                      className="min-h-11 w-full rounded-2xl border border-line bg-app px-3 font-normal"
                      name="city"
                      placeholder="City"
                      defaultValue={city}
                    />
                  </label>
                  <label className="min-w-0 space-y-2 text-sm font-semibold">
                    <span className="flex items-center gap-2">
                      <FiClock />
                      When
                    </span>
                    <Select
                      name="timing"
                      aria-label="Expo timing"
                      defaultValue={timing}
                    >
                      <option value="">Any time</option>
                      <option value="upcoming">Upcoming</option>
                      <option value="ongoing">Ongoing</option>
                    </Select>
                  </label>
                  {["fromDate", "toDate"].map((name, index) => (
                    <label
                      key={name}
                      className="min-w-0 space-y-2 text-sm font-semibold"
                    >
                      <span className="flex items-center gap-2">
                        <FiCalendar />
                        {index ? "To date" : "From date"} (UTC)
                      </span>
                      <input
                        type="date"
                        aria-label={index ? "To date" : "From date"}
                        name={name}
                        defaultValue={index ? toDate : fromDate}
                        className="min-h-11 w-full min-w-0 rounded-2xl border border-line bg-app px-3 font-normal"
                      />
                    </label>
                  ))}
                </div>
              </details>
              <button
                type="submit"
                className="col-start-2 row-start-1 min-h-12 rounded-full bg-action px-4 text-sm font-semibold text-action-text hover:opacity-90"
              >
                Apply filters
              </button>
              {(activeFilters > 0 || search) && (
                <button
                  type="button"
                  className="col-start-2 row-start-2 min-h-11 self-start text-sm font-semibold hover:text-accent sm:col-start-3 sm:row-start-1"
                  onClick={() =>
                    updateParams({
                      search: "",
                      city: "",
                      timing: "",
                      fromDate: "",
                      toDate: "",
                      page: "",
                    })
                  }
                >
                  Reset filters
                </button>
              )}
            </form>
            {listLoading ? (
              <Loader label="Loading Expos" />
            ) : listError ? (
              <ErrorState
                title="Expos unavailable"
                message={listError}
                onRetry={() => setListRefresh((value) => value + 1)}
              />
            ) : !expos?.expos?.length ? (
              <EmptyState
                title="No Expos found"
                description="Try another search, city or date range."
              />
            ) : (
              <>
                <div className="grid min-w-0 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {expos.expos.map((expo) => (
                    <ExpoCard
                      key={expo.id}
                      discovery
                      expo={expo}
                      onOpen={openExpo}
                    />
                  ))}
                </div>
                <Pagination
                  page={page}
                  totalPages={expos.pagination?.totalPages || 0}
                  onPageChange={(value) =>
                    updateParams({ page: value === 1 ? "" : value })
                  }
                />
              </>
            )}
          </section>
        </>
      )}
    </div>
  );
}
