require('dotenv').config();

const { connectDB, disconnectDB } = require('../config/db');
const { exportBackup } = require('../services/backupService');

function parseArg(flag) {
  const idx = process.argv.indexOf(flag);
  if (idx !== -1 && process.argv[idx + 1]) {
    return process.argv[idx + 1];
  }
  return undefined;
}

async function main() {
  const outputDir = parseArg('--out');
  const retentionArg = parseArg('--keep');
  const retentionCount = retentionArg ? Number(retentionArg) : undefined;

  await connectDB();
  try {
    const result = await exportBackup({
      outputDir,
      retentionCount,
    });

    console.log('[DB Backup] Completed successfully:');
    console.log(`  Directory : ${result.backupDir}`);
    console.log(`  Collections: ${result.manifest.collectionCount}`);
    console.log(`  Documents  : ${result.manifest.totalDocuments}`);
    console.log(`  Size       : ${result.manifest.archiveBytes} bytes`);
    console.log(`  SHA-256    : ${result.manifest.sha256}`);
    if (result.pruned.length > 0) {
      console.log(`  Pruned old : ${result.pruned.length} snapshot(s)`);
    }
  } finally {
    await disconnectDB();
  }
}

main().catch((err) => {
  console.error('[DB Backup] Failed:', err.message);
  process.exit(1);
});
