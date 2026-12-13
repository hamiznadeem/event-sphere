import { useEffect, useState } from "react";
import { getApiError } from "../../../services/api.js";

export default function useAccountSetting(load) {
  const [value, setValue] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    load().then(
      (result) => {
        if (active) setValue(result);
      },
      (error) => {
        if (active) setLoadError(getApiError(error).message);
      },
    );
    return () => {
      active = false;
    };
  }, [load, attempt]);

  function retry() {
    setLoadError("");
    setAttempt((value) => value + 1);
  }

  return { value, setValue, loadError, retry };
}
