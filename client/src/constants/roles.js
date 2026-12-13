export const USER_ROLES = {
  ADMIN: "admin",
  EXHIBITOR: "exhibitor",
  ATTENDEE: "attendee",
};

export const PUBLIC_SIGNUP_ROLES = [USER_ROLES.EXHIBITOR, USER_ROLES.ATTENDEE];

export function getRoleHome(role) {
  return (
    { admin: "/admin", exhibitor: "/exhibitor", attendee: "/attendee" }[role] ||
    "/"
  );
}
