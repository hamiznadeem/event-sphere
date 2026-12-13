function escapeCsvValue(value) {
  if (value === null) return "";
  if (typeof value !== "string") return String(value);
  // Prefix spreadsheet formula starters, including values with leading whitespace.
  const safe = /^(?:[\t\r\n]|\s*[=+@\-＝＋＠－])/.test(value)
    ? "'" + value
    : value;
  return '"' + safe.replaceAll('"', '""') + '"';
}

export function exportMetrics(data) {
  const rows = [["metric", "value"]];
  function append(path, value) {
    if (value instanceof Date) rows.push([path, value.toISOString()]);
    else if (value && typeof value === "object") {
      for (const [key, entry] of Object.entries(value)) {
        append(path ? path + "." + key : key, entry);
      }
    } else rows.push([path, value]);
  }
  append("", data);
  return (
    rows.map((row) => row.map(escapeCsvValue).join(",")).join("\r\n") + "\r\n"
  );
}
