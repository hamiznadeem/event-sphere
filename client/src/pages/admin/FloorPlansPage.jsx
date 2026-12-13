import {
  FiArrowLeft,
  FiPlus,
  FiX,
  FiMap,
  FiArrowUpRight,
  FiTrash2,
} from "react-icons/fi";
import PageHeader from "../../components/common/PageHeader.jsx";
import { useEffect, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { floorApi } from "../../services/adminFloorService.js";
import { getApiError } from "../../services/api.js";
import { useAuth } from "../../context/AuthContext.jsx";
import FloorForm from "../../components/admin/floor/FloorForm.jsx";
import PageMeta from "../../components/common/PageMeta.jsx";
import Button from "../../components/common/Button.jsx";
import Alert from "../../components/common/Alert.jsx";
import Loader from "../../components/common/Loader.jsx";
import ErrorState from "../../components/common/ErrorState.jsx";
import EmptyState from "../../components/common/EmptyState.jsx";
import Pagination from "../../components/common/Pagination.jsx";
import StatusBadge from "../../components/common/StatusBadge.jsx";
import ConfirmDialog from "../../components/common/ConfirmDialog.jsx";

import { useExpoLive, boothEvents } from "../../hooks/useExpoLive.js";

export default function FloorPlansPage() {
  const { expoId } = useParams();
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Number(params.get("page")) || 1);
  const [result, setResult] = useState(null);
  const [expo, setExpo] = useState(null);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [pending, setPending] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const [refresh, setRefresh] = useState(0);
  useExpoLive(expoId, () => setRefresh((value) => value + 1), {
    events: boothEvents,
  });
  useEffect(() => {
    let active = true;
    Promise.all([
      floorApi.expo(expoId),
      floorApi.list({ expoId, page, limit: 10 }),
    ])
      .then(([expoRecord, data]) => {
        if (active) {
          setExpo(expoRecord);
          setResult(data);
          setError("");
        }
      })
      .catch((failure) => {
        if (active) setError(getApiError(failure).message);
      });
    return () => {
      active = false;
    };
  }, [expoId, page, refresh]);
  async function create(values) {
    if (pending) return;
    setPending(true);
    setFeedback("");
    try {
      await floorApi.create({ expoId, ...values });
      setShowCreate(false);
      setFeedback("Floor plan created.");
      setRefresh((value) => value + 1);
    } catch (failure) {
      setFeedback(getApiError(failure).message);
    } finally {
      setPending(false);
    }
  }
  async function remove() {
    if (pending || !confirm) return;
    setPending(true);
    setFeedback("");
    try {
      await floorApi.remove(confirm);
      setConfirm(null);
      setFeedback("Floor plan deleted.");
      setRefresh((value) => value + 1);
    } catch (failure) {
      setFeedback(getApiError(failure).message);
    } finally {
      setPending(false);
    }
  }
  return (
    <section className="space-y-5 wrap-anywhere [&_button]:rounded-full">
      <PageMeta
        title="Manage floor plans"
        description="Administrator floor plans and booths"
      />
      <Link
        className="inline-flex min-h-11 items-center gap-2 rounded-full bg-surface px-4 text-sm font-semibold hover:bg-hover"
        to={`/admin/expos/${expoId}`}
      >
        <FiArrowLeft aria-hidden="true" />
        Back to Expo
      </Link>
      <PageHeader
        title="Floor plans"
        description={expo?.title || "Manage halls, maps and their booths."}
        action={
          expo?.createdBy === user?.id && (
            <Button
              aria-expanded={showCreate}
              leadingIcon={
                showCreate ? (
                  <FiX aria-hidden="true" />
                ) : (
                  <FiPlus aria-hidden="true" />
                )
              }
              onClick={() => setShowCreate((value) => !value)}
            >
              {showCreate ? "Close form" : "Create floor plan"}
            </Button>
          )
        }
      />
      {feedback && (
        <Alert dynamic title="Floor plan update">
          {feedback}
        </Alert>
      )}
      {showCreate && expo?.createdBy === user?.id && (
        <FloorForm onSave={create} pending={pending} />
      )}
      {error && (
        <ErrorState
          title="Floor plans unavailable"
          message={error}
          onRetry={() => setRefresh((value) => value + 1)}
        />
      )}
      {!result && !error && <Loader label="Loading floor plans" />}
      {result && !result.floorPlans.length && (
        <EmptyState
          title="No floor plans"
          description="Create the first floor plan for this Expo."
        />
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        {result?.floorPlans.map((floor) => (
          <article
            key={floor.id}
            className="min-w-0 rounded-[28px] bg-surface p-5 sm:p-6"
          >
            <div className="flex flex-wrap items-center gap-3">
              <span className="grid size-12 shrink-0 place-items-center rounded-full bg-[var(--tile-blue)] text-[var(--tile-text)]">
                <FiMap size={22} aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1 basis-28">
                <h2 className="text-xl font-semibold">{floor.name}</h2>
                <p className="text-sm text-ink-secondary">
                  {floor.hallName} · Floor {floor.floorNumber}
                </p>
              </div>
              <StatusBadge status={floor.isPublished ? "published" : "draft"} />
            </div>
            <p className="mt-5 border-t border-line pt-4 text-sm text-ink-secondary">
              {floor.width} × {floor.height} layout units
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-action px-4 py-2 hover:opacity-90 text-sm font-semibold text-action-text"
                to={`/admin/expos/${expoId}/floor-plans/${floor.id}`}
              >
                Open plan <FiArrowUpRight aria-hidden="true" />
              </Link>
              {floor.createdBy === user.id && (
                <Button
                  leadingIcon={<FiTrash2 aria-hidden="true" />}
                  variant="outline"
                  onClick={() => setConfirm(floor.id)}
                >
                  Delete
                </Button>
              )}
            </div>
          </article>
        ))}
      </div>
      <Pagination
        page={result?.pagination?.currentPage || page}
        totalPages={result?.pagination?.totalPages || 0}
        onPageChange={(value) => setParams({ page: String(value) })}
      />
      <ConfirmDialog
        open={Boolean(confirm)}
        title="Delete floor plan?"
        description="Only an eligible unpublished plan without linked booths can be deleted. The server will verify this."
        destructive
        pending={pending}
        onCancel={() => setConfirm(null)}
        onConfirm={remove}
      />
    </section>
  );
}
