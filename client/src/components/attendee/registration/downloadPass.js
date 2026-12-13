import { PDFDocument } from "pdf-lib";

// Use the browser's fonts so names and venues in other scripts survive export.
function linesFor(ctx, text, width) {
  const lines = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    if (ctx.measureText(line + " " + word).width > width && line) {
      lines.push(line);
      line = "";
    }
    for (const letter of (line ? " " : "") + word) {
      if (ctx.measureText(line + letter).width > width) {
        lines.push(line);
        line = "";
      }
      line += letter;
    }
  }
  return [...lines, line];
}

export async function downloadPass(qr, pass) {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  const width = 520;
  const textWidth = width - 64;
  const blocks = [
    [pass.title, 24, "bold"],
    [pass.attendeeName, 18, "bold"],
    [pass.schedule, 14],
    [pass.location, 14],
  ];
  const rows = [];
  let y = 90;
  for (const [text, size, weight = "normal"] of blocks) {
    if (!text) continue;
    ctx.font = `${weight} ${size}px sans-serif`;
    for (const line of linesFor(ctx, text, textWidth)) {
      rows.push({ line, font: ctx.font, y });
      y += size + 6;
    }
    y += 8;
  }

  const height = y + 310;
  const scale = 3;
  canvas.width = width * scale;
  canvas.height = height * scale;
  ctx.scale(scale, scale);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "#97d8d0";
  ctx.fillRect(0, 0, width, 52);
  ctx.fillStyle = "#111111";
  ctx.font = "bold 16px sans-serif";
  const logo = new Image();
  logo.src = "/eventsphere-ink.png";
  const hasLogo = await logo.decode().then(
    () => true,
    () => false,
  );
  if (hasLogo) ctx.drawImage(logo, 32, 11, 30, 30);
  ctx.fillText("EVENTSPHERE", hasLogo ? 70 : 32, 32);
  ctx.textAlign = "right";
  ctx.fillText("Expo entry pass", width - 32, 32);
  ctx.textAlign = "left";
  for (const row of rows) {
    ctx.font = row.font;
    ctx.fillText(row.line, 32, row.y);
  }
  ctx.setLineDash([6, 5]);
  ctx.strokeStyle = "#a1a1aa";
  ctx.moveTo(32, y);
  ctx.lineTo(width - 32, y);
  ctx.stroke();

  // Render the same QR locally, at a whole number of pixels per module.
  const image = new Image();
  const svg = qr.cloneNode(true);
  const modules = qr.viewBox.baseVal.width;
  const pixels = modules * Math.floor((210 * scale) / modules);
  svg.setAttribute("width", pixels);
  svg.setAttribute("height", pixels);
  image.src =
    "data:image/svg+xml;charset=utf-8," +
    encodeURIComponent(new XMLSerializer().serializeToString(svg));
  await image.decode();
  const size = pixels / scale;
  ctx.drawImage(image, (width - size) / 2, y + 10, size, size);
  ctx.textAlign = "center";
  ctx.font = "bold 13px monospace";
  ctx.fillText(pass.registrationNumber, width / 2, y + 232, textWidth);
  ctx.font = "14px sans-serif";
  ctx.fillText(
    "Show this code at check-in. Keep your pass private.",
    width / 2,
    y + 266,
  );

  const pdf = await PDFDocument.create();
  pdf.setTitle("EventSphere entry pass");
  const page = pdf.addPage([width, height]);
  const png = await pdf.embedPng(canvas.toDataURL("image/png"));
  page.drawImage(png, { x: 0, y: 0, width, height });
  const url = URL.createObjectURL(
    new Blob([await pdf.save()], { type: "application/pdf" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = "EventSphere-entry-pass.pdf";
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
