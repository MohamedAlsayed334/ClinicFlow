import mongoose from "mongoose";
import { runSeed } from "../server/src/seed.js";

async function main() {
  const demo = process.argv.includes("--demo");
  await runSeed({ demo });
  process.stdout.write(
    demo ? "Demo seed completed successfully.\n" : "Seed completed successfully.\n",
  );
}

main()
  .catch((err) => {
    process.stderr.write(`Seed failed: ${String(err)}\n`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
