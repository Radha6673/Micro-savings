require('dotenv').config();

const { connectDB, disconnectDB } = require('../config/db');
const { verifyBackup, restoreBackup } = require('../services/backupService');

function parseArg(flag) {
  const idx = process.argv.indexOf(flag);
  if (idx !== -1 && process.argv[idx + 1]) {
    return process.argv[idx + 1];
  }
  return undefined;
}

function hasFlag(flag) {
  return process.argv.includes(flag);
}

async function main() {
  const backupDir = parseArg('--from');
  if (!backupDir) {
    console.error(
      'Usage: node src/scripts/restoreDb.js --from <backupDir> [--verify-only] [--drop --confirm]'
    );
    process.exit(1);
  }

  const verifyOnly = hasFlag('--verify-only');
  const dropExisting = hasFlag('--drop');
  const confirmed = hasFlag('--confirm') || process.env.CONFIRM_RESTORE === 'true';

  if (dropExisting && !confirmed) {
    console.error(
      'Refusing destructive --drop restore without explicit --confirm flag (or CONFIRM_RESTORE=true).'
    );
    process.exit(1);
  }

  const verified = verifyBackup(backupDir);
  console.log('[DB Restore] Backup checksum verified:', verified.manifest.sha256);
  console.log(`  Snapshot date: ${verified.manifest.createdAt}`);
  console.log(`  Collections  : ${verified.manifest.collectionCount}`);
  console.log(`  Documents    : ${verified.manifest.totalDocuments}`);

  if (verifyOnly) {
    return;
  }

  await connectDB();
  try {
    const result = await restoreBackup({
      backupDir,
      dropExisting,
    });
    console.log('[DB Restore] Completed successfully:', result.restoredCounts);
  } finally {
    await disconnectDB();
  }
}

main().catch((err) => {
  console.error('[DB Restore] Failed:', err.message);
  process.exit(1);
});
