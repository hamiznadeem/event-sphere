function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

// Inline styles and table layout also work in mail clients that strip stylesheets.
export function emailTemplate({
  subject,
  label,
  color,
  heading,
  intro,
  details,
  action,
  url,
  note,
  qrCid,
  logoCid,
}) {
  const text = [
    heading,
    intro,
    ...details.map(([key, value]) => `${key}: ${value}`),
    `${action}: ${url}`,
    note,
    "EventSphere",
  ].join("\n\n");
  const rows = details
    .map(
      ([key, value]) => `
    <tr><td style="padding:10px 18px">
      <div style="font-size:13px;line-height:19px;color:#545c68">${escapeHtml(key)}</div>
      <div style="font-size:16px;line-height:24px;font-weight:bold;overflow-wrap:anywhere">${escapeHtml(value)}</div>
    </td></tr>`,
    )
    .join("");
  const link = escapeHtml(url);
  const qrBlock = qrCid
    ? `
    <div style="text-align:center;margin:0 0 22px">
      <img src="cid:${escapeHtml(qrCid)}" alt="Entry QR code. If hidden, open the attached PDF." width="222" height="222" style="display:block;margin:0 auto;max-width:100%;height:auto;background:#fff;border:1px solid #e2e5ea;border-radius:18px">
      <p style="font-size:14px;font-weight:bold;line-height:21px;margin:10px 0 0">Show at check-in</p>
      <p style="font-size:13px;line-height:20px;color:#505866;margin:4px 0 0">Can’t see the code? Open the attached PDF.</p>
    </div>`
    : "";
  const html = `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="no-referrer"><title>${escapeHtml(subject)}</title>
<style>@media only screen and (max-width:480px){.content{padding:24px 18px!important}h1{font-size:26px!important;line-height:32px!important}}</style>
</head>
<body style="margin:0;background:#edf0f4;color:#151619;font-family:Arial,sans-serif">
<div style="display:none;max-height:0;overflow:hidden">${escapeHtml(heading)} · ${escapeHtml(details[0][1])}</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#edf0f4"><tr><td align="center" style="padding:24px 10px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;text-align:left;background:#fff;border-radius:28px;table-layout:fixed">
<tr><td class="content" style="padding:34px 36px;word-wrap:break-word">
  <div style="font-size:21px;font-weight:900;letter-spacing:-1px;line-height:36px">
    ${logoCid ? `<img src="cid:${escapeHtml(logoCid)}" width="36" height="36" alt="" style="vertical-align:middle;margin-right:8px;background:#fff;border-radius:8px">` : ""}<span style="vertical-align:middle">EVENTSPHERE</span>
  </div>
  <div style="margin:30px 0 14px"><span style="display:inline-block;background:${color};padding:7px 13px;border-radius:24px;font-size:13px;font-weight:bold">${escapeHtml(label)}</span></div>
  <h1 style="font-size:32px;line-height:38px;letter-spacing:-1px;margin:0 0 12px">${escapeHtml(heading)}</h1>
  <p style="font-size:16px;line-height:25px;color:#424852;margin:0 0 22px">${escapeHtml(intro)}</p>
  ${qrBlock}
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="table-layout:fixed;background:#f4f6f9;border-radius:18px;padding:6px 0">${rows}</table>
  <div style="margin:24px 0 18px"><a href="${link}" style="display:inline-block;background:#141414;color:#fff;border-radius:30px;font-size:16px;font-weight:bold;text-decoration:none;padding:15px 24px">${escapeHtml(action)} &rarr;</a></div>
  <p style="margin:0 0 24px;font-size:14px;line-height:21px;color:#505866">${escapeHtml(note)}</p>
  <div style="border-top:1px solid #e2e5ea;padding-top:18px;font-size:13px;line-height:20px;color:#505866">If the button doesn’t work, copy this link into your browser:<br>
  <a href="${link}" style="word-break:break-all;color:#3154b5" referrerpolicy="no-referrer">${link}</a></div>
</td></tr></table></td></tr></table></body></html>`;
  return { subject, html, text };
}
