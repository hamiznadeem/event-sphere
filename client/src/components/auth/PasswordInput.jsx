import { useState } from "react";
import { FiEye, FiEyeOff } from "react-icons/fi";
import Input from "../common/Input.jsx";

export default function PasswordInput({
  visibilityLabel = "password",
  disabled,
  ...props
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <Input
        {...props}
        disabled={disabled}
        type={visible ? "text" : "password"}
        className="pr-14"
      />
      <button
        type="button"
        disabled={disabled}
        aria-label={`${visible ? "Hide" : "Show"} ${visibilityLabel}`}
        aria-controls={props.id}
        onClick={() => setVisible(!visible)}
        className="absolute right-1 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-full text-ink-secondary hover:bg-hover disabled:opacity-50"
      >
        {visible ? (
          <FiEyeOff aria-hidden="true" size={20} />
        ) : (
          <FiEye aria-hidden="true" size={20} />
        )}
      </button>
    </div>
  );
}
