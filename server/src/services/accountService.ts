import { randomBytes } from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { prisma } from '../db/prisma.js';
import { AppError } from '../http.js';
import { AuditService } from './auditService.js';
import { Role, UserSession } from '../types/index.js';

type UserWithOrg = {
  id: string;
  email: string;
  fullName: string;
  role: string;
  organization: { name: string; slug: string };
};

const publicUser = (u: UserWithOrg) => ({
  id: u.id,
  email: u.email,
  fullName: u.fullName,
  role: u.role as Role,
  organizationName: u.organization.name,
  organizationSlug: u.organization.slug,
});

const session = (u: UserWithOrg) => ({
  user: publicUser(u),
  token: jwt.sign({ userId: u.id }, config.jwtSecret, { expiresIn: '24h' }),
});

async function uniqueSlug(name: string) {
  const base = name.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'workspace';
  const taken = await prisma.organization.findUnique({ where: { slug: base } });
  return taken ? `${base}-${randomBytes(3).toString('hex')}` : base;
}

export class AccountService {
  /** Signing up always creates a new workspace. Joining an existing one needs an admin to add you. */
  static async register(params: { email: string; password: string; fullName: string; organizationName: string }) {
    if (await prisma.user.findUnique({ where: { email: params.email } })) {
      throw new AppError(409, 'EMAIL_TAKEN', 'An account with this email already exists. Sign in instead.');
    }
    const passwordHash = await bcrypt.hash(params.password, 10);
    const slug = await uniqueSlug(params.organizationName);
    const org = await prisma.organization.create({
      data: {
        name: params.organizationName,
        slug,
        users: { create: { email: params.email, fullName: params.fullName, passwordHash, role: 'ADMIN' } },
      },
      include: { users: true },
    });
    return session({ ...org.users[0], organization: org });
  }

  static async login(email: string, password: string, ipAddress?: string) {
    const user = await prisma.user.findUnique({ where: { email }, include: { organization: true } });
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'That email and password do not match.');
    }
    if (user.role === 'DISABLED') {
      throw new AppError(403, 'ACCESS_REMOVED', 'Your access was removed. Ask a workspace admin to restore it.');
    }
    await AuditService.logEvent({
      organizationId: user.organizationId,
      actorId: user.id,
      action: 'USER_LOGIN',
      targetType: 'USER',
      targetId: user.id,
      ipAddress,
    });
    return session(user);
  }

  static async me(userId: string) {
    return publicUser(await prisma.user.findUniqueOrThrow({ where: { id: userId }, include: { organization: true } }));
  }

  static async changePassword(userId: string, current: string, next: string) {
    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (!(await bcrypt.compare(current, user.passwordHash))) {
      throw new AppError(400, 'WRONG_PASSWORD', 'Your current password is not correct.');
    }
    await prisma.user.update({ where: { id: userId }, data: { passwordHash: await bcrypt.hash(next, 10) } });
  }

  static async renameWorkspace(actor: UserSession, name: string) {
    await prisma.organization.update({ where: { id: actor.organizationId }, data: { name } });
  }

  static async listTeam(organizationId: string) {
    return prisma.user.findMany({
      where: { organizationId },
      select: { id: true, fullName: true, email: true, role: true, createdAt: true },
      orderBy: { createdAt: 'asc' },
    });
  }

  /** There is no email service yet, so the admin gets a one-time password to pass on. */
  static async addMember(actor: UserSession, params: { email: string; fullName: string; role: Role }, ipAddress?: string) {
    if (await prisma.user.findUnique({ where: { email: params.email } })) {
      throw new AppError(409, 'EMAIL_TAKEN', 'Someone already uses this email on Plax.');
    }
    const temporaryPassword = randomBytes(9).toString('base64url');
    const member = await prisma.user.create({
      data: { ...params, organizationId: actor.organizationId, passwordHash: await bcrypt.hash(temporaryPassword, 10) },
      select: { id: true, fullName: true, email: true, role: true, createdAt: true },
    });
    await AuditService.logEvent({
      organizationId: actor.organizationId,
      actorId: actor.userId,
      action: 'MEMBER_ADDED',
      targetType: 'USER',
      targetId: member.id,
      payload: { name: member.fullName, role: member.role },
      ipAddress,
    });
    return { member, temporaryPassword };
  }

  static async changeRole(actor: UserSession, memberId: string, role: Role, ipAddress?: string) {
    if (memberId === actor.userId) {
      throw new AppError(400, 'OWN_ROLE', 'You cannot change your own role. Ask another admin.');
    }
    const member = await prisma.user.findFirst({ where: { id: memberId, organizationId: actor.organizationId } });
    if (!member) throw new AppError(404, 'NOT_FOUND', 'That person is not in your workspace.');

    await prisma.user.update({ where: { id: memberId }, data: { role } });
    await AuditService.logEvent({
      organizationId: actor.organizationId,
      actorId: actor.userId,
      action: 'ROLE_CHANGED',
      targetType: 'USER',
      targetId: memberId,
      payload: { name: member.fullName, from: member.role, to: role },
      ipAddress,
    });
  }
}
