import { FiSearch, FiFilter, FiEdit3 } from "react-icons/fi";
import RegistrationSummary from "./RegistrationSummary.jsx";
import FormField from "../../common/FormField.jsx";
import Textarea from "../../common/Textarea.jsx";
import { useEffect, useState } from "react";
import Alert from "../../common/Alert.jsx";
import Button from "../../common/Button.jsx";
import EmptyState from "../../common/EmptyState.jsx";
import Input from "../../common/Input.jsx";
import Loader from "../../common/Loader.jsx";
import Modal from "../../common/Modal.jsx";
import Pagination from "../../common/Pagination.jsx";
import Select from "../../common/Select.jsx";
import StatusBadge from "../../common/StatusBadge.jsx";
import { getApiError } from "../../../services/api.js";
import {
  cancelSessionRegistration,
  getSessionRegistrationSummary,
  listSessionRegistrations,
} from "../../../services/adminScheduleService.js";

export default function SessionRegistrationPanel({ sessionId, enabled }) {
  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState(null);
  const [pagination, setPagination] = useState({
    currentPage: 1,
    totalPages: 1,
  });
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [selected, setSelected] = useState(null);
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    Promise.all([
      listSessionRegistrations(sessionId, {
        page,
        limit: 10,
        search: search || undefined,
        status: status || undefined,
      }),
      getSessionRegistrationSummary(sessionId),
    ])
      .then(([list, counts]) => {
        if (live) {
          setRows(list.registrations);
          setPagination(list.pagination);
          setSummary(counts);
          setError("");
        }
      })
      .catch((failure) => {
        if (live) setError(getApiError(failure).message);
      })
      .finally(() => {
        if (live) setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [enabled, sessionId, page, search, status, revision]);
  async function cancel() {
    if (!selected || busy) return;
    if (reason.trim().length < 2) {
      setError("Enter a cancellation reason of at least 2 characters.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await cancelSessionRegistration(selected.id, reason);
      setSelected(null);
      setReason("");
      setRevision((value) => value + 1);
    } catch (failure) {
      setError(getApiError(failure).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-5 wrap-anywhere [&_button]:rounded-full">
      {error && (
        <Alert tone="error" title="Registration request failed">
          {error}
        </Alert>
      )}
      {summary && <RegistrationSummary summary={summary} session />}
      <div className="account-form grid gap-4 rounded-[28px] bg-surface p-4 sm:p-5 sm:grid-cols-[1.6fr_1fr] [&>div]:min-w-0">
        <FormField
          id="session-registration-search"
          label="Search attendee"
          labelIcon={FiSearch}
        >
          <Input
            type="search"
            placeholder="Search attendee"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPage(1);
            }}
            className="rounded-full!"
          />
        </FormField>
        <FormField
          id="session-registration-status"
          label="Registration status"
          labelIcon={FiFilter}
        >
          <Select
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
            options={[
              { value: "", label: "All statuses" },
              { value: "registered", label: "Registered" },
              { value: "cancelled", label: "Cancelled" },
            ]}
            className="rounded-full!"
          />
        </FormField>
      </div>
      {loading ? (
        <Loader label="Loading registrations" />
      ) : rows.length ? (
        <div className="space-y-2">
          {rows.map((row) => (
            <article
              key={row.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-[22px] bg-surface p-4"
            >
              <div>
                <p className="font-semibold">
                  {row.attendeeDetails?.name || "Attendee"}
                </p>
                <p className="text-sm text-ink-secondary">
                  {row.attendeeDetails?.email || ""}
                </p>
                <StatusBadge status={row.status} />
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setReason("");
                  setSelected(row);
                }}
              >
                Details
              </Button>
            </article>
          ))}
        </div>
      ) : (
        <EmptyState
          title="No registrations found"
          description="Try a different search or status."
        />
      )}
      <Pagination
        page={pagination.currentPage || page}
        totalPages={pagination.totalPages || 1}
        onPageChange={setPage}
      />
      <Modal
        open={Boolean(selected)}
        title="Registration details"
        onClose={() => {
          if (!busy) setSelected(null);
        }}
      >
        <div className="space-y-4 text-sm">
          <p>
            <strong>Attendee:</strong> {selected?.attendeeDetails?.name || "—"}
          </p>
          <p>
            <strong>Email:</strong> {selected?.attendeeDetails?.email || "—"}
          </p>
          <p>
            <strong>Status:</strong> {selected?.status}
          </p>
          <p>
            <strong>Registered:</strong>{" "}
            {selected?.registeredAt
              ? new Date(selected.registeredAt).toLocaleString()
              : "—"}
          </p>
          {selected?.status === "registered" && (
            <>
              <div className="account-form">
                <FormField
                  id="registration-reason"
                  label="Cancellation reason"
                  labelIcon={FiEdit3}
                  required
                  hint="Enter at least 2 characters."
                >
                  <Textarea
                    placeholder="Explain why this registration is being cancelled"
                    value={reason}
                    onChange={(event) => setReason(event.target.value)}
                    maxLength={1000}
                    disabled={busy}
                  />
                </FormField>
              </div>
              {error && <Alert tone="error">{error}</Alert>}
              <Button
                disabled={reason.trim().length < 2}
                variant="destructive"
                loading={busy}
                onClick={cancel}
              >
                Cancel registration
              </Button>
            </>
          )}
        </div>
      </Modal>
    </div>
  );
}
