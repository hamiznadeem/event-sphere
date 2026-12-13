import { useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  FiCalendar,
  FiCheckCircle,
  FiDownload,
  FiMapPin,
} from "react-icons/fi";
import { formatDate, formatTime } from "../../../utils/dateFormat.js";
import Alert from "../../common/Alert.jsx";
import Button from "../../common/Button.jsx";

export default function EntryPass({ registration }) {
  const qr = useRef(null);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState("");
  const {
    registrationNumber,
    attendeeName,
    checkedInAt,
    status,
    expoDetails: expo,
  } = registration;
  if (
    !registrationNumber ||
    status !== "registered" ||
    expo?.status !== "published" ||
    expo.timing === "ended"
  )
    return null;

  const timezone = expo.timezone || "UTC";
  const localTime = (date) =>
    `${formatDate(date, timezone)}, ${formatTime(date, timezone)}`;
  const schedule = `${localTime(expo.startDate)} – ${localTime(expo.endDate)} (${timezone})`;
  const location = [expo.venue, expo.city].filter(Boolean).join(", ");

  async function download() {
    setDownloading(true);
    setError("");
    try {
      const { downloadPass } = await import("./downloadPass.js");
      await downloadPass(qr.current, {
        title: expo.title,
        attendeeName,
        registrationNumber,
        schedule,
        location,
      });
    } catch {
      setError(
        "Could not create the PDF. Try again or show the QR code on this screen.",
      );
    } finally {
      setDownloading(false);
    }
  }

  return (
    <section
      aria-label="Expo entry pass"
      className="grid min-w-0 items-center gap-5 rounded-[24px] bg-surface-soft p-4 wrap-anywhere sm:grid-cols-[minmax(0,1fr)_auto] sm:p-6"
    >
      <div className="min-w-0 space-y-3">
        <h3 className="inline-flex items-center gap-2 rounded-full bg-[var(--tile-mint)] px-3 py-1.5 text-sm font-semibold text-[var(--tile-text)]">
          <FiCheckCircle aria-hidden="true" /> Expo entry pass
        </h3>
        <div>
          <p className="text-xl font-semibold tracking-tight">{expo.title}</p>
          {attendeeName && <p className="mt-1 font-medium">{attendeeName}</p>}
        </div>
        <p className="flex items-start gap-2 text-sm text-ink-secondary">
          <FiCalendar className="mt-0.5 shrink-0" aria-hidden="true" />
          {schedule}
        </p>
        {location && (
          <p className="flex items-start gap-2 text-sm text-ink-secondary">
            <FiMapPin className="mt-0.5 shrink-0" aria-hidden="true" />
            {location}
          </p>
        )}
        <div className="border-t border-dashed border-line pt-3">
          <p className="text-xs font-medium text-ink-secondary">
            Registration number
          </p>
          <code className="select-all text-sm">{registrationNumber}</code>
        </div>
        {checkedInAt ? (
          <p className="font-semibold text-success">
            Checked in on {localTime(checkedInAt)} ({timezone})
          </p>
        ) : (
          <Button
            className="rounded-full!"
            leadingIcon={<FiDownload aria-hidden="true" />}
            loading={downloading}
            onClick={download}
          >
            Download PDF
          </Button>
        )}
        {error && (
          <Alert tone="error" dynamic>
            {error}
          </Alert>
        )}
      </div>
      {!checkedInAt && (
        <div className="w-44 max-w-full justify-self-center text-center">
          <QRCodeSVG
            ref={qr}
            aria-label="Entry pass QR code"
            role="img"
            value={registrationNumber}
            level="M"
            marginSize={4}
            size={176}
            className="h-auto max-w-full rounded-2xl"
          />
          <p className="mt-2 text-xs text-ink-secondary">
            Show this code at check-in. Keep your pass private.
          </p>
        </div>
      )}
    </section>
  );
}
