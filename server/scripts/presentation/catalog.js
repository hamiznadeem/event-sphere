import { Buffer } from "node:buffer";
import { readFile, mkdir } from "node:fs/promises";
import {
  businessDocuments,
  companyLogos,
  productImages,
  expoBanners,
} from "../../src/middleware/uploadMiddleware.js";
import { saveUploadFile, saveImage } from "../../src/utils/imageFiles.js";
import Attendee from "../../src/models/Attendee.js";
import Exhibitor from "../../src/models/Exhibitor.js";
import Expo from "../../src/models/Expo.js";
import ExpoApplication from "../../src/models/ExpoApplication.js";
import FloorPlan from "../../src/models/FloorPlan.js";
import Booth from "../../src/models/Booth.js";
import BoothReservation from "../../src/models/BoothReservation.js";

const brands = [
  ["Indus Labs", "Technology", "Smart campus sensors"],
  ["Rang Studio", "Design", "Custom brand kits"],
  ["Kitab Works", "Education", "Bilingual reading cards"],
  ["GreenGrid", "Energy", "Solar charging stations"],
  ["Loom House", "Fashion", "Handwoven bags"],
  ["Orbit Media", "Film", "Mobile editing kits"],
  ["Seed & Soil", "Food", "Urban herb gardens"],
  ["Maker Street", "Technology", "Robotics starter kits"],
  ["Atlas Learning", "Education", "Science activity boxes"],
  ["Noor Interiors", "Design", "Modular lighting"],
  ["Raasta Health", "Health", "Desk exercise bands"],
  ["Frame Studio", "Photography", "Portable light boxes"],
];
const photos = [
  "conference",
  "creative",
  "workshop",
  "discussion",
  "presentation",
];
const agenda = [
  [
    "Ideas in motion",
    "Technology",
    "Karachi",
    6,
    "Harbour Exhibition Centre",
    "working prototypes and robotics",
  ],
  [
    "The creative exchange",
    "Design",
    "Lahore",
    10,
    "Garden Arts Centre",
    "printmaking and visual storytelling",
  ],
  [
    "Learning without limits",
    "Education",
    "Islamabad",
    27,
    "Capital Learning Centre",
    "hands-on classroom activities",
  ],
  [
    "Made in Pakistan",
    "Business",
    "Karachi",
    14,
    "Expo Centre",
    "local makers and retail partnerships",
  ],
  [
    "Future of work",
    "Technology",
    "Lahore",
    18,
    "Liberty Hall",
    "workplace tools and team collaboration",
  ],
  [
    "Clean energy forum",
    "Science",
    "Multan",
    23,
    "City Convention Hall",
    "solar solutions for small businesses",
  ],
  [
    "Threads of heritage",
    "Fashion",
    "Faisalabad",
    32,
    "Textile Gallery",
    "regional weaving and sustainable textiles",
  ],
  [
    "The food collective",
    "Food",
    "Karachi",
    38,
    "Clifton Pavilion",
    "local food production and urban farming",
  ],
  [
    "Health by design",
    "Health",
    "Islamabad",
    43,
    "Margalla Centre",
    "wellness and accessible design",
  ],
  [
    "Founders meet",
    "Business",
    "Lahore",
    -1,
    "Innovation Hub",
    "early-stage businesses and distribution",
  ],
  [
    "Digital Pakistan",
    "Technology",
    "Karachi",
    -2,
    "Expo Centre",
    "digital services and smart devices",
  ],
  [
    "Art in the city",
    "Design",
    "Islamabad",
    -3,
    "Capital Gallery",
    "independent design and photography",
  ],
];

async function photo(storage, index) {
  const file = photos[index % photos.length] + ".webp";
  const buffer = await readFile(
    new URL("../../../client/src/assets/images/expos/" + file, import.meta.url),
  );
  return saveImage(storage, { buffer, extension: "webp" });
}

// One-page profiles use only the fixed ASCII company details above.
async function profile(name, industry, product) {
  const stream =
    "BT /F1 24 Tf 60 730 Td (" +
    name +
    ") Tj /F1 14 Tf 0 -48 Td (Company profile  /  " +
    industry +
    ") Tj 0 -28 Td (Exhibit: " +
    product +
    ") Tj 0 -50 Td (EventSphere - demonstration document) Tj ET";
  const parts = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    "<< /Length " + stream.length + " >>\nstream\n" + stream + "\nendstream",
  ];
  let pdf = "%PDF-1.4\n";
  let table = "xref\n0 6\n0000000000 65535 f \n";
  for (const [i, part] of parts.entries()) {
    table += String(pdf.length).padStart(10, "0") + " 00000 n \n";
    pdf += i + 1 + " 0 obj\n" + part + "\nendobj\n";
  }
  const buffer = Buffer.from(
    pdf +
      table +
      "trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n" +
      pdf.length +
      "\n%%EOF\n",
  );
  return {
    title: name + " profile",
    documentType: "company-profile",
    originalName: name + ".pdf",
    mimeType: "application/pdf",
    size: buffer.length,
    storedName: await saveUploadFile(businessDocuments, {
      buffer,
      extension: "pdf",
    }),
  };
}

async function profiles(attendees, exhibitors, insert) {
  for (const storage of [
    businessDocuments,
    companyLogos,
    productImages,
    expoBanners,
  ])
    await mkdir(storage.directory, { recursive: true });
  for (const [i, user] of attendees.entries()) {
    const interest = brands[i % brands.length][1];
    await insert(Attendee, user.id, {
      user: user._id,
      organization: [
        "City College",
        "Karachi Works",
        "Capital University",
        "Lahore Makers",
      ][i % 4],
      jobTitle: ["Student", "Project lead", "Researcher", "Designer"][i % 4],
      bio:
        "Exploring " +
        interest.toLowerCase() +
        " projects and looking for collaborators.",
      interests: [interest, "Networking"],
    });
  }
  const companies = [];
  for (const [i, user] of exhibitors.entries()) {
    const [companyName, industry, product] = brands[i];
    const city = agenda[i][2];
    const phone = "+9221555000" + String(i).padStart(2, "0");
    companies.push(
      await insert(Exhibitor, user.id, {
        user: user._id,
        companyName,
        industry,
        companyDescription:
          companyName +
          " is based in " +
          city +
          ". Visit our team for a live demonstration of " +
          product.toLowerCase() +
          ".",
        city,
        country: "Pakistan",
        address: i + 1 + " Market Road",
        businessEmail: user.email,
        businessPhone: phone,
        logo: await photo(companyLogos, i),
        documents: [await profile(companyName, industry, product)],
        products: [
          {
            name: product,
            type: "product",
            category: industry,
            description:
              "Try " +
              product.toLowerCase() +
              " at our booth and compare available configurations.",
            image: await photo(productImages, i + 1),
          },
          {
            name: "Team workshop",
            type: "service",
            category: industry,
            description:
              "A guided introduction to " +
              product.toLowerCase() +
              " for your team.",
            image: await photo(productImages, i + 2),
          },
        ],
        staff: [
          {
            name: user.name,
            designation: "Company representative",
            email: user.email,
            phone,
          },
        ],
      }),
    );
  }
  return companies;
}

async function exhibition(expo, companies, admin, insert) {
  const floor = await insert(FloorPlan, expo.id, {
    expo: expo._id,
    name: "Main floor",
    hallName: "Hall A",
    width: 1200,
    height: 800,
    isPublished: true,
    createdBy: admin._id,
  });
  const booths = [];
  const reviewed = {
    reviewedBy: admin._id,
    reviewedAt: new Date(Date.now() - 5 * 86400000),
  };
  for (const [i, company] of companies.entries()) {
    const key = expo.id + ":" + i;
    const row = Math.floor(i / 4);
    const col = i % 4;
    const number = "ABC"[row] + "-0" + (col + 1);
    const booth = await insert(Booth, key, {
      expo: expo._id,
      floorPlan: floor._id,
      boothNumber: number,
      name:
        ["Main aisle", "Studio aisle", "Garden aisle"][row] + " " + (col + 1),
      type: ["premium", "standard", "corner"][row],
      size: { width: 3, length: 3 },
      position: {
        x: 140 + 230 * col,
        y: 100 + 220 * row,
        width: 230,
        height: 160,
      },
      facilities: ["Power", "Wi-Fi", "Display table"],
    });
    booths.push(booth);
    if (i >= 8) continue;
    const application = await insert(ExpoApplication, key, {
      expo: expo._id,
      exhibitor: company._id,
      purpose:
        "Demonstrate " + company.products[0].name + " and meet local partners.",
      requirements: "Power and a display table",
      documentIds: [company.documents[0]._id],
      status: i === 6 ? "pending" : i === 7 ? "rejected" : "approved",
      ...(i === 6 ? {} : reviewed),
      rejectionReason:
        i === 7
          ? "Please provide a more detailed exhibition proposal."
          : undefined,
      createdAt: new Date(Date.now() - 7 * 86400000),
    });
    if (i >= 5) continue;
    const reservation = await insert(BoothReservation, key, {
      expo: expo._id,
      floorPlan: floor._id,
      booth: booth._id,
      exhibitor: company._id,
      application: application._id,
      status: i === 4 ? "pending" : "approved",
      createdAt: new Date(Date.now() - 5 * 86400000),
      ...(i === 4 ? {} : reviewed),
    });
    booth.status = i === 4 ? "reserved" : "allocated";
    booth.currentReservation = reservation._id;
    await booth.save();
  }
  return booths;
}

export async function seedCatalog(
  { admin, attendees, exhibitors, insert },
  exposOnly = false,
) {
  const all = exposOnly ? [] : await profiles(attendees, exhibitors, insert);
  const schedule = [...agenda];
  if (exposOnly) {
    await mkdir(expoBanners.directory, { recursive: true });
    schedule.push([
      "Karachi Design Week (Demo)",
      "Design",
      "Karachi",
      -6,
      "Karachi Expo Centre",
      "design and visual communication",
    ]);
  }
  const events = [];
  const day = 86400000;
  const today = Math.floor((Date.now() + 5 * 3600000) / day) * day;
  for (const [
    i,
    [title, theme, city, offset, venue, topic],
  ] of schedule.entries()) {
    const ongoing = offset < 0 && offset >= -3;
    const expo = await insert(Expo, title, {
      title,
      theme,
      city,
      venue,
      address: "Main entrance, " + venue,
      country: "Pakistan",
      timezone: "Asia/Karachi",
      description:
        "Explore " +
        topic +
        " in " +
        city +
        (exposOnly
          ? "."
          : ". Meet exhibitors, try products and join a hands-on workshop with local teams."),
      bannerImage: await photo(expoBanners, i),
      startDate: new Date(today + offset * day + 4 * 3600000),
      endDate: new Date(
        today + (ongoing ? 1 - offset : offset) * day + 13 * 3600000,
      ),
      attendeeCapacity: 80,
      status: "published",
      createdBy: admin._id,
      publishedAt: new Date(today - 10 * day),
      createdAt: new Date(today - 12 * day),
    });
    if (exposOnly) continue;
    // Rotate company positions so the presenter has different decisions to demonstrate.
    const start = ongoing ? 0 : [0, 1, 6, 7, 8, 5, 2, 3, 9][i];
    const companies = [...all.slice(start), ...all.slice(0, start)];
    const booths = await exhibition(expo, companies, admin, insert);
    events.push({ expo, companies, booths, ongoing });
  }
  return events;
}
