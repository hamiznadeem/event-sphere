import ExpoCard from "./ExpoCard.jsx";
import EmptyState from "../common/EmptyState.jsx";
export default function ExpoGrid({
  expos,
  discovery = false,
  emptyTitle = "No expos found",
  action,
  cardHeading,
}) {
  return expos.length ? (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {expos.map((expo) => (
        <ExpoCard
          discovery={discovery}
          key={expo.id}
          expo={expo}
          heading={cardHeading}
        />
      ))}
    </div>
  ) : (
    <EmptyState
      title={emptyTitle}
      description="Try a different search or return to all expos."
      action={action}
    />
  );
}
