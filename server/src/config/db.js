const dns = require('dns');
const mongoose = require('mongoose');

async function connectDB(uri) {
  const mongoUri = uri || process.env.MONGODB_URI;
  if (!mongoUri) {
    throw new Error('MONGODB_URI is not configured');
  }

  try {
    await mongoose.connect(mongoUri);
    return mongoose.connection;
  } catch (err) {
    // Windows / ISP DNS resolvers often refuse MongoDB Atlas SRV lookups; retry with public DNS
    if (
      mongoUri.startsWith('mongodb+srv://') &&
      err.syscall === 'querySrv' &&
      (err.code === 'ECONNREFUSED' || err.code === 'ETIMEOUT' || err.code === 'ENOTFOUND')
    ) {
      dns.setServers(['8.8.8.8', '1.1.1.1']);
      await mongoose.connect(mongoUri);
      return mongoose.connection;
    }
    throw err;
  }
}

async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

module.exports = { connectDB, disconnectDB };
