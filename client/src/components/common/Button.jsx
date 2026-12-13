const variants = {
  primary: "bg-action text-action-text hover:opacity-90",
  secondary: "bg-surface-soft text-ink hover:bg-hover",
  outline: "border border-line bg-surface text-ink hover:bg-hover",
  destructive: "bg-error text-error-action-text hover:opacity-90",
  ghost: "text-ink-secondary hover:bg-hover hover:text-ink",
};

const sizes = {
  sm: "min-h-9 px-3 text-sm",
  md: "min-h-11 px-4 text-sm",
};

function Button({
  children,
  variant = "primary",
  size = "md",
  loading = false,
  disabled = false,
  className = "",
  type = "button",
  leadingIcon,
  trailingIcon,
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`inline-flex items-center justify-center gap-2 rounded-2xl font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-55 ${variants[variant] || variants.primary} ${sizes[size] || sizes.md} ${className}`}
      {...props}
    >
      {loading ? (
        <span
          aria-hidden="true"
          className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent"
        />
      ) : (
        leadingIcon
      )}
      <span>{loading ? "Please wait…" : children}</span>
      {!loading && trailingIcon}
    </button>
  );
}

export default Button;
