import { useExpoTiming } from "../../hooks/useExpoTiming.js";
import ExpoAvailability from "../../components/expo/ExpoAvailability.jsx";
import { expoTools } from "../../constants/navigation.js";
import {
  FiArrowLeft,
  FiEdit3,
  FiStar,
  FiChevronRight,
  FiImage,
  FiUpload,
  FiTrash2,
} from "react-icons/fi";
import { formatDate, formatTime } from "../../utils/dateFormat.js";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../../context/AuthContext.jsx";
import PageHeader from "../../components/common/PageHeader.jsx";
import Button from "../../components/common/Button.jsx";
import ConfirmDialog from "../../components/common/ConfirmDialog.jsx";
import Loader from "../../components/common/Loader.jsx";
import ErrorState from "../../components/common/ErrorState.jsx";
import Alert from "../../components/common/Alert.jsx";
import StatusBadge from "../../components/common/StatusBadge.jsx";
import {
  deleteExpo,
  getExpo,
  expoImageUrl,
  removeBanner,
  transitionExpo,
  uploadBanner,
} from "../../services/adminExpoService.js";
import { getApiError } from "../../services/api.js";

import { useExpoLive, expoEvents } from "../../hooks/useExpoLive.js";

export default function ExpoDetailPage() {
  const { expoId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [expo, setExpo] = useState(null);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [action, setAction] = useState("");
  const [pending, setPending] = useState(false);
  const [bannerFile, setBannerFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const previewRef = useRef("");
  useEffect(
    () => () => {
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    },
    [],
  );
  const [liveRefresh, setLiveRefresh] = useState(0);
  useExpoLive(expoId, () => setLiveRefresh((value) => value + 1), {
    events: expoEvents,
  });
  useEffect(() => {
    let active = true;
    getExpo(expoId)
      .then((value) => {
        if (active) setExpo(value);
      })
      .catch((failure) => {
        if (active) setError(getApiError(failure).message);
      });
    return () => {
      active = false;
    };
  }, [expoId, liveRefresh]);
  const timing = useExpoTiming(expo);
  const owned = expo?.createdBy === user?.id;
  async function runAction() {
    setPending(true);
    setFeedback("");
    try {
      if (action === "delete") {
        await deleteExpo(expoId);
        navigate("/admin/expos");
        return;
      }
      if (action === "remove-banner") await removeBanner(expoId);
      else await transitionExpo(expoId, action);
      setExpo(await getExpo(expoId));
      setAction("");
    } catch (failure) {
      setFeedback(getApiError(failure).message);
    } finally {
      setPending(false);
    }
  }
  function chooseBanner(event) {
    const file = event.target.files?.[0];
    if (previewRef.current) URL.revokeObjectURL(previewRef.current);
    previewRef.current = "";
    setBannerFile(null);
    setPreviewUrl("");
    if (!file) return;
    if (
      !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
      file.size > 5 * 1024 * 1024
    ) {
      setFeedback("Choose a JPEG, PNG or WebP banner up to 5 MB.");
      return;
    }
    previewRef.current = URL.createObjectURL(file);
    setPreviewUrl(previewRef.current);
    setBannerFile(file);
    setFeedback("");
  }
  async function upload() {
    if (!bannerFile) return;
    setPending(true);
    setFeedback("");
    try {
      await uploadBanner(expoId, bannerFile);
      setExpo(await getExpo(expoId));
      URL.revokeObjectURL(previewRef.current);
      previewRef.current = "";
      setPreviewUrl("");
      setBannerFile(null);
    } catch (failure) {
      setFeedback(getApiError(failure).message);
    } finally {
      setPending(false);
    }
  }
  if (error && !expo) return <ErrorState message={error} />;
  if (!expo) return <Loader label="Loading Expo" />;
  const dateLabel = (value) =>
    formatDate(value) + " · " + formatTime(value) + " UTC";
  const base = "/admin/expos/" + expoId;
  const links = [
    ...expoTools
      .filter(
        (tool) =>
          (!tool.owner || owned) &&
          tool.path !== "/edit" &&
          tool.path !== "/schedule/new",
      )
      .map((tool) => [tool.label, base + tool.path, tool.icon]),
    ["Feedback", "/admin/feedback?expoId=" + expoId, FiStar],
  ];
  const transitions =
    expo.status === "draft"
      ? ["publish"]
      : expo.status === "published"
        ? ["unpublish", "cancel", "complete"]
        : [];
  return (
    <div className="space-y-5 wrap-anywhere">
      <Link
        className="inline-flex min-h-11 items-center gap-2 rounded-full bg-surface px-4 text-sm font-semibold hover:bg-hover"
        to="/admin/expos"
      >
        <FiArrowLeft aria-hidden="true" />
        All Expos
      </Link>
      <PageHeader
        title={expo.title}
        action={
          owned && (
            <Link
              className="inline-flex min-h-11 items-center gap-2 rounded-full bg-action px-5 text-sm font-semibold text-action-text hover:opacity-90"
              to={base + "/edit"}
            >
              <FiEdit3 aria-hidden="true" />
              Edit Expo
            </Link>
          )
        }
        description={`${expo.city}, ${expo.country} · ${expo.venue}`}
      />
      {feedback && (
        <Alert tone="error" title="Action failed">
          {feedback}
        </Alert>
      )}
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section className="min-w-0 space-y-5 rounded-[28px] bg-surface p-4 sm:p-6">
          {expo.bannerImage && (
            <img
              className="max-h-80 w-full rounded-[24px] object-cover"
              src={expoImageUrl(expo.bannerImage)}
              alt={`${expo.title} banner`}
            />
          )}
          <StatusBadge status={expo.status} />
          <p className="whitespace-pre-wrap text-ink-secondary">
            {expo.description}
          </p>
          <dl className="grid gap-x-5 text-sm sm:grid-cols-2">
            {[
              ["Theme", expo.theme],
              ["Venue", expo.venue],
              ["Address", expo.address],
              [
                timing === "upcoming" || timing === "closed"
                  ? "Starts"
                  : "Started",
                dateLabel(expo.startDate),
              ],
              [timing === "ended" ? "Ended" : "Ends", dateLabel(expo.endDate)],
              [
                "Registration deadline",
                expo.registrationDeadline
                  ? dateLabel(expo.registrationDeadline)
                  : "Expo start",
              ],
              ["Timezone", expo.timezone],
              ["Attendee capacity", expo.attendeeCapacity ?? "Unlimited"],
              [
                "Registration",
                <span className="flex flex-wrap gap-1.5">
                  <ExpoAvailability
                    key={expo.updatedAt}
                    expo={expo}
                    timing={timing}
                    showOpen
                  />
                </span>,
              ],
            ].map(([label, value]) => (
              <div key={label} className="border-t border-line py-3">
                <dt className="text-ink-muted">{label}</dt>
                <dd className="mt-1 break-words font-medium">{value}</dd>
              </div>
            ))}
          </dl>
        </section>
        <aside className="min-w-0 space-y-4 [&_button]:rounded-full">
          <section className="rounded-[28px] bg-surface p-4 sm:p-5">
            <h2 className="mb-3 text-xl font-semibold tracking-tight">
              Manage Expo
            </h2>
            {links.map(([title, path, Icon]) => (
              <Link
                key={path}
                className="flex items-center gap-3 rounded-2xl p-2 text-sm font-semibold hover:bg-hover"
                to={path}
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-surface-soft">
                  <Icon size={18} aria-hidden="true" />
                </span>
                {title}
                <FiChevronRight className="ml-auto" aria-hidden="true" />
              </Link>
            ))}
            {!owned && (
              <p className="mt-3 text-sm text-ink-secondary">
                Only the Expo creator can edit or change its status.
              </p>
            )}
          </section>
          {owned && (
            <>
              <section className="space-y-3 rounded-[28px] bg-surface p-5 [&_button]:w-full">
                <h2 className="flex items-center gap-2 text-xl font-semibold tracking-tight">
                  <FiImage aria-hidden="true" />
                  Expo banner
                </h2>
                <label className="flex min-h-20 cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-control-line bg-surface-soft px-4 text-sm font-semibold hover:bg-hover focus-within:ring-2 focus-within:ring-accent">
                  <FiUpload aria-hidden="true" />
                  Upload banner
                  <input
                    className="sr-only"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={chooseBanner}
                    disabled={pending}
                    aria-describedby="banner-size"
                  />
                </label>
                <p className="text-xs text-ink-secondary" id="banner-size">
                  JPEG, PNG or WebP up to 5 MB.
                </p>
                {previewUrl && (
                  <img
                    src={previewUrl}
                    alt="Selected banner preview"
                    className="max-h-40 w-full rounded-2xl object-cover"
                  />
                )}
                {bannerFile && (
                  <Button onClick={upload} loading={pending}>
                    Save selected banner
                  </Button>
                )}
                {expo.bannerImage && (
                  <Button
                    variant="outline"
                    disabled={pending}
                    onClick={() => setAction("remove-banner")}
                  >
                    Remove banner
                  </Button>
                )}
              </section>
              <section className="space-y-3 rounded-[28px] bg-surface p-5 [&_button]:w-full">
                <h2 className="text-xl font-semibold tracking-tight">
                  Expo actions
                </h2>
                {transitions.map((item) => (
                  <Button
                    key={item}
                    variant="outline"
                    disabled={pending}
                    onClick={() => setAction(item)}
                  >
                    {item[0].toUpperCase() + item.slice(1)} Expo
                  </Button>
                ))}
                <Button
                  variant="destructive"
                  leadingIcon={<FiTrash2 aria-hidden="true" />}
                  disabled={pending}
                  onClick={() => setAction("delete")}
                >
                  Delete Expo
                </Button>
              </section>
            </>
          )}
        </aside>
      </div>
      <ConfirmDialog
        open={Boolean(action)}
        title={`${action.replace("-", " ")} Expo?`}
        description="The server will check the Expo state and related records before applying this change."
        confirmLabel="Confirm"
        destructive={["cancel", "delete", "remove-banner"].includes(action)}
        pending={pending}
        onConfirm={runAction}
        onCancel={() => setAction("")}
      />
    </div>
  );
}
