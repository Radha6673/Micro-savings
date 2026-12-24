const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const mongoose = require('mongoose');

const { EJSON } = mongoose.mongo.BSON;
const BACKUP_FORMAT = 'microsave-ejson-v1';

function sha256(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

function formatTimestampFolder(date = new Date()) {
  return date.toISOString().replace(/[:.]/g, '-');
}

function resolveDb(connection) {
  const conn = connection || mongoose.connection;
  if (!conn || conn.readyState !== 1 || !conn.db) {
    throw new Error('MongoDB connection is not active');
  }
  return conn.db;
}

function pruneOldBackups(baseDir, retentionCount) {
  const keep = Number(retentionCount);
  if (!Number.isInteger(keep) || keep < 1 || !fs.existsSync(baseDir)) {
    return [];
  }

  const dirs = fs
    .readdirSync(baseDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => ({
      name: entry.name,
      fullPath: path.join(baseDir, entry.name),
      mtimeMs: fs.statSync(path.join(baseDir, entry.name)).mtimeMs,
    }))
    .filter((item) => fs.existsSync(path.join(item.fullPath, 'manifest.json')))
    .sort((a, b) => b.mtimeMs - a.mtimeMs || b.name.localeCompare(a.name));

  const removed = [];
  for (const oldDir of dirs.slice(keep)) {
    fs.rmSync(oldDir.fullPath, { recursive: true, force: true });
    removed.push(oldDir.fullPath);
  }
  return removed;
}

async function exportBackup({
  outputDir,
  retentionCount = Number(process.env.BACKUP_RETENTION_COUNT || 14),
  connection,
  label,
} = {}) {
  const db = resolveDb(connection);
  const baseDir = path.resolve(
    outputDir || process.env.BACKUP_DIR || path.join(process.cwd(), 'backups')
  );
  fs.mkdirSync(baseDir, { recursive: true });

  const folderName = label || formatTimestampFolder();
  const targetDir = path.join(baseDir, folderName);
  fs.mkdirSync(targetDir, { recursive: true });

  const collectionInfos = await db.listCollections().toArray();
  const collectionNames = collectionInfos
    .map((c) => c.name)
    .filter((name) => !name.startsWith('system.'))
    .sort();

  const collections = {};
  const documentCounts = {};
  let totalDocuments = 0;

  for (const name of collectionNames) {
    const docs = await db.collection(name).find({}).toArray();
    collections[name] = docs;
    documentCounts[name] = docs.length;
    totalDocuments += docs.length;
  }

  const payloadString = EJSON.stringify({
    format: BACKUP_FORMAT,
    createdAt: new Date(),
    dbName: db.databaseName,
    collections,
  });
  const compressed = zlib.gzipSync(Buffer.from(payloadString, 'utf8'));
  const checksum = sha256(compressed);

  const archivePath = path.join(targetDir, 'backup.ejson.gz');
  const manifestPath = path.join(targetDir, 'manifest.json');
  fs.writeFileSync(archivePath, compressed);

  const manifest = {
    format: BACKUP_FORMAT,
    createdAt: new Date().toISOString(),
    dbName: db.databaseName,
    collectionCount: collectionNames.length,
    totalDocuments,
    documentCounts,
    archiveFile: 'backup.ejson.gz',
    archiveBytes: compressed.length,
    sha256: checksum,
  };
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));

  const pruned = pruneOldBackups(baseDir, retentionCount);

  return {
    backupDir: targetDir,
    archivePath,
    manifestPath,
    manifest,
    pruned,
  };
}

function readAndVerifyArchive(backupDir) {
  const resolvedDir = path.resolve(backupDir);
  const manifestPath = path.join(resolvedDir, 'manifest.json');
  if (!fs.existsSync(manifestPath)) {
    throw new Error(`Backup manifest not found at ${manifestPath}`);
  }

  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  if (manifest.format !== BACKUP_FORMAT) {
    throw new Error(`Unsupported backup format: ${manifest.format}`);
  }

  const archivePath = path.join(resolvedDir, manifest.archiveFile || 'backup.ejson.gz');
  if (!fs.existsSync(archivePath)) {
    throw new Error(`Backup archive not found at ${archivePath}`);
  }

  const compressed = fs.readFileSync(archivePath);
  const actualHash = sha256(compressed);
  if (manifest.sha256 && actualHash !== manifest.sha256) {
    throw new Error('Backup checksum verification failed (archive may be corrupted)');
  }

  const rawJson = zlib.gunzipSync(compressed).toString('utf8');
  const parsed = EJSON.parse(rawJson);
  if (!parsed || typeof parsed.collections !== 'object') {
    throw new Error('Invalid backup archive structure');
  }

  return { manifest, payload: parsed };
}

function verifyBackup(backupDir) {
  const { manifest } = readAndVerifyArchive(backupDir);
  return {
    verified: true,
    manifest,
  };
}

async function restoreBackup({
  backupDir,
  dropExisting = false,
  connection,
} = {}) {
  const db = resolveDb(connection);
  const { manifest, payload } = readAndVerifyArchive(backupDir);

  const restoredCounts = {};
  for (const [name, docs] of Object.entries(payload.collections || {})) {
    const col = db.collection(name);
    if (dropExisting) {
      await col.deleteMany({});
      if (docs.length > 0) {
        await col.insertMany(docs, { ordered: false });
      }
      restoredCounts[name] = docs.length;
    } else {
      let upserted = 0;
      for (const doc of docs) {
        if (doc && doc._id !== undefined) {
          await col.replaceOne({ _id: doc._id }, doc, { upsert: true });
          upserted += 1;
        } else {
          await col.insertOne(doc);
          upserted += 1;
        }
      }
      restoredCounts[name] = upserted;
    }
  }

  return {
    restored: true,
    dropExisting,
    sourceDb: manifest.dbName,
    targetDb: db.databaseName,
    createdAt: manifest.createdAt,
    restoredCounts,
  };
}

module.exports = {
  BACKUP_FORMAT,
  exportBackup,
  verifyBackup,
  restoreBackup,
  pruneOldBackups,
};
