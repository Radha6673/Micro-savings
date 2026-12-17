const crypto = require('crypto');

const ASSET_META = {
  asset: 'gold_mf',
  partner: process.env.GOLD_MF_PARTNER_ID || 'sandbox_mf',
  schemeName: 'Gold ETF FoF Mutual Fund',
  unitLabel: 'units',
  regulated: true,
  regulationLabel: 'SEBI-Regulated (Recommended)',
  gstRate: 0,
  minAmount: 10,
  riskDisclosure: null,
};

function roundUnits(val) {
  return Math.round(Number(val) * 10000) / 10000;
}

function roundInr(val) {
  return Math.round(Number(val) * 100) / 100;
}

/**
 * Fetches current NAV quote for Gold MF.
 * Swap this body with Cybrilla / BSE StAR MF scheme NAV lookup in production.
 */
async function getQuote() {
  const baseNav = Number(process.env.SANDBOX_GOLD_MF_NAV || 68.5);
  return {
    asset: ASSET_META.asset,
    quoteId: `q_mf_${crypto.randomBytes(4).toString('hex')}`,
    buyPrice: baseNav,
    sellPrice: baseNav,
    gstRate: ASSET_META.gstRate,
    currency: 'INR',
    expiresAt: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
  };
}

/**
 * Executes a Gold MF buy order via partner adapter.
 * In production, call Cybrilla / BSE StAR MF order API with idempotencyKey.
 */
async function buy({ amount }) {
  const quote = await getQuote();
  const units = roundUnits(Number(amount) / quote.buyPrice);
  return {
    partner: ASSET_META.partner,
    partnerOrderId: `mf_ord_${crypto.randomBytes(6).toString('hex')}`,
    amountInr: roundInr(amount),
    gstAmount: 0,
    units,
    unitPrice: quote.buyPrice,
    status: 'allotted',
  };
}

/**
 * Executes a Gold MF redemption order via partner adapter.
 */
async function redeem({ units }) {
  const quote = await getQuote();
  const cleanUnits = roundUnits(units);
  const amountInr = roundInr(cleanUnits * quote.sellPrice);
  return {
    partner: ASSET_META.partner,
    partnerOrderId: `mf_red_${crypto.randomBytes(6).toString('hex')}`,
    amountInr,
    units: cleanUnits,
    unitPrice: quote.sellPrice,
    status: 'allotted',
  };
}

async function fetchOrderStatus(partnerOrderId) {
  return {
    partnerOrderId,
    status: 'allotted',
    reconciledAt: new Date(),
  };
}

module.exports = {
  ASSET_META,
  getQuote,
  buy,
  redeem,
  fetchOrderStatus,
};
