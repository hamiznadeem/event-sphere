function Tabs({ pills = false, items, value, onChange, label = "Sections" }) {
  function handleKeyDown(event, index) {
    let nextIndex;
    if (event.key === "ArrowRight") nextIndex = (index + 1) % items.length;
    else if (event.key === "ArrowLeft")
      nextIndex = (index - 1 + items.length) % items.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = items.length - 1;
    else return;
    event.preventDefault();
    onChange(items[nextIndex].value);
    event.currentTarget.parentElement.children[nextIndex].focus();
  }

  return (
    <div
      role="tablist"
      aria-label={label}
      className={
        pills
          ? "inline-grid max-w-full grid-cols-2 gap-1 rounded-[26px] bg-surface p-1 sm:inline-flex sm:flex-wrap"
          : "flex max-w-full gap-1 overflow-x-auto border-b border-line"
      }
    >
      {items.map((item, index) => (
        <button
          key={item.value}
          type="button"
          role="tab"
          aria-selected={value === item.value}
          aria-controls={item.panelId}
          tabIndex={value === item.value ? 0 : -1}
          onClick={() => onChange(item.value)}
          onKeyDown={(event) => handleKeyDown(event, index)}
          className={
            pills
              ? `rounded-full px-3 py-2.5 sm:px-5 text-sm font-semibold ${value === item.value ? "bg-action text-action-text" : "text-ink-secondary hover:bg-hover"}`
              : `whitespace-nowrap border-b-2 px-4 py-3 text-sm font-semibold ${value === item.value ? "border-accent text-accent" : "border-transparent text-ink-secondary hover:text-ink"}`
          }
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}

export default Tabs;
