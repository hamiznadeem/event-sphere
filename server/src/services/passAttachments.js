import { Buffer } from "node:buffer";
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";

// Reuse the exact packages locked by the client. Nothing is fetched over HTTP.
const client = createRequire(
  new URL("../../../client/package.json", import.meta.url),
);

function makeQr(number) {
  const { createElement } = client("react");
  const { renderToStaticMarkup } = client("react-dom/server");
  const { QRCodeSVG } = client("qrcode.react");
  const png = client("@pdf-lib/upng").default;
  const svg = renderToStaticMarkup(
    createElement(QRCodeSVG, {
      value: number,
      level: "M",
      marginSize: 4,
    }),
  );

  // qrcode.react 4.2 emits each dark horizontal run as M x y h length v1 H x z.
  // Rasterize only these trusted runs, keeping the white quiet zone for scanners.
  const modules = Number(svg.match(/viewBox="0 0 (\d+) /)?.[1]);
  const path = svg.match(/fill="#000000" d="([^"]+)"/)?.[1];
  const runs = path?.matchAll(/M(\d+)[, ](\d+) ?h(\d+)v1H\d+z/g);
  if (!modules || !runs) throw new Error("Unsupported QR format");
  const scale = 12;
  const width = modules * scale;
  const pixels = new Uint32Array(width * width).fill(0xffffffff);
  let parsed = "";
  for (const [command, x, y, count] of runs) {
    parsed += command;
    for (let row = 0; row < scale; row++) {
      const start = (Number(y) * scale + row) * width + Number(x) * scale;
      pixels.fill(0xff000000, start, start + Number(count) * scale);
    }
  }
  if (parsed !== path) throw new Error("Incomplete QR image");
  return Buffer.from(png.encode([pixels.buffer], width, width, 0));
}

async function makePdf({ number, name, details, logo }, qr) {
  const { PDFDocument, StandardFonts, rgb } = client("pdf-lib");
  const pdf = await PDFDocument.create();
  pdf.setTitle("EventSphere | Expo entry pass");
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const allowed = new Set(bold.getCharacterSet());
  const image = await pdf.embedPng(qr);
  const ink = rgb(0.08, 0.09, 0.1);
  const muted = rgb(0.3, 0.34, 0.39);
  const width = 440;
  const rows = [];
  let top = 85;
  for (const [label, value] of [
    details[0],
    ["Attendee", name],
    ...details.slice(1),
  ]) {
    const size = label === "Expo" ? 21 : 14;
    const font = label === "When" || label === "Where" ? regular : bold;
    const clean = String(value).replace(/\s+/g, " ").trim();
    // Built-in PDF fonts don't cover every script. Keep the original in the email.
    const text = [...clean].every((c) => allowed.has(c.codePointAt(0)))
      ? clean
      : "See confirmation email";
    rows.push({
      text: label.toUpperCase(),
      size: 10,
      font: bold,
      top,
      color: muted,
    });
    top += size + 6;
    let line = "";
    for (const word of text.split(" ")) {
      if (
        line &&
        font.widthOfTextAtSize(line + " " + word, size) > width - 60
      ) {
        rows.push({ text: line, size, font, top });
        top += size + 5;
        line = "";
      }
      for (const c of (line ? " " : "") + word) {
        if (font.widthOfTextAtSize(line + c, size) > width - 60) {
          rows.push({ text: line, size, font, top });
          top += size + 5;
          line = "";
        }
        line += c;
      }
    }
    rows.push({ text: line, size, font, top });
    top += 30;
  }
  const height = top + 320;
  const page = pdf.addPage([width, height]);
  page.drawRectangle({
    x: 0,
    y: height - 54,
    width,
    height: 54,
    color: rgb(0.59, 0.85, 0.82),
  });
  if (logo) {
    page.drawImage(await pdf.embedPng(logo), {
      x: 30,
      y: height - 42,
      width: 30,
      height: 30,
    });
  }
  page.drawText("EVENTSPHERE", {
    x: logo ? 68 : 30,
    y: height - 33,
    size: 16,
    font: bold,
    color: ink,
  });
  page.drawText("EXPO ENTRY PASS", {
    x: width - 137,
    y: height - 32,
    size: 11,
    font: bold,
    color: ink,
  });
  for (const row of rows)
    page.drawText(row.text, {
      x: 30,
      y: height - row.top,
      size: row.size,
      font: row.font,
      color: row.color || ink,
    });
  page.drawLine({
    start: { x: 30, y: 320 },
    end: { x: width - 30, y: 320 },
    thickness: 1,
    dashArray: [5, 4],
    color: rgb(0.75, 0.78, 0.8),
  });
  page.drawImage(image, {
    x: (width - 240) / 2,
    y: 66,
    width: 240,
    height: 240,
  });
  function center(text, y, font, size) {
    page.drawText(text, {
      x: (width - font.widthOfTextAtSize(text, size)) / 2,
      y,
      font,
      size,
      color: ink,
    });
  }
  center(number, 53, bold, 11);
  center(
    "Show this code at check-in. Keep your pass private.",
    25,
    regular,
    12,
  );
  return Buffer.from(await pdf.save());
}

export async function createPassAttachments(pass) {
  const qr = makeQr(pass.number);
  const pdf = await makePdf(pass, qr);
  return [
    {
      filename: "EventSphere-QR.png",
      content: qr,
      contentType: "image/png",
      cid: randomUUID() + "@eventsphere",
      contentDisposition: "inline",
    },
    {
      filename: "EventSphere-entry-pass.pdf",
      content: pdf,
      contentType: "application/pdf",
      contentDisposition: "attachment",
    },
  ];
}
