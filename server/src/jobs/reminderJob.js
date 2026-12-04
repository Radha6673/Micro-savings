const { User, Transaction, Streak, UserNotification, AppConfig } = require('../models');
const { getIstDayKey } = require('../services/milestoneEngine');
const { sendNotification, isIstQuietHours } = require('../services/notificationService');

const IST_TIME_FORMATTER = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

function timeToMinutes(hhmm) {
  const [h, m] = String(hhmm || '20:00')
    .split(':')
    .map(Number);
  return h * 60 + m;
}

async function runDailyReminders(now = new Date(), { ignoreTimeWindow = false } = {}) {
  const config = await AppConfig.findOne({ key: 'global' }).lean();
  if (config && config.remindersEnabled === false) {
    return { sent: 0, skipped: 'DISABLED' };
  }

  if (isIstQuietHours(now)) {
    return { sent: 0, skipped: 'QUIET_HOURS' };
  }

  const todayKey = getIstDayKey(now);
  const istTodayStart = new Date(`${todayKey}T00:00:00.000+05:30`);
  const currentMinutes = timeToMinutes(IST_TIME_FORMATTER.format(now));

  const [users, savedTodayIds, alreadyRemindedIds, streaks] = await Promise.all([
    User.find({ status: 'active', 'reminder.enabled': { $ne: false } })
      .select('_id reminder language')
      .lean(),
    Transaction.distinct('userId', {
      status: 'completed',
      type: { $in: ['deposit', 'roundup'] },
      createdAt: { $gte: istTodayStart },
    }),
    UserNotification.distinct('userId', {
      code: 'N-03',
      sentAt: { $gte: istTodayStart },
    }),
    Streak.find({}).select('userId currentStreak').lean(),
  ]);

  const savedSet = new Set(savedTodayIds.map((id) => id.toString()));
  const remindedSet = new Set(alreadyRemindedIds.map((id) => id.toString()));
  const streakMap = new Map(streaks.map((s) => [s.userId.toString(), s.currentStreak]));

  let sent = 0;

  for (const user of users) {
    const uid = user._id.toString();
    if (savedSet.has(uid) || remindedSet.has(uid)) continue;

    if (!ignoreTimeWindow) {
      const targetMin = timeToMinutes(user.reminder?.time || '20:00');
      const diff = currentMinutes - targetMin;
      if (diff < 0 || diff >= 15) continue;
    }

    const streakDays = streakMap.get(uid) || 0;
    const isHi = user.language === 'hi';
    const result = await sendNotification(user._id, {
      code: 'N-03',
      category: 'reminder',
      title: isHi ? 'आज की ₹10 बचत बाकी है' : "Ready for today's ₹10?",
      body: isHi
        ? `अपनी ${streakDays}-दिन की स्ट्रीक जारी रखने के लिए आज बचत करें।`
        : `Keep your ${streakDays}-day streak going with a quick ₹10 save.`,
      now,
    });

    if (result.delivered) sent += 1;
  }

  return { sent };
}

async function runWeeklySummary(now = new Date()) {
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

  const [users, weeklyAgg, streaks] = await Promise.all([
    User.find({ status: 'active' }).select('_id language').lean(),
    Transaction.aggregate([
      {
        $match: {
          status: 'completed',
          type: { $in: ['deposit', 'roundup'] },
          createdAt: { $gte: sevenDaysAgo, $lte: now },
        },
      },
      { $group: { _id: '$userId', total: { $sum: '$amount' } } },
    ]),
    Streak.find({}).select('userId currentStreak').lean(),
  ]);

  const weeklyMap = new Map(weeklyAgg.map((r) => [r._id.toString(), r.total]));
  const streakMap = new Map(streaks.map((s) => [s.userId.toString(), s.currentStreak]));

  let sent = 0;
  for (const user of users) {
    const uid = user._id.toString();
    const amount = weeklyMap.get(uid) || 0;
    const streakDays = streakMap.get(uid) || 0;
    const isHi = user.language === 'hi';

    const result = await sendNotification(user._id, {
      code: 'N-09',
      category: 'motivational',
      title: isHi ? 'साप्ताहिक बचत सारांश' : 'Your weekly savings recap',
      body: isHi
        ? `इस सप्ताह: ₹${amount} बचाए, ${streakDays}-दिन की स्ट्रीक।`
        : `This week: ₹${amount} saved, ${streakDays}-day streak.`,
      now,
    });

    if (result.delivered) sent += 1;
  }

  return { sent };
}

module.exports = { runDailyReminders, runWeeklySummary };
