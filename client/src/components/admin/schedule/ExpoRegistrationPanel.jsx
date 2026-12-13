import { FiBarChart2, FiEdit3 } from "react-icons/fi";
import RegistrationSummary from "./RegistrationSummary.jsx";
import CheckIn from "./CheckIn.jsx";
import FormField from "../../common/FormField.jsx";
import Textarea from "../../common/Textarea.jsx";
import { useEffect, useState } from "react";
import Alert from "../../common/Alert.jsx";
import Button from "../../common/Button.jsx";
import DataTable from "../../common/DataTable.jsx";
import Loader from "../../common/Loader.jsx";
import Modal from "../../common/Modal.jsx";
import Pagination from "../../common/Pagination.jsx";
import SearchInput from "../../common/SearchInput.jsx";
import Select from "../../common/Select.jsx";
import StatusBadge from "../../common/StatusBadge.jsx";
import { getApiError } from "../../../services/api.js";
import {
  cancelExpoRegistration,
  getExpoRegistration,
  getExpoRegistrationSummary,
  listExpoRegistrations,
} from "../../../services/adminScheduleService.js";

const filters = [
  ["", "All"],
  ["registered", "Registered"],
  ["checked", "Checked in"],
  ["waiting", "Not checked in"],
  ["cancelled", "Cancelled"],
];

export default function ExpoRegistrationPanel({ expoId, timezone }) {
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [summary, setSummary] = useState(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [sort, setSort] = useState("newest");
  const [selected, setSelected] = useState(null);
  const [reason, setReason] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let active = true;
    Promise.all([
      listExpoRegistrations(expoId, {
        page,
        limit: 10,
        search: search || undefined,
        ...(["checked", "waiting"].includes(status)
          ? { checkedIn: status === "checked" }
          : { status: status || undefined }),
        sort,
      }),
      getExpoRegistrationSummary(expoId),
    ])
      .then(([list, counts]) => {
        if (!active) return;
        const lastPage = Math.max(1, list.pagination.totalPages);
        if (page > lastPage) {
          setPage(lastPage);
          return;
        }
        setRows(list.registrations);
        setPagination(list.pagination);
        setSummary(counts);
        setError("");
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
  }, [expoId, page, search, status, sort, revision]);

  async function showDetails(id) {
    setNotice("");
    try {
      const registration = await getExpoRegistration(id);
      if (registration.expo !== expoId)
        throw new Error("Wrong Expo registration");
      setReason("");
      setSelected(registration);
    } catch (failure) {
      setNotice(
        failure.message === "Wrong Expo registration"
          ? "This registration does not belong to the selected Expo."
          : getApiError(failure).message,
      );
    }
  }
  async function cancel() {
    if (!selected || reason.trim().length < 2 || busy) return;
    setBusy(true);
    setNotice("");
    try {
      const updated = await cancelExpoRegistration(selected.id, reason.trim());
      setSelected({
        ...selected,
        ...updated,
        attendeeDetails: updated.attendeeDetails ?? selected.attendeeDetails,
      });
      setConfirm(false);
      setReason("");
      setNotice("Registration cancelled by the server.");
      setLoading(true);
      setRevision((value) => value + 1);
    } catch (failure) {
      setNotice(getApiError(failure).message);
    } finally {
      setBusy(false);
    }
  }
  const date = (value) =>
    value
      ? new Date(value).toLocaleString("en-GB", { timeZone: timezone })
      : "—";
  return (
    <section
      className="space-y-5 wrap-anywhere [&_button]:rounded-full"
      aria-label="Expo attendee registrations"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold">
            Expo attendee registrations
          </h2>
          <p className="mt-1 text-sm text-ink-secondary">
            These counts reflect bookings. Times are shown in {timezone}.
          </p>
        </div>
        <CheckIn
          key={expoId}
          expoId={expoId}
          onSuccess={() => {
            setNotice("");
            setRevision((value) => value + 1);
          }}
        />
      </div>
      {notice && (
        <Alert dynamic title="Registration result">
          {notice}
        </Alert>
      )}
      {error && (
        <Alert tone="error" title="Registrations unavailable">
          {error}
        </Alert>
      )}
      {summary && <RegistrationSummary summary={summary} />}
      <div className="grid items-end gap-4 rounded-[28px] bg-surface p-4 sm:p-5 sm:grid-cols-[1.6fr_1fr] [&>div]:min-w-0">
        <div className="min-w-0">
          <SearchInput
            visibleLabel
            placeholder="Name, email or organization"
            id="expo-registration-search"
            label="Search attendees"
            value={search}
            maxLength={100}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
              setLoading(true);
            }}
            onClear={() => {
              setSearch("");
              setPage(1);
              setLoading(true);
            }}
          />
        </div>
        <div className="account-form">
          <FormField
            id="registration-sort"
            label="Sort registrations"
            labelIcon={FiBarChart2}
          >
            <Select
              className="rounded-full! min-h-11!"
              value={sort}
              onChange={(event) => {
                setSort(event.target.value);
                setPage(1);
                setLoading(true);
              }}
              options={[
                { value: "newest", label: "Newest first" },
                { value: "oldest", label: "Oldest first" },
              ]}
            />
          </FormField>
        </div>
        <div
          className="flex flex-wrap items-center gap-2 sm:col-span-2"
          role="group"
          aria-label="Registration status"
        >
          {filters.map(([value, label]) => (
            <Button
              key={value}
              size="sm"
              variant={status === value ? "primary" : "outline"}
              aria-pressed={status === value}
              onClick={() => {
                if (status === value) return;
                setStatus(value);
                setPage(1);
                setLoading(true);
              }}
            >
              {label}
            </Button>
          ))}
          {!loading && !error && pagination && (
            <span
              role="status"
              className="ml-auto text-sm text-ink-secondary tabular-nums"
            >
              {pagination.totalRegistrations}{" "}
              {pagination.totalRegistrations === 1 ? "result" : "results"}
            </span>
          )}
        </div>
      </div>
      {loading ? (
        <Loader label="Loading Expo registrations" />
      ) : (
        !error && (
          <div className="participation-history space-y-4 sm:[&_td]:align-middle">
            <DataTable
              caption="Expo attendee registrations"
              rows={rows}
              emptyMessage="No registrations match these filters."
              columns={[
                {
                  key: "attendee",
                  header: "Attendee",
                  render: (row) => (
                    <span className="font-semibold">
                      {row.attendeeName ||
                        row.attendeeDetails?.name ||
                        "Attendee"}
                    </span>
                  ),
                },
                {
                  key: "email",
                  header: "Email",
                  render: (row) => row.attendeeDetails?.email || "—",
                },
                {
                  key: "status",
                  header: "Status",
                  render: (row) => <StatusBadge status={row.status} />,
                },
                {
                  key: "checkedInAt",
                  header: "Check-in",
                  render: (row) =>
                    row.checkedInAt
                      ? date(row.checkedInAt)
                      : row.status === "registered"
                        ? "Not checked in"
                        : "—",
                },
                {
                  key: "registeredAt",
                  header: "Registered",
                  render: (row) => date(row.registeredAt),
                },
                {
                  key: "action",
                  header: "Action",
                  render: (row) => (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => showDetails(row.id)}
                    >
                      Details
                    </Button>
                  ),
                },
              ]}
            />
            <Pagination
              page={pagination?.currentPage || 1}
              totalPages={pagination?.totalPages || 0}
              onPageChange={(value) => {
                setPage(value);
                setLoading(true);
              }}
            />
          </div>
        )
      )}
      {selected && !confirm && (
        <Modal
          open
          title="Registration details"
          className="wrap-anywhere"
          onClose={() => setSelected(null)}
        >
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="text-xl font-semibold">
                {selected.attendeeName ||
                  selected.attendeeDetails?.name ||
                  "Attendee"}
              </h3>
              <Button variant="outline" onClick={() => setSelected(null)}>
                Close details
              </Button>
            </div>
            <p className="text-sm text-ink-secondary">
              {selected.attendeeDetails?.email || ""} ·{" "}
              {selected.visit?.organization ||
                selected.attendeeDetails?.organization ||
                "No organization"}
            </p>
            <StatusBadge status={selected.status} />
            <dl className="grid gap-3 rounded-[20px] bg-surface-soft p-4 text-sm sm:grid-cols-2">
              {selected.registrationNumber && (
                <div className="sm:col-span-2">
                  <dt className="text-ink-secondary">Registration number</dt>
                  <dd className="font-mono">{selected.registrationNumber}</dd>
                </div>
              )}
              {[
                ["Phone", selected.visit?.phone],
                ["Profession", selected.visit?.jobTitle],
                ["Purpose of visit", selected.visit?.purpose],
                [
                  "Terms accepted",
                  selected.visit?.termsAcceptedAt &&
                    date(selected.visit.termsAcceptedAt),
                ],
                [
                  "Check-in",
                  selected.checkedInAt
                    ? date(selected.checkedInAt)
                    : "Not checked in",
                ],
              ].map(
                ([label, value]) =>
                  value && (
                    <div key={label}>
                      <dt className="text-ink-secondary">{label}</dt>
                      <dd className="font-semibold">{value}</dd>
                    </div>
                  ),
              )}
            </dl>
            <p className="text-sm">Registered: {date(selected.registeredAt)}</p>
            {selected.cancelledAt && (
              <p className="text-sm">Cancelled: {date(selected.cancelledAt)}</p>
            )}
            {selected.cancellationReason && (
              <p className="text-sm">Reason: {selected.cancellationReason}</p>
            )}
            {selected.status === "registered" &&
              !selected.checkedInAt &&
              (!selected.expoDetails?.timing ||
                selected.expoDetails.timing === "upcoming") && (
                <Button
                  variant="destructive"
                  onClick={() => {
                    setNotice("");
                    setConfirm(true);
                  }}
                >
                  Cancel registration
                </Button>
              )}
          </div>
        </Modal>
      )}
      <Modal
        open={confirm}
        title="Cancel Expo registration?"
        onClose={busy ? () => {} : () => setConfirm(false)}
        footer={
          <>
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => setConfirm(false)}
            >
              Keep registration
            </Button>
            <Button
              variant="destructive"
              loading={busy}
              disabled={reason.trim().length < 2}
              onClick={cancel}
            >
              Confirm cancellation
            </Button>
          </>
        }
      >
        <div className="account-form space-y-4">
          <p className="text-sm text-ink-secondary">
            {selected?.attendeeDetails?.name} ·{" "}
            {selected?.attendeeDetails?.email}
          </p>
          {notice && <Alert tone="error">{notice}</Alert>}
          <FormField
            id="expo-cancellation-reason"
            label="Cancellation reason"
            required
            labelIcon={FiEdit3}
            hint="Enter at least 2 characters."
          >
            <Textarea
              disabled={busy}
              placeholder="Explain why this registration is being cancelled"
              minLength={2}
              maxLength={500}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
          </FormField>
        </div>
      </Modal>
    </section>
  );
}
