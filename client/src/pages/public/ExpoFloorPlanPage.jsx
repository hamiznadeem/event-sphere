import { FiLayers, FiGrid, FiMapPin, FiInfo } from "react-icons/fi";
import { Link, useParams, useSearchParams } from "react-router-dom";
import FloorPlanViewer from "../../components/booth/FloorPlanViewer.jsx";
import EmptyState from "../../components/common/EmptyState.jsx";
import FormField from "../../components/common/FormField.jsx";
import PageHeader from "../../components/common/PageHeader.jsx";
import PageMeta from "../../components/common/PageMeta.jsx";
import Select from "../../components/common/Select.jsx";
import ExpoNavigation from "../../components/expo/ExpoNavigation.jsx";
import {
  CatalogState,
  Unavailable,
} from "../../components/expo/PublicStates.jsx";
import { useBoothView } from "../../hooks/useBoothView.js";
import {
  boothEvents,
  expoEvents,
  useExpoLive,
} from "../../hooks/useExpoLive.js";
import { usePublicResource } from "../../hooks/usePublicResource.js";
import { expoImageUrl } from "../../services/adminExpoService.js";
import {
  getDiscoverableExpo,
  getPublishedFloorPlan,
  isPublicId,
  listPublishedFloorPlans,
} from "../../services/attendeeDiscoveryService.js";

const floorEvents = [...expoEvents, ...boothEvents];

export default function ExpoFloorPlanPage() {
  const { expoId } = useParams();
  const [params, setParams] = useSearchParams();
  const validExpo = isPublicId(expoId);
  const requestedFloor = params.get("floorPlanId");
  const requestedBooth = params.get("boothId");
  const catalog = usePublicResource(validExpo ? expoId : null, () =>
    Promise.all([getDiscoverableExpo(expoId), listPublishedFloorPlans(expoId)]),
  );
  const [expo, floors = []] = catalog.data || [];
  const floorId = requestedFloor || floors[0]?.id;
  const floorExists = floors.some((item) => item.id === floorId);
  const detail = usePublicResource(
    floorExists ? `${expoId}:${floorId}` : null,
    () => getPublishedFloorPlan(expoId, floorId),
  );
  const { attendee, record } = useBoothView(expoId);
  useExpoLive(
    validExpo ? expoId : null,
    () => {
      catalog.reload();
      detail.reload();
    },
    { events: floorEvents },
  );

  if (!validExpo || catalog.error?.response?.status === 404)
    return <Unavailable />;

  function chooseFloor(next) {
    setParams(next ? { floorPlanId: next } : {});
  }
  function chooseBooth(id) {
    if (!detail.data?.booths.some((booth) => booth.id === id)) return;
    setParams({ floorPlanId: floorId, boothId: id }, { replace: true });
    record(id);
  }
  const boothExists = detail.data?.booths.some(
    (booth) => booth.id === requestedBooth,
  );
  return (
    <CatalogState {...catalog} onRetry={catalog.reload}>
      {expo && (
        <div className="mx-auto max-w-[1120px] space-y-6 wrap-anywhere">
          <PageMeta
            title={`Floor plan · ${expo.title}`}
            description="Explore published floor plans and public booth details."
          />
          <ExpoNavigation expo={expo} />
          <PageHeader title="Find your way around" description={expo.title} />
          {floors.length ? (
            <>
              <div className="account-form grid items-center gap-4 rounded-[28px] bg-surface p-4 sm:p-5 md:grid-cols-[minmax(0,1fr)_auto]">
                <FormField id="floor" label="Floor plan" labelIcon={FiLayers}>
                  <Select
                    className="rounded-full!"
                    value={floorExists ? floorId : ""}
                    options={[
                      ...(!floorExists
                        ? [{ value: "", label: "Select a published floor" }]
                        : []),
                      ...floors.map((item) => ({
                        value: item.id,
                        label: `${item.name} · ${item.hallName}`,
                      })),
                    ]}
                    onChange={(event) => chooseFloor(event.target.value)}
                  />
                </FormField>
                {floorExists &&
                  detail.data &&
                  !detail.error &&
                  !detail.isLoading && (
                    <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-[var(--tile-text)] md:mt-6">
                      <span className="inline-flex min-h-10 items-center gap-2 rounded-full bg-[var(--tile-mint)] px-4">
                        <FiMapPin aria-hidden="true" /> Floor{" "}
                        {detail.data.floorPlan.floorNumber}
                      </span>
                      <span className="inline-flex min-h-10 items-center gap-2 rounded-full bg-[var(--tile-blue)] px-4">
                        <FiGrid aria-hidden="true" />{" "}
                        {detail.data.booths.length}{" "}
                        {detail.data.booths.length === 1 ? "booth" : "booths"}
                      </span>
                    </div>
                  )}
              </div>
              {!floorExists || detail.error?.response?.status === 404 ? (
                <EmptyState
                  title="Floor plan unavailable"
                  description="Select a published floor plan to see the booths."
                />
              ) : (
                <CatalogState {...detail} onRetry={detail.reload}>
                  {detail.data && (
                    <>
                      {detail.data.floorPlan.description && (
                        <p className="text-ink-secondary">
                          {detail.data.floorPlan.description}
                        </p>
                      )}
                      {attendee && (
                        <p className="flex items-start gap-2 text-sm leading-relaxed text-ink-secondary">
                          <FiInfo
                            aria-hidden="true"
                            className="mt-1 shrink-0"
                          />
                          <span>
                            If you allow analytics, selecting a booth can record
                            a digital view.{" "}
                            <Link
                              to="/account?section=privacy"
                              className="inline-link"
                            >
                              Manage consent
                            </Link>
                          </span>
                        </p>
                      )}
                      {requestedBooth && !boothExists && (
                        <p role="status" className="text-sm text-ink-secondary">
                          That booth is unavailable on this floor plan.
                        </p>
                      )}
                      <div className="[&_[aria-label='Booth_status_legend']]:gap-x-5 [&_[aria-label='Booth_status_legend']]:gap-y-2 [&_aside]:min-w-0 [&_aside]:p-5 [&_aside_h2]:tracking-tight [&_aside_a]:font-semibold [&_button[aria-pressed=false]]:hover:bg-hover">
                        <FloorPlanViewer
                          floor={{
                            ...detail.data.floorPlan,
                            backgroundImage: expoImageUrl(
                              detail.data.floorPlan.backgroundImage,
                            ),
                          }}
                          booths={detail.data.booths}
                          selected={boothExists ? requestedBooth : ""}
                          onSelect={chooseBooth}
                        />
                      </div>
                    </>
                  )}
                </CatalogState>
              )}
            </>
          ) : (
            <EmptyState
              title="Floor plan not yet available"
              description="No published floor plan is available for this Expo."
            />
          )}
        </div>
      )}
    </CatalogState>
  );
}
