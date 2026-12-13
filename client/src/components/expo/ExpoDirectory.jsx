import { useState } from "react";
import { Link } from "react-router-dom";
import {
  FiSearch,
  FiChevronRight,
  FiChevronDown,
  FiUsers,
} from "react-icons/fi";
import {
  getExpoSchedule,
  listExpoExhibitors,
} from "../../services/attendeeDiscoveryService.js";
import { expoImageUrl } from "../../services/adminExpoService.js";
import { usePublicResource } from "../../hooks/usePublicResource.js";
import Avatar from "../common/Avatar.jsx";
import { CatalogState } from "./PublicStates.jsx";

async function directory(id) {
  const [agenda, companies] = await Promise.all([
    getExpoSchedule(id),
    listExpoExhibitors(id, { limit: 20 }),
  ]);
  const speakers = new Map();
  const path = "/expos/" + id;
  for (const day of agenda.schedule) {
    for (const session of day.sessions) {
      for (const person of session.speakers) {
        if (!speakers.has(person.id))
          speakers.set(person.id, {
            name: person.name,
            detail: person.organization || person.designation,
            image: person.profileImage,
            to: path + "/schedule/" + session.id,
          });
      }
    }
  }
  return [
    {
      label: "Speakers",
      to: path + "/schedule",
      items: [...speakers.values()],
    },
    {
      label: "Exhibitors",
      to: path + "/exhibitors",
      items: companies.exhibitors.map((company) => ({
        name: company.companyName,
        detail: company.industry,
        image: company.logo,
        to: path + "/exhibitors/" + company.id,
      })),
    },
  ];
}

export default function ExpoDirectory({ expo, collapsed, onToggle }) {
  const [closed, setClosed] = useState({});
  const [query, setQuery] = useState("");
  const resource = usePublicResource(expo?.id, () => directory(expo.id));
  return (
    <aside
      tabIndex={-1}
      id="directory"
      aria-label="Expo directory"
      className="discovery-directory flex min-w-0 flex-col gap-2 rounded-[32px] border border-line bg-surface px-3.5 pt-6 pb-2"
    >
      <div className="flex items-center justify-between gap-2">
        {!collapsed &&
          (expo ? (
            <Link
              to={"/expos/" + expo.id}
              title={expo.title}
              className="min-w-0 truncate text-sm font-semibold text-ink-secondary hover:text-accent"
            >
              {expo.title}
            </Link>
          ) : (
            <span className="text-sm font-semibold">Expo directory</span>
          ))}
        <button
          type="button"
          aria-expanded={!collapsed}
          aria-label={collapsed ? "Speakers & exhibitors" : "Hide directory"}
          aria-controls="directory-content"
          title={
            collapsed
              ? "Show speakers and exhibitors"
              : "Hide speakers and exhibitors"
          }
          onClick={onToggle}
          className="directory-toggle flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-app px-3 text-sm font-semibold hover:bg-hover focus-visible:outline-offset-2"
        >
          {collapsed && (
            <span className="grid size-8 place-items-center rounded-full bg-[var(--tile-mint)] text-[var(--tile-text)]">
              <FiUsers size={17} aria-hidden="true" />
            </span>
          )}
          {collapsed ? "Speakers & exhibitors" : "Hide"}
          <FiChevronDown
            aria-hidden="true"
            className={collapsed ? "lg:rotate-90" : "rotate-180 lg:-rotate-90"}
            size={17}
          />
        </button>
      </div>
      <div
        id="directory-content"
        hidden={collapsed}
        className="flex flex-1 flex-col gap-5"
      >
        {!expo ? (
          <Link to="/expos">Browse expo directories</Link>
        ) : (
          <CatalogState
            isLoading={resource.isLoading}
            error={resource.error}
            onRetry={resource.reload}
          >
            {resource.data?.map(({ label, items, to }, i) => {
              const results = items.filter(({ name, detail }) =>
                (name + " " + detail)
                  .toLowerCase()
                  .includes(query.trim().toLowerCase()),
              );
              return (
                <section key={label}>
                  <h2 className="text-2xl font-medium tracking-tight">
                    <button
                      type="button"
                      aria-expanded={!closed[label]}
                      aria-controls={"list-" + label}
                      onClick={() =>
                        setClosed({ ...closed, [label]: !closed[label] })
                      }
                      className="flex min-h-11 w-full items-center justify-between gap-2 rounded-xl text-left tracking-tight"
                    >
                      {label}
                      <FiChevronDown
                        size={18}
                        aria-hidden="true"
                        className={closed[label] ? "-rotate-90" : ""}
                      />
                    </button>
                  </h2>
                  <div
                    id={"list-" + label}
                    hidden={closed[label]}
                    className="mt-2"
                  >
                    {results
                      .slice(0, i ? 3 : 4)
                      .map(({ name, detail, image, to }) => (
                        <Link
                          key={name + to}
                          to={to}
                          className="flex min-h-[54px] items-center gap-2 rounded-full hover:bg-hover"
                        >
                          <Avatar name={name} src={expoImageUrl(image)} />
                          <span className="min-w-0 flex-1">
                            <strong className="block truncate text-sm font-semibold">
                              {name}
                            </strong>
                            <span className="block truncate text-xs text-ink-muted">
                              {detail}
                            </span>
                          </span>
                          <FiChevronRight
                            className="size-5 rounded-full bg-[var(--tile-lime)] p-0.5 text-[var(--tile-text)]"
                            aria-hidden="true"
                          />
                        </Link>
                      ))}
                    {!results.length && (
                      <p className="text-sm text-ink-muted">
                        {query ? "No matches" : "None published yet"}
                      </p>
                    )}
                    <Link
                      className="inline-block px-1 py-1 text-xs font-semibold text-ink-secondary hover:text-accent"
                      to={to}
                    >
                      View all {label.toLowerCase()}
                    </Link>
                  </div>
                </section>
              );
            })}
            <div className="mt-auto">
              <label className="flex h-14 items-center gap-4 rounded-full bg-header px-4">
                <FiSearch size={22} aria-hidden="true" />
                <input
                  type="search"
                  className="min-w-0 flex-1 border-l border-line pl-3 text-sm"
                  aria-label="Search featured speakers and exhibitors"
                  placeholder="Search directory"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setClosed({});
                  }}
                />
              </label>
            </div>
          </CatalogState>
        )}
      </div>
    </aside>
  );
}
