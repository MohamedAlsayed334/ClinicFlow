import mongoose from "mongoose";
import readline from "readline/promises";
import { stdin as input, stdout as output } from "process";
import { env } from "../src/config/env.js";
import { isLocalMongoUri, runDbReset } from "./reset.js";
import { runSeed } from "./seed.js";
import { runStaffCreate } from "./staff.js";

const USAGE =
  "Usage: tsx seeds/cli.ts <seed [--demo] | staff --email <email> --password <password> [--name <name>] | reset [--force] [--yes]>";

function hasFlag(name: string): boolean {
  return process.argv.includes(`--${name}`);
}

function getArg(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  if (index === -1) return undefined;
  return process.argv[index + 1];
}

async function seedCommand(): Promise<void> {
  const demo = hasFlag("demo");
  await runSeed({ demo });
  process.stdout.write(
    demo
      ? "Demo seed completed successfully.\n"
      : "Seed completed successfully.\n",
  );
}

async function staffCommand(): Promise<void> {
  const email = getArg("email");
  const password = getArg("password");
  const name = getArg("name");
  if (!email || !password) {
    throw new Error(USAGE);
  }
  const user = await runStaffCreate({ email, password, name });
  process.stdout.write(
    `Staff user created.\n- name: ${user.name}\n- email: ${user.email}\n- role: ${user.role}\n- id: ${user.id}\n`,
  );
}

async function resetCommand(): Promise<void> {
  const force = hasFlag("force");
  const yes = hasFlag("yes");

  process.stdout.write(`Target MONGODB_URI: ${env.MONGODB_URI}\n`);
  if (!isLocalMongoUri(env.MONGODB_URI) && !force) {
    throw new Error(
      "Refusing to reset a non-local MongoDB URI without --force.",
    );
  }

  if (!yes) {
    const prompt = readline.createInterface({ input, output });
    const answer = (
      await prompt.question(
        "This will DELETE clinic data (users, doctors, appointments, payments, metadata). Type RESET to continue: ",
      )
    ).trim();
    prompt.close();
    if (answer !== "RESET") {
      process.stdout.write("db:reset cancelled.\n");
      return;
    }
  }

  await runDbReset({ force });
  process.stdout.write("Database reset completed.\n");
}

async function main(): Promise<void> {
  const command = process.argv[2];
  switch (command) {
    case "seed":
      await seedCommand();
      return;
    case "staff":
      await staffCommand();
      return;
    case "reset":
      await resetCommand();
      return;
    default:
      throw new Error(USAGE);
  }
}

main()
  .catch((error) => {
    process.stderr.write(`Script failed: ${String(error)}\n`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
