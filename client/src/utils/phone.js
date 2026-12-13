// Keep international formatting, but never allow letters or a second plus.
export function cleanPhone(value) {
  const cleaned = value.replace(/[^0-9+ ()-]/g, "").trimStart();
  return (cleaned.startsWith("+") ? "+" : "") + cleaned.replace(/\+/g, "");
}

export function isValidPhone(value) {
  const phone = value.trim();
  return (
    phone.length <= 40 &&
    /^\+?[0-9][0-9 ()-]*[0-9]$/.test(phone) &&
    /^\d{7,15}$/.test(phone.replace(/\D/g, ""))
  );
}
