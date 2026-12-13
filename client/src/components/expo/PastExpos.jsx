import { useState } from "react";
import ExpoGrid from "./ExpoGrid.jsx";
import { usePublicResource } from "../../hooks/usePublicResource.js";
import { listPastExpos } from "../../services/attendeeDiscoveryService.js";
import Pagination from "../common/Pagination.jsx";
import { CatalogState } from "./PublicStates.jsx";

export default function PastExpos() {
  const [page, setPage] = useState(1);
  const { data, isLoading, error, reload } = usePublicResource(page, () =>
    listPastExpos(page),
  );
  return (
    <section
      id="past"
      tabIndex={-1}
      aria-labelledby="past-title"
      className="space-y-5 scroll-mt-5"
    >
      <h2 id="past-title" className="text-3xl font-semibold">
        Past Expos
      </h2>
      <CatalogState isLoading={isLoading} error={error} onRetry={reload}>
        {data &&
          (data.expos.length ? (
            <>
              <ExpoGrid discovery cardHeading="h3" expos={data.expos} />
              <Pagination
                page={page}
                totalPages={data.pagination.totalPages}
                onPageChange={setPage}
              />
            </>
          ) : (
            <p className="text-ink-secondary">No past expos yet.</p>
          ))}
      </CatalogState>
    </section>
  );
}
