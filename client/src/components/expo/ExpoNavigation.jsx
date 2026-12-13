import {
  FiArrowLeft,
  FiGrid,
  FiUsers,
  FiMap,
  FiCalendar,
} from "react-icons/fi";
import { NavLink, Link } from "react-router-dom";
export default function ExpoNavigation({ expo }) {
  const base = `/expos/${expo.id}`;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <Link
        to="/expos"
        className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-ink-secondary hover:text-ink"
      >
        <FiArrowLeft aria-hidden="true" size={18} />
        All expos
      </Link>
      <nav
        aria-label="Expo navigation"
        className="grid w-full grid-cols-2 gap-1.5 sm:flex sm:w-auto sm:flex-wrap"
      >
        {[
          ["Overview", FiGrid, base],
          ["Exhibitors", FiUsers, base + "/exhibitors"],
          ["Floor plan", FiMap, base + "/floor-plan"],
          ["Schedule", FiCalendar, base + "/schedule"],
        ].map(([label, Icon, to]) => (
          <NavLink
            key={to}
            to={to}
            end={to === base}
            className={({ isActive }) =>
              `inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-3 sm:px-4 text-sm font-semibold ${isActive ? "bg-action text-action-text" : "bg-surface hover:bg-hover"}`
            }
          >
            <Icon aria-hidden="true" size={16} />
            {label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
