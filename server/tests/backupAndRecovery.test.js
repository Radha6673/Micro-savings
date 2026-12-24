const fs = require('fs');
const os = require('os');
const path = require('path');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { connectDB, disconnectDB } = require('../src/config/db');
const { User, Goal, Transaction, SiteConfig } = require('../src/models');
const {
  exportBackup,
  verifyBackup,
  restoreBackup,
} = require('../src/services/backupService');

let mongoServer;
let tempRoot;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create({
    binary: { version: '6.0.15' },
  });
  await connectDB(mongoServer.getUri());
  tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'microsave-backup-test-'));
}, 300000);

afterAll(async () => {
  await disconnectDB();
  if (mongoServer) {
    await mongoServer.stop();
  }
  if (tempRoot && fs.existsSync(tempRoot)) {
    fs.rmSync(tempRoot, { recursive: true, force: true });
  }
});

beforeEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    Goal.deleteMany({}),
    Transaction.deleteMany({}),
    SiteConfig.deleteMany({}),
  ]);
});

describe('Database Backup & Recovery Service', () => {
  it('exports EJSON archive with SHA-256 manifest, detects tampering, and restores ObjectIds/Dates losslessly', async () => {
    const user = await User.create({
      phone: '9876543210',
      name: 'Radha Saver',
      totalSaved: 500,
    });
    const goal = await Goal.create({
      userId: user._id,
      title: 'Emergency Cushion',
      targetAmount: 5000,
      savedAmount: 500,
    });
    const tx = await Transaction.create({
      userId: user._id,
      goalId: goal._id,
      type: 'deposit',
      amount: 500,
      status: 'completed',
      idempotencyKey: 'backup-test-tx-1',
    });

    const outDir = path.join(tempRoot, 'run-1');
    const exported = await exportBackup({
      outputDir: outDir,
      retentionCount: 5,
      label: 'snap-1',
    });

    expect(fs.existsSync(exported.archivePath)).toBe(true);
    expect(fs.existsSync(exported.manifestPath)).toBe(true);
    expect(exported.manifest.totalDocuments).toBeGreaterThanOrEqual(3);

    const verification = verifyBackup(exported.backupDir);
    expect(verification.verified).toBe(true);
    expect(verification.manifest.sha256).toBe(exported.manifest.sha256);

    // Wipe database to simulate disaster
    await Promise.all([
      User.deleteMany({}),
      Goal.deleteMany({}),
      Transaction.deleteMany({}),
    ]);
    expect(await User.countDocuments({})).toBe(0);

    // Restore from backup
    const restored = await restoreBackup({
      backupDir: exported.backupDir,
      dropExisting: true,
    });
    expect(restored.restored).toBe(true);

    const restoredUser = await User.findById(user._id);
    const restoredGoal = await Goal.findById(goal._id);
    const restoredTx = await Transaction.findById(tx._id);

    expect(restoredUser).not.toBeNull();
    expect(restoredUser.name).toBe('Radha Saver');
    expect(restoredUser.createdAt).toBeInstanceOf(Date);
    expect(restoredGoal.userId.toString()).toBe(user._id.toString());
    expect(restoredTx.amount).toBe(500);

    // Corrupt archive and confirm verifyBackup fails checksum check
    const raw = fs.readFileSync(exported.archivePath);
    raw[0] = raw[0] ^ 0xff;
    fs.writeFileSync(exported.archivePath, raw);
    expect(() => verifyBackup(exported.backupDir)).toThrow(/checksum verification failed/i);
  });

  it('prunes old backup directories beyond retentionCount', async () => {
    const outDir = path.join(tempRoot, 'retention-test');
    const b1 = await exportBackup({ outputDir: outDir, retentionCount: 10, label: 'snap-a' });
    await new Promise((r) => setTimeout(r, 20));
    const b2 = await exportBackup({ outputDir: outDir, retentionCount: 10, label: 'snap-b' });
    await new Promise((r) => setTimeout(r, 20));
    const b3 = await exportBackup({ outputDir: outDir, retentionCount: 2, label: 'snap-c' });

    expect(b3.pruned).toContain(b1.backupDir);
    expect(fs.existsSync(b1.backupDir)).toBe(false);
    expect(fs.existsSync(b2.backupDir)).toBe(true);
    expect(fs.existsSync(b3.backupDir)).toBe(true);
  });
});
