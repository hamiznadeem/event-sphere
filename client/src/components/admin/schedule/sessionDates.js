export function displaySessionTime(value, timezone = "UTC") {
  if (!value) return "—";
  try {
    return new Intl.DateTimeFormat("en", {
      timeZone: timezone,
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(value));
  } catch {
    return new Date(value).toLocaleString();
  }
}

export function validOffsetDate(value) {
  return (
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/i.test(
      value,
    ) && !Number.isNaN(Date.parse(value))
  );
}

export function utcForApi(value) {
  return new Date(value).toISOString();
}
