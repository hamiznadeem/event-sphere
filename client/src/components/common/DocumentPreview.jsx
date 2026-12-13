import { useEffect, useRef, useState } from "react";
import { FiEye } from "react-icons/fi";
import Alert from "./Alert.jsx";
import Button from "./Button.jsx";
import IconButton from "./IconButton.jsx";
import Loader from "./Loader.jsx";
import Modal from "./Modal.jsx";
import { getApiError } from "../../services/api.js";

export default function DocumentPreview({ file, load, compact = false }) {
  const [open, setOpen] = useState(false);
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState("");
  const request = useRef(0);
  const name =
    file.originalName || file.fileName || file.name || file.title || "Document";

  useEffect(
    () => () => {
      request.current++;
    },
    [],
  );
  useEffect(() => {
    if (preview) return () => URL.revokeObjectURL(preview.url);
  }, [preview]);

  function close() {
    request.current++;
    setOpen(false);
    setPreview(null);
    setError("");
  }

  async function show() {
    const id = ++request.current;
    setOpen(true);
    try {
      const blob = await load();
      if (id !== request.current) return;
      const pdf = blob.type === "application/pdf";
      if (
        !blob.size ||
        !["application/pdf", "image/jpeg", "image/png"].includes(blob.type)
      ) {
        setError("Preview is available for PDF, JPG and PNG files only.");
      } else if (pdf && navigator.pdfViewerEnabled === false) {
        setError(
          "This browser cannot display PDFs inline. Try a browser with a built-in PDF viewer.",
        );
      } else {
        setPreview({ pdf, url: URL.createObjectURL(blob) });
      }
    } catch (failure) {
      if (id === request.current) setError(getApiError(failure).message);
    }
  }

  const label = "Preview " + name;
  return (
    <>
      {compact ? (
        <IconButton
          label={label}
          icon={<FiEye aria-hidden="true" />}
          variant="outline"
          className="shrink-0"
          aria-haspopup="dialog"
          onClick={show}
        />
      ) : (
        <Button
          size="sm"
          className="rounded-full!"
          aria-label={label}
          aria-haspopup="dialog"
          leadingIcon={<FiEye aria-hidden="true" />}
          onClick={show}
        >
          Preview
        </Button>
      )}
      <Modal
        open={open}
        title="Document preview"
        onClose={close}
        className="max-w-4xl!"
      >
        <p className="mb-3 text-sm text-ink-secondary wrap-anywhere">{name}</p>
        {error ? (
          <Alert dynamic tone="error">
            {error}
          </Alert>
        ) : !preview ? (
          <Loader label="Loading document" />
        ) : preview.pdf ? (
          <iframe
            title={name}
            src={preview.url}
            className="h-[68dvh] w-full rounded-2xl bg-surface-soft"
          />
        ) : (
          <img
            alt={name}
            src={preview.url}
            className="mx-auto max-h-[68dvh] rounded-2xl object-contain"
            onError={() => setError("This image could not be displayed.")}
          />
        )}
      </Modal>
    </>
  );
}
