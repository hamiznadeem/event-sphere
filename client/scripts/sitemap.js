import { writeFile } from "node:fs/promises";
import process from "node:process";
import { loadEnv } from "vite";

const env = loadEnv("production", process.cwd(), "VITE_");
const site = new URL(env.VITE_SITE_URL || "http://localhost:5173");
if (!/^https?:$/.test(site.protocol) || site.href !== site.origin + "/") {
  throw new Error("Set VITE_SITE_URL to the website origin without a path.");
}
const api = (env.VITE_API_URL || "http://localhost:5000/api").replace(
  /\/$/,
  "",
);
const paths = new Set(["/", "/expos", "/contact", "/privacy"]);

async function read(path) {
  const response = await fetch(api + "/expos/public" + path, {
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok)
    throw new Error(`Public API ${path} returned ${response.status}`);
  return (await response.json()).data;
}

async function listIds(path, key) {
  const ids = new Set();
  let page = 1;
  let pages;
  do {
    const data = await read(path + "?page=" + page);
    for (const item of data[key]) {
      if (!/^[a-f\d]{24}$/i.test(item.id)) throw new Error("Invalid public ID");
      ids.add(item.id);
    }
    pages = data.pagination.totalPages;
    page++;
  } while (page <= pages);
  return ids;
}

// Only use published records from the anonymous catalog. Skip empty sections.
for (const id of await listIds("", "expos")) {
  const expo = "/expos/" + id;
  paths.add(expo);
  const floors = await read("/" + id + "/floorplans");
  if (floors.floorPlans.length) paths.add(expo + "/floor-plan");
  for (const key of ["sessions", "exhibitors"]) {
    const ids = await listIds("/" + id + "/" + key, key);
    const section = expo + (key === "sessions" ? "/schedule" : "/exhibitors");
    if (ids.size) paths.add(section);
    for (const itemId of ids) paths.add(section + "/" + itemId);
  }
}

const urls = [...paths].map(
  (path) => `  <url><loc>${site.origin}${path}</loc></url>`,
);
const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join("\n")}
</urlset>
`;
const robots = `User-agent: *
Disallow: /admin
Disallow: /attendee
Disallow: /exhibitor
Disallow: /account
Disallow: /login
Disallow: /register
Disallow: /forgot-password
Disallow: /reset-password
Disallow: /forbidden
Disallow: /api/
Disallow: /__demo/

Sitemap: ${site.origin}/sitemap.xml
`;

await writeFile("public/sitemap.xml", xml);
await writeFile("public/robots.txt", robots);
console.log(`Saved ${urls.length} public URLs for ${site.origin}`);
