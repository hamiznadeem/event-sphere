import { Link } from "react-router-dom";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import {
  FiCamera,
  FiCheckCircle,
  FiHash,
  FiMaximize,
  FiUpload,
} from "react-icons/fi";
import Alert from "../../common/Alert.jsx";
import Button from "../../common/Button.jsx";
import FormField from "../../common/FormField.jsx";
import Input from "../../common/Input.jsx";
import Modal from "../../common/Modal.jsx";
import { getApiError } from "../../../services/api.js";
import {
  checkInAttendee,
  getExpoRegistration,
} from "../../../services/adminScheduleService.js";

const passPattern = /^ES-([a-f0-9]{24})-[a-f0-9]{16}$/i;

// Decode locally. Neither a camera frame nor an uploaded image leaves this device.
function decode(source, jsQR, canvas) {
  const width = source.videoWidth || source.width;
  const height = source.videoHeight || source.height;
  if (!width || !height) return;
  const scale = Math.min(1, 1400 / Math.max(width, height));
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return jsQR(pixels.data, pixels.width, pixels.height)?.data;
}

function Scanner({ onScan, onStop }) {
  const video = useRef(null);
  // A background refresh of the attendee list should not restart the camera.
  const scanned = useEffectEvent(onScan);
  const failed = useEffectEvent(onStop);
  useEffect(() => {
    let active = true;
    let stream;
    let timer;
    const canvas = document.createElement("canvas");
    const stop = () => {
      clearInterval(timer);
      stream?.getTracks().forEach((track) => track.stop());
    };

    async function start() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" } },
          audio: false,
        });
        if (!active) return stop();
        video.current.srcObject = stream;
        await video.current.play();
        const { default: jsQR } = await import("jsqr");
        if (!active) return;
        timer = setInterval(() => {
          try {
            if (video.current.readyState < 2) return;
            const code = decode(video.current, jsQR, canvas);
            if (code) {
              stop();
              scanned(code);
            }
          } catch {
            stop();
            failed(
              "Camera preview interrupted. Try an image or enter the number.",
            );
          }
        }, 300);
      } catch {
        stop();
        if (active)
          failed(
            "Camera unavailable. Allow camera access on HTTPS or localhost, or use an image or registration number.",
          );
      }
    }
    start();
    return () => {
      active = false;
      stop();
    };
  }, []);

  return (
    <div className="space-y-3">
      <p className="text-sm text-ink-secondary">
        Hold the QR code inside the camera preview.
      </p>
      <video
        ref={video}
        aria-label="Camera preview"
        muted
        playsInline
        className="max-h-80 w-full rounded-[20px] bg-surface-soft"
      />
      <Button variant="secondary" onClick={() => onStop("")}>
        Stop camera
      </Button>
    </div>
  );
}

export default function CheckIn({ expoId, onSuccess }) {
  const dashboard = !expoId;
  const [open, setOpen] = useState(false);
  const [camera, setCamera] = useState(false);
  const [number, setNumber] = useState("");
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(null);
  const filePicker = useRef(null);

  function close() {
    if (busy) return;
    setOpen(false);
    setCamera(false);
    setNumber("");
    setPreview(null);
    setError("");
  }

  function stopCamera(message) {
    setCamera(false);
    setError(message);
  }

  async function review(raw) {
    setCamera(false);
    setError("");
    const code = raw.trim();
    const match = passPattern.exec(code);
    if (!match) {
      setNumber("");
      setError("Use a valid EventSphere pass or its full registration number.");
      return;
    }
    setNumber(code);
    setBusy(true);
    try {
      const record = await getExpoRegistration(match[1].toLowerCase());
      if (
        !record.expo ||
        (expoId && record.expo !== expoId) ||
        record.registrationNumber?.toLowerCase() !== code.toLowerCase()
      ) {
        setError(
          dashboard
            ? "Invalid pass. Only the admin who created this Expo can check in attendees."
            : "This pass is not valid for this Expo.",
        );
      } else if (record.status !== "registered") {
        setError("This registration is no longer active.");
      } else if (record.checkedInAt) {
        setError("This attendee has already checked in.");
      } else if (
        (record.expoDetails?.status &&
          record.expoDetails.status !== "published") ||
        (record.expoDetails?.timing && record.expoDetails.timing !== "ongoing")
      ) {
        setError("Check-in is available only while this Expo is in progress.");
      } else {
        setPreview(record);
      }
    } catch (failure) {
      setError(getApiError(failure).message);
    } finally {
      setBusy(false);
    }
  }

  async function readImage(event) {
    const file = event.target.files[0];
    event.target.value = "";
    if (!file) return;
    if (
      !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
      file.size > 10 * 1024 * 1024
    ) {
      setError("Choose a PNG, JPEG or WebP image up to 10 MB.");
      return;
    }
    setBusy(true);
    setError("");
    let image;
    try {
      const { default: jsQR } = await import("jsqr");
      image = await createImageBitmap(file);
      const code = decode(image, jsQR, document.createElement("canvas"));
      if (!code) setError("No QR code found. Try a clearer image of the pass.");
      else await review(code);
    } catch {
      setError(
        "Could not read this image. Enter the registration number instead.",
      );
    } finally {
      image?.close();
      setBusy(false);
    }
  }

  async function confirm() {
    if (!preview || busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await checkInAttendee(
        preview.expo,
        preview.registrationNumber,
      );
      setSuccess({
        name: result.attendeeName || result.attendeeDetails?.name || "Attendee",
        expo: preview.expo,
      });
      setPreview(null);
      setNumber("");
      onSuccess?.();
    } catch (failure) {
      setError(getApiError(failure).message);
      setPreview(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Button
        className="rounded-full!"
        leadingIcon={<FiMaximize aria-hidden="true" />}
        onClick={() => {
          setCamera(dashboard);
          setOpen(true);
          setSuccess(null);
        }}
      >
        {dashboard ? "Scan QR" : "Check in attendee"}
      </Button>
      <Modal
        open={open}
        title="Expo check-in"
        onClose={close}
        className="wrap-anywhere"
      >
        <div className="space-y-4">
          {error && (
            <Alert tone="error" dynamic>
              {error}
            </Alert>
          )}
          {success && (
            <Alert tone="success" dynamic>
              <span>{success.name} checked in.</span>
              {dashboard && (
                <Link
                  className="action-link mt-2"
                  to={`/admin/expos/${success.expo}/schedule?tab=attendees`}
                >
                  View attendees
                </Link>
              )}
            </Alert>
          )}
          {preview ? (
            <>
              <div className="space-y-2 rounded-[20px] bg-surface-soft p-4">
                <p className="text-sm text-ink-secondary">
                  {preview.expoDetails?.title}
                </p>
                <h3 className="text-xl font-semibold">
                  {preview.attendeeName ||
                    preview.attendeeDetails?.name ||
                    "Attendee"}
                </h3>
                <p className="text-sm">{preview.attendeeDetails?.email}</p>
                <p className="font-mono text-xs">
                  {preview.registrationNumber}
                </p>
              </div>
              <p className="text-sm text-ink-secondary">
                Verify the attendee and Expo before confirming. This pass can be
                used once.
              </p>
              <div className="flex flex-wrap justify-end gap-2">
                <Button
                  disabled={busy}
                  variant="outline"
                  onClick={() => {
                    setNumber("");
                    setPreview(null);
                  }}
                >
                  Start over
                </Button>
                <Button
                  loading={busy}
                  onClick={confirm}
                  leadingIcon={<FiCheckCircle aria-hidden="true" />}
                >
                  Confirm check-in
                </Button>
              </div>
            </>
          ) : camera ? (
            <Scanner onScan={review} onStop={stopCamera} />
          ) : (
            <>
              <p className="text-sm text-ink-secondary">
                {dashboard
                  ? "Scan a pass from any ongoing Expo you created. The Expo is detected automatically."
                  : "Scan a pass during the Expo or enter the registration number to review it."}{" "}
                Images stay on this device.
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                <Button
                  disabled={busy}
                  variant="secondary"
                  leadingIcon={<FiCamera aria-hidden="true" />}
                  onClick={() => {
                    setError("");
                    setSuccess(null);
                    setCamera(true);
                  }}
                >
                  Scan with camera
                </Button>
                <Button
                  disabled={busy}
                  variant="secondary"
                  leadingIcon={<FiUpload aria-hidden="true" />}
                  onClick={() => {
                    setSuccess(null);
                    filePicker.current.click();
                  }}
                >
                  Use QR image
                </Button>
                <input
                  ref={filePicker}
                  hidden
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  aria-label="QR image"
                  onChange={readImage}
                />
              </div>
              <form
                className="account-form space-y-4 border-t border-line pt-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  setSuccess(null);
                  review(number);
                }}
              >
                <FormField
                  id="check-in-number"
                  label="Registration number"
                  labelIcon={FiHash}
                  required
                >
                  <Input
                    value={number}
                    disabled={busy}
                    autoComplete="off"
                    spellCheck={false}
                    maxLength={64}
                    placeholder="ES-…"
                    onChange={(event) => {
                      setNumber(event.target.value);
                      setError("");
                      setSuccess(null);
                    }}
                  />
                </FormField>
                <Button
                  type="submit"
                  loading={busy}
                  disabled={!number.trim()}
                  className="w-full"
                >
                  Review pass
                </Button>
              </form>
            </>
          )}
        </div>
      </Modal>
    </>
  );
}
