import { tileStyle } from "../../utils/tileStyle.js";
import { Link, useOutletContext } from "react-router-dom";
import { dashboardShortcuts } from "../../constants/navigation.js";
import CheckIn from "../admin/schedule/CheckIn.jsx";

const actionStyle =
  "group inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full min-w-0 px-1.5 py-2 text-center text-xs font-semibold tracking-tight min-[400px]:text-sm sm:text-xs lg:gap-2 lg:px-4 lg:text-sm";

export default function DashboardShortcuts({ role, children }) {
  const layout = useOutletContext();
  return (
    <nav
      aria-labelledby="quick-actions"
      className="space-y-3 rounded-[24px] bg-surface p-3 sm:p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="quick-actions" className="text-xl font-semibold tracking-tight">
          Quick actions
        </h2>
        {role === "admin" && <CheckIn />}
        {children}
      </div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {dashboardShortcuts[role].map((item, index) => {
          const Icon = item.icon;
          const content = (
            <>
              <Icon
                aria-hidden="true"
                strokeWidth={1.7}
                className="size-[18px] shrink-0 motion-safe:transition-transform motion-safe:group-hover:scale-110"
              />
              <span>{item.shortcut || item.label}</span>
            </>
          );
          return item.to ? (
            <Link
              key={item.to}
              to={item.to}
              className={actionStyle}
              style={tileStyle(index)}
              title={item.label}
            >
              {content}
            </Link>
          ) : (
            <button
              key={item.path}
              type="button"
              aria-haspopup="dialog"
              onClick={() => layout.openMenu(item)}
              className={actionStyle}
              style={tileStyle(index)}
            >
              {content}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
