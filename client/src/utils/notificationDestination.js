const validId = (value) =>
  typeof value === "string" && /^[a-f0-9]{24}$/i.test(value);

export function notificationDestination(
  { relatedType, relatedId, expo, type },
  role,
) {
  if (!["admin", "exhibitor", "attendee"].includes(role) || !validId(relatedId))
    return null;
  if (relatedType === "conversation") return `/${role}/messages/${relatedId}`;
  if (relatedType === "supportTicket") return `/${role}/support/${relatedId}`;
  if (relatedType === "feedback") return `/${role}/feedback/${relatedId}`;
  if (relatedType === "application") {
    if (role === "admin" && validId(expo))
      return `/admin/expos/${expo}/applications/${relatedId}`;
    if (role === "exhibitor") return "/exhibitor/applications?view=mine";
  }
  if (relatedType === "reservation" && role === "exhibitor")
    return "/exhibitor/booths";
  if (role === "attendee") {
    if (relatedType === "eventRegistration" || type === "EXPO_CANCELLED")
      return "/attendee/registrations";
    if (relatedType === "sessionRegistration" || type === "SESSION_CANCELLED")
      return "/attendee/schedule";
    if (relatedType === "expo") return `/attendee?expoId=${relatedId}`;
    if (relatedType === "session" && validId(expo))
      return `/attendee?expoId=${expo}&sessionId=${relatedId}`;
  }
  if (relatedType === "expo" && role === "admin")
    return `/admin/expos/${relatedId}`;
  if (relatedType === "session" && role === "admin" && validId(expo))
    return `/admin/expos/${expo}/schedule`;
  return null;
}
