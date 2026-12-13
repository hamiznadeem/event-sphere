import { FiArrowLeft, FiArrowUpRight, FiFilter, FiGrid } from "react-icons/fi";
import FormField from "../../components/common/FormField.jsx";
import { formatDate } from "../../utils/dateFormat.js";
import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import PageHeader from "../../components/common/PageHeader.jsx";
import SearchInput from "../../components/common/SearchInput.jsx";
import Select from "../../components/common/Select.jsx";
import DataTable from "../../components/common/DataTable.jsx";
import StatusBadge from "../../components/common/StatusBadge.jsx";
import Pagination from "../../components/common/Pagination.jsx";
import ErrorState from "../../components/common/ErrorState.jsx";
import { listApplications } from "../../services/adminApplicationService.js";
import { getApiError } from "../../services/api.js";

export default function ApplicationsPage() {
  const { expoId } = useParams();
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const page = Number(params.get("page") || 1);
  const search = params.get("search") || "";
  const status = params.get("status") || "";
  useEffect(() => {
    let active = true;
    listApplications({
      expoId,
      page,
      limit: 10,
      search,
      status: status || undefined,
    })
      .then((value) => {
        if (active) {
          setData(value);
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
  }, [expoId, page, search, status, retry]);
  function change(name, value) {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    if (name !== "page") next.delete("page");
    setLoading(true);
    setParams(next);
  }
  return (
    <div className="space-y-5 wrap-anywhere [&_button]:rounded-full">
      <Link
        className="inline-flex min-h-11 items-center gap-2 rounded-full bg-surface px-4 text-sm font-semibold hover:bg-hover"
        to={`/admin/expos/${expoId}`}
      >
        <FiArrowLeft aria-hidden="true" />
        Back to Expo
      </Link>
      <PageHeader
        title="Expo applications"
        description="Review submitted exhibitor applications for this Expo."
      />
      <div className="grid gap-4 rounded-[28px] bg-surface p-4 sm:p-5 sm:grid-cols-[1.6fr_1fr] [&>div]:min-w-0">
        <SearchInput
          id="application-search"
          visibleLabel
          placeholder="Company, Expo or purpose"
          label="Search company, Expo or purpose"
          value={search}
          onChange={(event) => change("search", event.target.value)}
          onClear={() => change("search", "")}
        />
        <div className="account-form">
          <FormField
            id="application-status"
            label="Application status"
            labelIcon={FiFilter}
          >
            <Select
              className="min-h-11! rounded-full!"
              value={status}
              options={[
                { value: "", label: "All statuses" },
                ...["pending", "approved", "rejected", "withdrawn"].map(
                  (value) => ({
                    value,
                    label: value[0].toUpperCase() + value.slice(1),
                  }),
                ),
              ]}
              onChange={(event) => change("status", event.target.value)}
            />
          </FormField>
        </div>
      </div>
      {error ? (
        <ErrorState
          message={error}
          onRetry={() => {
            setLoading(true);
            setRetry(retry + 1);
          }}
        />
      ) : (
        <div className="participation-history space-y-4 sm:[&_td]:align-middle">
          <DataTable
            caption="Expo applications"
            loading={loading}
            rows={data?.applications || []}
            emptyMessage="No matching applications"
            columns={[
              {
                key: "company",
                header: "Company",
                render: (row) => (
                  <div>
                    <span className="font-semibold">
                      {row.exhibitorDetails?.companyName ||
                        "Company unavailable"}
                    </span>
                    {row.requestedBooth && (
                      <span className="mt-1 flex items-center gap-1.5 text-xs text-ink-secondary">
                        <FiGrid className="shrink-0" aria-hidden="true" />
                        Requested {row.requestedBooth.boothNumber} ·{" "}
                        {row.requestedBooth.floorName}
                      </span>
                    )}
                  </div>
                ),
              },
              {
                key: "purpose",
                header: "Purpose",
                render: (row) => (
                  <span className="line-clamp-2 max-w-sm text-ink-secondary">
                    {row.purpose}
                  </span>
                ),
              },
              {
                key: "status",
                header: "Status",
                render: (row) => <StatusBadge status={row.status} />,
              },
              {
                key: "submitted",
                header: "Submitted",
                render: (row) => formatDate(row.createdAt),
              },
              {
                key: "review",
                header: "Review",
                render: (row) => (
                  <Link
                    className="inline-flex min-h-10 items-center gap-2 rounded-full bg-surface-soft px-3 font-semibold hover:bg-action hover:text-action-text"
                    to={`/admin/expos/${expoId}/applications/${row.id}`}
                  >
                    Open application{" "}
                    <FiArrowUpRight className="shrink-0" aria-hidden="true" />
                  </Link>
                ),
              },
            ]}
          />
          <Pagination
            page={data?.pagination?.currentPage || 1}
            totalPages={data?.pagination?.totalPages || 0}
            onPageChange={(value) => change("page", String(value))}
          />
        </div>
      )}
    </div>
  );
}
