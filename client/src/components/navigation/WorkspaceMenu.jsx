import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { FiArrowLeft, FiChevronRight, FiCheck } from "react-icons/fi";
import {
  currentDestination,
  workspaceGroups,
} from "../../constants/navigation.js";
import { listExpos } from "../../services/adminExpoService.js";
import { getApiError } from "../../services/api.js";
import SearchInput from "../common/SearchInput.jsx";
import Button from "../common/Button.jsx";
import Loader from "../common/Loader.jsx";
import CheckIn from "../admin/schedule/CheckIn.jsx";

function ExpoPicker({ tool, userId, back, onNavigate }) {
  const [search, setSearch] = useState("");
  const [expos, setExpos] = useState(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const current = useLocation().pathname.split("/")[3];
  useEffect(() => {
    let active = true;
    async function load() {
      const results = [];
      let page = 1;
      while (active) {
        const data = await listExpos({ page, limit: 100 });
        results.push(...data.expos);
        if (page >= data.pagination.totalPages) break;
        page++;
      }
      if (active)
        setExpos(
          results.filter((expo) => !tool.owner || expo.createdBy === userId),
        );
    }
    load().catch((failure) => {
      if (active) setError(getApiError(failure).message);
    });
    return () => {
      active = false;
    };
  }, [tool, userId, retry]);
  const rank = (expo) =>
    expo.id === current
      ? 0
      : expo.timing === "ongoing" && expo.status === "published"
        ? 1
        : 2;
  const matches = expos
    ?.filter((expo) =>
      [expo.title, expo.city, expo.status, expo.timing]
        .join(" ")
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
    )
    .sort((a, b) => rank(a) - rank(b));
  return (
    <>
      <div className="space-y-3 px-4 pb-3">
        <Button
          size="sm"
          variant="ghost"
          onClick={back}
          leadingIcon={<FiArrowLeft />}
        >
          All pages
        </Button>
        <h2 className="text-xl font-semibold">{tool.label}</h2>
        <p className="text-sm text-ink-secondary">
          {tool.owner ? "Choose an Expo you created." : "Choose an Expo."}
        </p>
        <SearchInput
          autoFocus
          id="menu-expo"
          label="Search Expos"
          placeholder="Title, city or status"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onClear={() => setSearch("")}
        />
      </div>
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-4 pb-6">
        {error ? (
          <div role="alert">
            {error}
            <Button
              onClick={() => {
                setError("");
                setRetry((value) => value + 1);
              }}
            >
              Retry
            </Button>
          </div>
        ) : !matches ? (
          <Loader label="Loading Expos" />
        ) : matches.length === 0 ? (
          <p className="text-sm text-ink-secondary">
            {expos.length ? "No matching Expos." : "No Expos available."}
          </p>
        ) : (
          matches.map((expo) => (
            <Link
              key={expo.id}
              to={`/admin/expos/${expo.id}${tool.path}`}
              onClick={onNavigate}
              className="flex items-center justify-between gap-3 rounded-[20px] bg-surface px-4 py-3 hover:bg-hover"
            >
              <span className="min-w-0 wrap-anywhere">
                <span className="block text-sm font-semibold">
                  {expo.title}
                </span>
                <span className="text-xs text-ink-secondary">
                  {expo.city} ·{" "}
                  {expo.status === "published" ? expo.timing : expo.status}
                  {expo.id === current ? " · Current Expo" : ""}
                </span>
              </span>
              <FiChevronRight className="shrink-0" aria-hidden="true" />
            </Link>
          ))
        )}
        {expos?.length === 0 && (
          <Link
            to="/admin/expos/new"
            onClick={onNavigate}
            className="action-link"
          >
            Create Expo
          </Link>
        )}
      </div>
    </>
  );
}

export default function WorkspaceMenu({
  role,
  userId,
  items,
  initialTool,
  onNavigate,
}) {
  const [tool, setTool] = useState(initialTool);
  const [search, setSearch] = useState("");
  const active = currentDestination(useLocation());
  const terms = search
    .trim()
    .toLowerCase()
    .split(/[-\s]+/);
  const matches = (text) =>
    terms.every((term) => text.toLowerCase().includes(term));
  const groups = workspaceGroups(role, items)
    .map(([heading, links]) => [
      heading,
      links.filter((item) =>
        matches([heading, item.label, item.keywords].join(" ")),
      ),
    ])
    .filter(([, links]) => links.length);
  const scanner =
    role === "admin" && matches("scan qr code check-in pass camera");
  if (tool)
    return (
      <ExpoPicker
        tool={tool}
        userId={userId}
        back={() => setTool(null)}
        onNavigate={onNavigate}
      />
    );
  return (
    <>
      <div className="px-4 pb-3">
        <SearchInput
          autoFocus
          id="menu-page"
          label="Find a page"
          placeholder="Find a page or action"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onClear={() => setSearch("")}
        />
      </div>
      <nav
        aria-label="All pages"
        className="drawer-links min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 pb-6"
      >
        {scanner && (
          <div
            onClick={(e) => {
              if (e.target.closest("a")) onNavigate();
            }}
          >
            <CheckIn />
          </div>
        )}
        {!groups.length && !scanner && (
          <p role="status" className="text-sm text-ink-secondary">
            No matching pages. Try another search.
          </p>
        )}
        {groups.map(([heading, links]) => (
          <section key={heading}>
            <h2 className="mb-1 px-2 text-xs font-semibold tracking-wide text-ink-secondary uppercase">
              {heading}
            </h2>
            {links.map((item) => {
              const { label, icon: Icon, to, path } = item;
              const selected = active === (to || path);
              const style =
                "flex min-h-12 w-full items-center gap-3 rounded-full px-2 py-1 text-left text-sm font-medium hover:bg-hover " +
                (selected ? "bg-surface text-ink" : "text-ink-secondary");
              const content = (
                <>
                  <span
                    className={`grid size-9 shrink-0 place-items-center rounded-full ${selected ? "bg-action text-action-text" : "bg-surface text-ink"}`}
                  >
                    <Icon aria-hidden="true" size={17} />
                  </span>
                  {label}
                  {path ? (
                    <FiChevronRight aria-hidden="true" className="ml-auto" />
                  ) : (
                    selected && (
                      <FiCheck aria-hidden="true" className="ml-auto" />
                    )
                  )}
                </>
              );
              return path ? (
                <button
                  type="button"
                  key={path}
                  className={style}
                  onClick={() => setTool(item)}
                  aria-current={selected ? "page" : undefined}
                >
                  {content}
                </button>
              ) : (
                <Link
                  key={to}
                  to={to}
                  className={style}
                  onClick={onNavigate}
                  aria-current={selected ? "page" : undefined}
                >
                  {content}
                </Link>
              );
            })}
          </section>
        ))}
      </nav>
    </>
  );
}
