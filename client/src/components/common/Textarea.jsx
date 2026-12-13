import { fieldClass } from "./fieldStyles.js";

function Textarea({ className = "", rows = 4, ...props }) {
  return (
    <textarea rows={rows} className={`${fieldClass} ${className}`} {...props} />
  );
}

export default Textarea;
