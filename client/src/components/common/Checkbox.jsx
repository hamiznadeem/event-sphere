function Checkbox({ id, label, className = "", ...props }) {
  return (
    <label
      className={`inline-flex items-start gap-3 text-sm text-ink ${className}`}
    >
      <input
        id={id}
        type="checkbox"
        className="mt-0.5 size-4 accent-accent"
        {...props}
      />
      <span>{label}</span>
    </label>
  );
}

export default Checkbox;
