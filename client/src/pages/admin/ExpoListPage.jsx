import { useExpoTiming } from "../../hooks/useExpoTiming.js";
import ExpoAvailability from "../../components/expo/ExpoAvailability.jsx";
import { FiPlus, FiFilter, FiBarChart2, FiArrowUpRight } from "react-icons/fi";
import FormField from "../../components/common/FormField.jsx";
import ExpoImage from "../../components/expo/ExpoImage.jsx";
import { formatDate, formatTime } from "../../utils/dateFormat.js";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import PageHeader from "../../components/common/PageHeader.jsx";
import SearchInput from "../../components/common/SearchInput.jsx";
import Select from "../../components/common/Select.jsx";
import DataTable from "../../components/common/DataTable.jsx";
import Pagination from "../../components/common/Pagination.jsx";
import ErrorState from "../../components/common/ErrorState.jsx";
import StatusBadge from "../../components/common/StatusBadge.jsx";
import { listExpos, expoImageUrl } from "../../services/adminExpoService.js";
import { getApiError } from "../../services/api.js";
function ExpoStatus({ expo }) {
  const timing = useExpoTiming(expo);
  return (
    <div className="flex flex-wrap gap-1.5">
      <StatusBadge status={expo.status} />
      {expo.status === "published" && (
        <ExpoAvailability expo={expo} timing={timing} />
      )}
    </div>
  );
}
export default function ExpoListPage() {
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [refresh, setRefresh] = useState(0);
  const search = params.get("search") || "",
    status = params.get("status") || "",
    sort = params.get("sort") || "newest",
    page = Number(params.get("page") || 1);
  useEffect(() => {
    let active = true;
    listExpos({ page, limit: 10, search, status: status || undefined, sort })
      .then((result) => {
        if (active) {
          setData(result);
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
  }, [page, search, status, sort, refresh]);
  const change = (field, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(field, value);
    else next.delete(field);
    next.delete("page");
    setParams(next);
    setLoading(true);
  };
  return (
    <div className="space-y-6">
      <PageHeader
        title="Manage Expos"
        description="Browse all Expos and manage the ones you created."
        action={
          <Link
            to="/admin/expos/new"
            className="inline-flex items-center gap-2 rounded-full bg-action hover:opacity-90 px-5 py-3 text-sm font-semibold text-action-text"
          >
            <FiPlus aria-hidden="true" />
            Create Expo
          </Link>
        }
      />
      <div className="grid gap-4 rounded-[28px] bg-surface p-4 sm:p-5 sm:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr] [&>div]:min-w-0">
        <div className="sm:col-span-2 lg:col-span-1">
          <SearchInput
            visibleLabel
            maxLength={100}
            placeholder="Search by keyword"
            id="expo-search"
            label="Search Expos"
            value={search}
            onChange={(event) => change("search", event.target.value)}
            onClear={() => change("search", "")}
          />
        </div>
        <div className="account-form">
          <FormField label="Status" id="expo-filter" labelIcon={FiFilter}>
            <Select
              className="min-h-11! rounded-full!"
              value={status}
              onChange={(event) => change("status", event.target.value)}
              options={[
                { value: "", label: "All statuses" },
                ...["draft", "published", "completed", "cancelled"].map(
                  (value) => ({
                    value,
                    label: value[0].toUpperCase() + value.slice(1),
                  }),
                ),
              ]}
            />
          </FormField>
        </div>
        <div className="account-form">
          <FormField label="Sort" id="expo-sort" labelIcon={FiBarChart2}>
            <Select
              className="min-h-11! rounded-full!"
              value={sort}
              onChange={(event) => change("sort", event.target.value)}
              options={[
                { value: "newest", label: "Newest first" },
                { value: "oldest", label: "Oldest first" },
                { value: "startDateAsc", label: "Earliest start" },
                { value: "startDateDesc", label: "Latest start" },
              ]}
            />
          </FormField>
        </div>
      </div>
      {error && (
        <ErrorState
          message={error}
          onRetry={() => {
            setLoading(true);
            setRefresh(refresh + 1);
          }}
        />
      )}
      {!error && (
        <div className="participation-history space-y-4 wrap-anywhere sm:[&_td]:align-middle">
          <DataTable
            caption="Expos"
            loading={loading}
            rows={data?.expos || []}
            columns={[
              {
                key: "title",
                header: "Expo",
                render: (row) => (
                  <Link
                    className="inline-flex items-center gap-3 font-semibold hover:text-accent"
                    to={`/admin/expos/${row.id}`}
                  >
                    {row.bannerImage && (
                      <ExpoImage
                        src={expoImageUrl(row.bannerImage)}
                        alt=""
                        className="hidden sm:block sm:h-14! sm:w-20! shrink-0 rounded-2xl! p-0! [&>span]:hidden [&>svg]:size-5"
                      />
                    )}
                    <span>
                      {row.title}{" "}
                      <FiArrowUpRight
                        className="inline text-ink-muted"
                        aria-hidden="true"
                      />
                    </span>
                  </Link>
                ),
              },
              { key: "city", header: "City" },
              {
                key: "status",
                header: "Status",
                render: (row) => <ExpoStatus expo={row} />,
              },
              {
                key: "startDate",
                header: "Starts (UTC)",
                render: (row) => (
                  <span>
                    {formatDate(row.startDate)} · {formatTime(row.startDate)}
                  </span>
                ),
              },
            ]}
            emptyMessage="No matching Expos"
          />
          <Pagination
            page={data?.pagination?.currentPage || 1}
            totalPages={data?.pagination?.totalPages || 0}
            onPageChange={(value) => {
              const next = new URLSearchParams(params);
              next.set("page", String(value));
              setParams(next);
              setLoading(true);
            }}
          />
        </div>
      )}
    </div>
  );
}
