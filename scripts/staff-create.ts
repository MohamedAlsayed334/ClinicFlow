import mongoose from "mongoose";
import { runStaffCreate } from "../server/src/seed.js";

function getArg(name: string): string | undefined {
  const idx = process.argv.indexOf(`--${name}`);
  if (idx === -1) return undefined;
  return process.argv[idx + 1];
}

async function main() {
  const email = getArg("email");
  const password = getArg("password");
  const name = getArg("name");
  if (!email || !password) {
    throw new Error(
      "Usage: npm run staff:create -- --email <email> --password <password> [--name <display name>]",
    );
  }
  const user = await runStaffCreate({ email, password, name });
  process.stdout.write(
    `Staff user created.\n- name: ${user.name}\n- email: ${user.email}\n- role: ${user.role}\n- id: ${user.id}\n`,
  );
}

main()
  .catch((err) => {
    process.stderr.write(`staff:create failed: ${String(err)}\n`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
