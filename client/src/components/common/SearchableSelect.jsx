import { useState, useRef, useEffect } from "react";
import { FiCheck, FiChevronDown, FiSearch, FiX } from "react-icons/fi";
import Input from "./Input.jsx";

export default function SearchableSelect({
  id,
  label,
  options,
  value,
  onSelect,
  disabled,
  placeholder,
  ...props
}) {
  // Search text stays local until an option is chosen.
  const [query, setQuery] = useState(null);
  const [active, setActive] = useState(0);
  const [above, setAbove] = useState(false);
  const list = useRef(null);
  const open = query !== null && !disabled;
  const search = query?.trim().toLowerCase() || "";
  const matches = options.filter((option) =>
    option.label.toLowerCase().includes(search),
  );
  const selected = options.find((option) => option.value === value);
  const listId = id + "-list";

  useEffect(() => {
    if (open)
      list.current?.children[active]?.scrollIntoView?.({ block: "nearest" });
  }, [active, open, query]);

  function show(input) {
    const rect = input.getBoundingClientRect();
    setAbove(
      window.innerHeight - rect.bottom < 240 &&
        rect.top > window.innerHeight - rect.bottom,
    );
    setQuery("");
    setActive(Math.max(0, options.indexOf(selected)));
  }

  function choose(next) {
    setQuery(null);
    if (next !== value) onSelect(next);
  }

  function handleKey(event) {
    if (event.nativeEvent.isComposing) return;
    if (event.key === "Escape" && open) {
      event.preventDefault();
      setQuery(null);
    } else if (event.key === "Enter" && open) {
      event.preventDefault();
      if (matches[active]) choose(matches[active].value);
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) return show(event.currentTarget);
      const step = event.key === "ArrowDown" ? 1 : -1;
      if (matches.length)
        setActive((active + step + matches.length) % matches.length);
    }
  }

  return (
    <div className="relative">
      <Input
        {...props}
        id={id}
        role="combobox"
        autoComplete="off"
        aria-autocomplete="list"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={
          open && matches[active] ? listId + "-" + active : undefined
        }
        disabled={disabled}
        placeholder={open ? "Search " + label.toLowerCase() : placeholder}
        value={open ? query : selected?.label || ""}
        className="pr-12"
        onFocus={(event) => show(event.currentTarget)}
        onClick={(event) => {
          if (!open) show(event.currentTarget);
        }}
        onBlur={() => setQuery(null)}
        onChange={(event) => {
          setQuery(event.target.value);
          setActive(0);
        }}
        onKeyDown={handleKey}
      />
      {open && (query || value) ? (
        <button
          type="button"
          aria-label={
            "Clear " + label.toLowerCase() + (query ? " search" : " selection")
          }
          className="absolute right-1 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-full hover:bg-hover"
          onMouseDown={(event) => event.preventDefault()}
          tabIndex={-1}
          onClick={() => {
            if (query) {
              setQuery("");
              setActive(0);
            } else choose("");
          }}
        >
          <FiX aria-hidden="true" />
        </button>
      ) : (
        <span
          className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-ink-secondary"
          aria-hidden="true"
        >
          {open ? <FiSearch /> : <FiChevronDown size={18} />}
        </span>
      )}
      {open && (
        <div
          className={`absolute z-30 w-full rounded-2xl border border-line bg-surface p-1.5 shadow-lg ${above ? "bottom-full mb-2" : "top-full mt-2"}`}
        >
          <ul
            ref={list}
            id={listId}
            role="listbox"
            aria-label={label + " options"}
            className="max-h-[min(32dvh,14rem)] overflow-y-auto overscroll-contain"
          >
            {matches.map((option, index) => (
              <li
                key={option.value}
                role="option"
                id={listId + "-" + index}
                aria-selected={value === option.value}
                className={`flex min-h-11 cursor-pointer items-center justify-between gap-2 rounded-xl px-3 text-sm wrap-anywhere ${active === index ? "bg-action text-action-text" : "hover:bg-hover"}`}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(option.value)}
              >
                {option.label}
                {option.value === value && <FiCheck aria-hidden="true" />}
              </li>
            ))}
          </ul>
          {!matches.length && (
            <p role="status" className="p-3 text-sm text-ink-secondary">
              No matches. Clear search to choose Other.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
