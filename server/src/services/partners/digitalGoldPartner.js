const crypto = require('crypto');

const ASSET_META = {
  asset: 'gold_digital',
  partner: process.env.DIGITAL_GOLD_PARTNER_ID || 'sandbox_gold',
  schemeName: '24K 99.99% Digital Gold',
  unitLabel: 'grams',
  regulated: false,
  regulationLabel: 'Outside SEBI purview (Opt-in)',
  gstRate: 0.03,
  minAmount: 10,
  riskDisclosure:
    'SEBI caution: Digital gold is not a SEBI-regulated security. A 3% GST and partner buy/sell spread apply.',
};

function roundGrams(val) {
  return Math.round(Number(val) * 10000) / 10000;
}

function roundInr(val) {
  return Math.round(Number(val) * 100) / 100;
}

/**
 * Fetches live 24K Digital Gold buy/sell quote (includes spread).
 * Swap this body with SafeGold / MMTC-PAMP / Augmont live rate API in production.
 */
async function getQuote() {
  const buyPrice = Number(process.env.SANDBOX_DIGITAL_GOLD_BUY_PRICE || 7850);
  const sellPrice = Number(process.env.SANDBOX_DIGITAL_GOLD_SELL_PRICE || 7615);
  return {
    asset: ASSET_META.asset,
    quoteId: `q_dg_${crypto.randomBytes(4).toString('hex')}`,
    buyPrice,
    sellPrice,
    gstRate: ASSET_META.gstRate,
    currency: 'INR',
    expiresAt: new Date(Date.now() + 3 * 60 * 1000).toISOString(),
  };
}

/**
 * Executes a 24K Digital Gold buy order (deducts 3% GST per Indian bullion rules).
 */
async function buy({ amount }) {
  const quote = await getQuote();
  const totalInr = roundInr(amount);
  const netGoldValue = roundInr(totalInr / (1 + ASSET_META.gstRate));
  const gstAmount = roundInr(totalInr - netGoldValue);
  const units = roundGrams(netGoldValue / quote.buyPrice);

  return {
    partner: ASSET_META.partner,
    partnerOrderId: `dg_ord_${crypto.randomBytes(6).toString('hex')}`,
    amountInr: totalInr,
    gstAmount,
    units,
    unitPrice: quote.buyPrice,
    status: 'allotted',
  };
}

/**
 * Executes a 24K Digital Gold sellback order at current sell quote.
 */
async function redeem({ units }) {
  const quote = await getQuote();
  const cleanUnits = roundGrams(units);
  const amountInr = roundInr(cleanUnits * quote.sellPrice);

  return {
    partner: ASSET_META.partner,
    partnerOrderId: `dg_red_${crypto.randomBytes(6).toString('hex')}`,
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
