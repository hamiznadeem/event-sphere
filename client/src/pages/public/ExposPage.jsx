import { useEffect, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import {
  FiSliders,
  FiChevronDown,
  FiMapPin,
  FiClock,
  FiCalendar,
  FiRefreshCcw,
} from "react-icons/fi";
import PageMeta from "../../components/common/PageMeta.jsx";
import FormField from "../../components/common/FormField.jsx";
import Select from "../../components/common/Select.jsx";
import Input from "../../components/common/Input.jsx";

import ErrorState from "../../components/common/ErrorState.jsx";
import Pagination from "../../components/common/Pagination.jsx";
import ExpoGrid from "../../components/expo/ExpoGrid.jsx";
import ThemeTiles from "../../components/expo/ThemeTiles.jsx";
import { CatalogState } from "../../components/expo/PublicStates.jsx";
import { listDiscoverableExpos } from "../../services/attendeeDiscoveryService.js";
import { usePublicResource } from "../../hooks/usePublicResource.js";

const sortOptions = [
  { value: "startDateAsc", label: "Date: earliest first" },
  { value: "startDateDesc", label: "Date: latest first" },
  { value: "newest", label: "Recently added" },
  { value: "oldest", label: "Oldest added" },
];

function readDate(value) {
  if (
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/.test(
      value || "",
    ) &&
    Number.isFinite(Date.parse(value))
  ) {
    return value;
  }
  return "";
}

export default function ExposPage() {
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  useEffect(() => {
    if (location.hash === "#filters") {
      document.getElementById("filters").open = true;
      document.getElementById("city")?.focus();
    }
  }, [location]);
  const search = (params.get("search") || "").slice(0, 100);
  const city = (params.get("city") || "").slice(0, 100);
  const textFilters = JSON.stringify([search.trim(), city.trim()]);
  const [settledTextFilters, setSettledTextFilters] = useState(textFilters);
  useEffect(() => {
    if (settledTextFilters === textFilters) return;
    const timer = setTimeout(() => setSettledTextFilters(textFilters), 250);
    return () => clearTimeout(timer);
  }, [settledTextFilters, textFilters]);

  const timing = ["upcoming", "ongoing"].includes(params.get("timing"))
    ? params.get("timing")
    : "";
  const sort = sortOptions.some(({ value }) => value === params.get("sort"))
    ? params.get("sort")
    : "startDateAsc";
  const fromDate = readDate(params.get("fromDate"));
  const toDate = readDate(params.get("toDate"));
  const invalidRange =
    fromDate && toDate && Date.parse(fromDate) > Date.parse(toDate);
  const requestedPage = Number(params.get("page"));
  const page =
    Number.isSafeInteger(requestedPage) &&
    requestedPage >= 1 &&
    requestedPage <= Math.floor(Number.MAX_SAFE_INTEGER / 100)
      ? requestedPage
      : 1;
  const filters = {
    page,
    limit: 6,
    sort,
    ...(search.trim() && { search: search.trim() }),
    ...(city.trim() && { city: city.trim() }),
    ...(timing && { timing }),
    ...(fromDate && { fromDate }),
    ...(toDate && { toDate }),
  };
  const waitingForInput = settledTextFilters !== textFilters;
  const key = invalidRange || waitingForInput ? null : JSON.stringify(filters);
  const result = usePublicResource(key, () => listDiscoverableExpos(filters));
  const data = result.data;
  // Keep category shortcuts stable while the result page or filters change.
  const themes = usePublicResource("catalog-themes", () =>
    listDiscoverableExpos({ limit: 24, sort: "startDateAsc" }),
  );
  const update = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== "page") next.delete("page");
    setParams(next, { replace: key === "search" || key === "city" });
  };
  const activeCount = [city.trim(), timing, fromDate, toDate].filter(
    Boolean,
  ).length;
  return (
    <div className="expo-catalog space-y-3">
      <PageMeta
        title="Explore expos"
        description="Search published expos by title, theme, venue, city and dates."
      />
      <div className="discovery-title flex flex-wrap items-center justify-between gap-2">
        <h1 className="font-semibold tracking-tight">
          Find your next experience
        </h1>
        <label
          htmlFor="sort"
          className="flex items-center gap-2 text-sm text-ink-muted"
        >
          Sort by
          <Select
            id="sort"
            compact
            value={sort}
            options={sortOptions}
            onChange={(event) => update("sort", event.target.value)}
          />
        </label>
      </div>
      <ThemeTiles expos={themes.data?.expos ?? data?.expos ?? []} />
      <div className="grid grid-cols-[auto_1fr] items-center gap-x-3">
        <details
          id="filters"
          className="group col-span-full row-start-1 min-w-0"
        >
          <summary className="flex min-h-11 w-fit cursor-pointer list-none items-center gap-2 rounded-full bg-surface px-4 text-sm font-semibold hover:bg-hover group-open:bg-action group-open:text-action-text group-open:hover:bg-action [&::-webkit-details-marker]:hidden">
            <FiSliders aria-hidden="true" /> Filters
            {activeCount > 0 && (
              <span className="grid size-5 place-items-center rounded-full bg-[var(--tile-mint)] text-xs text-[var(--tile-text)]">
                {activeCount}
              </span>
            )}
            <FiChevronDown
              aria-hidden="true"
              className="group-open:rotate-180"
            />
          </summary>
          <div className="account-form mt-3 grid gap-4 rounded-[26px] bg-surface-soft p-4 sm:grid-cols-2 sm:p-5 lg:grid-cols-4 [&>div]:min-w-0">
            <FormField labelIcon={FiMapPin} id="city" label="City">
              <Input
                placeholder="Any city"
                value={city}
                maxLength={100}
                onChange={(event) =>
                  update("city", event.target.value.slice(0, 100))
                }
              />
            </FormField>
            <FormField labelIcon={FiClock} id="timing" label="When">
              <Select
                placeholder="Any time"
                value={timing}
                options={[
                  { value: "upcoming", label: "Upcoming" },
                  { value: "ongoing", label: "Ongoing" },
                ]}
                onChange={(event) => update("timing", event.target.value)}
              />
            </FormField>
            <FormField
              labelIcon={FiCalendar}
              id="from-date"
              label="Starts from (UTC)"
            >
              <Input
                type="date"
                value={fromDate.slice(0, 10)}
                onChange={(event) =>
                  update(
                    "fromDate",
                    event.target.value ? event.target.value + "T00:00:00Z" : "",
                  )
                }
              />
            </FormField>
            <FormField
              labelIcon={FiCalendar}
              id="to-date"
              label="Starts through (UTC)"
            >
              <Input
                type="date"
                value={toDate.slice(0, 10)}
                onChange={(event) =>
                  update(
                    "toDate",
                    event.target.value
                      ? event.target.value + "T23:59:59.999Z"
                      : "",
                  )
                }
              />
            </FormField>
          </div>
        </details>
        <div className="pointer-events-none relative col-span-full row-start-1 flex min-h-11 flex-wrap items-center justify-end gap-x-4 gap-y-1 self-start pl-36 text-sm">
          {data && !waitingForInput && !invalidRange && (
            <p role="status" className="text-ink-secondary">
              {data.pagination.totalExpos}{" "}
              {data.pagination.totalExpos === 1 ? "expo" : "expos"} found
            </p>
          )}
          {(activeCount > 0 ||
            search.trim() ||
            sort !== "startDateAsc" ||
            page > 1) && (
            <button
              type="button"
              aria-label="Reset filters"
              title="Reset filters"
              className="pointer-events-auto inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full font-semibold hover:text-ink-secondary"
              onClick={() => setParams({})}
            >
              <FiRefreshCcw aria-hidden="true" size={16} />
              <span className="hidden sm:inline">Reset filters</span>
            </button>
          )}
        </div>
      </div>
      {invalidRange ? (
        <ErrorState
          title="Check the date range"
          message="The end date must be on or after the start date."
        />
      ) : (
        <CatalogState
          isLoading={result.isLoading || waitingForInput}
          error={result.error}
          onRetry={result.reload}
        >
          {data && (
            <>
              <ExpoGrid discovery expos={data.expos} />
              <Pagination
                page={data.pagination.currentPage}
                totalPages={data.pagination.totalPages}
                onPageChange={(page) => update("page", String(page))}
              />
            </>
          )}
        </CatalogState>
      )}
    </div>
  );
}
