const mongoose = require('mongoose');
const {
  ContentItem,
  JobApplication,
  ContactInquiry,
} = require('../models');
const { AppError } = require('../middleware/errorHandler');
const { ensureCmsDefaults } = require('../services/cmsSeedService');
const { trackEvent } = require('../services/analyticsService');

function serializePublicContent(item) {
  return {
    id: item._id.toString(),
    type: item.type,
    slug: item.slug,
    title: item.title,
    summary: item.summary || '',
    body: item.body,
    category: item.category || '',
    imageUrl: item.imageUrl || '',
    videoUrl: item.videoUrl || '',
    meta: item.meta || {},
    version: item.version || '1.0',
    sortOrder: item.sortOrder || 0,
    updatedAt: item.updatedAt,
  };
}

function serializeSiteConfig(site) {
  return {
    companyName: site.companyName,
    tagline: site.tagline,
    vision: site.vision,
    mission: site.mission,
    background: site.background,
    homeHero: site.homeHero || {},
    usps: site.usps || [],
    achievements: site.achievements || [],
    journey: site.journey || [],
    team: site.team || [],
    contact: site.contact || {},
    pageBanners: site.pageBanners || {},
    updatedAt: site.updatedAt,
  };
}

async function getPublicSite(req, res, next) {
  try {
    const site = await ensureCmsDefaults();
    const filter = { isPublished: true };
    if (req.query.type) {
      filter.type = req.query.type;
    }

    const items = await ContentItem.find(filter)
      .sort({ type: 1, sortOrder: 1, updatedAt: -1 })
      .lean();

    const serialized = items.map(serializePublicContent);
    const byType = {
      service: [],
      blog: [],
      career: [],
      partner: [],
      testimonial: [],
      faq: [],
      legal: [],
      help: [],
      media: [],
    };
    for (const item of serialized) {
      if (byType[item.type]) {
        byType[item.type].push(item);
      }
    }

    res.json({
      site: serializeSiteConfig(site),
      items: serialized,
      sections: byType,
    });
  } catch (err) {
    next(err);
  }
}

async function getBlogPost(req, res, next) {
  try {
    await ensureCmsDefaults();
    const slug = String(req.params.slug || '').trim().toLowerCase();
    const post = await ContentItem.findOne({
      type: 'blog',
      slug,
      isPublished: true,
    }).lean();

    if (!post) {
      throw new AppError('Blog article not found', 404, 'BLOG_NOT_FOUND');
    }

    res.json({ post: serializePublicContent(post) });
  } catch (err) {
    next(err);
  }
}

async function applyForCareer(req, res, next) {
  try {
    const {
      careerId,
      roleTitle,
      applicantName,
      email,
      phone,
      portfolioUrl = '',
      resumeUrl = '',
      coverLetter = '',
    } = req.body;

    let resolvedCareerId = null;
    let resolvedRoleTitle = roleTitle;
    if (careerId) {
      if (!mongoose.isValidObjectId(careerId)) {
        throw new AppError('Invalid career ID', 400, 'INVALID_CAREER_ID');
      }
      const career = await ContentItem.findOne({
        _id: careerId,
        type: 'career',
        isPublished: true,
      }).lean();
      if (!career) {
        throw new AppError('Job opening not found', 404, 'CAREER_NOT_FOUND');
      }
      resolvedCareerId = career._id;
      resolvedRoleTitle = resolvedRoleTitle || career.title;
    }

    const application = await JobApplication.create({
      careerId: resolvedCareerId,
      roleTitle: resolvedRoleTitle,
      applicantName,
      email,
      phone,
      portfolioUrl,
      resumeUrl,
      coverLetter,
    });

    await trackEvent({
      userId: 'anonymous',
      eventName: 'job_application_submitted',
      properties: { roleTitle: resolvedRoleTitle },
    });

    res.status(201).json({
      message: 'Application submitted successfully! Our team will reach out soon.',
      application: {
        id: application._id.toString(),
        roleTitle: application.roleTitle,
        status: application.status,
        createdAt: application.createdAt,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function submitContactInquiry(req, res, next) {
  try {
    const { name, email, phone = '', subject, message } = req.body;
    const inquiry = await ContactInquiry.create({
      name,
      email,
      phone,
      subject,
      message,
    });

    await trackEvent({
      userId: 'anonymous',
      eventName: 'contact_inquiry_submitted',
      properties: { subject },
    });

    res.status(201).json({
      message: 'Thank you for reaching out! Our support team will reply shortly.',
      inquiry: {
        id: inquiry._id.toString(),
        subject: inquiry.subject,
        status: inquiry.status,
        createdAt: inquiry.createdAt,
      },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  serializePublicContent,
  serializeSiteConfig,
  getPublicSite,
  getBlogPost,
  applyForCareer,
  submitContactInquiry,
};
