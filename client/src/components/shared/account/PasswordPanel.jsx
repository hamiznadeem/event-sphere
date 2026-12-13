import { FiLock, FiCheckCircle, FiShield } from "react-icons/fi";
import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import AuthFormFeedback from "../../auth/AuthFormFeedback.jsx";
import PasswordInput from "../../auth/PasswordInput.jsx";
import PasswordRequirements from "../../auth/PasswordRequirements.jsx";
import Button from "../../common/Button.jsx";
import FormField from "../../common/FormField.jsx";
import { useAuth } from "../../../context/AuthContext.jsx";
import { changePassword } from "../../../services/accountService.js";
import { getApiError } from "../../../services/api.js";
import {
  focusFirstError,
  validateConfirmation,
  validatePassword,
} from "../../../utils/authValidation.js";

const fields = [
  {
    name: "currentPassword",
    label: "Current password",
    autoComplete: "current-password",
  },
  { name: "newPassword", label: "New password", autoComplete: "new-password" },
  {
    name: "confirmation",
    label: "Confirm new password",
    autoComplete: "new-password",
  },
];
const blank = { currentPassword: "", newPassword: "", confirmation: "" };

export default function PasswordPanel() {
  const { clearSession } = useAuth();
  const navigate = useNavigate();
  const [values, setValues] = useState(blank);
  const [errors, setErrors] = useState({});
  const [feedback, setFeedback] = useState(null);
  const [pending, setPending] = useState(false);
  const submitting = useRef(false);

  function handleChange({ target: { name, value } }) {
    setValues({ ...values, [name]: value });
    setErrors({
      ...errors,
      [name]: "",
      ...(name === "newPassword" && { confirmation: "" }),
    });
    setFeedback(null);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting.current) return;
    const { currentPassword, newPassword, confirmation } = values;
    const nextErrors = {
      currentPassword: validatePassword(currentPassword),
      newPassword:
        validatePassword(newPassword) ||
        (currentPassword === newPassword ? "Choose a different password." : ""),
      confirmation: validateConfirmation(newPassword, confirmation),
    };
    setErrors(nextErrors);
    setFeedback(null);
    if (focusFirstError(event.currentTarget, nextErrors)) return;

    submitting.current = true;
    setPending(true);
    try {
      await changePassword({ currentPassword, newPassword });
      setValues(blank);
      clearSession();
      navigate("/login", {
        replace: true,
        state: { message: "Password changed. Please sign in again." },
      });
    } catch (error) {
      const result = getApiError(error, ["currentPassword", "newPassword"]);
      setErrors(result.errors);
      setFeedback({ tone: "error", message: result.message });
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  return (
    <section
      className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,.6fr)]"
      aria-labelledby="account-password"
    >
      <div className="rounded-[28px] bg-surface p-5 sm:p-7">
        <h2 id="account-password" className="text-xl font-semibold">
          Change password
        </h2>
        <form
          noValidate
          className="account-form mt-5 space-y-5"
          onSubmit={handleSubmit}
          aria-busy={pending}
        >
          {fields.map(({ name, label, autoComplete }) => (
            <FormField
              key={name}
              id={`account-password-${name}`}
              label={label}
              labelIcon={name === "confirmation" ? FiCheckCircle : FiLock}
              required
              error={errors[name]}
            >
              <PasswordInput
                name={name}
                placeholder={
                  name === "confirmation"
                    ? "Repeat new password"
                    : name === "currentPassword"
                      ? "Enter current password"
                      : "Create a new password"
                }
                aria-describedby={
                  name === "newPassword" ? "password-rules" : undefined
                }
                visibilityLabel={label.toLowerCase()}
                autoComplete={autoComplete}
                value={values[name]}
                onChange={handleChange}
                disabled={pending}
              />
            </FormField>
          ))}
          <AuthFormFeedback feedback={feedback} />
          <Button
            className="px-6! max-sm:w-full"
            type="submit"
            loading={pending}
          >
            Change password
          </Button>
        </form>
      </div>
      <aside className="rounded-[28px] bg-surface p-5 sm:p-7">
        <h3 className="flex items-center gap-3 text-lg font-semibold">
          <span className="grid size-11 place-items-center rounded-full bg-[var(--tile-blue)] text-[var(--tile-text)]">
            <FiShield aria-hidden="true" />
          </span>
          Password security
        </h3>
        <p
          id="password-rules"
          className="my-5 text-sm leading-relaxed text-ink-secondary"
        >
          <PasswordRequirements />
        </p>
        <div className="rounded-[20px] bg-app px-4 pb-4 pt-2">
          {" "}
          <p className="mt-2 text-sm text-ink-secondary">
            Changing your password signs you out on all devices. Sign in again
            with the new password.
          </p>
        </div>
      </aside>
    </section>
  );
}
