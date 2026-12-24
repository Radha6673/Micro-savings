# 🪙 MicroSave — Micro Savings with Behavioural Milestones

> Save small, build the habit, hit big goals.

MicroSave is a micro-savings app for India. Users save tiny amounts (₹10, ₹20, or automatic **round-ups** on everyday spends), and the app uses **behavioural-psychology milestones** (streaks, goal-gradient progress, rewards, nudges) to turn saving into a habit.

> ⚠️ **Status:** MVP / under development. Real-money features depend on regulated partners (see [Compliance](#-compliance--legal-india)). The name "MicroSave" is a placeholder — rename freely.

---

## 📑 Table of Contents

- [Features](#-features)
- [Behavioural Design](#-behavioural-design)
- [Tech Stack](#-tech-stack)
- [How Round-ups Work](#-how-round-ups-work)
- [Investment Options](#-investment-options)
- [Architecture](#-architecture)
- [Project Structure](#-project-structure)
- [Database Schema](#-database-schema)
- [API Overview](#-api-overview)
- [Getting Started](#-getting-started)
- [Environment Variables](#-environment-variables)
- [Milestone Engine](#-milestone-engine)
- [Cron Jobs](#-cron-jobs)
- [Roadmap](#-roadmap)
- [Compliance & Legal (India)](#-compliance--legal-india)
- [Security](#-security)
- [Testing & Deployment](#-testing--deployment)
- [Contributing](#-contributing)
- [License](#-license)

---

## ✨ Features

### MVP
- 📱 Phone number + OTP login
- 🎯 Create savings goals (target amount, deadline)
- 💰 Manual quick-save (₹10 / ₹20 / ₹50 / custom)
- 🔥 Daily streak tracking
- 🏆 Milestones, badges and levels
- 🔔 Daily reminders and weekly summary
- 📊 Dashboard with progress rings and charts

### Planned
- 🔄 Automatic round-ups on detected spends
- 🏦 UPI AutoPay based batch sweeps
- 🥇 Gold (regulated options first) and other asset buckets
- 👥 Referral and leaderboards
- 🤖 Smart, personalised nudges

---

## 🧠 Behavioural Design

| Principle | How it appears in the app |
|---|---|
| **Streaks** | "7 days in a row!" badge, streak-freeze option |
| **Goal-gradient effect** | "You're 80% there — just ₹200 more!" |
| **Commitment goals** | Named goals like "Bike — ₹30,000" with visual progress |
| **Round-ups** | ₹187 spend → ₹3 set aside automatically |
| **Nudges** | Salary-day and weekend-spend reminders |
| **Variable rewards** | Badges, levels, confetti, bonus rewards |
| **Social proof** | "Users like you saved ₹1,200 this month" |

> UX *is* the product. Every screen should make the next saving action feel small and easy.

---

## 🛠 Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js (App Router), Tailwind CSS, Recharts, canvas-confetti |
| Backend | Node.js + Express (or Next.js API routes) |
| Database | MongoDB + Mongoose |
| Auth | JWT (access + refresh), OTP via MSG91 / Twilio |
| Jobs | node-cron, or BullMQ + Redis for scale |
| Notifications | Firebase Cloud Messaging, SMS |
| Payments | Razorpay / Cashfree (UPI, UPI AutoPay) |
| Monitoring | Sentry |
| Testing | Jest, Supertest |

---

## 🔁 How Round-ups Work

An app cannot intercept payments made in other UPI apps (GPay, PhonePe, Paytm), so round-up is split into two independent problems:

### 1. Detect spending
| Method | Notes |
|---|---|
| Account Aggregator (AA) | Consent-based, read-only bank data. Cleanest and most legal; needs an AA/TSP partner |
| SMS parsing (Android) | Parse bank debit SMS. Subject to Play Store permission policy; not possible on iOS |
| In-app payments | Round-up added at checkout via payment gateway |
| Manual / simulated | For MVP and testing |

### 2. Collect the money (batching)
Never debit ₹3 per transaction. Instead:

```
Spend detected
   ↓
Round-up calculated   (₹187 → ₹190, round-up = ₹3)
   ↓
Added to pendingRoundups (virtual balance in DB)
   ↓
Total ≥ threshold (e.g. ₹100) or end of week?
   ↓ yes
One debit via UPI AutoPay mandate (or one-tap UPI intent link)
   ↓
Order placed with investment partner
   ↓
Milestone engine runs
```

Notes:
- UPI AutoPay needs a user-approved mandate with a max amount, pre-debit notification, and easy cancel/modify. Check current NPCI/RBI limits with your payment gateway's docs, as they change.
- Handle failed debits (insufficient balance) with retry and user notification.

---

## 🏦 Investment Options

The app uses a **partner adapter pattern** so new asset types can be added without changing core logic.

| Asset | Regulation | Role in app |
|---|---|---|
| Gold Mutual Fund / Gold ETF FoF | SEBI-regulated | Recommended default |
| Digital gold (e.g. MMTC-PAMP, SafeGold, Augmont) | Outside SEBI's regulatory purview | Opt-in, with clear risk disclosure |
| Crypto (e.g. Bitcoin) | Unregulated, 30% tax + 1% TDS on VDAs | Optional high-risk bucket, only after legal review |

```js
const partners = {
  gold_mf:      goldMfPartner,
  gold_digital: digitalGoldPartner,
  btc:          cryptoPartner,   // optional, high-risk
};

async function invest(userId, assetType, amount) {
  return partners[assetType].buy(userId, amount);
}
```

> The app should **not hold user money itself** in the MVP. Use a virtual/simulated balance for development and regulated partners for real money.

---

## 🏗 Architecture

```
┌────────────┐     ┌──────────────┐     ┌─────────────┐
│  Next.js   │ ──▶ │ Node/Express │ ──▶ │   MongoDB   │
│  Frontend  │     │     API      │     │   (Atlas)   │
└────────────┘     └──────┬───────┘     └─────────────┘
                          │
        ┌─────────────────┼──────────────────┐
        ▼                 ▼                  ▼
  Payment Gateway    Partner APIs      Notifications
  (UPI / AutoPay)  (Gold MF / Gold)   (FCM / SMS)
                          │
                    Cron / Queue
              (streaks, reminders, sweeps)
```

---

## 📁 Project Structure

```
microsave/
├── client/                     # Next.js app
│   ├── app/
│   │   ├── login/
│   │   ├── dashboard/
│   │   ├── goals/
│   │   ├── save/
│   │   └── rewards/
│   ├── components/
│   ├── lib/
│   └── public/
├── server/                     # Node + Express API
│   ├── src/
│   │   ├── config/
│   │   ├── models/             # Mongoose schemas
│   │   ├── routes/
│   │   ├── controllers/
│   │   ├── services/
│   │   │   ├── milestoneEngine.js
│   │   │   ├── roundup.js
│   │   │   └── partners/       # gold, mf, crypto adapters
│   │   ├── jobs/               # cron / queue workers
│   │   ├── middleware/         # auth, rate-limit, validation
│   │   └── utils/
│   └── tests/
├── .env.example
├── docker-compose.yml          # optional (Mongo + Redis)
└── README.md
```

---

## 🗄 Database Schema

| Collection | Key fields |
|---|---|
| `users` | name, phone, email, kycStatus, createdAt |
| `goals` | userId, title, targetAmount, savedAmount, deadline, status |
| `transactions` | userId, goalId, amount, type (`deposit`/`roundup`/`withdraw`/`gold_buy`), partnerOrderId, status, createdAt |
| `pendingRoundups` | userId, amount, updatedAt |
| `mandates` | userId, mandateId, status, maxAmount, frequency |
| `sweeps` | userId, amount, status, mandateId, createdAt |
| `holdings` | userId, asset, grams / units, invested |
| `streaks` | userId, currentStreak, longestStreak, lastSavedDate |
| `milestones` | code, title, rule, rewardType |
| `userMilestones` | userId, milestoneId, achievedAt |

Example:

```js
// server/src/models/Goal.js
const goalSchema = new mongoose.Schema({
  userId:       { type: ObjectId, ref: 'User', required: true, index: true },
  title:        { type: String, required: true },
  targetAmount: { type: Number, required: true },
  savedAmount:  { type: Number, default: 0 },
  deadline:     Date,
  status:       { type: String, enum: ['active', 'completed', 'paused'], default: 'active' },
}, { timestamps: true });
```

---

## 🔌 API Overview

```
POST   /api/auth/send-otp
POST   /api/auth/verify-otp
POST   /api/auth/refresh

POST   /api/goals
GET    /api/goals
PATCH  /api/goals/:id

POST   /api/savings/deposit
GET    /api/savings/history

GET    /api/dashboard           # total saved, streak, progress
GET    /api/milestones

POST   /api/mandates            # create AutoPay mandate (later phase)
GET    /api/holdings            # investment holdings (later phase)
```

All routes except `/api/auth/*` require a valid JWT.

---

## 🚀 Getting Started

### Prerequisites
- Node.js 18+
- MongoDB (local or Atlas)
- (Optional) Redis, if using BullMQ

### Installation

```bash
# clone
git clone https://github.com/<your-username>/microsave.git
cd microsave

# backend
cd server
npm install
cp .env.example .env
npm run dev

# frontend (new terminal)
cd client
npm install
cp .env.example .env.local
npm run dev
```

- Frontend: http://localhost:3000
- API: http://localhost:5000

---

## 🔐 Environment Variables

**server/.env**
```env
PORT=5000
MONGODB_URI=mongodb://localhost:27017/microsave
JWT_ACCESS_SECRET=change_me
JWT_REFRESH_SECRET=change_me_too
OTP_PROVIDER_KEY=your_msg91_or_twilio_key
FCM_SERVER_KEY=your_firebase_key
PAYMENT_GATEWAY_KEY=your_razorpay_or_cashfree_key
PAYMENT_GATEWAY_SECRET=your_secret
PARTNER_API_KEY=sandbox_key
REDIS_URL=redis://localhost:6379
```

**client/.env.local**
```env
NEXT_PUBLIC_API_URL=http://localhost:5000/api
```

> Never commit `.env` files. Keep `.env.example` with placeholder values only.

---

## 🏆 Milestone Engine

After every deposit, the engine updates the streak and checks all rules. Rules are data-driven so new milestones are easy to add.

```js
async function checkMilestones(userId) {
  const streak = await updateStreak(userId);
  const total  = await getTotalSaved(userId);

  const rules = [
    { code: 'FIRST_SAVE', check: () => total > 0 },
    { code: 'STREAK_7',   check: () => streak.current >= 7 },
    { code: 'SAVED_1000', check: () => total >= 1000 },
  ];

  for (const r of rules) {
    if (r.check() && !(await alreadyAchieved(userId, r.code))) {
      await grantMilestone(userId, r.code);
      await sendNotification(userId, r.code);
    }
  }
}
```

Starter milestones: `FIRST_SAVE`, `STREAK_3`, `STREAK_7`, `STREAK_30`, `SAVED_500`, `SAVED_1000`, `GOAL_50_PERCENT`, `GOAL_COMPLETED`.

---

## ⏰ Cron Jobs

| Job | Schedule | Purpose |
|---|---|---|
| Daily reminder | Evening | "Did you save your ₹10 today?" |
| Streak check | Midnight | Reset or apply streak-freeze |
| Round-up sweep | Daily / weekly | Debit pending round-ups once threshold is met |
| Weekly summary | Sunday | Savings recap and next goal |

---

## 🗺 Roadmap

- [ ] **Phase 1 – MVP:** OTP login, goals, manual deposits, streaks, milestones, reminders, dashboard (simulated balance)
- [ ] **Phase 2 – Automation:** SMS parsing / Account Aggregator, round-up engine, UPI AutoPay sweeps
- [ ] **Phase 3 – Real investing:** Regulated gold MF/ETF via partner, KYC, reconciliation
- [ ] **Phase 4 – Growth:** Referrals, leaderboards, digital gold (opt-in), personalised nudges
- [ ] **Phase 5 – Optional:** Crypto bucket (only after legal review)

---

## ⚖️ Compliance & Legal (India)

This project touches regulated areas. **Consult a fintech/securities lawyer before handling real money.**

- **Do not hold user funds yourself** without the proper RBI authorisation (e.g. PPI). Use regulated partners.
- **Payments:** UPI/AutoPay rules and limits are set by NPCI/RBI and change over time. Verify with your payment gateway's current docs. AutoPay needs user consent, pre-debit notification and easy cancellation.
- **Digital gold:** SEBI has cautioned that digital gold products offered by online platforms are outside its regulatory framework and lack securities-style investor protection. Show clear disclosures and prefer regulated gold products (Gold ETF / Gold MF) as default.
- **Crypto:** Not banned but unregulated. VDA gains are taxed at a flat 30% with 1% TDS, and exchanges must be registered with FIU-IND. Treat as high-risk and opt-in only.
- **Mutual funds:** Distribution/advice may require AMFI registration (MFD) or SEBI RIA registration.
- **KYC:** Use a licensed KYC provider (e.g. Digio, Signzy) or the partner's KYC flow.
- **Data protection:** Follow the DPDP Act, 2023: explicit consent, purpose limitation, and a way to delete data.

> This README is a technical overview, not legal or financial advice.

---

## 🔒 Security

- HTTPS everywhere
- Hash and rotate refresh tokens
- Rate limiting on OTP and payment endpoints
- Input validation (Zod / Joi)
- Idempotency keys on every payment/partner call
- Encrypt sensitive fields at rest
- Audit logs for money-related actions
- Principle of least privilege for API keys

---

## 🧪 Testing & Deployment

```bash
# backend tests
cd server && npm test

# lint
npm run lint

# database backup & verification
npm run db:backup
npm run db:restore -- --from ./backups/<timestamp> --verify-only
```

See [Database Backup & Recovery Guide](docs/DATABASE_BACKUP_RECOVERY.md) for scheduled Render cron backups, SHA-256 verification, and disaster recovery drills.

| Component | Suggested host |
|---|---|
| Frontend | Vercel |
| Backend | Render / Railway / AWS |
| Database | MongoDB Atlas |
| Errors | Sentry |

---

## 🤝 Contributing

1. Fork the repo
2. Create a branch: `git checkout -b feature/your-feature`
3. Commit: `git commit -m "Add your feature"`
4. Push: `git push origin feature/your-feature`
5. Open a Pull Request

---

## 📄 License

MIT License. See `LICENSE` for details.

---

<p align="center">Made with ❤️ to make saving a habit.</p>