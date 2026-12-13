import PendingApplications from "./PendingApplications.jsx";
import {
  FiUsers,
  FiUserCheck,
  FiBriefcase,
  FiCalendar,
  FiActivity,
  FiClipboard,
  FiGrid,
} from "react-icons/fi";

import DashboardShortcuts from "./DashboardShortcuts.jsx";
import DashboardStatCard from "./DashboardStatCard.jsx";

import Loader from "../common/Loader.jsx";
import ErrorState from "../common/ErrorState.jsx";

function Counts({ items }) {
  return (
    <dl className="divide-y divide-line">
      {items.map(([label, value]) => (
        <div key={label} className="flex justify-between gap-4 py-2">
          <dt className="text-sm text-ink-secondary">{label}</dt>
          <dd className="font-semibold tabular-nums">{value ?? 0}</dd>
        </div>
      ))}
    </dl>
  );
}
export default function AdminOverview({
  data,
  onReviewed,
  isLoading = false,
  error = "",
}) {
  if (isLoading || error || !data)
    return (
      <div className="space-y-5">
        {error ? (
          <ErrorState title="Dashboard unavailable" message={error} />
        ) : (
          <Loader label="Loading administrator overview" />
        )}
        <DashboardShortcuts role="admin" />
      </div>
    );
  const { users, expos, applications, booths, registrations, sessions } = data;
  return (
    <div className="space-y-5">
      <section aria-labelledby="platform-heading" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2
              id="platform-heading"
              className="text-xl font-semibold tracking-tight"
            >
              Platform overview
            </h2>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 lg:grid-cols-4 lg:gap-3">
          <DashboardStatCard
            compact
            label="Total users"
            value={users.total}
            icon={FiUsers}
            variant="lime"
            description={`${users.administrators} administrator${users.administrators === 1 ? "" : "s"}`}
          />
          <DashboardStatCard
            compact
            label="Attendees"
            value={users.attendees}
            icon={FiUserCheck}
            variant="mint"
            description="Platform accounts"
          />
          <DashboardStatCard
            compact
            label="Exhibitors"
            value={users.exhibitors}
            icon={FiBriefcase}
            variant="blue"
            description={`${data.exhibitorProfiles} company profiles`}
          />
          <DashboardStatCard
            compact
            label="Active accounts"
            value={users.active}
            icon={FiActivity}
            variant="lavender"
            description={`${users.inactive} inactive accounts`}
          />
        </div>
        <p className="flex flex-wrap items-center gap-x-2 text-sm text-ink-secondary">
          <FiCalendar aria-hidden="true" />
          <strong className="text-ink">
            {users.newUsers} new accounts
          </strong>{" "}
          {data.period.fromDate} – {data.period.toDate} UTC
        </p>
      </section>
      <DashboardShortcuts role="admin" />
      <PendingApplications onReviewed={onReviewed} />
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_280px] xl:grid-cols-[minmax(0,1fr)_320px]">
        <section
          aria-labelledby="owned-heading"
          className="min-w-0 rounded-[28px] bg-surface p-5 sm:p-7"
        >
          <div className="flex items-start gap-3">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-[var(--tile-mint)]">
              <FiCalendar aria-hidden="true" size={23} />
            </span>
            <div>
              <h2
                id="owned-heading"
                className="text-xl font-semibold tracking-tight"
              >
                Managed Expo overview
              </h2>
              <p className="mt-1 text-sm text-ink-secondary">
                Only Expos you own.
              </p>
            </div>
          </div>
          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <div>
              <h3 className="font-semibold">Expo lifecycle</h3>
              <Counts
                items={[
                  ["Total managed Expos", expos.total],
                  ["Published", expos.published],
                  ["Draft", expos.draft],
                  ["Completed", expos.completed],
                  ["Cancelled", expos.cancelled],
                  ["Upcoming published", expos.upcoming],
                  ["Ongoing published", expos.ongoing],
                ]}
              />
            </div>
            <div>
              <h3 className="font-semibold">Programme & registrations</h3>
              <Counts
                items={[
                  ["Sessions", sessions.total],
                  ["Upcoming published sessions", sessions.upcoming],
                  ["Registered Expo bookings", registrations.event.registered],
                  ["Cancelled Expo bookings", registrations.event.cancelled],
                  [
                    "Registered session bookings",
                    registrations.session.registered,
                  ],
                  [
                    "Cancelled session bookings",
                    registrations.session.cancelled,
                  ],
                ]}
              />
            </div>
          </div>
          <p className="mt-5 text-xs text-ink-muted">
            Registrations are booking records, not physical attendance. Speaker
            profiles ({sessions.totalSpeakers}) are a separate platform-wide
            count.
          </p>
        </section>
        <aside className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
          <section
            aria-labelledby="application-heading"
            className="rounded-[28px] bg-surface p-5 sm:p-5"
          >
            <h2
              id="application-heading"
              className="flex items-center gap-2 text-lg font-semibold"
            >
              <FiClipboard aria-hidden="true" />
              Application summary
            </h2>
            <p className="mt-2 text-xs text-ink-muted">Your Expos only</p>
            <Counts
              items={[
                ["Pending", applications.pending],
                ["Approved", applications.approved],
                ["Rejected", applications.rejected],
                ["Withdrawn", applications.withdrawn],
              ]}
            />
          </section>
          <section
            aria-labelledby="booths-heading"
            className="rounded-[28px] bg-surface p-5 sm:p-5"
          >
            <h2
              id="booths-heading"
              className="flex items-center gap-2 text-lg font-semibold"
            >
              <FiGrid aria-hidden="true" />
              Booth availability
            </h2>
            <p className="mt-2 text-xs text-ink-muted">
              {booths.total} booths in managed Expos
            </p>
            <Counts
              items={[
                ["Available", booths.available],
                ["Reserved", booths.reserved],
                ["Allocated", booths.allocated],
                ["Unavailable", booths.unavailable],
              ]}
            />
          </section>
        </aside>
      </div>
    </div>
  );
}
