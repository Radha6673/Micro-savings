const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const authRoutes = require('./routes/authRoutes');
const goalRoutes = require('./routes/goalRoutes');
const savingsRoutes = require('./routes/savingsRoutes');
const roundupRoutes = require('./routes/roundupRoutes');
const referralRoutes = require('./routes/referralRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const meRoutes = require('./routes/meRoutes');
const adminRoutes = require('./routes/adminRoutes');
const { apiRateLimiter } = require('./middleware/rateLimit');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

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
app.use(express.json());
app.use('/api', apiRateLimiter);

const apiRouter = express.Router();
apiRouter.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'microsave-server' });
});
apiRouter.use('/auth', authRoutes);
apiRouter.use('/goals', goalRoutes);
apiRouter.use('/savings', savingsRoutes);
apiRouter.use('/roundups', roundupRoutes);
apiRouter.use('/referrals', referralRoutes);
apiRouter.use('/admin', adminRoutes);
apiRouter.use('/', meRoutes);
apiRouter.use('/', dashboardRoutes);

app.use('/api/v1', apiRouter);
app.use('/api', apiRouter);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
