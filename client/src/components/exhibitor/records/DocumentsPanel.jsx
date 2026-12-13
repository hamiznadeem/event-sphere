import DocumentPreview from "../../common/DocumentPreview.jsx";
import DocumentName from "../../common/DocumentName.jsx";
import RecordsHeader from "./RecordsHeader.jsx";
import {
  FiFolder,
  FiFileText,
  FiLayers,
  FiPaperclip,
  FiUpload,
  FiDownload,
  FiTrash2,
} from "react-icons/fi";
import { useEffect, useState } from "react";
import Alert from "../../common/Alert.jsx";
import Button from "../../common/Button.jsx";
import ConfirmDialog from "../../common/ConfirmDialog.jsx";
import EmptyState from "../../common/EmptyState.jsx";
import ErrorState from "../../common/ErrorState.jsx";
import FileUpload from "../../common/FileUpload.jsx";
import FormField from "../../common/FormField.jsx";
import Input from "../../common/Input.jsx";
import Loader from "../../common/Loader.jsx";
import Select from "../../common/Select.jsx";
import { getApiError } from "../../../services/api.js";
import {
  deleteDocument,
  downloadDocument,
  listDocuments,
  uploadDocument,
} from "../../../services/exhibitorRecordsService.js";

const types = [
  { value: "business-registration", label: "Business registration" },
  { value: "company-profile", label: "Company profile" },
  { value: "business-certificate", label: "Business certificate" },
  { value: "other", label: "Other" },
];
const allowedFiles = ["application/pdf", "image/jpeg", "image/png"];
const maxBytes = 5 * 1024 * 1024;

export default function DocumentsPanel() {
  const [documents, setDocuments] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [title, setTitle] = useState("");
  const [documentType, setDocumentType] = useState(types[0].value);
  const [file, setFile] = useState(null);
  const [fileError, setFileError] = useState("");
  const [fileKey, setFileKey] = useState(0);
  const [pending, setPending] = useState(false);
  const [removeId, setRemoveId] = useState("");

  async function refresh() {
    setDocuments(await listDocuments());
  }
  useEffect(() => {
    let active = true;
    listDocuments()
      .then((records) => {
        if (active) setDocuments(records);
      })
      .catch((failure) => {
        if (active) setLoadError(getApiError(failure).message);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleUpload(event) {
    event.preventDefault();
    setError("");
    setNotice("");
    if (!file || fileError) {
      setFileError(fileError || "Choose a PDF, JPEG or PNG document.");
      return;
    }
    setPending(true);
    try {
      await uploadDocument({ title: title.trim(), documentType, file });
      await refresh();
      setTitle("");
      setFile(null);
      setFileKey((current) => current + 1);
      setNotice("Document uploaded.");
    } catch (failure) {
      setError(getApiError(failure, ["title", "documentType"]).message);
    } finally {
      setPending(false);
    }
  }

  async function handleDownload(document) {
    setError("");
    setNotice("");
    try {
      const blob = await downloadDocument(document.id);
      const url = URL.createObjectURL(blob);
      const link = window.document.createElement("a");
      link.href = url;
      link.download = document.originalName || "document";
      window.document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 0);
      setNotice("Document download started.");
    } catch (failure) {
      setError(getApiError(failure).message);
    }
  }

  async function handleDelete() {
    setPending(true);
    setError("");
    setNotice("");
    try {
      await deleteDocument(removeId);
      await refresh();
      setRemoveId("");
      setNotice("Document removed.");
    } catch (failure) {
      setRemoveId("");
      setError(getApiError(failure).message);
    } finally {
      setPending(false);
    }
  }

  if (loadError)
    return (
      <ErrorState
        message={loadError}
        onRetry={() => window.location.reload()}
      />
    );
  if (!documents) return <Loader label="Loading company documents" />;

  return (
    <section className="space-y-4 wrap-anywhere" aria-label="Company documents">
      <RecordsHeader
        title="Business documents"
        icon={FiFolder}
        tone="bg-[var(--tile-blue)]"
        count={documents.length}
        limit={10}
      >
        Keep your private files ready for Expo applications.
      </RecordsHeader>
      {error && (
        <Alert tone="error" dynamic>
          {error}
        </Alert>
      )}
      {notice && (
        <Alert tone="success" dynamic>
          {notice}
        </Alert>
      )}
      <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
        <form
          onSubmit={handleUpload}
          className="account-form min-w-0 space-y-4 rounded-[28px] bg-surface p-5 sm:p-6"
        >
          <h3 className="text-lg font-semibold">Add a document</h3>
          <FormField
            id="document-title"
            labelIcon={FiFileText}
            label="Document title"
            required
          >
            <Input
              placeholder="e.g. Business registration"
              value={title}
              minLength={2}
              maxLength={120}
              onChange={(event) => setTitle(event.target.value)}
            />
          </FormField>
          <FormField
            id="document-type"
            labelIcon={FiLayers}
            label="Document type"
            required
          >
            <Select
              value={documentType}
              options={types}
              onChange={(event) => setDocumentType(event.target.value)}
            />
          </FormField>
          <div className="account-form min-w-0">
            <FileUpload
              key={fileKey}
              label="Document file"
              labelIcon={FiPaperclip}
              required
              accept=".pdf,.jpg,.jpeg,.png"
              maxBytes={maxBytes}
              disabled={pending}
              error={fileError}
              onChange={(chosen, sizeError) => {
                setFile(null);
                const nextError =
                  sizeError ||
                  (!allowedFiles.includes(chosen.type)
                    ? "Choose a PDF, JPEG or PNG document."
                    : "");
                setFileError(nextError);
                if (!nextError) setFile(chosen);
              }}
            />
            <p className="mt-2 text-xs text-ink-secondary">
              PDF, JPEG or PNG · Up to 5 MB
            </p>
          </div>
          <div className="account-form min-w-0">
            <Button
              type="submit"
              className="w-full"
              leadingIcon={<FiUpload aria-hidden="true" />}
              loading={pending}
              disabled={documents.length >= 10}
            >
              Upload document
            </Button>
          </div>
        </form>
        <div className="min-w-0 space-y-3">
          {documents.length === 0 ? (
            <EmptyState
              icon={<FiFolder />}
              title="No documents yet"
              description="Upload a business document to support an Expo application."
            />
          ) : (
            <div className="grid grid-cols-1 gap-3">
              {documents.map((document) => (
                <article
                  key={document.id}
                  className="min-w-0 space-y-3 rounded-[28px] bg-surface p-5 sm:p-6"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="grid size-11 shrink-0 place-items-center rounded-full bg-[var(--tile-mint)] text-[var(--tile-text)]">
                      <FiFileText size={20} aria-hidden="true" />
                    </span>
                    <div className="min-w-0 space-y-1">
                      <h3 className="font-semibold text-ink">
                        {document.title}
                      </h3>
                      <p className="text-xs text-ink-muted">
                        {types.find(
                          (item) => item.value === document.documentType,
                        )?.label || document.documentType}
                        {" · "}
                        {Math.ceil(document.size / 1024)} KB
                        {document.uploadedAt &&
                          ` · Uploaded ${new Date(document.uploadedAt).toLocaleDateString()}`}
                      </p>
                    </div>
                  </div>
                  <DocumentName document={document} />
                  <div className="flex flex-wrap gap-2">
                    <DocumentPreview
                      file={document}
                      load={() => downloadDocument(document.id)}
                    />
                    <Button
                      variant="secondary"
                      className="rounded-full!"
                      leadingIcon={<FiDownload aria-hidden="true" />}
                      size="sm"
                      onClick={() => handleDownload(document)}
                    >
                      Download
                    </Button>
                    <Button
                      variant="ghost"
                      className="rounded-full! text-error!"
                      leadingIcon={<FiTrash2 aria-hidden="true" />}
                      size="sm"
                      onClick={() => setRemoveId(document.id)}
                    >
                      Delete
                    </Button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
      <ConfirmDialog
        open={Boolean(removeId)}
        title="Delete document?"
        description="A document used by a pending or approved application cannot be deleted. The server will check before removing it."
        confirmLabel="Delete document"
        destructive
        pending={pending}
        onCancel={() => setRemoveId("")}
        onConfirm={handleDelete}
      />
    </section>
  );
}
