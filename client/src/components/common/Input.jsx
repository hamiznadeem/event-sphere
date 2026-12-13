import { fieldClass } from "./fieldStyles.js";

function Input({ className = "", type = "text", ...props }) {
  return (
    <input type={type} className={`${fieldClass} ${className}`} {...props} />
  );
}

export default Input;
