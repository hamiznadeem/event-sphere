function ErrorState({
  title = "Something went wrong",
  message,
  onRetry,
  action,
  heading: Heading = "h3",
}) {
  return (
    <div
      role="alert"
      className="rounded-[28px] border border-error bg-error-soft p-6 text-error"
    >
      <Heading className="text-lg font-semibold">{title}</Heading>
      {message && <p className="mt-2 text-sm">{message}</p>}
      {(onRetry || action) && (
        <div className="mt-4 flex flex-wrap gap-3">
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="rounded-2xl border border-error px-4 py-2 text-sm font-semibold hover:opacity-80"
            >
              Try again
            </button>
          )}
          {action}
        </div>
      )}
    </div>
  );
}

export default ErrorState;
