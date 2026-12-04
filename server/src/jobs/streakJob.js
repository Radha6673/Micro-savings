const { Streak, AppConfig } = require('../models');
const { getIstDayKey, getPreviousIstDayKey } = require('../services/milestoneEngine');
const { sendNotification } = require('../services/notificationService');

async function evaluateNightlyStreaks(now = new Date()) {
  const config = await AppConfig.findOne({ key: 'global' }).lean();
  const freezeEnabled = config?.streakFreezeEnabled !== false;

  const todayKey = getIstDayKey(now);
  const yesterdayKey = getPreviousIstDayKey(now);
  const streaks = await Streak.find({ currentStreak: { $gt: 0 } });

  let frozenCount = 0;
  let resetCount = 0;

  for (const streak of streaks) {
    const lastKey = streak.lastSavedDate ? getIstDayKey(streak.lastSavedDate) : null;
    if (lastKey === todayKey || lastKey === yesterdayKey) {
      continue;
    }

    if (freezeEnabled && streak.freezeCount > 0) {
      const preservedStreak = streak.currentStreak;
      streak.freezeCount -= 1;
      streak.lastFreezeUsedAt = now;
      streak.lastSavedDate = new Date(`${yesterdayKey}T23:55:00.000+05:30`);
      await streak.save();
      frozenCount += 1;

      await sendNotification(streak.userId, {
        code: 'STREAK_FREEZE_USED',
        category: 'motivational',
        title: 'Streak freeze applied!',
        body: `We used a streak freeze so your ${preservedStreak}-day streak is safe.`,
        now,
      });
    } else {
      streak.streakBrokenAt = now;
      streak.currentStreak = 0;
      await streak.save();
      resetCount += 1;

      await sendNotification(streak.userId, {
        code: 'STREAK_LOST',
        category: 'motivational',
        title: 'Your savings are safe',
        body: 'Your streak ended, but your savings are safe. Start a new one today with ₹10.',
        now,
      });
    }
  }

  return { checked: streaks.length, frozenCount, resetCount };
}

module.exports = { evaluateNightlyStreaks };
