import Brand from "../common/Brand.jsx";
import { primaryDestination } from "../../constants/navigation.js";
import WorkspaceMenu from "./WorkspaceMenu.jsx";
import DiscoveryRail from "./DiscoveryRail.jsx";
import ThemeToggle from "../common/ThemeToggle.jsx";
import { useEffect, useRef } from "react";
import { FiX } from "react-icons/fi";
import { Link, NavLink, useLocation } from "react-router-dom";
import IconButton from "../common/IconButton.jsx";

export function SidebarLinks({
  items,
  onNavigate,
  compact = false,
  label = "Dashboard navigation",
}) {
  const location = useLocation();
  const activePath = primaryDestination(location);
  const linkClass = (active) => {
    if (!compact)
      return `flex items-center gap-4 rounded-full text-sm hover:bg-surface ${active ? "font-bold text-ink" : "font-medium text-ink-secondary hover:text-ink"}`;
    return `flex min-h-12 items-center gap-3 text-sm font-medium mx-auto size-14 justify-center rounded-full ${active ? "bg-action text-action-text" : "bg-surface text-ink-secondary hover:bg-hover hover:text-ink"}`;
  };
  return (
    <nav
      aria-label={label}
      className={
        compact ? "space-y-3 px-3 py-4" : "drawer-links space-y-1.5 px-4 py-2"
      }
    >
      {items.map(({ label, to, icon: Icon, unavailable }) =>
        unavailable ? (
          <button
            key={to}
            type="button"
            disabled
            aria-label={`${label} - not yet implemented`}
            title={`${label} - not yet implemented`}
            className={`flex min-h-12 items-center gap-3 text-sm font-medium text-ink-muted ${compact ? "mx-auto size-14 justify-center rounded-full bg-surface-soft" : "w-full rounded-2xl px-3 text-left"}`}
          >
            <span className={compact ? "contents" : "discovery-circle"}>
              <Icon
                aria-hidden="true"
                size={compact ? 18 : 20}
                strokeWidth={compact ? 2 : 1.6}
              />
            </span>
            <span className={compact ? "sr-only" : ""}>
              {label}
              <span className="block text-xs">Not yet implemented</span>
            </span>
          </button>
        ) : ["/attendee", "/exhibitor/applications"].includes(
            to.split("?")[0],
          ) ? (
          <Link
            key={to}
            to={to}
            onClick={onNavigate}
            aria-label={label}
            title={label}
            aria-current={activePath === to ? "page" : undefined}
            className={linkClass(activePath === to)}
          >
            <span className={compact ? "contents" : "discovery-circle"}>
              <Icon
                aria-hidden="true"
                size={compact ? 18 : 20}
                strokeWidth={compact ? 2 : 1.6}
              />
            </span>
            <span className={compact ? "sr-only" : ""}>{label}</span>
          </Link>
        ) : (
          <NavLink
            key={to}
            to={to}
            end={to === "/" || to === "/admin" || to === "/exhibitor"}
            onClick={onNavigate}
            aria-label={label}
            title={label}
            className={({ isActive }) => linkClass(isActive)}
          >
            <span className={compact ? "contents" : "discovery-circle"}>
              <Icon
                aria-hidden="true"
                size={compact ? 18 : 20}
                strokeWidth={compact ? 2 : 1.6}
              />
            </span>
            <span className={compact ? "sr-only" : ""}>{label}</span>
          </NavLink>
        ),
      )}
    </nav>
  );
}

function Sidebar({
  railRole,
  user,
  notificationCount,
  items,
  mobileOpen,
  initialTool,
  onClose,
}) {
  const drawerRef = useRef(null);

  useEffect(() => {
    if (!mobileOpen) return undefined;
    const dialog = drawerRef.current;
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    if (dialog.showModal) dialog.showModal();
    else dialog.setAttribute("open", "");
    document.body.style.overflow = "hidden";
    (dialog.querySelector("input") || dialog.querySelector("button"))?.focus();
    return () => {
      if (dialog.close) dialog.close();
      else dialog.removeAttribute("open");
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus?.();
    };
  }, [mobileOpen]);

  return (
    <>
      {railRole ? (
        <DiscoveryRail
          items={items}
          role={railRole}
          user={user}
          notificationCount={notificationCount}
        />
      ) : (
        <aside className="hidden w-[88px] shrink-0 pt-6 lg:block">
          <div className="flex min-h-[72px] items-center justify-center text-xl font-bold tracking-tight text-ink">
            ES.
          </div>
          <SidebarLinks items={items} compact />
        </aside>
      )}
      {mobileOpen && (
        <dialog
          ref={drawerRef}
          aria-label="Dashboard menu"
          onCancel={(event) => {
            event.preventDefault();
            onClose();
          }}
          onClick={(event) => {
            if (event.target === event.currentTarget) onClose();
          }}
          className="fixed inset-y-0 left-0 m-0 h-dvh max-h-none w-[min(94vw,368px)] max-w-none overflow-hidden bg-app p-0 text-ink backdrop:bg-black/40"
        >
          <div className="flex h-full flex-col">
            <div className="flex min-h-20 shrink-0 items-center justify-between gap-2 px-4">
              <span className="text-lg font-extrabold uppercase tracking-[-0.05em]">
                <Brand />
              </span>
              <IconButton
                label="Close navigation"
                icon={<FiX />}
                onClick={onClose}
              />
            </div>
            {railRole ? (
              <>
                <WorkspaceMenu
                  role={railRole}
                  userId={user?.id}
                  items={items}
                  initialTool={initialTool}
                  onNavigate={onClose}
                />
                <div className="border-t border-line px-4 py-2 md:hidden [&_button_span]:hidden">
                  <ThemeToggle />
                </div>
              </>
            ) : (
              <div className="min-h-0 flex-1 overflow-y-auto">
                <SidebarLinks items={items} onNavigate={onClose} />
              </div>
            )}
          </div>
        </dialog>
      )}
    </>
  );
}

export default Sidebar;
