import { timingSafeEqual } from "node:crypto";
import { Buffer } from "node:buffer";
import { Router } from "express";
import { rateLimit } from "express-rate-limit";
import { roles } from "../constants/roles.js";
import User from "../models/User.js";
import {
  emailField,
  nameField,
  passwordField,
} from "../validators/authValidator.js";

const router = Router();
const setupKey = process.env.ADMIN_SETUP_KEY;
const setupOrigin = process.env.RENDER_EXTERNAL_URL || process.env.CLIENT_URL;

router.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  res.set("X-Robots-Tag", "noindex, nofollow");
  if (
    !setupKey ||
    setupKey.trim().length < 32 ||
    setupKey === process.env.ADMIN_PASSWORD
  ) {
    return res.sendStatus(404);
  }
  next();
});

router.get("/", async (req, res) => {
  if (await User.exists({ role: roles.ADMIN })) return res.sendStatus(404);
  res.send(`<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>EventSphere | First administrator</title>
<style>
body{font:16px/1.5 system-ui;background:#edf0f4;color:#171719;margin:0;padding:12vh 16px}
main{max-width:400px;margin:auto;padding:30px;border-radius:28px;background:white}
h1{font-size:24px}p{color:#52525b}input,button{box-sizing:border-box;width:100%;padding:14px;border:1px solid #aaa;border-radius:16px;font:inherit;margin-top:8px}
button{background:#171719;color:white;cursor:pointer;border-radius:32px;margin-top:18px}
</style></head><body><main><strong>EventSphere</strong>
<h1>Create the first administrator</h1>
<p>Check the admin details in your server settings before continuing. This setup closes after the first admin is created.</p>
<form method="post" action="/api/setup/admin">
<label for="key">Setup key</label>
<input id="key" name="key" type="password" required minlength="32" autocomplete="off">
<button type="submit">Create admin</button></form>
</main></body></html>`);
});

const attempts = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  skipSuccessfulRequests: true,
});

async function createFirstAdmin(req, res) {
  if (
    !setupOrigin ||
    req.get("Origin") !== setupOrigin ||
    !req.is("application/x-www-form-urlencoded")
  ) {
    return res.sendStatus(403);
  }
  const key = req.body?.key;
  if (
    typeof key !== "string" ||
    Buffer.byteLength(key) !== Buffer.byteLength(setupKey) ||
    !timingSafeEqual(Buffer.from(key), Buffer.from(setupKey))
  ) {
    return res.sendStatus(403);
  }
  if (await User.exists({ role: roles.ADMIN })) return res.sendStatus(404);

  // Only the server operator chooses the account. Ignore extra form fields.
  const input = {
    body: {
      name: process.env.ADMIN_NAME,
      email: process.env.ADMIN_EMAIL,
      password: process.env.ADMIN_PASSWORD,
    },
  };
  for (const field of [nameField(), emailField(), passwordField("password")]) {
    const result = await field.run(input);
    if (!result.isEmpty())
      return res
        .status(400)
        .send("Check the admin name, email and password in server settings.");
  }
  try {
    // The unique email index also protects against simultaneous submissions.
    await User.create({ ...input.body, role: roles.ADMIN });
  } catch (error) {
    if (error.code === 11000)
      return res
        .status(409)
        .send("Email already in use. No account was changed.");
    throw error;
  }
  res
    .status(201)
    .send(
      "Admin account created. Remove the setup key and admin credentials from server settings, then sign in at /login.",
    );
}

router.post("/", attempts, createFirstAdmin);
export default router;
