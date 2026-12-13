import { useEffect, useEffectEvent, useState } from "react";

export function usePublicResource(key, load) {
  const [revision, setRevision] = useState(0);
  const [response, setResponse] = useState(null);
  const request = useEffectEvent(load);
  const enabled = key !== null && key !== undefined;
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    void (async () => {
      try {
        const data = await request();
        if (active) setResponse({ key, revision, data });
      } catch (error) {
        if (active) setResponse({ key, revision, error });
      }
    })();
    return () => {
      active = false;
    };
  }, [enabled, key, revision]);
  const sameResource = enabled && response?.key === key;
  const current = sameResource && response.revision === revision;
  const hasData = sameResource && Object.hasOwn(response, "data");
  return {
    data: hasData ? response.data : undefined,
    error: current ? response.error : undefined,
    isLoading: enabled && !current && !hasData,
    reload: () => setRevision((value) => value + 1),
  };
}
