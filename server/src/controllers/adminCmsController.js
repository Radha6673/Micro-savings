const mongoose = require('mongoose');
const { JobApplication, ContactInquiry } = require('../models');
const { AppError } = require('../middleware/errorHandler');
const { recordAuditLog } = require('../services/auditService');
const { ensureCmsDefaults } = require('../services/cmsSeedService');
const { serializeSiteConfig } = require('./cmsController');

async function getSiteConfig(_req, res, next) {
  try {
    const site = await ensureCmsDefaults();
    res.json({ site: serializeSiteConfig(site) });
  } catch (err) {
    next(err);
  }
}

async function updateSiteConfig(req, res, next) {
  try {
    const site = await ensureCmsDefaults();
    const updatable = [
      'companyName',
      'tagline',
      'vision',
      'mission',
      'background',
      'homeHero',
      'usps',
      'achievements',
      'journey',
      'team',
      'contact',
      'pageBanners',
    ];

    for (const field of updatable) {
      if (req.body[field] !== undefined) {
        if (
          field === 'homeHero' ||
          field === 'contact' ||
          field === 'pageBanners'
        ) {
          site[field] = { ...(site[field]?.toObject?.() || site[field] || {}), ...req.body[field] };
        } else {
          site[field] = req.body[field];
        }
      }
    }

    site.updatedBy = req.admin.id;
    await site.save();

    await recordAuditLog({
      admin: req.admin,
      req,
      action: 'CMS_SITE_UPDATED',
      targetType: 'site_config',
      targetId: 'main',
      details: { updatedFields: Object.keys(req.body || {}) },
    });

    res.json({ site: serializeSiteConfig(site) });
  } catch (err) {
    next(err);
  }
}

async function listJobApplications(req, res, next) {
  try {
    const filter = {};
    if (req.query.status) filter.status = req.query.status;

    const applications = await JobApplication.find(filter)
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    res.json({
      applications: applications.map((a) => ({
        id: a._id.toString(),
        careerId: a.careerId ? a.careerId.toString() : null,
        roleTitle: a.roleTitle,
        applicantName: a.applicantName,
        email: a.email,
        phone: a.phone,
        portfolioUrl: a.portfolioUrl || '',
        resumeUrl: a.resumeUrl || '',
        coverLetter: a.coverLetter || '',
        status: a.status,
        adminNote: a.adminNote || '',
        createdAt: a.createdAt,
      })),
    });
  } catch (err) {
    next(err);
  }
}

async function updateJobApplication(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      throw new AppError('Invalid application ID', 400, 'INVALID_APPLICATION_ID');
    }

    const appDoc = await JobApplication.findById(id);
    if (!appDoc) {
      throw new AppError('Job application not found', 404, 'APPLICATION_NOT_FOUND');
    }

    if (req.body.status !== undefined) appDoc.status = req.body.status;
    if (req.body.adminNote !== undefined) appDoc.adminNote = req.body.adminNote.trim();
    appDoc.reviewedBy = req.admin.id;
    await appDoc.save();

    await recordAuditLog({
      admin: req.admin,
      req,
      action: 'APPLICATION_UPDATED',
      targetType: 'job_application',
      targetId: id,
      details: { status: appDoc.status, roleTitle: appDoc.roleTitle },
    });

    res.json({
      application: {
        id: appDoc._id.toString(),
        status: appDoc.status,
        adminNote: appDoc.adminNote,
      },
    });
  } catch (err) {
    next(err);
  }
}

async function listContactInquiries(req, res, next) {
  try {
    const filter = {};
    if (req.query.status) filter.status = req.query.status;

    const inquiries = await ContactInquiry.find(filter)
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    res.json({
      inquiries: inquiries.map((q) => ({
        id: q._id.toString(),
        name: q.name,
        email: q.email,
        phone: q.phone || '',
        subject: q.subject,
        message: q.message,
        status: q.status,
        adminNote: q.adminNote || '',
        createdAt: q.createdAt,
      })),
    });
  } catch (err) {
    next(err);
  }
}

async function updateContactInquiry(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      throw new AppError('Invalid inquiry ID', 400, 'INVALID_INQUIRY_ID');
    }

    const inquiry = await ContactInquiry.findById(id);
    if (!inquiry) {
      throw new AppError('Contact inquiry not found', 404, 'INQUIRY_NOT_FOUND');
    }

    if (req.body.status !== undefined) inquiry.status = req.body.status;
    if (req.body.adminNote !== undefined) inquiry.adminNote = req.body.adminNote.trim();
    inquiry.handledBy = req.admin.id;
    await inquiry.save();

    await recordAuditLog({
      admin: req.admin,
      req,
      action: 'INQUIRY_UPDATED',
      targetType: 'contact_inquiry',
      targetId: id,
      details: { status: inquiry.status, subject: inquiry.subject },
    });

    res.json({
      inquiry: {
        id: inquiry._id.toString(),
        status: inquiry.status,
        adminNote: inquiry.adminNote,
      },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getSiteConfig,
  updateSiteConfig,
  listJobApplications,
  updateJobApplication,
  listContactInquiries,
  updateContactInquiry,
};
