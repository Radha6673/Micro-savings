const mongoose = require('mongoose');
const { ContentItem } = require('../models');
const { AppError } = require('../middleware/errorHandler');
const { recordAuditLog } = require('../services/auditService');
const { ensureCmsDefaults } = require('../services/cmsSeedService');

function serializeAdminContent(item) {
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
    version: item.version,
    isPublished: item.isPublished,
    sortOrder: item.sortOrder,
    updatedByEmail: item.updatedBy?.email || null,
    updatedAt: item.updatedAt,
  };
}

async function listContent(req, res, next) {
  try {
    await ensureCmsDefaults();
    const filter = {};
    if (req.query.type) filter.type = req.query.type;

    const items = await ContentItem.find(filter)
      .sort({ type: 1, sortOrder: 1, updatedAt: -1 })
      .populate('updatedBy', 'name email')
      .lean();

    res.json({
      items: items.map(serializeAdminContent),
    });
  } catch (err) {
    next(err);
  }
}

async function createContent(req, res, next) {
  try {
    const slug = req.body.slug.toLowerCase().trim();
    const existing = await ContentItem.findOne({ slug });
    if (existing) {
      throw new AppError('Content slug already exists', 409, 'CONTENT_EXISTS');
    }

    const item = await ContentItem.create({
      ...req.body,
      slug,
      updatedBy: req.admin.id,
    });

    await recordAuditLog({
      admin: req.admin,
      req,
      action: 'CONTENT_CREATED',
      targetType: 'content',
      targetId: item._id.toString(),
      details: { type: item.type, slug: item.slug, version: item.version },
    });

    res.status(201).json({ item: serializeAdminContent(item) });
  } catch (err) {
    next(err);
  }
}

async function updateContent(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      throw new AppError('Invalid content ID', 400, 'INVALID_CONTENT_ID');
    }

    const item = await ContentItem.findById(id);
    if (!item) {
      throw new AppError('Content item not found', 404, 'CONTENT_NOT_FOUND');
    }

    const fields = [
      'type',
      'title',
      'summary',
      'body',
      'category',
      'imageUrl',
      'videoUrl',
      'meta',
      'version',
      'isPublished',
      'sortOrder',
    ];
    for (const f of fields) {
      if (req.body[f] !== undefined) item[f] = req.body[f];
    }
    item.updatedBy = req.admin.id;
    await item.save();

    await recordAuditLog({
      admin: req.admin,
      req,
      action: 'CONTENT_UPDATED',
      targetType: 'content',
      targetId: item._id.toString(),
      details: { slug: item.slug, version: item.version, changes: req.body },
    });

    res.json({ item: serializeAdminContent(item) });
  } catch (err) {
    next(err);
  }
}

async function deleteContent(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      throw new AppError('Invalid content ID', 400, 'INVALID_CONTENT_ID');
    }

    const deleted = await ContentItem.findByIdAndDelete(id);
    if (!deleted) {
      throw new AppError('Content item not found', 404, 'CONTENT_NOT_FOUND');
    }

    await recordAuditLog({
      admin: req.admin,
      req,
      action: 'CONTENT_DELETED',
      targetType: 'content',
      targetId: id,
      details: { type: deleted.type, slug: deleted.slug, title: deleted.title },
    });

    res.json({ deleted: true, id });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listContent,
  createContent,
  updateContent,
  deleteContent,
};
