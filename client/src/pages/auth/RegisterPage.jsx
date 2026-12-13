import {
  FiMail,
  FiLock,
  FiArrowRight,
  FiUser,
  FiCheckCircle,
} from "react-icons/fi";
import { getApiError } from "../../services/api.js";
import * as authService from "../../services/authService.js";
import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import PageMeta from "../../components/common/PageMeta.jsx";
import FormField from "../../components/common/FormField.jsx";
import Input from "../../components/common/Input.jsx";
import Button from "../../components/common/Button.jsx";
import AuthHeading from "../../components/auth/AuthHeading.jsx";
import AuthFormFeedback from "../../components/auth/AuthFormFeedback.jsx";
import PasswordInput from "../../components/auth/PasswordInput.jsx";
import RoleSelector from "../../components/auth/RoleSelector.jsx";
import PasswordRequirements from "../../components/auth/PasswordRequirements.jsx";
import {
  validateEmail,
  validateName,
  validatePassword,
  validateConfirmation,
  validateRole,
  focusFirstError,
} from "../../utils/authValidation.js";

export default function RegisterPage({
  isSubmitting: submittingProp = false,
  feedback: responseFeedback,
}) {
  const [pending, setPending] = useState(false);
  const submitting = useRef(false);
  const isSubmitting = pending || submittingProp;
  const [values, setValues] = useState({
    name: "",
    email: "",
    password: "",
    confirmPassword: "",
    role: "attendee",
  });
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
    if (isSubmitting || submitting.current) return;
    const nextErrors = {
      role: validateRole(values.role),
      name: validateName(values.name),
      email: validateEmail(values.email),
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
      await authService.register(values);
      setValues({
        name: "",
        email: "",
        password: "",
        confirmPassword: "",
        role: "attendee",
      });
      setFeedback({
        tone: "success",
        title: "Registration successful",
        message: "Please sign in separately to continue.",
      });
    } catch (failure) {
      const result = getApiError(failure, [
        "name",
        "email",
        "password",
        "role",
      ]);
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
  if (feedback?.tone === "success")
    return (
      <>
        <PageMeta
          title="Registration successful"
          description="Your EventSphere account is ready."
        />
        <div role="status" className="space-y-4 py-6 text-center">
          <span className="mx-auto grid size-16 place-items-center rounded-full bg-[var(--tile-mint)] text-[var(--tile-text)]">
            <FiCheckCircle size={32} aria-hidden="true" />
          </span>
          <h1 className="text-3xl font-semibold tracking-tight">
            {feedback.title}
          </h1>
          <p className="text-ink-secondary">{feedback.message}</p>
        </div>
        <Link
          to="/login"
          autoFocus
          className="flex min-h-12 w-full items-center justify-center gap-3 rounded-full bg-action font-semibold text-action-text hover:opacity-90"
        >
          Sign in <FiArrowRight aria-hidden="true" />
        </Link>
      </>
    );
  return (
    <>
      <PageMeta
        title="Create Account"
        description="Join EventSphere as an attendee or exhibitor."
      />
      <AuthHeading title="Find your place.">
        Choose your role to create your EventSphere account.
      </AuthHeading>
      <form
        noValidate
        onSubmit={handleSubmit}
        className="account-form register-form grid grid-cols-1 gap-x-4 gap-y-4 min-[480px]:grid-cols-2"
        aria-busy={isSubmitting}
      >
        <RoleSelector
          value={values.role}
          onChange={handleChange}
          error={errors.role}
          disabled={isSubmitting}
        />
        <FormField
          id="register-name"
          label="Full name"
          labelIcon={FiUser}
          required
          error={errors.name}
        >
          <Input
            name="name"
            placeholder="Your full name"
            autoComplete="name"
            value={values.name}
            onChange={handleChange}
            disabled={isSubmitting}
          />
        </FormField>
        <FormField
          id="register-email"
          label="Email address"
          labelIcon={FiMail}
          required
          error={errors.email}
        >
          <Input
            name="email"
            placeholder="you@example.com"
            type="email"
            autoComplete="email"
            value={values.email}
            onChange={handleChange}
            disabled={isSubmitting}
          />
        </FormField>
        <FormField
          id="register-password"
          label="Password"
          labelIcon={FiLock}
          required
          error={errors.password}
        >
          <PasswordInput
            aria-describedby="register-password-hint"
            name="password"
            placeholder="Create a password"
            autoComplete="new-password"
            value={values.password}
            onChange={handleChange}
            disabled={isSubmitting}
          />
        </FormField>
        <FormField
          id="register-confirm"
          label="Confirm password"
          labelIcon={FiCheckCircle}
          required
          error={errors.confirmPassword}
        >
          <PasswordInput
            visibilityLabel="confirmed password"
            name="confirmPassword"
            placeholder="Repeat password"
            autoComplete="new-password"
            value={values.confirmPassword}
            onChange={handleChange}
            disabled={isSubmitting}
          />
        </FormField>
        <p id="register-password-hint" className="text-xs text-ink-secondary">
          <PasswordRequirements />
        </p>
        <p className="text-sm text-ink-secondary">
          <Link to="/privacy" className="inline-link">
            Privacy Policy
          </Link>{" "}
          (owner-review draft)
        </p>
        <AuthFormFeedback feedback={responseFeedback || feedback} />
        <Button
          trailingIcon={<FiArrowRight aria-hidden="true" size={18} />}
          type="submit"
          loading={isSubmitting}
          className="w-full"
        >
          Create Account
        </Button>
      </form>
      <p className="mt-6 text-sm text-ink-secondary">
        Already have an account?{" "}
        <Link to="/login" className="inline-link">
          Sign in
        </Link>
      </p>
    </>
  );
}
