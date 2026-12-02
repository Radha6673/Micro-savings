const { AdminUser, AppConfig } = require('../models');
const { hashPassword } = require('../utils/password');

async function ensureAdminDefaults() {
  await AppConfig.findOneAndUpdate(
    { key: 'global' },
    { $setOnInsert: { key: 'global' } },
    { upsert: true, new: true }
  );

  const existingCount = await AdminUser.countDocuments({});
  if (existingCount === 0) {
    const email = (process.env.ADMIN_BOOTSTRAP_EMAIL || 'admin@microsave.in').toLowerCase();
    const password = process.env.ADMIN_BOOTSTRAP_PASSWORD || 'Admin@12345';

    await AdminUser.create({
      name: 'Super Admin',
      email,
      passwordHash: hashPassword(password),
      role: 'super_admin',
      isActive: true,
      twoFactorEnabled: false,
      sessionTimeoutMinutes: 30,
    });

    if (process.env.NODE_ENV !== 'test') {
      console.log(`[AdminBootstrap] Created initial Super Admin (${email})`);
    }
  }
}

module.exports = { ensureAdminDefaults };
