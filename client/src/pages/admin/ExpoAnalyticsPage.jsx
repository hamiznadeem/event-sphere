import {
  FiArrowLeft,
  FiCalendar,
  FiBarChart2,
  FiDownload,
  FiUsers,
  FiGrid,
  FiBriefcase,
  FiActivity,
  FiMapPin,
  FiChevronDown,
} from "react-icons/fi";
import { useExpoLive, expoEvents } from "../../hooks/useExpoLive.js";
import FormField from "../../components/common/FormField.jsx";
import DataTable from "../../components/common/DataTable.jsx";
import { formatDate, formatTime } from "../../utils/dateFormat.js";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { analyticsApi } from "../../services/adminModerationService.js";
import { getApiError } from "../../services/api.js";
import PageHeader from "../../components/common/PageHeader.jsx";
import Button from "../../components/common/Button.jsx";
import Loader from "../../components/common/Loader.jsx";
import ErrorState from "../../components/common/ErrorState.jsx";
import Alert from "../../components/common/Alert.jsx";
import Select from "../../components/common/Select.jsx";
import Input from "../../components/common/Input.jsx";

const reportTypes = [
  "overview",
  "attendees",
  "exhibitors",
  "booths",
  "sessions",
  "engagement",
  "booth-traffic",
];

const reportIcons = {
  registrations: FiUsers,
  attendees: FiUsers,
  exhibitors: FiBriefcase,
  booths: FiGrid,
  sessions: FiCalendar,
  engagement: FiActivity,
  boothTraffic: FiMapPin,
  "booth-traffic": FiMapPin,
};

function label(key) {
  return key
    .replace(/([A-Z])/g, " $1")
    .replace(/[_-]/g, " ")
    .toLowerCase()
    .replace(/^./, (c) => c.toUpperCase())
    .replace(/ id$/, " ID");
}

function displayValue(key, value) {
  if (value === null || value === undefined) return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (key === "startTime")
    return formatDate(value) + " · " + formatTime(value) + " UTC";
  if (key.endsWith("Percentage") || key === "cancellationRate")
    return value + "%";
  return typeof value === "number"
    ? value.toLocaleString("en-US")
    : String(value);
}

function Breakdown({ title, rows: records }) {
  const rows = records.map((row) =>
    row.feedback
      ? {
          ...row,
          averageRating: row.feedback.averageRating,
          totalRatings: row.feedback.totalRatings,
        }
      : row,
  );
  const keys = [...new Set(rows.flatMap((row) => Object.keys(row)))];
  const columns = keys
    .filter((key) =>
      rows.some(
        (row) =>
          row[key] !== null &&
          row[key] !== undefined &&
          typeof row[key] !== "object",
      ),
    )
    .sort((a, b) => Number(a.endsWith("Id")) - Number(b.endsWith("Id")))
    .map((key) => ({
      key,
      header: label(key),
      render: (row) => (
        <span className="inline-block min-w-16 max-w-60 wrap-anywhere tabular-nums">
          {displayValue(key, row[key])}
        </span>
      ),
    }));
  return (
    <details className="group border-t border-line">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 py-3 text-sm font-semibold hover:text-ink-secondary">
        {label(title)}
        <FiChevronDown
          className="shrink-0 group-open:rotate-180"
          aria-hidden="true"
        />
      </summary>
      {rows.length ? (
        <div className="max-h-96 overflow-auto pb-3">
          <DataTable
            caption={label(title)}
            columns={columns}
            rows={rows.map((row, index) => ({ ...row, rowIndex: index }))}
            rowKey="rowIndex"
          />
        </div>
      ) : (
        <p className="pb-4 text-sm text-ink-secondary">
          No records in this reporting period.
        </p>
      )}
    </details>
  );
}

function MetricGroup({ title, value }) {
  const Icon = reportIcons[title] || FiBarChart2;
  const entries = Object.entries(value).filter(
    ([, item]) => item !== null && item !== undefined,
  );
  const metrics = entries.filter(([, item]) => typeof item !== "object");
  const groups = entries.filter(
    ([, item]) => typeof item === "object" && !Array.isArray(item),
  );
  const lists = entries.filter(([, item]) => Array.isArray(item));
  return (
    <section className="min-w-0 space-y-4 rounded-[28px] bg-surface p-4 sm:p-6">
      <h2 className="flex items-center gap-3 text-xl font-semibold tracking-tight">
        <span className="grid size-11 place-items-center rounded-full bg-[var(--tile-mint)] text-[var(--tile-text)]">
          <Icon aria-hidden="true" />
        </span>
        {label(title)}
      </h2>
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4">
        {metrics.map(([key, item]) => (
          <div
            key={key}
            className="flex min-w-0 flex-col justify-between gap-3 rounded-[20px] bg-surface-soft p-3 wrap-anywhere first:bg-[var(--tile-blue)] first:text-[var(--tile-text)] sm:p-4"
          >
            <dt className="text-sm font-medium">{label(key)}</dt>
            <dd className="text-2xl font-semibold tracking-tight tabular-nums sm:text-3xl">
              {displayValue(key, item)}
            </dd>
          </div>
        ))}
      </dl>
      {groups.map(([key, items]) => (
        <div key={key} className="space-y-3">
          <h3 className="font-semibold">{label(key)}</h3>
          <dl className="flex flex-wrap gap-2">
            {Object.entries(items).map(([name, count]) => (
              <div
                key={name}
                className="flex items-center gap-2 rounded-full bg-surface-soft px-4 py-2 text-sm"
              >
                <dt>{label(name)}</dt>
                <dd className="font-semibold">{displayValue(name, count)}</dd>
              </div>
            ))}
          </dl>
        </div>
      ))}
      <div>
        {lists.map(([name, rows]) => (
          <Breakdown key={name} title={name} rows={rows} />
        ))}
      </div>
    </section>
  );
}

export default function ExpoAnalyticsPage() {
  const { expoId } = useParams();
  const [params, setParams] = useSearchParams();
  const reportType = reportTypes.includes(params.get("report"))
    ? params.get("report")
    : "overview";
  const fromDate = params.get("fromDate") || "";
  const toDate = params.get("toDate") || "";
  const [report, setReport] = useState(null);
  const reportKey = JSON.stringify([expoId, reportType, fromDate, toDate]);
  const data = report?.key === reportKey ? report.data : null;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState(false);
  const [notice, setNotice] = useState("");
  const validDates =
    (!fromDate && !toDate) ||
    (Boolean(fromDate && toDate) && fromDate <= toDate);
  const request = JSON.stringify({
    ...(fromDate && toDate ? { fromDate, toDate } : {}),
  });
  const latestRequest = useRef(0);
  const refresh = useCallback(async () => {
    const id = ++latestRequest.current;
    if (!validDates) {
      setError("Choose both dates in chronological order.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const response = await analyticsApi.report(
        expoId,
        reportType,
        JSON.parse(request),
      );
      if (id === latestRequest.current)
        setReport({ key: reportKey, data: response });
    } catch (failure) {
      if (id !== latestRequest.current) return;
      setReport(null);
      setError(getApiError(failure).message);
    } finally {
      if (id === latestRequest.current) setLoading(false);
    }
  }, [
    expoId,
    reportType,
    request,
    validDates,
    reportKey,
    setReport,
    setError,
    setLoading,
  ]);
  useExpoLive(expoId, refresh, { analytics: true, events: expoEvents });
  useEffect(() => {
    const timer = setTimeout(refresh, 0);
    return () => clearTimeout(timer);
  }, [refresh]);
  function change(key, value) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setNotice("");
    setParams(next);
  }
  async function download() {
    if (exporting) return;
    setExporting(true);
    setNotice("");
    try {
      const blob = await analyticsApi.export(expoId, {
        ...JSON.parse(request),
        reportType,
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `eventsphere-${reportType}-${expoId}.csv`;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (failure) {
      setNotice(getApiError(failure).message);
    } finally {
      setExporting(false);
    }
  }
  const metrics = Object.fromEntries(
    Object.entries(data || {}).filter(
      ([key]) => !["period", "expo", "generatedAt"].includes(key),
    ),
  );
  return (
    <div className="space-y-6">
      <Link
        to={`/admin/expos/${expoId}`}
        className="inline-flex min-h-11 items-center gap-2 rounded-full bg-surface px-4 text-sm font-semibold hover:bg-hover"
      >
        <FiArrowLeft aria-hidden="true" /> Back to Expo
      </Link>
      <PageHeader
        title="Expo analytics"
        description={
          data?.expo?.title ||
          "Review participation and digital activity for this Expo."
        }
      />
      <div className="account-form grid min-w-0 grid-cols-1 items-end gap-4 rounded-[28px] bg-surface p-4 sm:grid-cols-2 sm:p-6 xl:grid-cols-[minmax(0,1.2fr)_repeat(2,minmax(0,1fr))_auto] [&>div]:min-w-0">
        <FormField id="analytics-report" label="Report" labelIcon={FiBarChart2}>
          <Select
            value={reportType}
            onChange={(event) => change("report", event.target.value)}
            options={reportTypes.map((value) => ({
              value,
              label: label(value),
            }))}
          />
        </FormField>
        <FormField id="analytics-from" label="From date" labelIcon={FiCalendar}>
          <Input
            type="date"
            value={fromDate}
            onChange={(e) => change("fromDate", e.target.value)}
          />
        </FormField>
        <FormField id="analytics-to" label="To date" labelIcon={FiCalendar}>
          <Input
            type="date"
            value={toDate}
            onChange={(e) => change("toDate", e.target.value)}
          />
        </FormField>
        <div className="flex items-end">
          <Button
            className="min-h-[50px]! w-full rounded-full!"
            leadingIcon={<FiDownload aria-hidden="true" />}
            disabled={!data || loading || !validDates}
            loading={exporting}
            onClick={download}
          >
            Download CSV
          </Button>
        </div>
      </div>
      {notice && (
        <Alert dynamic title="Export unavailable">
          {notice}
        </Alert>
      )}
      {loading ? (
        <Loader label="Loading Expo analytics" />
      ) : error ? (
        <ErrorState message={error} onRetry={refresh} />
      ) : (
        data && (
          <>
            {data.period && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                  <FiCalendar aria-hidden="true" />
                  {data.period.fromDate} to {data.period.toDate}
                  <span className="rounded-full bg-[var(--tile-lavender)] px-3 py-1 text-xs font-semibold text-[var(--tile-text)]">
                    {data.period.timezone}
                  </span>
                </p>
                {(fromDate || toDate) && (
                  <Button
                    variant="ghost"
                    className="rounded-full!"
                    onClick={() => {
                      const next = new URLSearchParams(params);
                      next.delete("fromDate");
                      next.delete("toDate");
                      setParams(next);
                    }}
                  >
                    Clear dates
                  </Button>
                )}
              </div>
            )}
            <div className="grid grid-cols-1 gap-5">
              {reportType === "overview" ? (
                Object.entries(metrics).map(([key, value]) => (
                  <MetricGroup key={key} title={key} value={value} />
                ))
              ) : (
                <MetricGroup title={reportType} value={metrics} />
              )}
            </div>
            <p className="text-sm text-ink-muted">
              Digital booth views measure opted-in interactions. Physical
              attendance and booth visits are not recorded here.
            </p>
          </>
        )
      )}
    </div>
  );
}
