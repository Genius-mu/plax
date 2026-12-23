import { existsSync } from 'node:fs';
import path from 'node:path';
import cors from 'cors';
import express, { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { config } from './config.js';
import { prisma } from './db/prisma.js';
import { AppError, errorHandler, handle } from './http.js';
import { authenticate, requireRole } from './middleware/auth.js';
import { AccountService } from './services/accountService.js';
import { AuditService } from './services/auditService.js';
import { getDashboard } from './services/dashboardService.js';
import { streamChanges } from './services/liveService.js';
import { VerificationService } from './services/verificationService.js';
import * as schema from './validation.js';

const limiter = (minutes: number, limit: number, message: string, onlyFailures = false) =>
  rateLimit({
    windowMs: minutes * 60_000,
    limit,
    skipSuccessfulRequests: onlyFailures,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: { code: 'RATE_LIMITED', message } },
  });

const FILE_TYPES: Record<string, string> = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  svg: 'image/svg+xml', // only written by the demo seed
};

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy);
  if (config.corsOrigin) app.use(cors({ origin: config.corsOrigin }));

  const api = Router();

  // --- Public -------------------------------------------------------------
  api.get('/health', (_req, res) => {
    res.json({ status: 'ok', demoMode: config.demoMode, sandbox: VerificationService.isSandbox });
  });

  // Photos arrive inside the JSON, so only this route accepts a large body.
  api.post(
    '/workspaces/:slug/verifications',
    limiter(60, 30, 'Too many submissions from this connection. Try again in an hour.'),
    express.json({ limit: '15mb' }),
    handle(async (req, res) => {
      const org = await prisma.organization.findUnique({ where: { slug: req.params.slug } });
      if (!org) throw new AppError(404, 'NOT_FOUND', 'This verification link is not valid.');
      const result = await VerificationService.submit(org.id, schema.submissionSchema.parse(req.body), req.ip);
      res.status(202).json({ data: result });
    })
  );

  api.use(express.json({ limit: '100kb' }));

  api.get(
    '/workspaces/:slug',
    handle(async (req, res) => {
      const org = await prisma.organization.findUnique({
        where: { slug: req.params.slug },
        select: { name: true, slug: true },
      });
      if (!org) throw new AppError(404, 'NOT_FOUND', 'This verification link is not valid.');
      res.json({ data: org });
    })
  );
  api.get('/status/:id', handle(async (req, res) => res.json({ data: await VerificationService.publicStatus(req.params.id) })));

  api.post(
    '/auth/register',
    limiter(60, 20, 'Too many new accounts from this connection. Try again in an hour.'),
    handle(async (req, res) => {
      res.status(201).json({ data: await AccountService.register(schema.registerSchema.parse(req.body)) });
    })
  );
  api.post(
    '/auth/login',
    limiter(15, 10, 'Too many failed attempts. Try again in 15 minutes.', true),
    handle(async (req, res) => {
      const { email, password } = schema.loginSchema.parse(req.body);
      res.json({ data: await AccountService.login(email, password, req.ip) });
    })
  );

  // --- Signed-in staff ----------------------------------------------------
  api.use(authenticate, requireRole('ADMIN', 'REVIEWER'));

  api.get('/auth/me', handle(async (req, res) => res.json({ data: await AccountService.me(req.user!.userId) })));
  api.post(
    '/auth/password',
    handle(async (req, res) => {
      const { current, next } = schema.passwordSchema.parse(req.body);
      await AccountService.changePassword(req.user!.userId, current, next);
      res.status(204).end();
    })
  );

  api.get('/live', (req, res) => streamChanges(req.user!.organizationId, res));

  api.get('/dashboard', handle(async (req, res) => res.json({ data: await getDashboard(req.user!.organizationId) })));

  api.get(
    '/verifications',
    handle(async (req, res) => {
      res.json(await VerificationService.list(req.user!.organizationId, schema.listSchema.parse(req.query)));
    })
  );
  api.get(
    '/verifications/:id',
    handle(async (req, res) => {
      const { organizationId } = req.user!;
      const verification = await VerificationService.getOrThrow(req.params.id, organizationId);
      const history = await AuditService.getCaseHistory(organizationId, req.params.id);
      res.json({ data: { ...verification, history } });
    })
  );
  api.get(
    '/verifications/:id/files/:documentId',
    handle(async (req, res) => {
      const file = await VerificationService.getFile(req.params.id, req.params.documentId, req.user!.organizationId);
      res
        .set({
          'Content-Type': FILE_TYPES[file.extension] ?? 'application/octet-stream',
          'X-Content-Type-Options': 'nosniff',
          'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox",
          'Cache-Control': 'private, no-store',
        })
        .send(file.data);
    })
  );
  api.patch(
    '/verifications/:id/decision',
    handle(async (req, res) => {
      const { decision, reason } = schema.decisionSchema.parse(req.body);
      res.json({ data: await VerificationService.decide(req.params.id, req.user!, decision, reason, req.ip) });
    })
  );
  api.post(
    '/verifications/:id/retry',
    handle(async (req, res) => {
      await VerificationService.retry(req.params.id, req.user!, req.ip);
      res.status(202).end();
    })
  );

  // --- Admins only --------------------------------------------------------
  const adminOnly = requireRole('ADMIN');

  api.get(
    '/audit-logs',
    adminOnly,
    handle(async (req, res) => {
      const { all, page } = schema.auditSchema.parse(req.query);
      res.json(await AuditService.getLogs(req.user!.organizationId, { all, page, limit: 30 }));
    })
  );
  api.patch(
    '/workspace',
    adminOnly,
    handle(async (req, res) => {
      await AccountService.renameWorkspace(req.user!, schema.workspaceSchema.parse(req.body).name);
      res.status(204).end();
    })
  );
  api.get('/team', adminOnly, handle(async (req, res) => res.json({ data: await AccountService.listTeam(req.user!.organizationId) })));
  api.post(
    '/team',
    adminOnly,
    handle(async (req, res) => {
      res.status(201).json({ data: await AccountService.addMember(req.user!, schema.memberSchema.parse(req.body), req.ip) });
    })
  );
  api.patch(
    '/team/:id',
    adminOnly,
    handle(async (req, res) => {
      await AccountService.changeRole(req.user!, req.params.id, schema.roleSchema.parse(req.body).role, req.ip);
      res.status(204).end();
    })
  );

  api.use((_req, _res, next) => next(new AppError(404, 'NOT_FOUND', 'There is nothing at this address.')));
  app.use('/api', api);

  // After `npm run build`, the API also serves the website, so one process runs everything.
  if (existsSync(path.join(config.webDir, 'index.html'))) {
    app.use(express.static(config.webDir));
    app.get('*', (_req, res) => res.sendFile(path.join(config.webDir, 'index.html')));
  }

  app.use(errorHandler);
  return app;
}
