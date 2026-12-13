import { PUBLIC_SIGNUP_ROLES } from "../constants/roles.js";

export function normalizeEmail(email) {
  return email.trim().toLowerCase();
}

export function validateEmail(value) {
  const email = value.trim();
  if (!email) return "Email is required";
  if ([...email].length > 254) return "Email must be 254 characters or fewer";
  // A simple usability check; the server's full email validator stays authoritative.
  if (!/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(email))
    return "Please enter a valid email address";
  return "";
}

export function validateName(value) {
  const name = value.trim();
  if ([...name].length < 2) return "Name must contain at least 2 characters";
  if (name.length > 100) return "Name must be 100 characters or fewer";
  return "";
}

export function validatePassword(password) {
  if (!password) return "Password is required";
  // Backend isLength counts Unicode characters; bcrypt limits UTF-8 bytes.
  if ([...password].length < 8)
    return "Password must contain at least 8 characters";
  if (new TextEncoder().encode(password).length > 72)
    return "Password must be at most 72 UTF-8 bytes";
  return "";
}

export function validateConfirmation(password, confirmation) {
  if (!confirmation) return "Please confirm your password";
  return password === confirmation ? "" : "Passwords must match";
}

export function validateRole(role) {
  return PUBLIC_SIGNUP_ROLES.includes(role)
    ? ""
    : "Choose exhibitor or attendee";
}

export function hasResetTokenShape(token) {
  return typeof token === "string" && /^[a-f0-9]{64}$/.test(token);
}

export function focusFirstError(form, errors) {
  const name = Object.keys(errors).find((key) => errors[key]);
  if (!name) return false;
  form.querySelector(`[name="${name}"]`)?.focus();
  return true;
}
