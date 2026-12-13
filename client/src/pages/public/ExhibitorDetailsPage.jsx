import {
  FiMapPin,
  FiMap,
  FiGlobe,
  FiArrowUpRight,
  FiMessageSquare,
  FiBox,
} from "react-icons/fi";
import { Link, useLocation, useParams } from "react-router-dom";
import PageMeta from "../../components/common/PageMeta.jsx";
import Avatar from "../../components/common/Avatar.jsx";
import EmptyState from "../../components/common/EmptyState.jsx";
import ExpoNavigation from "../../components/expo/ExpoNavigation.jsx";
import ProductCard from "../../components/exhibitor/ProductCard.jsx";
import {
  CatalogState,
  Unavailable,
} from "../../components/expo/PublicStates.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { usePublicResource } from "../../hooks/usePublicResource.js";
import {
  boothEvents,
  expoEvents,
  useExpoLive,
} from "../../hooks/useExpoLive.js";
import {
  findPublishedExhibitorBooth,
  getDiscoverableExpo,
  getExpoExhibitor,
  isPublicId,
} from "../../services/attendeeDiscoveryService.js";
import { getMyExpoRegistration } from "../../services/attendeeRegistrationService.js";
import { companyLogoUrl } from "../../services/exhibitorCompanyService.js";
import { productImageUrl } from "../../services/exhibitorRecordsService.js";
import { safeWebsite } from "../../utils/safeWebsite.js";

const events = [...expoEvents, ...boothEvents];
const actionClass =
  "flex min-h-11 items-center gap-2 justify-center rounded-full bg-action px-5 py-3 text-sm font-semibold text-action-text hover:opacity-90";

export default function ExhibitorDetailsPage() {
  const { expoId, exhibitorId } = useParams();
  const valid = isPublicId(expoId) && isPublicId(exhibitorId);
  const key = expoId + ":" + exhibitorId;
  const profile = usePublicResource(valid ? key : null, async () => {
    const [expo, exhibitor] = await Promise.all([
      getDiscoverableExpo(expoId),
      getExpoExhibitor(expoId, exhibitorId),
    ]);
    return { expo, exhibitor };
  });
  const { expo, exhibitor } = profile.data || {};
  const allocation = usePublicResource(exhibitor ? key : null, () =>
    findPublishedExhibitorBooth(expoId, exhibitor.id),
  );
  useExpoLive(
    valid ? expoId : null,
    () => {
      profile.reload();
      allocation.reload();
    },
    { events },
  );

  if (!valid || profile.error?.response?.status === 404)
    return <Unavailable title="Exhibitor unavailable" />;
  const website = safeWebsite(exhibitor?.website);
  const { booth, floor } = allocation.data || {};
  return (
    <CatalogState {...profile} onRetry={profile.reload}>
      {expo && exhibitor && (
        <div className="mx-auto max-w-[1120px] space-y-6 wrap-anywhere">
          <PageMeta
            title={exhibitor.companyName}
            description={exhibitor.companyDescription}
          />
          <ExpoNavigation expo={expo} />
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_330px]">
            <section className="min-w-0 space-y-5 rounded-[28px] bg-surface p-5 sm:p-7">
              <div className="flex flex-wrap items-center gap-4">
                <Avatar
                  size="lg"
                  name={exhibitor.companyName}
                  src={companyLogoUrl(exhibitor.logo)}
                />
                <div className="min-w-0 space-y-2">
                  <h1 className="text-3xl font-semibold tracking-tight sm:text-[40px] sm:leading-tight">
                    {exhibitor.companyName}
                  </h1>
                  <div className="flex flex-wrap items-center gap-3 text-sm text-ink-secondary">
                    <span className="rounded-full bg-[var(--tile-blue)] px-3 py-1.5 font-semibold text-[var(--tile-text)]">
                      {exhibitor.industry}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <FiMapPin aria-hidden="true" />
                      {[exhibitor.city, exhibitor.country]
                        .filter(Boolean)
                        .join(", ")}
                    </span>
                  </div>
                </div>
              </div>
              <p className="whitespace-pre-line border-t border-line pt-5 leading-relaxed text-ink-secondary">
                {exhibitor.companyDescription}
              </p>
              {website && (
                <a
                  href={website}
                  aria-label="Visit company website (new tab)"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center gap-2 rounded-full bg-surface-soft px-4 text-sm font-semibold hover:bg-hover"
                >
                  <FiGlobe aria-hidden="true" className="shrink-0" />
                  Visit company website
                  <FiArrowUpRight aria-hidden="true" className="shrink-0" />
                </a>
              )}
            </section>
            <aside className="min-w-0 space-y-4 rounded-[28px] bg-surface p-5 sm:p-6">
              <h2 className="flex items-center gap-3 text-xl font-semibold tracking-tight">
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[var(--tile-mint)] text-[var(--tile-text)]">
                  <FiMapPin aria-hidden="true" />
                </span>
                Find us at the Expo
              </h2>
              <p className="text-sm text-ink-secondary">{expo.title}</p>
              <CatalogState {...allocation} onRetry={allocation.reload}>
                {booth ? (
                  <p className="space-y-1 rounded-[20px] bg-surface-soft p-4 text-sm text-ink-secondary">
                    <Link
                      className="flex items-center justify-between gap-3 text-lg font-semibold text-ink hover:text-accent"
                      to={`/expos/${expoId}/floor-plan?floorPlanId=${floor.id}&boothId=${booth.id}`}
                    >
                      Booth {booth.boothNumber}{" "}
                      <FiArrowUpRight aria-hidden="true" />
                    </Link>
                    <span className="block">
                      {[floor.hallName, booth.name].filter(Boolean).join(" · ")}
                    </span>
                  </p>
                ) : (
                  <p className="text-ink-secondary">
                    No public booth allocation is available.
                  </p>
                )}
              </CatalogState>
              <Link
                className="flex min-h-11 items-center justify-center gap-2 rounded-full border border-line px-4 text-sm font-semibold hover:bg-hover"
                to={`/expos/${expoId}/floor-plan`}
              >
                <FiMap aria-hidden="true" />
                View floor plan
              </Link>
              <ExhibitorContact
                key={expoId}
                expoId={expoId}
                exhibitorId={exhibitor.id}
              />
            </aside>
          </div>
          <section className="space-y-5">
            <h2 className="flex items-center gap-3 text-2xl font-semibold tracking-tight">
              <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[var(--tile-lavender)] text-[var(--tile-text)]">
                <FiBox size={20} aria-hidden="true" />
              </span>
              Products & services
            </h2>
            {exhibitor.products?.length ? (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 [&>article]:min-w-0 [&>article]:p-2 [&_h3]:tracking-tight">
                {exhibitor.products.map((product) => (
                  <ProductCard
                    key={product.id}
                    product={{
                      ...product,
                      image: productImageUrl(product.image),
                    }}
                  />
                ))}
              </div>
            ) : (
              <EmptyState title="No products listed" />
            )}
          </section>
        </div>
      )}
    </CatalogState>
  );
}

function ExhibitorContact({ expoId, exhibitorId }) {
  const auth = useAuth();
  const { pathname, search } = useLocation();
  const user = auth?.user;
  const isAttendee = !auth?.isInitializing && user?.role === "attendee";
  const registration = usePublicResource(
    isAttendee ? `${user.id}:${expoId}` : null,
    () => getMyExpoRegistration(expoId),
  );

  if (auth?.isInitializing) return null;
  if (!user) {
    return (
      <>
        <Link
          className={actionClass}
          to="/login"
          state={{ publicReturnTo: pathname + search }}
        >
          <FiMessageSquare aria-hidden="true" />
          Sign in to connect
        </Link>
        <p className="text-sm text-ink-muted">
          Attendees with an active Expo registration can contact exhibitors.
        </p>
      </>
    );
  }
  if (!isAttendee) return null;
  return (
    <CatalogState {...registration} onRetry={registration.reload}>
      {registration.data?.isRegistered ? (
        <Link
          className={actionClass}
          to={`/attendee/messages?start=attendee_exhibitor&expoId=${expoId}&exhibitorId=${exhibitorId}`}
        >
          <FiMessageSquare aria-hidden="true" />
          Contact exhibitor
        </Link>
      ) : (
        <p className="text-sm text-ink-secondary">
          <Link className="inline-link" to={`/expos/${expoId}`}>
            Register for the Expo
          </Link>{" "}
          to contact this exhibitor.
        </p>
      )}
    </CatalogState>
  );
}
