import NotificationLink from "./NotificationLink.jsx";
import { useTheme } from "../../context/ThemeContext.jsx";
import { FiSun, FiMoon, FiMonitor, FiUser } from "react-icons/fi";
import { Link, useLocation } from "react-router-dom";
import {
  primaryDestination,
  publicLinks,
  currentPublicLink,
} from "../../constants/navigation.js";
import ThemeToggle from "../common/ThemeToggle.jsx";
import Avatar from "../common/Avatar.jsx";

export default function DiscoveryRail({
  user,
  items,
  role,
  notificationCount,
}) {
  const location = useLocation();
  const { preference } = useTheme();
  const ThemeIcon = { light: FiSun, dark: FiMoon, system: FiMonitor }[
    preference
  ];
  const notifications = `/${role || user?.role}/notifications`;
  const active = items
    ? primaryDestination(location)
    : currentPublicLink(location);
  const links = items
    ? items.filter(
        (item) => item.to !== "/account" && item.to !== notifications,
      )
    : publicLinks;
  const themeId = items ? role + "-themes" : "home-themes";
  return (
    <nav
      aria-label={items ? "Dashboard navigation" : "Public navigation"}
      className="discovery-rail sticky top-3 hidden w-[88px] shrink-0 flex-col items-center gap-1.5 self-start pt-2 pb-5 md:flex"
    >
      {links.map(({ to, label, icon: Icon }) => (
        <Link
          key={to}
          to={to}
          title={label}
          aria-label={label}
          className="discovery-circle"
          aria-current={active === to ? "page" : undefined}
        >
          <Icon size={20} strokeWidth={1.6} aria-hidden="true" />
        </Link>
      ))}
      <div className="mt-auto pt-3">
        <button
          popoverTarget={themeId}
          onClick={(event) => {
            // Fallback for browsers without CSS anchor positioning.
            const rect = event.currentTarget.getBoundingClientRect();
            const popup = document.getElementById(themeId);
            popup.style.setProperty("--trigger-right", rect.right + "px");
            popup.style.setProperty(
              "--trigger-center",
              rect.top + rect.height / 2 + "px",
            );
          }}
          type="button"
          className="discovery-circle"
          title={`Theme preference (${preference})`}
          aria-label="Theme preference"
        >
          <ThemeIcon aria-hidden="true" size={20} />
        </button>
        <div
          popover="auto"
          id={themeId}
          className="theme-popup rounded-[24px] border border-line bg-surface text-ink shadow-lg"
        >
          <ThemeToggle menu />
        </div>
      </div>
      {(user || items) && (
        <NotificationLink
          role={role || user.role}
          notificationCount={notificationCount}
        />
      )}
      <Link
        className="discovery-circle"
        aria-label={user || items ? "Account" : "Account login"}
        title={user || items ? "Account" : "Account login"}
        aria-current={items && active === "/account" ? "page" : undefined}
        to={user || items ? "/account" : "/login"}
      >
        {user ? <Avatar name={user.name} /> : <FiUser size={20} />}
      </Link>
    </nav>
  );
}
