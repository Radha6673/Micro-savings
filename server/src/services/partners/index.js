const goldMfPartner = require('./goldMfPartner');
const digitalGoldPartner = require('./digitalGoldPartner');
const { AppError } = require('../../middleware/errorHandler');

const partners = {
  gold_mf: goldMfPartner,
  gold_digital: digitalGoldPartner,
};

function getPartner(asset) {
  const adapter = partners[asset];
  if (!adapter) {
    throw new AppError(`Unsupported investment asset: ${asset}`, 400, 'UNSUPPORTED_ASSET');
  }
  return adapter;
}

async function listAssetsWithQuotes() {
  const entries = await Promise.all(
    Object.values(partners).map(async (adapter) => ({
      ...adapter.ASSET_META,
      quote: await adapter.getQuote(),
    }))
  );
  return entries;
}

module.exports = {
  partners,
  getPartner,
  listAssetsWithQuotes,
};
