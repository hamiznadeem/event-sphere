import { FiArrowRight, FiLock, FiCheckCircle } from "react-icons/fi";
import { useAuth } from "../../context/AuthContext.jsx";
import { getApiError } from "../../services/api.js";
import * as authService from "../../services/authService.js";
import { useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import PageMeta from "../../components/common/PageMeta.jsx";
import FormField from "../../components/common/FormField.jsx";
import Button from "../../components/common/Button.jsx";
import AuthHeading from "../../components/auth/AuthHeading.jsx";
import AuthFormFeedback from "../../components/auth/AuthFormFeedback.jsx";
import PasswordInput from "../../components/auth/PasswordInput.jsx";
import Alert from "../../components/common/Alert.jsx";
import PasswordRequirements from "../../components/auth/PasswordRequirements.jsx";
import {
  hasResetTokenShape,
  validatePassword,
  validateConfirmation,
  focusFirstError,
} from "../../utils/authValidation.js";

export default function ResetPasswordPage({
  isSubmitting: submittingProp = false,
  feedback: responseFeedback,
}) {
  const [pending, setPending] = useState(false);
  const submitting = useRef(false);
  const isSubmitting = pending || submittingProp;
  const navigate = useNavigate();
  const auth = useAuth();
  const [params] = useSearchParams();
  const tokens = params.getAll("token");
  const token = tokens.length === 1 ? tokens[0] : "";
  const usableShape = hasResetTokenShape(token);
  const [values, setValues] = useState({ password: "", confirmPassword: "" });
  const [errors, setErrors] = useState({});
  const [feedback, setFeedback] = useState(null);
  function handleChange(event) {
    const { name, value } = event.target;
    setValues({ ...values, [name]: value });
    setErrors({
      ...errors,
      [name]: "",
      ...(name === "password" ? { confirmPassword: "" } : {}),
    });
    setFeedback(null);
  }
  async function handleSubmit(event) {
    event.preventDefault();
    if (isSubmitting || submitting.current || !usableShape) return;
    const nextErrors = {
      password: validatePassword(values.password),
      confirmPassword: validateConfirmation(
        values.password,
        values.confirmPassword,
      ),
    };
    setErrors(nextErrors);
    if (focusFirstError(event.currentTarget, nextErrors)) return;
    submitting.current = true;
    setPending(true);
    setFeedback(null);
    try {
      await authService.resetPassword({ token, password: values.password });
      setValues({ password: "", confirmPassword: "" });
      auth?.clearSession();
      navigate("/login", {
        replace: true,
        state: { message: "Password reset successful. Please sign in." },
      });
    } catch (failure) {
      const result = getApiError(failure, ["password"]);
      setErrors(result.errors);
      setFeedback({
        tone: "error",
        title: "Request unsuccessful",
        message: result.message,
      });
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }
  return (
    <>
      <PageMeta
        title="Reset Password"
        description="Choose a new EventSphere password."
      />
      <AuthHeading title="A fresh start.">
        Choose a new password for your account.
      </AuthHeading>
      {!usableShape ? (
        <Alert tone="warning" title="Reset link unavailable">
          This link is missing or has an unsupported format. Request a new reset
          link to continue.
        </Alert>
      ) : (
        <form
          noValidate
          onSubmit={handleSubmit}
          className="account-form reset-form space-y-4"
          aria-busy={isSubmitting}
        >
          <FormField
            id="reset-password"
            label="New password"
            labelIcon={FiLock}
            required
            error={errors.password}
          >
            <PasswordInput
              aria-describedby="reset-password-hint"
              name="password"
              placeholder="Create a new password"
              visibilityLabel="new password"
              autoComplete="new-password"
              value={values.password}
              onChange={handleChange}
              disabled={isSubmitting}
            />
          </FormField>
          <FormField
            id="reset-confirm"
            label="Confirm new password"
            labelIcon={FiCheckCircle}
            required
            error={errors.confirmPassword}
          >
            <PasswordInput
              name="confirmPassword"
              placeholder="Repeat new password"
              visibilityLabel="confirmed new password"
              autoComplete="new-password"
              value={values.confirmPassword}
              onChange={handleChange}
              disabled={isSubmitting}
            />
          </FormField>
          <p id="reset-password-hint" className="text-xs text-ink-secondary">
            <PasswordRequirements />
          </p>
          <AuthFormFeedback feedback={responseFeedback || feedback} />
          <Button
            trailingIcon={<FiArrowRight aria-hidden="true" size={18} />}
            type="submit"
            loading={isSubmitting}
            className="w-full"
          >
            Reset Password
          </Button>
        </form>
      )}
      <nav
        aria-label="Password recovery"
        className="mt-5 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm font-semibold"
      >
        <Link to="/forgot-password" className="inline-link">
          Request a New Reset Link
        </Link>
        <Link to="/login" className="inline-link">
          Back to Sign In
        </Link>
      </nav>
    </>
  );
}
