import { FiUserCheck, FiUserX, FiUsers, FiGrid } from "react-icons/fi";

export default function RegistrationSummary({ summary, session = false }) {
  const stats = [
    [
      "Active",
      summary.activeRegistrations,
      FiUserCheck,
      "bg-[var(--tile-mint)]",
    ],
    [
      "Cancelled",
      summary.cancelledRegistrations,
      FiUserX,
      "bg-[var(--tile-lavender)]",
    ],
  ];
  if (session)
    stats.push([
      "Remaining seats",
      summary.remainingSeats ?? "Not required",
      FiGrid,
      "bg-[var(--tile-blue)]",
    ]);
  else
    stats.push(
      [
        "Capacity",
        summary.capacity ?? "Unlimited",
        FiUsers,
        "bg-[var(--tile-blue)]",
      ],
      [
        "Remaining",
        summary.remainingSlots ?? "Unlimited",
        FiGrid,
        "bg-[var(--tile-lime)]",
      ],
    );
  return (
    <dl
      className={`grid gap-3 ${session ? "sm:grid-cols-3" : "grid-cols-2 lg:grid-cols-4"}`}
    >
      {stats.map(([label, value, Icon, tone]) => (
        <div
          key={label}
          className="relative min-w-0 rounded-[24px] bg-surface p-4 sm:p-5"
        >
          <dt className="flex flex-wrap items-center gap-2 text-sm font-medium text-ink-secondary">
            <span
              className={`grid size-9 shrink-0 place-items-center rounded-full text-[var(--tile-text)] ${tone}`}
            >
              <Icon aria-hidden="true" size={17} />
            </span>
            {label}
          </dt>
          <dd className="mt-3 text-xl font-semibold tabular-nums tracking-tight sm:text-2xl">
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
