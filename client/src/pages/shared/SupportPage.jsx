import HelpHistory from "../../components/attendee/HelpHistory.jsx";
import { FiPlus, FiInbox, FiSearch } from "react-icons/fi";
import { useCallback, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Button from "../../components/common/Button.jsx";
import DataTable from "../../components/common/DataTable.jsx";
import ErrorState from "../../components/common/ErrorState.jsx";
import Loader from "../../components/common/Loader.jsx";
import PageHeader from "../../components/common/PageHeader.jsx";
import PageMeta from "../../components/common/PageMeta.jsx";
import Pagination from "../../components/common/Pagination.jsx";
import SearchInput from "../../components/common/SearchInput.jsx";
import StatusBadge from "../../components/common/StatusBadge.jsx";
import {
  FilterField,
  helpLink,
  helpPanel,
  HelpHeading,
  labelValue,
  objectId,
  ticketCategories,
  ticketStatuses,
} from "../../components/shared/participantHelp/HelpFields.jsx";
import { useParticipantResource } from "../../components/shared/participantHelp/useParticipantResource.js";
import { useAuth } from "../../context/AuthContext.jsx";
import TicketForm from "../../components/shared/participantHelp/TicketForm.jsx";
import { ownSupportApi } from "../../services/participantHelpService.js";
import { formatDate } from "../../utils/dateFormat.js";

export default function SupportPage() {
  const { user } = useAuth();
  const [params] = useSearchParams();
  const expoId = params.get("expoId");
  const initialExpo = objectId(expoId)
    ? { id: expoId, title: "Selected Expo" }
    : null;
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [category, setCategory] = useState("");
  const [search, setSearch] = useState("");
  const [searchDraft, setSearchDraft] = useState("");
  const load = useCallback(
    () =>
      ownSupportApi.list({
        page,
        limit: 10,
        ...(status && { status }),
        ...(category && { category }),
        ...(search && { search }),
      }),
    [page, status, category, search],
  );
  const resource = useParticipantResource(load, "supportTicket");

  return (
    <div className="space-y-6">
      <PageMeta title="Support" description="Manage your support requests." />
      <PageHeader
        title="Support"
        description="Open a request and follow updates from the support team."
        action={
          <a
            href="#compose"
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-action px-5 text-sm font-semibold text-action-text hover:opacity-90 xl:hidden"
          >
            <FiPlus aria-hidden="true" />
            New ticket
          </a>
        }
      />
      <div className="grid min-w-0 items-start gap-6 xl:grid-cols-[minmax(0,1.45fr)_minmax(18rem,1fr)]">
        <section
          className={helpPanel + " participation-history"}
          aria-labelledby="my-support-tickets"
        >
          <HelpHeading id="my-support-tickets" icon={FiInbox}>
            Your support tickets
          </HelpHeading>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              setPage(1);
              setSearch(searchDraft.trim());
            }}
            className={
              user.role === "attendee"
                ? "account-form flex items-end gap-2"
                : "flex flex-wrap items-end gap-2"
            }
          >
            <div className="min-w-0 flex-1 basis-60">
              <SearchInput
                visibleLabel
                placeholder="Ticket number or subject"
                id="ticket-search"
                label={
                  user.role === "attendee"
                    ? "Search tickets"
                    : "Search ticket number or subject"
                }
                value={searchDraft}
                onChange={(event) => setSearchDraft(event.target.value)}
                maxLength={100}
                onClear={() => {
                  setSearchDraft("");
                  setSearch("");
                  setPage(1);
                }}
              />
            </div>
            <Button
              type="submit"
              className={
                user.role === "attendee"
                  ? "size-[50px] shrink-0 rounded-full! px-0! max-sm:size-11"
                  : "rounded-full! max-sm:w-full"
              }
            >
              {user.role === "attendee" ? (
                <>
                  <FiSearch size={18} aria-hidden="true" />
                  <span className="sr-only">Search</span>
                </>
              ) : (
                "Search"
              )}
            </Button>
          </form>
          <div className="account-form grid gap-4 sm:grid-cols-2 [&>div]:min-w-0">
            <FilterField
              id="tickets-status"
              label="Status"
              values={ticketStatuses}
              value={status}
              onChange={(value) => {
                setStatus(value);
                setPage(1);
              }}
            />
            <FilterField
              id="tickets-category"
              label="Category"
              values={ticketCategories}
              value={category}
              onChange={(value) => {
                setCategory(value);
                setPage(1);
              }}
            />
          </div>
          {resource.loading ? (
            <Loader label="Loading your support tickets" />
          ) : resource.error ? (
            <ErrorState message={resource.error} onRetry={resource.refresh} />
          ) : (
            <>
              {user.role === "attendee" ? (
                <HelpHistory
                  kind="support"
                  items={resource.data?.tickets ?? []}
                />
              ) : (
                <DataTable
                  caption="Your support tickets"
                  rows={resource.data?.tickets ?? []}
                  emptyMessage="No tickets match these filters."
                  columns={[
                    {
                      key: "ticket",
                      header: "Ticket",
                      render: (row) => (
                        <div className="min-w-0">
                          <Link
                            className={helpLink}
                            to={"/" + user.role + "/support/" + row.id}
                          >
                            {row.subject}
                          </Link>
                          <p className="mt-1 text-xs text-ink-muted">
                            {row.ticketNumber}
                          </p>
                        </div>
                      ),
                    },
                    {
                      key: "category",
                      header: "Category",
                      render: (row) => labelValue(row.category),
                    },
                    {
                      key: "status",
                      header: "Status",
                      render: (row) => <StatusBadge status={row.status} />,
                    },
                    {
                      key: "updatedAt",
                      header: "Updated",
                      render: (row) =>
                        formatDate(row.lastReplyAt || row.updatedAt),
                    },
                  ]}
                />
              )}
              <Pagination
                page={page}
                totalPages={resource.data?.pagination?.totalPages ?? 0}
                onPageChange={setPage}
              />
            </>
          )}
        </section>
        <div
          id="compose"
          tabIndex={-1}
          className={
            user.role === "attendee" && initialExpo
              ? "min-w-0 scroll-mt-24 max-xl:order-first"
              : "min-w-0 scroll-mt-24"
          }
        >
          <TicketForm key={expoId} role={user.role} initialExpo={initialExpo} />
        </div>
      </div>
    </div>
  );
}
