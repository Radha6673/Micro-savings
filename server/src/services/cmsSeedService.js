const { SiteConfig, ContentItem } = require('../models');

const DEFAULT_SITE_DATA = {
  key: 'main',
  companyName: 'MicroSave',
  tagline: 'Save small, build the habit, hit big goals.',
  vision:
    'To make daily saving effortless and joyful for every Indian household, turning ₹10 spare change into lasting financial resilience.',
  mission:
    'Combine behavioural psychology, automated UPI round-ups, and regulated investment partners so anyone can build wealth without budget stress.',
  background:
    'Founded in India with a behaviour-first philosophy, MicroSave removes the intimidation of traditional finance by celebrating small, consistent daily saves.',
  homeHero: {
    badge: 'Built for India • Start with just ₹10',
    headline: 'Save small, build the habit, hit big goals.',
    subheadline:
      'MicroSave turns everyday ₹10 and ₹20 moments into steady momentum with behavioural streaks, automatic round-ups, and rewarding milestones.',
    ctaText: 'Start Saving Free',
    bannerImageUrl: '',
    promoVideoUrl: '',
  },
  usps: [
    {
      title: 'Start with just ₹10',
      description: 'Frictionless one-tap saves make showing up daily easier than skipping.',
    },
    {
      title: 'Streak-Freeze Friendly',
      description: 'Earn streak freezes at 7-day and 30-day milestones—zero guilt if you miss a day.',
    },
    {
      title: 'Automatic Spare-Change Round-Ups',
      description: 'Round up ₹187 spends to ₹190 and sweep ₹3 automatically once threshold hits.',
    },
    {
      title: 'Regulated-First Architecture',
      description: 'SEBI-regulated Gold Mutual Funds as default, DPDP 2023 consent logs, and zero lock-ins.',
    },
  ],
  achievements: [
    { label: 'Minimum Quick Save', value: '₹10' },
    { label: 'Habit Milestones', value: '15+' },
    { label: 'Hidden Lock-in Fees', value: '0%' },
    { label: 'Languages Supported', value: 'EN & हिंदी' },
  ],
  journey: [
    {
      year: '2025',
      title: 'Behavioural Blueprint',
      description: 'Designed around streaks, goal-gradient nudges, and Indian UPI habits.',
    },
    {
      year: '2026 Q1',
      title: 'MVP & Milestone Engine',
      description: 'Launched Phone+OTP auth, goals, quick-saves, streaks, and bilingual EN/HI experience.',
    },
    {
      year: '2026 Q3',
      title: 'Round-Ups, AutoPay & Holdings',
      description: 'Added automated round-ups, UPI AutoPay mandates, Gold MF buckets, and mobile PWA.',
    },
  ],
  team: [
    {
      name: 'Radha Suryavanshi',
      role: 'Founder & Product Architect',
      bio: 'Leading MicroSave’s behavioural product design, full-stack architecture, and India-first financial inclusion mission.',
      imageUrl: '',
    },
    {
      name: 'Aarav Mehta',
      role: 'Head of Growth & Habits',
      bio: 'Designs gamified streaks, milestone loops, and vernacular nudges that keep daily savers engaged.',
      imageUrl: '',
    },
    {
      name: 'Priya Nair',
      role: 'Compliance & Partner Ops',
      bio: 'Oversees SEBI/AMFI partner integrations, NPCI AutoPay guardrails, and DPDP Act 2023 governance.',
      imageUrl: '',
    },
  ],
  contact: {
    email: 'support@microsave.in',
    phone: '+91 80 4568 2100',
    address: '3rd Floor, FinTech Hub, Indiranagar, Bengaluru, Karnataka 560038',
    supportHours: 'Mon–Sat, 9:00 AM – 7:00 PM IST',
    mapUrl: '',
  },
  pageBanners: {
    about: {
      title: 'Making Saving Feel Small, Calm & Achievable',
      subtitle:
        'We believe financial confidence is built ₹10 at a time—through encouragement, never guilt.',
      bannerImageUrl: '',
      videoUrl: '',
    },
    services: {
      title: 'Products, Plans & Savings Solutions',
      subtitle:
        'From one-tap ₹10 habit loops to automated UPI round-ups and Gold Mutual Fund buckets.',
      bannerImageUrl: '',
      videoUrl: '',
    },
    blog: {
      title: 'MicroSave Insights & Announcements',
      subtitle:
        'Practical guides on behavioural finance, Indian personal savings habits, and product updates.',
      bannerImageUrl: '',
      videoUrl: '',
    },
    careers: {
      title: 'Build Calm Fintech for Bharat',
      subtitle:
        'Join our mission to turn spare change into meaningful milestones for millions of savers.',
      bannerImageUrl: '',
      videoUrl: '',
    },
    contact: {
      title: 'We’re Here to Help',
      subtitle:
        'Questions about goals, UPI AutoPay, partnerships, or compliance? Reach our team anytime.',
      bannerImageUrl: '',
      videoUrl: '',
    },
    partners: {
      title: 'Our Clients, Partners & Alliances',
      subtitle:
        'Collaborating with regulated payment gateways, custodians, and ecosystem partners.',
      bannerImageUrl: '',
      videoUrl: '',
    },
    reviews: {
      title: 'Real Stories from Everyday Savers',
      subtitle:
        'See how small ₹10 daily habits help users complete their goals ahead of schedule.',
      bannerImageUrl: '',
      videoUrl: '',
    },
    faqs: {
      title: 'Frequently Asked Questions',
      subtitle:
        'Clear, jargon-free answers about how MicroSave works, safety, streaks, and withdrawals.',
      bannerImageUrl: '',
      videoUrl: '',
    },
    legal: {
      title: 'Privacy Policy, Terms & Disclosures',
      subtitle:
        'Transparent policies aligned with India’s DPDP Act 2023 and SEBI/RBI partner guardrails.',
      bannerImageUrl: '',
      videoUrl: '',
    },
  },
};

const STARTER_CONTENT_ITEMS = [
  // Services & Pricing
  {
    type: 'service',
    slug: 'service-habit-core',
    title: 'Daily Quick-Save & Habit Engine',
    summary: 'Start with ₹10, ₹20, or ₹50 in one tap with daily streaks and milestone badges.',
    body: 'Designed around behavioural psychology, Quick-Save lets you name commitment goals like Bike Fund or Emergency Cushion, track visual progress rings, and earn Streak Freezes so missing one busy day never breaks your confidence.',
    category: 'Core Habit',
    sortOrder: 1,
    meta: {
      priceLabel: '₹0 / month',
      billingCycle: 'Free Forever (MVP)',
      badge: 'Most Popular',
      features: [
        'Up to 5 active commitment goals',
        '15 starter behavioural milestones & levels',
        'Streak freezes & zero-guilt reminders',
        'Instant simulated withdrawals anytime',
      ],
      ctaLabel: 'Start Free',
      ctaHref: '/login',
    },
  },
  {
    type: 'service',
    slug: 'service-auto-roundups',
    title: 'Automatic Round-Ups & UPI AutoPay',
    summary: 'Turn everyday ₹187 spends into ₹3 savings and batch sweep via UPI AutoPay.',
    body: 'Never pay ₹3 transaction by transaction. MicroSave accumulates spare change in your Pending Round-Ups bucket (round to ₹10, ₹50, or ₹100) and sweeps automatically once your chosen threshold is reached.',
    category: 'Automation',
    sortOrder: 2,
    meta: {
      priceLabel: '₹0 Platform Fee',
      billingCycle: 'Threshold Batch Sweeps',
      badge: 'Smart Automation',
      features: [
        'Configurable ₹10 / ₹50 / ₹100 rounding rules',
        'NPCI-compliant UPI AutoPay mandate cap',
        'Pause, modify cap, or cancel in one tap',
        'Weekly Sunday auto-sweep fallback',
      ],
      ctaLabel: 'Try Round-Ups',
      ctaHref: '/save?tab=roundups',
    },
  },
  {
    type: 'service',
    slug: 'service-gold-mf-buckets',
    title: 'Gold Mutual Funds & Digital Gold Buckets',
    summary: 'Grow long-term micro-savings in SEBI-regulated Gold ETF FoFs or opt-in 24K Gold.',
    body: 'Built on a clean partner-adapter architecture with PAN KYC gating. SEBI-regulated Gold Mutual Funds serve as our recommended default, while 24K Digital Gold is strictly opt-in with transparent 3% GST and risk disclosures.',
    category: 'Wealth Buckets',
    sortOrder: 3,
    meta: {
      priceLabel: 'Start from ₹10',
      billingCycle: '0% MicroSave Commission',
      badge: 'Regulated First',
      features: [
        'SEBI-regulated Gold MF default bucket',
        'Live NAV / 24K gold quote preview',
        'Instant portfolio P&L & order tracking',
        'One-tap redemption anytime',
      ],
      ctaLabel: 'Explore Portfolio',
      ctaHref: '/portfolio',
    },
  },

  // Blog / Insights
  {
    type: 'blog',
    slug: 'why-10-rupees-daily-beats-monthly-budgets',
    title: 'Why Saving ₹10 Daily Beats Ambitious Monthly Budgets',
    summary: 'How behavioural psychology’s Tiny Habits and Goal-Gradient Effect help Indians save more consistently.',
    body: 'Most savings plans fail in week two because they rely on willpower and large monthly transfers. When you lower the starting bar to ₹10, your brain skips decision fatigue.\n\nResearch on the Goal-Gradient Effect shows that people accelerate their effort as they visually see themselves getting closer to a target—like seeing “80% there, just ₹200 left for your Emergency Fund!”.\n\nBy combining tiny daily wins, streak freezes for busy days, and milestone celebrations, saving becomes part of your daily routine rather than a monthly chore.',
    category: 'Behavioural Finance',
    sortOrder: 1,
    meta: {
      authorName: 'Radha Suryavanshi',
      readTime: '4 min read',
      isAnnouncement: false,
    },
  },
  {
    type: 'blog',
    slug: 'how-upi-roundups-batch-sweeps-work',
    title: 'How Batch Round-Ups Make Spare-Change Investing Viable on UPI',
    summary: 'Why sweeping ₹100 weekly instead of debiting ₹3 per chai keeps payment rails fast and clean.',
    body: 'Micro-transactions of ₹2 or ₹3 create unnecessary bank statement clutter and payment gateway friction. MicroSave solves this in two steps:\n\n1. Detect or record everyday spends and queue spare change into a virtual Pending Round-Ups bucket.\n2. Trigger one single UPI AutoPay sweep once the bucket crosses ₹100 (or at the end of the week).\n\nUsers stay in complete control with a maximum mandate cap, pre-debit notifications, and one-tap pause/cancel.',
    category: 'Product & Tech',
    sortOrder: 2,
    meta: {
      authorName: 'Engineering Team',
      readTime: '3 min read',
      isAnnouncement: false,
    },
  },
  {
    type: 'blog',
    slug: 'microsave-launches-gold-mf-sandbox-and-pwa',
    title: 'Announcement: Gold MF Partner Sandbox & Installable Mobile PWA Live',
    summary: 'MicroSave now supports installable PWA mode, FCM push reminders, and Gold MF bucket previews.',
    body: 'We are excited to roll out three major updates across MicroSave:\n\n• Installable PWA: Add MicroSave to your Android or iOS home screen for 1-tap daily saves.\n• FCM Push Reminders: Gentle evening reminders synced to your IST preference and quiet hours.\n• Investment Buckets Sandbox: Preview SEBI-regulated Gold Mutual Funds and 24K Digital Gold holdings with transparent disclosures.',
    category: 'Company News',
    sortOrder: 3,
    meta: {
      authorName: 'MicroSave Team',
      readTime: '2 min read',
      isAnnouncement: true,
    },
  },

  // Careers
  {
    type: 'career',
    slug: 'career-fullstack-engineer',
    title: 'Full-Stack JavaScript Engineer (Next.js + Node.js)',
    summary: 'Build fast, accessible fintech experiences across our Next.js web app, Express APIs, and React Native mobile app.',
    body: 'You will own end-to-end product features from MongoDB schemas and idempotent APIs to responsive React interfaces. Experience with Node.js, MongoDB, Next.js App Router, and payment integrations (Razorpay/UPI) is a strong plus.',
    category: 'Engineering',
    sortOrder: 1,
    meta: {
      location: 'Bengaluru / Remote (India)',
      employmentType: 'Full-time',
      department: 'Engineering',
      compensation: '₹10L – ₹16L / year',
    },
  },
  {
    type: 'career',
    slug: 'career-product-growth-intern',
    title: 'Behavioural Product & Growth Intern',
    summary: 'Help craft user onboarding, streak mechanics, Hindi/English copy, and community feedback loops.',
    body: 'Ideal for students or early-career builders passionate about consumer fintech, behavioural psychology, and user research in India. You will analyze funnel metrics, run user interviews, and improve daily retention.',
    category: 'Internship',
    sortOrder: 2,
    meta: {
      location: 'Remote (India)',
      employmentType: 'Internship (6 Months)',
      department: 'Product & Growth',
      compensation: '₹20,000 – ₹30,000 / month',
    },
  },

  // Partners & Clients
  {
    type: 'partner',
    slug: 'partner-razorpay-upi',
    title: 'Razorpay UPI & AutoPay Rails',
    summary: 'Sandbox-ready UPI Intent, QR collection, and NPCI e-Mandate infrastructure.',
    body: 'Powering secure HMAC-verified payment order settlement and recurring UPI AutoPay mandate authorization for automated round-up sweeps.',
    category: 'Payment Infrastructure',
    sortOrder: 1,
    meta: {
      partnershipType: 'Payment Gateway Partner',
      websiteUrl: 'https://razorpay.com',
    },
  },
  {
    type: 'partner',
    slug: 'partner-sebi-gold-mf',
    title: 'Regulated Gold Mutual Fund Rails',
    summary: 'SEBI-regulated Gold ETF FoF partner adapter pattern for transparent long-term savings.',
    body: 'Our partner adapter architecture connects cleanly with AMFI/BSE StAR MF and modern mutual fund API primitives so user investments remain regulated and reconciled daily.',
    category: 'Asset Partner',
    sortOrder: 2,
    meta: {
      partnershipType: 'Wealth Infrastructure',
      websiteUrl: '',
    },
  },
  {
    type: 'partner',
    slug: 'partner-campus-savers-guild',
    title: 'Campus Savers & Young Earner Communities',
    summary: 'Partnering with college clubs and gig-worker collectives across India for financial habit workshops.',
    body: 'Helping first-time earners and students build emergency cushions through ₹10 daily streak challenges and financial literacy sessions.',
    category: 'Client & Community',
    sortOrder: 3,
    meta: {
      partnershipType: 'Community Alliance',
      websiteUrl: '',
    },
  },

  // Testimonials
  {
    type: 'testimonial',
    slug: 'review-aarav-bike-fund',
    title: 'Saved ₹18,000 for my bike without feeling the pinch',
    summary: '7-day streaks turned my evening chai change into a real Bike Fund.',
    body: 'I used to spend every rupee sitting in my UPI account. With MicroSave’s ₹20 quick-save and round-ups, checking my progress ring every night became addictive in the best way.',
    category: 'Goal Achiever',
    sortOrder: 1,
    meta: {
      authorName: 'Aarav Kulkarni',
      authorRole: 'Software Trainee, Pune',
      rating: 5,
      highlight: 'Saved ₹18,000 in 5 months',
    },
  },
  {
    type: 'testimonial',
    slug: 'review-sneha-emergency-cushion',
    title: 'The streak freeze kept me going on busy exam weeks',
    summary: 'Zero guilt, super calm interface, and bilingual Hindi support.',
    body: 'Other finance apps made me feel guilty whenever I missed a week. MicroSave’s streak freeze protected my 14-day streak during college exams, and I finished my ₹5,000 Emergency Fund early!',
    category: 'Student Saver',
    sortOrder: 2,
    meta: {
      authorName: 'Sneha Verma',
      authorRole: 'MBA Student, Lucknow',
      rating: 5,
      highlight: 'Completed ₹5,000 Emergency Goal',
    },
  },
  {
    type: 'testimonial',
    slug: 'review-rohan-roundups',
    title: 'Round-ups on Swiggy and auto rides add up fast',
    summary: '₹3 and ₹7 spare change swept into ₹100 batches effortlessly.',
    body: 'I set my round-up threshold to ₹100 and linked my Bike goal. Within weeks, spare change from daily commutes and lunch orders quietly turned into real progress.',
    category: 'Round-Up User',
    sortOrder: 3,
    meta: {
      authorName: 'Rohan Deshmukh',
      authorRole: 'Designer, Bengaluru',
      rating: 5,
      highlight: '30-Day Habit Streak',
    },
  },

  // FAQs
  {
    type: 'faq',
    slug: 'faq-how-microsave-works',
    title: 'How does MicroSave work?',
    summary: 'Quick overview of ₹10 saves, goals, streaks, and round-ups.',
    body: 'Create a named savings goal (like Emergency Fund or Bike), save tiny amounts starting from ₹10 manually or via round-ups, build daily streaks, and unlock milestone badges. In the MVP phase, balances are simulated so you can test every habit loop safely.',
    category: 'Getting Started',
    sortOrder: 1,
  },
  {
    type: 'faq',
    slug: 'faq-missed-day-streak',
    title: 'What happens if I miss a saving day?',
    summary: 'Your money is always safe and streak freezes protect your progress.',
    body: 'Your saved balance is never penalized. If you have a Streak Freeze token (earned at 7-day and 30-day streaks or via friend referrals), it automatically protects your streak on a missed day.',
    category: 'Streaks & Rewards',
    sortOrder: 2,
  },
  {
    type: 'faq',
    slug: 'faq-upi-autopay-control',
    title: 'Can I pause or cancel UPI AutoPay mandates anytime?',
    summary: 'Full user control with NPCI-aligned consent and limits.',
    body: 'Yes. Every UPI AutoPay mandate requires your explicit consent and a maximum debit cap. You can pause, modify the cap, or cancel the mandate in one tap inside Save → UPI & AutoPay.',
    category: 'Payments & Round-Ups',
    sortOrder: 3,
  },
  {
    type: 'faq',
    slug: 'faq-gold-mf-vs-digital-gold',
    title: 'Why is Gold Mutual Fund recommended over Digital Gold?',
    summary: 'SEBI regulation and investor protection explained.',
    body: 'Gold Mutual Funds / ETF FoFs are regulated by SEBI with statutory investor protections. Digital Gold offered by online platforms falls outside SEBI’s regulatory purview, carries 3% GST and spreads, and is therefore strictly opt-in with clear risk disclosures.',
    category: 'Investments & Safety',
    sortOrder: 4,
  },

  // Legal (Privacy Policy & Terms)
  {
    type: 'legal',
    slug: 'privacy-policy',
    title: 'Privacy Policy (DPDP Act 2023 Compliant)',
    summary: 'How MicroSave collects, protects, and lets you control your personal data.',
    body: 'MicroSave follows India’s Digital Personal Data Protection (DPDP) Act, 2023 principles:\n\n1. Data Minimization: We collect only essential details such as your verified mobile number, optional display name, savings goals, and explicit consent timestamps.\n2. Purpose Limitation: Your data is used strictly to run your savings dashboard, streaks, reminders, and requested payment/investment flows. We never sell personal data to third-party advertisers.\n3. Consent Control & Deletion: You can review or withdraw optional consents (notifications, analytics/data sharing) anytime in Settings and download a full CSV statement of your activity.\n4. Security: Passwords and tokens are hashed, admin access requires TOTP 2FA with PII masking and audit logging, and all API traffic uses HTTPS.',
    category: 'Privacy',
    version: '1.0',
    sortOrder: 1,
  },
  {
    type: 'legal',
    slug: 'terms-of-service',
    title: 'Terms of Service & Regulatory Disclosures',
    summary: 'Platform terms, MVP simulated-balance notice, and financial disclosures.',
    body: 'By using MicroSave, you agree to the following terms:\n\n1. MVP Simulated Environment: During the MVP preview phase, savings balances, round-up sweeps, UPI sandbox orders, and investment holdings run in simulated/sandbox mode. MicroSave does not hold customer funds directly.\n2. Regulated Partners: Real-money UPI collections and mutual fund allocations operate strictly via licensed payment aggregators and SEBI/AMFI-regulated partners after mandatory KYC verification.\n3. Digital Gold Caution: Digital gold is not a SEBI-regulated security; users must read and accept risk disclosures before opting in.\n4. Fair Usage: Users agree not to abuse OTP endpoints or automated APIs. Accounts violating terms may be suspended with clear audit logs.',
    category: 'Terms',
    version: '1.0',
    sortOrder: 2,
  },
];

async function ensureCmsDefaults() {
  let site = await SiteConfig.findOne({ key: 'main' });
  if (!site) {
    site = await SiteConfig.create(DEFAULT_SITE_DATA);
  } else if (site.homeHero?.ctaText === 'Login with Phone + OTP') {
    site.homeHero.ctaText = 'Start Saving Free';
    await site.save();
  }

  if (!site.cmsSeededAt) {
    const ops = STARTER_CONTENT_ITEMS.map((item) => ({
      updateOne: {
        filter: { slug: item.slug },
        update: { $setOnInsert: { ...item, isPublished: true } },
        upsert: true,
      },
    }));
    await ContentItem.bulkWrite(ops, { ordered: false });
    site.cmsSeededAt = new Date();
    await site.save();
  }

  return site;
}

module.exports = {
  DEFAULT_SITE_DATA,
  STARTER_CONTENT_ITEMS,
  ensureCmsDefaults,
};
