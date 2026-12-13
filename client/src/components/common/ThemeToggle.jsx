import { FiCheck, FiMonitor, FiMoon, FiSun } from "react-icons/fi";
import { useTheme } from "../../context/ThemeContext.jsx";

const options = [
  { value: "light", label: "Light", Icon: FiSun },
  { value: "dark", label: "Dark", Icon: FiMoon },
  { value: "system", label: "System", Icon: FiMonitor },
];

function ThemeToggle({ menu = false }) {
  const { preference, setPreference } = useTheme();

  return (
    <div
      role="group"
      aria-label="Theme preference"
      className={
        menu
          ? "grid gap-1 p-2"
          : "inline-flex gap-1 rounded-full border border-line bg-surface p-1"
      }
    >
      {options.map(({ value, label, Icon }) => (
        <button
          key={value}
          type="button"
          aria-label={`Use ${label.toLowerCase()} theme`}
          aria-pressed={preference === value}
          title={label}
          onClick={(event) => {
            setPreference(value);
            if (menu) event.currentTarget.closest("[popover]")?.hidePopover();
          }}
          className={`flex items-center text-sm font-medium transition-colors ${menu ? "min-h-11 gap-3 rounded-2xl px-3" : "min-h-9 min-w-9 justify-center rounded-full sm:gap-2 sm:px-3"} ${preference === value ? "bg-action text-action-text" : "text-ink-secondary hover:bg-hover hover:text-ink"}`}
        >
          <Icon aria-hidden="true" size={17} />
          <span className={menu ? "" : "hidden sm:inline"}>{label}</span>
          {menu && preference === value && (
            <FiCheck aria-hidden="true" className="ml-auto" size={17} />
          )}
        </button>
      ))}
    </div>
  );
}

export default ThemeToggle;
