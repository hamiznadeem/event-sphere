import Button from "./Button.jsx";

function IconButton({
  label,
  icon,
  variant = "ghost",
  className = "",
  ...props
}) {
  return (
    <Button
      aria-label={label}
      title={label}
      variant={variant}
      className={`min-w-12 min-h-12 rounded-full! bg-surface px-0! ${className}`}
      {...props}
    >
      <span aria-hidden="true">{icon}</span>
    </Button>
  );
}

export default IconButton;
