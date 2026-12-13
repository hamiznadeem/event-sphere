import { randomBytes, createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import mongoose from "mongoose";
import dotenv from "dotenv";
import User from "../src/models/User.js";
import { prepareMongo, suffix, uri } from "./presentation/mongo.js";
import { seedCatalog } from "./presentation/catalog.js";
import { seedProgram } from "./presentation/program.js";
import { seedCommunication } from "./presentation/communication.js";

dotenv.config({ quiet: true });
if (process.env.NODE_ENV === "production")
  throw Error("Local presentation only.");
const names = {
  admin: ["Areeba Malik"],
  exhibitor: [
    "Zain Mir",
    "Hiba Sheikh",
    "Raza Ahmed",
    "Maha Shah",
    "Noor Ali",
    "Faizan Khan",
    "Sarah Amin",
    "Sami Javed",
    "Zoya Rauf",
    "Hamza Rana",
    "Hira Aziz",
    "Bilal Hassan",
  ],
  attendee: [
    "Ali Raza",
    "Aisha Khan",
    "Taha Saeed",
    "Amna Tariq",
    "Usman Ali",
    "Fariha Shah",
    "Rayan Mir",
    "Aleena Nadeem",
    "Asim Baig",
    "Ayesha Noor",
    "Imran Qazi",
    "Hina Aslam",
    "Arham Malik",
    "Fatima Zia",
    "Arif Shah",
    "Laiba Jamil",
    "Omer Saif",
    "Mehak Aziz",
    "Hasan Raza",
    "Dua Iqbal",
    "Faraz Kamal",
    "Sadia Arif",
    "Shayan Malik",
    "Anum Tariq",
  ],
};
const csv = "temp/presentation/logins" + suffix + ".csv";
const exposOnly = process.argv.includes("--expos-only");
async function credentials() {
  const accounts = [];
  for (const [role, list] of Object.entries(names)) {
    if (exposOnly && role !== "admin") continue;
    for (const [i, name] of list.entries()) {
      const email = role + (i ? i + 1 : "") + "@eventsphere.test";
      const password =
        (!i && process.env["DEMO_" + role.toUpperCase() + "_PASSWORD"]) ||
        "Es!" + randomBytes(10).toString("hex");
      if (!/^[a-zA-Z0-9!@#_.-]{8,72}$/.test(password))
        throw Error("Invalid initial demo password");
      accounts.push({ role, email, password, name });
    }
  }
  const rows = accounts.map(({ role, email, password, name }) =>
    [role, email, password, name].join(","),
  );
  try {
    await writeFile(
      csv,
      ["role,email,password,name", ...rows].join("\n") + "\n",
      { flag: "wx", mode: 0o600 },
    );
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
    const lines = (await readFile(csv, "utf8")).trim().split(/\r?\n/).slice(1);
    for (const [i, account] of accounts.entries()) {
      const [role, email, password] = lines[i]?.split(",") || [];
      if (role !== account.role || email !== account.email || !password)
        throw Error("Check " + csv);
      account.password = password;
    }
  }
  return accounts;
}

async function populate(session, accounts) {
  function insert(Model, key, fields) {
    if (exposOnly) return new Model(fields).save({ session });
    const _id = createHash("sha256")
      .update("demo:v1:" + Model.modelName + ":" + key)
      .digest("hex")
      .slice(0, 24);
    return new Model({ ...fields, _id }).save({ session });
  }
  const users = { admin: [], attendee: [], exhibitor: [] };
  for (const account of accounts) {
    const group = users[account.role];
    const analyticsConsent =
      account.role === "attendee" && group.length >= 1 && group.length <= 6;
    group.push(
      await insert(User, account.email, {
        ...account,
        analyticsConsent,
        createdAt: new Date(Date.now() - 14 * 86400000),
      }),
    );
  }
  const context = {
    admin: users.admin[0],
    attendees: users.attendee,
    exhibitors: users.exhibitor,
    insert,
  };
  context.events = await seedCatalog(context, exposOnly);
  if (exposOnly) return;
  await seedProgram(context);
  await seedCommunication(context);
}

try {
  await prepareMongo();
  const models = Object.values(mongoose.models);
  await Promise.all(models.map((model) => model.init()));
  if (await User.exists({ email: "admin@eventsphere.test", role: "admin" })) {
    console.log("Keeping existing presentation data.");
  } else {
    for (const model of models)
      if (await model.exists({}))
        throw Error("Refusing to seed a nonempty database.");
    const accounts = await credentials();
    await mongoose.connection.transaction((session) =>
      populate(session, accounts),
    );
  }
  for (const model of models)
    console.log(model.modelName, await model.countDocuments());
  console.log("Initial logins (local only): " + csv);
} finally {
  await mongoose.disconnect();
}

if (process.argv.includes("--serve")) {
  process.env.MONGODB_URI = uri;
  await import("../src/server.js");
}
