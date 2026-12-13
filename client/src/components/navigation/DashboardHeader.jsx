import Brand from "../common/Brand.jsx";
import NotificationLink from "./NotificationLink.jsx";
import { FiMenu, FiMessageSquare } from "react-icons/fi";
import { Link } from "react-router-dom";
import IconButton from "../common/IconButton.jsx";
import ThemeToggle from "../common/ThemeToggle.jsx";
import UserMenu from "./UserMenu.jsx";

function DashboardHeader({
  loggingOut = false,
  notificationCount,
  role,
  demonstration = false,
  onOpenMenu,
  user,
  onLogout,
}) {
  if (!demonstration)
    return (
      <header className="col-span-full row-start-1 flex min-h-[84px] flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-6">
        <Link
          to="/"
          className="text-lg font-extrabold uppercase tracking-[-0.05em] sm:text-xl"
        >
          <Brand compact />
        </Link>
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-surface px-3 text-sm font-semibold hover:bg-hover sm:min-h-13 sm:px-4"
            aria-keyshortcuts="Control+k Meta+k"
            aria-haspopup="dialog"
            aria-label="Open navigation"
            title="Open navigation"
            onClick={() => onOpenMenu()}
          >
            <FiMenu size={19} />
            <span className="hidden min-[420px]:inline">All pages</span>
            <kbd className="hidden rounded-lg bg-surface-soft px-2 py-1 text-xs text-ink-secondary lg:inline">
              Ctrl K
            </kbd>
          </button>
          <div className="hidden md:block">
            <Link
              className="discovery-circle"
              to={`/${role}/messages`}
              aria-label="Messages"
              title="Messages"
            >
              <FiMessageSquare size={20} />
            </Link>
          </div>

          <NotificationLink
            role={role}
            notificationCount={notificationCount}
            header
          />
          <div className="rounded-full bg-surface p-1 max-sm:[&_button>svg]:hidden max-sm:[&_button]:px-1">
            <UserMenu user={user} onLogout={onLogout} loggingOut={loggingOut} />
          </div>
        </div>
      </header>
    );
  return (
    <header className="flex min-h-[72px] items-center justify-between gap-3 bg-app px-4 sm:px-6 lg:px-8">
      <div className="flex min-w-0 items-center gap-2">
        <IconButton
          label="Open navigation"
          icon={<FiMenu />}
          onClick={() => onOpenMenu()}
          className="shrink-0"
        />
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
            {role}
          </p>
          <p className="hidden truncate text-sm font-semibold text-ink sm:block sm:text-base">
            <Brand compact />
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2 sm:gap-3">
        <ThemeToggle />
        <span className="rounded-full bg-surface px-3 py-2 text-xs font-semibold">
          Demo
        </span>
      </div>
    </header>
  );
}

export default DashboardHeader;
