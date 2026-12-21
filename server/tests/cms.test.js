const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('../src/app');
const { connectDB, disconnectDB } = require('../src/config/db');
const {
  AdminUser,
  AuditLog,
  ContentItem,
  SiteConfig,
  JobApplication,
  ContactInquiry,
} = require('../src/models');
const { ensureAdminDefaults } = require('../src/services/adminBootstrap');
const { generateTotp } = require('../src/utils/totp');

let mongoServer;

async function setupAndLoginSuperAdmin() {
  await ensureAdminDefaults();
  const loginRes = await request(app).post('/api/admin/auth/login').send({
    email: 'admin@microsave.in',
    password: 'AdminPassword123!',
  });

  const code = generateTotp(loginRes.body.manualSecret);
  const confirmRes = await request(app)
    .post('/api/admin/auth/2fa/confirm-setup')
    .send({ tempToken: loginRes.body.tempToken, code });

  return {
    token: confirmRes.body.accessToken,
    admin: confirmRes.body.admin,
  };
}

async function createAndLoginRoleAdmin(superToken, { name, email, password, role }) {
  const created = await request(app)
    .post('/api/admin/admins')
    .set('Authorization', `Bearer ${superToken}`)
    .send({ name, email, password, role });
  expect(created.statusCode).toBe(201);

  const loginRes = await request(app)
    .post('/api/admin/auth/login')
    .send({ email, password });

  const confirmRes = await request(app)
    .post('/api/admin/auth/2fa/confirm-setup')
    .send({
      tempToken: loginRes.body.tempToken,
      code: generateTotp(loginRes.body.manualSecret),
    });

  return {
    token: confirmRes.body.accessToken,
    admin: confirmRes.body.admin,
  };
}

beforeAll(async () => {
  process.env.JWT_ACCESS_SECRET = 'test_access_secret';
  process.env.JWT_REFRESH_SECRET = 'test_refresh_secret';
  process.env.JWT_ADMIN_SECRET = 'test_admin_secret';
  process.env.OTP_PROVIDER_KEY = 'dev_mock_otp';
  process.env.ADMIN_BOOTSTRAP_EMAIL = 'admin@microsave.in';
  process.env.ADMIN_BOOTSTRAP_PASSWORD = 'AdminPassword123!';

  mongoServer = await MongoMemoryServer.create({
    binary: { version: '6.0.15' },
  });
  await connectDB(mongoServer.getUri());
}, 300000);

afterAll(async () => {
  await disconnectDB();
  if (mongoServer) {
    await mongoServer.stop();
  }
});

beforeEach(async () => {
  await Promise.all([
    AdminUser.deleteMany({}),
    AuditLog.deleteMany({}),
    ContentItem.deleteMany({}),
    SiteConfig.deleteMany({}),
    JobApplication.deleteMany({}),
    ContactInquiry.deleteMany({}),
  ]);
});

describe('Dynamic Website CMS API (/api/cms and /api/admin)', () => {
  it('seeds default CMS site and content sections and serves blog post details', async () => {
    const publicRes = await request(app).get('/api/cms/site');
    expect(publicRes.statusCode).toBe(200);
    expect(publicRes.body.site.companyName).toBe('MicroSave');
    expect(publicRes.body.sections.service.length).toBeGreaterThan(0);
    expect(publicRes.body.sections.blog.length).toBeGreaterThan(0);
    expect(publicRes.body.sections.career.length).toBeGreaterThan(0);
    expect(publicRes.body.sections.partner.length).toBeGreaterThan(0);
    expect(publicRes.body.sections.testimonial.length).toBeGreaterThan(0);
    expect(publicRes.body.sections.faq.length).toBeGreaterThan(0);
    expect(publicRes.body.sections.legal.length).toBeGreaterThan(0);

    const firstBlog = publicRes.body.sections.blog[0];
    const postRes = await request(app).get(`/api/cms/blog/${firstBlog.slug}`);
    expect(postRes.statusCode).toBe(200);
    expect(postRes.body.post.title).toBe(firstBlog.title);

    const missingPost = await request(app).get('/api/cms/blog/does-not-exist-999');
    expect(missingPost.statusCode).toBe(404);
  });

  it('reflects Admin CMS site and content updates immediately on live public endpoints and enforces RBAC', async () => {
    const superAdmin = await setupAndLoginSuperAdmin();

    const contentAdmin = await createAndLoginRoleAdmin(superAdmin.token, {
      name: 'Content Editor',
      email: 'content@microsave.in',
      password: 'ContentPassword1!',
      role: 'content',
    });

    const financeAdmin = await createAndLoginRoleAdmin(superAdmin.token, {
      name: 'Finance Analyst',
      email: 'finance@microsave.in',
      password: 'FinancePassword1!',
      role: 'finance',
    });

    // Finance role is blocked from CMS mutations
    const forbiddenSite = await request(app)
      .patch('/api/admin/cms/site')
      .set('Authorization', `Bearer ${financeAdmin.token}`)
      .send({ tagline: 'Unauthorized change' });
    expect(forbiddenSite.statusCode).toBe(403);

    const forbiddenCreate = await request(app)
      .post('/api/admin/content')
      .set('Authorization', `Bearer ${financeAdmin.token}`)
      .send({
        type: 'service',
        slug: 'blocked-plan',
        title: 'Blocked Plan',
        body: 'Should fail RBAC',
      });
    expect(forbiddenCreate.statusCode).toBe(403);

    // Content admin updates site hero and vision
    const sitePatch = await request(app)
      .patch('/api/admin/cms/site')
      .set('Authorization', `Bearer ${contentAdmin.token}`)
      .send({
        tagline: 'Save Daily. Grow Consistently.',
        homeHero: {
          headline: 'Updated Live Hero Headline',
          ctaText: 'Start Today',
        },
        pageBanners: {
          about: { title: 'About MicroSave Live', subtitle: 'Updated from Admin' },
        },
      });
    expect(sitePatch.statusCode).toBe(200);
    expect(sitePatch.body.site.tagline).toBe('Save Daily. Grow Consistently.');

    // Content admin creates a published service and a draft blog post
    const createdService = await request(app)
      .post('/api/admin/content')
      .set('Authorization', `Bearer ${contentAdmin.token}`)
      .send({
        type: 'service',
        slug: 'custom-family-plan',
        title: 'Family Jar Plan',
        summary: 'Shared savings plan for households',
        body: 'Automate daily micro-savings for household emergencies.',
        meta: { price: '₹0', billingNote: 'Zero fees', features: ['Shared reminders'] },
        isPublished: true,
      });
    expect(createdService.statusCode).toBe(201);

    const createdDraft = await request(app)
      .post('/api/admin/content')
      .set('Authorization', `Bearer ${contentAdmin.token}`)
      .send({
        type: 'blog',
        slug: 'secret-draft-post',
        title: 'Upcoming Feature Draft',
        body: 'Only visible to admins while unpublished.',
        isPublished: false,
      });
    expect(createdDraft.statusCode).toBe(201);

    // Public site immediately sees published updates and hides draft
    const liveSite = await request(app).get('/api/cms/site');
    expect(liveSite.statusCode).toBe(200);
    expect(liveSite.body.site.homeHero.headline).toBe('Updated Live Hero Headline');
    expect(liveSite.body.sections.service.some((s) => s.slug === 'custom-family-plan')).toBe(true);
    expect(liveSite.body.sections.blog.some((b) => b.slug === 'secret-draft-post')).toBe(false);

    // Content admin deletes the custom service
    const delRes = await request(app)
      .delete(`/api/admin/content/${createdService.body.item.id}`)
      .set('Authorization', `Bearer ${contentAdmin.token}`);
    expect(delRes.statusCode).toBe(200);
    expect(delRes.body.deleted).toBe(true);

    const afterDelSite = await request(app).get('/api/cms/site');
    expect(afterDelSite.body.sections.service.some((s) => s.slug === 'custom-family-plan')).toBe(
      false
    );
  });

  it('captures public career applications and contact inquiries and lets ops admins review them', async () => {
    const superAdmin = await setupAndLoginSuperAdmin();

    const applyRes = await request(app).post('/api/cms/careers/apply').send({
      roleTitle: 'Full-Stack Developer',
      applicantName: 'Aarav Mehta',
      email: 'aarav@example.com',
      phone: '9876543210',
      resumeUrl: 'https://example.com/resume.pdf',
      coverLetter: 'Excited to build micro-savings tools for India.',
    });
    expect(applyRes.statusCode).toBe(201);
    expect(applyRes.body.application.status).toBe('new');

    const appsList = await request(app)
      .get('/api/admin/cms/applications')
      .set('Authorization', `Bearer ${superAdmin.token}`);
    expect(appsList.statusCode).toBe(200);
    expect(appsList.body.applications).toHaveLength(1);

    const appUpdate = await request(app)
      .patch(`/api/admin/cms/applications/${applyRes.body.application.id}`)
      .set('Authorization', `Bearer ${superAdmin.token}`)
      .send({ status: 'shortlisted', adminNote: 'Strong Node/React portfolio' });
    expect(appUpdate.statusCode).toBe(200);
    expect(appUpdate.body.application.status).toBe('shortlisted');

    const contactRes = await request(app).post('/api/cms/contact').send({
      name: 'Neha Singh',
      email: 'neha@example.com',
      phone: '9876500000',
      subject: 'Campus Partnership',
      message: 'We want to run a savings workshop for 500 students.',
    });
    expect(contactRes.statusCode).toBe(201);
    expect(contactRes.body.inquiry.status).toBe('new');

    const inqList = await request(app)
      .get('/api/admin/cms/inquiries')
      .set('Authorization', `Bearer ${superAdmin.token}`);
    expect(inqList.statusCode).toBe(200);
    expect(inqList.body.inquiries).toHaveLength(1);

    const inqUpdate = await request(app)
      .patch(`/api/admin/cms/inquiries/${contactRes.body.inquiry.id}`)
      .set('Authorization', `Bearer ${superAdmin.token}`)
      .send({ status: 'resolved', adminNote: 'Scheduled intro call' });
    expect(inqUpdate.statusCode).toBe(200);
    expect(inqUpdate.body.inquiry.status).toBe('resolved');
  });
});
