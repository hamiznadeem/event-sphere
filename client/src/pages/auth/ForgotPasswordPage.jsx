import { FiArrowRight, FiMail } from "react-icons/fi";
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
import { validateEmail, focusFirstError } from "../../utils/authValidation.js";

export default function ForgotPasswordPage({
  isSubmitting: submittingProp = false,
  feedback: responseFeedback,
}) {
  const [pending, setPending] = useState(false);
  const submitting = useRef(false);
  const isSubmitting = pending || submittingProp;
  const [email, setEmail] = useState("");
  const [errors, setErrors] = useState({});
  const [feedback, setFeedback] = useState(null);
  async function handleSubmit(event) {
    event.preventDefault();
    if (isSubmitting || submitting.current) return;
    const nextErrors = { email: validateEmail(email) };
    setErrors(nextErrors);
    if (focusFirstError(event.currentTarget, nextErrors)) return;
    submitting.current = true;
    setPending(true);
    setFeedback(null);
    try {
      await authService.forgotPassword({ email });
      setEmail("");
      setFeedback({
        title: "Request received",
        message:
          "If an active account matches this email, a password reset link will be sent. This acknowledgement does not confirm email delivery.",
      });
    } catch (failure) {
      const result = getApiError(failure, ["email"]);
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
        title="Forgot Password"
        description="Request password recovery for EventSphere."
      />
      <AuthHeading title="Forgot your password?">
        Enter your account email to request a reset link.
      </AuthHeading>
      <form
        noValidate
        onSubmit={handleSubmit}
        className="account-form space-y-5"
        aria-busy={isSubmitting}
      >
        <FormField
          id="forgot-email"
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
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              setErrors({});
              setFeedback(null);
            }}
            disabled={isSubmitting}
          />
        </FormField>
        <AuthFormFeedback feedback={responseFeedback || feedback} />
        <Button
          trailingIcon={<FiArrowRight aria-hidden="true" size={18} />}
          type="submit"
          loading={isSubmitting}
          className="w-full"
        >
          Request Reset Link
        </Button>
      </form>
      <Link
        to="/login"
        className="inline-link mt-6 mx-auto block w-fit text-sm"
      >
        Back to Sign In
      </Link>
    </>
  );
}
