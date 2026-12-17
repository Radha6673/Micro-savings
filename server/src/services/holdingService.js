const {
  User,
  Holding,
  HoldingOrder,
  Transaction,
  AppConfig,
} = require('../models');
const { AppError } = require('../middleware/errorHandler');
const { getPartner, listAssetsWithQuotes } = require('./partners');
const { checkMilestones } = require('./milestoneEngine');
const { sendNotification } = require('./notificationService');
const { trackEvent } = require('./analyticsService');

function roundUnits(val) {
  return Math.round(Number(val) * 10000) / 10000;
}

function roundInr(val) {
  return Math.round(Number(val) * 100) / 100;
}

async function assertNotInMaintenance() {
  const config = await AppConfig.findOne({ key: 'global' }).lean();
  if (config?.maintenanceMode) {
    throw new AppError(
      'Investment operations are temporarily paused for maintenance',
      503,
      'MAINTENANCE_MODE'
    );
  }
}

async function verifySandboxKyc(userId, { panNumber, fullName }) {
  const normalizedPan = String(panNumber || '').trim().toUpperCase();
  if (!/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(normalizedPan)) {
    throw new AppError(
      'Please enter a valid 10-character PAN (e.g. ABCDE1234F)',
      400,
      'INVALID_PAN'
    );
  }

  const user = await User.findById(userId);
  if (!user) {
    throw new AppError('User not found', 404, 'USER_NOT_FOUND');
  }

  user.kycStatus = 'verified';
  if (fullName && !user.name) {
    user.name = String(fullName).trim();
  }
  await user.save();

  await Promise.all([
    sendNotification(userId, {
      category: 'transactional',
      code: 'KYC_VERIFIED',
      title: 'KYC Verification Complete',
      body: 'Your PAN verification succeeded (sandbox). You can now explore Gold MF & Digital Gold buckets.',
    }),
    trackEvent({
      userId,
      eventName: 'kyc_verified',
      properties: { mode: 'sandbox_pan' },
    }),
  ]);

  return { kycStatus: user.kycStatus };
}

async function assertKycVerified(userId) {
  const user = await User.findById(userId).select('kycStatus').lean();
  if (!user) {
    throw new AppError('User not found', 404, 'USER_NOT_FOUND');
  }
  if (user.kycStatus !== 'verified') {
    throw new AppError(
      'Complete KYC verification before investing in real-asset buckets',
      403,
      'KYC_REQUIRED'
    );
  }
  return user;
}

async function buyAsset(
  userId,
  { asset, amount, riskDisclosureAccepted = false, idempotencyKey } = {}
) {
  await assertNotInMaintenance();
  const adapter = getPartner(asset);

  if (idempotencyKey) {
    const existingOrder = await HoldingOrder.findOne({
      userId,
      idempotencyKey,
    }).lean();
    if (existingOrder) {
      const portfolio = await getPortfolio(userId);
      return {
        order: existingOrder,
        portfolio,
        idempotentReplay: true,
      };
    }
  }

  await assertKycVerified(userId);

  if (adapter.ASSET_META.riskDisclosure && !riskDisclosureAccepted) {
    throw new AppError(
      'Please acknowledge the Digital Gold risk disclosure before purchasing',
      400,
      'RISK_DISCLOSURE_REQUIRED'
    );
  }

  const numericAmount = roundInr(amount);
  if (!Number.isFinite(numericAmount) || numericAmount < adapter.ASSET_META.minAmount) {
    throw new AppError(
      `Minimum investment for ${adapter.ASSET_META.schemeName} is ₹${adapter.ASSET_META.minAmount}`,
      422,
      'MIN_INVESTMENT_NOT_MET'
    );
  }

  const execution = await adapter.buy({
    userId,
    amount: numericAmount,
    idempotencyKey,
  });

  const transaction = await Transaction.create({
    userId,
    amount: execution.amountInr,
    type: 'gold_buy',
    partnerOrderId: execution.partnerOrderId,
    idempotencyKey: idempotencyKey ? `hold_${idempotencyKey}` : undefined,
    status: 'completed',
  });

  let holding = await Holding.findOne({ userId, asset });
  if (!holding) {
    holding = new Holding({
      userId,
      asset,
      partner: execution.partner,
      schemeName: adapter.ASSET_META.schemeName,
      unitLabel: adapter.ASSET_META.unitLabel,
      units: 0,
      investedAmount: 0,
      avgBuyPrice: 0,
    });
  }

  holding.units = roundUnits(holding.units + execution.units);
  holding.investedAmount = roundInr(holding.investedAmount + execution.amountInr);
  holding.avgBuyPrice =
    holding.units > 0 ? roundInr(holding.investedAmount / holding.units) : 0;
  if (adapter.ASSET_META.riskDisclosure && riskDisclosureAccepted && !holding.riskDisclosedAt) {
    holding.riskDisclosedAt = new Date();
  }
  holding.lastOrderId = execution.partnerOrderId;
  holding.lastSyncedAt = new Date();
  await holding.save();

  const order = await HoldingOrder.create({
    userId,
    holdingId: holding._id,
    asset,
    partner: execution.partner,
    side: 'buy',
    amountInr: execution.amountInr,
    gstAmount: execution.gstAmount || 0,
    units: execution.units,
    unitPrice: execution.unitPrice,
    partnerOrderId: execution.partnerOrderId,
    idempotencyKey: idempotencyKey || undefined,
    transactionId: transaction._id,
    status: execution.status,
    reconciledAt: execution.status === 'allotted' ? new Date() : null,
  });

  const milestoneResult = await checkMilestones(userId);

  await Promise.all([
    sendNotification(userId, {
      category: 'transactional',
      code: 'INVESTMENT_ALLOTTED',
      title: `Invested ₹${execution.amountInr} in ${adapter.ASSET_META.schemeName}`,
      body: `Allotted ${execution.units} ${adapter.ASSET_META.unitLabel} at ₹${execution.unitPrice}/${adapter.ASSET_META.unitLabel}.`,
      data: { asset, partnerOrderId: execution.partnerOrderId },
    }),
    trackEvent({
      userId,
      eventName: 'holding_bought',
      properties: {
        asset,
        partner: execution.partner,
        amount: execution.amountInr,
        units: execution.units,
      },
    }),
  ]);

  const portfolio = await getPortfolio(userId);
  return {
    order,
    transaction,
    milestoneResult,
    portfolio,
    idempotentReplay: false,
  };
}

async function redeemAsset(userId, { asset, units, idempotencyKey } = {}) {
  await assertNotInMaintenance();
  const adapter = getPartner(asset);

  if (idempotencyKey) {
    const existingOrder = await HoldingOrder.findOne({
      userId,
      idempotencyKey,
    }).lean();
    if (existingOrder) {
      const portfolio = await getPortfolio(userId);
      return {
        order: existingOrder,
        portfolio,
        idempotentReplay: true,
      };
    }
  }

  await assertKycVerified(userId);

  const requestedUnits = roundUnits(units);
  if (!Number.isFinite(requestedUnits) || requestedUnits <= 0) {
    throw new AppError('Redemption units must be greater than 0', 400, 'INVALID_UNITS');
  }

  const holding = await Holding.findOne({ userId, asset });
  if (!holding || holding.units < requestedUnits) {
    throw new AppError(
      `Insufficient ${adapter.ASSET_META.unitLabel} in ${adapter.ASSET_META.schemeName} (available: ${holding?.units || 0})`,
      422,
      'INSUFFICIENT_HOLDINGS'
    );
  }

  const execution = await adapter.redeem({
    userId,
    units: requestedUnits,
    idempotencyKey,
  });

  if (execution.amountInr < 1) {
    throw new AppError(
      'Minimum redemption payout must be at least ₹1',
      422,
      'MIN_REDEMPTION_NOT_MET'
    );
  }

  const prevUnits = holding.units;
  const remainingUnits = roundUnits(prevUnits - requestedUnits);
  const ratioKept = prevUnits > 0 ? remainingUnits / prevUnits : 0;

  holding.units = remainingUnits;
  holding.investedAmount = remainingUnits === 0 ? 0 : roundInr(holding.investedAmount * ratioKept);
  holding.avgBuyPrice =
    holding.units > 0 ? roundInr(holding.investedAmount / holding.units) : 0;
  holding.lastOrderId = execution.partnerOrderId;
  holding.lastSyncedAt = new Date();
  await holding.save();

  const transaction = await Transaction.create({
    userId,
    amount: execution.amountInr,
    type: 'withdraw',
    partnerOrderId: execution.partnerOrderId,
    idempotencyKey: idempotencyKey ? `redeem_${idempotencyKey}` : undefined,
    status: 'completed',
  });

  const order = await HoldingOrder.create({
    userId,
    holdingId: holding._id,
    asset,
    partner: execution.partner,
    side: 'redeem',
    amountInr: execution.amountInr,
    gstAmount: 0,
    units: execution.units,
    unitPrice: execution.unitPrice,
    partnerOrderId: execution.partnerOrderId,
    idempotencyKey: idempotencyKey || undefined,
    transactionId: transaction._id,
    status: execution.status,
    reconciledAt: new Date(),
  });

  await Promise.all([
    sendNotification(userId, {
      category: 'transactional',
      code: 'HOLDING_REDEEMED',
      title: `Redeemed ₹${execution.amountInr} from ${adapter.ASSET_META.schemeName}`,
      body: `Sold ${execution.units} ${adapter.ASSET_META.unitLabel} at ₹${execution.unitPrice}/${adapter.ASSET_META.unitLabel}.`,
      data: { asset, partnerOrderId: execution.partnerOrderId },
    }),
    trackEvent({
      userId,
      eventName: 'holding_redeemed',
      properties: {
        asset,
        amount: execution.amountInr,
        units: execution.units,
      },
    }),
  ]);

  const portfolio = await getPortfolio(userId);
  return {
    order,
    transaction,
    portfolio,
    idempotentReplay: false,
  };
}

async function getPortfolio(userId) {
  const [user, assets, holdingsDocs, orderDocs] = await Promise.all([
    User.findById(userId).select('kycStatus name').lean(),
    listAssetsWithQuotes(),
    Holding.find({ userId }).lean(),
    HoldingOrder.find({ userId }).sort({ createdAt: -1 }).limit(10).lean(),
  ]);

  const quoteByAsset = new Map(assets.map((a) => [a.asset, a.quote]));
  const metaByAsset = new Map(assets.map((a) => [a.asset, a]));

  const holdings = holdingsDocs.map((h) => {
    const quote = quoteByAsset.get(h.asset);
    const meta = metaByAsset.get(h.asset);
    const sellPrice = quote?.sellPrice || h.avgBuyPrice || 0;
    const currentValue = roundInr(h.units * sellPrice);
    const unrealizedPnl = roundInr(currentValue - h.investedAmount);
    const pnlPercent =
      h.investedAmount > 0 ? roundInr((unrealizedPnl / h.investedAmount) * 100) : 0;

    return {
      id: h._id.toString(),
      asset: h.asset,
      partner: h.partner,
      schemeName: h.schemeName,
      unitLabel: h.unitLabel,
      units: h.units,
      investedAmount: h.investedAmount,
      avgBuyPrice: h.avgBuyPrice,
      currentPrice: sellPrice,
      currentValue,
      unrealizedPnl,
      pnlPercent,
      regulated: meta?.regulated ?? true,
      lastSyncedAt: h.lastSyncedAt,
    };
  });

  const totals = holdings.reduce(
    (acc, h) => {
      acc.investedAmount = roundInr(acc.investedAmount + h.investedAmount);
      acc.currentValue = roundInr(acc.currentValue + h.currentValue);
      return acc;
    },
    { investedAmount: 0, currentValue: 0 }
  );
  totals.unrealizedPnl = roundInr(totals.currentValue - totals.investedAmount);

  return {
    kycStatus: user?.kycStatus || 'not_started',
    assets,
    holdings,
    totals,
    orders: orderDocs.map((o) => ({
      id: o._id.toString(),
      asset: o.asset,
      partner: o.partner,
      side: o.side,
      amountInr: o.amountInr,
      gstAmount: o.gstAmount,
      units: o.units,
      unitPrice: o.unitPrice,
      partnerOrderId: o.partnerOrderId,
      status: o.status,
      createdAt: o.createdAt,
    })),
  };
}

async function reconcilePendingOrders() {
  const pendingOrders = await HoldingOrder.find({ status: 'pending' }).limit(200);
  let reconciledCount = 0;

  for (const order of pendingOrders) {
    try {
      const adapter = getPartner(order.asset);
      const remote = await adapter.fetchOrderStatus(order.partnerOrderId);
      if (remote.status && remote.status !== order.status) {
        order.status = remote.status;
        order.reconciledAt = remote.reconciledAt || new Date();
        await order.save();
        reconciledCount += 1;
      }
    } catch (err) {
      if (process.env.NODE_ENV !== 'test') {
        console.error('[HoldingReconcile] Error:', order.partnerOrderId, err.message);
      }
    }
  }

  return { checked: pendingOrders.length, reconciledCount };
}

module.exports = {
  verifySandboxKyc,
  buyAsset,
  redeemAsset,
  getPortfolio,
  reconcilePendingOrders,
};
