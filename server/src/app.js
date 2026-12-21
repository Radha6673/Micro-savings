const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const authRoutes = require('./routes/authRoutes');
const goalRoutes = require('./routes/goalRoutes');
const savingsRoutes = require('./routes/savingsRoutes');
const roundupRoutes = require('./routes/roundupRoutes');
const referralRoutes = require('./routes/referralRoutes');
const paymentRoutes = require('./routes/paymentRoutes');
const mandateRoutes = require('./routes/mandateRoutes');
const holdingRoutes = require('./routes/holdingRoutes');
const feedbackRoutes = require('./routes/feedbackRoutes');
const cmsRoutes = require('./routes/cmsRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const meRoutes = require('./routes/meRoutes');
const adminRoutes = require('./routes/adminRoutes');
const { apiRateLimiter } = require('./middleware/rateLimit');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');
const { recordRequestStart, getHealthSnapshot } = require('./services/monitoring');

const app = express();
app.set('trust proxy', 1);

const allowedOrigins = (process.env.CLIENT_ORIGIN || 'http://localhost:3000')
  .split(',')
  .map((origin) => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean);

app.use(helmet());
app.use(
  cors({
    origin(origin, callback) {
      const normalizedOrigin = origin ? origin.replace(/\/+$/, '') : origin;
      if (!normalizedOrigin || allowedOrigins.includes(normalizedOrigin)) {
        return callback(null, true);
      }
      if (
        process.env.NODE_ENV !== 'production' &&
        /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)
      ) {
        return callback(null, true);
      }
      return callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
  })
);
app.use(
  express.json({
    verify: (req, _res, buf) => {
      req.rawBody = buf;
    },
  })
);
app.use('/api', (req, _res, next) => {
  recordRequestStart();
  next();
}, apiRateLimiter);

const apiRouter = express.Router();
apiRouter.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'microsave-server' });
});
apiRouter.get('/health/details', (_req, res) => {
  const snapshot = getHealthSnapshot();
  res.status(snapshot.status === 'ok' ? 200 : 503).json(snapshot);
});
apiRouter.use('/auth', authRoutes);
apiRouter.use('/goals', goalRoutes);
apiRouter.use('/savings', savingsRoutes);
apiRouter.use('/roundups', roundupRoutes);
apiRouter.use('/referrals', referralRoutes);
apiRouter.use('/payments', paymentRoutes);
apiRouter.use('/mandates', mandateRoutes);
apiRouter.use('/holdings', holdingRoutes);
apiRouter.use('/feedback', feedbackRoutes);
apiRouter.use('/cms', cmsRoutes);
apiRouter.use('/admin', adminRoutes);
apiRouter.use('/', meRoutes);
apiRouter.use('/', dashboardRoutes);

app.use('/api/v1', apiRouter);
app.use('/api', apiRouter);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
