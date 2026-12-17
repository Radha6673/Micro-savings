const cron = require('node-cron');
const { evaluateNightlyStreaks } = require('./streakJob');
const { runDailyReminders, runWeeklySummary } = require('./reminderJob');
const { runDataRetention } = require('./retentionJob');
const { runWeeklyRoundupSweeps } = require('../services/roundup');
const { reconcilePendingOrders } = require('../services/holdingService');

let scheduledTasks = [];

function startCronJobs() {
  if (process.env.NODE_ENV === 'test' || scheduledTasks.length > 0) {
    return scheduledTasks;
  }

  const options = { timezone: 'Asia/Kolkata' };

  scheduledTasks = [
    // 00:05 IST: evaluate streaks & apply streak freezes
    cron.schedule(
      '5 0 * * *',
      () => {
        evaluateNightlyStreaks().catch((err) =>
          console.error('[Cron:streakJob] Error:', err)
        );
      },
      options
    ),

    // Every 15 minutes IST: send daily save reminders at user-chosen time
    cron.schedule(
      '*/15 * * * *',
      () => {
        runDailyReminders().catch((err) =>
          console.error('[Cron:dailyReminder] Error:', err)
        );
      },
      options
    ),

    // Sunday 19:00 IST: weekly savings summary
    cron.schedule(
      '0 19 * * 0',
      () => {
        runWeeklySummary().catch((err) =>
          console.error('[Cron:weeklySummary] Error:', err)
        );
      },
      options
    ),

    // 02:00 IST: clean up expired/used OTP records
    cron.schedule(
      '0 2 * * *',
      () => {
        runDataRetention().catch((err) =>
          console.error('[Cron:retention] Error:', err)
        );
      },
      options
    ),

    // Sunday 20:00 IST: sweep accumulated pending round-ups
    cron.schedule(
      '0 20 * * 0',
      () => {
        runWeeklyRoundupSweeps().catch((err) =>
          console.error('[Cron:roundupSweep] Error:', err)
        );
      },
      options
    ),

    // 23:30 IST daily: reconcile pending partner investment orders
    cron.schedule(
      '30 23 * * *',
      () => {
        reconcilePendingOrders().catch((err) =>
          console.error('[Cron:holdingReconcile] Error:', err)
        );
      },
      options
    ),
  ];

  console.log('[Cron] Scheduled 6 background jobs (Asia/Kolkata)');
  return scheduledTasks;
}

function stopCronJobs() {
  for (const task of scheduledTasks) {
    task.stop();
  }
  scheduledTasks = [];
}

module.exports = { startCronJobs, stopCronJobs };
