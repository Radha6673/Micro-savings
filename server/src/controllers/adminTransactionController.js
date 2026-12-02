const mongoose = require('mongoose');
const { Transaction } = require('../models');

async function listTransactions(req, res, next) {
  try {
    const page = Number(req.query.page || 1);
    const limit = Number(req.query.limit || 25);
    const filter = {};

    if (req.query.status) filter.status = req.query.status;
    if (req.query.type) filter.type = req.query.type;
    if (req.query.userId && mongoose.isValidObjectId(req.query.userId)) {
      filter.userId = req.query.userId;
    }

    if (req.query.from || req.query.to) {
      filter.createdAt = {};
      if (req.query.from) {
        filter.createdAt.$gte = new Date(`${req.query.from}T00:00:00.000+05:30`);
      }
      if (req.query.to) {
        filter.createdAt.$lte = new Date(`${req.query.to}T23:59:59.999+05:30`);
      }
    }

    const [transactions, total, failedCount] = await Promise.all([
      Transaction.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('userId', 'name phone')
        .populate('goalId', 'title')
        .lean(),
      Transaction.countDocuments(filter),
      Transaction.countDocuments({ status: 'failed' }),
    ]);

    res.json({
      transactions: transactions.map((tx) => ({
        id: tx._id.toString(),
        userId: tx.userId?._id?.toString() || null,
        userName: tx.userId?.name || '',
        userPhone: tx.userId?.phone || '',
        goalTitle: tx.goalId?.title || null,
        amount: tx.amount,
        type: tx.type,
        status: tx.status,
        partnerOrderId: tx.partnerOrderId || null,
        createdAt: tx.createdAt,
      })),
      summary: { failedCount },
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { listTransactions };
