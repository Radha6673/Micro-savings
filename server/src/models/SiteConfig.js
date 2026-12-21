const mongoose = require('mongoose');

const siteConfigSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: 'main',
      unique: true,
    },
    companyName: {
      type: String,
      default: 'MicroSave',
      trim: true,
    },
    tagline: {
      type: String,
      default: 'Save small, build the habit, hit big goals.',
      trim: true,
    },
    vision: {
      type: String,
      default:
        'To make daily saving effortless and joyful for every Indian household, turning ₹10 spare change into lasting financial resilience.',
    },
    mission: {
      type: String,
      default:
        'Combine behavioural psychology, automated UPI round-ups, and regulated investment partners so anyone can build wealth without feeling budget pressure.',
    },
    background: {
      type: String,
      default:
        'Founded in India with a behaviour-first philosophy, MicroSave removes the friction of traditional investing by celebrating small, consistent daily steps.',
    },
    homeHero: {
      badge: { type: String, default: 'Built for India • Start with just ₹10' },
      headline: { type: String, default: 'Save small, build the habit, hit big goals.' },
      subheadline: {
        type: String,
        default:
          'MicroSave turns everyday ₹10 and ₹20 moments into steady momentum with behavioural streaks, automatic round-ups, and rewarding milestones.',
      },
      ctaText: { type: String, default: 'Login with Phone + OTP' },
      bannerImageUrl: { type: String, default: '' },
      promoVideoUrl: { type: String, default: '' },
    },
    usps: {
      type: [
        {
          title: String,
          description: String,
        },
      ],
      default: [],
    },
    achievements: {
      type: [
        {
          label: String,
          value: String,
        },
      ],
      default: [],
    },
    journey: {
      type: [
        {
          year: String,
          title: String,
          description: String,
        },
      ],
      default: [],
    },
    team: {
      type: [
        {
          name: String,
          role: String,
          bio: String,
          imageUrl: String,
        },
      ],
      default: [],
    },
    contact: {
      email: { type: String, default: 'support@microsave.in' },
      phone: { type: String, default: '+91 80 4568 2100' },
      address: {
        type: String,
        default: '3rd Floor, FinTech Hub, Indiranagar, Bengaluru, Karnataka 560038',
      },
      supportHours: {
        type: String,
        default: 'Mon–Sat, 9:00 AM – 7:00 PM IST',
      },
      mapUrl: { type: String, default: '' },
    },
    pageBanners: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    cmsSeededAt: {
      type: Date,
      default: null,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AdminUser',
      default: null,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('SiteConfig', siteConfigSchema);
