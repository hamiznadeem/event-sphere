import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import mongoose from "mongoose";

const host = "127.0.0.1:27041";
const set = "rsEventSphereDemo";
const folder = resolve("temp/presentation");
// A named rehearsal gets fresh dates without resetting previous practice.
const edition = process.argv
  .find((arg) => arg.startsWith("--edition="))
  ?.slice(10);
if (edition !== undefined && !/^[a-z0-9_-]{1,24}$/.test(edition))
  throw Error("Use a short lowercase demo name, e.g. --edition=viva1");
export const suffix = edition ? "_" + edition : "";
export const uri =
  "mongodb://" +
  host +
  "/eventsphere_presentation" +
  suffix +
  "?replicaSet=" +
  set;

async function connect() {
  const client = new mongoose.mongo.MongoClient(
    "mongodb://" + host + "/?directConnection=true",
    { serverSelectionTimeoutMS: 800 },
  );
  try {
    return await client.connect();
  } catch (error) {
    await client.close();
    if (
      error.cause?.message?.includes("ECONNREFUSED") ||
      error.message.includes("ECONNREFUSED")
    )
      return null;
    throw error;
  }
}

export async function prepareMongo() {
  const dbPath = resolve(folder, "mongo");
  await mkdir(dbPath, { recursive: true });
  let client = await connect();
  if (!client) {
    const windows = "C:/Program Files/MongoDB/Server/8.3/bin/mongod.exe";
    const executable =
      process.env.MONGOD_BIN || (existsSync(windows) ? windows : "mongod");
    const child = spawn(
      executable,
      [
        "--port",
        "27041",
        "--bind_ip",
        "127.0.0.1",
        "--dbpath",
        dbPath,
        "--replSet",
        set,
        "--logpath",
        resolve(folder, "mongo.log"),
        "--logappend",
      ],
      { windowsHide: true, stdio: "ignore", detached: true },
    );
    let failed;
    child.once("error", (error) => {
      failed = error;
    });
    child.unref();
    for (let i = 0; !client && i < 30; i++) {
      await wait(300);
      if (failed) throw failed;
      if (child.exitCode !== null) break;
      client = await connect();
    }
  }
  if (!client) throw Error("Check temp/presentation/mongo.log and MONGOD_BIN.");
  try {
    const admin = client.db("admin");
    const { parsed } = await admin.command({ getCmdLineOpts: 1 });
    if (
      resolve(parsed.storage?.dbPath || ".") !== dbPath ||
      parsed.replication?.replSet !== set ||
      parsed.net.bindIp !== "127.0.0.1"
    )
      throw Error("Port 27041 is not the dedicated demo instance.");
    const hello = await admin.command({ hello: 1 });
    if (!hello.setName && hello.isreplicaset)
      await admin.command({
        replSetInitiate: { _id: set, members: [{ _id: 0, host }] },
      });
  } finally {
    await client.close();
  }
  await mongoose.connect(uri);
}
