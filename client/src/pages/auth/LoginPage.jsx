import { FiShield, FiMail, FiLock, FiArrowRight } from "react-icons/fi";
import { getApiError } from "../../services/api.js";
import { useAuth } from "../../context/AuthContext.jsx";
import { getRoleHome } from "../../constants/roles.js";
import { useRef, useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import PageMeta from "../../components/common/PageMeta.jsx";
import FormField from "../../components/common/FormField.jsx";
import Input from "../../components/common/Input.jsx";
import Button from "../../components/common/Button.jsx";
import AuthHeading from "../../components/auth/AuthHeading.jsx";
import AuthFormFeedback from "../../components/auth/AuthFormFeedback.jsx";
import PasswordInput from "../../components/auth/PasswordInput.jsx";
import {
  validateEmail,
  validatePassword,
  focusFirstError,
} from "../../utils/authValidation.js";

const publicExpoRoute =
  /^\/expos(?:\/[a-f0-9]{24}(?:\/exhibitors(?:\/[a-f0-9]{24})?|\/floor-plan|\/schedule(?:\/[a-f0-9]{24})?)?)?\/?$/i;

function publicReturnPath(value) {
  if (value === "/contact") return value;
  if (typeof value !== "string" || !value.startsWith("/expos")) return null;
  const url = new URL(value, window.location.origin);
  if (
    url.origin !== window.location.origin ||
    !publicExpoRoute.test(url.pathname)
  )
    return null;
  return url.pathname + url.search;
}

function signInDestination(role, state) {
  const { passId, applicationExpoId, publicReturnTo } = state || {};
  const validId = (id) => typeof id === "string" && /^[a-f0-9]{24}$/i.test(id);
  if (role === "attendee" && validId(passId))
    return "/attendee/registrations?registrationId=" + passId;
  if (role === "exhibitor" && validId(applicationExpoId))
    return "/exhibitor/applications/" + applicationExpoId;
  return publicReturnPath(publicReturnTo) || getRoleHome(role);
}

export default function LoginPage({
  isSubmitting: submittingProp = false,
  feedback: responseFeedback,
}) {
  const [pending, setPending] = useState(false);
  const submitting = useRef(false);
  const [filling, setFilling] = useState(false);
  const isSubmitting = pending || submittingProp || filling;
  const demoEnabled =
    import.meta.env.DEV &&
    import.meta.env.VITE_LOCAL_DEMO === "true" &&
    import.meta.env.VITE_API_URL === "http://localhost:5000/api" &&
    window.location.hostname === "localhost";
  const auth = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [values, setValues] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState({});
  const [feedback, setFeedback] = useState(null);
  function handleChange(event) {
    const { name, value } = event.target;
    setValues({ ...values, [name]: value });
    setErrors({ ...errors, [name]: "" });
    setFeedback(null);
  }
  async function fillDemoAdmin() {
    setFilling(true);
    setFeedback(null);
    try {
      const response = await fetch("/__demo/admin", {
        method: "POST",
        mode: "same-origin",
        credentials: "omit",
      });
      if (!response.ok) throw new Error();
      const { email, password } = await response.json();
      setValues({ email, password });
      setErrors({});
    } catch {
      setFeedback({
        tone: "error",
        title: "Demo account unavailable",
        message: "Start the local demo server or enter your details manually.",
      });
    } finally {
      setFilling(false);
    }
  }
  async function handleSubmit(event) {
    event.preventDefault();
    if (isSubmitting || submitting.current) return;
    const nextErrors = {
      email: validateEmail(values.email),
      password: validatePassword(values.password),
    };
    setErrors(nextErrors);
    if (focusFirstError(event.currentTarget, nextErrors)) return;
    submitting.current = true;
    setPending(true);
    setFeedback(null);
    try {
      const user = await auth.login({
        email: values.email,
        password: values.password,
      });
      setValues({ email: "", password: "" });
      navigate(signInDestination(user.role, location.state), { replace: true });
    } catch (failure) {
      const result = getApiError(failure, ["email", "password"]);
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
        title="Sign In"
        description="Sign in to your EventSphere account."
      />
      <AuthHeading title="Welcome back.">
        Sign in to manage your expos, sessions and messages.
      </AuthHeading>
      <form
        noValidate
        onSubmit={handleSubmit}
        className="account-form space-y-5"
        aria-busy={isSubmitting}
      >
        <FormField
          id="login-email"
          label="Email address"
          labelIcon={FiMail}
          required
          error={errors.email}
        >
          <Input
            name="email"
            placeholder="you@example.com"
            type="email"
            autoComplete="username"
            value={values.email}
            onChange={handleChange}
            disabled={isSubmitting}
          />
        </FormField>
        <FormField
          id="login-password"
          label="Password"
          labelIcon={FiLock}
          required
          error={errors.password}
        >
          <PasswordInput
            name="password"
            placeholder="Enter your password"
            autoComplete="current-password"
            value={values.password}
            onChange={handleChange}
            disabled={isSubmitting}
          />
        </FormField>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          {demoEnabled && (
            <button
              type="button"
              disabled={isSubmitting}
              onClick={fillDemoAdmin}
              className="inline-flex items-center gap-1.5 rounded-full bg-surface-soft px-3 py-2 font-semibold text-ink hover:bg-hover disabled:opacity-60"
            >
              <FiShield aria-hidden="true" />
              {filling ? "Filling…" : "Fill demo admin"}
            </button>
          )}
          <Link to="/forgot-password" className="inline-link ml-auto">
            Forgot password?
          </Link>
        </div>
        <AuthFormFeedback
          feedback={
            responseFeedback ||
            feedback ||
            (location.state?.message
              ? { title: "Account recovery", message: location.state.message }
              : null)
          }
        />
        <Button
          trailingIcon={<FiArrowRight aria-hidden="true" size={18} />}
          type="submit"
          loading={isSubmitting}
          className="w-full"
        >
          Sign In
        </Button>
      </form>
      <p className="mt-6 text-sm text-ink-secondary">
        New to EventSphere?{" "}
        <Link to="/register" className="inline-link">
          Create an account
        </Link>
      </p>
      <Link to="/" className="inline-link mt-5 inline-block text-sm">
        Back to EventSphere
      </Link>
    </>
  );
}
