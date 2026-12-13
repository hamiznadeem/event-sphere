import { useEffect, useId, useRef } from "react";
import IconButton from "./IconButton.jsx";
import { FiX } from "react-icons/fi";

// A review and its confirmation can close in the same render.
let openDialogs = 0;
let previousOverflow = "";

function Modal({ open, title, children, footer, onClose, className = "" }) {
  const dialogRef = useRef(null);
  const titleId = useId();

  useEffect(() => {
    if (!open) return undefined;
    const dialog = dialogRef.current;
    const previousFocus = document.activeElement;
    if (openDialogs === 0) previousOverflow = document.body.style.overflow;
    openDialogs += 1;
    if (dialog.showModal) dialog.showModal();
    else dialog.setAttribute("open", "");
    document.body.style.overflow = "hidden";
    dialog.querySelector("button, input, select, textarea")?.focus();

    return () => {
      if (dialog.close) dialog.close();
      else dialog.removeAttribute("open");
      openDialogs -= 1;
      if (openDialogs === 0) document.body.style.overflow = previousOverflow;
      previousFocus?.focus?.();
    };
  }, [open]);

  if (!open) return null;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className={`m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-xl overflow-y-auto rounded-[28px] border border-line bg-surface p-0 text-ink shadow-lg backdrop:bg-black/60 ${className}`}
    >
      <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-4">
        <h2 id={titleId} className="text-xl font-semibold">
          {title}
        </h2>
        <IconButton label="Close dialog" icon={<FiX />} onClick={onClose} />
      </div>
      <div className="px-5 py-5">{children}</div>
      {footer && (
        <div className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-4">
          {footer}
        </div>
      )}
    </dialog>
  );
}

export default Modal;
