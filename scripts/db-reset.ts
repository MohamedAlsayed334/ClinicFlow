import readline from "readline/promises";
import { stdin as input, stdout as output } from "process";
import mongoose from "mongoose";
import { env } from "../server/src/config/env.js";
import { runDbReset } from "../server/src/seed.js";

async function main() {
  const force = process.argv.includes("--force");
  const yes = process.argv.includes("--yes");
  const isLocalUri =
    env.MONGODB_URI.includes("127.0.0.1") ||
    env.MONGODB_URI.includes("localhost") ||
    env.MONGODB_URI.includes("mongo:27017");

  process.stdout.write(`Target MONGODB_URI: ${env.MONGODB_URI}\n`);
  if (!isLocalUri && !force) {
    throw new Error(
      "Refusing to reset a non-local MongoDB URI without --force.",
    );
  }

  if (!yes) {
    const rl = readline.createInterface({ input, output });
    const answer = (await rl.question(
      "This will DELETE clinic data (users, doctors, appointments, payments, metadata). Type RESET to continue: ",
    )).trim();
    rl.close();
    if (answer !== "RESET") {
      process.stdout.write("db:reset cancelled.\n");
      return;
    }
  }

  await runDbReset({ force });
  process.stdout.write("Database reset completed.\n");
}

main()
  .catch((err) => {
    process.stderr.write(`db:reset failed: ${String(err)}\n`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
