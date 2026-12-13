import DashboardShortcuts from "../../components/dashboard/DashboardShortcuts.jsx";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  FiBriefcase,
  FiCalendar,
  FiGrid,
  FiLayers,
  FiArrowUpRight,
  FiActivity,
  FiClipboard,
  FiCheckCircle,
} from "react-icons/fi";
import PageMeta from "../../components/common/PageMeta.jsx";
import PageHeader from "../../components/common/PageHeader.jsx";
import ErrorState from "../../components/common/ErrorState.jsx";
import Loader from "../../components/common/Loader.jsx";
import DashboardStatCard from "../../components/dashboard/DashboardStatCard.jsx";
import OwnExpoAnalytics from "../../components/exhibitor/OwnExpoAnalytics.jsx";
import ParticipationProgress from "../../components/exhibitor/ParticipationProgress.jsx";
import {
  companyLogoUrl,
  getCompanyProfile,
  getExhibitorDashboard,
} from "../../services/exhibitorCompanyService.js";
import { getApiError } from "../../services/api.js";

const actionClass =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-action px-5 text-sm font-semibold text-action-text hover:opacity-90";
function SummaryRow({ label, value }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-line py-2.5 last:border-0">
      <dt className="text-sm text-ink-secondary">{label}</dt>
      <dd className="font-semibold tabular-nums">{value ?? 0}</dd>
    </div>
  );
}

export default function ExhibitorDashboardPage() {
  const [dashboard, setDashboard] = useState(null);
  const [company, setCompany] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const summary = await getExhibitorDashboard();
        const profile = summary.hasProfile ? await getCompanyProfile() : null;
        if (!active) return;
        setDashboard(summary);
        setCompany(profile);
        setError("");
      } catch (failure) {
        if (active) setError(getApiError(failure).message);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [refresh]);

  return (
    <div className="space-y-4 wrap-anywhere">
      <PageMeta
        title="Exhibitor Workspace"
        description="Your company and Expo participation overview."
      />
      <PageHeader title="Exhibitor workspace" />
      {!loading && !error && dashboard?.hasProfile && (
        <section
          aria-label="Your participation counts"
          className="grid grid-cols-2 gap-2 lg:grid-cols-4 lg:gap-3"
        >
          <DashboardStatCard
            compact
            label="Applications"
            value={dashboard.applications?.total}
            icon={FiCalendar}
            variant="lime"
            description="All your submissions"
          />
          <DashboardStatCard
            compact
            label="Approved applications"
            value={dashboard.applications?.approved}
            icon={FiBriefcase}
            variant="mint"
            description="Approved submissions"
          />
          <DashboardStatCard
            compact
            label="Active booth requests"
            value={dashboard.activeBoothReservations}
            icon={FiGrid}
            variant="blue"
            description="Pending or approved requests"
          />
          <DashboardStatCard
            compact
            variant="lavender"
            label="Allocated booths"
            value={dashboard.allocatedBooths}
            icon={FiLayers}
            description="Current allocations"
          />
        </section>
      )}
      <DashboardShortcuts role="exhibitor">
        <Link to="/expos" className={actionClass}>
          Explore Expos <FiArrowUpRight aria-hidden="true" />
        </Link>
      </DashboardShortcuts>
      {!loading && !error && dashboard && (
        <ParticipationProgress dashboard={dashboard} company={company} />
      )}
      {loading ? (
        <Loader label="Loading exhibitor dashboard" />
      ) : error ? (
        <ErrorState
          title="Dashboard unavailable"
          message={error}
          onRetry={() => {
            setLoading(true);
            setRefresh((value) => value + 1);
          }}
        />
      ) : (
        dashboard?.hasProfile && (
          <>
            <section className="flex flex-wrap items-center justify-between gap-4 rounded-[28px] bg-surface p-5 sm:p-6">
              <div className="flex min-w-0 items-center gap-4">
                {company?.logo ? (
                  <img
                    src={companyLogoUrl(company.logo)}
                    alt=""
                    className="size-16 shrink-0 rounded-full object-cover sm:size-20"
                  />
                ) : (
                  <span className="grid size-16 shrink-0 place-items-center rounded-full bg-[var(--tile-mint)] text-[var(--tile-text)]">
                    <FiBriefcase size={26} aria-hidden="true" />
                  </span>
                )}
                <div className="min-w-0">
                  <h2 className="text-2xl font-semibold tracking-tight">
                    {company?.companyName || "Company profile"}
                  </h2>
                  <p className="text-sm text-ink-secondary">
                    {[company?.industry, company?.city, company?.country]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  <p className="mt-2 flex items-center gap-1.5 text-sm text-ink-secondary">
                    {dashboard.profileComplete ? (
                      <>
                        <FiCheckCircle
                          className="text-success"
                          aria-hidden="true"
                        />
                        Required company fields are complete.
                      </>
                    ) : (
                      "Complete your company details before applying."
                    )}
                  </p>
                </div>
              </div>
            </section>
            <div className="grid gap-4 lg:grid-cols-2">
              <section className="rounded-[28px] bg-surface p-5 sm:p-7">
                <h2 className="flex items-center gap-3 text-xl font-semibold tracking-tight">
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[var(--tile-lime)] text-[var(--tile-text)]">
                    <FiClipboard aria-hidden="true" />
                  </span>
                  Application totals
                </h2>
                <dl className="mt-3">
                  <SummaryRow
                    label="Pending"
                    value={dashboard.applications?.pending}
                  />
                  <SummaryRow
                    label="Approved"
                    value={dashboard.applications?.approved}
                  />
                  <SummaryRow
                    label="Rejected"
                    value={dashboard.applications?.rejected}
                  />
                  <SummaryRow
                    label="Withdrawn"
                    value={dashboard.applications?.withdrawn}
                  />
                </dl>
              </section>
              <section className="rounded-[28px] bg-surface p-5 sm:p-7">
                <h2 className="flex items-center gap-3 text-xl font-semibold tracking-tight">
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-[var(--tile-blue)] text-[var(--tile-text)]">
                    <FiActivity aria-hidden="true" />
                  </span>
                  Company activity
                </h2>
                <dl className="mt-3">
                  <SummaryRow
                    label="Upcoming participating Expos"
                    value={dashboard.upcomingParticipatingExpos}
                  />
                  <SummaryRow
                    label="Products and services"
                    value={dashboard.productsAndServices}
                  />
                  <SummaryRow
                    label="Staff members"
                    value={dashboard.staffMembers}
                  />
                  <SummaryRow
                    label="Digital booth views in this period"
                    value={dashboard.attributedDigitalViews}
                  />
                </dl>
              </section>
            </div>
            <OwnExpoAnalytics />
            <p className="text-xs text-ink-muted">
              Digital views reflect opted-in online activity. They do not
              represent physical attendance.
            </p>
          </>
        )
      )}
    </div>
  );
}
