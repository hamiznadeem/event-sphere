import { FiBriefcase, FiX } from "react-icons/fi";
import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import PageHeader from "../../components/common/PageHeader.jsx";
import PageMeta from "../../components/common/PageMeta.jsx";
import SearchInput from "../../components/common/SearchInput.jsx";
import FormField from "../../components/common/FormField.jsx";
import Input from "../../components/common/Input.jsx";
import EmptyState from "../../components/common/EmptyState.jsx";
import Pagination from "../../components/common/Pagination.jsx";
import ExpoNavigation from "../../components/expo/ExpoNavigation.jsx";
import ExhibitorCard from "../../components/exhibitor/ExhibitorCard.jsx";
import {
  CatalogState,
  Unavailable,
} from "../../components/expo/PublicStates.jsx";
import { usePublicResource } from "../../hooks/usePublicResource.js";
import {
  boothEvents,
  expoEvents,
  useExpoLive,
} from "../../hooks/useExpoLive.js";
import {
  getDiscoverableExpo,
  isPublicId,
  listExpoExhibitors,
} from "../../services/attendeeDiscoveryService.js";
import { companyLogoUrl } from "../../services/exhibitorCompanyService.js";

const events = [...expoEvents, ...boothEvents];

export default function ExpoExhibitorsPage() {
  const { expoId } = useParams();
  if (!isPublicId(expoId)) return <Unavailable />;
  return <ExhibitorDirectory key={expoId} expoId={expoId} />;
}

function ExhibitorDirectory({ expoId }) {
  const [search, setSearch] = useState("");
  const [industry, setIndustry] = useState("");
  const [filters, setFilters] = useState({ search: "", industry: "", page: 1 });
  useEffect(() => {
    const timer = setTimeout(() => {
      const nextSearch = search.trim();
      const nextIndustry = industry.trim();
      setFilters((current) =>
        current.search === nextSearch && current.industry === nextIndustry
          ? current
          : { search: nextSearch, industry: nextIndustry, page: 1 },
      );
    }, 250);
    return () => clearTimeout(timer);
  }, [search, industry]);

  const expoState = usePublicResource(expoId, () =>
    getDiscoverableExpo(expoId),
  );
  const directory = usePublicResource(JSON.stringify([expoId, filters]), () =>
    listExpoExhibitors(expoId, { ...filters, limit: 12 }),
  );
  const expo = expoState.data;
  const items = directory.data?.exhibitors || [];
  const pagination = directory.data?.pagination;
  useExpoLive(
    expoId,
    () => {
      expoState.reload();
      directory.reload();
    },
    { events },
  );
  if (expoState.error?.response?.status === 404) return <Unavailable />;

  return (
    <CatalogState {...expoState} onRetry={expoState.reload}>
      {expo && (
        <div className="mx-auto max-w-[1120px] space-y-6 wrap-anywhere">
          <PageMeta
            title={`Exhibitors · ${expo.title}`}
            description="Discover the companies exhibiting at this Expo."
          />
          <ExpoNavigation expo={expo} />
          <PageHeader title="Meet the exhibitors" description={expo.title} />
          <div className="account-form grid items-end gap-4 rounded-[28px] bg-surface p-4 sm:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] sm:p-6">
            <SearchInput
              visibleLabel
              placeholder="Name, product or keyword"
              id="exhibitor-search"
              label="Search companies, products or keywords"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              onClear={() => setSearch("")}
              maxLength={100}
            />
            <FormField id="industry" label="Industry" labelIcon={FiBriefcase}>
              <Input
                value={industry}
                placeholder="Filter by industry"
                className="rounded-full!"
                maxLength={100}
                onChange={(event) => setIndustry(event.target.value)}
              />
            </FormField>
          </div>
          <CatalogState {...directory} onRetry={directory.reload}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              {pagination && (
                <p
                  role="status"
                  className="text-sm font-semibold text-ink-secondary"
                >
                  {pagination.totalExhibitors}{" "}
                  {pagination.totalExhibitors === 1
                    ? "exhibitor"
                    : "exhibitors"}
                </p>
              )}
              {(search || industry) && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setIndustry("");
                  }}
                  className="inline-flex min-h-10 items-center gap-2 rounded-full bg-surface px-4 text-sm font-semibold hover:bg-hover"
                >
                  <FiX aria-hidden="true" /> Clear filters
                </button>
              )}
            </div>
            {items.length ? (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((item) => (
                  <ExhibitorCard
                    key={item.id}
                    exhibitor={{ ...item, logo: companyLogoUrl(item.logo) }}
                    expoId={expoId}
                  />
                ))}
              </div>
            ) : (
              <EmptyState
                title="No exhibitors found"
                description="No public companies match this Expo and your search."
              />
            )}
            {pagination && (
              <Pagination
                page={pagination.currentPage}
                totalPages={pagination.totalPages}
                onPageChange={(page) =>
                  setFilters((current) => ({ ...current, page }))
                }
              />
            )}
          </CatalogState>
        </div>
      )}
    </CatalogState>
  );
}
