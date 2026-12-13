import { FiChevronDown } from "react-icons/fi";
import { fieldClass } from "./fieldStyles.js";

function Select({
  options = [],
  placeholder,
  compact = false,
  className = "",
  children,
  ...props
}) {
  return (
    <span className={compact ? "es-choice es-choice-compact" : "es-choice"}>
      <select className={`${fieldClass} ${className}`} {...props}>
        {placeholder && <option value="">{placeholder}</option>}
        {children ??
          options.map((option) => (
            <option
              key={option.value}
              value={option.value}
              disabled={option.disabled}
            >
              {option.label}
            </option>
          ))}
      </select>
      <FiChevronDown size={18} strokeWidth={1.8} aria-hidden="true" />
    </span>
  );
}
export default Select;
