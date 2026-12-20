const { recordServerError, captureServerException } = require('../services/monitoring');

class AppError extends Error {
  constructor(message, statusCode = 500, code = 'INTERNAL_ERROR', details) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

function notFoundHandler(req, res) {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: `Route not found: ${req.method} ${req.originalUrl}`,
    },
  });
}

function errorHandler(err, req, res, _next) {
  const statusCode = err.statusCode || 500;
  const code = err.code || (statusCode >= 500 ? 'INTERNAL_ERROR' : 'BAD_REQUEST');

  if (statusCode >= 500) {
    recordServerError();
    captureServerException(err, {
      method: req?.method,
      path: req?.originalUrl,
      statusCode,
      userId: req?.user?.id || req?.admin?.id,
    });
  }

  const message =
    statusCode >= 500 && process.env.NODE_ENV === 'production'
      ? 'Internal server error'
      : err.message || 'Something went wrong';

  const payload = {
    error: {
      code,
      message,
    },
  };

  if (err.details) {
    payload.error.details = err.details;
  }

  res.status(statusCode).json(payload);
}

module.exports = { AppError, notFoundHandler, errorHandler };
