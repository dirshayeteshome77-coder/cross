import { config as loadEnv } from "dotenv";

loadEnv({ path: ".env.local" });
loadEnv({ path: ".env" });

async function main() {
  const { runDriveImportCheck } = await import("../lib/ingestion/googleDriveIngest");
  const result = await runDriveImportCheck();

  console.log("CROSS Drive Import Check");
  console.log("");

  for (const check of result.checks) {
    const status = check.ok ? "[ok]" : "[fail]";
    console.log(`${status} ${check.name}: ${check.detail}`);
  }

  if (!result.ok) {
    process.exitCode = 1;
  }
}

void main().catch((error) => {
  const message =
    error instanceof Error ? error.message : "Unexpected failure during import check.";

  console.error(message);
  process.exitCode = 1;
});
