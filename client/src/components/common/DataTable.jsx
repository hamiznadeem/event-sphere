import EmptyState from "./EmptyState.jsx";
import Loader from "./Loader.jsx";

function DataTable({
  columns,
  rows,
  rowKey = "id",
  caption,
  loading = false,
  emptyMessage = "No records found.",
}) {
  if (loading) return <Loader label="Loading table" />;
  if (!rows.length) return <EmptyState title={emptyMessage} />;

  return (
    <div
      tabIndex={0}
      role="region"
      aria-label={caption || "Scrollable data table"}
      className="max-w-full overflow-x-auto rounded-[28px] border border-line bg-surface"
    >
      <table className="w-full min-w-[36rem] border-collapse text-left text-sm">
        <caption className="sr-only">{caption || "Data table"}</caption>
        <thead className="bg-surface-soft text-ink-secondary">
          <tr>
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                className="px-4 py-3 font-semibold"
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row[rowKey]}
              className="border-t border-line hover:bg-hover"
            >
              {columns.map((column) => (
                <td
                  key={column.key}
                  data-label={
                    typeof column.header === "string"
                      ? column.header
                      : undefined
                  }
                  className="px-4 py-3 align-top text-ink"
                >
                  {column.render ? column.render(row) : row[column.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default DataTable;
