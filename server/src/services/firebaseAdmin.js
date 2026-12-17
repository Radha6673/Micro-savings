const { initializeApp, getApp, getApps, cert } = require('firebase-admin/app');
const { AppError } = require('../middleware/errorHandler');

function getCredentialConfig() {
  const serviceAccountJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (serviceAccountJson) {
    let parsed;
    try {
      parsed = JSON.parse(serviceAccountJson);
    } catch {
      throw new AppError(
        'Invalid FIREBASE_SERVICE_ACCOUNT_JSON configuration',
        500,
        'FIREBASE_CONFIG_ERROR'
      );
    }
    if (parsed.private_key) {
      parsed.private_key = parsed.private_key.replace(/\\n/g, '\n');
    }
    return parsed;
  }

  const projectId = process.env.FIREBASE_PROJECT_ID;
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
  const privateKey = process.env.FIREBASE_PRIVATE_KEY;

  if (projectId && clientEmail && privateKey) {
    return {
      projectId,
      clientEmail,
      privateKey: privateKey.replace(/\\n/g, '\n'),
    };
  }

  return null;
}

function isFirebaseConfigured() {
  return Boolean(
    process.env.FIREBASE_SERVICE_ACCOUNT_JSON ||
      (process.env.FIREBASE_PROJECT_ID &&
        process.env.FIREBASE_CLIENT_EMAIL &&
        process.env.FIREBASE_PRIVATE_KEY)
  );
}

function getFirebaseApp() {
  if (getApps().length > 0) {
    return getApp();
  }

  const serviceAccount = getCredentialConfig();
  if (!serviceAccount) {
    throw new AppError(
      'Firebase authentication is not configured on the server',
      503,
      'FIREBASE_NOT_CONFIGURED'
    );
  }

  return initializeApp({
    credential: cert(serviceAccount),
  });
}

async function verifyFirebaseIdToken(idToken) {
  const app = getFirebaseApp();
  const { getAuth } = require('firebase-admin/auth');
  try {
    return await getAuth(app).verifyIdToken(idToken);
  } catch (err) {
    if (err instanceof AppError) {
      throw err;
    }
    throw new AppError(
      'Invalid or expired Firebase authentication token',
      401,
      'INVALID_FIREBASE_TOKEN'
    );
  }
}

module.exports = {
  isFirebaseConfigured,
  getFirebaseApp,
  verifyFirebaseIdToken,
};
