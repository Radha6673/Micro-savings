const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const app = require('./app');
const { connectDB } = require('./config/db');
const { ensureStarterMilestones } = require('./services/milestoneEngine');
const { ensureAdminDefaults } = require('./services/adminBootstrap');
const { startCronJobs } = require('./jobs/scheduler');

const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    await connectDB();
    await ensureStarterMilestones();
    await ensureAdminDefaults();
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
