import { FiSearch, FiX } from "react-icons/fi";
import IconButton from "./IconButton.jsx";
import Input from "./Input.jsx";

function SearchInput({
  label = "Search",
  visibleLabel = false,
  placeholder = label,
  value,
  onChange,
  onClear,
  ...props
}) {
  return (
    <div className="relative">
      <label
        className={
          visibleLabel
            ? "mb-2 ml-1 flex items-center gap-2 text-sm font-semibold tracking-tight"
            : "sr-only"
        }
        htmlFor={props.id || "search-input"}
      >
        {visibleLabel && (
          <FiSearch
            size={16}
            aria-hidden="true"
            className="text-ink-secondary"
          />
        )}
        {label}
      </label>
      {!visibleLabel && (
        <FiSearch
          aria-hidden="true"
          className="pointer-events-none absolute left-3 top-3.5 text-ink-muted"
        />
      )}
      <Input
        id={props.id || "search-input"}
        type="search"
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        className={
          visibleLabel
            ? "rounded-full! bg-surface-soft pl-4 pr-12"
            : "rounded-full! bg-surface-soft pl-10 pr-12"
        }
        {...props}
      />
      {value && onClear && (
        <IconButton
          label="Clear search"
          icon={<FiX />}
          onClick={onClear}
          className="absolute right-0 bottom-0"
        />
      )}
    </div>
  );
}

export default SearchInput;
