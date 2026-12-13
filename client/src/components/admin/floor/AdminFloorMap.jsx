const colors = {
  available: "var(--es-success)",
  reserved: "var(--es-warning)",
  allocated: "var(--es-info)",
  unavailable: "var(--es-text-muted)",
};

export default function AdminFloorMap({ floor, booths, selectedId, onSelect }) {
  return (
    <div className="min-w-0 space-y-3">
      <div
        className="flex flex-wrap gap-3 text-xs"
        aria-label="Booth status legend"
      >
        {Object.entries(colors).map(([status, color]) => (
          <span key={status} className="flex items-center gap-2 capitalize">
            <span
              className="size-3 rounded-full"
              style={{ background: color }}
            />
            {status}
          </span>
        ))}
      </div>
      <div
        className="overflow-x-auto rounded-[28px] border border-line bg-surface p-4"
        role="region"
        aria-label="Floor plan map"
        tabIndex={0}
      >
        <svg
          viewBox={`0 0 ${floor.width} ${floor.height}`}
          className="min-w-[480px] w-full"
          role="img"
          aria-label={`${floor.name} map. Use the booth buttons below to select a booth.`}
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
              x="0"
              y="0"
              width={floor.width}
              height={floor.height}
              preserveAspectRatio="none"
              opacity="0.45"
            />
          )}
          {booths.map((booth) => (
            <g
              key={booth.id}
              aria-hidden="true"
              onClick={() => onSelect(booth.id)}
              className="cursor-pointer"
            >
              <rect
                {...booth.position}
                rx="10"
                fill="var(--es-surface)"
                stroke={
                  selectedId === booth.id
                    ? "var(--es-text)"
                    : colors[booth.status]
                }
                strokeWidth={selectedId === booth.id ? 5 : 3}
              />
              <text
                x={booth.position.x + 12}
                y={booth.position.y + 32}
                fontSize="20"
                fontWeight="600"
                fill="var(--es-text)"
              >
                {booth.boothNumber}
              </text>
            </g>
          ))}
        </svg>
      </div>
      <p className="text-xs text-ink-muted">
        Map units position booths; physical sizes are measured separately in
        metres. The server checks boundaries and overlap.
      </p>
      <div className="flex flex-wrap gap-2">
        {booths.map((booth) => (
          <button
            key={booth.id}
            type="button"
            onClick={() => onSelect(booth.id)}
            aria-pressed={selectedId === booth.id}
            className={`rounded-2xl border px-3 py-2 text-sm ${selectedId === booth.id ? "border-ink bg-action text-action-text" : "border-line bg-surface"}`}
          >
            {booth.boothNumber} · {booth.status}
          </button>
        ))}
      </div>
    </div>
  );
}
