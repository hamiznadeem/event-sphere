import { useEffect, useState } from "react";
import { FiMap } from "react-icons/fi";
import AdminFloorMap from "../admin/floor/AdminFloorMap.jsx";
import FormField from "../common/FormField.jsx";
import Select from "../common/Select.jsx";
import Button from "../common/Button.jsx";
import Alert from "../common/Alert.jsx";
import { participationApi } from "../../services/exhibitorParticipationService.js";
import { getApiError } from "../../services/api.js";
import { expoImageUrl } from "../../services/adminExpoService.js";

export default function ApplicationBoothPicker({
  expoId,
  refresh,
  choice,
  onChoice,
  pending,
}) {
  const [floors, setFloors] = useState(null);
  const [floorId, setFloorId] = useState("");
  const [layout, setLayout] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    async function load() {
      const plans = await participationApi.listFloorPlans(expoId);
      if (!active) return;
      const available = plans.filter(
        (plan) => plan.availability?.available !== 0,
      );
      const floor =
        available.find((plan) => plan.id === floorId) || available[0];
      const data = floor
        ? await participationApi.getFloorPlan(expoId, floor.id)
        : null;
      if (!active) return;
      const hasBooths = data?.booths.some(
        (item) => item.status === "available",
      );
      const allFull = !hasBooths && available.length <= 1;
      setFloors(allFull ? [] : available);
      setLayout(data);
      setError("");
      // Never silently replace a selected booth with an application-only submission.
      onChoice((previous) => {
        if (previous?.id) {
          const stillAvailable = data?.booths.find(
            (item) => item.id === previous.id && item.status === "available",
          );
          return stillAvailable
            ? { ...stillAvailable, floorName: data.floorPlan.name }
            : null;
        }
        if (!allFull || (refresh > 0 && !previous)) return null;
        return { applicationOnly: true };
      });
    }
    load().catch((failure) => {
      if (!active) return;
      setError(getApiError(failure).message);
      onChoice(null);
    });
    return () => {
      active = false;
    };
  }, [expoId, refresh, floorId, retry, onChoice]);

  function choose(id) {
    const booth = layout.booths.find((item) => item.id === id);
    if (pending) return;
    if (booth?.status !== "available") {
      setNotice("That booth is unavailable. Choose a booth marked available.");
      onChoice(null);
      return;
    }
    setNotice("");
    onChoice({ ...booth, floorName: layout.floorPlan.name });
  }

  function reload() {
    setError("");
    setNotice("");
    setLayout(null);
    setFloors(null);
    onChoice(null);
    setRetry((value) => value + 1);
  }

  return (
    <section
      id="booth-selection"
      tabIndex={-1}
      className="account-form scroll-mt-4 min-w-0 space-y-4 rounded-[28px] bg-surface p-5 sm:p-6"
    >
      <h2 className="text-xl font-semibold tracking-tight">
        Choose your booth
      </h2>
      {error ? (
        <>
          <Alert tone="error" dynamic>
            {error}
          </Alert>
          <Button variant="outline" onClick={reload}>
            Retry floor plans
          </Button>
        </>
      ) : floors?.length === 0 ? (
        <>
          <p className="text-sm text-ink-secondary">
            No booths are currently available. You can submit your application
            now and request a booth after approval if one becomes available.
          </p>
          {!choice && (
            <Button
              variant="outline"
              onClick={() => onChoice({ applicationOnly: true })}
            >
              Continue without a booth
            </Button>
          )}
        </>
      ) : !layout ? (
        <p role="status">Checking booth availability…</p>
      ) : (
        <>
          <p className="text-sm text-ink-secondary">
            The organizer reviews your application and booth together. The booth
            is not held while you wait.
          </p>
          <FormField
            id="application-floor"
            label="Floor plan"
            labelIcon={FiMap}
          >
            <Select
              value={layout.floorPlan.id}
              disabled={pending}
              options={floors.map((floor) => ({
                value: floor.id,
                label: [floor.hallName, floor.name].filter(Boolean).join(" · "),
              }))}
              onChange={(event) => {
                setFloorId(event.target.value);
                setLayout(null);
                setNotice("");
                onChoice(null);
              }}
            />
          </FormField>
          <AdminFloorMap
            floor={{
              ...layout.floorPlan,
              backgroundImage: expoImageUrl(layout.floorPlan.backgroundImage),
            }}
            booths={layout.booths}
            selectedId={choice?.id}
            onSelect={choose}
          />
          {notice && (
            <Alert tone="warning" dynamic>
              {notice}
            </Alert>
          )}
          {choice?.id && (
            <div
              className="rounded-2xl bg-surface-soft p-4 text-sm"
              role="status"
            >
              <p className="font-semibold">
                Booth {choice.boothNumber} · {choice.floorName}
              </p>
              <p className="capitalize">
                {choice.type}{" "}
                {choice.size &&
                  ` · ${choice.size.width} × ${choice.size.length} m`}
              </p>
              {choice.facilities?.length > 0 && (
                <p>{choice.facilities.join(", ")}</p>
              )}
            </div>
          )}
          {!layout.booths.some((item) => item.status === "available") && (
            <Button variant="outline" onClick={reload}>
              Refresh availability
            </Button>
          )}
        </>
      )}
      {choice && (
        <a
          className="inline-flex min-h-11 items-center rounded-full bg-app px-4 text-sm font-semibold hover:bg-hover"
          href="#application-purpose"
        >
          Continue to application
        </a>
      )}
    </section>
  );
}
