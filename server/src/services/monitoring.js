const mongoose = require('mongoose');

const startedAt = new Date();
let sentryClient = null;
let sentryInitialized = false;
let totalRequests = 0;
let errors5xx = 0;

function initServerSentry() {
  if (sentryInitialized || process.env.NODE_ENV === 'test') {
    return sentryInitialized;
  }
  const dsn = (process.env.SENTRY_DSN || '').trim();
  if (!dsn) {
    return false;
  }

  try {
    const Sentry = require('@sentry/node');
    Sentry.init({
      dsn,
      environment: process.env.SENTRY_ENVIRONMENT || process.env.NODE_ENV || 'production',
      tracesSampleRate: Number(process.env.SENTRY_TRACES_SAMPLE_RATE || 0.1),
    });
    sentryClient = Sentry;
    sentryInitialized = true;
    console.log('[Monitoring] Sentry server monitoring enabled');
    return true;
  } catch (err) {
    console.error('[Monitoring] Failed to initialize Sentry:', err.message);
    return false;
  }
}

function isSentryEnabled() {
  return sentryInitialized;
}

function captureServerException(err, context = {}) {
  if (!sentryInitialized || !sentryClient || !err) {
    return false;
  }
  try {
    sentryClient.withScope((scope) => {
      if (context.method) scope.setTag('http.method', context.method);
      if (context.path) scope.setTag('http.path', context.path);
      if (context.statusCode) scope.setTag('http.status_code', String(context.statusCode));
      if (context.userId) scope.setUser({ id: String(context.userId) });
      scope.setExtras(context);
      sentryClient.captureException(err);
    });
    return true;
  } catch {
    return false;
  }
}

function recordRequestStart() {
  totalRequests += 1;
}

function recordServerError() {
  errors5xx += 1;
}

function getHealthSnapshot() {
  const readyState = mongoose.connection.readyState;
  const dbConnected = readyState === 1;
  const mem = process.memoryUsage();

  return {
    status: dbConnected ? 'ok' : 'degraded',
    service: 'microsave-server',
    database: dbConnected ? 'connected' : 'disconnected',
    uptimeSeconds: Math.floor((Date.now() - startedAt.getTime()) / 1000),
    startedAt: startedAt.toISOString(),
    timestamp: new Date().toISOString(),
    memoryMb: Math.round((mem.rss / (1024 * 1024)) * 10) / 10,
    sentryEnabled: sentryInitialized || Boolean((process.env.SENTRY_DSN || '').trim()),
    stats: {
      requests: totalRequests,
      errors5xx,
    },
  };
}

module.exports = {
  initServerSentry,
  isSentryEnabled,
  captureServerException,
  recordRequestStart,
  recordServerError,
  getHealthSnapshot,
};
