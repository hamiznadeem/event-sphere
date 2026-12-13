import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { createPassAttachments } from "./passAttachments.js";
import { emailFrom, mailTransport } from "../config/mail.js";
import { emailTemplate } from "./emailTemplate.js";

export function passwordResetEmailAvailable() {
  return Boolean(mailTransport);
}

// Keep password resets and passes working with text branding if the asset is missing.
const logo = await readFile(
  new URL("../../../client/public/eventsphere-ink.png", import.meta.url),
).catch(() => null);

async function deliver(email, content, attachments = []) {
  const logoCid = logo ? randomUUID() + "@eventsphere" : undefined;
  if (logo) {
    attachments.push({
      filename: "EventSphere.png",
      content: logo,
      contentType: "image/png",
      contentDisposition: "inline",
      cid: logoCid,
    });
  }
  const result = await mailTransport.sendMail({
    from: emailFrom,
    to: email,
    ...emailTemplate({ ...content, logoCid }),
    attachments,
  });
  if (!result?.accepted?.length) throw new Error("Email was not accepted");
}

export async function sendPasswordResetEmail(email, token) {
  const url = new URL("/reset-password", process.env.CLIENT_URL);
  url.searchParams.set("token", token);
  await deliver(email, {
    subject: "Reset your EventSphere password",
    label: "Account security",
    color: "#dce7ff",
    heading: "Reset your password",
    intro:
      "Use the button below to choose a new password for your EventSphere account.",
    details: [
      ["Link expires in", "15 minutes"],
      ["For your security", "Use this link once. Never share it."],
    ],
    action: "Reset password",
    url: url.href,
    note: "Didn’t request a reset? Ignore this email. Your password will stay the same.",
  });
}

function eventDetails(expo) {
  const timeZone = expo.timezone || "UTC";
  const date = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    dateStyle: "medium",
    timeStyle: "short",
  });
  return [
    ["Expo", expo.title],
    ["When", `${date.formatRange(expo.startDate, expo.endDate)} (${timeZone})`],
    [
      "Where",
      [expo.venue, expo.address, expo.city, expo.country]
        .filter(Boolean)
        .join(", "),
    ],
  ];
}

export async function sendRegistrationEmail(user, expo, registration) {
  if (!mailTransport) return "unavailable";
  try {
    const url = new URL("/attendee/registrations", process.env.CLIENT_URL);
    url.searchParams.set("registrationId", registration.id);
    const details = eventDetails(expo);
    const attachments = await createPassAttachments({
      logo,
      number: registration.registrationNumber,
      name: user.name,
      details,
    });
    await deliver(
      user.email,
      {
        subject: "Your EventSphere Expo registration is confirmed",
        label: "Registration confirmed",
        color: "#dff4ae",
        heading: "Your entry pass is ready",
        intro: `Hi ${user.name}, your place is confirmed. Show this QR code at the entrance or save the attached PDF for offline use. No sign-in needed.`,
        qrCid: attachments[0].cid,
        details: [
          ...details,
          ["Registration number", registration.registrationNumber],
        ],
        action: "View entry pass online",
        url: url.href,
        note: "Only the online account requires sign-in. Keep this email and your pass private. A cancelled or used pass won’t work at check-in.",
      },
      attachments,
    );
    return "sent";
  } catch {
    return "failed";
  }
}

const applicationMessages = {
  pending: {
    label: "Under review",
    color: "#ffe7b5",
    heading: "Application received",
    next: "the organizer will review your application. We’ll email you when they make a decision.",
    action: "Track application",
    note: "You don’t need to apply again. Sign in with your exhibitor account to check your status.",
  },
  approved: {
    label: "Approved",
    color: "#dff4ae",
    heading: "Your application is approved",
    next: "you can now explore available booths and request a space for your company.",
    action: "View next steps",
    note: "Approval does not reserve a booth. The organizer reviews booth requests separately.",
  },
  rejected: {
    label: "Not approved",
    color: "#ffdcd6",
    heading: "Your application was not approved",
    next: "the organizer has reviewed your application. You’ll find their feedback below.",
    action: "View application",
    note: "This decision only applies to this Expo. You can explore other events from your exhibitor dashboard.",
  },
};

export async function sendApplicationEmail(
  user,
  expo,
  companyName,
  application,
) {
  if (!mailTransport || !user) return;
  const message = { ...applicationMessages[application.status] };
  if (!message.heading) return;
  const details = [["Company", companyName], ...eventDetails(expo)];
  if (application.requestedBooth) {
    const { boothNumber, floorName } = application.requestedBooth;
    const approved = application.status === "approved";
    details.push([
      approved ? "Allocated booth" : "Requested booth",
      boothNumber + " - " + floorName,
    ]);
    if (approved) {
      message.next =
        "your application is approved and your booth has been allocated.";
      message.note =
        "Your booth is confirmed. No separate booth request is needed.";
    } else if (application.status === "pending") {
      message.note =
        "The organizer will review your application and booth together. The booth is not held until approval.";
    }
  }
  if (application.status === "rejected")
    details.splice(2, 0, ["Organizer feedback", application.rejectionReason]);
  await deliver(user.email, {
    ...message,
    subject: `EventSphere | ${message.heading} — ${expo.title.replace(/[\r\n]/g, " ")}`,
    intro: `Hi ${user.name}, ${message.next}`,
    details,
    url: new URL("/exhibitor/applications/" + expo.id, process.env.CLIENT_URL)
      .href,
  });
}
