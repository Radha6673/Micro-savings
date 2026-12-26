const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const { initServerSentry, captureServerException } = require('./services/monitoring');
initServerSentry();

const app = require('./app');
const { connectDB } = require('./config/db');
const { User } = require('./models');
const { ensureStarterMilestones } = require('./services/milestoneEngine');
const { ensureAdminDefaults } = require('./services/adminBootstrap');
const { ensureCmsDefaults } = require('./services/cmsSeedService');
const { startCronJobs } = require('./jobs/scheduler');

const PORT = process.env.PORT || 5000;

process.on('unhandledRejection', (reason) => {
  console.error('[Process] Unhandled Rejection:', reason);
  captureServerException(reason instanceof Error ? reason : new Error(String(reason)), {
    mechanism: 'unhandledRejection',
  });
});

process.on('uncaughtException', (err) => {
  console.error('[Process] Uncaught Exception:', err);
  captureServerException(err, { mechanism: 'uncaughtException' });
});

async function startServer() {
  try {
    await connectDB();
    await User.syncIndexes().catch((err) => {
      console.warn('[Startup] User.syncIndexes warning:', err.message);
    });
    await ensureStarterMilestones();
    await ensureAdminDefaults();
    await ensureCmsDefaults();
    startCronJobs();
    console.log('Connected to MongoDB');
    app.listen(PORT, () => {
      console.log(`MicroSave API listening on http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

startServer();
