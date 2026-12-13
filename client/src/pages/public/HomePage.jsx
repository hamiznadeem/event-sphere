import PastExpos from "../../components/expo/PastExpos.jsx";
import { useEffect, useState } from "react";
import Select from "../../components/common/Select.jsx";
import ExpoDirectory from "../../components/expo/ExpoDirectory.jsx";
import { Link, useLocation } from "react-router-dom";
import PageMeta from "../../components/common/PageMeta.jsx";
import ExpoGrid from "../../components/expo/ExpoGrid.jsx";
import ThemeTiles from "../../components/expo/ThemeTiles.jsx";
import { CatalogState } from "../../components/expo/PublicStates.jsx";
import { listDiscoverableExpos } from "../../services/attendeeDiscoveryService.js";
import { usePublicResource } from "../../hooks/usePublicResource.js";
import { useAuth } from "../../context/AuthContext.jsx";
import { getRoleHome } from "../../constants/roles.js";

export default function HomePage() {
  const auth = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [sort, setSort] = useState("startDateAsc");
  const upcoming = usePublicResource("home-upcoming" + sort, () =>
    listDiscoverableExpos({
      timing: "upcoming",
      limit: 12,
      sort,
    }),
  );
  const ongoing = usePublicResource("home-ongoing", () =>
    listDiscoverableExpos({
      timing: "ongoing",
      limit: 3,
      sort: "startDateAsc",
    }),
  );
  const location = useLocation();
  const ready = !upcoming.isLoading && !ongoing.isLoading;
  useEffect(() => {
    if (
      !ready ||
      !["#live", "#directory", "#themes", "#past"].includes(location.hash)
    )
      return;
    const target = document.getElementById(location.hash.slice(1));
    target?.scrollIntoView?.({ block: "start" });
    target?.focus({ preventScroll: true });
  }, [location, ready]);
  const themes = [
    ...(upcoming.data?.expos || []),
    ...(ongoing.data?.expos || []),
  ];
  const workspace = auth?.user && getRoleHome(auth.user.role);
  return (
    <div className="discovery-columns" data-collapsed={collapsed}>
      <div className="min-w-0 space-y-10">
        <PageMeta
          title="Discover your next experience"
          description="Discover published expos, exhibitor directories and session schedules on EventSphere."
        />
        <section className="space-y-3">
          <div className="discovery-title flex flex-wrap items-center justify-between gap-2">
            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
              Upcoming expos
            </h1>
            <label className="relative flex items-center gap-2 text-sm text-ink-muted">
              Sort by:
              <Select
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                compact
              >
                <option value="startDateAsc">Soonest</option>
                <option value="startDateDesc">Latest</option>
                <option value="newest">Newest</option>
              </Select>
            </label>
          </div>
          <ThemeTiles expos={themes} />
          <CatalogState
            isLoading={upcoming.isLoading}
            error={upcoming.error}
            onRetry={upcoming.reload}
          >
            {upcoming.data && (
              <ExpoGrid
                cardHeading="h2"
                discovery
                expos={upcoming.data.expos.slice(0, 6)}
                emptyTitle="No upcoming expos"
              />
            )}
          </CatalogState>
          <Link className="action-link flex w-fit mx-auto" to="/expos">
            Explore all expos
          </Link>
        </section>
        <section tabIndex={-1} id="live" className="space-y-6">
          <h2 className="text-3xl font-semibold">Happening now</h2>
          <CatalogState
            isLoading={ongoing.isLoading}
            error={ongoing.error}
            onRetry={ongoing.reload}
          >
            {ongoing.data && (
              <ExpoGrid
                cardHeading="h3"
                expos={ongoing.data.expos}
                emptyTitle="No expos are ongoing"
              />
            )}
          </CatalogState>
        </section>
        <PastExpos />
        <section className="grid gap-6 md:grid-cols-3">
          {[
            [
              "Attendees",
              "Discover expos, explore sessions and plan your participation.",
            ],
            [
              "Exhibitors",
              "Present your company and manage your exhibition presence.",
            ],
            [
              "Administrators",
              "Organize expos and coordinate exhibitors, spaces and schedules.",
            ],
          ].map(([title, text]) => (
            <div key={title} className="rounded-[28px] bg-surface p-6">
              <h2 className="text-xl font-semibold">{title}</h2>
              <p className="mt-3 text-ink-secondary">{text}</p>
            </div>
          ))}
        </section>
        <section className="flex flex-wrap items-center justify-between gap-6 rounded-[28px] bg-surface p-8">
          <div>
            <h2 className="text-2xl font-semibold">
              Your next experience starts here.
            </h2>
            <p className="mt-2 text-ink-secondary">
              {workspace
                ? "Open your workspace to manage your Expo activity."
                : "Create an attendee account to register for expos, or an exhibitor account to apply for exhibition space."}
            </p>
          </div>
          <Link
            to={workspace || "/register"}
            className="rounded-2xl bg-action px-6 py-3 font-semibold text-action-text"
          >
            {workspace ? "View workspace" : "Create an account"}
          </Link>
        </section>
      </div>
      <ExpoDirectory
        collapsed={collapsed}
        onToggle={() => setCollapsed(!collapsed)}
        key={themes[0]?.id}
        expo={themes[0]}
      />
    </div>
  );
}
