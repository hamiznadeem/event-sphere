import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { connectDatabase, disconnectDatabase } from "../src/config/db.js";
import { roles } from "../src/constants/roles.js";
import User from "../src/models/User.js";
import {
  emailField,
  nameField,
  passwordField,
} from "../src/validators/authValidator.js";

dotenv.config({
  path: fileURLToPath(new URL("../.env", import.meta.url)),
  quiet: true,
});

async function seedAdmin() {
  const { ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD, MONGODB_URI } = process.env;
  const input = {
    body: { name: ADMIN_NAME, email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
  };
  const nameResult = await nameField().run(input);
  const emailResult = await emailField().run(input);
  const passwordResult = await passwordField("password").run(input);

  if (
    !nameResult.isEmpty() ||
    !emailResult.isEmpty() ||
    !passwordResult.isEmpty()
  ) {
    console.error(
      "Provide a valid ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD.",
    );
    process.exitCode = 1;
    return;
  }

  if (!MONGODB_URI) {
    console.error("Set MONGODB_URI before seeding an admin.");
    process.exitCode = 1;
    return;
  }

  try {
    await connectDatabase(MONGODB_URI);
    await User.init();
    const { name, email, password } = input.body;
    const existing = await User.findOne({ email }).select("role");

    if (existing?.role === roles.ADMIN) {
      console.log(
        "An admin already uses this email. The account was left unchanged.",
      );
      return;
    }
    if (existing) {
      console.error("An exhibitor or attendee already uses ADMIN_EMAIL.");
      process.exitCode = 1;
      return;
    }

    await User.create({ name, email, password, role: roles.ADMIN });
    console.log("Admin account created.");
  } catch (error) {
    if (error.code === 11000) {
      console.error("An account already uses ADMIN_EMAIL.");
    } else {
      console.error(
        "Could not seed admin. Check the MongoDB and admin settings.",
      );
    }
    process.exitCode = 1;
  } finally {
    try {
      await disconnectDatabase();
    } catch {
      console.error("Could not close the MongoDB connection.");
      process.exitCode = 1;
    }
  }
}

await seedAdmin();
