import { config as loadEnv } from "dotenv";

loadEnv({ path: ".env.local" });
loadEnv({ path: ".env" });

function isDryRunRequested() {
  if (process.argv.includes("--dry-run")) {
    return true;
  }

  const npmDryRun = process.env.npm_config_dry_run;
  return typeof npmDryRun === "string" && npmDryRun !== "false";
}

async function main() {
  const { processDriveEvidence } = await import("../lib/ingestion/googleDriveIngest");
  const dryRun = isDryRunRequested();

  console.log("Scanning Google Drive...");

  const result = await processDriveEvidence({ dryRun });

  console.log(`Files detected: ${result.scanned}`);
  console.log("");

  if (dryRun) {
    console.log("Would import:");

    if (result.wouldImportItems.length === 0) {
      console.log("  (none)");
    } else {
      for (const item of result.wouldImportItems) {
        console.log(`  ${item.sourcePath}`);
      }
    }

    console.log("");
    console.log("Skipped:");
    console.log(`  duplicate: ${result.skipSummary.duplicate}`);
    console.log(`  invalid metadata: ${result.skipSummary.invalidMetadata}`);
    console.log(`  unsupported type: ${result.skipSummary.unsupportedType}`);
    console.log(`Errors: ${result.errors}`);
    console.log("");
    console.log("Dry run only. No storage uploads or SQL writes were performed.");
  } else {
    console.log("CROSS Drive Import Complete");
    console.log("");
    console.log(`Files scanned: ${result.scanned}`);
    console.log(`Imported: ${result.imported}`);
    console.log(`Skipped (duplicates): ${result.skipSummary.duplicate}`);
    console.log(`Skipped (invalid metadata): ${result.skipSummary.invalidMetadata}`);
    console.log(`Skipped (unsupported type): ${result.skipSummary.unsupportedType}`);
    console.log(`Errors: ${result.errors}`);
    console.log("");
    console.log(`Storage uploaded: ${result.storageUploaded}`);
    console.log(`SQL records created: ${result.sqlRecordsCreated}`);
  }

  if (result.skippedItems.length > 0) {
    console.log("");
    console.log("Skip details:");

    for (const item of result.skippedItems) {
      console.log(`[skip:${item.code}] ${item.sourcePath} :: ${item.reason}`);
    }
  }

  if (result.errorItems.length > 0) {
    console.log("");
    console.log("Error details:");

    for (const item of result.errorItems) {
      console.error(`[error] ${item.sourcePath} :: ${item.reason}`);
    }
  }

  if (result.errors > 0) {
    process.exitCode = 1;
  }
}

void main().catch((error) => {
  const message =
    error instanceof Error ? error.message : "Unexpected failure during Drive import.";

  console.error(message);
  process.exitCode = 1;
});
