import { FiBell } from "react-icons/fi";
import { NavLink } from "react-router-dom";
import { useRealtime } from "../../context/RealtimeContext.jsx";

export default function NotificationLink({
  role,
  notificationCount,
  header = false,
}) {
  const { unreadCount } = useRealtime();
  const count = notificationCount ?? unreadCount;
  const label =
    count > 0
      ? count + (count === 1 ? " unread notification" : " unread notifications")
      : "Notifications";
  return (
    <NavLink
      to={`/${role}/notifications`}
      className={`discovery-circle relative ${header ? "max-sm:size-11!" : ""}`}
      title="Notifications"
      aria-label={label}
      aria-live={header ? "polite" : undefined}
    >
      <FiBell size={19} aria-hidden="true" />
      {count > 0 && (
        <span className="absolute -top-0.5 -right-0.5 min-w-5 rounded-full bg-accent px-1 text-center text-xs leading-5 font-semibold text-app">
          {count > 99 ? "99+" : count}
        </span>
      )}
    </NavLink>
  );
}
