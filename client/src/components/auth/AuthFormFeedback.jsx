import Alert from "../common/Alert.jsx";

// Render safe server feedback as text; never render raw error objects.
export default function AuthFormFeedback({ feedback }) {
  if (!feedback) return null;
  return (
    <Alert dynamic tone={feedback.tone || "info"} title={feedback.title}>
      {feedback.message}
    </Alert>
  );
}
