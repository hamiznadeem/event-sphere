import { FiCompass, FiBriefcase } from "react-icons/fi";
const roles = [
  {
    value: "attendee",
    label: "Attendee",
    description: "Discover expos and plan your visit.",
    Icon: FiCompass,
  },
  {
    value: "exhibitor",
    label: "Exhibitor",
    description: "Showcase your company at expos.",
    Icon: FiBriefcase,
  },
];
export default function RoleSelector({ value, onChange, error, disabled }) {
  return (
    <fieldset disabled={disabled} className="min-w-0">
      <legend className="mb-1 text-sm font-medium">
        Join as <span className="text-error">*</span>
      </legend>
      <div className="grid grid-cols-2 gap-2">
        {roles.map(({ value: role, label, description, Icon }) => (
          <label
            key={role}
            className={`flex cursor-pointer items-center gap-2 rounded-2xl border p-2 sm:p-3 ${value === role ? "border-action bg-surface" : "border-line bg-surface-soft"}`}
          >
            <input
              type="radio"
              name="role"
              value={role}
              checked={value === role}
              onChange={onChange}
              required
              aria-invalid={Boolean(error)}
              aria-describedby={error ? "role-error" : undefined}
              className="size-4 shrink-0 accent-action"
            />
            <span className="min-w-0">
              <Icon
                aria-hidden="true"
                size={17}
                className="mr-1.5 inline-block align-middle"
              />
              <span className="align-middle text-sm font-semibold">
                {label}
              </span>
              <span className="mt-1 hidden text-xs text-ink-secondary min-[480px]:block [@media(max-height:760px)]:hidden">
                {description}
              </span>
            </span>
          </label>
        ))}
      </div>
      {error && (
        <p id="role-error" className="text-sm text-error">
          {error}
        </p>
      )}
    </fieldset>
  );
}
