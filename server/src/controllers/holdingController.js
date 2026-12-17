const holdingService = require('../services/holdingService');

async function getHoldings(req, res, next) {
  try {
    const portfolio = await holdingService.getPortfolio(req.user.id);
    res.json(portfolio);
  } catch (err) {
    next(err);
  }
}

async function verifyKyc(req, res, next) {
  try {
    const result = await holdingService.verifySandboxKyc(req.user.id, req.body);
    res.json({
      message: 'Sandbox KYC verified successfully',
      ...result,
    });
  } catch (err) {
    next(err);
  }
}

async function buy(req, res, next) {
  try {
    const idempotencyKey =
      req.body.idempotencyKey || req.headers['idempotency-key'] || undefined;

    const result = await holdingService.buyAsset(req.user.id, {
      asset: req.body.asset,
      amount: req.body.amount,
      riskDisclosureAccepted: req.body.riskDisclosureAccepted,
      idempotencyKey,
    });

    if (result.idempotentReplay) {
      return res.status(200).json({
        order: result.order,
        ...result.portfolio,
        idempotentReplay: true,
      });
    }

    return res.status(201).json({
      order: result.order,
      streak: result.milestoneResult.streak,
      totalSaved: result.milestoneResult.totalSaved,
      level: result.milestoneResult.level,
      newlyUnlocked: result.milestoneResult.newlyUnlocked,
      ...result.portfolio,
    });
  } catch (err) {
    return next(err);
  }
}

async function redeem(req, res, next) {
  try {
    const idempotencyKey =
      req.body.idempotencyKey || req.headers['idempotency-key'] || undefined;

    const result = await holdingService.redeemAsset(req.user.id, {
      asset: req.body.asset,
      units: req.body.units,
      idempotencyKey,
    });

    if (result.idempotentReplay) {
      return res.status(200).json({
        order: result.order,
        ...result.portfolio,
        idempotentReplay: true,
      });
    }

    return res.status(201).json({
      order: result.order,
      ...result.portfolio,
    });
  } catch (err) {
    return next(err);
  }
}

async function reconcile(_req, res, next) {
  try {
    const report = await holdingService.reconcilePendingOrders();
    res.json(report);
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getHoldings,
  verifyKyc,
  buy,
  redeem,
  reconcile,
};
