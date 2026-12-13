import { Link } from "react-router-dom";
import EmptyState from "../common/EmptyState.jsx";
const tones = {
  available: "var(--es-success)",
  reserved: "var(--es-warning)",
  allocated: "var(--es-info)",
  unavailable: "var(--es-text-muted)",
};
export default function FloorPlanViewer({
  floor,
  booths,
  selected,
  onSelect,
  onExhibitor,
}) {
  const booth = booths.find((item) => item.id === selected);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-4" aria-label="Booth status legend">
        {Object.keys(tones).map((status) => (
          <span
            key={status}
            className="flex items-center gap-2 text-sm capitalize"
          >
            <span
              className="size-3 rounded-full"
              style={{ background: tones[status] }}
            />
            {status}
          </span>
        ))}
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_290px]">
        <div className="min-w-0 space-y-4">
          <div
            className="overflow-x-auto rounded-[28px] bg-surface p-4"
            role="region"
            aria-label="Floor plan map"
            tabIndex={0}
          >
            <svg
              viewBox={`0 0 ${floor.width} ${floor.height}`}
              className="min-w-[520px] w-full"
              role="img"
              aria-label={`${floor.name} booth map. Use the booth buttons below for keyboard selection.`}
            >
              <rect
                width={floor.width}
                height={floor.height}
                rx="20"
                fill="var(--es-surface-soft)"
              />
              {floor.backgroundImage && (
                <image
                  href={floor.backgroundImage}
                  width={floor.width}
                  height={floor.height}
                  preserveAspectRatio="none"
                  opacity="0.45"
                />
              )}
              {booths.map((item) => (
                <g
                  key={item.id}
                  onClick={() => onSelect(item.id)}
                  aria-hidden="true"
                  className="cursor-pointer"
                >
                  <rect
                    {...item.position}
                    rx="12"
                    fill="var(--es-surface)"
                    stroke={
                      item.id === selected
                        ? "var(--es-text)"
                        : tones[item.status]
                    }
                    strokeWidth={item.id === selected ? 5 : 2}
                  />
                  <text
                    x={item.position.x + 16}
                    y={item.position.y + 40}
                    fill="var(--es-text)"
                    fontSize="22"
                    fontWeight="600"
                  >
                    {item.boothNumber}
                  </text>
                  <text
                    x={item.position.x + 16}
                    y={item.position.y + 75}
                    fill={tones[item.status]}
                    fontSize="16"
                  >
                    {item.status}
                  </text>
                </g>
              ))}
            </svg>
          </div>
          <p className="text-xs text-ink-muted">
            Map units are logical coordinates; booth dimensions are measured
            separately in metres.
          </p>
          <h2 className="text-xl font-semibold">Choose a booth</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {booths.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-label={`${item.boothNumber} ${item.status}`}
                aria-pressed={selected === item.id}
                onClick={() => onSelect(item.id)}
                className={`min-h-14 rounded-2xl border px-3 py-3 text-left ${selected === item.id ? "border-ink bg-action text-action-text" : "border-line bg-surface"}`}
              >
                <span className="block font-semibold">{item.boothNumber}</span>
                <span className="text-xs capitalize">{item.status}</span>
              </button>
            ))}
          </div>
          {!booths.length && <EmptyState title="No booths published" />}
        </div>
        <aside
          aria-live="polite"
          className="space-y-4 rounded-[28px] bg-surface p-6"
        >
          <h2 className="text-2xl font-semibold">
            {booth ? `Booth ${booth.boothNumber}` : "A closer look"}
          </h2>
          {booth ? (
            <>
              <p>{booth.name || "Exhibition space"}</p>
              <p className="capitalize text-ink-secondary">
                {booth.type} · {booth.status}
              </p>
              <p className="text-sm">
                {booth.size.width} × {booth.size.length} metres
              </p>
              <p className="text-sm text-ink-secondary">{booth.description}</p>
              <p className="text-sm">{booth.facilities.join(", ")}</p>
              {booth.exhibitor &&
                (onExhibitor ? (
                  <button
                    type="button"
                    className="action-link"
                    onClick={() => onExhibitor(booth.exhibitor.id)}
                  >
                    {booth.exhibitor.companyName}
                  </button>
                ) : (
                  <Link
                    className="action-link"
                    to={`/expos/${floor.expo}/exhibitors/${booth.exhibitor.id}`}
                  >
                    {booth.exhibitor.companyName}
                  </Link>
                ))}
              <p className="text-xs text-ink-muted">
                View-only map. No booth reservations are made here.
              </p>
            </>
          ) : (
            <p className="text-ink-secondary">
              Select a booth on the map or from the accessible list to see its
              public details.
            </p>
          )}
        </aside>
      </div>
    </div>
  );
}
