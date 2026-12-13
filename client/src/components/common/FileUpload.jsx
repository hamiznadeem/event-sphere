import { useId } from "react";

function FileUpload({
  label,
  labelIcon: LabelIcon,
  required = false,
  accept,
  maxBytes,
  onChange,
  error,
  disabled = false,
}) {
  const id = useId();
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-sm font-medium text-ink">
        {LabelIcon && <LabelIcon aria-hidden="true" size={16} />}
        {label} {required && <span className="text-error">*</span>}
      </label>
      <input
        id={id}
        type="file"
        aria-required={required || undefined}
        accept={accept}
        disabled={disabled}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file)
            onChange(
              file,
              maxBytes && file.size > maxBytes ? "File is too large." : null,
            );
        }}
        className="block w-full rounded-2xl border border-control-line bg-surface p-2 text-sm text-ink file:mr-3 file:rounded-md file:border-0 file:bg-surface-soft file:px-3 file:py-2 file:text-ink"
      />
      {error && (
        <p id={`${id}-error`} className="text-sm text-error">
          {error}
        </p>
      )}
    </div>
  );
}

export default FileUpload;
